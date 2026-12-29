# The stack's DID host: affinidi-webvh-service's did-hosting-daemon at the commit DIDS_REF names, debug, without the
# management UI. Built in the job (no published image).
FROM rust:1.95-slim-bookworm AS builder
RUN apt-get update && apt-get install -y --no-install-recommends build-essential pkg-config libdbus-1-dev libssl-dev git ca-certificates \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /src
ARG DIDS_REPO=https://github.com/affinidi/affinidi-webvh-service.git
ARG DIDS_REF
RUN test -n "${DIDS_REF}" && git init -q . && git remote add origin "${DIDS_REPO}" \
    && git fetch -q --depth 1 origin "${DIDS_REF}" && git checkout -q FETCH_HEAD && test "$(git rev-parse HEAD)" = "${DIDS_REF}"
RUN cargo build --locked -p did-hosting-daemon --no-default-features --features keyring,store-fjall,did-methods \
    && cp target/debug/did-hosting-daemon /did-hosting-daemon

FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl libdbus-1-3 && rm -rf /var/lib/apt/lists/*
COPY --from=builder /did-hosting-daemon /usr/local/bin/did-hosting-daemon
RUN mkdir -p /var/lib/dids
