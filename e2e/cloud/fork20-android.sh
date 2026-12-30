#!/bin/bash
# The run the agent plugin's next tag rests on, on a cloud runner, with controls. From a checkout:
#   cloudrun run --class emulator-pair --timeout 180m --timestamps --artifact '.cloud-out/**' \
#     -- bash -c "$(cat e2e/cloud/fork20-android.sh)"
# room-agent-android.sh (README, "An agent answering in a room"), with the plugin built at one exact commit
# (PLUGIN_REF, the fork's integration/agent-connect; its sha and the binary's sha256 go into build.txt), and the driver
# e2e/cloud/fork20.mjs: the pairing done the newer way (D63, behind its Developer switch; the switch off first as a
# control, then a paste attempt), the delegation credential's check read from the plugin's log, one chat turn, then
# room-agent.mjs's room rows. After the driver, whether TalkBack is on the image and takes the setting.
#   real run  D63 pairs (number cells within the screen, the number typed into its field); the VDC check passes; a
#             chat turn answers; the agent answers a mention in its room and both phones show it
#   controls  the switch off refuses the code (d63-switch-off FAIL); a mention in a room the agent is not in gets no
#             answer (control-not-added FAIL), while one right after in its own room does
# VTA_IMAGE and VTC_IMAGE (stack-up.sh) choose other VTA and VTC images.
# Exit 0 when the real run passed and the control failed as it should, 3 when either did not, 1 when a setup step
# broke, 4 when this was a second copy of the command and ran nothing.
set -uo pipefail
ROOT=$PWD OUT=$PWD/.cloud-out
LOGS=$OUT/logs VIDEO=$OUT/video RUN=$OUT/run
mkdir -p "$LOGS" "$VIDEO" "$RUN"
BID=org.openvti.keyring A=emulator-5554 B=emulator-5556 AVD_A=${AVD_A:-Pixel_8_API_33} AVD_B=${AVD_B:-Pixel_8_API_33_b}
MEDIATOR=10.0.2.2:3010 PIN=1111
# VTA_A_DID_URL=https://dids.ci.keyring.test/vta-a makes phone A's VTA's DID on the DID host, beside the personas, as the
# Farm has it (the plugin resolves a persona only at its VTA DID's host). Empty: at vta-a.ci.keyring.test, as before.
export VTA_A_DID_URL=${VTA_A_DID_URL:-}
# The agent plugin: the fork's integration/agent-connect at PLUGIN_REF (rooms answered by the daemon), built here.
PLUGIN_REPO=albertoleon7794/vta-agent-memory PLUGIN_REF=${PLUGIN_REF:-58d98f3007e3e07fdab0d6678419fcd88cebc007}
RUST_IMAGE=${RUST_IMAGE:-rust:1.95.0-bookworm} PLUGIN_IMAGE=${PLUGIN_IMAGE:-node:20-bookworm-slim}
PLUG=$ROOT/.plug PSRC=${TMPDIR:-/tmp}/fork20-plugsrc BOX=${COMPOSE_PROJECT_NAME:-civta}-plugin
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
  # Each container's log, then the stack down (compose needs its variables, which stack-up.sh set in its own shell).
  for c in $(docker ps -aq --filter label=com.docker.compose.project=$COMPOSE_PROJECT_NAME 2>/dev/null); do
    n=$(docker inspect -f '{{.Name}}' "$c" 2>/dev/null); docker logs -t "$c" > "$LOGS/stack-${n#/}.txt" 2>&1
  done
  cp "$STACK_STATE"/*.txt "$STACK_STATE"/*.err "$STACK_STATE/stack.env" "$LOGS/" 2>/dev/null
  docker rm -f -v $(docker ps -aq --filter label=com.docker.compose.project=$COMPOSE_PROJECT_NAME) > /dev/null 2>&1
  # The plugin's build container carries no compose label (stack-up.sh removes labelled ones as it starts).
  docker rm -f "$BOX-build" > /dev/null 2>&1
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
# Which DID layout this run uses: vdc-check passes only when VTA a's DID shares the personas' host (the Farm's layout).
if [ -n "$VTA_A_DID_URL" ]; then
  echo "DID layout: VTA a's DID on the DID host ($VTA_A_DID_URL), beside the personas, as the Farm has it"
else
  echo "DID layout: VTA a's DID at vta-a.ci.keyring.test, apart from the personas; vdc-check is expected to FAIL here (PersonaNotResolved). Set VTA_A_DID_URL=https://dids.ci.keyring.test/vta-a for the Farm's layout"
fi
echo "host: $(nproc) cpus, $(free -g | awk '/Mem:/ {print $2}') GB, $(df -h / | tail -1 | awk '{print $4}') free; node $(node -v); commit $(git rev-parse HEAD)"
( while :; do printf '%s\t%s\t%s\t%s\n' "$(date -u +%T)" "$(free -m | awk '/Mem:/ {print $3}')" "$(free -m | awk '/Mem:/ {print $7}')" "$(df -BG / | awk 'NR==2 {print $3+0}')"; sleep 15; done > "$OUT/resources.tsv" ) &

# Who the plugin's containers run as, so that what they write under $PLUG is this user's: under a rootless docker
# daemon, the container's root is this user (and any other uid there maps to a subordinate one, which cannot write
# $PLUG); under a rootful one, this user's own uid.
if docker info -f '{{json .SecurityOptions}}' 2>/dev/null | grep -q rootless; then RUNAS=0:0; else RUNAS="$(id -u):$(id -g)"; fi
# The plugin, built from its source at PLUGIN_REF in a rust container, beside everything else: the binary into
# $PLUG/bin; its source outside the checkout, so Metro does not watch it. The release workflow's own build line (libdbus-1-dev and pkg-config for the keyring dependency).
build_plugin() {
  rm -rf "$PSRC" "$PLUG" && mkdir -p "$PSRC" "$PLUG/bin" "$PLUG/home" "$PLUG/agent" || return 1
  git -C "$PSRC" init -q && git -C "$PSRC" remote add origin "https://github.com/$PLUGIN_REPO.git" \
    && git -C "$PSRC" fetch -q --depth 1 origin "$PLUGIN_REF" && git -C "$PSRC" checkout -q FETCH_HEAD || return 1
  echo "plugin source $(git -C "$PSRC" rev-parse HEAD) ($(git -C "$PSRC" log -1 --format=%s | cut -c1-80))"
  docker rm -f "$BOX-build" > /dev/null 2>&1
  docker run --rm --name "$BOX-build" -v "$PSRC:/src" -v "$PLUG/bin:/out" -e CARGO_BUILD_JOBS="${CARGO_BUILD_JOBS:-4}" -w /src "$RUST_IMAGE" sh -c \
    "apt-get update -qq && apt-get install -y -qq --no-install-recommends libdbus-1-dev pkg-config >/dev/null \
     && cargo build --release --locked --features hcp && cp target/release/vta-agent-memory /out/ \
     && chown -R $RUNAS /out /src" || return 1
  [ -x "$PLUG/bin/vta-agent-memory" ] || return 1
  echo "plugin binary sha256 $(sha256sum "$PLUG/bin/vta-agent-memory" | cut -c1-64)"
}
# With VTI_REF the VTA and VTC images build beside the app (two cargo builds): the plugin's build and the emulators
# wait until the stack is up, so the three builds and the emulators do not run out of memory together (the emulators
# were killed and the plugin's build failed when they did).
start_plugin() { ( build_plugin > "$LOGS/plugin-build.txt" 2>&1; echo $? > "$OUT/.plugin-rc" ) & PLUGIN_PID=$!; }
start_emulators() {
  emulator -avd "$AVD_A" -port 5554 -writable-system -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect -camera-back none -camera-front none > "$LOGS/emulator-a.txt" 2>&1 &
  emulator -avd "$AVD_B" -port 5556 -writable-system -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect -camera-back none -camera-front none > "$LOGS/emulator-b.txt" 2>&1 &
}
[ -n "${VTI_REF:-}" ] || start_plugin

# VTI_REF: the VTA and the VTC built here from that commit of verifiable-trust-infrastructure (no published image), the
# VTA with the VTI Dockerfile and the stack's features, the VTC with openvti-starter's vtc.Dockerfile at STARTER_REF, at
# the commit's own rust toolchain. Local tags, used by stack-up.sh as they are; nothing is pushed anywhere.
VTI_REF=${VTI_REF:-} STARTER_REF=${STARTER_REF:-837725ad7835fe85529c11f8c053fe4ae1cd82be}
VTA_FEATURES=${VTA_FEATURES:-setup,rest,didcomm,tsp,cli-synthesis,aws-secrets,webvh,hcp}
[ -n "$VTI_REF" ] && export VTA_IMAGE=ci-vta:${VTI_REF:0:12} VTC_IMAGE=ci-vtc:${VTI_REF:0:12}
build_vti() {
  local src=${TMPDIR:-/tmp}/room-agent-vti rv a b
  rm -rf "$src" && mkdir -p "$src" && git -C "$src" init -q && git -C "$src" remote add origin https://github.com/OpenVTC/verifiable-trust-infrastructure.git \
    && git -C "$src" fetch -q --depth 1 origin "$VTI_REF" && git -C "$src" checkout -q FETCH_HEAD || return 1
  echo "VTI source $(git -C "$src" rev-parse HEAD) ($(git -C "$src" log -1 --format=%s | cut -c1-80))"
  curl -fsSL --retry 3 -o "$src/vtc.Dockerfile" "https://raw.githubusercontent.com/bmiller59/openvti-starter/$STARTER_REF/docker/vtc.Dockerfile" || return 1
  rv=$(sed -nE 's/^channel *= *"([^"]+)".*/\1/p' "$src/rust-toolchain.toml" 2>/dev/null | head -1)
  echo "rust toolchain ${rv:-unknown}; VTA features $VTA_FEATURES"
  ( DOCKER_BUILDKIT=1 docker build -t "$VTA_IMAGE" --build-arg FEATURES="$VTA_FEATURES" "$src" > "$LOGS/vta-image-build.txt" 2>&1 ) & a=$!
  ( DOCKER_BUILDKIT=1 docker build -t "$VTC_IMAGE" -f "$src/vtc.Dockerfile" ${rv:+--build-arg RUST_VERSION=$rv} "$src" > "$LOGS/vtc-image-build.txt" 2>&1 ) & b=$!
  wait $a || { echo "the VTA image did not build"; tail -30 "$LOGS/vta-image-build.txt"; return 1; }
  wait $b || { echo "the VTC image did not build"; tail -30 "$LOGS/vtc-image-build.txt"; return 1; }
  echo "built $VTA_IMAGE $(docker image inspect -f '{{.Id}}' "$VTA_IMAGE" | cut -c1-19), $VTC_IMAGE $(docker image inspect -f '{{.Id}}' "$VTC_IMAGE" | cut -c1-19)"
}

