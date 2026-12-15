'use client'
import {useEffect,useRef,useState} from 'react'
import Link from 'next/link'
import {LogIn,LogOut} from 'lucide-react'
import {enabled,startLogin,finishLogin,request,LoginError} from './github'
import {LayoutGrid,House,Newspaper,CalendarDays,Layers,Users,MapPin,Image as Picture,FileText,Settings,ExternalLink,Search,Plus,ChevronDown,ArrowRight,Pencil,Clock,Menu,X,Ellipsis,FilePenLine,Eye,Save,Download,GitPullRequest,ArrowLeft,Trash2,Check,LockKeyhole} from 'lucide-react'
import {Mark} from '../art'
import {Skyline} from '../skyline'
import {imageUrl} from '../cards'
import {type Entry,type Row,type Group,sections,validate,keyFor,moscowDate,dateLabel,eventTime} from '../../model'

const tabs=[
  ['overview','Обзор',LayoutGrid],['home','Главная страница',House],['news','Новости',Newspaper],
  ['events','Мероприятия',CalendarDays],['directions','Направления',Layers],['team','Команда',Users],
  ['districts','Районы',MapPin],['media','Медиатека',Picture],['documents','Документы',FileText],
  ['drafts','Черновики',FilePenLine],['settings','Настройки',Settings]
] as const
type Tab=typeof tabs[number][0] | 'all'
type Draft=Row & {base?:Entry; photo?:string}
const storeKey='erwebsite:editor:v1'
const repo='https://github.com/DmitriiSeitsman/erwebsite'
const names:Record<string,string>={'0':'Форум','1':'Волонтёры','2':'Прогулка',neva:'Нева'}
const fmt=(n:Entry)=>n.date?dateLabel(n.date):'Без даты'
const byDate=(a:Row,b:Row)=>(b.data.date||'').localeCompare(a.data.date||'')
const same=(a?:Entry,b?:Entry)=>JSON.stringify(a)===JSON.stringify(b)

