# Releasing OpenVTI Keyring

OpenVTI Keyring is a reference app: it is not in the app stores, and this repository
makes no store builds. This page is for an app built on this code that ships its own,
and describes how a change reaches its testers.

What changed in each release is in [CHANGELOG.md](CHANGELOG.md).

## Two ways to ship

| | Store build | Over-the-air (OTA) update |
|---|---|---|
| Carries | Everything, native code included | The app's JavaScript only |
| Named | By build number, e.g. `276` | By build and update, e.g. `276.3` |
| Built by | Not in this repository: the store-build workflow was removed | [`ota-publish.yml`](.github/workflows/ota-publish.yml) |
| Reaches | Testers, through the app's own store pipeline (the promotion workflow was removed from this repository too) | Testers on that store build |

[`scripts/release/tier.mjs`](scripts/release/tier.mjs) decides which a change
needs, from the files it touches. Native code, dependencies, build settings and
stored-data migrations need a store build. Screens, flows, text and translations
can go over the air.

## A store build

1. **Freeze.** Pick the commit to ship. The framework is part of this
   repository (under `packages/`), so that one commit fixes all of it.
2. **Carry the OTAs.** Every change shipped over the air since the last store
   build must be in the new one. `scripts/ota/ota-carried-check.sh` checks this.
3. **Gate.** Run the full release gate on the exact build that will ship
   ([`docs/RELEASE_GATE.md`](docs/RELEASE_GATE.md)).
4. **Build.** This repository no longer builds or uploads store builds: the
   store-build workflow (it built both platforms, uploaded them and tagged the
   commit `staging-v<version>-<build>`) was removed. Build and upload from
   wherever the store pipeline now lives, and tag the commit the same way if the
   OTA publisher is to find it.
5. **Promote.** The Android promotion to open testing was a workflow here too and
   was removed with it; do it in Play Console or from the new pipeline.

## An over-the-air update

1. The change merges on `main`, and goes on a `hotfix/<build>-ota-<n>` branch cut
   from that store build's own commit.
2. A maintainer approves the publish. It can go to the maintainers' own phones
   first, then to everyone.
3. After it ships, the post-release workflow smoke-tests it on both platforms.
   A red smoke withdraws the update automatically.
4. Any update can be withdrawn by hand.

The update server is described in
[`deploy/keyring-ota/README.md`](deploy/keyring-ota/README.md).

## Rules

- Every store build, every OTA publish, and every promotion needs a maintainer's
  approval in GitHub.
- The version stays plain `MAJOR.MINOR.PATCH`. The stores reject a pre-release
  suffix.
- Build numbers only go up.
