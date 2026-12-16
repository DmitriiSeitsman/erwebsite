import Link from 'next/link'
import {ArrowUpRight} from 'lucide-react'
import {getRecords} from '../records'
import {imageUrl} from './cards'

export function Clubs(){
  const clubs=getRecords('directions')
  const team=getRecords('team')
  return <section className="wrap block" id="directions">
    <h2 id="direction-theme-8">Направления работы</h2>
    <div className="project-grid">{clubs.map((club,i)=>{
      const contact=team.find(p=>p.slug===club.leader)?.title||club.coordinator
      return <Link href={'/clubs/'+club.slug+'/'} className="project-card club-link card-lift" key={club.slug} id={'direction-'+club.slug}>
        {club.slug==='theme-6'&&<span id="direction-theme-7"/>}
        <img loading="lazy" src={imageUrl(club.cover||'petersburg')} alt=""/>
        <div>
          <small>Клуб {String(i+1).padStart(2,'0')}<ArrowUpRight aria-hidden/></small>
          <h3>{club.title}</h3>
          {club.category&&<span className="club-tag">{club.category}</span>}
          <p>{club.body}</p>
          {contact&&<strong>{contact==='Вакансия координатора'?'':'Координатор: '}{contact}</strong>}
        </div>
      </Link>
    })}</div>
  </section>
}
