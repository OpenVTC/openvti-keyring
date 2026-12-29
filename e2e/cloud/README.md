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

## Two phones in one community (`vta-android.sh`)

`vta-names.mjs` on two emulators against a VTA stack that runs inside the job: each phone links its own VTA, joins
one community on the stack's VTC, accepts a community room, gives itself a name in that room, posts, and shows the
other member's post labelled with the other's own name for itself ("Bob R. (their name here)" on A, "Alice R. (their
name here)" on B). It is the base for later room, pairing and plugin-delivery proofs.

```sh
cloudrun run --class emulator-pair --timeout 150m --timestamps --plan <name> \
  --artifact '.cloud-out/**' -- bash -c "$(cat e2e/cloud/vta-android.sh)"
```

### The stack (`vta/`)

`vta/compose.yml`, brought up by `vta/stack-up.sh` and administered by `vta/stack.mjs`, all on one docker network:

- **A TLS proxy** (Caddy) in front of every service, at `https://<name>.ci.keyring.test`: `mediator`, `vta` (the
  community's VTA, which holds the VTC's keys in its context `vtc`), `vta-a` and `vta-b` (one per phone, as two people
  would have), `vtc` and `dids`. One leaf certificate names them all, signed by a CA the job makes (two days, its key
  never leaves the job).
- **The messaging mediator**: openvti-starter's published 0.57.0 image, with the lab's entrypoint
  (`lab-agent-connect/hcp/mediator-entrypoint.sh`): open ACL, its own did:webvh, CORS for its own origin.
- **Three VTAs** (vta-service 0.100.0) and **the VTC** (0.47.0), the images `lab-agent-connect/lab.config.json` pins
  under `hcp`, both from VTI `0faeda7d`. The VTC uses the lab's entrypoint
  (`lab-agent-connect/hcp/vtc-entrypoint.sh`): rooms, and a step-up approver invite that `stack.mjs` redeems.
- **A DID host**, affinidi-webvh-service's `did-hosting-daemon` v0.12.0, built in the job (`vta/dids.Dockerfile`, no
  published image), registered at each VTA. A phone joining a community mints its persona's did:webvh on its VTA's
  registered DID host; with none, the app refuses before minting ("no DID host").

**No patched mediator.** The mediator's DID resolver (didwebvh-rs 0.8.3, `HostPolicy::PublicOnly`) refuses names
under `localhost`, `.local`, `.internal` and `home.arpa`, single-label names, and any name that resolves to a
private, loopback, CGNAT, link-local or documentation (TEST-NET-1/2/3) address. The network is `192.88.99.0/24`, the
retired 6to4 relay block (RFC 7526), which the policy does not list, and the names are under `.test`. Every
container maps the names to the proxy (`extra_hosts`), so the mediator resolves the VTAs' did:webvh over https
unpatched. Each container trusts the job's CA through its CA bundle (the host's bundle with the CA appended, mounted
over the system one and named by `SSL_CERT_FILE`).

**The phones.** A debug build trusts the system store (and user CAs only for a few listed domains), and the app's
did:webvh resolver fetches over https only. So each emulator starts with `-writable-system`; the job turns
verification off, reboots it once, remounts `/system`, puts the CA into `/system/etc/security/cacerts/<hash>.0`,
adds the names to `/system/etc/hosts` as `127.0.0.1`, and runs `adb reverse tcp:443 tcp:8443`, which lands on the
proxy's port on the host. The AVDs are `google_apis` images, which `adb root` allows.

**What listens where.** Everything the stack publishes is on the host's 127.0.0.1: the proxy as 8443, and each
service's own port (8100 to 8102, 8272, 8534, 7037) for `stack.mjs`, which signs as the stack's one administrator
over plain loopback http. The runners accept no inbound connections.

**"No internet connection."** The app shows this banner in every cloud run on this stack. It is the app's reachability
check against the stack mediator's http base path, not a failure of the test: the rows above it pass with it shown,
so it is not chased.

