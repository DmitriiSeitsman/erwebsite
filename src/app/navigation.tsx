'use client'
import Link from 'next/link'
import {Menu,X,ChevronDown,Search} from 'lucide-react'
import {useRef,useState,useEffect} from 'react'
import type {Entry} from '../model'

export function Navigation({items,topics}:{items:{title:string;url:string;text:string}[];topics:Pick<Entry,'title'|'slug'>[]}){
  const [open,setOpen]=useState(false)
  const [expanded,setExpanded]=useState(false)
  const [query,setQuery]=useState('')
  const root=useRef<HTMLDivElement>(null)
  const dialog=useRef<HTMLDialogElement>(null)
  const results=items.filter(i=>(i.title+' '+i.text).toLowerCase().includes(query.toLowerCase().trim()))
  function close(){setOpen(false);setExpanded(false)}
  useEffect(()=>{
    function outside(e:Event){if(!root.current?.contains(e.target as Node))close()}
    document.addEventListener('pointerdown',outside)
    document.addEventListener('focusin',outside)
    return ()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('focusin',outside)}
  },[])
  return <div ref={root} onKeyDown={e=>{if(e.key==='Escape')close()}}>
    <button id="burger" aria-expanded={open} aria-controls="menu" aria-label="Меню" onClick={()=>open?close():setOpen(true)}>{open?<X/>:<Menu/>}</button>
    <nav id="menu" className={open?'open':''} onClick={e=>{if((e.target as Element).closest('a'))close()}}>
      <Link href="/#about">О проекте</Link>
      <Link href="/#leaders">Руководство</Link>
      <div className="fold">
        <button aria-expanded={expanded} aria-controls="menu-topics" onClick={()=>setExpanded(!expanded)}>Направления <ChevronDown/></button>
        <div className="drop" id="menu-topics" hidden={!expanded}>
          <Link href="/#directions">Все направления</Link>
          {topics.map(t=><Link key={t.slug} href={'/#direction-'+t.slug}>{t.title}</Link>)}
        </div>
      </div>
      <Link href="/#news">Новости</Link>
      <Link href="/#events">События</Link>
      <Link href="/#contacts">Контакты</Link>
      <button aria-label="Поиск по новостям" onClick={()=>{close();dialog.current?.showModal();dialog.current?.querySelector('input')?.focus()}}><Search/></button>
    </nav>
    <dialog aria-label="Поиск по новостям" ref={dialog} onClose={()=>setQuery('')}>
      <button className="close" aria-label="Закрыть" onClick={()=>dialog.current?.close()}><X/></button>
      <h3>Поиск по новостям</h3>
      <input type="search" aria-label="Поисковый запрос" placeholder="Введите слово или фразу" value={query} onChange={e=>setQuery(e.target.value)}/>
      {results.map(i=><Link className="result" key={i.url} href={i.url} onClick={()=>dialog.current?.close()}>{i.title}</Link>)}
      {!results.length&&<p>Ничего не найдено</p>}
    </dialog>
  </div>
}
