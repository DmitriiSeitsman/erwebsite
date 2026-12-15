import Link from 'next/link'
import { ArrowRight,ArrowUpRight,MapPin,Users,HeartPulse,GraduationCap,Handshake,Leaf,Landmark } from 'lucide-react'
import {getNews} from '../news'
import {Cards,imageUrl} from './cards'
import {Skyline} from './skyline'
import {Ribbon} from './art'

import { getRecords, settings } from '../records'
import { Agenda } from './agenda'
const icons = [Users,HeartPulse,GraduationCap,Handshake,Leaf,Landmark]

export default function Home(){
  const home=settings('home')
  const directions=getRecords('directions')
  const groups = [['team','Команда'],['districts','Районы'],['documents','Документы']] as const
  return <>
    <section className="hero">
      <div className="wrap intro">
        <div className="location"><MapPin size={20} fill="#1769ee" stroke="white"/> {settings('contacts').title}</div>
        <h1>{home.title}</h1>
        <p>{home.summary}</p>
        <div className="actions"><a href="#about">О движении <ArrowUpRight size={20}/></a><a href="#events">Календарь событий</a></div>
      </div>
      <div className="scene"><img fetchPriority="high" src={imageUrl(home.cover || 'neva')} alt=""/><Skyline/><Ribbon/></div>
    </section>
    <section className="wrap section" id="news">
      <div className="row heading"><h2>Новости</h2><Link href="/news/">Все новости <ArrowRight size={20}/></Link></div>
      <Cards items={getNews().slice(0,3)}/>
    </section>
    <section className="tint" id="directions"><div className="wrap section">
      <h2>Направления работы</h2>
      <div className="tiles">{directions.map(({slug,title,body},i)=>{const Icon=icons[i%icons.length]; return (
        <details key={slug} name="directions"><summary><Icon size={42} strokeWidth={1.45}/>{title}</summary><p>{body}</p></details>)})}</div>
    </div></section>
    <div className="wrap section columns">
      <section id="about"><h2>О движении</h2><p>{home.body}</p></section>
      <section id="events"><h2>Календарь событий</h2><Agenda items={getRecords('events')}/></section>
    </div>
    {groups.map(([group,label])=>{
      const list=getRecords(group)
      return list.length ? <section key={group} className="wrap section" id={group}>
        <h2>{label}</h2><div className="cards">{list.map(n=><article key={n.slug}>
          {n.cover && <img className="cover" src={imageUrl(n.cover)} alt=""/>}
          <h3>{n.title}</h3><p>{n.body}</p>
          {n.url && <a className="resource" href={n.url}>Открыть ↗</a>}
        </article>)}</div>
      </section> : null
    })}
  </>
}
