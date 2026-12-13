import Link from 'next/link'
export default function Missing() {
  return <section className="wrap section inner"><h1>Страница не найдена</h1><Link href="/">Вернуться на главную</Link></section>
}
