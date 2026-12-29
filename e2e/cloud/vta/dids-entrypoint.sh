#!/bin/sh
# The stack's DID host (compose.yml): affinidi-webvh-service's did-hosting-daemon, self-managed. A VTA mints a
# persona's did:webvh on a registered host, so without one no phone can join a community. First boot: `setup --from`
# a recipe (its own did:webvh at https://$PUBLIC_HOST, reachable over DIDComm through the stack's mediator), then each
# DID in OWNER_DIDS (the stack's VTAs) is made an owner, offline. THROWAWAY: plaintext secrets in the container.
set -eu
: "${PUBLIC_HOST:?}" "${MEDIATOR_DID:?}" "${OWNER_DIDS:?}"
DIR=/var/lib/dids
CONFIG=$DIR/config.toml
cd "$DIR"
if [ ! -f "$CONFIG" ]; then
  cat > /tmp/recipe.toml <<TOML
[deployment]
service = "daemon"
vta_mode = "self-managed"

[output]
config_path = "$CONFIG"

[server]
host = "0.0.0.0"
port = 8534
log_level = "info"
log_format = "text"
data_dir = "$DIR/data"

[identity]
public_url = "https://$PUBLIC_HOST"
mediator_did = "$MEDIATOR_DID"
transport = "didcomm"

[daemon]
enable_control = true
enable_server  = true
enable_witness = true
enable_watcher = false

[secrets]
backend = "plaintext"
confirm_plaintext = true

[admin]
mode = "skip"
TOML
  # setup prints generated secrets: keep its output out of the container log.
  if ! did-hosting-daemon setup --from /tmp/recipe.toml > "$DIR/setup.out" 2>&1; then
    echo "did-hosting-daemon setup failed:" >&2; grep -viE 'private|secret' "$DIR/setup.out" | tail -30 >&2; exit 1
  fi
  for did in $OWNER_DIDS; do did-hosting-daemon add-acl --config "$CONFIG" --did "$did" --role owner --label vta; done
fi
exec did-hosting-daemon --config "$CONFIG"
