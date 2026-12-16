import {setTimeout as sleep} from 'node:timers/promises'
import {editorial,permission,Failure,repo,repoId} from './editor.mjs'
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
function checkScope(base,next,save,final){
  const target='content/'+keyFor(save)+'.json'
  const cover=save.data.cover
  let material=false
  for(const path of new Set([...base.keys(),...next.keys()])){
    const a=base.get(path),b=next.get(path)
    if(a?.sha===b?.sha&&a?.mode===b?.mode&&a?.type===b?.type)continue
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
async function reconcile(api,save,head,main,base,ancestor){
  if(!ancestor)changed()
  const [before,pending]=await Promise.all([snapshot(api,ancestor),snapshot(api,head)])
  checkScope(before,pending,save,false)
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
  while(Date.now()<deadline){
    const {workflow_runs:runs}=await api(path)
    const run=runs.find(r=>r.head_sha===sha&&r.event===event&&r.head_branch===branch&&r.head_repository?.id===repoId)
    if(run?.status==='completed'){
      if(run.conclusion!=='success')fail('Сборка завершилась без успеха. Проверьте GitHub Actions.')
      return
    }
    await pause(7000)
  }
  fail('GitHub не подтвердил сборку за 15 минут. Проверьте Actions.')
}
export async function publish(api,save,job,pause=sleep){
  const problem=validate(save)
  if(problem)fail(problem)
  await permission(api)
  await api(workflow)
  const pulls=repo+'/pulls'
  const open=await api(pulls+'?state=open&base=main&head=DmitriiSeitsman:editorial')
  const main=await ref(api,'main')
  let head=await ref(api,'editorial')
  const base=await snapshot(api,main)
  const marker='ERwebsite · '+keyFor(save)
  if(open.length&&(open.length!==1||open[0].title!==marker||open[0].head.sha!==head))
    fail('У редакции уже есть открытый запрос. Завершите проверку в GitHub.')
  if(head!==main){
    const {status,merge_base_commit}=await api(repo+'/compare/'+main+'...'+head)
    if(status==='behind'){
      await advance(api,main)
      head=main
    }else if(status==='ahead')checkScope(base,await snapshot(api,head),save,false)
    else if(status==='diverged'){
      job.message='Синхронизируем редакцию с обновлениями сайта…'
      head=await reconcile(api,save,head,main,base,merge_base_commit?.sha)
    }else changed()
  }
  job.message='Сохраняем материал в редакции…'
  const {sha}=await editorial(api,save,head)
  checkScope(base,await snapshot(api,sha),save,true)
  if(await ref(api,'main')!==main||await ref(api,'editorial')!==sha)changed()
  const pr=open[0]||await api(pulls,'POST',{base:'main',head:'editorial',title:marker})
  job.pr=pr.number
  job.message='Проверяем сборку сайта…'
  await waitRun(api,'pull_request','editorial',sha,pause)
  await permission(api)
  const path=pulls+'/'+pr.number
  const current=await api(path)
  if(current.state!=='open'||current.draft||current.head.repo?.id!==repoId||current.head.ref!=='editorial'||
    current.head.sha!==sha||current.base.ref!=='main'||current.base.sha!==main||current.base.repo?.id!==repoId||
    await ref(api,'main')!==main||await ref(api,'editorial')!==sha)changed()
  job.message='Переносим проверенный материал в main…'
  job.merging=true
  const result=await api(path+'/merge','PUT',{sha,merge_method:'merge'})
  if(!result.merged||!result.sha)fail('GitHub не подтвердил слияние.')
  job.merged=true
  job.message='Обновляем сайт на GitHub Pages…'
  let synced=false
  try{
    if(await ref(api,'editorial')===sha){await advance(api,result.sha);synced=true}
  }catch{/* No forced updates if another editor saved a change. */}
  await waitRun(api,'push','main',result.sha,pause)
  job.success=true
  job.message='Опубликовано на сайте.'+(synced?'':' Проверьте синхронизацию editorial.')
}

let running=false
export function start(api,save,session){
  if(running)fail('Уже идёт публикация. Дождитесь её завершения.')
  if(session.end&&session.end-Date.now()<15*60*1000)
    fail('До окончания сессии меньше 15 минут. Выйдите и войдите снова. Черновик сохранён.')
  const problem=validate(save)
  if(problem)throw new Failure(400,problem)
  const job=session.job={key:keyFor(save),active:true,message:'Проверяем изменения…'}
  running=true
  publish(api,save,job).catch(error=>{
    const reason=error.status===403?'Проверьте доступ GitHub App к Actions, Contents и Pull requests.':
      error instanceof Failure?error.message:'Ошибка связи с GitHub.'
    job.message=(job.merged?'Материал в main. Публикация Pages не подтверждена. ':
      job.merging?'Проверьте результат слияния в GitHub. ':'')+reason
  }).finally(()=>{job.active=false;running=false})
  return {job}
}
