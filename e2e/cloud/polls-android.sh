#!/bin/bash
# Polls after a join, and a room between two phones, on a cloud runner, with controls. From a checkout:
#   cloudrun run --class emulator-pair --timeout 150m --timestamps --artifact '.cloud-out/**' \
#     -- bash -c "$(cat e2e/cloud/polls-android.sh)"
# The stack and the phones are vta-android.sh's (README, "Two phones in one community"); the driver is
# e2e/cloud/polls-rooms.mjs (README, "Polls after a join, and a room"). One thing differs: two Metros. Phone A takes
# its JavaScript from Metro on 8081, the app as committed; phone B from a second Metro on 8082 whose config
# (polls/metro.before-fix.config.cjs) resolves one module, polls/pollsWaiting.ts, to its version from before the fix
# "a community just joined shows its polls without waiting for the hour", written beside it from git for this job.
#   real run  A asks the community for its polls at once after joining; both phones join a room, post, and each shows
#             the other's post
#   controls  B, with the module from before the fix, does not ask within the window after joining (polls-at-join-B
#             FAIL), and does once the app comes back to the foreground (polls-on-foreground-B PASS); a room with one
#             phone alone shows nothing on the other (solo-seen-by-outsider FAIL, while solo-posted PASSes)
# Exit 0 when the real run passed and the controls failed as they should, 3 when either did not, 1 when a setup step
# broke, 4 when this was a second copy of the command and ran nothing.
set -uo pipefail
ROOT=$PWD OUT=$PWD/.cloud-out
LOGS=$OUT/logs VIDEO=$OUT/video RUN=$OUT/run
mkdir -p "$LOGS" "$VIDEO" "$RUN"
BID=org.openvti.keyring A=emulator-5554 B=emulator-5556 AVD_A=${AVD_A:-Pixel_8_API_33} AVD_B=${AVD_B:-Pixel_8_API_33_b}
MEDIATOR=10.0.2.2:3010 PIN=1111
# The fix under test: "a community just joined shows its polls without waiting for the hour" (its own commit).
POLLS_FIX=${POLLS_FIX:-a786a63f}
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
  rm -f "$ROOT/packages/core/src/modules/polls/pollsWaiting.before-fix.ts"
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
step yarn-install bash -c 'yarn install --immutable > "$0/yarn-install.txt" 2>&1' "$LOGS" || { tail -40 "$LOGS/yarn-install.txt"; die yarn install; }
step build-packages bash -c 'yarn build:packages > "$0/build-packages.txt" 2>&1' "$LOGS" || { tail -40 "$LOGS/build-packages.txt"; die build:packages; }

# The wallet's own mediator: its invitation goes into app/.env, which the build bakes in.
cp app/.env.sample app/.env && echo "E2E_CLOCKS=short" >> app/.env
node scripts/local-mediator.js --endpoint "http://$MEDIATOR" --fresh > "$LOGS/mediator.txt" 2>&1 &
step mediator timeout 300 bash -c 'until grep -q "MEDIATOR_URL.* updated" "$0"; do sleep 3; done' "$LOGS/mediator.txt" \
  || { tail -40 "$LOGS/mediator.txt"; die "the wallet's mediator did not start"; }

# Both emulators, with a writable system: the job's CA goes into the system store and the stack's names into the
# hosts file once they boot.
emulator -avd "$AVD_A" -port 5554 -writable-system -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect -camera-back none -camera-front none > "$LOGS/emulator-a.txt" 2>&1 &
emulator -avd "$AVD_B" -port 5556 -writable-system -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect -camera-back none -camera-front none > "$LOGS/emulator-b.txt" 2>&1 &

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

(cd app && yarn start --host 127.0.0.1 > "$LOGS/metro.txt" 2>&1) &
step metro timeout 180 bash -c 'until curl -s http://127.0.0.1:8081/status | grep -q running; do sleep 3; done' || { tail -30 "$LOGS/metro.txt"; die "Metro did not start"; }
step warm-bundle curl -sf -o "$OUT/.bundle-8081.js" --max-time 900 "http://127.0.0.1:8081/index.bundle?platform=android&dev=true&minify=false" || die "Metro did not build the bundle"

# The control phone's module: pollsWaiting.ts from before the fix (the parent of its commit), beside the current one,
# with one line it logs when it loads. Only the second Metro resolves to it; the job removes it on the way out.
BEFORE_FIX=packages/core/src/modules/polls/pollsWaiting.before-fix.ts
{ echo "console.log('[e2e] pollsWaiting: the version before the fix')"; git show "$POLLS_FIX^:packages/core/src/modules/polls/pollsWaiting.ts"; } > "$BEFORE_FIX" \
  || die "could not read pollsWaiting.ts before $POLLS_FIX"
