import {getRecords} from '../records'
import {imageUrl} from './cards'

export function Clubs(){
  const clubs=getRecords('directions')
  return <section className="wrap block" id="directions">
    <h2 id="direction-theme-8">Направления работы</h2>
    <div className="project-grid">{clubs.map((club,i)=>
      <article className="project-card" key={club.slug} id={'direction-'+club.slug}>
        {club.slug==='theme-6'&&<span id="direction-theme-7"/>}
        <img loading="lazy" src={imageUrl(club.cover||'petersburg')} alt=""/>
        <div>
          <small>Клуб {String(i+1).padStart(2,'0')}</small>
          <h3>{club.title}</h3>
          {club.category&&<span className="club-tag">{club.category}</span>}
          <p>{club.body}</p>
          {club.coordinator&&<strong>{club.coordinator==='Вакансия координатора'?'':'Координатор: '}{club.coordinator}</strong>}
        </div>
      </article>
    )}</div>
  </section>
}
