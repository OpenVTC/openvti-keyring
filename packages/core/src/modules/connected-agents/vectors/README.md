# Agent connect vectors

Shared by Keyring and the agent-connect plugin, so the sender and the reader cannot drift. Most are written here (by
`scripts/agent-connect/*.py`); of the four below, three are the plugin's and `hcp-fetch.json` is VTI's, all copied byte for
byte.

## `hcp-binding.json`

The agent's `keyring/agent/hcp-binding/1.0` message: its chat identity and its HCP identity named as one agent, the
valid message, fourteen refusals of the payload with their rules and order, and two of the envelope (`refuseEnvelope`:
the agent's signature damaged, and a payload member changed after it signed). Keyring reads it in
`../chat/__tests__/hcpBinding.test.ts`.

|            |                                                             |
| ---------- | ----------------------------------------------------------- |
| **Source** | https://github.com/albertoleon7794/vta-agent-memory, PR #98 |
| **Path**   | `tests/fixtures/agent-connect/hcp-binding.json`             |
| **Commit** | `f00e427048dcc05d37db74aadb044e25876b0d1e` (the pin, #1657) |
| **Copied** | 2026-12-05                                                  |

## `settings-memories.json`

The `memories` and `defaultMemory` members of the owner's `keyring/agent/settings` payload (settings 1.x), and what the
plugin keeps of each: present, absent, blank, not a string, not a list, not bound, and beside unknown keys, with the slot
a save goes to. Keyring reads it in `../chat/__tests__/control.test.ts`: the plugin's reading, written out from the
vector, must give each case, and each payload Keyring's settings sender writes is read that way.

|            |                                                                                |
| ---------- | ------------------------------------------------------------------------------ |
| **Source** | https://github.com/albertoleon7794/vta-agent-memory, PR #117                   |
| **Path**   | `tests/fixtures/agent-connect/settings-memories.json`                          |
| **Commit** | `7638002cb3b84fc3d1835e2b34e00548c9274333` (the integration tip, #117's merge) |
| **Copied** | 2026-12-05                                                                     |

## `room-offer-1.2.json`

The listing the plugin keeps of a room offer's `recordMembers` (room offer 1.2): none, valid, empty, unsorted and
padded, not a list, an entry that is not a string, empty, blank or over 64 bytes, 64 and 65 entries, and an offer from a
sender that is not the paired Keyring chat. Keyring reads it in `../chat/__tests__/control.test.ts`: the plugin's
reading, written out from the vector, must give each case, and each offer `buildRoomOffer` builds and sends is read that
way.

|            |                                                                              |
| ---------- | ---------------------------------------------------------------------------- |
| **Source** | https://github.com/albertoleon7794/vta-agent-memory, PR #122                 |
| **Path**   | `tests/fixtures/agent-connect/room-offer-1.2.json`                           |
| **Commit** | `57438f74e006015437b2a1bbf0396e5f1b93002c` (the integration tip, after #124) |
| **Copied** | 2026-12-05                                                                   |

## `hcp-fetch.json`

The one-scan fetch (`hcp/grants/fetch-request` 0.1 and `hcp/grants/issued` 0.1): the code a site shows (type
`/vti/flow/hcp-fetch/0.1`), the fetch request Keyring would send its VTA as the Management Client (`legA`), and the legs
the VTA and the site exchange (`legB` to `ack`). Keyring does not send the fetch request yet; it reads the vector in
`../__tests__/hcpFetchVector.test.ts` for what it does with such a code today (never read as an HCP connect code, refused
by the link reader), with the sender's cases marked pending.

|            |                                                                      |
| ---------- | -------------------------------------------------------------------- |
| **Source** | https://github.com/OpenVTC/verifiable-trust-infrastructure, PR #3418 |
| **Path**   | `vta-hcp-client/tests/fixtures/hcp-fetch.json`                       |
| **Commit** | `91df2ba0c6476b9e9eb0658ff6790afd16444cc1` (PR #3418's merge)        |
| **Copied** | 2026-12-19                                                           |

Copied from VTI rather than the plugin since 2026-12-19: the plugin's file had a request id that was not canonical
base64url (`…cD3e`, 42 characters with an unused bit set), which VTI-LNK-033 refuses. VTI's copy was written again with
the 43-character id `u3Zq7Xb1Kc9VmT2pNw4Lr8Hs6Ye0Ja5FdQ1aB2cD3cE`, so every DID, message id and proof in it changed.
The same link is the `hcp-fetch` example in the VTI specification (dtgwg-vti-spec #193).

## `pairing-2.json`

Pairing 2.0's code, commitment, number and six signed messages, with what is refused and why, what may come of a
request (`outcomes`) and what one code takes (`attempts`). The formats are in
`docs/plans/agent-connect-plan/2026-12-29-bam-2.md`. Written by `scripts/agent-connect/pairing2_vectors.py`; every
implementation copies it unchanged. `../__tests__/pairing2Vectors.test.ts` checks it. `pairing.json` (1.0) is unchanged.
