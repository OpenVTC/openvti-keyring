#!/bin/bash
# A chat message sent while the agent is stopped, delivered once it starts, on a cloud runner, with a control. From a
# checkout:
#   cloudrun run --class emulator-pair --timeout 150m --timestamps --artifact '.cloud-out/**' \
#     -- bash -c "$(cat e2e/cloud/agent-android.sh)"
# The stack is vta-android.sh's (README, "Two phones in one community"), with one phone. The agent plugin is the fork's
# Linux release (PLUGIN_TAG, its archive checked against the release's SHA256SUMS), run in a container on the stack's
# network, so it reaches the stack by its names and trusts the job's CA as the stack's own services do. Its turn
# command is a stub (agent/turn.sh): no model and no AI account. The driver is e2e/cloud/agent-chat.mjs (README, "A
# chat message sent while the agent is stopped").
#   real run  pair, start the daemon, a message reaches a turn; stop the daemon, send, wait, start it: the message
#             sent while it was stopped reaches a turn, once
#   control   stop it, send, and leave it stopped: that message reaches no turn (control-not-started FAIL); started
#             once more, it does
# First, the newer pairing (D63) behind its Developer switch (D63=1, the default): `pair --d63` with the switch off
# (the control: the phone must not pair) and on (the claim: the phone asks for the number and pairs). Its rows have a
# VERDICT line of their own; the switch stays on for the pairing the delivery rows use.
# Exit 0 when the real run passed and the control failed as it should, 3 when either did not, 1 when a setup step
# broke, 4 when this was a second copy of the command and ran nothing.
set -uo pipefail
ROOT=$PWD OUT=$PWD/.cloud-out
LOGS=$OUT/logs VIDEO=$OUT/video RUN=$OUT/run
mkdir -p "$LOGS" "$VIDEO" "$RUN"
BID=org.openvti.keyring A=emulator-5554 AVD_A=${AVD_A:-Pixel_8_API_33}
MEDIATOR=10.0.2.2:3010 PIN=1111
# The agent plugin: the fork's release this app pins (packages/core/src/modules/connected-agents/pairCommand.ts).
PLUGIN_REPO=albertoleon7794/vta-agent-memory PLUGIN_TAG=${PLUGIN_TAG:-v0.8.4-fork.19}
PLUG=$ROOT/.plug BOX=${COMPOSE_PROJECT_NAME:-civta}-plugin
# The plugin built from the fork's integration branch as well, for D63's second pairing (PLUGIN_SRC_REF; empty skips it).
# The default is the candidate for the next plugin tag, the merge of the plugin's #179 (what it sends the phone is
# authcrypt only); a build from before it pairs no D63 phone.
PLUGIN_SRC_REF=${PLUGIN_SRC_REF-1a7100252a4247d47c84efc6498ff324dfb16595} PLUGIN_RUST=${PLUGIN_RUST:-rust:1.95.0-bookworm}
[ "${D63_INTEG:-1}" = 0 ] && PLUGIN_SRC_REF=
# The one-line instrument the job puts in the app for D63's mailbox reads (removed on the way out; README).
CHANNEL=packages/core/src/modules/connected-agents/pairClaim/channel.ts
export STACK_STATE=$ROOT/.stack COMPOSE_PROJECT_NAME=civta
step() { local n=$1 s=$SECONDS rc=0; shift; echo "=== $n"; "$@" || rc=$?; echo "[time] $n: $((SECONDS - s)) s (exit $rc)"; printf '%s\t%s\t%s\n' "$n" "$((SECONDS - s))" "$rc" >> "$OUT/steps.tsv"; return $rc; }
die() { echo "BROKEN: $*"; exit 1; }

# One copy at a time (as pair-android.sh): a second copy says where it came from and runs nothing.
exec 9> "$ROOT/.cloud-out/.lock"
if ! flock -n 9; then
  echo "a second copy of this command started (pid $$, parent $PPID: $(ps -o args= -p $PPID 2>/dev/null | cut -c1-120)); leaving it to the first"
  exit 4
