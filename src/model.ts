export const sections = {
  news:'Новости', events:'Мероприятия', directions:'Направления', team:'Руководство',
  districts:'Районы', documents:'Документы', settings:'Настройки'
}
export type Group = keyof typeof sections
export type Entry = {
  title:string; slug:string; order?:string; body?:string; date?:string; time?:string;
  club?:string; details?:string; goals?:string; gallery?:string; leader?:string; position?:string; portrait?:string;
  category?:string; coordinator?:string; venue?:string; cover?:string; summary?:string; url?:string; regional?:string; federal?:string
}
export type Row = {group:Group; data:Entry}
export const keyFor = (r:Row)=>r.group+'/'+r.data.slug
export const moscowDate = () => new Date(Date.now()+10800000).toISOString().slice(0,10)
export const eventTime = (n:Entry)=>Date.parse(n.date+'T'+n.time+':00+03:00')
export const dateLabel = (s?:string)=>s?new Date(s).toLocaleDateString('ru-RU',{dateStyle:'long',timeZone:'UTC'}):'Без даты'
export function validate({group:g,data:d}:Row){
  if (typeof g!=='string'||!Object.hasOwn(sections,g) || !d || Object.values(d).some(v=>typeof v!=='string')) return 'Неверный формат записи'
  if(typeof d.slug!=='string'||!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(d.slug) || d.slug.length>100) return 'Адрес должен содержать латинские буквы в нижнем регистре, цифры и дефисы.'
  if (g==='settings' && !['home','contacts'].includes(d.slug)) return 'Неизвестный раздел'
  if(!d.title?.trim()) return 'Введите название'
  if(d.club&&(!['news','events'].includes(g)||!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(d.club)))return 'Проверьте клуб'
  if(d.leader&&(g!=='directions'||!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(d.leader)))return 'Проверьте координатора'
  if(d.portrait&&(g!=='directions'||!/^media-[a-f0-9]{24}$/.test(d.portrait)))return 'Проверьте портрет'
  if(d.gallery){
    const ids=galleryIds(d)
    if(g!=='directions'||ids.length>12||new Set(ids).size!==ids.length||ids.some(id=>!/^media-[a-f0-9]{24}$/.test(id)))return 'Выберите до 12 разных фотографий'
  }
  if(g==='team'){
    if(!d.summary?.trim())return 'Укажите роль в движении'
    if(!d.cover?.startsWith('media-'))return 'Загрузите портрет или выберите его из медиатеки'
    if(d.order&&!/^[1-9]\d{0,2}$/.test(d.order))return 'Укажите порядок от 1 до 999'
  }
  if(g==='news'||(g==='settings'&&d.slug==='home')){
    if(!d.summary?.trim()) return 'Заполните анонс'
  }
  if(!(g==='settings' && d.slug==='contacts') && !d.body?.trim()) return 'Добавьте текст'
  if(d.date && (!/^\d{4}-\d{2}-\d{2}$/.test(d.date)||!Number.isFinite(Date.parse(d.date))||new Date(d.date).toISOString().slice(0,10)!==d.date))return 'Проверьте дату'
  if(g==='events' && (!d.date || !/^([01]\d|2[0-3]):[0-5]\d$/.test(d.time||'') || !d.venue?.trim())) return 'Укажите дату, время и место'
  if(d.cover && !/^(?:[012]|neva|media-[a-f0-9]{24})$/.test(d.cover)) return 'Проверьте обложку'
  if(g==='settings'&&d.slug==='contacts'&&(!d.regional||!d.federal)) return 'Заполните обе ссылки'
  if(g==='documents' && !d.url) return 'Добавьте ссылку на документ'
  for(const link of [d.url,d.regional,d.federal]) if(link){
    try { if(new URL(link).protocol!=='https:')return 'Используйте HTTPS' } catch {return 'Проверьте ссылку'}
  }
  return ''
}

export const byOrder=(a:Entry,b:Entry)=>Number(a.order||1000)-Number(b.order||1000)||a.slug.localeCompare(b.slug,'en',{numeric:true})

export function galleryIds(entry:Entry){
  return entry.gallery?.split(',')||[]
}

export function checkReferences(data:Entry,has:(path:string)=>boolean){
  if(data.club&&!has('content/directions/'+data.club+'.json'))return 'Сначала опубликуйте выбранный клуб'
  if(data.leader&&!has('content/team/'+data.leader+'.json'))return 'Сначала опубликуйте профиль координатора'
  if([...galleryIds(data),...(data.portrait?[data.portrait]:[])].some(id=>!has('public/images/'+id+'.webp')))return 'Выберите опубликованные фотографии из медиатеки'
  return ''
}
