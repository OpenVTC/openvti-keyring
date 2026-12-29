#!/bin/bash
# Three phone checks of the agent and reader screens on one cloud Android emulator, each with a control. From a checkout:
#   cloudrun run --class emulator-pair --timeout 210m --timestamps --artifact '.cloud-out/**' \
#     -- bash -c "$(cat e2e/cloud/hcp-android.sh)"
# The setup is vta-android.sh's (README, "Two phones in one community"), with one phone: the VTA stack inside the job
# (e2e/cloud/vta/), phone A's VTA started with an [hcp] section (HCP_ON_A=1), the wallet's own mediator, a debug APK with
# its JS from Metro. The phone onboards, sets a screen-lock PIN, links its VTA, joins the community (which gives it the
# persona an agent pairing needs) and becomes its VTA's HCP Management Client (`stack.mjs hcp-manage a`). The plugin is
# the released v0.8.4-fork.19 build (and v0.8.4-fork.17, from before its re-ask fix, for one control), checked against
# the release's sha256, run in a container on the stack's network. e2e/cloud/hcp-proofs.mjs drives the rest (README,
# "Prompts, a reader asking again, and an expired code"):
#   prompts  the system's owner prompt carries the act's title on Approve, Extend and "Until you revoke it" (Keep), read
#            off the emulator's own screenshot. Control: the Extend prompt read for Approve's old words, and a screen
#            with no prompt, must FAIL
#   reask    a site connected by one scan asks again by naming the VTA: Requests and the approve screen name it, not
#            "Unnamed reader". Control: the same with fork.17, which must FAIL with "Unnamed reader"
#   expiry   Approve with the code running out while the phone's prompt is up, then the check fails: one error
#            (expired). Control: the same with the fix's screens reverted in the JS (git apply -R of its own diff), which
#            must FAIL with both errors shown
# Exit 0 when every real run passed and every control failed as it should, 3 when any did not, 1 when a setup step
# broke, 4 when this was a second copy of the command and ran nothing. PARTS (default prompts,reask,expiry) picks parts.
set -uo pipefail
ROOT=$PWD OUT=$PWD/.cloud-out
LOGS=$OUT/logs VIDEO=$OUT/video RUN=$OUT/run
mkdir -p "$LOGS" "$VIDEO" "$RUN"
BID=org.openvti.keyring A=emulator-5554 AVD_A=${AVD_A:-Pixel_8_API_33}
MEDIATOR=10.0.2.2:3010 PIN=1111
export STACK_STATE=$ROOT/.stack COMPOSE_PROJECT_NAME=civta HCP_ON_A=1
TOOLS_IMAGE=civta-tools:1
# The plugin's released Linux builds, by tag and the sha256 its release's SHA256SUMS lists.
PLUGIN_URL=https://github.com/albertoleon7794/vta-agent-memory/releases/download
NEW_TAG=v0.8.4-fork.19 NEW_SHA=0e825881fae791c09d8418bb828b09247d12ab5bf8fd694ea62f360ddef5e741
OLD_TAG=v0.8.4-fork.17 OLD_SHA=17214adb5133fca47507c21bf27528cb59479dec712f1f3de8ac09cbe01b7203
step() { local n=$1 s=$SECONDS rc=0; shift; echo "=== $n"; "$@" || rc=$?; echo "[time] $n: $((SECONDS - s)) s (exit $rc)"; printf '%s\t%s\t%s\n' "$n" "$((SECONDS - s))" "$rc" >> "$OUT/steps.tsv"; return $rc; }
die() { echo "BROKEN: $*"; exit 1; }

# One copy at a time (as vta-android.sh): a second copy says where it came from and runs nothing.
exec 9> "$ROOT/.cloud-out/.lock"
if ! flock -n 9; then
  echo "a second copy of this command started (pid $$, parent $PPID: $(ps -o args= -p $PPID 2>/dev/null | cut -c1-120)); leaving it to the first"
  exit 4