fi
# On the way out: the stack's logs kept and the stack taken down (its containers run under the user's docker daemon,
# outside this job's cgroup), then whatever the job left running stopped, sparing this script and its ancestors.
cleanup() {
  local rc=$? cg keep p left
  git -C "$ROOT" checkout -q -- "$CHANNEL" 2>/dev/null
  # Each container's log, then the stack down (compose needs its variables, which stack-up.sh set in its own shell).
  for c in $(docker ps -aq --filter label=com.docker.compose.project=$COMPOSE_PROJECT_NAME 2>/dev/null); do
    n=$(docker inspect -f '{{.Name}}' "$c" 2>/dev/null); docker logs -t "$c" > "$LOGS/stack-${n#/}.txt" 2>&1
  done
  cp "$STACK_STATE"/*.txt "$STACK_STATE"/*.err "$STACK_STATE/stack.env" "$LOGS/" 2>/dev/null
  docker rm -f -v $(docker ps -aq --filter label=com.docker.compose.project=$COMPOSE_PROJECT_NAME) > /dev/null 2>&1
  cg=/sys/fs/cgroup$(cut -d: -f3- /proc/self/cgroup | head -1)
  keep=$$ p=$$
  while [ "${p:-1}" -gt 1 ]; do p=$(ps -o ppid= -p "$p" 2>/dev/null | tr -d ' '); [ -n "$p" ] && keep="$keep|$p"; done
  left=$(grep -vxE "$keep" "$cg/cgroup.procs" 2>/dev/null | tr '\n' ' ')
  if [ -n "${left// /}" ]; then
    kill $left 2>/dev/null; sleep 5
    left=$(grep -vxE "$keep" "$cg/cgroup.procs" 2>/dev/null | tr '\n' ' ')
    [ -z "${left// /}" ] || kill -9 $left 2>/dev/null
  fi
  exit $rc
}
trap cleanup EXIT
echo "host: $(nproc) cpus, $(free -g | awk '/Mem:/ {print $2}') GB, $(df -h / | tail -1 | awk '{print $4}') free; node $(node -v); commit $(git rev-parse HEAD)"
( while :; do printf '%s\t%s\t%s\t%s\n' "$(date -u +%T)" "$(free -m | awk '/Mem:/ {print $3}')" "$(free -m | awk '/Mem:/ {print $7}')" "$(df -BG / | awk 'NR==2 {print $3+0}')"; sleep 15; done > "$OUT/resources.tsv" ) &

# The stack first (its DID host is built here), beside yarn install.
( bash -c 'source e2e/cloud/vta/stack-up.sh' > "$LOGS/stack-up.txt" 2>&1; echo $? > "$OUT/.stack-rc" ) &
STACK_PID=$!
# The integration plugin, built beside everything else in the release toolchain's image (as the fork's release.yml:
# rust 1.95.0, libdbus-1-dev, `cargo build --release --locked --features hcp`), four build jobs.
build_integ() {
  [ -n "$PLUGIN_SRC_REF" ] || { echo "skipped: PLUGIN_SRC_REF is empty"; return 2; }
  rm -rf "$ROOT/.plug-src" && git clone -q --filter=blob:none "https://github.com/$PLUGIN_REPO.git" "$ROOT/.plug-src" \
    && git -C "$ROOT/.plug-src" checkout -q "$PLUGIN_SRC_REF" || return 1
  echo "source: $(git -C "$ROOT/.plug-src" log -1 --format='%h %s')"
  docker run --rm -v "$ROOT/.plug-src:/src" -w /src -e CARGO_BUILD_JOBS=4 "$PLUGIN_RUST" sh -c \
    'apt-get update -qq && apt-get install -y -qq --no-install-recommends libdbus-1-dev pkg-config > /dev/null && cargo build --release --locked --features hcp'
}
( build_integ > "$LOGS/plugin-integ-build.txt" 2>&1; echo $? > "$OUT/.integ-rc" ) &
INTEG_PID=$!
step yarn-install bash -c 'yarn install --immutable > "$0/yarn-install.txt" 2>&1' "$LOGS" || { tail -40 "$LOGS/yarn-install.txt"; die yarn install; }
step build-packages bash -c 'yarn build:packages > "$0/build-packages.txt" 2>&1' "$LOGS" || { tail -40 "$LOGS/build-packages.txt"; die build:packages; }

# The wallet's own mediator: its invitation goes into app/.env, which the build bakes in.
cp app/.env.sample app/.env && echo "E2E_CLOCKS=short" >> app/.env
node scripts/local-mediator.js --endpoint "http://$MEDIATOR" --fresh > "$LOGS/mediator.txt" 2>&1 &
step mediator timeout 300 bash -c 'until grep -q "MEDIATOR_URL.* updated" "$0"; do sleep 3; done' "$LOGS/mediator.txt" \
  || { tail -40 "$LOGS/mediator.txt"; die "the wallet's mediator did not start"; }

# The emulator, with a writable system: the job's CA goes into the system store and the stack's names into the
# hosts file once they boot.
emulator -avd "$AVD_A" -port 5554 -writable-system -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect -camera-back none -camera-front none > "$LOGS/emulator-a.txt" 2>&1 &

cd app/android || die "no app/android"
echo "sdk.dir=$ANDROID_HOME" > local.properties
step codegen bash -c './gradlew generateCodegenArtifactsFromSchema --console=plain --warn > "$0/codegen.txt" 2>&1' "$LOGS" || { tail -60 "$LOGS/codegen.txt"; die codegen; }
step gradle bash -c './gradlew assembleDebug -PreactNativeArchitectures=x86_64 -PreactNativeDebugArchitectures=x86_64 --console=plain --warn > "$0/gradle.txt" 2>&1' "$LOGS" \
  || { tail -60 "$LOGS/gradle.txt"; die gradle; }
cd "$ROOT"
APK=$ROOT/app/android/app/build/outputs/apk/debug/app-debug.apk
[ -f "$APK" ] || die "no debug APK"

step stack-wait bash -c "while kill -0 $STACK_PID 2>/dev/null; do sleep 5; done"
cat "$LOGS/stack-up.txt" | grep -vE '^\s*$' | tail -30
[ "$(cat "$OUT/.stack-rc" 2>/dev/null)" = 0 ] || die "the VTA stack did not come up (logs/stack-up.txt)"
. "$STACK_STATE/stack.env"
{ echo "commit=$(git rev-parse HEAD)"; echo "apk=$(basename "$APK") $(du -h "$APK" | cut -f1) sha256=$(sha256sum "$APK" | cut -c1-12)"; echo "brand=$(cat brands/active.json)"
  echo "vta=$VTA_DID"; echo "vta-a=$VTA_A_DID"; echo "vta-b=$VTA_B_DID"; echo "vtc=$VTC_DID"; echo "mediator=$MEDIATOR_DID"; echo "dids=$DIDS_DID"; } | tee "$OUT/build.txt"

# The agent plugin, the fork's Linux release, its archive checked against the release's SHA256SUMS; the stub turn
# command and the stand-in `claude` beside it. One container on the stack's network runs every plugin command: the
# stack's names point at the proxy there and it trusts the job's CA (as compose.yml's services do), and it runs as this
# user, so what the plugin writes under $PLUG stays readable here. A container has no OS credential store (Linux's is
# the desktop's D-Bus Secret Service), and without one `pair` stops at "minting the pairing identity: keyring entry
# error: No default store has been set"; VTI_SECURE_STORE=file is the SDK's own setting for a host with none: the
# plugin's keys go in a file at 0600 under its home, which dies with the job.
fetch_plugin() {
  local base="https://github.com/$PLUGIN_REPO/releases/download/$PLUGIN_TAG" tgz=vta-agent-memory-x86_64-unknown-linux-gnu.tar.gz want got
  rm -rf "$PLUG" && mkdir -p "$PLUG/bin" "$PLUG/home" "$PLUG/agent" || return 1
  curl -fsSL --retry 3 -o "$PLUG/$tgz" "$base/$tgz" && curl -fsSL --retry 3 -o "$PLUG/SHA256SUMS" "$base/SHA256SUMS" || return 1
  want=$(awk -v f="$tgz" '$2 == f {print $1}' "$PLUG/SHA256SUMS"); got=$(sha256sum "$PLUG/$tgz" | cut -c1-64)
  [ -n "$want" ] && [ "$want" = "$got" ] || { echo "sha256 $got, the release says ${want:-nothing}"; return 1; }
  tar xzf "$PLUG/$tgz" -C "$PLUG/bin" && rm -f "$PLUG/$tgz" || return 1
  cp e2e/cloud/agent/turn.sh e2e/cloud/agent/claude "$PLUG/agent/" && chmod +x "$PLUG/agent/"* || return 1
  echo "plugin $PLUGIN_TAG ($want)"
}
step plugin fetch_plugin || die "the plugin release could not be fetched or did not match its SHA256SUMS"
step plugin-integ-wait bash -c "while kill -0 $INTEG_PID 2>/dev/null; do sleep 10; done"
PLUGIN_INTEG_BIN= PLUGIN_INTEG_LABEL="not built (logs/plugin-integ-build.txt)"
if [ "$(cat "$OUT/.integ-rc" 2>/dev/null)" = 0 ] && [ -x "$ROOT/.plug-src/target/release/vta-agent-memory" ]; then
  mkdir -p "$PLUG/bin-integ" && cp "$ROOT/.plug-src/target/release/vta-agent-memory" "$PLUG/bin-integ/"
  PLUGIN_INTEG_BIN=/plug/bin-integ/vta-agent-memory
  PLUGIN_INTEG_LABEL="integration at $(git -C "$ROOT/.plug-src" rev-parse --short=9 HEAD), built here"
fi
echo "integration plugin: $PLUGIN_INTEG_LABEL; $(grep -E '^source:|Finished|^error' "$LOGS/plugin-integ-build.txt" | tail -3 | tr '\n' ' ')" | tee -a "$OUT/build.txt"
# The image: the stack's VTC image, already pulled, whose Debian base carries the libraries the plugin's Linux build
# links (libdbus-1, libssl3); a bare debian:bookworm-slim lacks libdbus-1. Only its base is used: the entrypoint is
# replaced, and nothing of the VTC runs in it.
PLUGIN_IMAGE=${PLUGIN_IMAGE:-$(docker inspect -f '{{.Config.Image}}' "${COMPOSE_PROJECT_NAME}-vtc-1" 2>/dev/null)}
[ -n "$PLUGIN_IMAGE" ] || die "no image for the plugin's container (the stack's VTC container was not found)"
# Who the plugin runs as, so that what it writes under $PLUG is this user's: under a rootless docker daemon, the
# container's root is this user (and any other uid there maps to a subordinate one, which cannot write $PLUG); under a
# rootful one, this user's own uid.
if docker info -f '{{json .SecurityOptions}}' 2>/dev/null | grep -q rootless; then RUNAS=0:0; else RUNAS="$(id -u):$(id -g)"; fi
echo "plugin runs as $RUNAS in its container ($(docker info -f '{{json .SecurityOptions}}' 2>/dev/null | grep -q rootless && echo 'rootless docker' || echo 'rootful docker'))"
docker rm -f "$BOX" > /dev/null 2>&1
step plugin-box docker run -d --name "$BOX" --entrypoint sleep --label com.docker.compose.project=$COMPOSE_PROJECT_NAME --network "${COMPOSE_PROJECT_NAME}_lab" \
  $(for n in mediator vta vta-a vta-b vtc dids; do printf -- '--add-host %s.ci.keyring.test:192.88.99.10 ' $n; done) \
  --user "$RUNAS" -e HOME=/plug/home -e XDG_CONFIG_HOME=/plug/home/.config -e VTA_AGENT_MEMORY_CONFIG=/plug/home/config.json \
  -e SSL_CERT_FILE=/certs/bundle.pem -e PATH=/plug/bin:/plug/agent:/usr/local/bin:/usr/bin:/bin -e VTI_SECURE_STORE=file \
  -v "$STACK_STATE/certs/bundle.pem:/certs/bundle.pem:ro" -v "$STACK_STATE/certs/bundle.pem:/etc/ssl/certs/ca-certificates.crt:ro" \
  -v "$PLUG:/plug" "$PLUGIN_IMAGE" infinity || die "the plugin's container did not start"
v=$(docker exec "$BOX" vta-agent-memory --version 2>&1 | head -1); echo "plugin: $v" | tee -a "$OUT/build.txt"
case "$v" in *"error while loading"*|"") die "the plugin does not run in its container: $v";; esac

# The instrument: one log line after each of D63's mailbox reads (pairClaim/channel.ts, readMailboxFile), saying what
# fetch's response.url, redirected and status held on the phone. Job only; put back on the way out.
perl -0pi -e "s/(const response = await fetchImpl\(url, \{ signal: controller.signal, redirect: 'error' \}\)\n)/\$1    console.log('[e2e] mailbox read ' + JSON.stringify({ url, responseUrl: response.url === undefined ? '(undefined)' : response.url, urlType: typeof response.url, redirected: response.redirected, status: response.status }))\n/" "$CHANNEL"
[ "$(grep -c '\[e2e\] mailbox read' "$CHANNEL")" = 1 ] || die "the mailbox read instrument did not go into $CHANNEL"
(cd app && yarn start --host 127.0.0.1 > "$LOGS/metro.txt" 2>&1) &
step metro timeout 180 bash -c 'until curl -s http://127.0.0.1:8081/status | grep -q running; do sleep 3; done' || { tail -30 "$LOGS/metro.txt"; die "Metro did not start"; }
step warm-bundle curl -sf -o /dev/null --max-time 900 "http://127.0.0.1:8081/index.bundle?platform=android&dev=true&minify=false" || die "Metro did not build the bundle"
echo '{ "server": { "address": "127.0.0.1" } }' > e2e/.appiumrc.json

boot_wait() { timeout 600 bash -c "adb -s $1 wait-for-device; until [ \"\$(adb -s $1 shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')\" = 1 ]; do sleep 2; done"; }
step boot bash -c "$(declare -f boot_wait); boot_wait $A" || { tail -20 "$LOGS/emulator-a.txt"; die "the emulator did not boot"; }

# The job's CA into each system store (by its subject_hash_old name, as Android names them), the stack's names to
# 127.0.0.1, and the device's :443 to the host's 127.0.0.1:8443 (the proxy). Verification off and one reboot first,
# so /system can be remounted writable.
CA=$STACK_STATE/certs/ca.crt H=$(openssl x509 -subject_hash_old -noout -in "$CA")
{ cat "$CA"; openssl x509 -in "$CA" -noout -text -fingerprint; } > "$STACK_STATE/$H.0"
HOSTS="127.0.0.1 mediator.ci.keyring.test vta.ci.keyring.test vta-a.ci.keyring.test vta-b.ci.keyring.test vtc.ci.keyring.test dids.ci.keyring.test"
trust() {
  local e=$1
  adb -s $e root >/dev/null; sleep 3; adb -s $e wait-for-device
  adb -s $e shell avbctl disable-verification >/dev/null 2>&1; adb -s $e reboot; sleep 5
  boot_wait $e || return 1
  adb -s $e root >/dev/null; sleep 3; adb -s $e wait-for-device
  adb -s $e remount 2>&1 | tail -1
  adb -s $e push "$STACK_STATE/$H.0" "/system/etc/security/cacerts/$H.0" >/dev/null && adb -s $e shell chmod 644 "/system/etc/security/cacerts/$H.0" || return 1
  adb -s $e shell "echo '$HOSTS' >> /system/etc/hosts" || return 1
  adb -s $e reverse tcp:443 tcp:8443 >/dev/null || return 1
  echo "$e: CA $H.0 $(adb -s $e shell ls -la /system/etc/security/cacerts/$H.0 | awk '{print $1, $5}'); hosts $(adb -s $e shell grep -c ci.keyring.test /system/etc/hosts); reverse $(adb -s $e reverse --list | grep -c 8443)"
}
step trust bash -c "$(declare -f boot_wait trust); CA=$CA H=$H HOSTS='$HOSTS' STACK_STATE=$STACK_STATE; trust $A" | tee "$LOGS/trust.txt"
grep -q 'reverse 1' "$LOGS/trust.txt" || die "the CA, hosts or reverse did not take on the emulator"
for e in $A; do echo "$e: $(adb -s $e emu avd name 2>/dev/null | head -1 | tr -d '\r'), API $(adb -s $e shell getprop ro.build.version.sdk | tr -d '\r')"; done
step settle bash e2e/gate/ci/android-settle.sh $A 180
step e2e-install bash -c 'cd e2e && npm ci --no-audit --no-fund > "$0/npm-ci.txt" 2>&1' "$LOGS" || { tail -30 "$LOGS/npm-ci.txt"; die "npm ci"; }

REC=$OUT/.recording; touch "$REC"
for e in $A; do
  ( n=1; while [ -f "$REC" ]; do adb -s $e shell screenrecord --time-limit 170 --bit-rate 2000000 "/sdcard/agent-$(printf %02d $n).mp4" >/dev/null 2>&1; n=$((n + 1)); done ) &
  adb -s $e logcat -c; adb -s $e logcat -v threadtime > "$LOGS/logcat-$e.txt" 2>&1 &
done
( while [ -f "$REC" ]; do for e in $A; do adb -s $e exec-out screencap -p > "$RUN/screen-$e-$(date -u +%H%M%S).png" 2>/dev/null; done; sleep 15; done ) &

export ANDROID_APK=$APK ANDROID_AVD=$AVD_A APPIUM_PORT=4723 PLATFORMS=android
export UDID_A=$A OWNER_PIN=$PIN E2E_RUN_DIR=$RUN VTA_A_DID VTC_DID STACK_STATE PLUGIN_CONTAINER=$BOX PLUG D63=${D63:-1}
export PLUGIN_INTEG_BIN PLUGIN_INTEG_LABEL LOGCAT_A=$LOGS/logcat-$A.txt D63_EXTRAS=${D63_EXTRAS:-1} D63_INTEG=${D63_INTEG:-1}
rc=0
step drive bash -c 'cd e2e && timeout 3600 node cloud/agent-chat.mjs > "$0/driver.out" 2>&1' "$RUN" || rc=$?
echo "--- driver: exit $rc"; grep -E '^(ROW|LEG) |\[agent-chat\]' "$RUN/driver.out" | cut -c1-400 | tail -40

rm -f "$REC"
for e in $A; do adb -s $e shell pkill -INT screenrecord >/dev/null 2>&1; done; sleep 4
for e in $A; do
  mkdir -p "$VIDEO/$e"
  for f in $(adb -s $e shell ls /sdcard/ 2>/dev/null | tr -d '\r' | grep -E '^agent-[0-9]+\.mp4$'); do adb -s $e pull "/sdcard/$f" "$VIDEO/$e/$f" >/dev/null 2>&1; done
done
# What the agent kept: each turn's input line, the daemon's logs, the stand-in's calls. Not its home (its keys).
# TalkBack on this image, after the driver (it would take over the screen): is it installed, and does the setting take?
{
  echo "packages: $(adb -s $A shell pm list packages 2>/dev/null | tr -d '\r' | grep -iE 'talkback|marvin|accessibility' | tr '\n' ' ')"
  TB=com.google.android.marvin.talkback/com.google.android.marvin.talkback.TalkBackService
  adb -s $A shell settings put secure enabled_accessibility_services "$TB"; adb -s $A shell settings put secure accessibility_enabled 1; sleep 5
  echo "setting: $(adb -s $A shell settings get secure enabled_accessibility_services | tr -d '\r')"
  echo "running: $(adb -s $A shell dumpsys accessibility 2>/dev/null | tr -d '\r' | grep -iE 'Enabled services|Bound services|talkback' | head -4 | tr '\n' ' ')"
  adb -s $A shell settings put secure enabled_accessibility_services '""'; adb -s $A shell settings put secure accessibility_enabled 0
} > "$RUN/talkback.txt" 2>&1; sed 's/^/talkback /' "$RUN/talkback.txt" | cut -c1-300
mkdir -p "$RUN/agent" && cp "$PLUG"/turns.jsonl "$PLUG"/daemon-*.log "$PLUG"/claude-calls.log "$RUN/agent/" 2>/dev/null
# The D63 attempts' notice files, with the number masked (the driver typed it; it is the pairing's one secret).
grep -h "\[e2e\] mailbox read" "$LOGS/logcat-$A.txt" | cut -c1-400 > "$RUN/mailbox-reads.txt"; echo "mailbox reads: $(wc -l < "$RUN/mailbox-reads.txt"); $(head -1 "$RUN/mailbox-reads.txt" | sed 's/^.*mailbox read //')"
for f in "$PLUG"/home-d63-*/notice.txt; do [ -f "$f" ] && sed -E 's/[0-9]{3}[ -]?[0-9]{3}/<number>/g' "$f" > "$RUN/agent/$(basename "$(dirname "$f")")-notice.txt"; done
echo "agent: $(wc -l < "$PLUG/turns.jsonl" 2>/dev/null || echo 0) turn(s); daemon logs $(ls "$PLUG"/daemon-*.log 2>/dev/null | wc -l); 'flushing stale queued' lines $(cat "$PLUG"/daemon-*.log 2>/dev/null | grep -ci 'flushing stale queued')"
sort -t$'\t' -k2 -n "$OUT/resources.tsv" | tail -1 | awk -F'\t' '{print "peak memory used " $2 " MB at " $1}'
echo "listening: $(ss -Hltnp 2>/dev/null | awk '{print $4}' | sort -u | tr '\n' ' ')"

# The verdict.
row() { grep -E "^ROW $1 (PASS|FAIL|SKIP)" "$RUN/driver.out" | tail -1 | awk '{print $3}'; }
real_ok=1 ctl_ok=0
for r in setup-onboarded setup-linked setup-joined paired daemon-started chat-live daemon-stopped sent-while-stopped held-while-stopped delivered-on-start delivered-once; do
  v=$(row $r); [ "$v" = PASS ] || { echo "real run: $r is ${v:-absent}"; real_ok=0; }
done
[ "$(row control-not-started)" = FAIL ] && [ "$(row control-late-start)" = PASS ] && ctl_ok=1
for r in paired chat-live chat-live-reply held-while-stopped delivered-on-start delivered-once control-not-started control-late-start; do grep -E "^ROW $r " "$RUN/driver.out" | tail -1 | cut -c1-400; done
echo "VERDICT real run: $([ $real_ok = 1 ] && echo PASS || echo FAIL); control: $([ $ctl_ok = 1 ] && echo 'failed as it should' || echo 'did NOT fail as it should') (driver exit $rc)"
d63_ok=1 d63_ctl=0
if [ "${D63:-1}" != 0 ]; then
  need="d63-switch-on d63-mailbox-addresses d63-link d63-number-asked d63-cells-fit d63-paired d63-mailbox-read-url"
  [ "${D63_EXTRAS:-1}" = 0 ] || need="$need d63-wrong-number d63-expired"
  for r in $need; do v=$(row $r); [ "$v" = PASS ] || { echo "D63: $r is ${v:-absent}"; d63_ok=0; }; done
  [ "$(row d63-switch-off)" = FAIL ] && grep -E '^ROW d63-switch-off FAIL' "$RUN/driver.out" | grep -q ' refused: ' && d63_ctl=1
  for r in d63-switch-off d63-switch-on d63-mailbox-addresses d63-link d63-number-asked d63-cells-fit d63-paired d63-wrong-number d63-expired d63-paired-integ d63-mailbox-read-url; do grep -E "^ROW $r " "$RUN/driver.out" | tail -1 | cut -c1-400; done
  echo "VERDICT D63 pairing with the switch on (fork.19: $need): $([ $d63_ok = 1 ] && echo PASS || echo FAIL); switch off: $([ $d63_ctl = 1 ] && echo 'did not pair, as it should' || echo 'did NOT fail as it should') (today's pairing with the switch on: $(row paired))"
  if [ "${D63_INTEG:-1}" != 0 ]; then
    echo "VERDICT D63 pairing with the integration plugin ($PLUGIN_INTEG_LABEL): $(row d63-paired-integ)"
    [ "$(row d63-paired-integ)" = PASS ] || d63_ok=0
  fi
else
  d63_ctl=1
fi
[ $real_ok = 1 ] && [ $ctl_ok = 1 ] && [ $d63_ok = 1 ] && [ $d63_ctl = 1 ] && exit 0
exit 3
