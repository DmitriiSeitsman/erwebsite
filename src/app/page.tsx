import Link from 'next/link'
import { getNews } from '../news'
export default function Home() {
  return <><h1>Новости</h1>{getNews().map(item =>
    <article key={item.slug}><h2><Link href={'/news/' + item.slug + '/'}>{item.title}</Link></h2>
    <p>{item.summary}</p></article>)}</>
}
