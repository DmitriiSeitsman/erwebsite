'use client'
import {Calendar,periodName} from '../calendar'
import {useEffect,useRef,useState} from 'react'

import {LogOut,Send,LoaderCircle,CircleAlert} from 'lucide-react'
import {request,site,closePanel} from './github'
import {LayoutGrid,House,Newspaper,CalendarDays,Layers,Users,MapPin,Image as Picture,FileText,Settings,ExternalLink,Search,Plus,ChevronDown,ArrowRight,Pencil,Clock,Menu,X,Ellipsis,FilePenLine,Eye,Save,Download,GitPullRequest,ArrowLeft,Trash2,Check,LockKeyhole} from 'lucide-react'
import {Mark} from '../art'
import {Skyline} from '../skyline'
const imageUrl=(name:string)=>site+'images/'+(/^[012]$/.test(name)?'photo'+name:name)+'.webp'
import {type Entry,type Row,type Group,sections,byOrder,galleryIds,validate,keyFor,moscowDate,dateLabel,eventTime} from '../../model'

const tabs=[
  ['overview','Обзор',LayoutGrid],['home','Главная страница',House],['news','Новости',Newspaper],
  ['events','Мероприятия',CalendarDays],['directions','Направления',Layers],['team','Руководство',Users],
  ['districts','Районы',MapPin],['media','Медиатека',Picture],['documents','Документы',FileText],
  ['drafts','Черновики',FilePenLine],['settings','Настройки',Settings]
] as const
type Tab=typeof tabs[number][0] | 'all'
type Publication={removing?:boolean;key:string;title?:string;step?:number;retry?:boolean;code?:string;active:boolean;message:string;pr?:number;success?:boolean;merged?:boolean}
type Draft=Row & {base?:Entry; photo?:string}

const repo='https://github.com/DmitriiSeitsman/erwebsite'
const names:Record<string,string>={'0':'Форум','1':'Волонтёры','2':'Прогулка',neva:'Нева'}
const fmt=(n:Entry)=>n.date?dateLabel(n.date):'Без даты'
const byDate=(a:Row,b:Row)=>(b.data.date||'').localeCompare(a.data.date||'')
const same=(a?:Entry,b?:Entry)=>JSON.stringify(a)===JSON.stringify(b)

const stages=['Подготовка','Сохранение','Проверка','Публикация','Обновление']
function Progress({job,close,retry}:{job:Publication;close:()=>void;retry?:()=>void}){
  const step=job.success?5:job.step||1
  const completed=job.success?5:step-1
  return <section className={'release '+(job.active?'working':job.success?'finished':'interrupted')} aria-label="Публикация">
    <div className="releaseTop">
      <span className="releaseIcon" aria-hidden="true">{job.active?<LoaderCircle/>:job.success?<Check/>:<CircleAlert/>}</span>
      <div role="status"><strong>{job.message}</strong>
        <small>{job.title}{job.code&&' · Код '+job.code}</small></div>
      {job.active?<b>{step} из 5</b>:<>
        {(job.success||job.merged)&&<a href={site} target="_blank" rel="noopener">Открыть сайт <ExternalLink/></a>}
        {job.retry&&retry&&<button onClick={retry}>Повторить</button>}
        <button aria-label="Закрыть сообщение" onClick={close}><X/></button></>}
    </div>
    <div className="releaseTrack" role="progressbar" aria-label="Завершено этапов" aria-valuenow={completed} aria-valuemin={0} aria-valuemax={5}>
      {stages.map((label,i)=><div key={label} className={i<completed?'passed':i===step-1?'now':''}>
        <i/>{label}</div>)}
    </div>
  </section>
}

