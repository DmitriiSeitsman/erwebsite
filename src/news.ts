import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

type News = { slug: string; title: string; summary: string; body: string }
export function getNews(): News[] {
  const dir = join(process.cwd(), 'content/news')
  return readdirSync(dir).filter(name => name.endsWith('.json')).sort().map(name => {
    const item = JSON.parse(readFileSync(join(dir, name), 'utf8'))
    if (!['slug','title','summary','body'].every(key => typeof item?.[key] === 'string' && item[key].trim())
      || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(item.slug) || name !== item.slug + '.json') {
      throw new Error('Проверьте поля и адрес новости в ' + name)
    }
    return item
  })
}
