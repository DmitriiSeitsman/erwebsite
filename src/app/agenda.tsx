'use client'
import {useEffect,useState} from 'react'
import {type Entry,dateLabel,eventTime} from '../model'
export function Agenda({items}:{items:Entry[]}){
  const [now,setNow]=useState(0)
  useEffect(()=>{
    setNow(Date.now())
    const id=setInterval(()=>setNow(Date.now()),60000)
    return ()=>clearInterval(id)
  },[])
  const sorted=[...items].sort((a,b)=>eventTime(a)-eventTime(b))
  const card=(n:Entry)=><article key={n.slug}><h3>{n.title}</h3><b>{dateLabel(n.date)} · {n.time} МСК</b>
    <p>{n.venue}<br/>{n.body}</p>{n.url&& <a className="resource" href={n.url}>Подробнее ↗</a>}</article>
  const upcoming=sorted.filter(i=>eventTime(i)>=now)
  return <div className="agenda">{upcoming.length?upcoming.map(card):<p>Пока нет запланированных мероприятий. Даты и места ближайших встреч появятся здесь.</p>}
    {sorted.length>upcoming.length&&<details><summary>Архив событий</summary>{sorted.filter(i=>eventTime(i)<now).reverse().map(card)}</details>}</div>
}