fi
# On the way out (as vta-android.sh): the stack's logs kept and the stack taken down, then whatever the job left running
# stopped, sparing this script and its ancestors.
cleanup() {
  local rc=$? cg keep p left
  for c in $(docker ps -aq --filter label=com.docker.compose.project=$COMPOSE_PROJECT_NAME 2>/dev/null); do
    n=$(docker inspect -f '{{.Name}}' "$c" 2>/dev/null); docker logs -t "$c" > "$LOGS/stack-${n#/}.txt" 2>&1
  done
  cp "$STACK_STATE"/*.txt "$STACK_STATE"/*.err "$STACK_STATE/stack.env" "$LOGS/" 2>/dev/null
  docker rm -f -v $(docker ps -aq --filter label=com.docker.compose.project=$COMPOSE_PROJECT_NAME) > /dev/null 2>&1
  docker rm -f $(docker ps -aq --filter name=civta-plugin-) > /dev/null 2>&1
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

# The stack first (its DID host is built here), and the tools image and the plugin's two builds, beside yarn install.
( bash -c 'source e2e/cloud/vta/stack-up.sh' > "$LOGS/stack-up.txt" 2>&1; echo $? > "$OUT/.stack-rc" ) &
STACK_PID=$!
( docker build -q -t "$TOOLS_IMAGE" -f e2e/cloud/tools.Dockerfile e2e/cloud > "$LOGS/tools-build.txt" 2>&1; echo $? > "$OUT/.tools-rc" ) &
TOOLS_PID=$!
PLUGINS=$ROOT/.plugins
fetch_plugin() {
  local tag=$1 sha=$2 dir=$PLUGINS/$1
  mkdir -p "$dir" && curl -fsSL -o "$dir/p.tar.gz" "$PLUGIN_URL/$tag/vta-agent-memory-x86_64-unknown-linux-gnu.tar.gz" || return 1
  [ "$(sha256sum "$dir/p.tar.gz" | cut -d' ' -f1)" = "$sha" ] || { echo "$tag: sha256 is not the release's"; return 1; }
  tar xzf "$dir/p.tar.gz" -C "$dir" && chmod 755 "$dir/vta-agent-memory" && echo "$tag: sha256 $sha (the release's), $(du -h "$dir/vta-agent-memory" | cut -f1)"
}
step plugins bash -c "$(declare -f fetch_plugin); PLUGIN_URL=$PLUGIN_URL PLUGINS=$PLUGINS; fetch_plugin $NEW_TAG $NEW_SHA && fetch_plugin $OLD_TAG $OLD_SHA" | tee "$LOGS/plugins.txt" \
  || die "the plugin's release builds"
grep -c "the release's" "$LOGS/plugins.txt" | grep -q 2 || die "the plugin's release builds did not both check"
step yarn-install bash -c 'yarn install --immutable > "$0/yarn-install.txt" 2>&1' "$LOGS" || { tail -40 "$LOGS/yarn-install.txt"; die yarn install; }
step build-packages bash -c 'yarn build:packages > "$0/build-packages.txt" 2>&1' "$LOGS" || { tail -40 "$LOGS/build-packages.txt"; die build:packages; }

# The wallet's own mediator: its invitation goes into app/.env, which the build bakes in.
cp app/.env.sample app/.env && echo "E2E_CLOCKS=short" >> app/.env
node scripts/local-mediator.js --endpoint "http://$MEDIATOR" --fresh > "$LOGS/mediator.txt" 2>&1 &
step mediator timeout 300 bash -c 'until grep -q "MEDIATOR_URL.* updated" "$0"; do sleep 3; done' "$LOGS/mediator.txt" \
  || { tail -40 "$LOGS/mediator.txt"; die "the wallet's mediator did not start"; }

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
grep -vE '^\s*$' "$LOGS/stack-up.txt" | tail -30
[ "$(cat "$OUT/.stack-rc" 2>/dev/null)" = 0 ] || die "the VTA stack did not come up (logs/stack-up.txt)"
. "$STACK_STATE/stack.env"
step tools-wait bash -c "while kill -0 $TOOLS_PID 2>/dev/null; do sleep 5; done"
[ "$(cat "$OUT/.tools-rc" 2>/dev/null)" = 0 ] || { tail -20 "$LOGS/tools-build.txt"; die "the tools image"; }
docker run --rm "$TOOLS_IMAGE" tesseract --version 2>&1 | head -1
{ echo "commit=$(git rev-parse HEAD)"; echo "apk=$(basename "$APK") $(du -h "$APK" | cut -f1) sha256=$(sha256sum "$APK" | cut -c1-12)"; echo "brand=$(cat brands/active.json)"
  echo "vta-a=$VTA_A_DID"; echo "vtc=$VTC_DID"; echo "mediator=$MEDIATOR_DID"; echo "dids=$DIDS_DID"
  echo "plugin=$NEW_TAG sha256=$NEW_SHA"; echo "plugin-control=$OLD_TAG sha256=$OLD_SHA"; } | tee "$OUT/build.txt"
docker exec "$(docker ps -q --filter label=com.docker.compose.project=$COMPOSE_PROJECT_NAME --filter label=com.docker.compose.service=vta-a)" \
  sh -c 'sed -n "/^\[hcp\]/,\$p" /var/lib/vta/config.toml' | tee "$LOGS/vta-a-hcp.txt"
grep -q '^management_client = ' "$LOGS/vta-a-hcp.txt" || die "phone A's VTA has no [hcp] section"

(cd app && yarn start --host 127.0.0.1 > "$LOGS/metro.txt" 2>&1) &
step metro timeout 180 bash -c 'until curl -s http://127.0.0.1:8081/status | grep -q running; do sleep 3; done' || { tail -30 "$LOGS/metro.txt"; die "Metro did not start"; }
step warm-bundle curl -sf -o /dev/null --max-time 900 "http://127.0.0.1:8081/index.bundle?platform=android&dev=true&minify=false" || die "Metro did not build the bundle"
echo '{ "server": { "address": "127.0.0.1" } }' > e2e/.appiumrc.json

boot_wait() { timeout 600 bash -c "adb -s $1 wait-for-device; until [ \"\$(adb -s $1 shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')\" = 1 ]; do sleep 2; done"; }
step boot bash -c "$(declare -f boot_wait); boot_wait $A" || { tail -20 "$LOGS/emulator-a.txt"; die "the emulator did not boot"; }

# The job's CA into the system store, the stack's names to 127.0.0.1, and :443 to the host's 127.0.0.1:8443 (the
# proxy), as vta-android.sh does. adbd stays root afterwards, which the expiry part's pause of the app needs.
CA=$STACK_STATE/certs/ca.crt H=$(openssl x509 -subject_hash_old -noout -in "$CA")
{ cat "$CA"; openssl x509 -in "$CA" -noout -text -fingerprint; } > "$STACK_STATE/$H.0"
HOSTS="127.0.0.1 mediator.ci.keyring.test vta.ci.keyring.test vta-a.ci.keyring.test vta-b.ci.keyring.test vtc.ci.keyring.test dids.ci.keyring.test"
trust() {
  local e=$1
  adb -s $e root >/dev/null; sleep 3; adb -s $e wait-for-device
  # The system's error dialogs hidden (read at boot): the expiry part's pause makes the system call the app not
  # responding, and that dialog, raised again after each Wait, would cover the app's screen and any alert on it.
  adb -s $e shell settings put global hide_error_dialogs 1
  adb -s $e shell avbctl disable-verification >/dev/null 2>&1; adb -s $e reboot; sleep 5
  boot_wait $e || return 1
  adb -s $e root >/dev/null; sleep 3; adb -s $e wait-for-device
  adb -s $e remount 2>&1 | tail -1
  adb -s $e push "$STACK_STATE/$H.0" "/system/etc/security/cacerts/$H.0" >/dev/null && adb -s $e shell chmod 644 "/system/etc/security/cacerts/$H.0" || return 1
  adb -s $e shell "echo '$HOSTS' >> /system/etc/hosts" || return 1
  adb -s $e reverse tcp:443 tcp:8443 >/dev/null || return 1
  echo "$e: CA $H.0 $(adb -s $e shell ls -la /system/etc/security/cacerts/$H.0 | awk '{print $1, $5}'); hosts $(adb -s $e shell grep -c ci.keyring.test /system/etc/hosts); reverse $(adb -s $e reverse --list | grep -c 8443); adbd $(adb -s $e shell id -u | tr -d '\r')"
}
step trust bash -c "$(declare -f boot_wait trust); CA=$CA H=$H HOSTS='$HOSTS' STACK_STATE=$STACK_STATE; trust $A" | tee "$LOGS/trust.txt"
grep -q 'reverse 1' "$LOGS/trust.txt" || die "the CA, hosts or reverse did not take on the emulator"
echo "$A: $(adb -s $A emu avd name 2>/dev/null | head -1 | tr -d '\r'), API $(adb -s $A shell getprop ro.build.version.sdk | tr -d '\r')"
step settle bash e2e/gate/ci/android-settle.sh $A 180
step e2e-install bash -c 'cd e2e && npm ci --no-audit --no-fund > "$0/npm-ci.txt" 2>&1' "$LOGS" || { tail -30 "$LOGS/npm-ci.txt"; die "npm ci"; }

REC=$OUT/.recording; touch "$REC"
( n=1; while [ -f "$REC" ]; do adb -s $A shell screenrecord --time-limit 170 --bit-rate 2000000 "/sdcard/hcp-$(printf %02d $n).mp4" >/dev/null 2>&1; n=$((n + 1)); done ) &
adb -s $A logcat -c; adb -s $A logcat -v threadtime > "$LOGS/logcat-$A.txt" 2>&1 &
( while [ -f "$REC" ]; do adb -s $A exec-out screencap -p > "$RUN/screen-$(date -u +%H%M%S).png" 2>/dev/null; sleep 15; done ) &

export ANDROID_APK=$APK ANDROID_AVD=$AVD_A APPIUM_PORT=4723 PLATFORMS=android
export UDID_A=$A OWNER_PIN=$PIN E2E_RUN_DIR=$RUN VTA_A_DID VTC_DID MEDIATOR_DID
export PLUGIN_NEW=$PLUGINS/$NEW_TAG/vta-agent-memory PLUGIN_OLD=$PLUGINS/$OLD_TAG/vta-agent-memory PLUGIN_NEW_TAG=$NEW_TAG PLUGIN_OLD_TAG=$OLD_TAG
export TOOLS_IMAGE CA_BUNDLE=$STACK_STATE/certs/bundle.pem STACK_NET=${COMPOSE_PROJECT_NAME}_lab PARTS=${PARTS:-prompts,reask,expiry} LOGCAT_FILE=$LOGS/logcat-$A.txt
rc=0
step drive bash -c 'cd e2e && timeout 5400 node cloud/hcp-proofs.mjs > "$0/driver.out" 2>&1' "$RUN" || rc=$?
echo "--- driver: exit $rc"; grep -E '^(ROW|LEG) |\[hcp-proofs\]' "$RUN/driver.out" | cut -c1-500 | tail -60

rm -f "$REC"
adb -s $A shell pkill -INT screenrecord >/dev/null 2>&1; sleep 4
mkdir -p "$VIDEO/$A"
for f in $(adb -s $A shell ls /sdcard/ 2>/dev/null | tr -d '\r' | grep -E '^hcp-[0-9]+\.mp4$'); do adb -s $A pull "/sdcard/$f" "$VIDEO/$A/$f" >/dev/null 2>&1; done
git diff --stat > "$RUN/worktree-diff.txt" 2>&1
sort -t$'\t' -k2 -n "$OUT/resources.tsv" | tail -1 | awk -F'\t' '{print "peak memory used " $2 " MB at " $1}'
echo "listening: $(ss -Hltnp 2>/dev/null | awk '{print $4}' | sort -u | tr '\n' ' ')"

# The verdicts, one per part, from the driver's rows.
row() { grep -E "^ROW $1 (PASS|FAIL|SKIP)" "$RUN/driver.out" | tail -1 | awk '{print $3}'; }
detail() { grep -E "^ROW $1 " "$RUN/driver.out" | tail -1 | cut -c1-500; }
want() { local r=$1 v=$2 got; got=$(row "$r"); [ "$got" = "$v" ] || { echo "  $r is ${got:-absent}, not $v"; return 1; }; }
verdict() {
  local part=$1 real=$2 ctl=$3 real_ok=1 ctl_ok=1 r
  case ",$PARTS," in *",$part,"*) ;; *) echo "VERDICT $part: not run (PARTS=$PARTS)"; return 0 ;; esac
  for r in $real; do want "${r%=*}" "${r#*=}" || real_ok=0; done
  for r in $ctl; do want "${r%=*}" "${r#*=}" || ctl_ok=0; done
  for r in $real $ctl; do detail "${r%=*}"; done
  echo "VERDICT $part real run: $([ $real_ok = 1 ] && echo PASS || echo FAIL); control: $([ $ctl_ok = 1 ] && echo 'failed as it should' || echo 'did NOT fail as it should')"
  [ $real_ok = 1 ] && [ $ctl_ok = 1 ]
}
all=0
verdict prompts "prompt-approve=PASS prompt-extend=PASS prompt-keep=PASS prompt-hcp-approve=PASS" "prompt-extend-old-title=FAIL prompt-none=FAIL" || all=3
verdict reask "reask-first-connect=PASS reask-same-key=PASS reask-named=PASS" "old-reask-first-connect=PASS old-reask-same-key=FAIL old-reask-named=FAIL" || all=3
grep -qE '^ROW old-reask-named FAIL .*Unnamed reader' "$RUN/driver.out" || { case ",$PARTS," in *,reask,*) echo "  old-reask-named did not fail on \"Unnamed reader\""; all=3 ;; esac; }
verdict expiry "expiry-check-failed=PASS expiry-one-error=PASS" "old-expiry-check-failed=PASS old-expiry-one-error=FAIL" || all=3
grep -qE '^ROW old-expiry-one-error FAIL .*2 errors' "$RUN/driver.out" || { case ",$PARTS," in *,expiry,*) echo "  old-expiry-one-error did not fail on two errors"; all=3 ;; esac; }
echo "VERDICT all: $([ $all = 0 ] && echo 'PASS (every real run passed, every control failed as it should)' || echo FAIL) (driver exit $rc)"
exit $all
