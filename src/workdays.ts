// Пятидневка, ст. 112 ТК РФ. Включены переносы при совпадении с выходным.
const holidays=new Set([
  '01-01','01-02','01-03','01-04','01-05','01-06','01-07','01-08',
  '02-23','03-08','05-01','05-09','06-12','11-04'
])
const daysOff=new Set([
  // Постановление Правительства РФ от 24.09.2025 № 1466
  '2026-01-09','2026-03-09','2026-05-11','2026-12-31',
  // Постановление Правительства РФ от 17.09.2026 № 1187
  '2027-02-22','2027-05-03','2027-05-10','2027-06-14','2027-11-05','2027-12-31'
])
const workingWeekends=new Set(['2027-02-20'])

export function calendarDay(date:string){
  if(workingWeekends.has(date))return {off:false,label:'Рабочая суббота'}
  if(holidays.has(date.slice(5)))return {off:true,label:'Нерабочий праздничный день'}
  if(daysOff.has(date))return {off:true,label:'Перенесённый выходной'}
  if([0,6].includes(new Date(date).getUTCDay()))return {off:true,label:'Выходной'}
  return {off:false,label:'Рабочий день'}
}
