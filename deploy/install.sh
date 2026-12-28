#!/usr/bin/env bash
# Installs the Pikauvent web app beside the storage that pikauvent.sh has set up.
#
#   sudo bash pikauvent-app.sh            install, or update and change the settings
#   sudo bash pikauvent-app.sh remove     stop it and remove the program. Accounts and files stay.
#
# It changes nothing of nginx or of other sites. The app only listens inside this server, on 127.0.0.1:8000.
set -euo pipefail
umask 022

PROGRAM=/opt/pikauvent-app
DATA=/var/lib/pikauvent-app
KEY_FILE=/etc/pikauvent/key.env          # made by pikauvent.sh. Only read here.
SETTINGS=/etc/pikauvent/app.env
SERVICE=pikauvent-app
UNIT=/etc/systemd/system/$SERVICE.service
STORAGE=http://127.0.0.1:8080
APP=http://127.0.0.1:8000

say() { printf '\n%s\n' "$*"; }
die() { printf '\nStopped: %s\n' "$*" >&2; exit 1; }

# --- questions ----------------------------------------------------------------------------

saved() { [[ -f $SETTINGS ]] && sed -n "s/^$1='\(.*\)'$/\1/p" "$SETTINGS" || true; }

# ask NAME "Question" "default"      the answer goes into the variable NAME
ask() {
  local answer
  read -rp "$2${3:+ [$3]}: " answer || die "no answer."
  answer=${answer:-$3}
  [[ $answer != *"'"* ]] || die "an answer can't contain the character '."
  printf -v "$1" '%s' "$answer"
}

# ask_secret NAME "Question" "old value"      nothing shows while typing. Enter keeps an old value.
ask_secret() {
  local answer
  read -rsp "$2${3:+ [Enter keeps the old one]}: " answer || die "no answer."
  echo
  answer=${answer:-$3}
  [[ $answer != *"'"* ]] || die "a password can't contain the character '."
  printf -v "$1" '%s' "$answer"
}

is_email() { [[ $1 =~ ^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$ ]]; }

