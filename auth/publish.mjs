import {setTimeout as sleep} from 'node:timers/promises'
import {editorial,permission,Failure,repo,repoId} from './editor.mjs'
import {validate,keyFor} from '../src/model.ts'

const workflow=repo+'/actions/workflows/pages.yml'
const fail=message=>{throw new Failure(409,message)}
const changed=()=>fail('Ветки изменились. Обновите редактор и сверьте версии.')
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
    fail('В editorial есть другие изменения. Сначала завершите их проверку в GitHub.')
  }
  if(final&&!material)fail('Материал уже совпадает с main.')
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
  if(head!==main){
    const {status}=await api(repo+'/compare/'+main+'...'+head)
    if(status==='behind'){
      await advance(api,main)
      head=main
    }else if(status==='ahead')checkScope(base,await snapshot(api,head),save,false)
    else changed()
  }
  const marker='ERwebsite · '+keyFor(save)
  if(open.length&&(open.length!==1||open[0].title!==marker||open[0].head.sha!==head))
    fail('У editorial уже есть открытый запрос. Завершите проверку в GitHub.')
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
