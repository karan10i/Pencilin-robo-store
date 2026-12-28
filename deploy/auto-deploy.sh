#!/usr/bin/env bash
# Lets GitHub put new versions of the app on this server. Run it once, on the server:
#
#   sudo bash deploy/auto-deploy.sh          turn it on, or make a new key (the old one stops working)
#   sudo bash deploy/auto-deploy.sh off      turn it off
#
# GitHub gets its own login, pikauvent-deploy. Whoever has its key can do one thing: send a new version of the app
# to pikauvent-app-update. It opens no terminal, copies no files and can't become another user.
set -euo pipefail
umask 022
cd "$(dirname "$0")"

LOGIN=pikauvent-deploy
LOGIN_HOME=/var/lib/$LOGIN
UPDATE=/usr/local/sbin/pikauvent-app-update
SUDO_RULE=/etc/sudoers.d/$LOGIN
HOST_KEY=/etc/ssh/ssh_host_ed25519_key.pub

die() { printf '\nStopped: %s\n' "$*" >&2; exit 1; }

turn_off() {
  rm -rf "$SUDO_RULE" "$UPDATE" "$LOGIN_HOME"
  if id "$LOGIN" >/dev/null 2>&1; then userdel "$LOGIN"; fi
  echo "Off. GitHub can't reach this server any more. The app keeps running."
  echo "You can also delete the secret DEPLOY_ACCESS on GitHub."
}

make_login() {
  id "$LOGIN" >/dev/null 2>&1 || useradd --system --no-create-home --home-dir "$LOGIN_HOME" --shell /bin/sh --password '*' "$LOGIN"
  install -m 755 update.sh "$UPDATE"
  printf '%s ALL=(root) NOPASSWD: %s ""\n' "$LOGIN" "$UPDATE" > "$work/rule"
  visudo -cf "$work/rule" >/dev/null || die "sudo doesn't accept the new rule."
  install -m 440 "$work/rule" "$SUDO_RULE"
}

# Everything here belongs to root, so the login can't change its own limits.
make_key() {
  ssh-keygen -q -t ed25519 -N "" -C "$LOGIN" -f "$work/key"
  mkdir -p "$LOGIN_HOME/.ssh"
  printf 'restrict,command="sudo -n %s" %s\n' "$UPDATE" "$(cat "$work/key.pub")" > "$LOGIN_HOME/.ssh/authorized_keys"
}

# The same way GitHub comes in, but with an empty package.
try_it() {
  local answer
  echo "127.0.0.1 $(cut -d' ' -f1,2 "$HOST_KEY")" > "$work/known"
  answer=$(ssh -i "$work/key" -o IdentitiesOnly=yes -o BatchMode=yes -o ConnectTimeout=10 \
    -o UserKnownHostsFile="$work/known" "$LOGIN@127.0.0.1" </dev/null 2>&1) || true
  [[ $answer == *"no package arrived"* ]] || die "the new login doesn't work. The server answered: $answer"
}

show_secret() {
  local address
  address=$(ip -4 route get 1.1.1.1 | sed -n 's/.* src \([0-9.]*\).*/\1/p')
  read -rp "Public address of this server [$address]: " answer || die "no answer."
  address=${answer:-$address}
  [[ $address =~ ^[0-9]+(\.[0-9]+){3}$ ]] || die "$address is not an address such as 203.0.113.9."
  cat <<EOF

It works. Now copy everything between the two lines into the GitHub secret DEPLOY_ACCESS.
It is a key: paste it only there, never into a chat. It is not saved on this server.

--------------------------------------------------------------------------------
$address
$(cut -d' ' -f1,2 "$HOST_KEY")
$(cat "$work/key")
--------------------------------------------------------------------------------
EOF
}

[[ $EUID == 0 ]] || die "run it with sudo: sudo bash deploy/auto-deploy.sh"
work=$(mktemp -d); trap 'rm -rf "$work"' EXIT
case ${1:-on} in
  on)
    [[ -f /opt/pikauvent-app/.made-by-pikauvent-app ]] || die "install the app first, with pikauvent-app.sh."
    [[ -f $HOST_KEY ]] || die "$HOST_KEY is missing."
    make_login; make_key; try_it; show_secret ;;
  off) turn_off ;;
  *) die "use it without a word after it, or with: off" ;;
esac