# The password goes in through a pipe, so it doesn't show in the list of processes.
storage_accepts() {
  local escaped=${1//\\/\\\\}
  printf 'user = "admin:%s"\n' "${escaped//\"/\\\"}" |
    curl -fsS --max-time 10 -o /dev/null -K - "$STORAGE/api/v2/token" 2>/dev/null
}

ask_everything() {
  local again
  say "Questions. An answer in [brackets] is used when you just press Enter."

  ask SITE "Address of the app" "$(saved SITE_URL | sed 's#^https://##' | grep . || echo app.pikauvent.in)"
  SITE=${SITE#https://}; SITE=${SITE%/}
  [[ $SITE =~ ^[a-zA-Z0-9.-]+\.[a-zA-Z]+$ ]] || die "$SITE is not an address such as app.example.com."

  say "Your own sign-in for the dashboard:"
  ask ADMIN_EMAIL "Email" "$(saved ADMIN_EMAIL)"
  is_email "$ADMIN_EMAIL" || die "that is not an email address."
  ask_secret ADMIN_PASSWORD "Password, at least 10 characters" "$(saved ADMIN_PASSWORD)"
  (( ${#ADMIN_PASSWORD} >= 10 )) || die "the password needs at least 10 characters."
  if [[ $ADMIN_PASSWORD != "$(saved ADMIN_PASSWORD)" ]]; then
    ask_secret again "The same password again" ""
    [[ $again == "$ADMIN_PASSWORD" ]] || die "the two passwords are different."
  fi

  say "The mail service that sends the mails:"
  ask SMTP_HOST "Mail server" "$(saved SMTP_HOST | grep . || echo smtp.resend.com)"
  ask SMTP_PORT "Port" "$(saved SMTP_PORT | grep . || echo 587)"
  [[ $SMTP_PORT =~ ^[0-9]+$ ]] || die "the port is a number, such as 587."
  ask SMTP_USER "User name" "$(saved SMTP_USER | grep . || echo resend)"
  ask_secret SMTP_PASSWORD "Password (for Resend: the API key)" "$(saved SMTP_PASSWORD)"
  [[ -n $SMTP_PASSWORD ]] || die "the mail service needs a password."
  ask MAIL_FROM "Mails come from this address" "$(saved MAIL_FROM | grep . || echo "no-reply@${SITE#app.}")"
  is_email "$MAIL_FROM" || die "that is not an email address."

  say "The admin password of the storage. It is used once, to give the app its own login, and is not saved."
  if [[ -f $SETTINGS ]]; then echo "Already done before: just press Enter to skip this."; fi
  ask_secret STORAGE_PASSWORD "Storage admin password" ""
  if [[ -n $STORAGE_PASSWORD ]]; then
    storage_accepts "$STORAGE_PASSWORD" || die "the storage doesn't accept that password. Nothing was changed."
  elif [[ ! -f $SETTINGS ]]; then
    die "the storage password is needed the first time."
  fi
}

# --- steps --------------------------------------------------------------------------------

check_server() {
  [[ $EUID == 0 ]] || die "run it with sudo: sudo bash $0"
  command -v systemctl apt-get >/dev/null || die "this needs Ubuntu or Debian."
  [[ -f $KEY_FILE ]] || die "$KEY_FILE is missing. Set up the storage first, with pikauvent.sh."
  grep -qE '^ENCRYPTION_KEY=.{32,}' "$KEY_FILE" || die "$KEY_FILE holds no encryption key."
  curl -fsS --max-time 10 -o /dev/null "$STORAGE/healthz" || die "the storage isn't running: systemctl status pikauvent-storage"
  # Never touch something with this name that is not ours.
  if [[ -e $PROGRAM && ! -f $PROGRAM/.made-by-pikauvent-app ]]; then die "$PROGRAM exists, but this script didn't make it."; fi
  if [[ -f $UNIT ]] && ! grep -q "Made by pikauvent-app.sh" "$UNIT"; then die "$UNIT exists, but this script didn't make it."; fi
  if [[ ! -f $UNIT ]] && ss -Hltn 'sport = :8000' | grep -q .; then die "something else already uses port 8000."; fi
}

install_packages() {
  say "Installing LibreOffice (it turns Word files into pages) and fonts. This can take some minutes..."
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -q
  apt-get install -y -q --no-install-recommends python3-venv libreoffice-writer-nogui xz-utils \
    fonts-liberation fonts-crosextra-carlito fonts-crosextra-caladea fonts-dejavu-core fonts-noto-core
}

install_program() {
  say "Installing the app..."
  id "$SERVICE" >/dev/null 2>&1 || useradd --system --no-create-home --shell /usr/sbin/nologin "$SERVICE"
  mkdir -p "$PROGRAM"
  touch "$PROGRAM/.made-by-pikauvent-app"
  rm -rf "$PROGRAM/new"
  mkdir "$PROGRAM/new"
  sed '1,/^__APP__$/d' "$0" | base64 -d | tar -xJ -C "$PROGRAM/new"
  python3 -m venv "$PROGRAM/new/venv"
  "$PROGRAM/new/venv/bin/pip" download -q --disable-pip-version-check --only-binary :all: \
    -d "$PROGRAM/new/wheels" -r "$PROGRAM/new/backend/requirements.txt"
  # Everything is there: now swap the old version for the new one.
  systemctl stop "$SERVICE" 2>/dev/null || true
  # Always from scratch: root must not run packages that an automatic deploy has left there.
  python3 -m venv --clear "$PROGRAM/venv"
  "$PROGRAM/venv/bin/pip" install -q --disable-pip-version-check --no-index --no-deps "$PROGRAM"/new/wheels/*.whl
  rm -rf "$PROGRAM/backend" "$PROGRAM/pages"
  mv "$PROGRAM/new/backend" "$PROGRAM/new/pages" "$PROGRAM/"
  rm -rf "$PROGRAM/new"
}

write_settings() {
  local new
  new=$(mktemp "$SETTINGS.XXXXXX")          # only root can read it
  cat > "$new" <<EOF
# Made by pikauvent-app.sh. Run that again to change something, or edit this and then:
#   sudo systemctl restart $SERVICE
SITE_URL='https://$SITE'
ADMIN_EMAIL='$ADMIN_EMAIL'
ADMIN_PASSWORD='$ADMIN_PASSWORD'
PLAN_GB='$(saved PLAN_GB | grep . || echo 4)'
POOL_GB='$(saved POOL_GB | grep . || echo 8)'
SMTP_HOST='$SMTP_HOST'
SMTP_PORT='$SMTP_PORT'
SMTP_SECURITY='$([[ $SMTP_PORT == 465 ]] && echo ssl || echo starttls)'
SMTP_USER='$SMTP_USER'
SMTP_PASSWORD='$SMTP_PASSWORD'
MAIL_FROM='$MAIL_FROM'
EOF
  mv "$new" "$SETTINGS"
}

write_service() {
  cat > "$UNIT" <<EOF
# Made by pikauvent-app.sh
[Unit]
Description=Pikauvent web app
After=network-online.target pikauvent-storage.service
Wants=network-online.target pikauvent-storage.service

[Service]
User=$SERVICE
WorkingDirectory=$PROGRAM/backend
EnvironmentFile=$KEY_FILE
EnvironmentFile=$SETTINGS
Environment=STORAGE_MODE=sftpgo SFTPGO_URL=$STORAGE DATA_DIR=$DATA LOG_DIR=$DATA/logs PAGES_DIR=$PROGRAM/pages
Environment=FORWARDED_ALLOW_IPS=127.0.0.1 TZ=Asia/Kolkata PYTHONDONTWRITEBYTECODE=1
ExecStartPre=-$PROGRAM/venv/bin/python -m app.check
ExecStart=$PROGRAM/venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000 --workers 1 --no-access-log
Restart=on-failure
RestartSec=3
StateDirectory=$SERVICE
StateDirectoryMode=0700
UMask=0077

# Readable copies of documents lie in /tmp for a while: in memory, never on the disk.
TemporaryFileSystem=/tmp:size=512M,mode=1777
# A document that makes LibreOffice use too much must not harm the rest of the server.
MemoryMax=1700M
MemorySwapMax=256M
OOMPolicy=continue
TasksMax=200
CPUWeight=50
LimitCORE=0

# The app can write to its own folder and nowhere else.
ProtectSystem=strict
ProtectHome=yes
PrivateDevices=yes
InaccessiblePaths=-/etc/pikauvent -/mnt/pikauvent -/var/lib/pikauvent-storage -/var/backups
NoNewPrivileges=yes
CapabilityBoundingSet=
ProtectKernelTunables=yes
ProtectKernelModules=yes
ProtectControlGroups=yes
RestrictSUIDSGID=yes
RestrictAddressFamilies=AF_UNIX AF_INET AF_INET6

[Install]
WantedBy=multi-user.target
EOF
  systemctl daemon-reload
}

give_storage_login() {
  [[ -n $STORAGE_PASSWORD ]] || return 0
  say "Giving the app its own login on the storage..."
  (
    cd "$PROGRAM/backend"
    set -a
    . "$KEY_FILE"
    . "$SETTINGS"
    STORAGE_MODE=sftpgo SFTPGO_URL=$STORAGE SFTPGO_ADMIN_PASSWORD=$STORAGE_PASSWORD PYTHONDONTWRITEBYTECODE=1
    set +a
    "$PROGRAM/venv/bin/python" -m app.setup_sftpgo
  )
}

start() {
  say "Starting the app..."
  local since
  since=$(date '+%Y-%m-%d %H:%M:%S')
  systemctl enable -q "$SERVICE"
  systemctl restart "$SERVICE" || true
  for _ in $(seq 30); do
    if curl -fsS --max-time 2 -o /dev/null "$APP/healthz" 2>/dev/null; then
      if journalctl -u "$SERVICE" --since "$since" --no-pager | grep -q "Word files: ok"; then
        echo "Word files can be shown."
      else
        echo "Careful: showing Word files doesn't work yet. PDFs do. Send Claude the output of:"
        echo "  sudo journalctl -u $SERVICE -n 50 --no-pager"
      fi
      say "Done. The app runs on this server at $APP."
      echo "People can reach it at https://$SITE once nginx passes that address on to it:"
      echo "  sudo bash pikauvent.sh web $SITE"
      return
    fi
    sleep 1
  done
  journalctl -u "$SERVICE" -n 25 --no-pager || true
  die "the app didn't start. The lines above say why."
}

remove() {
  [[ -f $PROGRAM/.made-by-pikauvent-app ]] || die "the app isn't installed."
  systemctl disable -q --now "$SERVICE" || true
  rm -f "$UNIT"
  rm -rf "$PROGRAM"
  systemctl daemon-reload
  say "The app is removed. Still there: the accounts in $DATA, the settings in $SETTINGS, and all files in the storage."
}

check_server
case ${1:-install} in
  install) ask_everything; install_packages; install_program; write_settings; write_service; give_storage_login; start ;;
  remove) remove ;;
  *) die "use it without a word after it, or with: remove" ;;
esac
exit 0
