'use client'
import {Calendar,periodName} from './calendar'
import {Detail} from './detail'
import {ArrowUpRight} from 'lucide-react'
import {useEffect,useState} from 'react'
import {type Entry,eventTime} from '../model'
export function Agenda({items,calendar=false}:{items:Entry[];calendar?:boolean}){
  const [period,select]=useState('')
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
    <strong>{n.title}<small>{n.venue}</small></strong><span className="arr"><ArrowUpRight/></span>
  </Detail>
  const upcoming=sorted.filter(i=>eventTime(i)>=now)
  const list=period?sorted.filter(n=>n.date?.startsWith(period)):upcoming
  const agenda=<div className="agenda">
    {calendar&&<h3 className="schedule-title" aria-live="polite">{period?periodName(period):'Ближайшие события'}</h3>}
    {list.length?list.map(card):<p>{period?'На этот период событий нет.':'Пока нет запланированных мероприятий. Даты и места ближайших встреч появятся здесь.'}</p>}
    {!period&&sorted.length>upcoming.length&&<details><summary>Архив событий</summary>{sorted.filter(i=>eventTime(i)<now).reverse().map(card)}</details>}
  </div>
  return calendar?<div className="schedule"><Calendar items={items} period={period} select={select} now={now}/>{agenda}</div>:agenda
}
