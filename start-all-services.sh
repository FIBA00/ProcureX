#!/usr/bin/env bash
set -Eeuo pipefail

ROOT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
INFRA_DIR="$ROOT_DIR/infra"
SERVICE_DIRS=(
	"$ROOT_DIR/auth-service"
	"$ROOT_DIR/billing-service"
	"$ROOT_DIR/notification-service"
	"$ROOT_DIR/tenders-service"
)

if (($# == 1)) && [[ "$1" == "--help" || "$1" == "-h" ]]; then
	echo "Usage: $0"
	exit 0
fi

if (($# > 0)); then
	echo "Usage: $0" >&2
	exit 2
fi

if ! docker compose version >/dev/null 2>&1; then
	echo "Docker Compose is required." >&2
	exit 1
fi

for service_dir in "${SERVICE_DIRS[@]}"; do
	if [[ ! -f "$service_dir/.env" && -f "$service_dir/.env.example" ]]; then
		cp "$service_dir/.env.example" "$service_dir/.env"
		echo "Created local config $service_dir/.env from its example."
	fi
done

for example in "$INFRA_DIR"/compose-env/*.env.example; do
	[[ -f "$example" ]] || continue
	target="${example%.example}"
	if [[ ! -f "$target" ]]; then
		cp "$example" "$target"
		echo "Created local config $target from its example."
	fi
done

exec docker compose \
	--env-file "$INFRA_DIR/compose-env/seaweedfs.env" \
	--project-directory "$INFRA_DIR" \
	-f "$INFRA_DIR/compose.yaml" \
	up --build --remove-orphans
