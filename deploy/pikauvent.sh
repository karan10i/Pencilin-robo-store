#!/usr/bin/env bash
# Serves a pendrive (later an SSD) through a login page. It never formats a drive.
#
#   lsblk -o NAME,SIZE,FSTYPE,LABEL,MODEL,MOUNTPOINTS     find the pendrive
#   sudo bash pikauvent.sh setup /dev/sdX1   serve it on this laptop
#   sudo bash pikauvent.sh setup-vps   or use a VPS's own disk; only programs on the VPS can reach it
#   sudo bash pikauvent.sh web app.example.com   put the web app at an address behind Cloudflare
#   sudo bash pikauvent.sh adduser NAME 4   add a user with a private encrypted folder and a 4 GB limit
#   sudo bash pikauvent.sh public   temporary https link, Ctrl+C ends it
#   sudo bash pikauvent.sh backup /path/on/another/disk   take a dated copy, keep the last 7
#   sudo bash pikauvent.sh nightly /path/on/another/disk   do that every night at 03:00
#   sudo bash pikauvent.sh nightly /var/backups/pikauvent 9      on a VPS: same, using at most 9 GB
#   sudo bash pikauvent.sh restore /path/to/a/dated/copy   bring back files, users and passwords
#   sudo bash pikauvent.sh move /dev/sdY1   move everything to a new drive
set -euo pipefail

VERSION=v2.8.0
SHA256=1a22f306edee957848486ec19ee8fb883df546b9b65ff7fab9ffa1dc316c1c55
SVC=pikauvent-storage
MNT=/mnt/pikauvent
DATA=$MNT/pikauvent-data      # the only folder on the drive that is served
STATE=/var/lib/pikauvent-storage      # logins and limits, kept off the pendrive
OPT=/opt/pikauvent-storage
KEY_FILE=/etc/pikauvent/key.env      # the encryption key; never copied into a backup
APP_DATA=/var/lib/pikauvent-app      # the web app's accounts, if the app is installed
APP_SVC=pikauvent-app
APP_PORT=8000
UNITS=/etc/systemd/system
NGINX_SITE=/etc/nginx/conf.d/pikauvent-app.conf
# The local port chosen at setup. To use another one: sudo PIKAUVENT_PORT=8090 bash pikauvent.sh setup...
KEEP_FREE=5000000000      # bytes that backup and restore always leave free on the disk
PORT=$(sed -n 's/^SFTPGO_HTTPD__BINDINGS__0__PORT=//p' "$STATE/sftpgo.env" 2>/dev/null || true)
PORT=${PORT:-${PIKAUVENT_PORT:-8080}}
MOUNT_UNIT=mnt-pikauvent.mount

