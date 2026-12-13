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
  return <><h1>{item.title}</h1><p>{item.body}</p><Link href="/">← Все новости</Link></>
}
