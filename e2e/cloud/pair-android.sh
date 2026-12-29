#!/bin/bash
# Two wallets on two Android emulators connect and exchange relationship credentials (e2e/run-vrc-exchange.js), on
# a cloud runner, with a control. From a checkout:
#   cloudrun run --class emulator-pair --timeout 120m --timestamps --artifact '.cloud-out/**' \
#     -- bash -c "$(cat e2e/cloud/pair-android.sh)"
# One job, nothing outside it: the repository's own DIDComm mediator (scripts/local-mediator.js) on port 3010,
# reached by both emulators at 10.0.2.2:3010; a debug APK (a debug build permits cleartext to 10.0.2.2 only;
# a release build refuses it) with that mediator's invitation as MEDIATOR_URL, and its JS from Metro; two emulators;
# the screen and logcat of each recorded throughout.
#   real run  run-vrc-exchange.js: both onboard, A shows an invitation, B pastes it, the relationship is accepted,
#             and each wallet holds the other's credential ("Bob Baker" at A, "Alice Anderson" at B)
#   control   e2e/cloud/pair-control.mjs: the same steps on fresh installs, with A's invitation rewritten so A's
#             mediator address is 10.0.2.2:3999, where nothing listens. Both must onboard and the rewrite must take,
#             then pair-connect must FAIL (no relationship forms), and B's logcat must show it could not send to
#             10.0.2.2:3999 ("Error sending message to http://10.0.2.2:3999")
# Exit 0 when the real run passed and the control failed as it should, 3 when either did not, 1 when a setup step
# broke, 4 when this was a second copy of the command and ran nothing.
set -uo pipefail
ROOT=$PWD OUT=$PWD/.cloud-out
LOGS=$OUT/logs VIDEO=$OUT/video
mkdir -p "$LOGS" "$VIDEO" "$OUT/run" "$OUT/control"
BID=org.openvti.keyring A=emulator-5554 B=emulator-5556 AVD_A=${AVD_A:-Pixel_8_API_33} AVD_B=${AVD_B:-Pixel_8_API_33_b}
MEDIATOR=10.0.2.2:3010 WRONG=10.0.2.2:3999
step() { local n=$1 s=$SECONDS rc=0; shift; echo "=== $n"; "$@" || rc=$?; echo "[time] $n: $((SECONDS - s)) s (exit $rc)"; printf '%s\t%s\t%s\n' "$n" "$((SECONDS - s))" "$rc" >> "$OUT/steps.tsv"; return $rc; }
die() { echo "BROKEN: $*"; exit 1; }

# One copy at a time (as welcome-android.sh): a second copy says where it came from and runs nothing.
exec 9> "$ROOT/.cloud-out/.lock"
if ! flock -n 9; then
  echo "a second copy of this command started (pid $$, parent $PPID: $(ps -o args= -p $PPID 2>/dev/null | cut -c1-120)); leaving it to the first"
  ps -eo pid,ppid,etimes,args --forest 2>/dev/null | cut -c1-160 | grep -v ' \[' | tail -40
  exit 4
fi
# On the way out, whatever the job left running is stopped (the job's unit otherwise waits 90 s, then reports exit 1).
# This script and every ancestor of it are kept.
cleanup() {
  local rc=$? cg keep p left
  cg=/sys/fs/cgroup$(cut -d: -f3- /proc/self/cgroup | head -1)
  keep=$$ p=$$
  while [ "${p:-1}" -gt 1 ]; do p=$(ps -o ppid= -p "$p" 2>/dev/null | tr -d ' '); [ -n "$p" ] && keep="$keep|$p"; done
  left=$(grep -vxE "$keep" "$cg/cgroup.procs" 2>/dev/null | tr '\n' ' ')
  if [ -n "${left// /}" ]; then
    echo "cleanup: stopping $(ps -o pid=,comm= -p "$(echo $left | tr ' ' ',')" 2>/dev/null | tr -s ' ' | tr '\n' ';')"
    kill $left 2>/dev/null; sleep 5
    left=$(grep -vxE "$keep" "$cg/cgroup.procs" 2>/dev/null | tr '\n' ' ')
    [ -z "${left// /}" ] || kill -9 $left 2>/dev/null
  fi
  exit $rc
}
trap cleanup EXIT
echo "host: $(nproc) cpus, $(free -g | awk '/Mem:/ {print $2}') GB, $(df -h / | tail -1 | awk '{print $4}') free; node $(node -v); yarn $(yarn -v); commit $(git rev-parse HEAD)"

# Memory and disk every 15 s, for sizing other runners: used MB, available MB, root disk used GB.
( while :; do printf '%s\t%s\t%s\t%s\n' "$(date -u +%T)" "$(free -m | awk '/Mem:/ {print $3}')" "$(free -m | awk '/Mem:/ {print $7}')" "$(df -BG / | awk 'NR==2 {print $3+0}')"; sleep 15; done > "$OUT/resources.tsv" ) &

