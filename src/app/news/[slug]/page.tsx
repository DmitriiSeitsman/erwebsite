import {imageUrl} from '../../cards'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { getNews } from '../../../news'
export function generateStaticParams() {
  // Static export requires a parameter even for an empty archive.
  // An underscore is invalid in an article slug, so this always renders notFound().
  const params=getNews().map(({slug}) => ({slug}))
  return params.length?params:[{slug:'_empty'}]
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
    {item.cover && <img className="cover" src={imageUrl(item.cover)} alt=""/>}
    <p>{item.body}</p>
  </article>
}