die() { echo "Error: $*" >&2; exit 1; }
as_svc() { runuser -u "$SVC" -- "$@"; }
new_password() { head -c 256 /dev/urandom | LC_ALL=C tr -dc A-Za-z0-9 | head -c 20; }
new_key() { head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n'; }
api() { curl -sS --noproxy '*' "$@"; }

check_drive() {
  local dev=$1 mp
  [[ -b $dev ]] || die "$dev is not a drive. Run lsblk to find it."
  [[ $(lsblk -dno TYPE "$dev") == part || -n $(blkid -s TYPE -o value "$dev") ]] ||
    die "$dev has no filesystem. Give the partition, such as ${dev}1."
  while read -r mp; do
    case $mp in
      ''|"$MNT"|"$MNT-new"|/run/media/*|/media/*) ;;
      *) die "$dev is in use at $mp, so it doesn't look like a removable drive." ;;
    esac
  done < <(lsblk -nro MOUNTPOINT "$dev")
}

mount_options() {
  case $1 in
    vfat|exfat|ntfs) echo "noatime,nosuid,nodev,noexec,uid=$(id -u $SVC),gid=$(id -g $SVC),umask=077" ;;
    ext4|ext3|btrfs|xfs|f2fs) echo "noatime,nosuid,nodev,noexec" ;;
    *) die "unsupported filesystem '${1:-none}'. Nothing was changed on the drive." ;;
  esac
}

kernel_type() { [[ $1 == ntfs ]] && echo ntfs3 || echo "$1"; }

release_desktop_mount() {
  local mp
  while read -r mp; do
    [[ -z $mp ]] || umount "$mp" || die "close any window or program using $mp, then run this again."
  done < <(lsblk -nro MOUNTPOINT "$1" | grep -E '^/(run/)?media/' || true)
}

write_mount_unit() {
  local uuid type opts devunit
  uuid=$(blkid -s UUID -o value "$1"); type=$(blkid -s TYPE -o value "$1")
  [[ -n $uuid ]] || die "$1 has no UUID."
  opts=$(mount_options "$type")
  devunit=$(systemd-escape -p --suffix=device "/dev/disk/by-uuid/$uuid")
  systemctl disable "$MOUNT_UNIT" 2>/dev/null || true
  cat > "$UNITS/$MOUNT_UNIT" <<UNIT
[Unit]
Description=Pikauvent storage drive

[Mount]
What=/dev/disk/by-uuid/$uuid
Where=$MNT
Type=$(kernel_type "$type")
Options=$opts

[Install]
WantedBy=$devunit
UNIT
  systemctl daemon-reload
  systemctl enable "$MOUNT_UNIT"
}

write_key() {
  install -d -m 700 "$(dirname "$KEY_FILE")"
  (umask 077; printf 'ENCRYPTION_KEY=%s\nSFTPGO_KMS__SECRETS__MASTER_KEY=%s\n' "$1" "$1" > "$KEY_FILE.new")
  mv "$KEY_FILE.new" "$KEY_FILE"
}

read_key() {
  KEY=$(sed -n 's/^ENCRYPTION_KEY=//p' "$KEY_FILE" 2>/dev/null || true)
  [[ -n $KEY ]] || die "the encryption key is missing: $KEY_FILE"
}

show_key_reminder() {
  read_key
  echo "Encryption key: $KEY"
  echo "Save this key somewhere off this machine. Without it, no backup or encrypted file can ever be opened."
}

# encrypt or decrypt stdin to stdout with a key
crypt() {      # arguments: --symmetric or --decrypt, then the key
  local home rc=0
  home=$(mktemp -d)
  gpg --homedir "$home" --batch --quiet --no-tty --pinentry-mode loopback --cipher-algo AES256 \
    --passphrase-fd 3 "$1" 3<<< "$2" || rc=$?
  gpgconf --homedir "$home" --kill all 2>/dev/null || true
  rm -rf "$home"
  return "$rc"
}

write_config() {
  cat > "$STATE/sftpgo.env" <<CONF
SFTPGO_LOG_FILE_PATH=
SFTPGO_HTTPD__BINDINGS__0__ADDRESS=127.0.0.1
SFTPGO_HTTPD__BINDINGS__0__PORT=$PORT
SFTPGO_HTTPD__BINDINGS__0__PROXY_ALLOWED=127.0.0.1
SFTPGO_HTTPD__BINDINGS__0__CLIENT_IP_PROXY_HEADER=X-Forwarded-For
SFTPGO_SFTPD__BINDINGS__0__PORT=0
SFTPGO_COMMON__DEFENDER__ENABLED=true
SFTPGO_COMMON__UPLOAD_MODE=1
SFTPGO_DATA_PROVIDER__NAME=$STATE/sftpgo.db
SFTPGO_DATA_PROVIDER__BACKUPS_PATH=$STATE/backups
SFTPGO_DATA_PROVIDER__USERS_BASE_DIR=$DATA
SFTPGO_DATA_PROVIDER__CREATE_DEFAULT_ADMIN=true
CONF
  chmod 600 "$STATE/sftpgo.env"
}

write_service() {      # argument: the unit that starts it
  local unit=$1 binds=
  [[ $unit != *.mount ]] || binds="BindsTo=$unit"$'\n'"After=$unit"
  cat > "$UNITS/$SVC.service" <<UNIT
[Unit]
Description=Pikauvent storage
$binds

[Service]
User=$SVC
WorkingDirectory=$STATE
EnvironmentFile=$KEY_FILE
EnvironmentFile=$STATE/sftpgo.env
EnvironmentFile=-$STATE/first-run.env
ExecStart=$OPT/sftpgo serve -c $OPT
Restart=on-failure
RestartSec=5
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
ReadWritePaths=$STATE $DATA

[Install]
WantedBy=$unit
UNIT
  systemctl daemon-reload
  systemctl enable "$SVC.service"
}

wait_healthy() {
  for _ in $(seq 60); do
    curl -fs --noproxy '*' "http://127.0.0.1:$PORT/healthz" >/dev/null && return
    sleep 0.5
  done
  die "the service did not start. See: journalctl -u $SVC"
}

check_machine() {
  [[ $(uname -m) == x86_64 ]] || die "this script is for 64-bit Intel/AMD Linux."
  [[ ! -e $STATE/sftpgo.db || -e $STATE/first-run.env ]] || die "already set up on this machine."
  local tool path
  for tool in rsync gpg python3 curl xz openssl; do
    command -v "$tool" >/dev/null || die "$tool is missing. Install it first."
  done
  if [[ ! -e $STATE ]]; then
    for path in "$OPT" "$DATA" "$UNITS/$SVC.service"; do
      [[ ! -e $path ]] || die "$path already exists and wasn't made by this script. Nothing was changed."
    done
  fi
  [[ -z $(ss -ltnH "sport = :$PORT") || -e $STATE/first-run.env ]] ||
    die "another program uses port $PORT here. Pick a free one, for example: sudo PIKAUVENT_PORT=8090 bash $0 ..."
}

install_storage() {
  install -d "$OPT"
  curl -fL "https://github.com/drakkan/sftpgo/releases/download/$VERSION/sftpgo_${VERSION}_linux_x86_64.tar.xz" -o "$OPT/sftpgo.tar.xz"
  echo "$SHA256  $OPT/sftpgo.tar.xz" | sha256sum -c - || die "the download is damaged."
  tar -xJf "$OPT/sftpgo.tar.xz" -C "$OPT" --no-same-owner
  rm "$OPT/sftpgo.tar.xz"

  id "$SVC" >/dev/null 2>&1 || useradd --system --user-group --home-dir "$STATE" --shell /usr/sbin/nologin "$SVC"
  install -d -o "$SVC" -g "$SVC" -m 700 "$STATE"
}

first_start() {
  ADMIN_PASS=$(new_password)
  (umask 077; printf 'SFTPGO_DEFAULT_ADMIN_USERNAME=admin\nSFTPGO_DEFAULT_ADMIN_PASSWORD=%s\n' "$ADMIN_PASS" > "$STATE/first-run.env")
  systemctl start "$SVC"
  wait_healthy
  rm "$STATE/first-run.env"
  systemctl restart "$SVC"
  wait_healthy
}

cmd_setup() {
  local dev=${1:?give the partition, such as /dev/sdb1}
  check_machine
  check_drive "$dev"
  lsblk -o NAME,SIZE,FSTYPE,LABEL,MODEL "$dev"
  read -rp "Serve this drive? Its existing files are kept and not served. [y/N] " ok
  [[ $ok == [yY] ]] || exit 1

  install_storage
  mount_options "$(blkid -s TYPE -o value "$dev")" >/dev/null
  release_desktop_mount "$dev"
  ! mountpoint -q "$MNT" || umount "$MNT"
  mkdir -p "$MNT"
  write_mount_unit "$dev"
  systemctl start "$MOUNT_UNIT"
  mountpoint -q "$MNT" || die "the drive could not be mounted. See: journalctl -u $MOUNT_UNIT"
  mkdir -p "$DATA"
  chown "$SVC:$SVC" "$DATA" 2>/dev/null || true
  as_svc test -w "$DATA" || die "the drive is read-only."
  [[ -e $KEY_FILE ]] || write_key "$(new_key)"
  write_config
  write_service "$MOUNT_UNIT"
  first_start
  echo
  echo "Working. On this laptop, open http://127.0.0.1:$PORT/web/admin"
  echo "Admin login: admin / $ADMIN_PASS   (shown only once, save it now)"
  show_key_reminder
}

cmd_setup-vps() {
  check_machine
  df -h --output=avail,target "$(dirname "$MNT")"
  read -rp "Store users' files on this disk? [y/N] " ok
  [[ $ok == [yY] ]] || exit 1
  install_storage
  mkdir -p "$MNT"
  install -d -o "$SVC" -g "$SVC" -m 700 "$DATA"
  [[ -e $KEY_FILE ]] || write_key "$(new_key)"
  write_config
  write_service multi-user.target
  first_start
  echo
  echo "The storage is running. It can't be reached from the internet, only from this VPS."
  echo "Admin login: admin / $ADMIN_PASS   (shown only once, save it now)"
  show_key_reminder
}

# Adds one nginx site for the web app. Other sites are not changed.
# Run it again to refresh Cloudflare's address list or after replacing the certificate.
cmd_web() {
  local domain=${1:-} cert key names ranges range v6_80='' v6_443='' old=''
  [[ $domain =~ ^[a-z0-9-]+(\.[a-z0-9-]+)+$ ]] || die "give the address, for example: web app.example.com"
  # A certbot certificate, or else a Cloudflare origin certificate saved by hand.
  cert=/etc/letsencrypt/live/$domain/fullchain.pem key=/etc/letsencrypt/live/$domain/privkey.pem
  [[ -e $cert ]] || cert=/etc/pikauvent/$domain.pem key=/etc/pikauvent/$domain.key
  systemctl is-active --quiet nginx || die "nginx is not running. Nothing was changed."
  nginx -t || die "the current nginx setup has an error. Fix that first; nothing was changed."
  names=$(nginx -T 2>/dev/null | awk -v own="$NGINX_SITE:" '/^# configuration file / {skip = ($4 == own)} !skip' |
    sed 's/#.*//' | tr -s ' \t;{}' '\n')
  ! grep -Fxq "$domain" <<< "$names" || die "nginx already has another site for $domain. Nothing was changed."

  [[ -s $cert && -s $key ]] || die "there is no certificate yet. Run: sudo certbot certonly --nginx -d $domain --deploy-hook 'systemctl reload nginx'"
  openssl x509 -in "$cert" -noout -checkend 86400 >/dev/null || die "the certificate in $cert is damaged or has expired."
  [[ $(openssl x509 -in "$cert" -noout -checkhost "$domain") == *"does match"* ]] || die "the certificate in $cert is not for $domain."
  [[ $(openssl x509 -in "$cert" -noout -pubkey) == "$(openssl pkey -in "$key" -pubout 2>/dev/null)" ]] ||
    die "the private key in $key doesn't belong to that certificate."
  [[ $key == /etc/letsencrypt/* ]] || chmod 600 "$key"

  ranges=$(curl -fsS https://www.cloudflare.com/ips-v4 && echo && curl -fsS https://www.cloudflare.com/ips-v6) ||
    die "could not download Cloudflare's address list. Nothing was changed."
  ranges=$(sed '/^[[:space:]]*$/d' <<< "$ranges")
  if [[ -z $ranges ]] || grep -qvE '^[0-9a-f.:]+/[0-9]+$' <<< "$ranges"; then
    die "Cloudflare's address list looks wrong. Nothing was changed."
  fi
  [[ ! -s /proc/net/if_inet6 ]] || { v6_80='listen [::]:80;'; v6_443='listen [::]:443 ssl;'; }

  [[ ! -e $NGINX_SITE ]] || { old=$(mktemp); cp "$NGINX_SITE" "$old"; }
  {
    echo "# Written by pikauvent.sh. Only visitors who come through Cloudflare are let in."
    # shellcheck disable=SC2016
    echo 'geo $realip_remote_addr $pikauvent_from_cloudflare {'
    echo '    default 0;'
    while read -r range; do echo "    $range 1;"; done <<< "$ranges"
    echo '}'
    cat <<NGINX
server {
    listen 80;
    $v6_80
    server_name $domain;
    # Cloudflare in Flexible mode would come here for https visitors and loop forever.
    if (\$http_x_forwarded_proto = https) { return 503 "Set Cloudflare SSL/TLS to Full (strict) for $domain\n"; }
    return 301 https://\$host\$request_uri;
}
server {
    listen 443 ssl;
    $v6_443
    server_name $domain;
    ssl_certificate $cert;
    ssl_certificate_key $key;

    # The visitor's own address, believed only when Cloudflare sends it.
    real_ip_header CF-Connecting-IP;
NGINX
    while read -r range; do echo "    set_real_ip_from $range;"; done <<< "$ranges"
    cat <<NGINX
    if (\$pikauvent_from_cloudflare = 0) { return 403; }

    # Private files must never stay in Cloudflare's cache.
    add_header CDN-Cache-Control no-store always;

    client_max_body_size 100m;
    proxy_request_buffering off;
    proxy_buffering off;
    proxy_read_timeout 1h;
    proxy_send_timeout 1h;

    location / {
        proxy_pass http://127.0.0.1:$APP_PORT;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Forwarded-For \$remote_addr;
        proxy_set_header X-Forwarded-Proto https;
    }
}
NGINX
  } > "$NGINX_SITE"
  if ! nginx -t; then
    mv "$NGINX_SITE" "$NGINX_SITE.rejected"
    [[ -z $old ]] || mv "$old" "$NGINX_SITE"
    die "nginx did not accept the new site, so it was taken out again. Your other sites keep running."
  fi
  [[ -z $old ]] || rm "$old"
  systemctl reload nginx
  echo "Added to nginx: $NGINX_SITE. Your other sites were not changed."
  [[ -n $(ss -ltnH "sport = :$APP_PORT") ]] ||
    echo "The web app is not running on port $APP_PORT yet, so https://$domain shows error 502 until it is."
}

cmd_adduser() {
  local name=${1:-} gb=${2:-} adminpass token pass code
  [[ $name =~ ^[a-z0-9_-]+$ ]] || die "use lowercase letters, digits, - or _ for the name."
  [[ $gb =~ ^[1-9][0-9]*$ ]] || die "give the limit in GB, for example: adduser $name 4"
  read -rsp "Admin password: " adminpass; echo
  adminpass=${adminpass//\\/\\\\}; adminpass=${adminpass//\"/\\\"}
  token=$(printf 'user = "admin:%s"\n' "$adminpass" | api -K - "http://127.0.0.1:$PORT/api/v2/token" |
    sed -n 's/.*"access_token":"\([^"]*\)".*/\1/p')
  [[ -n $token ]] || die "the admin login failed."
  pass=$(new_password)
  code=$(printf '{"username":"%s","password":"%s","status":1,"permissions":{"/":["*"]},"quota_size":%s,"max_sessions":2,"filesystem":{"provider":4,"cryptconfig":{"passphrase":{"status":"Plain","payload":"%s"}}}}' \
      "$name" "$pass" "$((gb * 1000000000))" "$(new_key)" |
    api -o /dev/null -w '%{http_code}' -H "Authorization: Bearer $token" -H 'Content-Type: application/json' \
      --data-binary @- "http://127.0.0.1:$PORT/api/v2/users")
  [[ $code == 201 ]] || die "could not add $name (code $code). The name may be taken."
  echo "Added $name with $gb GB. Password: $pass"
}

cmd_public() {
  wait_healthy
  if [[ ! -x $OPT/cloudflared ]]; then
    curl -fL https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64 -o "$OPT/cloudflared.new"
    chmod 755 "$OPT/cloudflared.new"; mv "$OPT/cloudflared.new" "$OPT/cloudflared"
  fi
  echo "Open the trycloudflare.com link shown below. It works until you press Ctrl+C."
  as_svc "$OPT/cloudflared" tunnel --no-autoupdate --url "http://127.0.0.1:$PORT"
}

folder_bytes() { du -sb "$1" | cut -f1; }
free_bytes() { df --output=avail -B1 "$1" | tail -1; }
dated_copies() { find "$1" -maxdepth 1 -type d -name '20??-??-??_??????' | sort; }

cmd_backup() {
  local dest=${1:?give a folder for the copies} max=${2:-} snap last near need used oldest
  if [[ -e $UNITS/$MOUNT_UNIT ]]; then
    mountpoint -q "$MNT" || die "the storage drive is not connected."
  else
    [[ -n $max ]] || die "on a VPS, also give the most GB the copies may use, for example: backup $dest 9"
  fi
  [[ -z $max || $max =~ ^[1-9][0-9]*$ ]] || die "the limit must be a whole number of GB."
  dest=$(realpath -m "$dest"); near=$dest
  [[ $dest/ != "$DATA"/* && $dest/ != "$STATE"/* && $dest/ != "$APP_DATA"/* ]] || die "choose a folder outside the storage itself."
  while [[ ! -e $near ]]; do near=$(dirname "$near"); done
  [[ ! -e $UNITS/$MOUNT_UNIT || $(stat -c %d "$near") != $(stat -c %d "$MNT") ]] || die "that folder is on the same drive."
  read_key
  mkdir -p "$dest"
  chmod 700 "$dest"
  rm -rf "$dest/.partial"
  snap=$dest/$(date +%Y-%m-%d_%H%M%S)

  while :; do
    last=$(dated_copies "$dest" | tail -1)
    # Unchanged files are shared with the last copy, so only new and changed ones need space.
    need=$(rsync -an --stats --no-human-readable --exclude='.sftpgo-upload.*' ${last:+--link-dest="$last/files"} \
      "$DATA/" "$dest/.partial/" | sed -n 's/^Total transferred file size: \([0-9]*\).*/\1/p')
    need=$((need + $(accounts_bytes)))
    used=$(folder_bytes "$dest")
    if [[ -z $max ]] || ((used + need <= max * 1000000000)); then
      (($(free_bytes "$dest") - need >= KEEP_FREE)) && break
    fi
    oldest=$(dated_copies "$dest" | head -1)
    if [[ -n $oldest && $oldest != "$last" ]]; then
      echo "Removing the oldest copy to make room: $oldest"
      rm -rf "$oldest"
      continue
    fi
    update_last_copy "$last" "$max" "$snap"
    return
  done

  mkdir "$dest/.partial"
  copy_accounts "$dest/.partial"
  rsync -a --exclude='.sftpgo-upload.*' ${last:+--link-dest="$last/files"} "$DATA/" "$dest/.partial/files/"
  mv "$dest/.partial" "$snap"
  dated_copies "$dest" | head -n -7 | xargs -r -d '\n' rm -rf
  echo "Backup saved in $snap"
}

accounts_bytes() {
  local total; total=$(folder_bytes "$STATE")
  [[ ! -d $APP_DATA ]] || total=$((total + $(folder_bytes "$APP_DATA")))
  echo "$total"
}

# Logins, limits and the web app's accounts, encrypted. Storage pauses for a moment so its copy is complete.
copy_accounts() {
  local to=$1 tmp
  systemctl stop "$SVC"
  trap 'systemctl start "$SVC"' EXIT
  tar -cf - -C "$STATE" . | crypt --symmetric "$KEY" > "$to/state.tar.gpg.new"
  systemctl start "$SVC"
  trap - EXIT
  mv "$to/state.tar.gpg.new" "$to/state.tar.gpg"
  if [[ -f $APP_DATA/app.db ]]; then
    tmp=$(mktemp -d "$APP_DATA/.backup.XXXXXX")
    python3 -I - "$APP_DATA/app.db" "$tmp/app.db" <<'PY'
import sqlite3, sys
source, target = (sqlite3.connect(path) for path in sys.argv[1:])
source.backup(target)
PY
    chown --reference="$APP_DATA/app.db" "$tmp/app.db"
    chmod --reference="$APP_DATA/app.db" "$tmp/app.db"
    tar -cf - --exclude='./app.db*' --exclude='./.backup.*' -C "$APP_DATA" . -C "$tmp" app.db |
      crypt --symmetric "$KEY" > "$to/app.tar.gpg.new"
    rm -rf "$tmp"
    mv "$to/app.tar.gpg.new" "$to/app.tar.gpg"
  fi
}

# No room for a second copy: bring the only one up to date, deleting before copying.
update_last_copy() {
  local last=$1 max=$2 snap=$3 size grow
  size=$(($(folder_bytes "$DATA") + $(accounts_bytes)))
  [[ -z $max ]] || ((size <= max * 1000000000)) || die "no backup made: the files need more than $max GB. The old copy is kept."
  [[ -n $last ]] || die "no backup made: it would leave less than $((KEEP_FREE / 1000000000)) GB free on the disk."
  grow=$((size - $(folder_bytes "$last")))
  (($(free_bytes "$last") - grow >= KEEP_FREE)) ||
    die "no backup made: it would leave less than $((KEEP_FREE / 1000000000)) GB free on the disk. The old copy is kept."
  rsync -a --delete-before --exclude='.sftpgo-upload.*' "$DATA/" "$last/files/"
  copy_accounts "$last"
  mv "$last" "$snap"
  echo "Little room, so the only copy was updated: $snap"
}

cmd_restore() {
  local from=${1:?give a dated copy, for example: restore /var/backups/pikauvent/2027-01-31_030000} aside diff tmp key app_was_on=
  from=$(realpath "$from")
  [[ -f $from/state.tar.gpg && -d $from/files ]] || die "$from is not a complete copy made by backup."
  [[ -f $STATE/sftpgo.db ]] || die "run setup or setup-vps on this machine first."
  [[ ! -e $UNITS/$MOUNT_UNIT ]] || mountpoint -q "$MNT" || die "the storage drive is not connected."
  (($(free_bytes "$MNT") - $(folder_bytes "$from/files") >= KEEP_FREE)) || die "not enough free space. Nothing was changed."

  read_key; key=$KEY
  tmp=$(mktemp -d)
  # shellcheck disable=SC2064
  trap "rm -rf '$tmp'" EXIT
  mkdir "$tmp/state" "$tmp/app"
  if ! crypt --decrypt "$key" < "$from/state.tar.gpg" > "$tmp/state.tar" 2>/dev/null; then
    read -rsp "This copy was made with another key. Paste its encryption key: " key; echo
    crypt --decrypt "$key" < "$from/state.tar.gpg" > "$tmp/state.tar" 2>/dev/null ||
      die "that key doesn't open this copy. Nothing was changed."
  fi
  tar -xf "$tmp/state.tar" -C "$tmp/state"
  [[ -f $tmp/state/sftpgo.db ]] || die "the copy holds no logins. Nothing was changed."
  if [[ -f $from/app.tar.gpg ]]; then
    crypt --decrypt "$key" < "$from/app.tar.gpg" > "$tmp/app.tar" || die "the web app's copy is damaged. Nothing was changed."
    tar -xpf "$tmp/app.tar" -C "$tmp/app"
  fi

  read -rp "Replace the files, users and passwords here with that copy? The current ones are set aside. [y/N] " ok
  [[ $ok == [yY] ]] || exit 1
  aside=before-restore-$(date +%Y%m%d%H%M%S)

  rsync -rlt --delete "$from/files/" "$MNT/.restoring/"
  diff=$(rsync -rlnc --delete --itemize-changes "$from/files/" "$MNT/.restoring/" | grep -vE '^\.' || true)
  [[ -z $diff ]] || die "the restored files differ from the copy. Nothing was changed."
  chown -R "$SVC:$SVC" "$MNT/.restoring" 2>/dev/null || true
  chmod 700 "$MNT/.restoring" 2>/dev/null || true

  ! systemctl is-active --quiet "$APP_SVC" || { app_was_on=1; systemctl stop "$APP_SVC"; }
  # shellcheck disable=SC2064
  trap "rm -rf '$tmp'; echo 'Restore stopped midway. Nothing is lost: the earlier files are in $MNT/$aside.' >&2" EXIT
  systemctl stop "$SVC"
  mkdir -m 700 "$MNT/$aside"
  mv "$DATA" "$MNT/$aside/files"
  mv "$STATE"/sftpgo.db* "$MNT/$aside/"
  mv "$MNT/.restoring" "$DATA"
  install -o "$SVC" -g "$SVC" -m 600 -t "$STATE" "$tmp"/state/sftpgo.db*
  if [[ -f $from/app.tar.gpg ]]; then
    [[ ! -d $APP_DATA ]] || mv "$APP_DATA" "$MNT/$aside/app"
    mv "$tmp/app" "$APP_DATA"
  fi
  if [[ $key != "$KEY" ]]; then
    mv "$KEY_FILE" "$KEY_FILE.$aside"
    write_key "$key"
  fi
  systemctl start "$SVC"
  wait_healthy
  [[ -z $app_was_on ]] || systemctl start "$APP_SVC"
  rm -rf "$tmp"
  trap - EXIT
  echo "Restored. All passwords, including admin's, and the encryption key are the ones from that copy."
  echo "What was here before is in $MNT/$aside. Delete that folder once you've checked everything."
}

cmd_nightly() {
  local dest max=${2:-}; dest=$(realpath -m "${1:?give a folder for the copies}")
  [[ $dest != *[[:space:]%]* ]] || die "use a folder path without spaces or %."
  cmd_backup "$dest" "$max"
  install -m 755 "$(realpath "$0")" "$OPT/pikauvent.sh"
  printf '[Unit]\nDescription=Pikauvent backup\n\n[Service]\nType=oneshot\nNice=19\nIOSchedulingClass=idle\nExecStart=%s backup %s\n' \
    "$OPT/pikauvent.sh" "$dest${max:+ $max}" > "$UNITS/$SVC-backup.service"
  printf '[Unit]\nDescription=Nightly Pikauvent backup\n\n[Timer]\nOnCalendar=*-*-* 03:00\nPersistent=true\n\n[Install]\nWantedBy=timers.target\n' \
    > "$UNITS/$SVC-backup.timer"
  systemctl daemon-reload
  systemctl enable --now "$SVC-backup.timer"
}

cmd_move() {
  local dev=${1:?give the new partition, such as /dev/sdc1} type opts new=$MNT-new diff
  [[ -e $UNITS/$MOUNT_UNIT ]] || die "move works only between drives on one machine, not from a VPS."
  mountpoint -q "$MNT" || die "the current storage drive is not connected."
  check_drive "$dev"
  [[ $(realpath "$dev") != $(realpath "$(findmnt -no SOURCE "$MNT")") ]] || die "that is the current drive."
  type=$(blkid -s TYPE -o value "$dev"); opts=$(mount_options "$type")
  release_desktop_mount "$dev"
  mkdir -p "$new"
  mount -t "$(kernel_type "$type")" -o "$opts" "$dev" "$new"
  trap 'umount "$MNT-new" 2>/dev/null || true; systemctl start "$SVC"' EXIT
  [[ ! -e $new/pikauvent-data || -e $new/.pikauvent-moving ]] || die "the new drive already has a pikauvent-data folder."
  touch "$new/.pikauvent-moving"
  mkdir -p "$new/pikauvent-data"
  echo "Copying while the site stays up..."
  rsync -rlt --delete "$DATA/" "$new/pikauvent-data/"
  systemctl stop "$SVC"
  rsync -rlt --delete "$DATA/" "$new/pikauvent-data/"
  echo "Comparing every file..."
  diff=$(rsync -rlnc --delete --itemize-changes "$DATA/" "$new/pikauvent-data/" | grep -vE '^\.' || true)
  [[ -z $diff ]] || die "the copies differ, so the old drive stays in use."
  chown -R "$SVC:$SVC" "$new/pikauvent-data" 2>/dev/null || true
  rm "$new/.pikauvent-moving"
  umount "$new"
  systemctl stop "$MOUNT_UNIT"
  write_mount_unit "$dev"
  systemctl start "$MOUNT_UNIT"
  mountpoint -q "$MNT" || die "the new drive could not be mounted. See: journalctl -u $MOUNT_UNIT"
  systemctl start "$SVC"
  wait_healthy
  echo "Now serving from $dev. The old drive still has its copy."
}

main() {
  local cmd=${1:-}; shift || true
  case $cmd in
    setup|setup-vps|web|adduser|public|backup|nightly|restore|move)
      [[ $EUID == 0 ]] || die "run it with sudo."
      "cmd_$cmd" "$@" ;;
    *) sed -n '2,/^set /{/^#/s/^# \{0,1\}//p}' "$0" ;;
  esac
}
main "$@"
