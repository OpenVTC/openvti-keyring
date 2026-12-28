#!/bin/bash
# The welcome slides test (e2e/run-welcome.mjs) on a cloud Android emulator, with a control. From a checkout:
#   cloudrun run --class emulator-pair --timeout 120m --timestamps --artifact '.cloud-out/**' \
#     -- bash -c "$(cat e2e/cloud/welcome-android.sh)"
# One job: install, a release APK (JS bundled, no Metro; native libraries built for x86_64 only), one emulator, the
# welcome driver on the fresh install, then a control run, with the screen recorded throughout. Everything it keeps
# is under .cloud-out/.
#   real run  brands/active.json as committed: every row PASS or SKIP (exit 0)
#   control   the same app, with the driver reading brands/test (appName "Example Keyring"), so the link's testID it
#             derives is LearnMoreAboutTheExampleKeyringProject, which the app cannot have: welcome-learn-more must
#             FAIL with "no <that id> on the first slide", while agent-slide-words still PASSes (the app ran; the
#             control failed on the id alone)
# Exit 0 when the real run passed and the control failed as it should, 3 when either did not, 1 when a setup step
# (install, build, emulator boot, app install) broke, 4 when this was a second copy of the command and ran nothing.
set -uo pipefail
ROOT=$PWD OUT=$PWD/.cloud-out
LOGS=$OUT/logs VIDEO=$OUT/video
mkdir -p "$LOGS" "$VIDEO" "$OUT/run" "$OUT/control"
BID=org.openvti.keyring SERIAL=emulator-5554 AVD=${AVD:-Pixel_8_API_33}
step() { local n=$1 s=$SECONDS rc=0; shift; echo "=== $n"; "$@" || rc=$?; echo "[time] $n: $((SECONDS - s)) s (exit $rc)"; printf '%s\t%s\t%s\n' "$n" "$((SECONDS - s))" "$rc" >> "$OUT/steps.tsv"; return $rc; }
die() { echo "BROKEN: $*"; exit 1; }

# One copy at a time: once, a second copy of this command started on the same machine 30 s into the build (cause not
# found). A second copy says where it came from and leaves the first to finish.
exec 9> "$ROOT/.cloud-out/.lock"
if ! flock -n 9; then
  echo "a second copy of this command started (pid $$, parent $PPID: $(ps -o args= -p $PPID 2>/dev/null | cut -c1-120)); leaving it to the first"
  ps -eo pid,ppid,etimes,args --forest 2>/dev/null | cut -c1-160 | grep -v ' \[' | tail -40
  exit 4
