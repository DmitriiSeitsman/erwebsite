'use client'
import Link from 'next/link'
import { Menu, Search, X } from 'lucide-react'
import { useRef, useState } from 'react'

const links = [
  ['О проекте','/#about'], ['Направления','/#directions'], ['Новости','/news/'],
  ['События','/#events'], ['Контакты','/#contacts']
]
export function Navigation({items}:{items:{title:string;url:string;text:string}[]}) {
  const [open,setOpen]=useState(false)
  const [query,setQuery]=useState('')
  const dialog=useRef<HTMLDialogElement>(null)
  const q=query.toLowerCase().trim()
  const results=items.filter(i=>(i.title+' '+i.text).toLowerCase().includes(q))
  function close(){ setOpen(false); dialog.current?.close(); setQuery('') }
  return <div className="controls" onKeyDown={e=>{if(e.key==='Escape')close()}}>
    <nav id="menu" className={open?'visible':''}>
      {links.map(([name,url])=><Link key={url} onClick={close} href={url}>{name}</Link>)}
    </nav>
    <button className="icon" aria-label="Поиск по новостям" onClick={()=>{setOpen(false);dialog.current?.showModal();dialog.current?.querySelector("input")?.focus()}}><Search/></button>
    <button className="icon toggle" aria-expanded={open} aria-controls="menu" aria-label="Меню" onClick={()=>setOpen(!open)}>{open?<X/>:<Menu/>}</button>
    <dialog aria-label="Поиск по новостям" ref={dialog} onClick={e=>{if(e.target===dialog.current)close()}}>
      <div className="panel">
        <div className="row"><h2>Поиск по новостям</h2><button className="icon" aria-label="Закрыть" onClick={close}><X/></button></div>
        <input type="search" aria-label="Поисковый запрос" placeholder="Введите слово или фразу" value={query} onChange={e=>setQuery(e.target.value)}/>
        {results.map(i=><Link href={i.url} onClick={close} key={i.url}>{i.title}</Link>)}
        {!results.length && <p>Ничего не найдено</p>}
      </div>
    </dialog>
  </div>
}