# The stack first (its DID host is built here, and the VTA and VTC with VTI_REF), beside yarn install.
( s=$SECONDS; if [ -n "$VTI_REF" ]; then build_vti > "$LOGS/vti-build.txt" 2>&1 || { echo 9 > "$OUT/.stack-rc"; exit; }; echo "VTI images built in $((SECONDS - s)) s" >> "$LOGS/vti-build.txt"; fi
  bash -c 'source e2e/cloud/vta/stack-up.sh' > "$LOGS/stack-up.txt" 2>&1; echo $? > "$OUT/.stack-rc" ) &
STACK_PID=$!
step yarn-install bash -c 'yarn install --immutable > "$0/yarn-install.txt" 2>&1' "$LOGS" || { tail -40 "$LOGS/yarn-install.txt"; die yarn install; }
step build-packages bash -c 'yarn build:packages > "$0/build-packages.txt" 2>&1' "$LOGS" || { tail -40 "$LOGS/build-packages.txt"; die build:packages; }

# The wallet's own mediator: its invitation goes into app/.env, which the build bakes in.
cp app/.env.sample app/.env && echo "E2E_CLOCKS=short" >> app/.env
node scripts/local-mediator.js --endpoint "http://$MEDIATOR" --fresh > "$LOGS/mediator.txt" 2>&1 &
step mediator timeout 300 bash -c 'until grep -q "MEDIATOR_URL.* updated" "$0"; do sleep 3; done' "$LOGS/mediator.txt" \
  || { tail -40 "$LOGS/mediator.txt"; die "the wallet's mediator did not start"; }