step yarn-install bash -c 'yarn install --immutable > "$0/yarn-install.txt" 2>&1' "$LOGS" || { tail -40 "$LOGS/yarn-install.txt"; die yarn install; }
step build-packages bash -c 'yarn build:packages > "$0/build-packages.txt" 2>&1' "$LOGS" || { tail -40 "$LOGS/build-packages.txt"; die build:packages; }

# The mediator first: its invitation goes into app/.env, which the build bakes in.
cp app/.env.sample app/.env && echo "E2E_CLOCKS=short" >> app/.env
node scripts/local-mediator.js --endpoint "http://$MEDIATOR" --fresh > "$LOGS/mediator.txt" 2>&1 &
step mediator timeout 300 bash -c 'until grep -q "MEDIATOR_URL.* updated" "$0"; do sleep 3; done' "$LOGS/mediator.txt" \
  || { tail -40 "$LOGS/mediator.txt"; die "the mediator did not start"; }
grep -q "^MEDIATOR_URL=.*$MEDIATOR" app/.env || { grep -c . app/.env; die "app/.env has no MEDIATOR_URL at $MEDIATOR"; }
echo "MEDIATOR_URL: $(grep '^MEDIATOR_URL=' app/.env | cut -c1-60)…"

# Both emulators boot while Gradle builds.
emulator -avd "$AVD_A" -port 5554 -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect -camera-back none -camera-front none > "$LOGS/emulator-a.txt" 2>&1 &
emulator -avd "$AVD_B" -port 5556 -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect -camera-back none -camera-front none > "$LOGS/emulator-b.txt" 2>&1 &

cd app/android || die "no app/android"
echo "sdk.dir=$ANDROID_HOME" > local.properties
step codegen bash -c './gradlew generateCodegenArtifactsFromSchema --console=plain --warn > "$0/codegen.txt" 2>&1' "$LOGS" \
  || { tail -60 "$LOGS/codegen.txt"; die codegen; }
# --write-locks: the dependency lockfile lacks commons-compress 1.27.1, which the debug build resolves (without it:
# "not part of the dependency lock state"). It turns off lock checking for every dependency of this build, not only
# that one. In this job only; nothing from it is committed.
step gradle bash -c './gradlew assembleDebug --write-locks -PreactNativeArchitectures=x86_64 -PreactNativeDebugArchitectures=x86_64 --console=plain --warn > "$0/gradle.txt" 2>&1' "$LOGS" \
  || { tail -60 "$LOGS/gradle.txt"; die gradle; }
cd "$ROOT"
APK=$ROOT/app/android/app/build/outputs/apk/debug/app-debug.apk
[ -f "$APK" ] || die "no debug APK"
{ echo "commit=$(git rev-parse HEAD)"; echo "apk=$(basename "$APK") $(du -h "$APK" | cut -f1) sha256=$(sha256sum "$APK" | cut -c1-12)"; echo "brand=$(cat brands/active.json)"; echo "mediator=http://$MEDIATOR"; } | tee "$OUT/build.txt"

# Metro, with the dev bundle built once before either phone asks for it.
# Metro and Appium listen on 127.0.0.1 only (the emulators reach Metro through adb reverse and 10.0.2.2, both of which
# land on the host's 127.0.0.1). The mediator cannot be told an address: it listens on every interface.
(cd app && yarn start --host 127.0.0.1 > "$LOGS/metro.txt" 2>&1) &
step metro timeout 180 bash -c 'until curl -s http://127.0.0.1:8081/status | grep -q running; do sleep 3; done' || { tail -30 "$LOGS/metro.txt"; die "Metro did not start"; }
step warm-bundle curl -sf -o /dev/null --max-time 900 "http://127.0.0.1:8081/index.bundle?platform=android&dev=true&minify=false" || die "Metro did not build the bundle"
# Appium reads its address from a config file where it starts (e2e/); the drivers start it with --port only.
echo '{ "server": { "address": "127.0.0.1" } }' > e2e/.appiumrc.json

boot_wait() { timeout 600 bash -c "adb -s $1 wait-for-device; until [ \"\$(adb -s $1 shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')\" = 1 ]; do sleep 2; done"; }
step boot bash -c "$(declare -f boot_wait); boot_wait $A && boot_wait $B" || { tail -20 "$LOGS/emulator-a.txt" "$LOGS/emulator-b.txt"; die "the emulators did not boot"; }
for e in $A $B; do echo "$e: $(adb -s $e emu avd name 2>/dev/null | head -1 | tr -d '\r'), API $(adb -s $e shell getprop ro.build.version.sdk | tr -d '\r')"; done
step settle bash -c "bash e2e/gate/ci/android-settle.sh $A 180; bash e2e/gate/ci/android-settle.sh $B 180"
step e2e-install bash -c 'cd e2e && npm ci --no-audit --no-fund > "$0/npm-ci.txt" 2>&1' "$LOGS" || { tail -30 "$LOGS/npm-ci.txt"; die "npm ci"; }

