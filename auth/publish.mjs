import {setTimeout as sleep} from 'node:timers/promises'
import {editorial,readRow,permission,Failure,repo,repoId} from './editor.mjs'
import {validate,keyFor} from '../src/model.ts'

const workflow=repo+'/actions/workflows/pages.yml'
const fail=message=>{throw new Failure(409,message)}
const changed=()=>fail('Во время проверки появились новые изменения. Откройте сохранённый черновик, проверьте текст и нажмите «Опубликовать» ещё раз.')
const ref=async(api,name)=>(await api(repo+'/git/ref/heads/'+name)).object.sha
const advance=(api,sha)=>api(repo+'/git/refs/heads/editorial','PATCH',{sha,force:false})

// Compare complete trees, including modes, deletions and submodules. Never rely
// on a paginated or truncated PR file list to authorize a merge.
async function snapshot(api,sha){
  const tree=await api(repo+'/git/trees/'+sha+'?recursive=1')
  if(tree.truncated)fail('Не удалось проверить все файлы.')
  return new Map(tree.tree.filter(f=>f.type!=='tree').map(f=>[f.path,f]))
}
function checkScope(base,next,save,final,removing=false){
  const target='content/'+keyFor(save)+'.json'
  const cover=save.data.cover
  let material=false
  for(const path of new Set([...base.keys(),...next.keys()])){
    const a=base.get(path),b=next.get(path)
    if(a?.sha===b?.sha&&a?.mode===b?.mode&&a?.type===b?.type)continue
    if(removing){
      if(path===target&&a?.mode==='100644'&&a.type==='blob'&&!b){material=true;continue}
      fail('Есть другие неопубликованные изменения. Завершите их публикацию перед удалением.')
    }
    if(b?.mode==='100644'&&b.type==='blob'){
      if(path===target){material=true;continue}
      if(!a&&cover?.startsWith('media-')&&path==='public/images/'+cover+'.webp')continue
    }
    const pending=path.match(/^content\/([a-z]+\/[a-z0-9-]+)\.json$/)
    if(pending&&path!==target)fail('В редакции ждёт другой материал ('+pending[1]+'). Сначала откройте и опубликуйте его либо передайте оба материала на ручную проверку.')
    fail('В редакции есть дополнительные файлы. Откройте «Сравнить ветки» и проверьте состав изменений перед ручным слиянием.')
  }
  if(final&&!material)fail('Материал уже совпадает с main.')
}
// Preserve both histories. Replay only the reviewed file(s) on the current
// main tree and refuse any overlapping edit, deletion or unrelated file.
const equalFile=(a,b)=>a?.sha===b?.sha&&a?.mode===b?.mode&&a?.type===b?.type
async function reconcile(api,save,head,main,base,ancestor,removing){
  if(!ancestor)changed()
  const [before,pending]=await Promise.all([snapshot(api,ancestor),snapshot(api,head)])
  checkScope(before,pending,save,false,removing)
  const target='content/'+keyFor(save)+'.json'
  if(removing&&!equalFile(before.get(target),base.get(target)))changed()
  const changes=[]
  for(const [path,file] of pending){
    if(equalFile(file,before.get(path))||equalFile(file,base.get(path)))continue
    if(!equalFile(before.get(path),base.get(path)))
      fail('Один файл изменён и на сайте, и в редакции. Откройте «Сравнить ветки» и согласуйте версии в GitHub. Черновик сохранён.')
    const {mode,type,sha}=file
    changes.push({path,mode,type,sha})
  }
  const git=(path,body)=>api(repo+'/git/'+path,body?'POST':'GET',body)
  const {tree}=await git('commits/'+main)
  const next=changes.length?await git('trees',{base_tree:tree.sha,tree:changes}):tree
  const commit=await git('commits',{tree:next.sha,parents:[head,main],message:'Sync editorial with main before publishing '+keyFor(save)})
  if(await ref(api,'main')!==main||await ref(api,'editorial')!==head)changed()
  await advance(api,commit.sha)
  return commit.sha
}
async function waitRun(api,event,branch,sha,pause){
  const path=workflow+'/runs?event='+event+'&branch='+branch+'&head_sha='+sha
  const deadline=Date.now()+15*60*1000
  let failures=0
  while(Date.now()<deadline){
    let runs
    try{
      runs=(await api(path)).workflow_runs
      failures=0
    }catch(error){
      if((error.status&&error.status!==502)||++failures>3)throw error
      await pause(failures*4000)
      continue
    }
    const run=runs.find(r=>r.head_sha===sha&&r.event===event&&r.head_branch===branch&&r.head_repository?.id===repoId)
    if(run?.status==='completed'){
      if(run.conclusion!=='success')fail('Сборка завершилась без успеха. Проверьте GitHub Actions.')
      return
    }
    await pause(7000)
  }
  fail('GitHub не подтвердил сборку за 15 минут. Проверьте Actions.')
}
function problemFor(save,removing){
  if(removing&&!['news','events'].includes(save.group))return 'Удалять можно только новости и мероприятия.'
  return validate(save)
}

