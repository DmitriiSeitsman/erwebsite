import {existsSync,readFileSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {byOrder,checkReferences,validate,type Group,type Entry} from './model'

export function getRecords(group:Group):Entry[]{
  const dir=join(process.cwd(),'content',group)
  if(!existsSync(dir))return []
  const records=readdirSync(dir).filter(f=>f.endsWith('.json')).sort().map(f=>{
    const data:Entry=JSON.parse(readFileSync(join(dir,f),'utf8'))
    const error=validate({group,data})||checkReferences(data,existsSync)
    if(error || f!==data.slug+'.json')throw Error(group+'/'+f+' '+(error||'Проверьте адрес'))
    if(data.cover?.startsWith('media-')&&!existsSync('public/images/'+data.cover+'.webp'))throw Error('Нет изображения '+data.cover)
    return data
  })
  return group==='directions'||group==='team'?records.sort(byOrder):records
}
export function settings(slug:'home'|'contacts'){
  const item=getRecords('settings').find(d=>d.slug===slug)
  if(!item) throw Error('Нет настроек '+slug)
  return item
}