### The run

1. Both phones onboard ("Alice Anderson", "Bob Baker") and turn on Developer options' "Let me give myself a name in
   rooms". The screen lock gets a PIN (1111), which the owner checks ask for.
2. Each links its own VTA by address (`agents.linkTo`); `stack.mjs grant` grants the phone's temporary key there.
3. Each opens `openvti://vti/community?d=<VTC DID>` and asks to join by the review way; `stack.mjs approve` approves
   both requests at the VTC (answering the step-up the VTC asks for with the enrolled approver). The applicants are
   the phones' personas.
4. For each room in `ROOMS` (default `names,nonames`), `stack.mjs room` makes an open community room with both
   personas as members, its profile's `recordMembers` `["kind","memberProfile"]` (names) or none (nonames). Through
   the API, a room needs both for members' names to show at all. Each phone accepts the offer from its rooms list,
   opens the name editor from the composer's "Writing as …", writes its name if offered, posts, and reads the label
   on the other's post.

The Members part of a room is not where names are read: for a member who is not an administrator it lists no one
("Only the community's administrators can see this"), so the names are read on the other member's post.

Rows: `setup-onboarded`, `setup-linked`, `setup-joined`, then per room `<room>-offer-accepted`, `<room>-profile-read`
(once both phones hold the room's credentials, both phones' VTAs read the room's profile through
`rooms/keys/profile/read/0.1`, and it lists `kind` and `memberProfile`: what the app checks before it offers a name),
`<room>-name-offered`,
`<room>-name-written` (names only), `<room>-posted`, `<room>-names-shown`.

**The control** is the `nonames` room, on the same phones: everything but the room's `recordMembers` is the same.
`nonames-offer-accepted` and `nonames-posted` must PASS, and `nonames-profile-read`, `nonames-name-offered` and
`nonames-names-shown` must FAIL, the posts labelled "Member …" with the end of the other's DID.

### What it shows at these pins (VTA 0.100.0, VTC 0.47.0)

**The real run fails, at the room's profile, for a reason outside the app.** Everything up to it passes: both phones
onboard, link their own VTA, join the community, accept both rooms, and post. Each then shows the other's post as
"Member …" and the end of the other persona's DID, in the `names` room as in the control. The name editor is never
offered, because the app finds no `recordMembers` in the room's profile (its log: `record members read: lists none`).

The profile is there, and every VTA refuses it. The community's VTA writes it (`rooms/keys/profile/write`, the VTC's
status `written`), and `rooms/keys/profile/read/0.1` at each of the three VTAs answers `status: absent` with
`rejected: [{ author: <the VTC's DID>, reason: "signature" }]`, in both rooms (`<room>-profile-read`, and the
`PROFILE at VTA …` lines). What the job's logs show about why:

- The VTC's did:webvh lists two assertion keys: `#key-0` (Ed25519) and `#key-2`, an ML-DSA-44 public key (multicodec
  `0x1210`, 1312 bytes). VTC 0.47's `vtc-host` template declares that post-quantum slot; a did:webvh VTC has no
  setup option without it (only a did:webs VTC is made from `vtc-host-classical`).
- The VTA signs the profile with `#key-0` only (its log: `payload signed … #key-0`; one `DataIntegrityProof` in
  `room_act::sign_body`).
- A reader verifies it with `verify_proof_set` for `assertionMethod`, which also requires a proof under every
  attestation algorithm the signer publishes and the reader implements (VTI-KEY-222). The record carries no ML-DSA
  proof, so it is refused, and the profile read maps that refusal to `signature`.

That chain is read from VTI's source at `0faeda7d` and matched to the logs, not traced inside the VTA. VTI's main
still signs a room body with one proof. It is not only this stack's VTC: each Farm community VTC whose DID this
repository names, read on 2026-12-29 (four answered), publishes the same pair of assertion keys, Ed25519 and
ML-DSA-44. So a reader VTA that applies VTI-KEY-222 refuses those communities' room profiles too. So on a fresh stack at these pins, members of a community room show as
"Member …" whatever the room's `recordMembers` say, and the control cannot fail for its own reason: both rooms fail
the same way.

