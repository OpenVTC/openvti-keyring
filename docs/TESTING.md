# Testing

Last verified: 2026-11-20 (wallet `969963df`, bifold `a5bfcf3b2`).

How Keyring is tested: the tiers, the command for each, and what CI runs. For
the whole development lifecycle (plan, stacked PRs, review, release) see
[`DEVELOPMENT.md`](./DEVELOPMENT.md). For the release gate itself see
[`RELEASE_GATE.md`](./RELEASE_GATE.md) and [`../e2e/gate/README.md`](../e2e/gate/README.md).

Everything here was checked against the workflow files and GitHub settings on
that date; anything not verified is marked **unverified**. The facts that drift
fastest (which checks are required, how long runs take) are kept together in
[Volatile facts](#volatile-facts-re-check-before-relying-on-them), with the
commands to re-check them; the rest changes only when a workflow file does.

## The tiers

| Tier | What it proves | Run locally | Runs in CI |
|---|---|---|---|
| App unit tests (jest) | `app/` logic and screens | `yarn test` (root), one file: `cd app && TZ=GMT yarn jest path/to/file.test.ts`, by name: `yarn test -t "name"` | Code Quality → Testing |
| Bifold package suites | Each `bifold/packages/*` package, by its own `test` script (`core`, `oca`, `verifier`, `witness-server`, `mediator-server`, `react-hooks`, `vrc-reference`, `credo-tsp-adapter`, `dtg-vocab`, `remote-logs`, `react-native-locality-peripheral`; `trust-tasks` and `vrc-contexts` are covered by `core`'s suites) | `cd bifold/packages/<pkg> && yarn test`; all of them: `cd bifold && yarn test` | bifold Code Quality → Testing (selects a subset on a PR, see below); bifold Full test suite on push to main and nightly |
| Lint, format, types | ESLint, Prettier, `tsc --noEmit` over `app/` | `yarn lint`, `yarn prettier` (`yarn prettier:fix` to write), `yarn typecheck` (root) | Code Quality → Lint+Format+Types |
| Harness and script tests | `e2e/` and `scripts/` `*.test.mjs` / `*.test.sh` (node built-ins, no install), e2e testID manifest, e2e syntax | `node --test <file>`; the list CI runs: `node scripts/ci/find-tests.mjs`; `node e2e/scripts/check-testids.mjs`; OTA scripts: `node --test scripts/ota/` | Lint+Format+Types (parse-check, testIDs, found tests) and Testing (OTA scripts) |
| Native builds | iOS and Android compile, link and bundle | Android: `cd app/android && ./gradlew assembleDebug`. iOS simulator: the `xcodebuild` recipe in [`../e2e/README.md`](../e2e/README.md), "Build the app binaries first" | Test builds |
| E2E (Appium) | Flows across two devices or one | `yarn e2e:vrc` (emulator + simulator), `yarn e2e:smoke` (onboarding), `yarn e2e:migration` (Askar store migration), many variants in root `package.json` (`e2e:*`); build the binaries first and run `yarn mediator`. Full guide: [`../e2e/README.md`](../e2e/README.md) | Not in CI, except the gate legs below |
| Gate legs | The release gate's rows on a pinned CI build | `e2e/gate/gate.sh run --pin <wallet-sha>` (and `rerun`, `nightly`, `dry`, `watch`; see [`../e2e/gate/README.md`](../e2e/gate/README.md)) | Gate smoke (after every green push build of main), Gate OTA (PR, path-filtered), Gate (CI runners) (manual) |
| Post-release smoke | A released OTA bundle, rebuilt and smoked after release; withdraws it on a red smoke | Not run locally | Post-release smoke and Brake watchdog, after each OTA release |
| Device-only (hardware attestation, BLE, background) | Secure Enclave / StrongBox attestation, BLE locality | `yarn e2e:vrc:devices`, `yarn e2e:vrc:witnessed:devices`, `yarn e2e:vrc:witnessed:locality:devices` (attended, physical phones) | Never. Emulators and simulators fall back silently to a plain exchange, so only these runs prove attestation |
| VTI conformance | Upstream's VTI SDK accepts Keyring's Vetting Card and statement | `scripts/openvtc/card-verify/check-keyring-card.sh` (wallet root; `external/` at the pins first: `node scripts/openvtc/setup-external.mjs`). The first run needs `CARD_VERIFY_BUILD=1`, a cargo build of `card-verify` against the pinned VTI that needs more than 14 GB of memory (heavy: follow the shared-machine rules). It checks the card and the vetted/1 statement; CI also runs the 0.47 statement (`card-verify-v047`) and the Trust Task documents, which have no local wrapper. Not run for this page (**unverified** here) | bifold VTI conformance (PR and push, path-filtered; downloads prebuilt Apple-silicon checkers, so it cannot be reused on Linux) |
| Plan structure | Plans in the two-part format: Overview, part markers and banners, numbered precision section, `§` references, Mermaid blocks, mockup paths and their theme-token fingerprints; each linked mockups folder's contact sheet (`sheet.png`) embedded and current with its SVGs and the tokens (a hash compare against `sheet.manifest.json`; regenerate with `kit.ts sheet`); the mockup kit's tokens against the app theme | `node --experimental-strip-types scripts/plans/check-plans.ts` (Node 22.6+, or `bun scripts/plans/check-plans.ts`); tests: `node --experimental-strip-types --test scripts/plans/check-plans.test.ts scripts/plans/mockup-kit/*.test.ts`. Rules: [`plans/CLAUDE.md`](./plans/CLAUDE.md), "Checking a plan's structure" | Plan structure (PR touching `docs/plans/**`, `scripts/plans/**`, the app theme or the framework sources the mockup kit reads, any base) |

Notes:

- Each bifold package's gate is its own `test` script. Do not substitute an
  ad-hoc `tsc --noEmit` in a package directory (root `CLAUDE.md`, "Commands").
- On a shared machine, run one heavy suite, typecheck or build at a time, with
  few workers, and send broad runs to CI. [`RELEASE_GATE.md`](./RELEASE_GATE.md)
  §4 adds: one jest suite at a time, `--maxWorkers=2`.
- Since the one-codebase fold (2026-11-22), the framework's package suites,
  lint and type check run from this repository's own `framework*.yml`
  workflows, with `bifold/` as the working directory ("CI: the framework",
  below); `keyring-bifold`'s own workflows are retired.

## Git hooks

| Hook | Repo | Runs |
|---|---|---|
| `pre-commit` | wallet (`.husky/pre-commit`) | `scripts/check-commit-signing.sh`, `yarn pre-commit-lint` (lint-staged), `yarn typecheck` |
| `pre-push` | wallet | `yarn test` (a plan-only PR is pushed with `--no-verify`; see "Before opening a PR"). Planned under the v1 review: narrow it to the tests related to the push |
| `commit-msg` | wallet | `yarn commitlint` |
| `prepare-commit-msg` | wallet | lefthook's `prepare-commit-msg` |

The wallet's hooks are the only ones since the fold: `bifold/.githooks/` is no
longer installed as a hooks path, and its files go with the plan's Phase 2. The
commit rules themselves (conventional commits, signing, `Signed-off-by:`) are in
the root [`../CLAUDE.md`](../CLAUDE.md), "Commit conventions".

## Before opening a PR

A PR that changes only plans and their assets (Markdown and `mockups/` files
under `docs/`) does not run the app checks locally: run the plan structure
checker instead, push with `git push --no-verify` (the `pre-push` hook runs the
whole app suite), and let CI be the check. Anything else in the PR, including a
script or a workflow, makes it a normal PR. The rule and its limits are in
[`plans/CLAUDE.md`](./plans/CLAUDE.md), "A plan-only PR runs no app tests
locally".

Plans are implemented as stacked PRs into a feature branch, and each PR in a
stack is opened only after lint, format, typecheck, a native build if it
touches native code, and the tests related to the files it changes pass
locally
([`plans/CLAUDE.md`](./plans/CLAUDE.md), "Implementing a plan: stacked PRs").
The PR template ([`../.github/pull_request_template.md`](../.github/pull_request_template.md))
has the stack fields and this checklist.

Code Quality, Commit Requirements, Framework quality, Plan structure and
Framework VTI conformance run on PRs against **any** base branch, so a PR in
the middle of a stack gets the same checks as one into `main`. Only the
`main` ruleset makes them blocking, so on a mid-stack PR a red check is a
signal to fix before review, not a merge block. They run again on the retarget
to `main` (the `edited` event; a label change no longer re-runs them, and a newer push cancels the run it
supersedes). The path-filtered, non-required workflows (Gate
OTA, Gate smoke's PR trigger, Short invitation links, Push gateway image, pnm,
Dependency cache) still run only on PRs into `main`: they test deploy and
device paths a stack's last PR also reaches, and they do not listen for
`edited`, so after a retarget they run on the next push.

**Docs fast lane.** A docs-only change skips the heavy jobs: Lint+Format+Types, Testing, Framework lint and format,
Framework tests and Type check (ratchet). They are skipped by condition, so the required checks still report (a skipped
check passes) on the PR and in the merge queue. The first job in Code Quality and Framework quality, Docs-only guard,
decides with `scripts/ci/docs-only.mjs`, as the base branch has it. It looks at the files changed between the merge
base and the head, from git alone, and checks them against an allow-list: `docs/**` documents and images, and `*.md`
outside `app/`, `packages/`, `scripts/` and `eslint-rules/`. Anything else makes the change code, and everything runs.
That covers workflows, scripts, package files, lockfiles, agent instruction files (`CLAUDE.md`, skills) and documents a
test reads (`docs/plans/agent-connect-plan.md`). Workflow files, DCO sign-off, Plan structure and the TSP reference
tests still run on a docs-only change.

## The regime, and where people review and test

Keyring uses a scoped, multilevel testing and validation strategy built on
extensive unit and integration tests. Individual PRs are reviewed by agents, their unit
tests are checked, and they are merged into feature branches, sometimes without a full
integration run, in the interest of speed. Nightly and pre-release integration runs catch
and address cross-cutting issues. People test at the level of major feature groups and
releases. The path from plan to release is in [`DEVELOPMENT.md`](./DEVELOPMENT.md);
this section says what each human checkpoint involves.

| Checkpoint | When | Who | What the person does | Where it is recorded |
|---|---|---|---|---|
| Plan sign-off | Before a plan's first step is built | The maintainers and, where possible, one reader from outside the team | Reads the plan's user stories, flow walkthroughs and mockups, and agrees that the stories are the right ones and the flows read as a person would use them | The plan's dated companion ([`plans/CLAUDE.md`](./plans/CLAUDE.md), "Every substantive change writes a companion") |
| Security-boundary PRs | Each PR that changes grants, revoke, keys, signing or the purpose a request carries | A maintainer, as well as the agent review | Reads the change and its tests line by line; an agent review alone does not merge it. Each plan names its security-boundary steps in its §8 | The PR's review |
| Nightly triage | Every working day | A maintainer | Reads the nightly results (the framework full suite and the gate's nightly legs, [`../e2e/gate/README.md`](../e2e/gate/README.md), "The nightly run") and files or fixes each new failure | The issue or fix PR |
| Flow tryout (non-blocking) | Each time a flow becomes usable | A maintainer or tester | Tries the flow, as far as it is built, on an emulator, a simulator or a real device. Nothing waits for it; what it finds goes into fix PRs | The plan's dated companion or an issue |
| Exit demonstration (release gate) | Once, at the plan's release gate | A maintainer, watched by the plan's reviewer where possible | Runs the plan's exit journey on real devices, one iOS and one Android phone, as the plan's §8 describes. Emulators and simulators cannot prove hardware attestation and fall back silently, so the exit is never shown on them alone | A dated companion of the plan |
| Review packets | While a plan is being built, by review area, without blocking; every area approved at the release gate | A maintainer | Reads one area's packet (screenshots beside mocks, a recording, speed trend, new text, agent decisions, open flags) and approves it at a commit; the next packet shows what changed since | The plan's dated companion, naming the commit |
| Decision batch | Daily for what a step started that day; the rest weekly | A maintainer | Accepts or rejects the assumptions agents logged while building | The plan's decision log |
| Sweep triage | Weekly | A maintainer | Turns sweep results into fixes, tests or nothing | Issues and fix PRs |
| Upstream check | Weekly while a plan is being built | A maintainer | Reads upstream `main` of each spec and service the plan relies on, and notes any change that lands an obligation on us | The plan's dated companion, citing the commit and the date read (the `vti-lab-and-field` skill covers watching upstream) |
| Joint runs | When another party's service or client takes part | A maintainer with the other party | Runs the shared journey against their implementation: a reference host, or another implementer's stack | A dated companion of the plan, naming their commit |
| UAT (release gate) | Once, at the plan's release gate | Testers and the maintainers | Runs the plan's UAT script on the devices it names | The UAT results in a dated companion of the plan; each failure becomes an issue or a fix PR |

**UAT scripts come from the stories.** A plan's UAT script has one manual check per user
story, taken from the story's Acceptance sentence
([`plans/CLAUDE.md`](./plans/CLAUDE.md), "User stories"): a table of `Story id | Check |
Device(s)`, in the plan's §8. A story that involves hardware attestation,
push or an alert with the app closed names real devices at the release gate; any other names any device.

**How a plan ends.**

- **One release gate.** A plan has no intermediate releases. Its gate is the exit
  demonstration, UAT, the person review of every product area, the real-device runs
  and the "fix before release" bar (below). Before it, tryouts do not block, and real
  devices are not required.
- **A freeze ends development.** After it, only fixes land in the feature branch, each
  with a test or a recorded check.
- **The last stretch is the release candidate and the demonstration.** The frozen feature
  branch is built once as a release candidate, the UAT and exit demonstration
  run on that build, and it then goes through the release gate
  ([`RELEASE_GATE.md`](./RELEASE_GATE.md)).

**Feature branches join the nightly: a rule, set up per plan.** The nightly runs today
cover `main` only: `framework-full.yml`'s schedule runs on the default branch, and
`gate.sh watch --main` watches `main`. The rule is that before a plan's build starts, the
maintainers add its feature branch to the nightly run beside `main`, so cross-cutting
failures show up while the steps merge, not only after the feature branch reaches `main`.
Each plan records that setup as an item with an owner in its testing section (for the CAMP
plans, `plans/camp-keyring-plan.md` §8.4). Until a branch is added, its exit
demonstration is the first full integration run it gets.

## Layered testing for parallel agent builds

This applies to a plan built from an implementation graph
([`plans/CLAUDE.md`](./plans/CLAUDE.md), "Building in parallel"). Testing is a
layered filter: **a defect is fixed before the release it would ship in,
not necessarily before its PR merges.** Security is held to more. A critical or high security finding is always fixed before release. A security-boundary defect of lower severity is fixed before it too, or recorded as a risk a maintainer explicitly accepts in a dated companion of the plan. A data-loss defect is fixed before release. For both, the aim is before the next green nightly. Only other findings roll forward past the release, and are recorded.

**What is in place and what is setup work.** Some CI workflows of this repository
are disabled at present; `gh workflow list --all` says which. The nightly
on a plan's feature branch, the emulator slots, screenshot comparison, speed
timing, the wording check and the weekly sweeps do not exist yet. Each is a setup
item of the plan that needs it (for the CAMP plans,
`plans/camp-keyring-plan.md` §8.5). Until an item is done, the rules above apply
to what it would have covered, and the exit demonstration is the check that
catches it. **Until a plan's CI workflows and its nightly are both set up, its `SEC`, `FLOW` and `BACKEND` work keeps today's per-PR bar:** the tests a change needs are run before it merges.

### Work types

Each node of a plan's graph has one work type, which decides what each layer
runs. A change that spans types takes the strictest.

| Type | What it covers | Before merge | Nightly | Release gate | Person |
|---|---|---|---|---|---|
| `SEC` | grants, approval, revoke, keys, signing, sign-in, recovery, export signing | unit and contract tests; agent review against the plan's precision section | lab e2e of grant and revoke | exit journey on real devices; security read complete | reads the diff before it merges |
| `DEVICE` | attestation, push, camera, biometrics, native code | native build, unit tests, emulator smoke | Android emulator and iOS simulator | run on real devices | runs the device check, on an emulator or simulator before the release gate and on real devices at it |
| `FLOW` | journeys across the wallet and services, and demo-page flows | unit tests, one emulator flow with screenshots | two-device lab journeys | the journey three times in a row | reads the run record |
| `BACKEND` | integration with the VTA, VTC or a host, including the demo page's clients | contract tests against the stand-in | lab stack at the pinned images | the real pin, or the named fallback, recorded | by review area |
| `UI` | screens, states, copy, locales | jest; emulator screenshot beside the mock | screenshots against mocks for changed screens | UX pass | by review area |
| `LOGIC` | pure modules, tooling, harness | unit tests, typecheck, lint | full suites | nothing extra | samples |
| `DOCS` | documents and guides | lint and its own tests | link and page checks | cold read where the plan names one | by review area |

**Security code makes a change `SEC`,** whatever its graph node says: approval, revoke, grants, keys and signing, the phone lock and the calls that reach the VTA (`modules/connected-agents`, `modules/grants`, `modules/trust-tasks`, `hardware-signing` and `contexts/biometric-confirmation` in `packages/core/src`). A CI rule on those paths is a setup item; until it exists the reviewing agent applies it.

**Two CI rounds, then a person looks.** A PR still red after two rounds of agent fixes goes to a maintainer, who unblocks it or re-scopes the step.

**The release gate passes** only when every review area's packet has been approved at the release-candidate commit, besides the exit demonstration and UAT.

A layer that lets too much through is tightened: when more than two escaped
defects of one type are found at a release gate, a security or data-loss defect
is found after its nightly run, a nightly fails for the same cause twice running,
or a screenshot difference is left open for a week, that type's nightly check
runs before merge for two weeks.

### Emulators first

- Every agent run and every PR uses the **Android emulator**.
- **iOS runs on macOS** in the nightly run of a feature branch, on a PR that
  touches `app/ios`, native modules, pods, the dependency lockfile or
  iOS-specific code, and before each release candidate. macOS
  runners are the scarce resource, so they are not used on every run. A JS-only
  change swaps its bundle onto an existing build (`scripts/ci/js-only.mjs`)
  instead of building natively.
- **Real devices** are required only at the release gate and at releases. Before
  then an emulator or simulator is enough, and a real device may be used. What only
  a real device can prove (hardware attestation, biometrics, the closed-app alert)
  is proven at the gate.

### Story tests

Each user story is an executable scenario, written from its acceptance sentence
before or with the step that builds it, and marked `emulator` (the default),
`device` or `judgement`. The graph derives one test node per story; it becomes
ready when the nodes that build the story are done. A step is done when its
emulator story tests pass; a `device` or `judgement` scenario passes at the
release gate. Each story test saves its screens in flow order, so they can be
read beside the plan's mocks and flow walkthrough.

### Screens, wording, speed

- **Screens against mocks:** changed screens are compared with the plan's mocks
  by an agent, which reports differences; a person decides which matter.
- **Wording:** a plan with UI lists its screen strings and glossary. A check
  holds each string to its length limit in every locale, the longest locale is
  rendered on the smallest emulator screen, and a weekly sweep reports text that
  is long or unclear.
- **Speed and smoothness:** the app carries timing marks, and dropped frames are
  counted during story tests. Each main flow has a budget. On emulators the
  figures only show change against earlier runs; absolute figures come from a
  low-end phone at the release gate.

### Weekly sweeps

Agents run these and a maintainer triages the results: security (the week's
`SEC` changes against each plan's §9, and dependency advisories); screens against
mocks across every screen; flaky tests; upstream and dependency changes;
duplicated and dead code; a **mutation run** over the security code (a change no test notices is a gap); and **test gaps** (interactions across review areas,
two-phone and concurrency cases, a lost connection or a killed app mid-action,
an upgrade with real data, functions no journey touches, slow or duplicate
tests). A gap becomes a proposed test or story, and an accepted one becomes a
test node. A gap that keeps coming back joins the planning gate's checklist.

## CI: openvti-keyring (`.github/workflows/`)

| Workflow (file) · jobs | Trigger | What it checks or does | Secrets / environment |
|---|---|---|---|
| Code Quality (`quality.yml`) · Docs-only guard, Workflow files, Lint+Format+Types, Testing | PR against any base branch, so mid-stack PRs too (opened, synchronize, reopened, edited); merge queue | Workflow files: actionlint, no private files (`*.local-al*`, `*.private.*`), only test builds set `E2E_CLOCKS`. Lint+Format+Types: `yarn prettier`, `yarn lint`, `yarn typecheck` in `app/`, e2e parse-check, testID check, every `*.test.mjs`/`*.test.sh` under `e2e/` and `scripts/`. Testing: `yarn test`, `node --test scripts/ota/` | none |
| Commit Requirements (`commit-checks.yml`) · DCO sign-off and commit signature | PR against any base branch (incl. edited) | Every commit in the PR is signed off and cryptographically signed | none |
| Plan structure (`plans.yml`) · Plan structure | PR against any base touching `docs/plans/**`, `scripts/plans/**`, `app/src/keyring-theme/**`, the framework theme, strings and components the mockup kit reads, or the workflow | The plan checker's and mockup kit's tests (the kit's token test reads the app theme and framework sources under `bifold/`), then the checker over `docs/plans/` (two-part-format files only), which also fails a contact sheet that is stale against its SVGs or the theme tokens | none |
| Test builds (`test-builds.yml`) · heads, ios-simulator, android-apk | PR (any base) touching native, dependency, patch, framework native-module or build-config paths; push to `main` except docs/md/e2e/`tsp-reference`/`scripts/openvtc`/`scripts/roadmap`; manual (`clocks`, `platform`) | Store-configuration simulator app and test APK, uploaded as artifacts for the gate. Builds skipped for PRs from forks | `MEDIATOR_URL`; env `test-builds` |
| Gate smoke (CI runners) (`gate-smoke.yml`) · Which build, iOS smoke, Android smoke | After Test builds completes green on a push to `main` (`workflow_run`); PR touching its own files; manual (`platform`, `run-id`, `wallet-sha`) | The gate's plain-launch smoke rows and the welcome slides on hosted macOS and KVM Android runners; Farm rows SKIP | none |
| Gate OTA (CI runners) (`gate-ota.yml`) | PR into `main` or `spike/ota-hot-updater` touching OTA paths; manual | Throwaway update server behind a tunnel, OTA-enabled Release APK, emulator: apply, crash rollback, withdraw | `MEDIATOR_URL`; env `test-builds` |
| Gate (CI runners) (`gate-ci.yml`) · plan, pnm, leg | Manual (`legs`, `run-id`) | The release gate's Android Farm legs, one at a time, on hosted runners | `GATE_CI_ENV`, `GATE_CI_PNM_HOME_B64`; env `gate-ci` |
| pnm for CI runners (`pnm-linux.yml`) | PR touching its own file; `workflow_call` from Gate (CI runners); manual (`vti-ref`) | Builds the `pnm` CLI for Linux at the Farm's VTI commit (cached) | none |
| Short invitation links (`keyring-links.yml`) | PR into `main` and push to `main`, path-filtered (`deploy/keyring-links/**`, the OTA Caddyfile and compose file) | `deploy/keyring-links` unit tests and a Caddy validation | none |
| Push gateway image (`push-gateway-image.yml`) · Gateway tests with patches, Gateway image, Mediator image | PR into `main` touching `deploy/keyring-messaging/**`; manual | Builds the push-gateway image, runs its first-run checks, uploads it as an artifact (nothing pushed to a registry) | none |
| Dependency cache (`deps-cache.yml`) | Push to `main` changing `yarn.lock`; PR touching its own file; weekly (Mon 06:17 UTC); manual | Saves the yarn cache Code Quality restores | none |
| Roadmap card status (`roadmap-pr-status.yml`) | `pull_request_target` (opened, reopened, ready_for_review, edited), non-draft | Moves the PR's roadmap cards | `ROADMAP_TOKEN` |
| deploy-to-dev-server (`staging-witness.yaml`) | PR into `staging`; manual (`branch`) | Builds and deploys the witness to the dev server over SSH | `SSH_KEY`; env `development` |
| OTA release (`ota-publish.yml`) · tier, approve, publish | Manual (`action`, `channel`, `dry_run` default true, …) | Publishes, promotes or withdraws an OTA bundle; device-test actions | `HOT_UPDATER_AUTH_TOKEN`, `OTA_SIGNING_KEY_PEM`, `OTA_TEST_SIGNING_KEY_PEM` |
| Post-release smoke (`post-release.yml`) · smoke, brake | After "OTA release" completes (`workflow_run`); also "OTA publish (ring 0)", the name older release and hotfix branches still give it | Rebuilds the released commit, runs Gate smoke on it, lists changed screens; Brake withdraws the release on a red smoke | `HOT_UPDATER_AUTH_TOKEN`; env `ota` |
| Brake watchdog (`brake-watchdog.yml`) | After Post-release smoke completes, unless it succeeded or was skipped | Withdraws a smoke-red release whose Brake job never ran | `HOT_UPDATER_AUTH_TOKEN`; env `ota` |
| OTA fingerprint (diagnostic) (`ota-fingerprint.yml`) | Manual | Computes the native fingerprint as store builds and the OTA publisher do, fails unless they agree | none |

Shared composite actions live in `.github/workflows/actions/` (`setup-node`); there
is no `.github/actions/` directory. The store-build workflow (`staging.yaml`, the
TestFlight and Play upload), the Android promotion workflow (`promote-android.yml`)
and their composite actions (`create-ios-sig-creds`, `export-ios-archive`,
`ship-to-itunes`) were removed from this repository.

Observations:

- Post-release smoke also listens for "OTA publish (ring 0)". No file on `main`
  has that name, but an OTA release runs from the release or hotfix branch it
  fixes and takes its name from that branch's copy, and `release/244`–`250` and
  the hotfix branches cut from them still use it. The name stays while those
  store builds can receive an update (the comment in `post-release.yml` says so).
- A `k0k3-keri-kit` workflow (`.github/workflows/k0k3-keri-kit.yml`) is
  registered and has push runs, but the file is not on `main`: it lives on
  another branch (which one is **unverified**) and is not covered here.

## CI: the framework (`.github/workflows/framework*.yml`)

The framework's jobs, ported from `keyring-bifold`'s workflows in the fold.
Each runs with `bifold/` as its working directory, which keeps its own
`yarn install` and build until the plan's Phase 2.

| Workflow (file) · jobs | Trigger | What it checks or does | Secrets |
|---|---|---|---|
| Framework quality (`framework.yml`) · Framework lint and format | PR against any base (opened, synchronize, reopened, labeled, edited); push to `main` touching `bifold/**` | `yarn build`; on a PR, Prettier and ESLint on the **changed framework files only** (on push, repo-wide and non-blocking, "known debt"); testID manifest, emoji data and test-selector checks; other node tests | none |
| Framework quality · Framework tests part 1–4, Framework tests | PR, any base | Jest in four parts on the tests **selected** for the change (`bifold/scripts/ci/select-tests.mjs`: none, a subset or the full suite); Framework tests passes only when every part passed | none |
| Framework quality · Framework tests scope | PR, any base | Repeats Framework tests' verdict with what it ran in the job name | none |
| Framework quality · Type check (ratchet) | PR, any base; push to `main` touching `bifold/**` | `tsc` over `@bifold/core` including tests, against `bifold/packages/core/tsc-baseline.txt`; no new errors, baseline only shrinks | none |
| Framework full suite (`framework-full.yml`) · Framework jest part (n), Framework full suite | Push to `main` touching `bifold/**`; nightly (07:23 UTC); manual | Every framework package's jest, sharded | none |
| Framework VTI conformance (`framework-vti-conformance.yml`) · VTI SDK accepts Keyring's card and statement | PR (any base) and push to `main` touching `bifold/packages/core/src/modules/trust-tasks/**`, `bifold/packages/trust-tasks/**` or `scripts/openvtc/**`; manual | Upstream's pinned VTI SDK verifies a Vetting Card and statement made by Keyring's shipping code | none |

`keyring-bifold`'s Commit Requirements is covered by this repository's own;
its targeted-jest, maintenance, scorecard, publish and repolinter workflows were
not ported. The repository is archived after store build 282.

## Volatile facts (re-check before relying on them)

Everything in this section was read on 2026-11-20 and drifts without any change
to the workflow files. Re-check with the command given before acting on it.

### Required checks

Read from the wallet's ruleset on 2026-11-22, after the fold. The wallet uses a
repository ruleset on `main`, not classic branch protection.

| Repo | Ruleset | Required |
|---|---|---|
| `OpenVTC/openvti-keyring` | 15135312 | Signed commits; no force-push; no deletion. Status checks: **DCO sign-off and commit signature**, **Workflow files**, **Lint+Format+Types**, **Testing**, **Framework tests**, **Type check (ratchet)** (the last two added on 2026-11-22, after the fold). Not strict (a PR need not be up to date with `main`). No required-review rule |

`keyring-bifold` (ruleset 15135301) is frozen since the fold and archived after
store build 282; its rules no longer gate anything that ships from `main`.
No other workflow is required (Test builds says why in its file: a
path-filtered required check would block unrelated PRs; Framework tests is not
path-filtered, and reports "no jest suite" and passes on a PR that touches no
framework file). Organisation rulesets could not be listed (needs the
`admin:org` scope), but the `rules/branches/main` endpoint returns every rule
that applies, and showed only the repository ruleset.

Re-check: `gh api repos/OpenVTC/openvti-keyring/rules/branches/main`
(look for `required_status_checks`). The required check names are job `name:`
values: renaming one of those jobs needs the ruleset changed with it.

### Runtimes

Median (and 90th percentile) of successful runs among the last 1,000 runs per
repo: back to 2026-11-07 for the wallet, 2026-11-17 for bifold. "—" means no
successful run in that window.

| Repo | Workflow | Runtime |
|---|---|---|
| wallet | Code Quality | 7.8 min (8.3) |
| wallet | Commit Requirements | 0.1 min |
| wallet | Test builds | 49.6 min (59.1) |
| wallet | Gate smoke (CI runners) | 16.4 min (19.6) |
| wallet | Gate OTA (CI runners) | — (**unverified**) |
| wallet | Gate (CI runners) | — (**unverified**; the file says it is not usable until the CI identity is approved) |
| wallet | Dependency cache | 0.3 min |
| wallet | Roadmap card status | 0.2 min |
| wallet | OTA release | 22.1 min (33.5) |
| wallet | Post-release smoke | 17.2 min (74.9) |
| wallet | Brake watchdog | — (skipped when post-release is green) |
| wallet | Plan structure | — (new) |
| wallet | pnm for CI runners, Short invitation links, Push gateway image, deploy-to-dev-server, OTA fingerprint | — |
| bifold | Code Quality (whole workflow) | 5.0 min (9.0) |
| bifold | Commit Requirements | 0.1 min |
| bifold | Full test suite | 13.7 min (15.0) |
| bifold | VTI conformance | 8.1 min (19.4) |
| bifold | Targeted jest | 3.9 min |
| bifold | Roadmap card status, Backlog Maintenance | 0.2 min |
| bifold | OpenSSF Scorecard | 1.0 min |
| bifold | Update Release PR or Publish, Repolinter | — |

Re-check: `gh run list -R berkmancenter/<repo> -w "<workflow name>" -s success -L 100 --json createdAt,updatedAt`.

Triggers and jobs in the tables above are a summary of the workflow files;
when they disagree, the file wins.
