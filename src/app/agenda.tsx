'use client'
import {Detail} from './detail'
import {ArrowUpRight} from 'lucide-react'
import {useEffect,useState} from 'react'
import {type Entry,eventTime} from '../model'
export function Agenda({items}:{items:Entry[]}){
  const [now,setNow]=useState(0)
  useEffect(()=>{
    setNow(Date.now())
    const id=setInterval(()=>setNow(Date.now()),60000)
    return ()=>clearInterval(id)
  },[])
  const sorted=[...items].sort((a,b)=>eventTime(a)-eventTime(b))
  const card=(n:Entry)=><Detail key={n.slug} item={n} className="event card-lift">
    <b>{n.date!.slice(-2)}</b>
    <small>{new Date(n.date!).toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).replace(/^\d+ /,'')}<br/>{n.time} МСК</small>
    <strong>{n.title}</strong><span className="arr"><ArrowUpRight/></span>
  </Detail>
  const upcoming=sorted.filter(i=>eventTime(i)>=now)
  return <div className="agenda">{upcoming.length?upcoming.map(card):<p>Пока нет запланированных мероприятий. Даты и места ближайших встреч появятся здесь.</p>}
    {sorted.length>upcoming.length&&<details><summary>Архив событий</summary>{sorted.filter(i=>eventTime(i)<now).reverse().map(card)}</details>}</div>
}
