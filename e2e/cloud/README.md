# Cloud runs

Jobs for a cloud runner (`cloudrun`): each script runs on a fresh machine from a checkout of the commit it is
dispatched from, and keeps what it produces under `.cloud-out/`.

## The welcome slides on Android (`welcome-android.sh`)

`run-welcome.mjs` on a fresh install, on one Android emulator, with no Metro and no mediator (the slides come
before onboarding). One job builds a release APK for x86_64 (the JavaScript bundled in), boots the
`Pixel_8_API_33` AVD while Gradle runs, installs the app, records the screen, and runs the driver twice:

- **The real run**, with `brands/active.json` as committed. Every row must be PASS or SKIP (`agent-icon-size` is
  iOS only, so it is a SKIP here).
- **The control**, on the same app after `pm clear`, with the driver reading `brands/test` instead (its appName is
  "Example Keyring"). The link's testID it derives, `LearnMoreAboutTheExampleKeyringProject`, cannot be in the
  app, so `welcome-learn-more` must FAIL with "no … on the first slide", while `agent-slide-words` still PASSes:
  the app ran, and the control failed on the testID alone. The script puts `brands/active.json` back afterwards.

From the repository root:

```sh
cloudrun run --class emulator-pair --timeout 120m --timestamps --plan <name> \
  --artifact '.cloud-out/**' -- bash -c "$(cat e2e/cloud/welcome-android.sh)"
cloudrun fetch <jobId> --out <dir>
```

`emulator-pair` for its 16 cores, which the Gradle build uses; only one emulator runs. The job exits:

- 0: the real run passed and the control failed as it should (its log ends with a `VERDICT` line saying so)
- 3: either did not
- 1: a setup step broke (install, build, emulator boot, or installing the APK)
- 4: this was a second copy of the command on the same machine, which runs nothing and leaves the first to finish

On Android, `welcome-learn-more` proves only that another app (here Chrome) came forward after the tap. Neither the
browser nor the address is checked: the driver passes on any foreground package other than the app.

What it keeps, under `.cloud-out/`:

- `run/` and `control/`: the driver's output (`welcome.out`, with its ROW lines), its screenshots and page
  sources, `appium.log`, and a screenshot from just before it started
- `video/welcome-NN.mp4`: the screen, in chunks of under three minutes
- `logs/`: install, Gradle, emulator and logcat output
- `build.txt` (commit, APK and bundle hashes, the brand), `steps.tsv` (each step's seconds and exit code)

A spot machine can be reclaimed mid-run (the result is `interrupted`): run it again.