fi
echo "pid $$ parent $PPID: $(ps -o args= -p $PPID 2>/dev/null | cut -c1-120)"
# On the way out, whatever this job started and left running (the emulator, adb's server, build daemons) is stopped:
# the job's unit otherwise waits 90 s for them and then reports exit 1, whatever this script returned.
cleanup() {
  local rc=$? cg keep p left
  cg=/sys/fs/cgroup$(cut -d: -f3- /proc/self/cgroup | head -1)
  # Never this script or any of its ancestors (timeout, the runner's unit): every pid from $$ up to 1 is kept.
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

# The build. No mediator: the welcome slides come before onboarding, so .env is the sample's (MEDIATOR_URL empty)
# plus the test builds' short clocks.
cp app/.env.sample app/.env && echo "E2E_CLOCKS=short" >> app/.env
step yarn-install bash -c 'yarn install --immutable > "$0/yarn-install.txt" 2>&1' "$LOGS" || { tail -40 "$LOGS/yarn-install.txt"; die yarn install; }
step build-packages bash -c 'yarn build:packages > "$0/build-packages.txt" 2>&1' "$LOGS" || { tail -40 "$LOGS/build-packages.txt"; die build:packages; }

# The emulator boots while Gradle builds.
boot_emulator() {
  emulator -avd "$AVD" -port 5554 -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect \
    -camera-back none -camera-front none > "$LOGS/emulator.txt" 2>&1 &
  echo $! > "$OUT/emulator.pid"
}
boot_emulator

cd app/android || die "no app/android"
echo "sdk.dir=$ANDROID_HOME" > local.properties
# Each library's codegen first: without it, the app's CMake configure found none of their codegen/jni folders.
step codegen bash -c './gradlew generateCodegenArtifactsFromSchema --console=plain --warn > "$0/codegen.txt" 2>&1' "$LOGS" \
  || { tail -60 "$LOGS/codegen.txt"; die codegen; }
step gradle bash -c './gradlew assembleRelease -PreactNativeArchitectures=x86_64 --console=plain --warn > "$0/gradle.txt" 2>&1' "$LOGS" \
  || { tail -60 "$LOGS/gradle.txt"; die gradle; }
cd "$ROOT"
APK=$(find app/android/app/build/outputs/apk/release -name '*.apk' | head -1)
[ -n "$APK" ] || die "no release APK"
APK=$ROOT/$APK
bundle_sha=$(unzip -p "$APK" assets/index.android.bundle | sha256sum | cut -c1-12)
{ echo "commit=$(git rev-parse HEAD)"; echo "apk=$(basename "$APK") $(du -h "$APK" | cut -f1) sha256=$(sha256sum "$APK" | cut -c1-12)"; echo "bundle.sha256=$bundle_sha"; echo "brand=$(cat brands/active.json)"; echo "abis=$(unzip -l "$APK" | grep -oE 'lib/[^/]+/' | sort -u | cut -d/ -f2 | tr '\n' ' ')"; } | tee "$OUT/build.txt"
[ -n "$bundle_sha" ] || die "the APK has no bundled JS"

step boot timeout 600 bash -c "adb -s $SERIAL wait-for-device; until [ \"\$(adb -s $SERIAL shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')\" = 1 ]; do sleep 2; done" \
  || { tail -30 "$LOGS/emulator.txt"; die "emulator did not boot"; }
echo "emulator: $(adb -s $SERIAL shell getprop ro.product.model | tr -d '\r'), API $(adb -s $SERIAL shell getprop ro.build.version.sdk | tr -d '\r'), $(adb -s $SERIAL shell getprop ro.product.cpu.abi | tr -d '\r')"
step settle bash e2e/gate/ci/android-settle.sh "$SERIAL" 180
step install bash -c "adb -s $SERIAL uninstall $BID >/dev/null 2>&1; adb -s $SERIAL install -r '$APK' 2>&1 | tail -1 | grep -x Success" \
  || die "the APK did not install"
step e2e-install bash -c 'cd e2e && npm ci --no-audit --no-fund > "$0/npm-ci.txt" 2>&1' "$LOGS" || { tail -30 "$LOGS/npm-ci.txt"; die "npm ci"; }

# The screen, in chunks under three minutes (screenrecord's own limit), kept on the device until the end.
REC=$OUT/.recording; touch "$REC"
( n=1; while [ -f "$REC" ]; do adb -s $SERIAL shell screenrecord --time-limit 170 --bit-rate 2000000 "/sdcard/welcome-$(printf %02d $n).mp4" >/dev/null 2>&1; n=$((n + 1)); done ) &
RECLOOP=$!
adb -s $SERIAL logcat -c; adb -s $SERIAL logcat -v threadtime > "$LOGS/logcat.txt" 2>&1 & LOGCAT=$!

export PLATFORM=android UDID=$SERIAL ANDROID_UDID=$SERIAL ANDROID_SERIAL=$SERIAL ANDROID_APK=$APK E2E_RELEASE=1 APPIUM_PORT=4723
welcome() { # name: one driver run into $OUT/<name>
  local dir=$OUT/$1 rc=0
  bash e2e/gate/ci/android-settle.sh "$SERIAL" 60 responsive > "$dir/settle.txt" 2>&1
  adb -s $SERIAL exec-out screencap -p > "$dir/before.png" 2>/dev/null
  (cd e2e && E2E_RUN_DIR=$dir timeout 900 node run-welcome.mjs > "$dir/welcome.out" 2>&1) || rc=$?
  echo "$rc" > "$dir/exit"
  echo "--- $1: exit $rc"; grep -E '^(ROW|LEG) ' "$dir/welcome.out"
  return 0
}

step real-run welcome run

# The control: a fresh start of the same app, and the driver told the build carries another brand.
adb -s $SERIAL shell am force-stop $BID; adb -s $SERIAL shell pm clear $BID >/dev/null
cp brands/active.json "$OUT/active.json.orig"
echo '{ "brand": "test" }' > brands/active.json
step control-run welcome control
cp "$OUT/active.json.orig" brands/active.json

# Stop the recording so each file is finalised, then pull it.
rm -f "$REC"; adb -s $SERIAL shell pkill -INT screenrecord >/dev/null 2>&1; sleep 4; kill $RECLOOP 2>/dev/null; wait $RECLOOP 2>/dev/null
for f in $(adb -s $SERIAL shell ls /sdcard/ 2>/dev/null | tr -d '\r' | grep -E '^welcome-[0-9]+\.mp4$'); do adb -s $SERIAL pull "/sdcard/$f" "$VIDEO/$f" >/dev/null 2>&1; done
ls -la "$VIDEO"
kill $LOGCAT 2>/dev/null
adb -s $SERIAL emu kill >/dev/null 2>&1 || true

# The verdict.
real_rc=$(cat "$OUT/run/exit") ctl_rc=$(cat "$OUT/control/exit")
real_ok=0 ctl_ok=0
[ "$real_rc" = 0 ] && grep -qE '^ROW welcome-learn-more PASS' "$OUT/run/welcome.out" && real_ok=1
grep -qE '^ROW welcome-learn-more FAIL — no LearnMoreAboutTheExampleKeyringProject on the first slide' "$OUT/control/welcome.out" \
  && grep -qE '^ROW agent-slide-words PASS' "$OUT/control/welcome.out" && [ "$ctl_rc" = 3 ] && ctl_ok=1
echo "VERDICT real run: $([ $real_ok = 1 ] && echo PASS || echo FAIL) (exit $real_rc); control: $([ $ctl_ok = 1 ] && echo 'failed as it should' || echo 'did NOT fail as it should') (exit $ctl_rc)"
[ $real_ok = 1 ] && [ $ctl_ok = 1 ] && exit 0
exit 3