export default function Dashboard({published:original,photos,initial}:{published:Row[];photos:string[];initial?:{job?:Publication;login:string;id:string;rows:Row[];images:Record<string,string>}}){
  const user=initial?.login
  const [published,setPublished]=useState(original)
  const [job,setJob]=useState(initial?.job)
  const [sending,setSending]=useState(false)
  const storeKey='erwebsite:editor:v1'+(user?':'+initial!.id:'')
  const [period,selectPeriod]=useState('')
  const [tab,setTab]=useState<Tab>('overview')
  const [menu,setMenu]=useState(false)
  const [q,setQ]=useState('')
  const [drafts,setDrafts]=useState<Draft[]>([])
  const [queue,setQueue]=useState<Row[]>([])
  const [edit,setEdit]=useState<Draft|null>(null)
  const [preview,setPreview]=useState(false)
  const [notice,setNotice]=useState('')
  const [now,setNow]=useState(0)
  const [working,setBusy]=useState(false)
  const busy=working||sending||!!job?.active
  const [connected,setConnected]=useState(!!initial)
  const [transfer,setTransfer]=useState(false)
  const [images,setImages]=useState<Record<string,string>>(initial?.images||{})
  const removal=useRef<HTMLDialogElement>(null)
  const picker=useRef<HTMLDialogElement>(null)
  const token=useRef('')
  const savedKey=useRef('')
  const [dirty,setDirty]=useState(false)
  const media=['0','1','2','neva',...new Set([...photos,...Object.keys(images)])]
  const source=(id?:string)=>images[id||'']||imageUrl(id||'neva')
  const find=(r:Row,list:Row[])=>list.find(x=>keyFor(x)===keyFor(r))

  useEffect(()=>{
    setNow(Date.now())
    try{
      const list:Draft[]=JSON.parse(localStorage.getItem(storeKey)||'[]')
      if(initial?.job?.success){
        const key=initial.job.key
        const current=published.find(r=>keyFor(r)===key)
        const kept=list.filter(r=>keyFor(r)!==key||!same(r.data,current?.data))
        if(kept.length!==list.length)persist(kept)
        else setDrafts(list)
      }else setDrafts(list)
    }catch{setNotice('Не удалось прочитать локальные черновики.')}
    if(initial){
      setQueue(initial.rows.filter(r=>!same(find(r,published)?.data,r.data)))
    }else if(location.hostname==='127.0.0.1' && location.port==='4186'){
      token.current=location.hash.slice(1)||sessionStorage.getItem('editor-session')||''
      if(token.current){
        sessionStorage.setItem('editor-session',token.current)
        history.replaceState(null,'',location.pathname)
        sync()
      }
    }
  },[])
  useEffect(()=>{
    if(!dirty)return
    const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue=true}
    window.onbeforeunload=warn
    return ()=>{window.onbeforeunload=null}
  },[dirty])

  async function removePublished(){
    removal.current?.close()
    if(!removable||busy||dirty||pendingOther||outdated)return
    setSending(true);setTransfer(false);setNotice('');setJob(undefined)
    window.scrollTo(0,0)
    try{setJob((await request('/publish',{remove:removable})).job)}
    catch(e){setNotice(e instanceof Error?e.message:'Обновите страницу для проверки статуса.')}
    finally{setSending(false)}
  }
  async function publish(){
    if(!edit||busy)return
    const problem=validate(edit)
    if(problem){setNotice(problem);window.scrollTo(0,0);return}
    const other=find(edit,drafts)
    if(other&&savedKey.current!==keyFor(edit)&&!same(other.data,edit.data)){
      setNotice('Этот адрес занят черновиком. Выберите другой адрес.');return
    }
    if(!persist([edit,...drafts.filter(r=>keyFor(r)!==keyFor(edit))]))return
    savedKey.current=keyFor(edit)
    setSending(true);setTransfer(false);setNotice('');setDirty(false);setJob(undefined)
    window.scrollTo(0,0)
    try{setJob((await request('/publish',{save:edit})).job)}
    catch(e){setNotice(e instanceof Error?e.message:'Обновите страницу для проверки статуса.')}
    finally{setSending(false)}
  }
  useEffect(()=>{
    if(!job?.active)return
    let stopped=false,timer:number
    async function poll(){
      let current:Publication|undefined
      try{
        current=(await request('/session')).job
        if(stopped)return
        if(!current){setJob(undefined);setNotice('Обновите страницу для проверки статуса.');return}
        if(!current.active){
          const key=current.key
          const fresh=await request('/editor')
          if(stopped)return
          setPublished(fresh.published);setImages(fresh.images)
          setQueue(fresh.rows.filter((r:Row)=>!same(find(r,fresh.published)?.data,r.data)))
          const row=fresh.rows.find((r:Row)=>keyFor(r)===key)
          if(current.removing){
            if(current.merged||current.success){
              setEdit(null);setDirty(false);savedKey.current=''
            }
          }else if(row){
            const list:Draft[]=JSON.parse(localStorage.getItem(storeKey)||'[]')
            const matches=(r:Draft)=>keyFor(r)===key&&same(r.data,row.data)
            if(current.success){
              persist(list.filter(r=>!matches(r)))
              setEdit(r=>r&&matches(r)?null:r)
            }else{
              persist(list.map(r=>matches(r)?{...r,base:row.data}:r))
              setEdit(r=>r&&matches(r)?{...r,base:row.data}:r)
            }
          }
        }
        setNotice('');setJob(current)
        if(!current.active)return
      }catch{
        if(stopped)return
        if(current&&!current.active){
          setJob(current);setNotice('Обновите страницу для получения свежего списка материалов.');return
        }
        setNotice('Нет связи с редакцией. Повторяем проверку статуса…')
      }
      timer=window.setTimeout(poll,2200)
    }
    timer=window.setTimeout(poll,1000)
    return ()=>{stopped=true;clearTimeout(timer)}
  },[job?.active])

  async function logout(){
    if(!leave())return
    setBusy(true)
    try{
      const result=await request('/logout')
      if(!result.revoked)alert('Вы вышли из панели. Завершение сессии у поставщика входа не подтверждено.')
      new BroadcastChannel('editor-access').postMessage('logout')
      closePanel()
    }catch{setNotice('Выход не подтверждён. Повторите попытку.');setBusy(false)}
  }
  async function sync(save?:Draft){
    setBusy(true)

    try{
      if(user&&save){
        await request('/editor',{save})
        setQueue(list=>[save,...list.filter(r=>keyFor(r)!==keyFor(save))])
        if(save.photo)setImages(list=>({...list,[save.data.cover!]:save.photo!}))
      }else{
        const result=await (await fetch('/editor-api',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token.current},body:JSON.stringify({save})})).json()
        if(result.error||!result.rows)throw Error(result.error||'Не удалось получить данные редакции.')
        setQueue(result.rows.filter((r:Row)=>!same(find(r,published)?.data,r.data)))
        setImages(result.images)
      }
      setConnected(true)
      if(save){
        const removed=persist(drafts.filter(r=>keyFor(r)!==keyFor(save)))
        setDirty(false);setEdit(null);setTransfer(false)
        setNotice('Сохранено в editorial. Проверьте изменения перед слиянием в GitHub.'+(removed?'':' Локальный черновик не удалён.'))
        window.scrollTo(0,0)
      }
    }catch(error){

      setNotice(String(error instanceof Error?error.message:error))
    }finally{setBusy(false)}
  }
  function persist(list:Draft[]){
    try{localStorage.setItem(storeKey,JSON.stringify(list));setDrafts(list);return true}
    catch{setNotice('Место в браузере закончилось или запись запрещена. Скачайте материал.');return false}
  }
  function leave(){return !busy&&(!dirty||confirm('Закрыть без сохранения последних изменений?'))}
  function go(next:Tab){
    if(!leave())return
    selectPeriod('');setTab(next);setMenu(false);setEdit(null);setQ('');setDirty(false);setNotice('');setTransfer(false)
    window.scrollTo(0,0)
    if(next==='home')openRow(published.find(x=>keyFor(x)==='settings/home')!)
  }
  function openRow(r:Row){
    const existing=find(r,queue)||find(r,published)
    const draft=find(r,drafts) as Draft|undefined
    savedKey.current=draft?keyFor(draft):''
    setEdit(draft||{...r,data:(existing||r).data,base:existing?.data})
    setMenu(false);setPreview(false);setDirty(false);setNotice('');setTransfer(false)
    window.scrollTo(0,0)
  }
  function create(group:Group,date=moscowDate()){
    picker.current?.close()
    openRow({group,data:{slug:'',title:'',body:'',...(['events','news'].includes(group)?{date}:{} )}})
  }
  function update(patch:Partial<Entry>,photo=edit?.photo){
    if(!edit)return
    setEdit({...edit,data:{...edit.data,...patch},photo})
    setDirty(true);setTransfer(false);setNotice('')
  }
  async function upload(file?:File){
    if(!file)return
    setBusy(true)
    try{
      if(!['image/jpeg','image/webp','image/png'].includes(file.type)||file.size>10*1024*1024)throw Error()
      const bitmap=await createImageBitmap(file)
      const scale=Math.min(1,1920/Math.max(bitmap.width,bitmap.height))
      const canvas=document.createElement('canvas')
      canvas.width=Math.round(bitmap.width*scale);canvas.height=Math.round(bitmap.height*scale)
      canvas.getContext('2d')!.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close()
      const url=canvas.toDataURL('image/webp',.82)
      if(!url.startsWith('data:image/webp;')||url.length>1100000)throw Error()
      const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(url))
      const id='media-'+Array.from(new Uint8Array(hash).slice(0,12),b=>b.toString(16).padStart(2,'0')).join('')
      update({cover:id},url)
    }catch{setNotice('Выберите JPEG, PNG или WebP до 10 МБ. Для больших фото уменьшите разрешение или используйте Chrome.')}
    finally{setBusy(false)}
  }
  async function importDraft(file?:File){
    if(!file)return
    setBusy(true)
    try{
      if(file.size>1500000)throw Error()
      const {group,data,base,photo}:Draft=JSON.parse(await file.text())
      const row={group,data}
      if(validate(row)||(base&&(validate({group,data:base})||base.slug!==data.slug)))throw Error()
      if(photo){
        if(typeof photo!=='string'||!photo.startsWith('data:image/webp;base64,'))throw Error()
        const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(photo))
        if(data.cover!=='media-'+Array.from(new Uint8Array(hash).slice(0,12),b=>b.toString(16).padStart(2,'0')).join(''))throw Error()
      }
      const current=find(row,queue)||find(row,published)
      if(!same(current?.data,base)){
        setNotice('Версия материала изменилась. Сверьте файл с текущей записью перед переносом.')
        return
      }
      savedKey.current=keyFor(row)
      setEdit({...row,base,photo});setPreview(true);setTransfer(false);setDirty(true)
      setNotice('Проверьте материал. Для сохранения нажмите «Сохранить черновик».')
      window.scrollTo(0,0)
    }catch{setNotice('Не удалось открыть файл. Выберите черновик .draft.json из редактора.')}
    finally{setBusy(false)}
  }
  function saveDraft(){
    if(!edit)return
    const problem=validate(edit)
    if(problem){setNotice(problem);return}
    if(!edit.base && (find(edit,published)||find(edit,queue))){setNotice('Этот адрес уже занят.');return}
    const other=find(edit,drafts)
    if(other && !same(other.data,edit.data) && !confirm('Заменить сохранённый черновик с этим адресом?'))return
    if(persist([edit,...drafts.filter(r=>keyFor(r)!==keyFor(edit))])){
      savedKey.current=keyFor(edit)
      setDirty(false);setNotice('Черновик сохранён в этом браузере.');return true
    }
  }
  const rows:Draft[]=[...drafts,...queue.filter(r=>!find(r,drafts)),...published.filter(r=>!find(r,drafts)&&!find(r,queue))].sort(byDate)
  const upcoming=rows.filter(r=>r.group==='events'&&eventTime(r.data)>=now).sort((a,b)=>eventTime(a.data)-eventTime(b.data))
  const visible=rows.filter(r=>q.trim()?Object.values(r.data).join(' ').toLowerCase().includes(q.trim().toLowerCase()):
    tab==='drafts'?find(r,drafts):tab==='all'||tab==='overview'?r.group!=='settings':r.group===tab)
  if((tab==='team'||tab==='directions')&&!q.trim())visible.sort((a,b)=>byOrder(a.data,b.data))
  const schedule=tab==='events'&&!q.trim()
  const records=schedule?visible.filter(r=>r.data.date?.startsWith(period)||!period)
    .sort((a,b)=>eventTime(a.data)-eventTime(b.data)):visible
  const overview=tab==='overview'&&!q.trim()&&!edit
  const heading=q.trim()?'Результаты поиска':tab==='all'?'Все материалы':tabs.find(t=>t[0]===tab)?.[1]
  function status(r:Row){
    const state=find(r,drafts)?'draft':find(r,queue)?'pending':'live'
    return <span className={'state '+state}>{state==='draft'?'Черновик':state==='pending'?'На проверке':'Опубликовано'}</span>
  }
  const currentRow=edit&&(find(edit,queue)||find(edit,published))
  const outdated=edit&&currentRow&&!same(edit.base,currentRow.data)&&!same(edit.data,currentRow.data)
  const pendingOther=edit&&queue.find(r=>keyFor(r)!==keyFor(edit))
  const d=edit?.data
  const home=edit?.group==='settings'&&d?.slug==='home'
  const contacts=edit?.group==='settings'&&!home
  const club=edit?.group==='directions'
  const options=(group:Group)=>published.filter(r=>r.group===group).map(r=>r.data).sort(byOrder)
  const clubOptions=options('directions')
  const profile=options('team').find(p=>p.slug===d?.leader)
  const selected=d?galleryIds(d):[]
  const library=media.filter(id=>id.startsWith('media-'))
  const leader=edit?.group==='team'
  const news=edit?.group==='news'
  const event=edit?.group==='events'
  const removable=user&&edit?.base&&(news||event)&&!find(edit,queue)&&!find(edit,drafts)
    ?find(edit,published):undefined
  function field(key:keyof Entry,label:string,type='text',required=true){
    const props={value:d?.[key]||'',required,disabled:busy||(key==='slug'&&(!!edit?.base||!!savedKey.current)),onChange:(e:React.ChangeEvent<HTMLInputElement|HTMLTextAreaElement>)=>update({[key]:e.target.value})}
    return <label>{label}{type==='area'?<textarea {...props} rows={key==='body'?8:2}/>:<input {...props} type={type}/>}</label>
  }
  const transferUrl=edit?repo+(edit.base?'/edit/editorial/content/'+keyFor(edit)+'.json':'/new/editorial/content/'+edit.group+'?filename='+encodeURIComponent(edit.data.slug+'.json')):''
  const content=JSON.stringify(d,null,2)+'\n'
  const logo=<a href={site} className="brand"><Mark/><span>Женское<br/>движение<strong>Санкт-Петербург</strong></span></a>
  return <div className="desk" onKeyDown={e=>{if(e.key==='Escape')setMenu(false)}}>
    {menu&&<button className="shade" aria-label="Закрыть меню" onClick={()=>setMenu(false)}/>}
    <aside className={menu?'expanded':''}>{logo}
      {tabs.map(([id,label,Icon])=><button key={id} className={tab===id?'active':''} onClick={()=>go(id)}><Icon/>{label}</button>)}
      {!user&&<a href={repo+'/settings/access'} target="_blank" rel="noopener"><Users/>Доступ в GitHub <ExternalLink size={14}/></a>}
      <div className="account"><LockKeyhole/><div>{user?'@'+user:connected?'Редактор · Mac':'Локальные черновики'}<small>{user?'Редактор сайта':connected?'Ветка editorial':'Только в этом браузере'}</small></div></div>
    </aside>
    <div className="workspace">
      <div className="bar">
        <button className="mobile" aria-label="Меню" onClick={()=>setMenu(true)}><Menu/></button>
        <div className="mobile">{logo}</div>
        {!edit&&<div className="lookup"><Search/><input type="search" aria-label="Поиск материалов" placeholder="Поиск материалов" value={q} onChange={e=>setQ(e.target.value)}/></div>}
        {user&&<button disabled={busy} className="gh-auth" onClick={logout} title={'Выйти из @'+user}><LogOut/><span>Выйти</span></button>}
        <a className="visit" target="_blank" href={site}><ExternalLink/><span>Открыть сайт</span></a>
      </div>
      <div className="canvas">
        {sending&&edit&&<Progress job={{active:true,step:1,key:keyFor(edit),title:edit.data.title,message:'Готовим материал…'}} close={()=>{}}/>}
        {job&&<Progress job={job} close={()=>setJob(undefined)} retry={edit&&keyFor(edit)===job.key&&!outdated&&!pendingOther?(job.removing?()=>removal.current?.showModal():publish):undefined}/>}
        {notice&&<div className="notice" role="status">{notice}<button onClick={()=>setNotice('')} aria-label="Закрыть"><X/></button></div>}
        <div inert={sending||!!job?.active}>
        {edit&&d?<div className="editing">
          <button onClick={()=>go(tab==='home'?'overview':tab)}><ArrowLeft/>Назад</button>
          <div className="head"><h1>{home?'Главная страница':contacts?'Контакты':sections[edit.group]}</h1>
          <button onClick={()=>setPreview(!preview)}>{preview?<Pencil/>:<Eye/>}{preview?'Изменить':'Предпросмотр'}</button></div>
          <div className="box">
          {preview?<div className="proof"><h1>{d.title}</h1>
            {d.date&&<p>{fmt(d)} {d.time} {d.venue}</p>}
            {d.summary&&<strong>{d.summary}</strong>}
            {d.cover&&<img src={edit.photo||source(d.cover)} alt=""/>}<p>{d.body}</p>
            {d.club&&<p>Клуб · {clubOptions.find(c=>c.slug===d.club)?.title}</p>}
            {club&&<>
              <p>{d.category}</p><p>{d.details}</p><p>{d.goals}</p>
              {(profile?.cover||d.portrait)&&<img src={source(profile?.cover||d.portrait)} alt="Портрет"/>}
              <strong>{profile?.title||d.coordinator}</strong><p>{profile?.body||d.position}</p>
              <div className="gallery">{selected.map(id=><img key={id} src={source(id)} alt=""/>)}</div>
            </>}
            {[d.url,d.regional,d.federal].map((url,i)=>url&&<p key={i}>{url}</p>)}</div>:
          <div className="fields">
            {field('title',leader?'Фамилия, имя и отчество':contacts?'Регион':home?'Название на баннере':'Название',home?'area':'text')}
            {!home&&!contacts&&field('slug','Адрес · латиница, цифры и дефисы')}
            {club&&field('category','Категория','text',false)}
            {(news||event)&&<label>Клуб<select value={d.club||''} onChange={e=>update({club:e.target.value})}>
              <option value="">Без привязки к клубу</option>
              {clubOptions.map(c=><option key={c.slug} value={c.slug}>{c.title}</option>)}
            </select></label>}
            {leader&&<>{field('summary','Роль в движении')}{field('order','Порядок показа (1–999)','number',false)}</>}
            {(news||event)&&field('date','Дата','date',event)}
            {event&&<>{field('time','Время · Москва','time')}{field('venue','Место встречи')}</>}
            {(news||home)&&field('summary',home?'Подзаголовок':'Анонс','area')}
            {field('body',club?'Краткое описание для карточки и страницы':leader?'Должность и организация':home?'О движении':contacts?'Контакты для подвала':'Текст','area',!contacts)}
            {club&&<>
              {field('details','О клубе','area',false)}
              {field('goals','Цели и задачи · по одной на строку','area',false)}
              {field('url','Ссылка для вступления · HTTPS, по умолчанию контакты отделения','url',false)}
              <label>Координатор<select value={d.leader||''} onChange={e=>update({leader:e.target.value})}>
                <option value="">Указать вручную или оставить пустым</option>
                {options('team').map(p=><option key={p.slug} value={p.slug}>{p.title}</option>)}
              </select></label>
              {profile?<p>Портрет и должность берутся из раздела «Руководство».</p>:<>
                {field('coordinator','Имя координатора или «Вакансия координатора»','text',false)}
                {field('position','Должность координатора','text',false)}
                <details><summary>Портрет из медиатеки {d.portrait?'· выбран':''}</summary>
                  <div className="choices">{library.map((id,i)=><button key={id} aria-pressed={d.portrait===id} className={d.portrait===id?'selected':''} onClick={()=>update({portrait:d.portrait===id?'':id})}><img src={source(id)} alt={'Портрет '+(i+1)}/></button>)}</div>
                </details>
              </>}
              <details><summary>Фотогалерея · {selected.length} из 12</summary>
                <p>Выберите фото из медиатеки в порядке показа. Повторное нажатие убирает снимок.</p>
                <div className="choices">{library.map((id,i)=>{
                  const index=selected.indexOf(id)
                  return <button key={id} aria-pressed={index>=0} disabled={index<0&&selected.length>=12} className={index>=0?'selected':''}
                    onClick={()=>update({gallery:(index<0?[...selected,id]:selected.filter(v=>v!==id)).join(',')})}>
                    <img alt={'Фото '+(i+1)} src={source(id)}/>{index>=0&&index+1}
                  </button>
                })}</div>
              </details>
            </>}
            {contacts&&<>{field('regional','Региональное отделение','url')}{field('federal','Федеральный сайт','url')}</>}
            {['events','documents','team','districts'].includes(edit.group)&&field('url','Ссылка HTTPS','url',false)}
            {(news||home||['team','districts','documents','directions'].includes(edit.group))&&<div>
              <b>{leader?'Портрет':'Обложка'}</b>
              <div className="choices">{media.filter(id=>!leader||id.startsWith('media-')).map(id=><button className={d.cover===id?'selected':''} key={id} onClick={()=>update({cover:id},'')}><img alt={names[id]||id} src={source(id)}/></button>)}</div>
              {edit.photo&&<img className="uploaded" src={edit.photo} alt="Загруженное фото"/>}
              <label>{leader?'Загрузить портрет':'Загрузить фотографию'}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e=>upload(e.target.files?.[0])}/></label>
              {d.cover&&<button onClick={()=>update({cover:''},'')}>{leader?'Убрать портрет':'Убрать обложку'}</button>}
            </div>}
          </div>}
          {outdated&&currentRow&&<div className="box revisions" role="alert">
            <h2>В редакции уже есть другая версия</h2>
            <p>Ваш текст остался в форме. Проверьте отличия перед публикацией.</p>
            {Object.keys({...currentRow.data,...edit.data}).map(name=>{
              const field=name as keyof Entry
              const labels:Record<string,string>={details:'О клубе',goals:'Цели и задачи',leader:'Профиль',portrait:'Портрет',position:'Должность',gallery:'Галерея',club:'Клуб',category:'Категория',coordinator:'Координатор',order:'Порядок показа',title:'Название',body:'Текст',summary:'Анонс',date:'Дата',time:'Время',cover:'Обложка',venue:'Место',url:'Ссылка',regional:'Региональная ссылка',federal:'Федеральная ссылка'}
              return currentRow.data[field]!==edit.data[field]&&<div key={name}>
                <strong>{labels[name]||name}</strong>
                <p>В редакции — {currentRow.data[field]||'пусто'}</p><p>У вас — {edit.data[field]||'пусто'}</p>
              </div>
            })}
            <button onClick={()=>{setEdit({...edit,base:currentRow.data});setDirty(true);setNotice('Проверьте итоговый текст и нажмите «Опубликовать».')}}>Продолжить с моим текстом</button>
            <button onClick={()=>{if(confirm('Заменить содержимое формы версией из редакции?')){setEdit({...currentRow,base:currentRow.data});setDirty(true)}}}>Загрузить версию редакции</button>
          </div>}
          {user&&pendingOther&&<div className="box revisions">
            <p>В редакции ждёт публикации «{pendingOther.data.title}». Сначала завершите её, чтобы изменения не вышли вместе.</p>
            <button onClick={()=>{if(!dirty||saveDraft())openRow(pendingOther)}}>Открыть ожидающий материал</button>
          </div>}
          <div className="buttons">
            {user&&<button disabled={busy||!!outdated||!!pendingOther} className="primary" onClick={publish}><Send/>{sending||job?.active?'Публикуем…':'Опубликовать'}</button>}
            <button disabled={busy} className={user?'':'primary'} onClick={saveDraft}><Save/>Сохранить черновик</button>
            {user?<a download={d.slug+'.draft.json'} href={'data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(edit))}><Download/>Скачать копию</a>:<button disabled={busy} onClick={()=>{const error=validate(edit);setNotice(error);setTransfer(!error)}}><GitPullRequest/>В редакцию</button>}
            {find(edit,drafts)&&<button aria-label="Удалить черновик" onClick={()=>{if(confirm('Удалить локальный черновик?')&&persist(drafts.filter(r=>keyFor(r)!==keyFor(edit)))){setEdit(null);setDirty(false);setTab('drafts');setNotice('')}}}><Trash2/>Удалить черновик</button>}
          </div>
          {removable&&<div className="remove-material">
            <button className="danger" disabled={busy||dirty||!!outdated||!!pendingOther} onClick={()=>removal.current?.showModal()}><Trash2/>Удалить с сайта</button>
            {dirty&&<small>Сначала сохраните или отмените правки.</small>}
            <dialog ref={removal} aria-labelledby="remove-title" aria-describedby="remove-description">
              <div className="box">
                <h2 id="remove-title">{news?'Удалить новость?':'Удалить мероприятие?'}</h2>
                <p id="remove-description">«{removable.data.title}» {news?'исчезнет из ленты, поиска и со страницы клуба. Ссылка на новость перестанет работать.':'исчезнет из календаря, архива и со страницы клуба.'} Фотографии останутся в медиатеке.</p>
                <div className="buttons">
                  <button autoFocus onClick={()=>removal.current?.close()}>Отмена</button>
                  <button disabled={busy} className="danger" onClick={removePublished}><Trash2/>Удалить с сайта</button>
                </div>
              </div>
            </dialog>
          </div>}
          {user&&(news||event)&&find(edit,published)&&find(edit,drafts)&&<p>Чтобы удалить публикацию с сайта, сначала удалите локальный черновик и снова откройте материал.</p>}
          {!user&&transfer&&<div className="handover">
            <b>Ветка editorial публичная. Передавайте только согласованные материалы.</b>
            <a download={d.slug+'.draft.json'} href={'data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(edit))}><Download/>Скачать черновик с обложкой</a>
            {connected?<button className="primary" disabled={busy} onClick={()=>sync(edit)}><Check/>{busy?'Сохранение…':'Записать в editorial'}</button>:
            <><p>Для записи без копирования запустите на Mac команду npm run admin из папки site и откройте скачанный файл в разделе «Черновики». Здесь можно перенести материал через GitHub с правом записи.</p>
              {edit.photo&&<a download={d.cover+'.webp'} href={edit.photo}><Download/>Скачать WebP для public/images/</a>}
              <button onClick={async()=>{try{await navigator.clipboard.writeText(content);setNotice('JSON скопирован. Вставьте его в редактор GitHub.')}catch{setNotice('Скачайте JSON и откройте его в текстовом редакторе.')}}}>Скопировать JSON</button>
              <a download={d.slug+'.json'} href={'data:application/json;charset=utf-8,'+encodeURIComponent(content)}><Download/>Скачать JSON</a>
              <a target="_blank" rel="noopener" href={transferUrl}><ExternalLink/>Открыть файл в GitHub</a>
              <p>Проверьте ветку editorial и текущий текст. Вставьте содержимое JSON, сохраните изменения и создайте запрос на слияние. Новую обложку добавьте в public/images/ до слияния.</p></>}
          </div>}
          </div>
        </div>:<>
          <div className={'head '+(overview?'panorama':'')}>
            {overview&&<Skyline/>}<h1>{heading}</h1>
            <button className="primary" onClick={()=>picker.current?.showModal()}><Plus/>Создать<ChevronDown size={16}/></button>
          </div>
          {overview&&<div className="stats">
            {([['news','Новости',Newspaper,rows.filter(r=>r.group==='news').length],['events','События',CalendarDays,upcoming.length],['drafts','Черновики',Pencil,drafts.length]] as const).map(([id,label,Icon,total])=>
            <button className="box" key={id} onClick={()=>go(id)}><Icon/><span>{label}<strong>{total}</strong></span></button>)}
          </div>}
          {tab==='drafts'&&!q.trim()&&<div className="box"><label>Открыть черновик с другого устройства <input type="file" accept=".json" disabled={busy} onChange={e=>{importDraft(e.target.files?.[0]);e.target.value=''}}/></label></div>}
          {tab==='media'&&!q.trim()?<div className="box"><p>Загрузить новое фото можно при редактировании материала.</p><div className="gallery">{media.map(id=><a href={source(id)} key={id} download={id+'.webp'}><img alt="" src={source(id)}/>{names[id]||'Фотография'} <Download/></a>)}</div></div>:
          <div className={schedule?'schedule':'record-list'}>
          {schedule&&<Calendar items={visible.map(r=>r.data)} period={period} select={selectPeriod} now={now}/>}
          <div className="box">
            {schedule&&<>
              <h2 className="schedule-title" aria-live="polite">{period?periodName(period):'Все события'}</h2>
              {period.length===10?<button className="primary" onClick={()=>create('events',period)}><Plus/>Добавить на эту дату</button>:<p>Выберите день, чтобы добавить событие на эту дату. На сайте появятся только опубликованные мероприятия.</p>}
            </>}
            {overview&&<div className="boxhead"><h2>Последние материалы</h2><button onClick={()=>go('all')}>Все материалы <ArrowRight/></button></div>}
            {(overview?visible.slice(0,4):records).map(r=>
              <button className="record" key={keyFor(r)} onClick={()=>openRow(r)}>
                <img alt="" src={r.photo||source(r.data.cover)}/>
                <span className="caption">{r.group==='settings'?(r.data.slug==='home'?'Главная страница':'Контакты'):r.data.title}<small>{r.data.date?fmt(r.data):sections[r.group]}{r.group==='events'&&r.data.time&&' · '+r.data.time+' МСК'}</small></span>
                {status(r)}<Pencil size={17}/>
              </button>)}
            {!records.length&&<p>{schedule&&period?'На этот период событий нет.':q?'Ничего не найдено':'Здесь пока нет материалов.'}</p>}
          </div></div>}
          {overview&&<div className="box"><h2>Ближайшие события</h2>
            <div className="dates">{upcoming.length?upcoming.slice(0,2).map(r=><button key={keyFor(r)} onClick={()=>openRow(r)}>
              <b>{r.data.date!.slice(8)}<small>{new Date(r.data.date!).toLocaleDateString('ru-RU',{month:'short',timeZone:'UTC'})}</small></b>
              <span>{r.data.title}<small><Clock size={15}/> {r.data.time} МСК · {r.data.venue}</small></span>
            </button>):<button onClick={()=>create('events')}><Plus/>Добавить первое событие</button>}</div>
          </div>}
          {!user&&<div className="foot"><span>{user?'@'+user+' · Ветка editorial':connected?'Запись в editorial доступна на этом Mac.':'Черновики видны только в этом браузере. Для публикации нужны права GitHub.'}</span>
            <a href={repo+'/compare/main...editorial'} target="_blank" rel="noopener">Проверить изменения <ExternalLink/></a></div>}
        </>}
      </div>
    </div></div>
    <div className="dock">{([['overview','Обзор',LayoutGrid],['news','Новости',Newspaper],['events','События',CalendarDays]] as const).map(([id,label,Icon])=><button key={id} className={id===tab?'active':''} onClick={()=>go(id)}><Icon/>{label}</button>)}<button onClick={()=>setMenu(true)}><Ellipsis/>Ещё</button></div>
    <dialog ref={picker}><div className="box"><div className="boxhead"><h2>Создать</h2><button onClick={()=>picker.current?.close()} aria-label="Закрыть"><X/></button></div>
      {tabs.slice(2,9).map(([id,label,Icon])=>id!=='media'&&<button key={id} onClick={()=>create(id as Group)}><Icon/>{label}</button>)}</div></dialog>
  </div>
}