async function prepareRemoval(api,save,base,main,head){
  const path='content/'+keyFor(save)+'.json'
  const file=base.get(path)
  if(file?.type!=='blob'||file.mode!=='100644')fail('Материал не найден. Обновите страницу.')
  const published=await readRow(api,file)
  if(JSON.stringify(published.data)!==JSON.stringify(save.data))
    fail('Материал изменился. Обновите страницу и проверьте новую версию перед удалением.')
  if(head!==main){
    const pending=await snapshot(api,head)
    checkScope(base,pending,save,false,true)
    if(!pending.has(path))return head // Retry after an interrupted release.
  }
  const git=(path,body)=>api(repo+'/git/'+path,body?'POST':'GET',body)
  const {tree}=await git('commits/'+head)
  const next=await git('trees',{base_tree:tree.sha,tree:[{path,mode:'100644',type:'blob',sha:null}]})
  const commit=await git('commits',{message:'Delete '+keyFor(save)+' via admin',tree:next.sha,parents:[head]})
  if(await ref(api,'main')!==main||await ref(api,'editorial')!==head)changed()
  await advance(api,commit.sha)
  return commit.sha
}

export async function publish(api,save,job,pause=sleep){
  const removing=job.removing===true
  const problem=problemFor(save,removing)
  if(problem)fail(problem)
  job.step=1
  await permission(api)
  await api(workflow)
  const pulls=repo+'/pulls'
  const lookup=pulls+'?state=open&base=main&head=DmitriiSeitsman:editorial'
  const open=await api(lookup)
  const main=await ref(api,'main')
  let head=await ref(api,'editorial')
  const base=await snapshot(api,main)
  const marker=(removing?'ERwebsite · Удаление · ':'ERwebsite · ')+keyFor(save)
  if(open.length&&(open.length!==1||open[0].title!==marker||open[0].head.sha!==head))
    fail('У редакции уже есть открытый запрос. Завершите проверку в GitHub.')
  if(head!==main){
    const {status,merge_base_commit}=await api(repo+'/compare/'+main+'...'+head)
    if(status==='behind'){
      await advance(api,main)
      head=main
    }else if(status==='ahead'){
      if(!removing)checkScope(base,await snapshot(api,head),save,false)
    }else if(status==='diverged'){
      job.message='Синхронизируем редакцию с обновлениями сайта…'
      head=await reconcile(api,save,head,main,base,merge_base_commit?.sha,removing)
    }else changed()
  }
  job.step=2
  job.message=removing?'Готовим удаление…':'Сохраняем материал…'
  const sha=removing?await prepareRemoval(api,save,base,main,head):(await editorial(api,save,head)).sha
  checkScope(base,await snapshot(api,sha),save,true,removing)
  if(await ref(api,'main')!==main||await ref(api,'editorial')!==sha)changed()
  job.step=3
  job.message='Готовим проверку сайта…'
  let pr=open[0]
  if(!pr){
    try{pr=await api(pulls,'POST',{base:'main',head:'editorial',title:marker})}
    catch(error){
      // A dropped response can hide a successful create. Never blindly repeat a write.
      if(error.status&&error.status!==502)throw error
      const matches=await api(lookup)
      if(matches.length!==1||matches[0].title!==marker||matches[0].head.sha!==sha||
        matches[0].head.repo?.id!==repoId||matches[0].base.sha!==main)throw error
      pr=matches[0]
    }
  }
  job.pr=pr.number
  job.message='Проверяем сборку сайта…'
  await waitRun(api,'pull_request','editorial',sha,pause)
  await permission(api)
  const path=pulls+'/'+pr.number
  const current=await api(path)
  if(current.state!=='open'||current.draft||current.head.repo?.id!==repoId||current.head.ref!=='editorial'||
    current.head.sha!==sha||current.base.ref!=='main'||current.base.sha!==main||current.base.repo?.id!==repoId||
    await ref(api,'main')!==main||await ref(api,'editorial')!==sha)changed()
  job.step=4
  job.message='Применяем проверенные изменения…'
  job.merging=true
  const result=await api(path+'/merge','PUT',{sha,merge_method:'merge'})
  if(!result.merged||!result.sha)fail('GitHub не подтвердил слияние.')
  job.merged=true
  job.step=5
  job.message='Обновляем страницы сайта…'
  let synced=false
  try{
    if(await ref(api,'editorial')===sha){await advance(api,result.sha);synced=true}
  }catch{/* No forced updates if another editor saved a change. */}
  await waitRun(api,'push','main',result.sha,pause)
  job.success=true
  job.message=removing?'Материал удалён с сайта.':'Опубликовано на сайте.'
  if(!synced)console.warn('publication: editorial sync deferred')
}

