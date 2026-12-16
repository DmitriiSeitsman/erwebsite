import Link from 'next/link'
import {ArrowRight,MapPin,HeartHandshake,MessagesSquare,Baby,HeartPulse,Activity,GraduationCap,Handshake,UsersRound,Landmark,BriefcaseBusiness,ChevronRight} from 'lucide-react'
import {getNews} from '../news'
import {Cards,imageUrl} from './cards'
import {Skyline} from './skyline'
import {Ribbon} from './art'
import {getRecords,settings} from '../records'
import {Agenda} from './agenda'
import {Leadership} from './leadership'
import {Detail} from './detail'

const icons=[HeartHandshake,MessagesSquare,Baby,HeartPulse,Activity,GraduationCap,Handshake,UsersRound,Landmark,BriefcaseBusiness]

export default function Home(){
  const home=settings('home'),contacts=settings('contacts')
  const [title,...subtitle]=home.title.split('\n')
  const groups=[['districts','Районы'],['documents','Документы']] as const
  return <>
    <section className="hero">
      <div className="wrap intro">
        <div className="loc"><MapPin/>{contacts.title}</div>
        <h1>{title}{subtitle.length>0&&<><br/><span>{subtitle.join('\n')}</span></>}</h1>
        <p>{home.summary}</p>
        <a className="cta" href={contacts.regional}>Вступить в движение <ArrowRight/></a>
      </div>
      <img className="scene" fetchPriority="high" src={imageUrl(home.cover||'neva')} alt=""/>
      <Skyline/><Ribbon/>
    </section>
    <Leadership people={getRecords('team')}/>
    <section className="tint block" id="directions"><div className="wrap">
      <h2>Направления работы</h2>
      <div className="tiles">{getRecords('directions').map((item,i)=>{
        const Icon=icons[i%icons.length]
        return <Detail key={item.slug} item={item} id={'direction-'+item.slug} className="tile">
          <Icon/><strong>{item.title}</strong><ChevronRight/>
        </Detail>
      })}</div>
    </div></section>
    <section className="wrap block" id="news">
      <div className="row heading"><h2>Новости</h2><Link href="/news/">Все новости <ArrowRight size={18}/></Link></div>
      <Cards items={getNews().slice(0,3)}/>
    </section>
    <div className="tint block"><div className="wrap split">
      <section id="events"><h2>События</h2><Agenda items={getRecords('events')}/></section>
      <section className="about" id="about"><h2>О проекте</h2><p>{home.body}</p></section>
    </div></div>
    {groups.map(([group,label])=>{
      const list=getRecords(group)
      return list.length?<section className="wrap block" key={group} id={group}>
        <h2>{label}</h2><div className="grid">{list.map(n=><article key={n.slug}>
          {n.cover&&<img className="cover" src={imageUrl(n.cover)} alt=""/>}
          <h3>{n.title}</h3><p>{n.body}</p>
          {n.url&&<a className="resource" href={n.url}>Открыть ↗</a>}
        </article>)}</div>
      </section>:null
    })}
  </>
}
