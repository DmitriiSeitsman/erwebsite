import { getNews } from '../../news'
import { Cards } from '../cards'
import Link from 'next/link'
export default function NewsPage(){
  return <section className="wrap section inner"><Link href="/">← На главную</Link><h1>Все новости</h1><Cards items={getNews()}/></section>
}
