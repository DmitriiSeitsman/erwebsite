#!/bin/zsh -f
set -eu
set -o pipefail
cd "${0:A:h}/.."
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
repo=DmitriiSeitsman/erwebsite
host=${ER_AUTH_HOST:?Set ER_AUTH_HOST}
target=${ER_SSH_TARGET:?Set ER_SSH_TARGET}
key=${ER_SSH_KEY:?Set ER_SSH_KEY}
[[ "$target" =~ '^[a-zA-Z0-9_]+@[0-9.]+$' && "$host" =~ '^[a-z0-9][a-z0-9.-]+$' && -f "$key" ]] || exit 1
node -e 'require("node:dns").lookup(process.argv[1], {all:true},(err,ips)=>{
  if(err||!ips.length||ips.some(i=>i.address!==process.argv[2])){console.error("Проверьте DNS",process.argv[1],process.argv[2]);process.exit(1)}
})' "$host" "${target#*@}"
# Keep the Unix socket path short on macOS and private to this process.
work=$(mktemp -d /tmp/erdeploy.XXXXXXXXXX)
socket="$work/ssh"
sshcmd=(ssh -S "$socket" -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes -o ConnectTimeout=35 -o ServerAliveInterval=15 -o ServerAliveCountMax=3 -i "$key")
cleanup_deployment(){
  if [[ -S "$socket" ]]; then
    "$sshcmd[@]" -O exit "$target" >/dev/null 2>&1 || true
  fi
  rm -rf -- "$work"
}
trap cleanup_deployment EXIT
print 'Проверяю соединение с VDS до сборки…'
for attempt in 1 2; do
  if "$sshcmd[@]" -M -N -f -o ControlPersist=300 "$target" 2>"$work/ssh.log"; then
    break
  fi
  cat "$work/ssh.log" >&2
  if [[ $attempt == 2 ]] || ! grep -Eiq 'timed out|timeout|connection reset' "$work/ssh.log"; then
    print -u2 'SSH недоступен. Архив не отправлен, сервер не изменён.'
    exit 1
  fi
  print 'Тайм-аут SSH. Повторю подключение через 5 секунд.'
  sleep 5
done
"$sshcmd[@]" -O check "$target"
gh api "repos/$repo" --jq '.permissions.admin' | grep -qx true
git fetch "https://github.com/$repo.git" refs/heads/main
sha=$(git rev-parse FETCH_HEAD)
if [[ -n ${ER_EXPECTED_TREE:-} && $(git rev-parse "$sha^{tree}") != "$ER_EXPECTED_TREE" ]]; then
  print 'После проверки main изменилась. Установка остановлена.'
  exit 1
fi
mkdir "$work/source"
git archive "$sha" | tar -xf - -C "$work/source"
(
  cd "$work/source"
  npm ci --no-audit --no-fund
  npm run build:panel
  node --test auth/auth.test.mjs
  COPYFILE_DISABLE=1 COPY_EXTENDED_ATTRIBUTES_DISABLE=1 tar -cf "$work/app.tar" auth src/model.ts
)
hash=$(shasum -a 256 "$work/app.tar" | cut -d' ' -f1)
remote=$("$sshcmd[@]" "$target" 'set -e; dir=$(mktemp -d /tmp/erwebsite.XXXXXXXXXX); cat > "$dir/app.tar"; echo "$dir"' < "$work/app.tar")
[[ "$remote" =~ '^/tmp/erwebsite\.[A-Za-z0-9]+$' ]] || exit 1
if "$sshcmd[@]" "$target" 'test ! -e /opt/erwebsite-auth/host'; then
  print 'Создайте GitHub App. Contents и Pull requests → Read and write, Actions → Read-only. Install App → Only select repositories → erwebsite. Затем General → Generate a new client secret.'
  open 'https://github.com/settings/apps/new?name=ERwebsite-SPb-1495463117&url=https%3A%2F%2Fdmitriiseitsman.github.io%2Ferwebsite%2F&callback_urls%5B%5D=https%3A%2F%2Fdmitriiseitsman.github.io%2Ferwebsite%2Fadmin%2F&public=false&webhook_active=false&contents=write&pull_requests=write&actions=read'
fi
"$sshcmd[@]" -t "$target" "sudo bash -ec 'dir=\$(mktemp -d); cd \"\$dir\"; cp $remote/app.tar .; echo \"$hash  app.tar\" | sha256sum --check; tar --no-same-owner -xf app.tar; bash auth/deploy.sh $host $sha; cd /; rm -rf -- \"\$dir\"' && rm -f $remote/app.tar && rmdir $remote"
curl -fsS "https://$host/health" | grep -qx erwebsite-auth
curl -fsS "https://$host/admin/" | grep 'Войти через GitHub' >/dev/null
[[ $(curl -sS -o /dev/null -w '%{http_code}' "https://$host/admin/panel.js") == 401 ]]
gh variable set EDITOR_API_URL --repo "$repo" --body "https://$host"
gh workflow run pages.yml --repo "$repo" --ref main
print 'Сборка запущена. После успешного деплоя откройте https://dmitriiseitsman.github.io/erwebsite/admin/'