export default function Dashboard({published,photos}:{published:Row[];photos:string[]}){
  const [tab,setTab]=useState<Tab>('overview')
  const [menu,setMenu]=useState(false)
  const [q,setQ]=useState('')
  const [drafts,setDrafts]=useState<Draft[]>([])
  const [queue,setQueue]=useState<Row[]>([])
  const [edit,setEdit]=useState<Draft|null>(null)
  const [preview,setPreview]=useState(false)
  const [notice,setNotice]=useState('')
  const [now,setNow]=useState(0)
  const [busy,setBusy]=useState(false)
  const [connected,setConnected]=useState(false)
  const [transfer,setTransfer]=useState(false)
  const [images,setImages]=useState<Record<string,string>>({})
  const picker=useRef<HTMLDialogElement>(null)
  const token=useRef('')
  const session=useRef('')
  const [user,setUser]=useState('')
  const [expires,setExpires]=useState(0)
  const savedKey=useRef('')
  const [dirty,setDirty]=useState(false)
  const media=['0','1','2','neva',...new Set([...photos,...Object.keys(images)])]
  const source=(id?:string)=>images[id||'']||imageUrl(id||'neva')
  const find=(r:Row,list:Row[])=>list.find(x=>keyFor(x)===keyFor(r))

  useEffect(()=>{
    setNow(Date.now())
    try{setDrafts(JSON.parse(localStorage.getItem(storeKey)||'[]'))}catch{setNotice('Не удалось прочитать локальные черновики.')}
    if(enabled&&/[?&](code|error)=/.test(location.search)){
      setBusy(true)
      finishLogin().then(({login,session:access,ttl})=>{
        session.current=access
        setUser(login);setExpires(Date.now()+ttl*1000)
        return sync()
      }).catch(e=>{setNotice(e.message);setBusy(false)})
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
    window.addEventListener('beforeunload',warn)
    return ()=>window.removeEventListener('beforeunload',warn)
  },[dirty])

  function forget(){
    session.current=''
    setConnected(false);setUser('');setExpires(0);setQueue([]);setImages({})
  }
  useEffect(()=>{
    if(!expires)return
    const id=setTimeout(()=>{forget();setNotice('Сессия истекла. Сохраните изменения в черновик и войдите снова.')},Math.max(0,expires-Date.now()))
    return ()=>clearTimeout(id)
  },[expires])
  async function login(){
    if(busy)return
    if(dirty&&(!confirm('Сохранить черновик перед входом через GitHub?')||!saveDraft()))return
    setBusy(true);setMenu(false)
    try{await startLogin()}catch(e){setNotice(e.message);setBusy(false)}
  }
  async function logout(){
    if(!leave())return
    setBusy(true);setMenu(false);setEdit(null);setDirty(false);setTab('overview')
    try{await request('/logout',session.current);setNotice('Вы вышли. Черновики остались в этом браузере.')}
    catch{setNotice('Вы вышли на этом устройстве. GitHub не подтвердил отзыв сессии.')}
    finally{forget();setBusy(false)}
  }
  async function sync(save?:Draft){
    setBusy(true)
    const access=session.current
    try{
      if(access&&save){
        await request('/editor',access,{save})
        if(session.current!==access)return
        setQueue(list=>[save,...list.filter(r=>keyFor(r)!==keyFor(save))])
        if(save.photo)setImages(list=>({...list,[save.data.cover!]:save.photo!}))
      }else{
        const result=access?await request('/editor',access):await (await fetch('/editor-api',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token.current},body:JSON.stringify({save})})).json()
        if(result.error||!result.rows)throw Error(result.error||'Не удалось получить данные редакции.')
        if(session.current!==access)return
        setQueue(result.rows.filter((r:Row)=>!same(find(r,published)?.data,r.data)))
        setImages(result.images)
      }
      setConnected(true)
      if(save){
        const removed=persist(drafts.filter(r=>keyFor(r)!==keyFor(save)))
        setDirty(false);setEdit(null);setTransfer(false)
        setNotice('Сохранено в editorial. Проверьте изменения перед слиянием в GitHub.'+(removed?'':' Локальный черновик не удалён.'))
        window.scrollTo(0,0)
      }else if(access)setNotice('Вход выполнен. Можно отправлять материалы в editorial.')
    }catch(error){
      if(error instanceof LoginError||(!save&&access))forget()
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
    setTab(next);setMenu(false);setEdit(null);setQ('');setDirty(false);setNotice('');setTransfer(false)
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
  function create(group:Group){
    picker.current?.close()
    openRow({group,data:{slug:'',title:'',body:'',...(['events','news'].includes(group)?{date:moscowDate()}:{} )}})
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
  const overview=tab==='overview'&&!q.trim()&&!edit
  const heading=q.trim()?'Результаты поиска':tab==='all'?'Все материалы':tabs.find(t=>t[0]===tab)?.[1]
  function status(r:Row){
    const state=find(r,drafts)?'draft':find(r,queue)?'pending':'live'
    return <span className={'state '+state}>{state==='draft'?'Черновик':state==='pending'?'На проверке':'Опубликовано'}</span>
  }
  const d=edit?.data
  const home=edit?.group==='settings'&&d?.slug==='home'
  const contacts=edit?.group==='settings'&&!home
  const news=edit?.group==='news'
  const event=edit?.group==='events'
  function field(key:keyof Entry,label:string,type='text',required=true){
    const props={value:d?.[key]||'',required,disabled:busy||(key==='slug'&&(!!edit?.base||!!savedKey.current)),onChange:(e:React.ChangeEvent<HTMLInputElement|HTMLTextAreaElement>)=>update({[key]:e.target.value})}
    return <label>{label}{type==='area'?<textarea {...props} rows={key==='body'?8:2}/>:<input {...props} type={type}/>}</label>
  }
  const transferUrl=edit?repo+(edit.base?'/edit/editorial/content/'+keyFor(edit)+'.json':'/new/editorial/content/'+edit.group+'?filename='+encodeURIComponent(edit.data.slug+'.json')):''
  const content=JSON.stringify(d,null,2)+'\n'
  const logo=<Link href="/" className="brand"><Mark/><span>Женское<br/>движение<strong>Санкт-Петербург</strong></span></Link>
  return <div className="desk" onKeyDown={e=>{if(e.key==='Escape')setMenu(false)}}>
    {menu&&<button className="shade" aria-label="Закрыть меню" onClick={()=>setMenu(false)}/>}
    <aside className={menu?'expanded':''}>{logo}
      {tabs.map(([id,label,Icon])=><button key={id} className={tab===id?'active':''} onClick={()=>go(id)}><Icon/>{label}</button>)}
      <a href={repo+'/settings/access'} target="_blank" rel="noopener"><Users/>Доступ в GitHub <ExternalLink size={14}/></a>
      <div className="account"><LockKeyhole/><div>{user?'@'+user:connected?'Редактор · Mac':'Локальные черновики'}<small>{connected?'Ветка editorial':'Только в этом браузере'}</small></div></div>
    </aside>
    <div className="workspace">
      <div className="bar">
        <button className="mobile" aria-label="Меню" onClick={()=>setMenu(true)}><Menu/></button>
        <div className="mobile">{logo}</div>
        {!edit&&<div className="lookup"><Search/><input type="search" aria-label="Поиск материалов" placeholder="Поиск материалов" value={q} onChange={e=>setQ(e.target.value)}/></div>}
        {enabled&&(!connected||user)&&<button disabled={busy} className="gh-auth" onClick={user?logout:login} title={user?'Выйти из @'+user:'Войти через GitHub'}>
          {user?<LogOut/>:<LogIn/>}<span>{user?'Выйти':'Войти через GitHub'}</span></button>}
        <Link className="visit" target="_blank" href="/"><ExternalLink/><span>Открыть сайт</span></Link>
      </div>
      <div className="canvas">
        {notice&&<div className="notice" role="status">{notice}<button onClick={()=>setNotice('')} aria-label="Закрыть"><X/></button></div>}
        {edit&&d?<div className="editing">
          <button onClick={()=>go(tab==='home'?'overview':tab)}><ArrowLeft/>Назад</button>
          <div className="head"><h1>{home?'Главная страница':contacts?'Контакты':sections[edit.group]}</h1>
          <button onClick={()=>setPreview(!preview)}>{preview?<Pencil/>:<Eye/>}{preview?'Изменить':'Предпросмотр'}</button></div>
          <div className="box">
          {preview?<div className="proof"><h1>{d.title}</h1>
            {d.date&&<p>{fmt(d)} {d.time} {d.venue}</p>}
            {d.summary&&<strong>{d.summary}</strong>}
            {d.cover&&<img src={edit.photo||source(d.cover)} alt=""/>}<p>{d.body}</p>
            {[d.url,d.regional,d.federal].map((url,i)=>url&&<p key={i}>{url}</p>)}</div>:
          <div className="fields">
            {field('title',contacts?'Регион':home?'Название на баннере':'Название',home?'area':'text')}
            {!home&&!contacts&&field('slug','Адрес · латиница, цифры и дефисы')}
            {(news||event)&&field('date','Дата','date',event)}
            {event&&<>{field('time','Время · Москва','time')}{field('venue','Место встречи')}</>}
            {(news||home)&&field('summary',home?'Подзаголовок':'Анонс','area')}
            {field('body',home?'О движении':contacts?'Контакты для подвала':'Текст','area',!contacts)}
            {contacts&&<>{field('regional','Региональное отделение','url')}{field('federal','Федеральный сайт','url')}</>}
            {['events','documents','team','districts'].includes(edit.group)&&field('url','Ссылка HTTPS','url',false)}
            {(news||home||['team','districts','documents'].includes(edit.group))&&<div>
              <b>Обложка</b>
              <div className="choices">{media.map(id=><button className={d.cover===id?'selected':''} key={id} onClick={()=>update({cover:id},'')}><img alt={names[id]||id} src={source(id)}/></button>)}</div>
              {edit.photo&&<img className="uploaded" src={edit.photo} alt="Загруженное фото"/>}
              <label>Загрузить фотографию<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e=>upload(e.target.files?.[0])}/></label>
              {d.cover&&<button onClick={()=>update({cover:''},'')}>Убрать обложку</button>}
            </div>}
          </div>}
          <div className="buttons">
            <button disabled={busy} className="primary" onClick={saveDraft}><Save/>Сохранить черновик</button>
            <button disabled={busy} onClick={()=>{const error=validate(edit);setNotice(error);setTransfer(!error)}}><GitPullRequest/>В редакцию</button>
            {find(edit,drafts)&&<button aria-label="Удалить черновик" onClick={()=>{if(confirm('Удалить локальный черновик?')&&persist(drafts.filter(r=>keyFor(r)!==keyFor(edit)))){setEdit(null);setDirty(false);setTab('drafts');setNotice('')}}}><Trash2/>Удалить черновик</button>}
          </div>
          {transfer&&<div className="handover">
            <b>Ветка editorial публичная. Передавайте только согласованные материалы.</b>
            <a download={d.slug+'.draft.json'} href={'data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(edit))}><Download/>Скачать черновик с обложкой</a>
            {connected?<button className="primary" disabled={busy} onClick={()=>sync(edit)}><Check/>{busy?'Сохранение…':'Записать в editorial'}</button>:
            <>{enabled&&<button className="primary" disabled={busy} onClick={login}><LogIn/>Войти через GitHub</button>}<p>Для записи без копирования запустите на Mac команду npm run admin из папки site и откройте скачанный файл в разделе «Черновики». Здесь можно перенести материал через GitHub с правом записи.</p>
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
          <div className="box">
            {overview&&<div className="boxhead"><h2>Последние материалы</h2><button onClick={()=>go('all')}>Все материалы <ArrowRight/></button></div>}
            {(overview?visible.slice(0,4):visible).map(r=>
              <button className="record" key={keyFor(r)} onClick={()=>openRow(r)}>
                <img alt="" src={r.photo||source(r.data.cover)}/>
                <span className="caption">{r.group==='settings'?(r.data.slug==='home'?'Главная страница':'Контакты'):r.data.title}<small>{r.data.date?fmt(r.data):sections[r.group]}</small></span>
                {status(r)}<Pencil size={17}/>
              </button>)}
            {!visible.length&&<p>{q?'Ничего не найдено':'Здесь пока нет материалов.'}</p>}
          </div>}
          {overview&&<div className="box"><h2>Ближайшие события</h2>
            <div className="dates">{upcoming.length?upcoming.slice(0,2).map(r=><button key={keyFor(r)} onClick={()=>openRow(r)}>
              <b>{r.data.date!.slice(8)}<small>{new Date(r.data.date!).toLocaleDateString('ru-RU',{month:'short',timeZone:'UTC'})}</small></b>
              <span>{r.data.title}<small><Clock size={15}/> {r.data.time} МСК · {r.data.venue}</small></span>
            </button>):<button onClick={()=>create('events')}><Plus/>Добавить первое событие</button>}</div>
          </div>}
          <div className="foot"><span>{user?'@'+user+' · Ветка editorial':connected?'Запись в editorial доступна на этом Mac.':'Черновики видны только в этом браузере. Для публикации нужны права GitHub.'}</span>
            <a href={repo+'/compare/main...editorial'} target="_blank" rel="noopener">Проверить изменения <ExternalLink/></a></div>
        </>}
      </div>
    </div>
    <div className="dock">{([['overview','Обзор',LayoutGrid],['news','Новости',Newspaper],['events','События',CalendarDays]] as const).map(([id,label,Icon])=><button key={id} className={id===tab?'active':''} onClick={()=>go(id)}><Icon/>{label}</button>)}<button onClick={()=>setMenu(true)}><Ellipsis/>Ещё</button></div>
    <dialog ref={picker}><div className="box"><div className="boxhead"><h2>Создать</h2><button onClick={()=>picker.current?.close()} aria-label="Закрыть"><X/></button></div>
      {tabs.slice(2,9).map(([id,label,Icon])=>id!=='media'&&<button key={id} onClick={()=>create(id as Group)}><Icon/>{label}</button>)}</div></dialog>
  </div>
}
