import Link from 'next/link'
import {ArrowRight,MapPin} from 'lucide-react'
import {getNews} from '../news'
import {Cards,imageUrl} from './cards'
import {Skyline} from './skyline'
import {Ribbon} from './art'
import {getRecords,settings} from '../records'
import {Agenda} from './agenda'
import {Leadership} from './leadership'
import {Clubs} from './clubs'

// Run during HTML parsing, before the browser restores the previous viewport.
// Client-side transitions and history traversal keep their normal scroll handling.
const initialScroll = `(() => {
  const nav = performance.getEntriesByType('navigation')[0]
  if (location.hash || nav?.type === 'back_forward') return
  const previous = history.scrollRestoration
  if (previous) history.scrollRestoration = 'manual'
  const input = new AbortController()
  const cancel = () => input.abort()
  for (const type of ['pointerdown','touchstart','wheel','keydown','pagehide']) {
    addEventListener(type, cancel, { passive: true, signal: input.signal })
  }
  addEventListener('pageshow', event => {
    requestAnimationFrame(() => {
      if (!event.persisted && !location.hash && !input.signal.aborted) {
        window.scrollTo({top: 0, left: 0, behavior: 'instant'})
      }
      cancel()
      if (previous) history.scrollRestoration = previous
    })
  }, { once: true })
})()`

export default function Home(){
  const home=settings('home'),contacts=settings('contacts')
  const [title,...subtitle]=home.title.split('\n')
  const groups=[['districts','Районы'],['documents','Документы']] as const
  return <>
    <script dangerouslySetInnerHTML={{__html:initialScroll}}/>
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
    <Clubs/>
    <section className="wrap block" id="news">
      <div className="row heading"><h2>Новости</h2><Link href="/news/">Все новости <ArrowRight size={18}/></Link></div>
      <Cards items={getNews().slice(0,3)}/>
    </section>
    <div className="tint block"><div className="wrap">
      <section id="events"><h2>События</h2><Agenda calendar items={getRecords('events')}/></section>
      <section className="about" id="about"><h2>О проекте</h2><p>{home.body}</p><Link className="resource" href="/about/">Подробнее о проекте →</Link></section>
    </div></div>
    {groups.map(([group,label])=>{
      const list=getRecords(group)
      return list.length?<section className="wrap block" key={group} id={group}>
        <h2>{label}</h2><div className="grid">{list.map(n=><article className="card-lift" key={n.slug}>
          {n.cover&&<img className="cover" src={imageUrl(n.cover)} alt=""/>}
          <h3>{n.title}</h3><p>{n.body}</p>
          {n.url&&<a className="resource" href={n.url}>Открыть ↗</a>}
        </article>)}</div>
      </section>:null
    })}
  </>
}
