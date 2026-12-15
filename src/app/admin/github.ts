export const site='https://dmitriiseitsman.github.io/erwebsite/'
export const local=location.hostname==='127.0.0.1'&&location.port==='4186'
export function closePanel(){
  window.onbeforeunload=null
  document.body.replaceChildren()
  location.replace('/admin/')
}
export async function request(path:string,body:object={}){
  const res=await fetch(path,{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',
    headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
  if(res.status===401||res.status===403){closePanel();throw Error('Сессия истекла')}
  const data=await res.json()
  if(!res.ok)throw Error(data.error||'Не удалось выполнить запрос.')
  return data
}