let running=false
export function start(api,save,session,removing=false){
  if(running)fail('Уже идёт публикация. Дождитесь её завершения.')
  if(session.end&&session.end-Date.now()<15*60*1000)
    fail('До окончания сессии меньше 15 минут. Выйдите и войдите снова.')
  const problem=problemFor(save,removing)
  if(problem)throw new Failure(400,problem)
  const job=session.job={removing,step:1,title:save.data.title.slice(0,120),key:keyFor(save),active:true,message:'Проверяем изменения…'}
  running=true
  publish(api,save,job).catch(error=>{
    const code=crypto.randomUUID().slice(0,8).toUpperCase()
    console.error('publication',JSON.stringify({code,step:job.step,status:error.http||error.status,
      operation:error.operation,required:error.required,pr:job.pr,reason:error instanceof Failure?error.message:'network'}))
    job.code=code
    if(job.merged)job.message='Изменения приняты. Обновление сайта пока не подтверждено. Повторно отправлять материал не нужно.'
    else if(job.merging)job.message='Результат публикации пока неизвестен. Проверьте сайт или передайте код администратору.'
    else if(error.status===403)job.message='Сервису не хватает доступа для публикации. Черновик сохранён. Передайте код администратору.'
    else if(error.status===401)job.message='Сессия истекла. Войдите снова и откройте черновик.'
    else if(error.status===429)job.message=error.message
    else if(error.message?.includes('совпадает с main'))job.message='Этот материал уже сохранён в той же версии. Проверьте сайт.'
    else if(error.message?.includes('Один файл'))job.message='Текст изменили одновременно. Черновик сохранён. Передайте код администратору для сверки.'
    else if(error.status===409&&job.step<=2&&!/GitHub|ветки|слияние|запрос/.test(error.message))job.message=error.message
    else if(job.step===3)job.message='Проверку сайта завершить не удалось. Черновик сохранён. Передайте код администратору.'
    else job.message='Публикация прервана. Черновик сохранён. Если ошибка повторится, передайте код администратору.'
    if(removing&&!job.merging){
      job.message=error.status===409&&job.step<=2&&!/GitHub|ветк|черновик|слияние/i.test(error.message)
        ?error.message:'Удаление не завершено. Обновите страницу и повторите удаление. Если ошибка повторится, передайте код администратору.'
    }
    job.retry=!job.merging&&[429,502,undefined].includes(error.status)
  }).finally(()=>{job.active=false;running=false})
  return {job}
}
