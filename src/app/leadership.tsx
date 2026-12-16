'use client'
import {useRef,useState} from 'react'
import {ArrowLeft,ArrowRight,X} from 'lucide-react'
import type {Entry} from '../model'
import {Skyline} from './skyline'
import {imageUrl} from './cards'

function Name({title}:{title:string}){
  const [family,...names]=title.trim().split(/\s+/)
  return <>{family} <span>{names.join(' ')}</span></>
}

export function Leadership({people}:{people:Entry[]}){
  const [index,setIndex]=useState(0)
  const dialog=useRef<HTMLDialogElement>(null)
  const person=people[index]
  if(!person)return null
  function move(delta:number){
    setIndex(i=>(i+delta+people.length)%people.length)
    dialog.current?.scrollTo(0,0)
  }
  return <section className="wrap block" id="leaders">
    <h2>Руководство</h2>
    <div className="grid">{people.map((p,i)=>
      <button key={p.slug} className="card person card-lift" aria-haspopup="dialog" onClick={()=>{
        setIndex(i)
        dialog.current?.showModal()
        dialog.current?.scrollTo(0,0)
      }}>
        <img className={p.slug==='khodarinova'?'office':''} src={imageUrl(p.cover!)} alt=""/>
        <span className="arr" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M14 5h5v5M19 5l-6 6"/><path d="M10 19H5v-5M5 19l6-6"/></svg></span>
        <div><small>{p.summary}</small><h3><Name title={p.title}/></h3><p>{p.body}</p></div>
      </button>)}</div>
    <dialog ref={dialog} id="profile" aria-labelledby="profileName" aria-describedby="profileRole position"
      onKeyDown={e=>{
        if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();move(e.key==='ArrowRight'?1:-1)}
      }} onClick={e=>{
        if(e.target!==e.currentTarget)return
        const rect=e.currentTarget.getBoundingClientRect()
        if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)e.currentTarget.close()
      }}>
      <button className="close" aria-label="Закрыть профиль" onClick={()=>dialog.current?.close()}><X/></button>
      <div className="mast"><Skyline prefix="profile-"/><img className={person.slug==='khodarinova'?'office':''} src={imageUrl(person.cover!)} alt=""/></div>
      <div className="bio" aria-live="polite">
        <h3 id="profileName"><Name title={person.title}/></h3>
        <p id="profileRole" className="role">{person.summary}</p>
        <div aria-hidden className="rule"><i/></div>
        <p className="job" id="position">{person.body}</p>
        {person.url&&<a className="resource" href={person.url}>Подробнее ↗</a>}
      </div>
      {people.length>1&&<div className="pager">
        <button className="switch" aria-label="Предыдущий профиль" onClick={()=>move(-1)}><ArrowLeft/></button>
        <output>{index+1} из {people.length}</output>
        <button className="switch" aria-label="Следующий профиль" onClick={()=>move(1)}><ArrowRight/></button>
      </div>}
    </dialog>
  </section>
}
