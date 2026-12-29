#!/bin/bash
# The cloud VTA stack, up (sourced by e2e/cloud/vta-android.sh; usable alone from the repository root):
#   STACK_STATE=<dir> bash e2e/cloud/vta/stack-up.sh
# A throwaway CA and the one leaf certificate for every *.ci.keyring.test name; the images (the DID host built here);
# the administrator's seed; proxy, redis and mediator; the three VTAs; then stack.mjs up (the DID host, the VTC and the
# rest). Writes $STACK_STATE/stack.env and leaves the stack running under compose project $COMPOSE_PROJECT_NAME.
# The CA's key stays in $STACK_STATE and is never printed; it dies with the job.
set -uo pipefail
: "${STACK_STATE:?}"
VTA_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
export COMPOSE_PROJECT_NAME=${COMPOSE_PROJECT_NAME:-civta}
# The pins: VTA vta-service 0.100.0 and VTC 0.47.0 (VTI 0faeda7d), the images e2e/lab-agent-connect/lab.config.json
# pins under `hcp`; the mediator is openvti-starter's published 0.57.0 (f00e34d5), whose did:webvh resolver is
# didwebvh-rs 0.8.3; the DID host is affinidi-webvh-service v0.12.0.
export VTA_IMAGE=${VTA_IMAGE:-ghcr.io/bmiller59/vta@sha256:516776c92e3937881d4c338ab295b0da051e2fe2812870159908686b87f0cdd9}
export VTC_IMAGE=${VTC_IMAGE:-ghcr.io/bmiller59/vtc@sha256:ce67384a0e1b8cd8e544c6d162743a40d04e35b636efdc4d7d664ae03b6e783c}
export MEDIATOR_IMAGE=${MEDIATOR_IMAGE:-ghcr.io/bmiller59/mediator@sha256:e5cda0400eed461cc91fa487aed609b10abc28575974e764bc094766a0c22e14}
export PROXY_IMAGE=${PROXY_IMAGE:-caddy:2.8.4}
export REDIS_IMAGE=${REDIS_IMAGE:-redis:7.4.6-alpine}
DIDS_REF=${DIDS_REF:-57167b670ae7fdd0d7030f2502b80ff82a537080}
export DIDS_IMAGE=did-hosting-daemon:${DIDS_REF:0:8}
# A copy of the job started again mid-run finds the first copy's containers and volumes, set up for another
# administrator and CA: they go first.
old=$(docker ps -aq --filter label=com.docker.compose.project=$COMPOSE_PROJECT_NAME 2>/dev/null)
[ -z "$old" ] || { echo "removing $(echo $old | wc -w) container(s) left by an earlier start"; docker rm -f -v $old > /dev/null 2>&1; }
docker network rm "${COMPOSE_PROJECT_NAME}_lab" > /dev/null 2>&1
rm -rf "$STACK_STATE"
mkdir -p "$STACK_STATE" && chmod 700 "$STACK_STATE"
export CERTS=$STACK_STATE/certs CA_BUNDLE=$STACK_STATE/certs/bundle.pem
mkdir -p "$CERTS"
sfail() { echo "STACK-BROKEN: $*"; return 1; }

# The CA: two days, made here. The leaf names every service.
NAMES="mediator vta vta-a vta-b vtc dids"
openssl req -x509 -newkey rsa:2048 -nodes -keyout "$CERTS/ca.key" -out "$CERTS/ca.crt" -days 2 \
  -subj "/CN=Keyring CI throwaway CA $(date -u +%Y%m%d%H%M%S)" \
  -addext "basicConstraints=critical,CA:TRUE" -addext "keyUsage=critical,keyCertSign,cRLSign" 2>/dev/null || { sfail "CA"; return 1 2>/dev/null || exit 1; }
