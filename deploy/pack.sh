#!/usr/bin/env bash
# Builds the pages and packs them with the backend. Usage: deploy/pack.sh app.tar.xz
# build.sh puts this package into the installer, GitHub sends it to the server (deploy/update.sh).
set -euo pipefail
out=$(realpath -m "${1:?Usage: deploy/pack.sh app.tar.xz}")
cd "$(dirname "$0")/.."
work=$(mktemp -d); trap 'rm -rf "$work"' EXIT

(cd frontend && npx tsc --noEmit && npx vite build --outDir "$work/pages" --emptyOutDir --logLevel warn)
mkdir "$work/backend"
tar -c --exclude=__pycache__ -C backend app samples requirements.txt | tar -x -C "$work/backend"
tar -cJf "$out" --owner=0 --group=0 -C "$work" backend pages
