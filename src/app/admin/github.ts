const origin='https://dmitriiseitsman.github.io'
const service=process.env.NEXT_PUBLIC_EDITOR_API
const pending='erwebsite:github:pending'
export const enabled=Boolean(service)
export class LoginError extends Error {}
export async function request(path:string,session='',save?:unknown){
  const res=await fetch(service+path,{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',
    headers:{'Content-Type':'application/json',...(session?{Authorization:'Bearer '+session}:{})},
    body:JSON.stringify(save??{})}).catch(()=>{throw Error('Сервис входа недоступен. Проверьте соединение и повторите попытку.')})
  const data=await res.json()
  if(res.status===401||res.status===403)throw new LoginError(data.error||'Войдите снова.')
  if(!res.ok)throw Error(data.error||'Не удалось выполнить запрос.')
  return data
}
export async function startLogin(){
  if(location.origin!==origin)throw Error('Для входа откройте редакцию на GitHub Pages.')
  const {state,ticket,url}=await request('/login')
  const target=new URL(url)
  if(target.origin!=='https://github.com'||target.pathname!=='/login/oauth/authorize'||target.searchParams.get('state')!==state)throw Error('Неверный адрес входа.')
  sessionStorage.setItem(pending,JSON.stringify({state,ticket}))
  location.assign(target.href)
}
export async function finishLogin(){
  const params=new URLSearchParams(location.search)
  history.replaceState(null,'',location.pathname)
  const data=JSON.parse(sessionStorage.getItem(pending)||'null')
  sessionStorage.removeItem(pending)
  if(!data?.state||params.get('state')!==data.state)throw Error('Не удалось подтвердить запрос. Начните вход заново.')
  const code=params.get('code')
  if(!code||params.has('error'))throw Error('Вход через GitHub отменён.')
  return request('/exchange','',{...data,code})
}