# Both emulators, with a writable system: the job's CA goes into the system store and the stack's names into the
# hosts file once they boot.
[ -n "${VTI_REF:-}" ] || start_emulators

cd app/android || die "no app/android"
echo "sdk.dir=$ANDROID_HOME" > local.properties
step codegen bash -c './gradlew generateCodegenArtifactsFromSchema --console=plain --warn > "$0/codegen.txt" 2>&1' "$LOGS" || { tail -60 "$LOGS/codegen.txt"; die codegen; }
step gradle bash -c './gradlew assembleDebug -PreactNativeArchitectures=x86_64 -PreactNativeDebugArchitectures=x86_64 --console=plain --warn > "$0/gradle.txt" 2>&1' "$LOGS" \
  || { tail -60 "$LOGS/gradle.txt"; die gradle; }
cd "$ROOT"
APK=$ROOT/app/android/app/build/outputs/apk/debug/app-debug.apk
[ -f "$APK" ] || die "no debug APK"

step stack-wait bash -c "while kill -0 $STACK_PID 2>/dev/null; do sleep 5; done"
[ -n "${VTI_REF:-}" ] && { start_plugin; start_emulators; }
cat "$LOGS/stack-up.txt" | grep -vE '^\s*$' | tail -30
[ -n "$VTI_REF" ] && { cat "$LOGS/vti-build.txt"; grep -E '^(VTI source|built|VTI images)' "$LOGS/vti-build.txt" >> "$OUT/build.txt"; }
[ "$(cat "$OUT/.stack-rc" 2>/dev/null)" = 0 ] || die "the VTA stack did not come up (logs/stack-up.txt)"
# The VTC's DID log as it serves it (read only), and its latest state's @context, which the app's DID check reads.
curl -s --max-time 15 http://127.0.0.1:8272/.well-known/did.jsonl > "$RUN/vtc-did.jsonl"
echo "VTC did.jsonl: $(wc -l < "$RUN/vtc-did.jsonl") entr(ies); latest @context: $(tail -1 "$RUN/vtc-did.jsonl" | node -e 'let s="";process.stdin.on("data",c=>s+=c).on("end",()=>{try{console.log(JSON.stringify(JSON.parse(s).state["@context"]))}catch(e){console.log("unreadable: "+e.message)}})')"
. "$STACK_STATE/stack.env"
{ echo "commit=$(git rev-parse HEAD)"; echo "apk=$(basename "$APK") $(du -h "$APK" | cut -f1) sha256=$(sha256sum "$APK" | cut -c1-12)"; echo "brand=$(cat brands/active.json)"
  echo "vta=$VTA_DID"; echo "vta-a=$VTA_A_DID"; echo "vta-b=$VTA_B_DID"; echo "vtc=$VTC_DID"; echo "mediator=$MEDIATOR_DID"; echo "dids=$DIDS_DID"; } | tee "$OUT/build.txt"