**The expected failures.** So the job's verdict says that, rather than only FAIL, the names room's `profile-read`,
`name-offered`, `name-written` and `names-shown` rows are expected failures (`vta/xfail.mjs`, with its tests). Each
passes as `XFAIL (known upstream: room profile has one proof; the VTC publishes an ML-DSA-44 key)` only when it failed
for that reason, read from the run: both phones' VTAs refused the profile with `"reason":"signature"`, neither phone
was offered the name editor, and each shows the other's post as "Member …". Any other failure is a FAIL, and so is a
pass ("upstream fixed? remove the xfail"). While the xfail holds, the control cannot discriminate: it is held to the
same failure (its profile refused for its signature, its posts labelled "Member …"), and the verdict reads

```
VERDICT real run: PASS (4 rows xfail: room profile signature, see README); control: does not discriminate (same xfail)
```

The job exits 0 only in that state. Once upstream signs room profiles with every assertion key, the four rows fail
as passes, and the xfail is removed: `NAMES_XFAIL=0` runs them strictly, and the control gets its own check back
(`nonames-profile-read`, `nonames-name-offered` and `nonames-names-shown` FAIL while the names rows PASS).

Exit codes: 0 the real run passed (with the four xfail rows while the xfail holds) and the control failed as expected
(the log ends with its `VERDICT` line), 3 either did not, 1 a setup step broke, 4 a second copy of the command.

What it keeps, under `.cloud-out/`:

