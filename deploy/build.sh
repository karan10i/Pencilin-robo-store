#!/usr/bin/env bash
# Makes pikauvent-app.sh: the installer with the whole app inside. Usage: deploy/build.sh [folder]
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p "${1:-.}"
out=${1:-.}/pikauvent-app.sh
work=$(mktemp -d); trap 'rm -rf "$work"' EXIT

(cd frontend && npx tsc --noEmit && npx vite build --outDir "$work/app/pages" --emptyOutDir --logLevel warn)
mkdir -p "$work/app/backend"
tar -c --exclude=__pycache__ -C backend app samples requirements.txt | tar -x -C "$work/app/backend"

{ cat deploy/install.sh; echo "__APP__"; tar -cJ --owner=0 --group=0 -C "$work/app" . | base64; } > "$out"
chmod +x "$out"
bash -n deploy/install.sh
ls -l "$out"
