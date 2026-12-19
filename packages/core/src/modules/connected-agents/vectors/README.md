# Agent connect vectors

Shared by OpenVTI Keyring and the agent-connect plugin, so the sender and the reader cannot drift. Most are written here (by
`scripts/agent-connect/*.py`); the four below are the plugin's, copied byte for byte.

## `hcp-binding.json`

The agent's `keyring/agent/hcp-binding/1.0` message: its chat identity and its HCP identity named as one agent, the
valid message, fourteen refusals of the payload with their rules and order, and two of the envelope (`refuseEnvelope`:
the agent's signature damaged, and a payload member changed after it signed). OpenVTI Keyring reads it in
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
a save goes to. OpenVTI Keyring reads it in `../chat/__tests__/control.test.ts`: the plugin's reading, written out from the
vector, must give each case, and each payload OpenVTI Keyring's settings sender writes is read that way.

|            |                                                                                |
| ---------- | ------------------------------------------------------------------------------ |
| **Source** | https://github.com/albertoleon7794/vta-agent-memory, PR #117                   |
| **Path**   | `tests/fixtures/agent-connect/settings-memories.json`                          |
| **Commit** | `7638002cb3b84fc3d1835e2b34e00548c9274333` (the integration tip, #117's merge) |
| **Copied** | 2026-12-05                                                                     |

## `room-offer-1.2.json`

The listing the plugin keeps of a room offer's `recordMembers` (room offer 1.2): none, valid, empty, unsorted and
padded, not a list, an entry that is not a string, empty, blank or over 64 bytes, 64 and 65 entries, and an offer from a
sender that is not the paired OpenVTI Keyring chat. OpenVTI Keyring reads it in `../chat/__tests__/control.test.ts`: the plugin's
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
`/vti/flow/hcp-fetch/0.1`), the fetch request OpenVTI Keyring would send its VTA as the Management Client (`legA`), and the legs
the VTA and the site exchange (`legB` to `ack`). OpenVTI Keyring does not send the fetch request yet; it reads the vector in
`../__tests__/hcpFetchVector.test.ts` for what it does with such a code today (never read as an HCP connect code, refused
by the link reader), with the sender's cases marked pending.

|            |                                                                              |
| ---------- | ---------------------------------------------------------------------------- |
| **Source** | https://github.com/albertoleon7794/vta-agent-memory, PR #124                 |
| **Path**   | `tests/fixtures/agent-connect/hcp-fetch.json`                                |
| **Commit** | `57438f74e006015437b2a1bbf0396e5f1b93002c` (the integration tip, after #124) |
| **Copied** | 2026-12-19                                                                   |

This copy was written by the generator at that commit (`tests/hcp_await_fetch.rs`) with one change: the request id,
which is also the code's `_id`, is now `u3Zq7Xb1Kc9VmT2pNw4Lr8Hs6Ye0Ja5FdQ1aB2cD3cE` (43 characters, 32 bytes). Its
earlier value, `...cD3e`, was 42 characters, which leaves 4 unused bits in the last character and `e` sets one; VTI-LNK-033
requires them to be zero. The keys are made on each run, so every DID, message id and proof differs from the file at that
commit. `vta-hcp-client` in OpenVTC/verifiable-trust-infrastructure holds the same file.
