#!/usr/bin/env bash
# Makes pikauvent-app.sh: the installer with the whole app inside. Usage: deploy/build.sh [folder]
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p "${1:-.}"
out=${1:-.}/pikauvent-app.sh
work=$(mktemp -d); trap 'rm -rf "$work"' EXIT

deploy/pack.sh "$work/app.tar.xz"
{ cat deploy/install.sh; echo "__APP__"; base64 "$work/app.tar.xz"; } > "$out"
chmod +x "$out"
bash -n deploy/install.sh
ls -l "$out"
