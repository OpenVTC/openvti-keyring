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