openssl req -newkey rsa:2048 -nodes -keyout "$CERTS/leaf.key" -out "$CERTS/leaf.csr" -subj "/CN=ci.keyring.test" 2>/dev/null
{ printf 'subjectAltName='; for n in $NAMES; do printf 'DNS:%s.ci.keyring.test,' "$n"; done | sed 's/,$//'; printf '\nbasicConstraints=CA:FALSE\nkeyUsage=critical,digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\n'; } > "$CERTS/leaf.ext"
openssl x509 -req -in "$CERTS/leaf.csr" -CA "$CERTS/ca.crt" -CAkey "$CERTS/ca.key" -CAcreateserial -out "$CERTS/leaf.crt" -days 2 -extfile "$CERTS/leaf.ext" 2>/dev/null || { sfail "leaf certificate"; return 1 2>/dev/null || exit 1; }
chmod 644 "$CERTS/leaf.key"   # the proxy reads it as its own user; the key is the job's and dies with it
cat /etc/ssl/certs/ca-certificates.crt "$CERTS/ca.crt" > "$CA_BUNDLE"
echo "CA: $(openssl x509 -noout -subject -fingerprint -sha256 -in "$CERTS/ca.crt" | tr '\n' ' ')"

# Images: the pinned ones pulled, the DID host built.
for img in "$VTA_IMAGE" "$VTC_IMAGE" "$MEDIATOR_IMAGE" "$PROXY_IMAGE" "$REDIS_IMAGE"; do docker pull -q "$img" >/dev/null || { sfail "pull $img"; return 1 2>/dev/null || exit 1; }; done
s=$SECONDS
docker build -q -t "$DIDS_IMAGE" --build-arg DIDS_REF="$DIDS_REF" -f "$VTA_DIR/dids.Dockerfile" "$VTA_DIR" > "$STACK_STATE/dids-build.txt" 2>&1 \
  || { tail -30 "$STACK_STATE/dids-build.txt"; sfail "the DID host image"; return 1 2>/dev/null || exit 1; }
echo "DID host image built in $((SECONDS - s)) s"

# The administrator, then the stack.
(cd "$(dirname "$VTA_DIR")/../../tsp-reference/ref-25-agent-pairing" && npm ci --no-audit --no-fund > "$STACK_STATE/ref25-npm.txt" 2>&1) || { tail -20 "$STACK_STATE/ref25-npm.txt"; sfail "ref-25 npm ci"; return 1 2>/dev/null || exit 1; }
ADMIN_DID=$(node "$VTA_DIR/stack.mjs" seed) || { sfail "admin seed"; return 1 2>/dev/null || exit 1; }
export ADMIN_DID MEDIATOR_DID=- OWNER_DIDS=
# HCP_ON_A=1 (hcp-android.sh): phone A's VTA starts with an [hcp] section, its Management Client this administrator
# until `stack.mjs hcp-manage a` names the phone.
export HCP_A_MANAGEMENT_CLIENT=
[ "${HCP_ON_A:-}" = 1 ] && HCP_A_MANAGEMENT_CLIENT=$ADMIN_DID
DC="docker compose -f $VTA_DIR/compose.yml"
$DC up -d --wait --wait-timeout 180 proxy redis mediator > "$STACK_STATE/up-1.txt" 2>&1 || { tail -20 "$STACK_STATE/up-1.txt"; sfail "proxy/mediator up"; return 1 2>/dev/null || exit 1; }
for i in $(seq 60); do curl -sf --cacert "$CERTS/ca.crt" --resolve mediator.ci.keyring.test:8443:127.0.0.1 https://mediator.ci.keyring.test:8443/.well-known/did.jsonl -o /dev/null && break; sleep 3; done
MEDIATOR_DID=$($DC exec -T mediator cat /conf/mediator.toml | sed -nE 's/^\s*mediator_did\s*=\s*"(did:\/\/)?(did:[^"]*)".*/\2/p' | head -1)
[ -n "$MEDIATOR_DID" ] || { sfail "no mediator DID"; return 1 2>/dev/null || exit 1; }
export MEDIATOR_DID; echo "mediator: $MEDIATOR_DID"
$DC up -d --wait --wait-timeout 240 vta vta-a vta-b > "$STACK_STATE/up-2.txt" 2>&1 || { tail -20 "$STACK_STATE/up-2.txt"; $DC logs --no-color --tail 40 vta; sfail "VTAs up"; return 1 2>/dev/null || exit 1; }
node "$VTA_DIR/stack.mjs" up > "$STACK_STATE/stack-up.txt" 2> "$STACK_STATE/stack-up.err" || { tail -40 "$STACK_STATE/stack-up.err"; sfail "stack.mjs up"; return 1 2>/dev/null || exit 1; }
cat "$STACK_STATE/stack-up.err"
cat "$STACK_STATE/stack.env"
