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

## Two wallets on Android (`pair-android.sh`)

`run-vrc-exchange.js` on two emulators (`Pixel_8_API_33` and `Pixel_8_API_33_b`): both wallets onboard, A shows a
relationship invitation, B pastes it, the relationship is accepted, and each wallet holds the other's relationship
credential ("Bob Baker" at A, "Alice Anderson" at B). Everything it talks to is inside the job:

- **The mediator** is the repository's own (`scripts/local-mediator.js`, `packages/mediator-server`), on port 3010,
  which both emulators reach as `10.0.2.2:3010`. Its invitation is written into `app/.env` as `MEDIATOR_URL` before
  the build. No tunnel; the invitation names 10.0.2.2.
- **What listens where.** Metro (`--host 127.0.0.1`) and Appium (`e2e/.appiumrc.json`, written by the job) listen on
  127.0.0.1 only; the emulators reach Metro through `adb reverse` and `10.0.2.2`, which both land on the host's
  127.0.0.1. The mediator takes no address (its HTTP inbound transport is given only a port), so it listens on every
  interface. The runners' security group (`ci-runner`) has no inbound rule, only egress, so nothing outside the
  machine can reach it. The job's log ends with a `listening:` line of what was bound where.
- **The app** is a debug APK with its JavaScript from Metro on the job. A debug build permits cleartext to
  `10.0.2.2` (`app/android/app/src/debug/res/xml/network_security_config.xml`); a release build refuses cleartext, so
  it could not reach this mediator.
- **No VTA.** Onboarding and the exchange between two wallets use the mediator only. The lab's stack
  (`e2e/lab-agent-connect/hcp/compose.yml`) is not started. A wallet finds a VTA by its `did:webvh`, over https at a
  host the phone can resolve, which a job without tunnels does not have. Its pins already meet the version needed for
  members' names: the VTA image is vta-service v0.100.0 and the VTC image is 0.47.0, both built from VTI `0faeda7d`,
  which has verifiable-trust-infrastructure #3111 and #3112.

The control (`pair-control.mjs`) runs the same steps on fresh installs, with one change: A's invitation is rewritten
so its mediator address is `10.0.2.2:3999`, where nothing listens, and B pastes that. Both must onboard and the
rewrite must take (rows `pair-onboarded`, `pair-rewritten`), then `pair-connect` must FAIL (no relationship forms),
and B's logcat must show `Error sending message to http://10.0.2.2:3999`.

```sh
cloudrun run --class emulator-pair --timeout 120m --timestamps --plan <name> \
  --artifact '.cloud-out/**' -- bash -c "$(cat e2e/cloud/pair-android.sh)"
```

Exit codes as for the welcome job: 0 the real run passed and the control failed as it should, 3 either did not, 1 a
setup step broke, 4 a second copy of the command.

The build runs with `--write-locks`: the dependency lockfile lacks `commons-compress` 1.27.1, which the debug build
resolves ("not part of the dependency lock state" without it). `--write-locks` turns off lock checking for every
dependency of this job's build, not only that one; nothing from it is committed.

What it keeps, under `.cloud-out/`:

- `run/` and `control/`: the driver's output (`driver.out`), `appium.log`, and `screens/`, both screens every 15 s
  while the run goes (the driver uninstalls the app when its sessions end, so nothing after the run shows it)
- `control/send-errors.txt`: B's lines that it could not send to the wrong address
- `video/emulator-5554/` and `video/emulator-5556/`: each screen, in chunks of under three minutes
- `logs/`: install, mediator, Gradle, Metro, both emulators, both logcats
- `resources.tsv`: memory used, memory available and root disk used, every 15 s; `build.txt`, `steps.tsv`
