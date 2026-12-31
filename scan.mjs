export function parse(text,count,day){
 const s=text.replace(/[۰-۹٠-٩]/g,c=>c.charCodeAt(0)&15).replace(/[\s\u200c]+/g,' ').replace(/ي/g,'ی').replace(/ك/g,'ک')
 const [,m,d]=day.split('-').map(Number)
 const month='فروردین اردیبهشت خرداد تیر مرداد شهریور مهر آبان آذر دی بهمن اسفند'.split(' ')[m-1]
 if(!s.includes('تهران به مشهد')||!s.includes(' '+d+' '+month))throw Error()
 const rows=[]
 for(const card of s.split(/کوپه\s*ای\s*\d+\s*نفره/).slice(1)){
 const trip=card.match(/^(.{1,130}?) تهران\s*(\d\d?:\d\d)\s*مشهد\s*(\d\d?:\d\d)/)
 const seats=Number(card.match(/(\d+)\s*صندلی\s*باقی\s*مانده/)?.[1])
 const price=card.match(/([\d,٬]+)\s*تومان/)
 if(trip&&price&&seats>=count&&card.includes('انتخاب بلیط')&&!card.includes('تکمیل ظرفیت'))rows.push({name:trip[1].trim(),from:trip[2],to:trip[3],price:price[1],seats})
 }
 if(!rows.length&&!s.includes('تکمیل ظرفیت'))throw Error()
 return rows
}
