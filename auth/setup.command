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
sshcmd=(ssh -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes -o ConnectTimeout=10 -i "$key")
gh api "repos/$repo" --jq '.permissions.admin' | grep -qx true
git fetch "https://github.com/$repo.git" refs/heads/main
sha=$(git rev-parse FETCH_HEAD)
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
git archive --format=tar "$sha" auth src/model.ts > "$work/app.tar"
hash=$(shasum -a 256 "$work/app.tar" | cut -d' ' -f1)
remote=$("$sshcmd[@]" "$target" 'set -e; dir=$(mktemp -d /tmp/erwebsite.XXXXXXXXXX); cat > "$dir/app.tar"; echo "$dir"' < "$work/app.tar")
[[ "$remote" =~ '^/tmp/erwebsite\.[A-Za-z0-9]+$' ]] || exit 1
if "$sshcmd[@]" "$target" 'test ! -e /opt/erwebsite-auth/host'; then
  print 'Создайте GitHub App. Только Contents → Read and write. Install App → Only select repositories → erwebsite. Затем General → Generate a new client secret.'
  open 'https://github.com/settings/apps/new?name=ERwebsite-SPb-1495463117&url=https%3A%2F%2Fdmitriiseitsman.github.io%2Ferwebsite%2F&callback_urls%5B%5D=https%3A%2F%2Fdmitriiseitsman.github.io%2Ferwebsite%2Fadmin%2F&public=false&webhook_active=false&contents=write'
fi
"$sshcmd[@]" -t "$target" "sudo bash -ec 'dir=\$(mktemp -d); cd \"\$dir\"; cp $remote/app.tar .; echo \"$hash  app.tar\" | sha256sum --check; tar --no-same-owner -xf app.tar; bash auth/deploy.sh $host $sha; cd /; rm -rf -- \"\$dir\"' && rm -f $remote/app.tar && rmdir $remote"
curl -fsS "https://$host/health" | grep -qx erwebsite-auth
curl -fsS -H 'Origin: https://dmitriiseitsman.github.io' -H 'Content-Type: application/json' -d '{}' "https://$host/login" |
  node -e 'const a=JSON.parse(require("fs").readFileSync(0,"utf8"));const u=new URL(a.url); if(!a.ticket||!a.state||u.origin!=="https://github.com"||u.searchParams.get("state")!==a.state)process.exit(1)'
gh variable set EDITOR_API_URL --repo "$repo" --body "https://$host"
gh workflow run pages.yml --repo "$repo" --ref main
print 'Сборка запущена. После успешного деплоя откройте https://dmitriiseitsman.github.io/erwebsite/admin/'
