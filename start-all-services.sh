#!/usr/bin/env bash
set -Eeuo pipefail

ROOT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$ROOT_DIR/procure-x-backend"
SERVICE_DIRS=(
	"$ROOT_DIR/auth-service"
	"$ROOT_DIR/billing-service"
	"$ROOT_DIR/notification-service"
	"$ROOT_DIR/tenders-service"
	"$ROOT_DIR/gateway-service"
)
SERVICE_PIDS=()
START_INFRA=true

usage() {
	echo "Usage: $0 [--skip-infra]"
}

if (($# == 1)) && [[ "$1" == "--help" || "$1" == "-h" ]]; then
	usage
	exit 0
fi

if (($# > 1)); then
	usage >&2
	exit 2
fi

if (($# == 1)); then
	if [[ "$1" == "--skip-infra" ]]; then
		START_INFRA=false
	else
		usage >&2
		exit 2
	fi
fi

for command_name in pnpm setsid; do
	if ! command -v "$command_name" >/dev/null 2>&1; then
		echo "Required command not found: $command_name" >&2
		exit 1
	fi
done

if [[ "$START_INFRA" == true ]]; then
	if ! docker compose version >/dev/null 2>&1; then
		echo "Docker Compose is required; use --skip-infra if infrastructure is already running." >&2
		exit 1
	fi

	for example in "$BACKEND_DIR"/compose-env/*.env.example; do
		[[ -f "$example" ]] || continue
		target="${example%.example}"
		if [[ ! -f "$target" ]]; then
			cp "$example" "$target"
			echo "Created local config $target from its example."
		fi
	done

	docker compose --project-directory "$BACKEND_DIR" \
		-f "$BACKEND_DIR/compose.yaml" up -d
fi

for service_dir in "${SERVICE_DIRS[@]}"; do
	if [[ ! -f "$service_dir/package.json" || ! -f "$service_dir/pnpm-lock.yaml" ]]; then
		echo "Service package or lockfile is missing: $service_dir" >&2
		exit 1
	fi
	if [[ ! -f "$service_dir/.env" && -f "$service_dir/.env.example" ]]; then
		cp "$service_dir/.env.example" "$service_dir/.env"
		echo "Created local config $service_dir/.env from its example."
	fi
	if [[ ! -x "$service_dir/node_modules/.bin/nest" ]]; then
		echo "Installing dependencies for $(basename "$service_dir")..."
		(cd "$service_dir" && pnpm install --frozen-lockfile --ignore-scripts)
	fi
done

cleanup() {
	local pid
	trap - EXIT INT TERM
	for pid in "${SERVICE_PIDS[@]}"; do
		kill -TERM -- "-$pid" 2>/dev/null || true
	done
	for pid in "${SERVICE_PIDS[@]}"; do
		wait "$pid" 2>/dev/null || true
	done
}

trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

for service_dir in "${SERVICE_DIRS[@]}"; do
	service_name="$(basename "$service_dir")"
	(
		cd "$service_dir"
		exec setsid pnpm run start:dev
	) &
	pid=$!
	SERVICE_PIDS+=("$pid")
	echo "Started $service_name (PID $pid)."
done

if wait -n "${SERVICE_PIDS[@]}"; then
	echo "A service exited unexpectedly; stopping the remaining services." >&2
	exit 1
else
	status=$?
	echo "A service exited with status $status; stopping the remaining services." >&2
	exit "$status"
fi