- `run/`: `driver.out` (its ROW lines), each phone's screenshots and page sources at each step (`A-…`, `B-…`), both
  screens every 15 s, and `record-members.txt` (the app's own "record members read" lines)
- `video/emulator-5554/` and `video/emulator-5556/`: each screen, in chunks of under three minutes
- `logs/`: the stack (`stack-civta-<service>-1.txt`: each container's log; `stack-up.txt`, `stack.env`: the DIDs), the
  DID host's build, install, mediator, Gradle, Metro, both emulators, both logcats, `trust.txt` (the CA, hosts and reverse on each
  emulator)
- `build.txt` (commit, APK, every DID), `steps.tsv`, `resources.tsv`

## Prompts, a reader asking again, and an expired code (`hcp-android.sh`)

`hcp-proofs.mjs` on one emulator, on the same stack as the two-phone job, with three changes: phone A's VTA starts with
an `[hcp]` section (`HCP_ON_A=1`: `vta-entrypoint.sh` appends it at first boot, as the lab's HCP VTA does), the job
builds a small tools image (`tools.Dockerfile`: the library the plugin's Linux build loads, and tesseract), and it
downloads two of the plugin's released Linux builds, `v0.8.4-fork.19` and, for one control, `v0.8.4-fork.17`, each
checked against the sha256 its release lists.

```sh
cloudrun run --class emulator-pair --timeout 210m --timestamps --plan <name> \
  --artifact '.cloud-out/**' -- bash -c "$(cat e2e/cloud/hcp-android.sh)"
```

The phone onboards, sets a screen-lock PIN (1111), links its VTA, joins the community (an agent pairing needs the
persona that gives), and becomes its VTA's HCP Management Client (`stack.mjs hcp-manage a`: the phone's administrator
DID from `acl/list` into `[hcp] management_client`, then the VTA restarts). Rows `setup-onboarded`, `setup-linked`,
`setup-joined`, `setup-managed`.

**The plugin runs in a container** on the stack's network (`docker run --network civta_lab`, the stack's names mapped to
its proxy, the job's CA as its CA bundle), as a terminal or a site's server would run it: the host cannot resolve the
stack's names, and the containers can.

**The system's owner prompt is read off the emulator's own screenshot.** It is a secure window: `screencap` and
UiAutomator2 show nothing of it. `adb emu screenrecord screenshot` gets the screen as the emulator draws it, tesseract
reads its text, and a `uiautomator dump` of the same moment is kept beside it, under `run/prompts/<name>/`. A title
row passes when the title's words are there in order (the quotes and line breaks are left to OCR).

### The parts (`PARTS`, default `prompts,reask,expiry`)

**prompts.** The plugin's `pair` pairs an agent ("Lab agent"); Approve's prompt is read, then answered with the PIN. On
Connected, "How long?" › 1 day asks with Extend's title, and "Until you revoke it" with Keep it connected's; both
prompts are read and cancelled (only their titles are under test). Rows `prompt-approve` (`Connect "Lab agent"?`),
`prompt-extend` (`Extend "Lab agent"?`), `prompt-keep` (`Keep "Lab agent" connected until you revoke it?`), and
`prompt-hcp-approve` (the reader's Approve, read in `reask`). **Controls**, which must FAIL: `prompt-extend-old-title`
reads the Extend prompt for Approve's words, which that prompt showed before it had its own; `prompt-none` reads the
Connected screen, with no prompt up, for Extend's title.

**reask.** A site connects by one scan (`hcp connect --await-vta --label "Reading site" --identity-store <dir>`): the
phone pastes its code, says which VTA, types the number and approves. Then the site asks again, naming the VTA, with
the same folder (`hcp connect --vta-did <VTA> --identity-store <dir>`), and the phone opens that request from Requests,
types its number and reads the approve screen; the second ask is declined. Rows `reask-first-connect`,
`reask-same-key` (the CLI's `connected` event names the same key both times) and `reask-named` (the Requests card
starts with "Reading site", and the approve screen names it, not "Unnamed reader"). **Control**: the same with
fork.17, from before the plugin kept the one-scan key for the VTA it was given: `old-reask-first-connect` must pass,
and `old-reask-same-key` and `old-reask-named` must FAIL, the latter on "Unnamed reader".

**expiry.** A site asks by naming the VTA; the phone takes its link, a name and the number, and the site goes away (the
CLI is stopped, so nothing asks the VTA again). Approve raises the owner prompt, which stays up until the request has
run out (5 minutes from the ask, the VTA's hold, and 45 s more). Then the check fails: the PIN goes in, but the app is
paused (`kill -STOP`, adbd is root on these images) for 8 s first, so it reads its owner-confirm key after the key's
5-second window and the keystore refuses it, the failure the lab saw on some cold boots. The pause makes the system call the
app not responding (its window took the focus back while it was stopped). That dialog covers the app's screen and any
alert on it, and comes back 5 s after each Wait (hiding the system's error dialogs instead makes the system close the
app), so the screen is read in that gap: Wait, then at once a screenshot and the page source. UiAutomator2 reads the top window only, so when an alert is up its
words are kept, its OK pressed, and the screen under it read at once, nothing else done in between (the alert's
screenshot shows both); the row says so. The "No
internet connection" banner, which these screens show in this job before any pause too, is not counted as an approve
error. Rows `expiry-check-failed`
(the keystore's refusal is in the app's log after the PIN, and no second prompt came) and `expiry-one-error` (exactly
one error shows, the expired code). **Control**: the approve screens as they were before their one-check fix
(`git apply -R` of that merge's own diff under `packages/core/src`, tests left out, kept as
`run/control-reverted.diff`), served by Metro after an app restart; the bundle Metro serves is read to show that the
fix's own testID (`HcpApproveCheckLine`) left it, and Metro is started again if its watcher missed the change: `old-expiry-check-failed` must pass and
`old-expiry-one-error` must FAIL with "2 errors" (the expired code, and "couldn't confirm it's you" in an alert).

The job ends with one `VERDICT` line per part and a `VERDICT all` line naming the parts it ran (`ran: prompts, reask,
expiry`) and any it did not (`not run: …`). A part left out of `PARTS` is not counted, never passed, and a job that
ran no part is a FAIL. Exit codes: 0 every real run that ran passed and every control failed as it should, 3 any did
not, 1 a setup step broke, 4 a second copy of the command.

What it keeps, under `.cloud-out/`:

- `run/`: `driver.out` (its ROW lines), screenshots and page sources at each step, `prompts/<name>/` (the emulator's
  screenshot, `ocr.txt`, `uiautomator.xml`), the plugin's output per run (`plugin-<run>.stdout`, `.stderr`,
  `.events.jsonl`), `expiry-<new|old>-keystore.txt`, `control-reverted.diff`, the screen every 15 s
- `video/emulator-5554/`: the screen, in chunks of under three minutes (the secure prompt shows black there)
- `logs/`: as the two-phone job's, with `plugins.txt` (the two builds' sha256), `tools-build.txt` and `vta-a-hcp.txt`
  (the VTA's `[hcp]` section at the start)
## Polls after a join, and a room (`polls-android.sh`)

`polls-rooms.mjs` on the same stack and phones as `vta-android.sh` (above), for two things never run for real: the
polls check after a join, and a room between two phones.

```sh
cloudrun run --class emulator-pair --timeout 150m --timestamps --plan <name> \
  --artifact '.cloud-out/**' -- bash -c "$(cat e2e/cloud/polls-android.sh)"
```

**Two Metros.** Phone A takes its JavaScript from Metro on 8081: the app as committed. Phone B takes it from a second
Metro on 8082 (`polls/metro.before-fix.config.cjs`), which resolves one module, `polls/pollsWaiting.ts`, to its version
from before the fix "a community just joined shows its polls without waiting for the hour" (`POLLS_FIX`, default
`a786a63f`; the job writes the parent's copy beside the module as `pollsWaiting.before-fix.ts`, with one line it logs
when it loads, and removes it at the end). The job checks that the two bundles differ in that module as they should
(the fix's own words in A's, the older module's line in B's); the driver's `before-fix-bundle` row checks that B's log
has the older module's line and A's does not. Each phone points its debug build's dev host at `localhost:<port>`
and has that port reversed.

**What is measured.** The Waiting for you check logs one `[Polls] … for <community>` line each time it asks a
community, whether the community lists polls or refuses. The stack's VTC is built without `voting`, so it refuses the
list (`unsupportedType`) and no poll card can show: the rows measure when the phone asks, which is what the fix
changed, not a card on screen. The driver writes marks into each phone's own log (`adb shell log -t E2E-MARK`:
`join-asked`, `member-seen`, `window-end`, `to-background`), so the app's lines and the driver's steps read on one
clock. From the member check the driver touches nothing for `JOIN_WINDOW_S` (90 s) and the app stays in front.

Rows: `setup-onboarded`, `setup-linked`, `setup-joined`, `before-fix-bundle`; `polls-at-join-A` (a `[Polls]` line for
the community between A's ask to join and the end of its window); `polls-at-join-B` (the same on B: **the control,
which must FAIL**); `polls-on-foreground-B` (B sent to the home screen and brought back, then a `[Polls]` line for the
community: B's check works and reaches the community, it was only waiting); `rooms-offer-accepted`, `rooms-posted`,
`rooms-both-ways` (one community room with both personas: each posts and each shows the other's post); `solo-posted`
and `solo-seen-by-outsider` (a room with one persona alone, the first the admin approved: the phone it is offered to
accepts and posts, and the other phone's rooms list shows nothing of it within 120 s: **a control, which must
FAIL**, counted only while the same scan finds that phone's row for the room both share, which shows its list was
open; without it the row is a PASS marked BROKEN CONTROL and the verdict fails).

Exit codes as for the other jobs: 0 the real run passed and the controls failed as they should, 3 either did not, 1 a
setup step broke, 4 a second copy of the command.

What it keeps, under `.cloud-out/`: as `vta-android.sh`, plus `logs/metro-before-fix.txt`, `run/polls-<serial>.txt`
(each phone's `[Polls]` lines and the driver's marks) and, in `build.txt`, each bundle's count of the fix's own words
and of the older module's line.

## A chat message sent while the agent is stopped (`agent-android.sh`)

`agent-chat.mjs` on the same stack as `vta-android.sh` (above), with one phone and the agent plugin, for one claim:
a chat message the phone sends while the agent's `daemon` is stopped reaches the agent once the daemon starts.

```sh
cloudrun run --class emulator-pair --timeout 150m --timestamps --plan <name> \
  --artifact '.cloud-out/**' -- bash -c "$(cat e2e/cloud/agent-android.sh)"
```

**The plugin** is the fork's Linux release that the app pins (`PLUGIN_TAG`, `v0.8.4-fork.19`), its archive checked
against the release's `SHA256SUMS`. It runs in one container on the stack's network, with the stack's names pointed at
the proxy and the job's CA in its bundle, as the stack's own services have them; every plugin command is a `docker
exec` there, as a person types it in a terminal. The container is started from the stack's VTC image with its
entrypoint replaced: its Debian base has the libraries the plugin links (libdbus-1, libssl3), which a bare
`debian:bookworm-slim` lacks, and nothing of the VTC runs in it. A container has no OS credential store (on Linux, the
desktop's D-Bus Secret Service), so it runs with `VTI_SECURE_STORE=file`, the SDK's setting for such a host: the
plugin's keys go in a file at 0600 under its home. Without it `pair` stops at "minting the pairing identity: keyring
entry error: No default store has been set". Its turn command is a stub, `agent/turn.sh`: it
keeps each turn's input line in `turns.jsonl` and answers "Stub turn N: received." The daemon answers room mentions
with `claude -p` whatever its turn command, so a stand-in `claude` (`agent/claude`, which notes its calls and answers
nothing) is on its PATH. No model and no AI account: the job tests delivery, not answers.

**Pairing** is the one the app shows: "Connect an agent" (the scanner first, the agent's name after the code), the
plugin's `pair --vta-did <the phone's VTA> --granter-did <the phone's administrator key>` (read from the VTA's access
list, as the app's own pair command names it), the link pasted ("Paste the link instead": the emulator has no camera),
the number typed if the phone asks for one, and Approve answered with the screen lock's PIN.

Rows: `setup-onboarded`, `setup-linked`, `setup-joined`, `paired`, `daemon-started`; `chat-live` (a message sent with
the daemon running reaches a turn) and `chat-live-reply` (the stub's answer shows in the chat); `daemon-stopped`
(SIGTERM, as a service manager stops it, and the process gone), `sent-while-stopped`, `held-while-stopped` (60 s later
no turn has it), `delivered-on-start` (the daemon started again: it reaches a turn within 180 s), `delivered-once`.
**The control** is `control-not-started`: stopped again, a message sent, and the daemon left stopped for 120 s; no turn
may have it, so the row must FAIL. `control-late-start` then starts the daemon once more and the message arrives.

**The newer pairing (D63)** comes first, with `D63=1` (the default; `D63=0` leaves it out). It is behind Developer
options' "Pair agents with a number from the terminal", off by default. Each attempt runs `pair --d63 --pair-mediator
mediator.ci.keyring.test --vta-did … --granter-did … --notice-file …` in a plugin home of its own (the stack's
mediator, since the plugin's default `wm` names a mediator the app has retired), and pastes its version 0.2 link into
"Connect an agent"; a number the phone asks for is read from the notice file and typed. Rows: `d63-switch-off` (the
control, run first: the switch read off, a 0.2 link pasted and the phone's refusal, so the row must FAIL; a control
that did not run so is a PASS row marked BROKEN CONTROL, and the verdict fails), `d63-switch-on` (read back
from the switch itself), `d63-link`, `d63-number-asked` and `d63-paired` (the claim: the phone takes the link, asks for
the number, and reaches Connected with the terminal's "Approved"). The switch stays on for today's pairing, so
`paired` also shows whether today's pairing still works with it on. More D63 rows: `d63-mailbox-addresses` (the stack mediator's DID document gives https and wss addresses with no port
on `mediator.ci.keyring.test`, as the phone's rules ask), `d63-cells-fit` (the six number cells, from the page
source, each whole and within the screen's width), `d63-mailbox-read-url` (what `response.url` held on the phone for
each mailbox read: the job puts one `console.log` after the fetch in `pairClaim/channel.ts` before Metro bundles, and
puts the file back on the way out; nothing is committed), `d63-wrong-number` and `d63-expired` (a wrong number and a
30 s code pasted after 45 s connect nothing; `D63_EXTRAS=0` leaves them out), and `d63-paired-integ` (the same
pairing with the plugin built in the job from the fork's integration branch, `PLUGIN_SRC_REF`; `D63_INTEG=0` leaves
it out). After the driver the job also records whether TalkBack is on the image and takes the setting
(`run/talkback.txt`).

The D63 rows have a VERDICT line of their own, and each names two signals: the plugin's "A message was dropped (…)"
lines and whether the phone showed its "No internet connection" banner.

The plugin's own notes name a window this does not cover: the mediator's copy of a message is deleted once the SDK
hands it to the session's in-memory queue, so a crash between that and the plugin's write loses it. The job stops the
daemon with SIGTERM, between messages, not inside that window.

What it keeps, under `.cloud-out/`: as `vta-android.sh` (one phone), plus `run/agent/` (`turns.jsonl`, each daemon
run's log `daemon-N.log`, `claude-calls.log`, each D63 attempt's notice file with the number masked),
`run/pair-terminal.txt` and `run/d63-N-terminal.txt`. Never the plugin's homes, which hold its keys.

## An agent answering in a room (`room-agent-android.sh`)

`room-agent.mjs` on the same stack as `vta-android.sh` (above), with both phones and the agent plugin, for two claims:
an agent paired with phone A, which A adds to an open community room, reads a mention of it there and answers in the
room, and both phones show the answer; and who the answer shows as, under which DID.

```sh
cloudrun run --class emulator-pair --timeout 180m --timestamps --plan <name> \
  --artifact '.cloud-out/**' -- bash -c "$(cat e2e/cloud/room-agent-android.sh)"
```

**The plugin** is built in the job from its source (`PLUGIN_REF`, the fork's `integration/agent-connect`, whose
daemon answers in rooms) with the release workflow's own line, `cargo build --release --locked --features hcp`, in a
`rust:1.95.0-bookworm` container (`CARGO_BUILD_JOBS`, default 4), beside the app's build. It runs in one container on
the stack's network as `agent-android.sh` runs it (the stack's names, the job's CA, `VTI_SECURE_STORE=file`), started
from `node:20-bookworm-slim` with `libdbus-1-3` added, because the stand-in `claude` is a node script.

**Answering a mention.** The daemon does not hand a room mention to its turn command: it runs `claude -p` itself, with
`--mcp-config` naming the plugin's own room server (`serve --room --no-channel`), and posts only what that run hands to
the server's `room_reply` tool; it never reads claude's output. So the stand-in (`room-agent/claude`, which runs
`room-agent/claude-room.mjs`) is a small MCP client: it starts that server, calls `room_inbox`, and answers each event
carrying a token `rk-…` with `room_reply` "Room stub reply to rk-…". No model and no AI account. Each step goes to
`room-turns.jsonl`. The turn command is still a stub (`room-agent/turn.sh`), for the chat's messages.

**The rooms.** The admin makes two open rooms (`stack.mjs room … nonames <did>+curate …`) with both personas as
members, each with `curate` beside read and write: the app lets a room's admins and curators add their agent where the
community has not said whether agents are allowed, and no community says so today. Both phones accept both offers. A
adds the agent from the first room's info ("Add an agent", then "Add to room"). The plugin takes the room from the
phone's room offer, reads it once to its end (a baseline, which answers nothing), and from then on answers a mention:
`@<handle>`, where the handle is the one the phone sent it in its settings (the agent's name, a dash and four
characters), read from the plugin's `status`.

Rows: `setup-onboarded`, `setup-linked`, `setup-joined`, `paired`, `daemon-started`, `settings-handle`, `rooms-made`,
`offer-accepted`, `agent-added`, `agent-took-offer` (its `connect-rooms.json`), `agent-baseline` (its
`connect-room-reads.json`), `mention-posted` (A: "@<handle> please answer rk-…"), `agent-turn` (a turn's `room_inbox`
showed it), `reply-queued`, `reply-on-A`, `reply-on-B`, and `reply-author`: the texts by the answer on each phone,
against the agent's DID (from the pairing) and A's persona (from the plugin's introduction). It records; it does not
judge the name. **The control** is `control-not-added`: in the second room, the agent never added, A posts the same
kind of mention, and within 150 s neither phone may show an answer and no turn may have seen it, so the row must FAIL;
its detail gives the reason from the plugin's own room list. `control-live-after` then mentions the agent in the first
room again and A must show the answer, so the agent was answering all along. `other-mention` (not in the verdict)
records what the agent does with B's mention: with "Answers other people" off, which is the default, B's mention gets
no turn.

What it keeps, under `.cloud-out/`: as `vta-android.sh`, plus `run/agent/` (`turns.jsonl`, `room-turns.jsonl`,
`claude-calls.log`, each daemon run's log, the plugin's room files and its own log, `room-session_last-turn.log`),
`run/pair-terminal.txt`, `run/room-agents-lines.txt` (the app's `[Rooms:Agents]` lines) and `run/netinfo.txt` (what the
app's reachability check answered, and the URL it asks, without its query). Never the plugin's home, which holds its
keys.

## The plugin's next tag (`fork20-android.sh`)

`fork20.mjs` on the same stack and phones as `room-agent-android.sh` (above): the run the agent plugin's next tag
rests on. The plugin is built in the job at one exact commit (`PLUGIN_REF`, default the candidate it gates, the
fork's integration at `1a710025`, #179's merge; with `EXPECT=fail`, the control plugin `58d98f30`, from before #179);
`build.txt` records its sha and the binary's sha256.

```sh
cloudrun run --class emulator-pair --timeout 180m --timestamps --plan <name> \
  --artifact '.cloud-out/**' -- bash -c "$(cat e2e/cloud/fork20-android.sh)"
```

What it adds to `room-agent.mjs`, on phone A, before the rooms: the newer pairing (D63) with its Developer switch off
first (`d63-switch-off`, the control: the phone must refuse the code; any other end is BROKEN CONTROL), then on
(`d63-switch-on`); `d63-paste` (a second code, its number pasted as the terminal shows it, "004 217", from the
clipboard with the keyboard's paste key; the attempt stops at Approve); the pairing itself in the plugin's own home,
with `d63-cells-fit` (the six cells within the screen, from the page source) and `d63-number-path` (the number typed
into `ConnectNumberField` with typeExact, not a fallback); `vdc-check` (the plugin's check of the phone's delegation
credential, `vdc::check_grant`, read from `vta-agent-memory.log`: "its acceptance is queued" or "did not accept it"
with the outcome); and `chat-turn` (one chat from A reaches the stub turn and its answer shows in A's chat). Then
`room-agent.mjs`'s rows unchanged, its control (`control-not-added`) among them. After the driver it records whether
TalkBack is on the image and takes the setting (`run/talkback.txt`).

