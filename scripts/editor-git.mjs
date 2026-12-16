import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtempSync, rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {isDeepStrictEqual} from 'node:util'
import sharp from 'sharp'
import {checkReferences,validate,keyFor,sections} from '../src/model.ts'

export class Invalid extends Error {}
function git(args,input,env=process.env) {
  return execFileSync('git',args,{input,env,timeout:45000,maxBuffer:16000000,stdio:['pipe','pipe','pipe']})
}
export function load(){
  git(['fetch','--quiet','origin','refs/heads/editorial:refs/remotes/origin/editorial'])
  const head=git(['rev-parse','refs/remotes/origin/editorial']).toString().trim()
  const rows=[], images={}
  for(const path of git(['ls-tree','-r','--name-only',head,'content','public/images']).toString().split('\n')){
    const match=path.match(/^content\/([a-z]+)\/([a-z0-9-]+)\.json$/)
    if(match&&Object.hasOwn(sections,match[1])){
      const row={group:match[1],data:JSON.parse(git(['show',head+':'+path]))}
      if(validate(row)||row.data.slug!==match[2])throw new Invalid('Ошибка в '+path)
      rows.push(row)
    }
    const pic=path.match(/^public\/images\/(media-[a-f0-9]{24})\.webp$/)
    if(pic&&!Object.hasOwn(images,pic[1])) images[pic[1]]='data:image/webp;base64,'+git(['show',head+':'+path]).toString('base64')
  }
  return {head,rows,images}
}
export async function publish(state,save){
  const error=validate(save)||checkReferences(save.data,path=>
    state.rows.some(row=>'content/'+keyFor(row)+'.json'===path)||
    Object.keys(state.images).some(id=>'public/images/'+id+'.webp'===path))
  if(error)throw new Invalid(error)
  const key=keyFor(save)
  const previous=state.rows.find(r=>keyFor(r)===key)
  if(!isDeepStrictEqual(previous?.data,save.base))throw new Invalid('Материал уже изменился в editorial. Сохраните черновик и сверьтесь с актуальной версией.')
  const dir=mkdtempSync(join(tmpdir(),'er-index-'))
  const env={...process.env,GIT_INDEX_FILE:join(dir,'index')}
  function add(path,bytes){
    const sha=git(['hash-object','-w','--stdin'],bytes).toString().trim()
    git(['update-index','--add','--cacheinfo','100644',sha,path],undefined,env)
  }
  try{
    git(['read-tree',state.head],undefined,env)
    const cover=save.data.cover
    if(save.photo){
      const id='media-'+createHash('sha256').update(save.photo).digest('hex').slice(0,24)
      if(id!==cover||!save.photo.startsWith('data:image/webp;base64,'))throw new Invalid('Проверьте фото')
      const img=sharp(Buffer.from(save.photo.split(',')[1],'base64'),{limitInputPixels:1920*1920})
      if((await img.metadata()).format!=='webp')throw new Invalid('Неизвестный формат')
      const bytes=await img.webp({quality:85}).toBuffer()
      add('public/images/'+id+'.webp',bytes)
      state.images[id]='data:image/webp;base64,'+bytes.toString('base64')
    }else if(cover?.startsWith('media-')&&!state.images[cover])throw new Invalid('Нет обложки')
    add('content/'+key+'.json',JSON.stringify(save.data,null,2)+'\n')
    const tree=git(['write-tree'],undefined,env).toString().trim()
    if(tree===git(['rev-parse',state.head+'^{tree}']).toString().trim())throw new Invalid('Изменений нет.')
    const next=git(['-c','user.name=ERwebsite Editor','-c','user.email=189963195+DmitriiSeitsman@users.noreply.github.com','commit-tree',tree,'-p',state.head,'-m','Update '+key+' via local editor']).toString().trim()
    git(['push','origin',next+':refs/heads/editorial'])
    state.rows=state.rows.filter(r=>keyFor(r)!==key).concat({group:save.group,data:save.data})
    state.head=next
  }finally{rmSync(dir,{recursive:true,force:true})}
}