# The plugin's build, then its container: the stub turn command and the stand-in `claude` beside it. One container on
# the stack's network runs every plugin command: the stack's names point at the proxy there and it trusts the job's CA
# (as compose.yml's services do), and it runs as this user. The image is node's Debian bookworm (the stand-in `claude`
# is a node script) with libdbus-1-3 added, which the plugin links. A container has no OS credential store, so
# VTI_SECURE_STORE=file (the SDK's own setting for a host with none; agent-android.sh): the plugin's keys go in a file
# at 0600 under its home, which dies with the job. RUST_LOG gives the daemon's room read and write lines.
step plugin-build bash -c "while kill -0 $PLUGIN_PID 2>/dev/null; do sleep 5; done"
tail -5 "$LOGS/plugin-build.txt"
[ "$(cat "$OUT/.plugin-rc" 2>/dev/null)" = 0 ] || { tail -40 "$LOGS/plugin-build.txt"; die "the plugin did not build (logs/plugin-build.txt)"; }
cp e2e/cloud/room-agent/turn.sh e2e/cloud/room-agent/claude e2e/cloud/room-agent/claude-room.mjs "$PLUG/agent/" && chmod +x "$PLUG/agent/"* || die "the stubs"
echo "plugin runs as $RUNAS in its container ($(docker info -f '{{json .SecurityOptions}}' 2>/dev/null | grep -q rootless && echo 'rootless docker' || echo 'rootful docker'))"
docker rm -f "$BOX" > /dev/null 2>&1
step plugin-box docker run -d --name "$BOX" --entrypoint sleep --label com.docker.compose.project=$COMPOSE_PROJECT_NAME --network "${COMPOSE_PROJECT_NAME}_lab" \
  $(for n in mediator vta vta-a vta-b vtc dids; do printf -- '--add-host %s.ci.keyring.test:192.88.99.10 ' $n; done) \
  --user "$RUNAS" -e HOME=/plug/home -e XDG_CONFIG_HOME=/plug/home/.config -e VTA_AGENT_MEMORY_CONFIG=/plug/home/config.json \
  -e SSL_CERT_FILE=/certs/bundle.pem -e PATH=/plug/bin:/plug/agent:/usr/local/bin:/usr/bin:/bin -e VTI_SECURE_STORE=file \
  -e RUST_LOG=warn,vta_agent_memory=debug \
  -v "$STACK_STATE/certs/bundle.pem:/certs/bundle.pem:ro" -v "$STACK_STATE/certs/bundle.pem:/etc/ssl/certs/ca-certificates.crt:ro" \
  -v "$PLUG:/plug" "$PLUGIN_IMAGE" infinity || die "the plugin's container did not start"
