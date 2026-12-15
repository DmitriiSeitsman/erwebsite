import {createRoot} from 'react-dom/client'
import Dashboard from '../src/app/admin/dashboard'
import {local,request,closePanel} from '../src/app/admin/github'
import '../src/app/styles.css'
import '../src/app/admin/admin.css'

const root=document.getElementById('panel')!
async function mount(){
  if(local){
    const records=await (await fetch('/erwebsite/admin/records.json')).json()
    createRoot(root).render(<Dashboard {...records}/>)
    return
  }
  window.addEventListener('pageshow',event=>{if(event.persisted)closePanel()})
  window.addEventListener('pagehide',()=>{document.documentElement.hidden=true})
  const data=await request('/editor')
  const channel=new BroadcastChannel('editor-access')
  channel.onmessage=()=>closePanel()
  document.addEventListener('visibilitychange',async()=>{
    if(!document.hidden){
      try{if((await request('/session')).id!==data.id)closePanel()}catch{closePanel()}
    }
  })
  setTimeout(closePanel,Math.max(0,data.ttl*1000))
  createRoot(root).render(<Dashboard published={data.published} photos={[]} initial={data}/>)
}
mount().catch(()=>{root.textContent='Не удалось загрузить редакцию. Обновите страницу для повторной попытки.'})
