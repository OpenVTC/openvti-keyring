#!/bin/sh
# One VTA of the cloud stack (compose.yml): first boot renders a non-interactive setup file and runs `vta setup
# --from`, later boots serve. Its DID is a did:webvh at https://$PUBLIC_HOST (the stack's TLS proxy), or at VTA_DID_URL
# when that is set (a path on the DID host, as the Farm serves its VTAs' DIDs), and its messaging
# goes through the mediator MEDIATOR_DID names. THROWAWAY: the seed is a plaintext file in the container's volume, and
# the volume goes with the job.
set -eu
: "${ADMIN_DID:?}" "${PUBLIC_HOST:?}" "${MEDIATOR_DID:?}" "${VTA_NAME:?}"
PORT="${VTA_PORT:-8100}"
CONFIG=/var/lib/vta/config.toml
PUBLIC_URL="https://$PUBLIC_HOST"
if [ ! -f "$CONFIG" ]; then
  cat > /tmp/setup.toml <<TOML
config_path = "$CONFIG"
data_dir    = "/var/lib/vta/data"
vta_name    = "$VTA_NAME"
public_url  = "$PUBLIC_URL"
admin_did   = "$ADMIN_DID"
admin_label = "ci-admin"

[server]
host = "0.0.0.0"
port = $PORT
cors_origins = ["$PUBLIC_URL"]
rate_limit_interval_secs = 1
rate_limit_burst = 120

[log]
level  = "info"
format = "text"

[secrets]
backend = "plaintext"

[messaging]
kind = "existing"
did  = "$MEDIATOR_DID"

[services]
didcomm = true
tsp     = true

[vta_did]
kind = "create_webvh"
url  = "${VTA_DID_URL:-$PUBLIC_URL}"
TOML
  vta setup --from /tmp/setup.toml
fi
exec vta --config "$CONFIG"