step plugin-libs docker exec -u 0 "$BOX" sh -c 'apt-get update -qq && apt-get install -y -qq --no-install-recommends libdbus-1-3 >/dev/null' || die "libdbus-1-3 in the plugin's container"
v=$(docker exec "$BOX" vta-agent-memory --version 2>&1 | head -1); echo "plugin: $v ($PLUGIN_REF)" | tee -a "$OUT/build.txt"
case "$v" in *"error while loading"*|"") die "the plugin does not run in its container: $v";; esac
echo "stand-in claude: $(docker exec "$BOX" sh -c 'command -v claude; node -v')" | tr '\n' ' '; echo

(cd app && yarn start --host 127.0.0.1 > "$LOGS/metro.txt" 2>&1) &
step metro timeout 180 bash -c 'until curl -s http://127.0.0.1:8081/status | grep -q running; do sleep 3; done' || { tail -30 "$LOGS/metro.txt"; die "Metro did not start"; }
step warm-bundle curl -sf -o /dev/null --max-time 900 "http://127.0.0.1:8081/index.bundle?platform=android&dev=true&minify=false" || die "Metro did not build the bundle"
echo '{ "server": { "address": "127.0.0.1" } }' > e2e/.appiumrc.json

boot_wait() { timeout 600 bash -c "adb -s $1 wait-for-device; until [ \"\$(adb -s $1 shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')\" = 1 ]; do sleep 2; done"; }
step boot bash -c "$(declare -f boot_wait); boot_wait $A && boot_wait $B" || { tail -20 "$LOGS/emulator-a.txt" "$LOGS/emulator-b.txt"; die "the emulators did not boot"; }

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
step trust bash -c "$(declare -f boot_wait trust); CA=$CA H=$H HOSTS='$HOSTS' STACK_STATE=$STACK_STATE; trust $A & trust $B & wait" | tee "$LOGS/trust.txt"
grep -c 'reverse 1' "$LOGS/trust.txt" | grep -q 2 || die "the CA, hosts or reverse did not take on both emulators"
for e in $A $B; do echo "$e: $(adb -s $e emu avd name 2>/dev/null | head -1 | tr -d '\r'), API $(adb -s $e shell getprop ro.build.version.sdk | tr -d '\r')"; done
step settle bash -c "bash e2e/gate/ci/android-settle.sh $A 180; bash e2e/gate/ci/android-settle.sh $B 180"
step e2e-install bash -c 'cd e2e && npm ci --no-audit --no-fund > "$0/npm-ci.txt" 2>&1' "$LOGS" || { tail -30 "$LOGS/npm-ci.txt"; die "npm ci"; }

REC=$OUT/.recording; touch "$REC"
for e in $A $B; do
  ( n=1; while [ -f "$REC" ]; do adb -s $e shell screenrecord --time-limit 170 --bit-rate 2000000 "/sdcard/room-$(printf %02d $n).mp4" >/dev/null 2>&1; n=$((n + 1)); done ) &
  adb -s $e logcat -c; adb -s $e logcat -v threadtime > "$LOGS/logcat-$e.txt" 2>&1 &
