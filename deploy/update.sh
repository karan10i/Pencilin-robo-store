#!/usr/bin/env bash
# Puts a new version of the app on the server, and brings the old one back if the new one doesn't start.
# GitHub sends the package (made by pack.sh) through SSH after every merge into main.
#
# auto-deploy.sh installs this file as /usr/local/sbin/pikauvent-app-update. Run auto-deploy.sh again after changing it.
# It changes the program only: not the settings, the keys, nginx or the customers' files.
# What it prints can be read by everyone on GitHub, so it never shows the app's log.
set -euo pipefail
umask 022
export PATH=/usr/sbin:/usr/bin:/sbin:/bin
cd /
trap '' HUP PIPE      # finish, even if the connection to GitHub breaks

PROGRAM=/opt/pikauvent-app
DATA=/var/lib/pikauvent-app
SERVICE=pikauvent-app
HELPER=pikauvent-deploy      # downloads packages, so that this doesn't happen as root
NEW=$PROGRAM/new
OLD=$PROGRAM/old
MAX_BYTES=100000000

say() { printf '%s\n' "$*" 2>/dev/null || true; }
die() { say "Stopped: $*"; exit 1; }

receive() {
  rm -rf "$NEW"
  mkdir "$NEW"
  timeout 300 head -c "$MAX_BYTES" > "$NEW/app.tar.xz" || die "the package took too long to arrive. Nothing was changed."
  [[ -s $NEW/app.tar.xz ]] || die "no package arrived. Nothing was changed."
  tar -tvJf "$NEW/app.tar.xz" > "$NEW/list" 2>/dev/null || die "the package is damaged. Nothing was changed."
  if grep -qv '^[-d]' "$NEW/list"; then die "the package holds something else than files and folders. Nothing was changed."; fi
  tar -xJf "$NEW/app.tar.xz" -C "$NEW" --no-same-owner --no-same-permissions backend pages 2>/dev/null ||
    die "the package is not complete. Nothing was changed."
  chmod -R u=rwX,go=rX "$NEW/backend" "$NEW/pages"
  [[ -f $NEW/backend/app/main.py && -f $NEW/backend/requirements.txt && -f $NEW/pages/index.html ]] ||
    die "the package is not complete. Nothing was changed."
  # Anything else could be an address or a folder, and pip would run code from there.
  if grep -qvE '^[A-Za-z0-9._-]+(\[[A-Za-z0-9,_-]+\])?==[A-Za-z0-9.]+$' "$NEW/backend/requirements.txt"; then
    die "requirements.txt may only hold lines like name==1.2.3. Nothing was changed."
  fi
}

same_packages() { [[ -x $PROGRAM/venv/bin/python ]] && cmp -s "$NEW/backend/requirements.txt" "$PROGRAM/backend/requirements.txt"; }

# Only ready-made packages (wheels), so nothing from the internet runs as root.
download_packages() {
  say "Downloading the Python packages..."
  install -d -o "$HELPER" "$NEW/download"
  runuser -u "$HELPER" -- python3 -m venv "$NEW/download/venv"
  runuser -u "$HELPER" -- "$NEW/download/venv/bin/python" -m pip download -q --disable-pip-version-check --no-cache-dir \
    --only-binary :all: -d "$NEW/download/wheels" -r "$NEW/backend/requirements.txt" >/dev/null ||
    die "the Python packages can't be downloaded. Nothing was changed."
}

# The accounts are copied as the app's own user, while the app is stopped.
copy_accounts() { runuser -u "$SERVICE" -- sh -c "cd $DATA && find . -maxdepth 1 -name 'app.db*' -print0 | tar -c --null -T -" > "$OLD/accounts.tar"; }
bring_back_accounts() { runuser -u "$SERVICE" -- sh -c "cd $DATA && rm -rf back && mkdir back && tar -x -C back &&
  rm -f app.db app.db-* && mv back/* . && rmdir back" < "$OLD/accounts.tar"; }

# The backend comes last: same_packages() trusts its list of packages.
swap() {
  mkdir -m 700 "$OLD"
  trap put_back EXIT
  systemctl stop "$SERVICE"
  copy_accounts
  if [[ -d $NEW/download ]]; then
    mv "$PROGRAM/venv" "$OLD/"
    python3 -m venv "$PROGRAM/venv"
    "$PROGRAM/venv/bin/pip" install -q --disable-pip-version-check --no-index --no-deps "$NEW"/download/wheels/*.whl
  fi
  mv "$PROGRAM/pages" "$OLD/"
  mv "$NEW/pages" "$PROGRAM/"
  mv "$PROGRAM/backend" "$OLD/"
  mv "$NEW/backend" "$PROGRAM/"
}

# Runs when the script ends before the new version works.
put_back() {
  trap - EXIT
  set +e
  local part
  say "The new version doesn't work. Bringing the old one back..."
  systemctl stop "$SERVICE"
  for part in venv pages backend; do
    if [[ -e $OLD/$part ]]; then rm -rf "${PROGRAM:?}/$part"; mv "$OLD/$part" "$PROGRAM/"; fi
  done
  if tar -tf "$OLD/accounts.tar" >/dev/null 2>&1 && ! bring_back_accounts; then
    say "THE APP IS DOWN: the accounts can't be put back. The copy is in $OLD/accounts.tar on the server."
    exit 1
  fi
  if start; then say "The old version is running again."; else say "THE APP IS DOWN: the old version doesn't start either."; fi
  rm -rf "$NEW" "$OLD"
  say "The reason is in the log on the server: sudo journalctl -u $SERVICE -n 80 --no-pager"
  exit 1
}

start() {
  systemctl reset-failed "$SERVICE" 2>/dev/null || true
  systemctl start "$SERVICE" || return 1
  for _ in $(seq 30); do
    if curl -fsS --max-time 2 -o /dev/null http://127.0.0.1:8000/healthz 2>/dev/null; then return 0; fi
    systemctl is-active -q "$SERVICE" || return 1      # it crashed: no use waiting
    sleep 1
  done
  return 1
}

[[ $EUID == 0 ]] || die "this needs root."
[[ -f $PROGRAM/.made-by-pikauvent-app ]] || die "the app isn't installed. Run pikauvent-app.sh first."
exec 9> /run/pikauvent-app-update.lock
flock -w 300 9 || die "another update is still running."

[[ ! -e $OLD ]] || die "the last update was cut off. See 'An update was cut off' in docs/auto-deploy.md. Nothing was changed."

trap 'rm -rf "$NEW"' EXIT
receive
same_packages || download_packages
say "Starting the new version..."
swap
start || exit 1      # put_back does the rest
trap - EXIT
mv "$OLD" "$NEW/old"      # in one step, so a half-deleted copy is never taken for a cut-off update
rm -rf "$NEW"
say "Done. The new version is running."
