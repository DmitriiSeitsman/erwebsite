import {imageUrl} from '../../cards'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { getNews } from '../../../news'
export function generateStaticParams() {
  return getNews().map(({slug}) => ({slug}))
}
export default async function Article({params}: {params: Promise<{slug:string}>}) {
  const {slug} = await params
  const item = getNews().find(entry => entry.slug === slug)
  if (!item) notFound()
  return <article className="wrap section inner">
    <Link href="/news/">← Все новости</Link>
    <h1>{item.title}</h1>
    <small>Демонстрационная публикация</small>
    <p><strong>{item.summary}</strong></p>
    {item.cover && <img className="cover" src={imageUrl('photo'+item.cover)} alt=""/>}
    <p>{item.body}</p>
  </article>
}