done
( while [ -f "$REC" ]; do for e in $A $B; do adb -s $e exec-out screencap -p > "$RUN/screen-$e-$(date -u +%H%M%S).png" 2>/dev/null; done; sleep 15; done ) &

export ANDROID_APK=$APK ANDROID_AVD=$AVD_A ANDROID_AVD2=$AVD_B APPIUM_PORT=4723 PLATFORMS=android,android
export UDID_A=$A UDID_B=$B OWNER_PIN=$PIN E2E_RUN_DIR=$RUN VTA_A_DID VTA_B_DID VTC_DID STACK_STATE PLUGIN_CONTAINER=$BOX PLUG SHORT=${SHORT:-0} VDC_ONLY=${VDC_ONLY:-0}
rc=0
grep -E '^plugin (source|binary sha256)' "$LOGS/plugin-build.txt" | tee -a "$OUT/build.txt"
step drive bash -c 'cd e2e && timeout 5400 node cloud/fork20.mjs > "$0/driver.out" 2>&1' "$RUN" || rc=$?
echo "--- driver: exit $rc"; grep -E '^(ROW|LEG) |\[fork20\]' "$RUN/driver.out" | cut -c1-400 | tail -60
# The access entries at phone A's VTA after the run (the agent's among them, as the phone granted and widened it), as
# the VTA lists them. Read only.
node e2e/cloud/vta/stack.mjs acl-list a > "$RUN/acl-vta-a.jsonl" 2> "$RUN/acl-vta-a.err"
echo "acl at vta-a: $(wc -l < "$RUN/acl-vta-a.jsonl") entr(ies)"; grep -i 'agent' "$RUN/acl-vta-a.jsonl" | cut -c1-900 | head -4
# TalkBack on this image, after the driver (it would take over the screen): installed, and does the setting take?
{
  echo "packages: $(adb -s $A shell pm list packages 2>/dev/null | tr -d '\r' | grep -iE 'talkback' | tr '\n' ' ')"
  TB=com.google.android.marvin.talkback/com.google.android.marvin.talkback.TalkBackService
  adb -s $A shell settings put secure enabled_accessibility_services "$TB"; adb -s $A shell settings put secure accessibility_enabled 1; sleep 5
  echo "setting: $(adb -s $A shell settings get secure enabled_accessibility_services | tr -d '\r')"
  echo "running: $(adb -s $A shell dumpsys accessibility 2>/dev/null | tr -d '\r' | grep -iE 'Bound services|Enabled services' | head -2 | tr '\n' ' ' | cut -c1-300)"
  adb -s $A shell settings put secure enabled_accessibility_services '""'; adb -s $A shell settings put secure accessibility_enabled 0
} > "$RUN/talkback.txt" 2>&1; sed 's/^/talkback /' "$RUN/talkback.txt" | cut -c1-300

rm -f "$REC"
for e in $A $B; do adb -s $e shell pkill -INT screenrecord >/dev/null 2>&1; done; sleep 4
for e in $A $B; do
  mkdir -p "$VIDEO/$e"
  for f in $(adb -s $e shell ls /sdcard/ 2>/dev/null | tr -d '\r' | grep -E '^room-[0-9]+\.mp4$'); do adb -s $e pull "/sdcard/$f" "$VIDEO/$e/$f" >/dev/null 2>&1; done
done
# What the agent kept: its turns' input lines, the daemon's logs, the stand-in's calls and steps, its room files and
# its own log. Not its home's keys (the secure store file and the session store stay in the container's home).
mkdir -p "$RUN/agent"
cp "$PLUG"/turns.jsonl "$PLUG"/daemon-*.log "$PLUG"/claude-calls.log "$PLUG"/room-turns.jsonl "$RUN/agent/" 2>/dev/null
for f in connect-rooms.json connect-room-reads.json connect-room-inbox.jsonl connect-room-outbox.jsonl connect-room-outbox.jsonl.cursor connect-room-writes.jsonl connect-introduction.json vta-agent-memory.log room-session/last-turn.log room-session/turn-starts.json; do
  for d in "$PLUG/home" "$PLUG/home/.config/vta-agent-memory" "$PLUG/home/.config"; do [ -f "$d/$f" ] && cp "$d/$f" "$RUN/agent/$(echo "$f" | tr / _)"; done