# Each emulator's screen, in chunks under three minutes, and its logcat.
REC=$OUT/.recording; touch "$REC"
for e in $A $B; do
  ( n=1; while [ -f "$REC" ]; do adb -s $e shell screenrecord --time-limit 170 --bit-rate 2000000 "/sdcard/pair-$(printf %02d $n).mp4" >/dev/null 2>&1; n=$((n + 1)); done ) &
  adb -s $e logcat -c; adb -s $e logcat -v threadtime > "$LOGS/logcat-$e.txt" 2>&1 &
done

export ANDROID_APK=$APK ANDROID_AVD=$AVD_A ANDROID_AVD2=$AVD_B APPIUM_PORT=4723 PLATFORMS=android,android
# Screenshots of both screens every 15 s while a run goes: the driver uninstalls the app when its sessions end, so a
# screenshot taken after the run shows only the launcher.
pair() { # name script: one driver run into $OUT/<name>
  local dir=$OUT/$1 rc=0 shots
  mkdir -p "$dir/screens"
  ( while [ -d "$dir/screens" ] && [ ! -f "$dir/exit" ]; do for e in $A $B; do adb -s $e exec-out screencap -p > "$dir/screens/$e-$(date -u +%H%M%S).png" 2>/dev/null; done; sleep 15; done ) & shots=$!
  (cd e2e && E2E_RUN_DIR=$dir timeout 1500 node "$2" > "$dir/driver.out" 2>&1) || rc=$?
  echo "$rc" > "$dir/exit"; kill $shots 2>/dev/null
  echo "--- $1: exit $rc"; grep -E '^(ROW|LEG) |onboarding complete|invitation URL captured|E2E PASSED|E2E FAILED|^ +[A-Z][a-z].*(Error|did not)' "$dir/driver.out" | cut -c1-240 | tail -20
  return 0
}
step real-run pair run run-vrc-exchange.js
step control-run pair control cloud/pair-control.mjs

# Stop the recordings so each file is finalised, then pull them, one folder per emulator.
rm -f "$REC"
for e in $A $B; do adb -s $e shell pkill -INT screenrecord >/dev/null 2>&1; done; sleep 4
for e in $A $B; do
  mkdir -p "$VIDEO/$e"
  for f in $(adb -s $e shell ls /sdcard/ 2>/dev/null | tr -d '\r' | grep -E '^pair-[0-9]+\.mp4$'); do adb -s $e pull "/sdcard/$f" "$VIDEO/$e/$f" >/dev/null 2>&1; done
done
ls -laR "$VIDEO" | grep mp4
# The control's reason, from B's own log: it tried A at the wrong address and could not send.
grep "Error sending message to http://$WRONG" "$LOGS/logcat-$B.txt" | cut -c1-240 > "$OUT/control/send-errors.txt"

sort -t$'\t' -k2 -n "$OUT/resources.tsv" | tail -1 | awk -F'\t' '{print "peak memory used " $2 " MB at " $1}'
echo "disk used at the end: $(df -BG / | awk 'NR==2 {print $3}'); $(du -sh app/android/app/build "$HOME/.android/avd" 2>/dev/null | tr '\n' ' ')"

# What listened, and where, while the runs went (the snapshot is taken just after the control).
echo "listening: $(ss -Hltnp 2>/dev/null | awk '{print $4}' | sort -u | tr '\n' ' ')"
echo "appium: $(grep -ho 'listener started on [^ ]*' "$OUT/run/appium.log" "$OUT/control/appium.log" 2>/dev/null | sort -u | tr '\n' ' ')"

# The verdict.
real_rc=$(cat "$OUT/run/exit") ctl_rc=$(cat "$OUT/control/exit") real_ok=0 ctl_ok=0
[ "$real_rc" = 0 ] && grep -q "E2E PASSED — vrc-exchange" "$OUT/run/driver.out" && real_ok=1
grep -qE '^ROW pair-onboarded PASS' "$OUT/control/driver.out" && grep -qE '^ROW pair-rewritten PASS' "$OUT/control/driver.out" \
  && grep -qE '^ROW pair-connect FAIL' "$OUT/control/driver.out" && [ "$ctl_rc" = 3 ] && [ -s "$OUT/control/send-errors.txt" ] && ctl_ok=1
echo "control: B's logcat has $(grep -c . "$OUT/control/send-errors.txt") \"Error sending message to http://$WRONG\" line(s): $(head -1 "$OUT/control/send-errors.txt" | cut -c1-160)"
echo "VERDICT real run: $([ $real_ok = 1 ] && echo PASS || echo FAIL) (exit $real_rc); control: $([ $ctl_ok = 1 ] && echo 'failed as it should' || echo 'did NOT fail as it should') (exit $ctl_rc)"
[ $real_ok = 1 ] && [ $ctl_ok = 1 ] && exit 0
exit 3
