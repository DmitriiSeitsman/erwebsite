import {sections,checkReferences,validate,keyFor} from '../src/model.ts'
export const repo='/repos/DmitriiSeitsman/erwebsite'
export const repoId=1495463117
export class Failure extends Error {
  constructor(status,message){super(message);this.status=status}
}
export const denied=()=>new Failure(403,'Нужны права записи в erwebsite и установленное приложение GitHub.')
const conflict=()=>new Failure(409,'Версия в редакции обновилась. Откройте черновик и сравните текст с текущей версией.')
const encode=text=>btoa(Array.from(new TextEncoder().encode(text),n=>String.fromCharCode(n)).join(''))
export function github(token){
  return async(path,method='GET',body)=>{
    const res=await fetch('https://api.github.com'+path,{
      signal:AbortSignal.timeout(20000),method,headers:{Authorization:'Bearer '+token,'User-Agent':'erwebsite-editor',Accept:'application/vnd.github+json','Content-Type':'application/json'},
      redirect:'error',body:body?JSON.stringify(body):undefined
    })
    if(res.status===401)throw new Failure(401,'Сессия истекла. Войдите снова.')
    if([403,404,429].includes(res.status)){
      const limited=res.status===429||res.headers.get('x-ratelimit-remaining')==='0'||res.headers.has('retry-after')
      const error=limited?new Failure(429,'Слишком много запросов. Повторите через несколько минут.'):denied()
      error.operation=method+' '+path.slice(repo.length).split('?')[0]
      error.http=res.status
      error.required=res.headers.get('x-accepted-github-permissions')||''
      throw error
    }
    if([405,409,422].includes(res.status)){
      if(path.endsWith('/pulls'))throw new Failure(409,'GitHub не создал запрос на публикацию. Проверьте открытые запросы и изменения в редакции.')
      if(path.endsWith('/merge'))throw new Failure(409,'GitHub отклонил слияние. Откройте PR и проверьте обязательные проверки.')
      if(path.includes('/git/refs/'))throw conflict()
      throw new Failure(409,'GitHub отклонил операцию ('+res.status+'). Проверьте изменения через «Сравнить ветки».')
    }
    if(!res.ok)throw new Failure(502,'GitHub временно недоступен.')
    return res.json()
  }
}
export async function permission(api){
  const info=await api(repo)
  if(info.id!==repoId||info.permissions?.push!==true)throw denied()
}
const contentPath=/^content\/([a-z]+)\/([a-z0-9-]+)\.json$/
const imagePath=/^public\/images\/(media-[a-f0-9]{24})\.webp$/
export async function readRow(api,file){
  const [,group,slug]=file.path.match(contentPath)
  const blob=await api(repo+'/git/blobs/'+file.sha)
  const data=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(blob.content),c=>c.charCodeAt(0))))
  if(data.slug!==slug||validate({group,data}))throw conflict()
  return {group,data}
}
export async function editorial(api,save,expected){
  await permission(api)
  const git=(path,method,body)=>api(repo+'/git/'+path,method,body)
  const head=(await git('ref/heads/editorial')).object.sha
  if(expected&&expected!==head)throw conflict()
  const base=(await git('commits/'+head)).tree.sha
  const tree=await git('trees/'+base+'?recursive=1')
  if(tree.truncated)throw conflict()
  const files=tree.tree.filter(f=>f.type==='blob'&&f.mode==='100644')
  const rows=files.filter(f=>Object.hasOwn(sections,f.path.match(contentPath)?.[1]||''))
  const images={}
  for(const file of files){
    const id=file.path.match(imagePath)?.[1]
    if(id)images[id]='https://raw.githubusercontent.com/DmitriiSeitsman/erwebsite/'+head+'/'+file.path
  }
  if(!save){
    const result=[]
    for(let i=0;i<rows.length;i+=5)result.push(...await Promise.all(rows.slice(i,i+5).map(f=>readRow(api,f))))
    const main=(await git('ref/heads/main')).object.sha
    if(main===head)return {rows:result,images,published:result}
    const snapshot=await git('trees/'+main+'?recursive=1')
    if(snapshot.truncated)throw conflict()
    const published=[]
    for(const file of snapshot.tree.filter(f=>f.type==='blob'&&Object.hasOwn(sections,f.path.match(contentPath)?.[1]||''))){
      const i=rows.findIndex(r=>r.path===file.path&&r.sha===file.sha)
      published.push(i<0?await readRow(api,file):result[i])
    }
    return {rows:result,images,published}
  }
  const problem=validate(save)||checkReferences(save.data,path=>files.some(f=>f.path===path))
  if(problem)throw new Failure(400,problem)
  const path='content/'+keyFor(save)+'.json'
  const old=rows.find(f=>f.path===path)
  const prior=old?(await readRow(api,old)).data:undefined
  if(expected&&prior&&JSON.stringify(prior)===JSON.stringify(save.data))return {sha:head}
  if(JSON.stringify(prior)!==JSON.stringify(save.base))throw conflict()
  if(JSON.stringify(prior)===JSON.stringify(save.data))throw new Failure(400,'Изменений нет.')
  const changes=[]
  async function add(path,content){
    const {sha}=await git('blobs','POST',{encoding:'base64',content})
    changes.push({path,mode:'100644',type:'blob',sha})
  }
  const cover=save.data.cover
  if(save.photo){
    const bad=new Failure(400,'Проверьте формат и размер обложки.')
    if(typeof save.photo!=='string'||save.photo.length>1100000||!save.photo.startsWith('data:image/webp;base64,'))throw bad
    const bytes=save.photo.slice(23)
    let raw
    try{raw=atob(bytes)}catch{throw bad}
    const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(save.photo))
    const id='media-'+Array.from(new Uint8Array(digest).slice(0,12),b=>b.toString(16).padStart(2,'0')).join('')
    if(id!==cover||!/^RIFF[\s\S]{4}WEBPVP8[ LX]/.test(raw))throw bad
    if(!images[id])await add('public/images/'+id+'.webp',bytes)
  }else if(cover?.startsWith('media-')&&!images[cover])throw new Failure(400,'Обложка не найдена.')
  await add(path,encode(JSON.stringify(save.data,null,2)+'\n'))
  const next=await git('trees','POST',{base_tree:base,tree:changes})
  const commit=await git('commits','POST',{message:'Update '+keyFor(save)+' via admin',tree:next.sha,parents:[head]})
  await git('refs/heads/editorial','PATCH',{sha:commit.sha,force:false})
  return {saved:true,sha:commit.sha}
}