done
echo "agent: $(wc -l < "$PLUG/turns.jsonl" 2>/dev/null || echo 0) turn(s); $(wc -l < "$PLUG/claude-calls.log" 2>/dev/null || echo 0) claude call(s); kept $(ls "$RUN/agent" | wc -l) file(s)"
# The agent's room read and room write as each side said them: the plugin's room lines (its read passes, refusals and
# writes) and the agent VTA's (vta-a) lines about rooms, from the container logs the cleanup keeps too.
{ echo "== the plugin's room lines"; cat "$PLUG"/daemon-*.log 2>/dev/null | sed 's/\x1b\[[0-9;]*m//g' | grep -iE 'room' | grep -viE 'heartbeat' | cut -c1-500 | head -200
  echo "== vta-a's room lines"; docker logs -t "${COMPOSE_PROJECT_NAME}-vta-a-1" 2>&1 | sed 's/\x1b\[[0-9;]*m//g' | grep -iE 'room|delegate|permissionDenied|present' | cut -c1-500 | head -200
} > "$RUN/room-answers.txt" 2>&1
echo "room answers: $(grep -c . "$RUN/room-answers.txt") line(s) in run/room-answers.txt"; grep -iE 'refus|denied|not read|not written|error' "$RUN/room-answers.txt" | head -12 | cut -c1-400
# The app's "No internet connection" banner: its reachability check GETs the build's MEDIATOR_URL with the query cut
# off (app/src/utils/net-info-config.ts). Recorded only: what the check answered on each phone, and the URL it asks
# (scheme, host and path; no query) with what that path answers from the host.
murl=$(sed -nE 's/^MEDIATOR_URL=//p' app/.env | head -1 | tr -d '"' | sed 's/[?#].*//')
{ echo "MEDIATOR_URL (no query): ${murl:-none}"
  # The emulators' 10.0.2.2 is this host's loopback.
  echo "the host GETs it (10.0.2.2 as 127.0.0.1): $(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "${murl/10.0.2.2/127.0.0.1}" 2>/dev/null)"
  for e in $A $B; do echo "$e: $(grep -c 'reachability check answered' "$LOGS/logcat-$e.txt" 2>/dev/null) check(s); the first:"; grep -h -A8 'reachability check answered' "$LOGS/logcat-$e.txt" 2>/dev/null | head -9 | cut -c19-220; done
} > "$RUN/netinfo.txt" 2>&1
sed 's/^/netinfo: /' "$RUN/netinfo.txt" | head -24
grep -h "Rooms:Agents" "$LOGS"/logcat-*.txt | cut -c1-300 | tail -20 > "$RUN/room-agents-lines.txt"
sort -t$'\t' -k2 -n "$OUT/resources.tsv" | tail -1 | awk -F'\t' '{print "peak memory used " $2 " MB at " $1}'
echo "listening: $(ss -Hltnp 2>/dev/null | awk '{print $4}' | sort -u | tr '\n' ' ')"