echo "before-fix module: $(git rev-parse --short "$POLLS_FIX^"), $(wc -l < "$BEFORE_FIX") lines; the fix: $(git log -1 --format='%h %s' "$POLLS_FIX")"
(cd app && yarn react-native start --port 8082 --host 127.0.0.1 --config ../e2e/cloud/polls/metro.before-fix.config.cjs > "$LOGS/metro-before-fix.txt" 2>&1) &
step metro-before-fix timeout 180 bash -c 'until curl -s http://127.0.0.1:8082/status | grep -q running; do sleep 3; done' || { tail -30 "$LOGS/metro-before-fix.txt"; die "the second Metro did not start"; }
step warm-bundle-before-fix curl -sf -o "$OUT/.bundle-8082.js" --max-time 900 "http://127.0.0.1:8082/index.bundle?platform=android&dev=true&minify=false" || die "the second Metro did not build the bundle"
# Each bundle's pollsWaiting: the fix's own words (`sameCommunities`) and the older copy's load line, counted.
for port in 8081 8082; do echo "bundle $port: sameCommunities $(grep -c sameCommunities "$OUT/.bundle-$port.js"), before-fix line $(grep -c 'the version before the fix' "$OUT/.bundle-$port.js")"; done | tee -a "$OUT/build.txt"
[ "$(grep -c sameCommunities "$OUT/.bundle-8082.js")" = 0 ] && [ "$(grep -c 'the version before the fix' "$OUT/.bundle-8081.js")" = 0 ] \
  && [ "$(grep -c sameCommunities "$OUT/.bundle-8081.js")" -gt 0 ] && [ "$(grep -c 'the version before the fix' "$OUT/.bundle-8082.js")" -gt 0 ] \
  || die "the two bundles do not differ in pollsWaiting as they should"
rm -f "$OUT"/.bundle-*.js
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
  ( n=1; while [ -f "$REC" ]; do adb -s $e shell screenrecord --time-limit 170 --bit-rate 2000000 "/sdcard/polls-$(printf %02d $n).mp4" >/dev/null 2>&1; n=$((n + 1)); done ) &
  adb -s $e logcat -c; adb -s $e logcat -v threadtime > "$LOGS/logcat-$e.txt" 2>&1 &
done
( while [ -f "$REC" ]; do for e in $A $B; do adb -s $e exec-out screencap -p > "$RUN/screen-$e-$(date -u +%H%M%S).png" 2>/dev/null; done; sleep 15; done ) &

export ANDROID_APK=$APK ANDROID_AVD=$AVD_A ANDROID_AVD2=$AVD_B APPIUM_PORT=4723 PLATFORMS=android,android
export UDID_A=$A UDID_B=$B OWNER_PIN=$PIN E2E_RUN_DIR=$RUN VTA_A_DID VTA_B_DID VTC_DID METRO_A=8081 METRO_B=8082
export LOGCAT_A=$LOGS/logcat-$A.txt LOGCAT_B=$LOGS/logcat-$B.txt
rc=0
step drive bash -c 'cd e2e && timeout 3600 node cloud/polls-rooms.mjs > "$0/driver.out" 2>&1' "$RUN" || rc=$?
echo "--- driver: exit $rc"; grep -E '^(ROW|LEG) |\[polls-rooms\]' "$RUN/driver.out" | cut -c1-400 | tail -40

rm -f "$REC"
for e in $A $B; do adb -s $e shell pkill -INT screenrecord >/dev/null 2>&1; done; sleep 4
for e in $A $B; do
  mkdir -p "$VIDEO/$e"
  for f in $(adb -s $e shell ls /sdcard/ 2>/dev/null | tr -d '\r' | grep -E '^polls-[0-9]+\.mp4$'); do adb -s $e pull "/sdcard/$f" "$VIDEO/$e/$f" >/dev/null 2>&1; done
done
# Each phone's polls checks and the driver's marks, from its own log.
for e in $A $B; do grep -hE '\[Polls\]|E2E-MARK|the version before the fix' "$LOGS/logcat-$e.txt" | cut -c1-260 > "$RUN/polls-$e.txt"; echo "$e: $(grep -c '\[Polls\]' "$RUN/polls-$e.txt") [Polls] line(s)"; done
sort -t$'\t' -k2 -n "$OUT/resources.tsv" | tail -1 | awk -F'\t' '{print "peak memory used " $2 " MB at " $1}'
echo "listening: $(ss -Hltnp 2>/dev/null | awk '{print $4}' | sort -u | tr '\n' ' ')"

# The verdict.
row() { grep -E "^ROW $1 (PASS|FAIL|SKIP)" "$RUN/driver.out" | tail -1 | awk '{print $3}'; }
real_ok=1 ctl_ok=0
for r in setup-onboarded setup-linked setup-joined before-fix-bundle polls-at-join-A rooms-offer-accepted rooms-posted rooms-both-ways; do
  v=$(row $r); [ "$v" = PASS ] || { echo "real run: $r is ${v:-absent}"; real_ok=0; }
done
[ "$(row polls-at-join-B)" = FAIL ] && grep -E '^ROW polls-at-join-B FAIL' "$RUN/driver.out" | grep -q 'no \[Polls\] line' && [ "$(row polls-on-foreground-B)" = PASS ] \
  && [ "$(row solo-posted)" = PASS ] && [ "$(row solo-seen-by-outsider)" = FAIL ] \
  && grep -E '^ROW solo-seen-by-outsider FAIL' "$RUN/driver.out" | grep -q 'shows nothing of the room it is not in' && ctl_ok=1
for r in polls-at-join-A polls-at-join-B polls-on-foreground-B rooms-both-ways solo-posted solo-seen-by-outsider; do grep -E "^ROW $r " "$RUN/driver.out" | tail -1 | cut -c1-400; done
echo "VERDICT real run: $([ $real_ok = 1 ] && echo PASS || echo FAIL); controls: $([ $ctl_ok = 1 ] && echo 'failed as they should' || echo 'did NOT fail as they should') (driver exit $rc)"
[ $real_ok = 1 ] && [ $ctl_ok = 1 ] && exit 0
exit 3
