import Link from 'next/link'
import type { News } from '../news'
export const imageUrl=(name:string)=>(process.env.NEXT_PUBLIC_BASE_PATH ?? '/erwebsite')+'/images/'+(/^[012]$/.test(name)?'photo'+name:name)+'.webp'
export function Cards({items}:{items:News[]}) {
  return <div className="cards">{items.map(n=>
    <Link key={n.slug} className="card" href={'/news/'+n.slug+'/'}>
      <div className="thumb"><img src={imageUrl(n.cover || 'neva')} alt=""/></div>
      <span>{n.date?new Date(n.date).toLocaleDateString('ru-RU',{dateStyle:'long',timeZone:'UTC'}):'Тестовая запись'}</span>
      <h3>{n.title}</h3>
    </Link>)}</div>
}
