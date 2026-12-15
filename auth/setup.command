#!/bin/zsh -f
set -eu
set -o pipefail
cd "${0:A:h}/.."
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
export WRANGLER_SEND_METRICS=false
repo=DmitriiSeitsman/erwebsite
wrangler=(npx --yes wrangler@4.173.1)
gh auth status >/dev/null
gh api "repos/$repo" --jq '.permissions.admin' | grep -qx true || exit 1
print 'Войдите в Cloudflare и выберите аккаунт для erwebsite-editor.'
"$wrangler[@]" login
print 'Создайте GitHub App. Разрешите Contents → Read and write только для erwebsite при установке.'
open 'https://github.com/settings/apps/new?name=ERwebsite-SPb-1495463117&url=https%3A%2F%2Fdmitriiseitsman.github.io%2Ferwebsite%2F&callback_urls%5B%5D=https%3A%2F%2Fdmitriiseitsman.github.io%2Ferwebsite%2Fadmin%2F&public=false&webhook_active=false&contents=write'
print 'Установите приложение через Install App. Затем в General создайте Client secret.'
read -r 'app_id?Client ID (не App ID) > '
[[ "$app_id" == (Iv1.|Ov23li|Iv23li)* && "$app_id" != *[^a-zA-Z0-9.]* ]] || { print 'Проверьте Client ID'; exit 1; }
print 'Сейчас будет опубликован обработчик erwebsite-editor. Если имя уже используется другим проектом, прервите выполнение.'
"$wrangler[@]" deploy --config auth/wrangler.toml
read -r 'endpoint?Скопируйте адрес https://erwebsite-editor.…workers.dev из вывода выше > '
endpoint=${endpoint%/}
[[ "$endpoint" =~ '^https://erwebsite-editor\.[a-z0-9-]+\.workers\.dev$' ]] || { print 'Проверьте URL'; exit 1; }
read -rs 'secret?Client secret (ввод скрыт) > '
print
[[ "$secret" =~ '^[a-zA-Z0-9_-]{32,128}$' ]] || { print 'Проверьте Client secret'; exit 1; }
key=$(openssl rand -base64 32)
printf '{"CLIENT_ID":"%s","CLIENT_SECRET":"%s","SESSION_KEY":"%s"}' "$app_id" "$secret" "$key" | "$wrangler[@]" secret bulk --config auth/wrangler.toml
unset secret key
curl --retry 5 --retry-all-errors --retry-delay 4 -fsS --max-time 20 -H 'Origin: https://dmitriiseitsman.github.io' -H 'Content-Type: application/json' -d '{}' "$endpoint/login" |
  node -e 'const a=JSON.parse(require("fs").readFileSync(0,"utf8"));const u=new URL(a.url); if(!a.ticket||!a.state||u.origin!=="https://github.com"||u.searchParams.get("client_id")!==process.argv[1])process.exit(1)' "$app_id"
gh variable set EDITOR_API_URL --repo "$repo" --body "$endpoint"
gh workflow run pages.yml --repo "$repo" --ref main
print 'Сборка запущена. После успешного деплоя откройте https://dmitriiseitsman.github.io/erwebsite/admin/'
