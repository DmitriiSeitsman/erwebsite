'use client'
import {ChevronLeft,ChevronRight} from 'lucide-react'
import {dateLabel,moscowDate,type Entry} from '../model'
import {calendarDay} from '../workdays'
import './calendar.css'

const monthName=(month:string)=>new Date(month+'-01').toLocaleDateString('ru-RU',{year:'numeric',month:'long',timeZone:'UTC'}).replace(/ г\.$/,'')
export function periodName(period:string){
  return period.length===10?dateLabel(period):monthName(period)
}

function Dots({count}:{count:number}){
  return <span className="event-dots" aria-hidden="true">
    {Array.from({length:Math.min(count,3)},(_,i)=><i key={i}/>)}
  </span>
}

type Props={items:Entry[];period:string;select:(period:string)=>void;now:number}
export function Calendar({items,period,select,now}:Props){
  // The static export has no reliable current date. Wait for the browser clock.
  if(!now)return <div className="month-picker" aria-busy="true"/>
  const today=moscowDate()
  const month=(period||today).slice(0,7)
  const first=new Date(month+'-01')
  const offset=(first.getUTCDay()+6)%7
  function shift(delta:number){
    const d=new Date(first)
    d.setUTCMonth(d.getUTCMonth()+delta)
    return d.toISOString().slice(0,7)
  }
  const days=new Date(Date.parse(shift(1)+'-01')-86400000).getUTCDate()
  const counts=new Map<string,number>()
  for(const {date} of items)if(date)counts.set(date,(counts.get(date)||0)+1)
  return <div className="month-picker" role="group" aria-label="Календарь событий">
    <div className="month-tools">
      <button aria-label="Предыдущий месяц" onClick={()=>select(shift(-1))}><ChevronLeft/></button>
      <strong aria-live="polite">{monthName(month)}</strong>
      <button aria-label="Следующий месяц" onClick={()=>select(shift(1))}><ChevronRight/></button>
    </div>
    <div className="month-grid">
      {['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(day=><span key={day}>{day}</span>)}
      {Array.from({length:offset},(_,i)=><i key={i}/>)}
      {Array.from({length:days},(_,i)=>{
        const date=month+'-'+String(i+1).padStart(2,'0')
        const count=counts.get(date)||0
        const day=calendarDay(date)
        return <button key={date} data-off={day.off||undefined} title={day.label} aria-pressed={period===date} aria-current={date===today?'date':undefined}
          aria-label={dateLabel(date)+', '+day.label+', событий '+count} onClick={()=>select(period===date?month:date)}>
          {i+1}{count>0&&<Dots count={count}/>}
        </button>
      })}
    </div>
    <div className="month-key">
      <span><Dots count={1}/>1 событие</span>
      <span><Dots count={2}/>2 события</span>
      <span><Dots count={3}/>3 и более</span>
    </div>
    <div className="month-actions">
      <button onClick={()=>select(today)}>Сегодня</button>
      <button aria-pressed={!period} onClick={()=>select('')}>Все события</button>
    </div>
  </div>
}
