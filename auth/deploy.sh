#!/usr/bin/env bash
# Run as root inside a verified export of main. No npm dependencies.
set -euo pipefail
export PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
host=${1:?Specify the API hostname}
sha=${2:?Specify the release SHA}
[[ $EUID == 0 && $sha =~ ^[0-9a-f]{40}$ && $host =~ ^[a-z0-9][-a-z0-9]*([.][a-z0-9][-a-z0-9]*){2,}$ ]] || exit 1
base=/opt/erwebsite-auth
conf=/etc/nginx/conf.d/erwebsite-auth.conf
unit=/etc/systemd/system/erwebsite-auth.service
envfile=/etc/erwebsite-auth.env
webroot=/var/www/erwebsite-auth
cert=/etc/letsencrypt/live/$host/fullchain.pem
fail(){ echo "$*" >&2; exit 1; }
for bin in nginx systemctl ss curl openssl flock; do command -v "$bin" >/dev/null || fail "Missing $bin"; done
exec 9>/run/erwebsite-auth.lock
flock -n 9 || fail 'Deployment in progress'
systemctl is-active --quiet nginx || fail 'Expected an active host nginx.service'
nginx -t
[[ -d /etc/nginx/conf.d ]] || fail 'Missing nginx conf.d'
if [[ -f $base/host ]]; then
  [[ $(cat "$base/host") == "$host" ]] || fail 'Different API hostname already configured'
  [[ ! -e $conf ]] || grep -Fxq "# erwebsite-auth $host" "$conf" || fail 'Unexpected nginx file'
else
  [[ ! -e $conf && ! -e $unit && ! -e $envfile && ! -e $base ]] || fail 'Existing files, inspect before installing'
  config=$(nginx -T 2>/dev/null)
  [[ $config != *"$host"* ]] || fail 'Hostname already present in nginx'
fi
if ! systemctl is-active --quiet erwebsite-auth && [[ -n $(ss -H -ltn 'sport = :4187') ]]; then fail 'Port 4187 already in use'; fi
if [[ ! -s $cert ]]; then command -v certbot >/dev/null || fail 'Install certbot or provide a certificate first'; fi
runtime=host
if ! /usr/bin/node -e 'process.exit(Number(process.versions.node.split(".")[0])>=24?0:1)' 2>/dev/null; then
  [[ -x /usr/bin/docker ]] || fail 'Need /usr/bin/node 24+ or Docker'
  runtime=docker
  /usr/bin/docker image inspect node:24-bookworm-slim >/dev/null 2>&1 || /usr/bin/docker pull node:24-bookworm-slim
fi
mkdir -p "$base/releases" "$webroot"
echo "$host" > "$base/host"
nginx_install(){
  local tmp
  tmp=$(mktemp)
  if [[ -e $conf ]]; then cp "$conf" "$tmp"; fi
  { echo "# erwebsite-auth $host"; cat "$@" | sed "s/AUTH_HOST/$host/g"; } > "$conf"
  if ! nginx -t || ! systemctl reload nginx; then
    if [[ -s $tmp ]]; then cp "$tmp" "$conf"; else rm -f "$conf"; fi
    rm -f "$tmp"
    fail 'Nginx rejected the configuration'
  fi
  rm -f "$tmp"
}
if [[ ! -s $cert ]]; then
  nginx_install auth/nginx.conf
  certbot certonly --webroot -w "$webroot" --cert-name "$host" -d "$host"
fi
[[ -s $cert ]] || fail 'Missing certificate'
if [[ ! -e $envfile ]]; then
  read -rp 'GitHub App Client ID > ' app
  read -rsp 'GitHub App Client secret > ' secret
  echo
  [[ $app =~ ^[a-zA-Z0-9.]{10,64}$ && $secret =~ ^[a-zA-Z0-9_-]{32,128}$ ]] || fail 'Invalid credentials format'
  (umask 077; printf 'CLIENT_ID=%s\nCLIENT_SECRET=%s\nSESSION_KEY=%s\n' "$app" "$secret" "$(openssl rand -base64 32)" > "$envfile")
  unset secret
