import Link from 'next/link'
import type {News} from '../news'
import {dateLabel} from '../model'
export const imageUrl=(name:string)=>(process.env.NEXT_PUBLIC_BASE_PATH ?? '/erwebsite')+'/images/'+(/^[012]$/.test(name)?'photo'+name:name)+'.webp'
export function Cards({items}:{items:News[]}) {
  if(!items.length)return <p>Пока нет опубликованных новостей.</p>
  return <div className="grid">{items.map(n=>
    <Link key={n.slug} className="card story card-lift" href={'/news/'+n.slug+'/'}>
      <img loading="lazy" src={imageUrl(n.cover||'neva')} alt=""/>
      <div>{n.date&&<small>{dateLabel(n.date)}</small>}<h3>{n.title}</h3></div>
    </Link>)}</div>
}
