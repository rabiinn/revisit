#!/usr/bin/env bash
# Deploys one image tag of Revisit on the server.
# Run as root by the revisit-deploy SSM document: revisit-deploy <7-char-git-sha>
set -euo pipefail

readonly APP_DIR=/home/ubuntu/revisit
readonly ENV_FILE="$APP_DIR/.env.production"
readonly HEALTH_URL=https://revisitapp.live/api/health

tag="${1:-}"
if [[ ! "$tag" =~ ^[0-9a-f]{7}$ ]]; then
  echo "Invalid image tag: '$tag' (expected 7 lowercase hex characters)" >&2
  exit 2
fi

# Only one deploy at a time
exec 9>/run/lock/revisit-deploy.lock
flock --nonblock 9 || { echo "Another deploy is already running" >&2; exit 1; }

cd "$APP_DIR"

compose() {
  docker compose -f compose.prod.yaml --env-file "$ENV_FILE" "$@"
}

current_tag() {
  sed -n 's|^BACKEND_IMAGE=.*:||p' "$ENV_FILE"
}

set_tag() {
  sed -i -E "s|^((BACKEND\|WEB)_IMAGE=.*):.*$|\1:$1|" "$ENV_FILE"
}

wait_until_healthy() {
  for _ in {1..30}; do
    curl --fail --silent --max-time 5 "$HEALTH_URL" > /dev/null && return 0
    sleep 2
  done
  return 1
}

start() {
  compose pull --quiet && compose up -d --remove-orphans && wait_until_healthy
}

previous_tag="$(current_tag)"
echo "Deploying $tag (currently running $previous_tag)"
cp -p "$ENV_FILE" "$ENV_FILE.previous"
set_tag "$tag"

if ! start; then
  echo "Deploy of $tag failed, rolling back to $previous_tag" >&2
  set_tag "$previous_tag"
  start || echo "Rollback failed too, check the server by hand" >&2
  exit 1
fi

compose exec -T backend node dist/demo/reset.js \
  || echo "Warning: demo reset failed, the app itself is deployed" >&2
docker image prune --all --force > /dev/null

echo "Deployed $tag"