function scan(mark,minimum) {
  const normalize = text => text.replace(/[۰-۹٠-٩]/g,d=>d.charCodeAt(0)&15).replace(/[\s\u200c]+/g,' ').trim()
  const text = normalize(document.body.innerText)
  if (/captcha|Too Many Requests|Access Denied|تعداد درخواست های شما بیش|کد امنیتی را وارد/i.test(text)) return 'blocked'
  if (mark && !text.includes(normalize(mark))) return 'missing'
  const host = location.hostname.replace(/^www\./,'')
  let scope
  if (host === 'alibaba.ir') {
    scope = [...document.querySelectorAll('.available-card')]
  } else if (host === 'mrbilit.com') {
    const day = new URL(location.href).searchParams.get('departureDate')
    if (day) {
      const [,month,date] = day.split('-').map(Number)
      const selected = document.querySelector('.day-view-container.selected p')
      if (!selected || !normalize(selected.innerText).endsWith(' '+month+'/'+date)) return 'missing'
    }
    scope = [...document.querySelectorAll('.cards-container article.trip-card')]
  } else {
    scope = [...document.querySelectorAll('tr,article,li,div,span,td,p')].filter(el =>
      el.childElementCount<7 && el.textContent.length<250 && /صندلی|ظرفیت|جای خالی/.test(el.textContent))
  }
  for (const card of scope) {
    if (!card.getClientRects().length || getComputedStyle(card).visibility==='hidden') continue
    const line = normalize(card.innerText)
    if (/تکمیل ظرفیت|ظرفیت تکمیل|ظرفیت تمام/.test(line)) continue
    const match = line.match(/(\d+)\s*\+?\s*(?:صندلی|جای خالی)/) ||
      line.match(/(?:ظرفیت باقی مانده|ظرفیت خالی|صندلی خالی)\s*[:：]?\s*(\d+)/)
    if (match && Number(match[1])>=minimum) {
      const time = line.match(/\b\d{1,2}:\d{2}\b/)?.[0]
      return match[1]+' صندلی'+(time?' · '+time:'')
    }
  }
  if (!scope.length && !/قطاری موجود نیست|تکمیل ظرفیت|قطاری یافت نشد|موجود شد خبرم کن/.test(text)) return 'missing'
  return ''
}