# The verdict. EXPECT=pass (the default): the rows must pass, and with SHORT=1 only the short ones. EXPECT=fail (a
# control plugin): the D63 pairing, the chat turn and the room answer must FAIL, for the reason UNTYPED names: the phone
# unpacking the plugin's messages to an authcrypt message with no type, "Unpacked DIDComm v2 authcrypt message {}".
# When no pairing completes, the driver records the chat turn and the room answer as FAIL "not reached: no paired
# agent", and the control then rests on the untyped count.
row() { grep -E "^ROW $1 (PASS|FAIL|SKIP)" "$RUN/driver.out" | tail -1 | awk '{print $3}'; }
untyped=$(awk '/Unpacked DIDComm v2 authcrypt message \{\}/ {n++} /Unpacked DIDComm v2 authcrypt message \{ *$/ {open=1; next} open && /ReactNativeJS: \} *$/ {n++} {open=0} END {print n+0}' "$LOGS/logcat-$A.txt")
echo "the phone's untyped authcrypt unpacks (\"Unpacked DIDComm v2 authcrypt message {}\"): $untyped"
awk '/Unpacked DIDComm v2 authcrypt message \{\}/ {print FNR": "substr($0,1,160); c++} /Unpacked DIDComm v2 authcrypt message \{ *$/ {open=$0; ln=FNR; next} open != "" && /ReactNativeJS: \} *$/ {print ln": "substr(open,1,160)" (then }, no type)"; c++} {open=""} c >= 2 {exit}' "$LOGS/logcat-$A.txt"
# The phone's TYPED unpacks of the plugin's pairing verdicts ("Unpacked DIDComm v2 authcrypt message {" then its
# "type": "…keyring/agent/pair-verdict/1.0…" line): what the fixed plugin must give.
typed=$(awk '/Unpacked DIDComm v2 authcrypt message \{ *$/ {open=1; next} open && /"type": *"[^"]*keyring\/agent\/pair-verdict\/1\.0/ {n++} {open=0} END {print n+0}' "$LOGS/logcat-$A.txt")
echo "the phone's typed unpacks of keyring/agent/pair-verdict/1.0: $typed"
short="d63-switch-on d63-cells-fit d63-number-path paired daemon-started chat-turn settings-handle rooms-made offer-accepted agent-added agent-took-offer agent-baseline mention-posted agent-turn reply-queued reply-on-A reply-on-B reply-author"
for r in d63-switch-off d63-switch-on d63-paste d63-cells-fit d63-number-path paired paired-fallback vdc-check chat-turn agent-added agent-took-offer agent-turn reply-queued reply-on-A reply-on-B reply-author control-not-added control-live-after; do grep -E "^ROW $r " "$RUN/driver.out" | tail -1 | cut -c1-600; done
pv=$(git -C "$PSRC" rev-parse --short=9 HEAD 2>/dev/null)
if [ "${VDC_ONLY:-0}" = 1 ]; then
  ok=1; for r in setup-joined d63-switch-on paired daemon-started vdc-check; do [ "$(row $r)" = PASS ] || { echo "vdc run: $r is $(row $r || true)"; ok=0; }; done
  echo "VERDICT VDC check (plugin $pv; VTA a's DID $(grep -m1 '^VTA_A_DID=' "$STACK_STATE/stack.env" 2>/dev/null | cut -d= -f2)): $([ $ok = 1 ] && echo PASS || echo FAIL) (driver exit $rc)"
  [ $ok = 1 ] && exit 0
  exit 3
fi
if [ "${EXPECT:-pass}" = fail ]; then
  ok=1
  for r in paired chat-turn reply-on-A; do [ "$(row $r)" = FAIL ] || { echo "control: $r is $(row $r || true)"; ok=0; }; done
  [ "$untyped" -gt 0 ] || { echo "control: no untyped authcrypt unpack in the phone's log"; ok=0; }
  echo "VERDICT control plugin $pv: $([ $ok = 1 ] && echo "failed as it should (paired, chat-turn, reply-on-A FAIL; $untyped untyped authcrypt unpack(s) on the phone)" || echo 'BROKEN CONTROL') (driver exit $rc)"
  [ $ok = 1 ] && exit 0
  exit 3
fi
real_ok=1 ctl_ok=0
need="setup-onboarded setup-linked setup-joined $short"
[ "${SHORT:-0}" = 1 ] || need="$need vdc-check"
for r in $need; do
  v=$(row $r); [ "$v" = PASS ] || { echo "real run: $r is ${v:-absent}"; real_ok=0; }
done
[ "$typed" -gt 0 ] || { echo "real run: no typed pair-verdict unpack in the phone's log"; real_ok=0; }
if [ "${SHORT:-0}" = 1 ]; then ctl_ok=1
else
  [ "$(row control-not-added)" = FAIL ] && [ "$(row control-live-after)" = PASS ] \
    && [ "$(row d63-switch-off)" = FAIL ] && grep -E '^ROW d63-switch-off FAIL' "$RUN/driver.out" | grep -q ' refused: ' && ctl_ok=1
fi
echo "VERDICT real run (plugin $pv$([ "${SHORT:-0}" = 1 ] && echo ', short rows')): $([ $real_ok = 1 ] && echo PASS || echo FAIL); controls: $([ "${SHORT:-0}" = 1 ] && echo 'none in this run (short)' || { [ $ctl_ok = 1 ] && echo 'failed as they should' || echo 'did NOT fail as they should'; }); on the phone: $typed typed pair-verdict unpack(s), $untyped untyped (driver exit $rc)"
[ $real_ok = 1 ] && [ $ctl_ok = 1 ] && exit 0
exit 3
