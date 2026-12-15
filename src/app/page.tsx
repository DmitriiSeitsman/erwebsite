import Link from 'next/link'
import { ArrowRight,ArrowUpRight,MapPin,Users,HeartPulse,GraduationCap,Handshake,Leaf,Landmark } from 'lucide-react'
import {getNews} from '../news'
import {Cards,imageUrl} from './cards'
import {Skyline} from './skyline'
import {Ribbon} from './art'

const directions=[
  [Users,'Поддержка женщин и семьи','Встречи для родителей и обмен опытом между семьями Петербурга.'],
  [HeartPulse,'Здоровье и активное долголетие','Лекции о здоровье, совместные прогулки и занятия для старшего поколения.'],
  [GraduationCap,'Образование и профессиональное развитие','Наставничество, профориентация и встречи со специалистами разных профессий.'],
  [Handshake,'Волонтёрство и социальная помощь','Знакомство с городскими волонтёрскими командами и их проектами.'],
  [Leaf,'Экология и комфортная среда','Забота о парках, дворах и набережных Петербурга.'],
  [Landmark,'Культура и сохранение традиций','Краеведческие прогулки, экскурсии и знакомство с историей города.']
] as const

export default function Home(){
  return <>
    <section className="hero">
      <div className="wrap intro">
        <div className="location"><MapPin size={20} fill="#1769ee" stroke="white"/> Санкт-Петербург</div>
        <h1>Женское движение<br/>«Единой России»</h1>
        <p>Проекты, встречи и инициативы<br/>женщин Петербурга</p>
        <div className="actions"><a href="#about">О движении <ArrowUpRight size={20}/></a><a href="#events">Календарь событий</a></div>
      </div>
      <div className="scene"><img fetchPriority="high" src={imageUrl('neva')} alt=""/><Skyline/><Ribbon/></div>
    </section>
    <section className="wrap section" id="news">
      <div className="row heading"><h2>Новости</h2><Link href="/news/">Все новости <ArrowRight size={20}/></Link></div>
      <Cards items={getNews().slice(0,3)}/>
    </section>
    <section className="tint" id="directions"><div className="wrap section">
      <h2>Направления работы</h2>
      <div className="tiles">{directions.map(([Icon,title,text])=>
        <details key={title} name="directions"><summary><Icon size={42} strokeWidth={1.45}/>{title}</summary><p>{text}</p></details>)}</div>
    </div></section>
    <div className="wrap section columns">
      <section id="about"><h2>О движении</h2><p>«Женское движение Единой России» — федеральный партийный проект. На этой странице собраны направления работы, новости и встречи петербургского отделения.</p></section>
      <section id="events"><h2>Календарь событий</h2><p>Пока нет запланированных мероприятий. Даты и места ближайших встреч появятся здесь.</p></section>
    </div>
  </>
}
