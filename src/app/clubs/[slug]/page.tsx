import Link from 'next/link'
import {notFound} from 'next/navigation'
import {ArrowLeft,ArrowRight,Mail} from 'lucide-react'
import {galleryIds} from '../../../model'
import {getRecords,settings} from '../../../records'
import {getNews} from '../../../news'
import {Cards,imageUrl} from '../../cards'
import {Agenda} from '../../agenda'

type Props={params:Promise<{slug:string}>}
export function generateStaticParams(){
  return getRecords('directions').map(({slug})=>({slug}))
}
export async function generateMetadata({params}:Props){
  const {slug}=await params
  const club=getRecords('directions').find(item=>item.slug===slug)
  if(!club)notFound()
  return {title:club.title+' · Женское движение Санкт-Петербурга',description:club.body}
}

export default async function Club({params}:Props){
  const {slug}=await params
  const clubs=getRecords('directions')
  const club=clubs.find(item=>item.slug===slug)
  if(!club)notFound()
  const next=clubs[(clubs.indexOf(club)+1)%clubs.length]
  const profile=getRecords('team').find(item=>item.slug===club.leader)
  const contact=profile?.title||club.coordinator?.trim()
  const portrait=profile?.cover||club.portrait
  const position=profile?.body||club.position
  const vacancy=contact==='Вакансия координатора'
  const goals=club.goals?.split('\n').map(s=>s.trim()).filter(Boolean)||[]
  const news=getNews().filter(item=>item.club===slug)
  const events=getRecords('events').filter(item=>item.club===slug)
  const photos=galleryIds(club)
  return <div className="wrap club-page">
    <Link className="club-back" href={'/#direction-'+slug}><ArrowLeft/>Все направления</Link>
    <section className="club-intro">
      <div>
        <small>Клуб {String(clubs.indexOf(club)+1).padStart(2,'0')}{club.category&&' · '+club.category}</small>
        <h1>{club.title}</h1>
        <p>{club.body}</p>
        <a className="cta" href={club.url||settings('contacts').regional}>Присоединиться к клубу <ArrowRight/></a>
      </div>
      <img src={imageUrl(club.cover||'petersburg')} alt="" fetchPriority="high"/>
    </section>
    {contact&&<aside className="club-contact card-lift">
      {!vacancy&&portrait&&<img src={imageUrl(portrait)} alt=""/>}
      <div><small>{vacancy?contact:'Координатор клуба'}</small>
        {!vacancy&&<><strong>{contact}</strong>{position&&<p>{position}</p>}</>}
      </div>
      <a href={settings('contacts').regional}><Mail/>Контакты отделения</a>
    </aside>}
    {club.details?.trim()&&<section><h2>О клубе</h2><p>{club.details}</p></section>}
    {!!goals.length&&<section><h2>Цели и задачи</h2><ul>{goals.map((goal,i)=><li key={i}>{goal}</li>)}</ul></section>}
    {!!events.length&&<section><h2>Мероприятия клуба</h2><Agenda items={events}/></section>}
    {!!news.length&&<section><h2>Новости клуба</h2><Cards items={news}/></section>}
    {!!photos.length&&<section><h2>Фотогалерея</h2><div className="club-photos">{photos.map((id,i)=>
      <a className="card-lift" key={id} href={imageUrl(id)} target="_blank" rel="noopener noreferrer">
        <img loading="lazy" src={imageUrl(id)} alt={'Открыть фотографию '+(i+1)+' · '+club.title}/>
      </a>)}</div></section>}
    {next!==club&&<Link className="club-next" href={'/clubs/'+next.slug+'/'}><span>Следующий клуб</span>{next.title}<ArrowRight/></Link>}
  </div>
}
