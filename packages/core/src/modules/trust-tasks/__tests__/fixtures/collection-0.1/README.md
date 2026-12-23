# vta/collection/{claim,release}/0.1 bundles

Byte-for-byte copies of the bundles the VTA validates these tasks against, from
the verifiable-trust-infrastructure repository at commit 9ad891f89
(vta-service 0.110.0):

- `vti-specs-vta/trust-tasks/vta/collection/claim/0.1.bundle.json`
- `vti-specs-vta/trust-tasks/vta/collection/release/0.1.bundle.json`

`vtaClientCollectionClaims.test.ts` holds what `VtaClient` sends to their
`schema` and what it reads to their `responseSchema` and `errorCodes`. Replace
them only with a newer upstream copy, never by hand.