fi
chmod 600 "$envfile"
release=$base/releases/$sha
install -d "$release/auth" "$release/auth/dist" "$release/src"
install -m 644 auth/dist/{login.html,panel.html,panel.css,panel.js} "$release/auth/dist/"
if ! grep -Fxq "EDITOR_ORIGIN=https://$host" "$envfile"; then
  grep -q '^EDITOR_ORIGIN=' "$envfile" && fail 'EDITOR_ORIGIN mismatch'
  printf 'EDITOR_ORIGIN=https://%s\n' "$host" >> "$envfile"
fi
install -m 644 auth/{api,editor,server,publish}.mjs "$release/auth/"
install -m 644 src/model.ts "$release/src/"
previous=$(readlink "$base/current" || true)
backup=$(mktemp)
if [[ -f $unit ]]; then cp "$unit" "$backup"; fi
# Migrate the original anonymous Docker unit once. Match PID, command and bind mount.
if [[ -f $unit && $(sha256sum "$unit" | cut -d' ' -f1) == a4369b26af1533cd9382f162a30719e13ac33ed8feffb073a092a24550cbe718 ]]; then
  cid=''
  if [[ -n $(ss -H -ltn 'sport = :4187') ]]; then
    pid=$(ss -H -ltnp 'sport = :4187' | sed -nE 's/.*pid=([0-9]+),.*/\1/p')
    [[ $pid =~ ^[0-9]+$ ]] || fail 'Не удалось определить процесс'
    if [[ -x /usr/bin/docker ]]; then
      for candidate in $(docker ps --no-trunc -q); do
        [[ $(docker inspect -f '{{.State.Pid}}' "$candidate") == "$pid" ]] || continue
        [[ $(docker inspect -f '{{json .Config.Cmd}}' "$candidate") == '["node","auth/server.mjs"]' ]] || continue
        sourcepath=$(docker inspect -f '{{range .Mounts}}{{if eq .Destination "/app"}}{{.Source}}{{end}}{{end}}' "$candidate")
        [[ $sourcepath == "$base/current" || $sourcepath =~ ^/opt/erwebsite-auth/releases/[0-9a-f]{40}$ ]] || continue
        cid=$candidate
      done
      [[ -n $cid ]] || fail 'Владелец порта не подтверждён. Контейнеры не тронуты'
    else
      fail 'Docker missing'
    fi
  fi
  systemctl stop erwebsite-auth
  trap 'systemctl start erwebsite-auth || true' EXIT
  if [[ -n $cid ]] && docker inspect "$cid" >/dev/null 2>&1; then
    docker stop --time 10 "$cid" >/dev/null || ! docker inspect "$cid" >/dev/null 2>&1
  fi
  [[ -z $(ss -H -ltn 'sport = :4187') ]] || fail 'Port still in use'
  trap - EXIT
fi
if [[ $runtime == host ]]; then
  install -m 644 auth/erwebsite-auth.service "$unit"
else
  install -m 644 auth/docker.service "$unit"
fi
ln -sfn "$release" "$base/current"
systemctl daemon-reload
systemctl enable erwebsite-auth
if ! systemctl restart erwebsite-auth || ! curl -fsS --retry 8 --retry-connrefused --retry-delay 1 http://127.0.0.1:4187/health/publish | grep -qx erwebsite-publish-v2; then
  if [[ -n $previous && -s $backup ]]; then
    systemctl stop erwebsite-auth || true
    cp "$backup" "$unit"
    ln -sfn "$previous" "$base/current"
    systemctl daemon-reload
    systemctl restart erwebsite-auth
  else
    systemctl disable --now erwebsite-auth
  fi
  rm -f "$backup"
  fail 'API failed health check'
fi
rm -f "$backup"
nginx_install auth/nginx.conf auth/https.conf
for attempt in {1..12}; do
  if curl --resolve "$host:443:127.0.0.1" --max-time 5 -fsS "https://$host/admin/" | grep 'Войти через GitHub' >/dev/null; then break; fi
  [[ $attempt -lt 12 ]] || fail 'Check Nginx HTTPS and /admin/'
  sleep 1
done
echo "Ready https://$host"
