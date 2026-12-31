export function readResults() {
  const normalize = text => text.replace(/[۰-۹٠-٩]/g, digit => digit.charCodeAt(0) & 15)
  const cards = [...document.querySelectorAll('.available-card')]
  const rows = []
  let recognized = 0
  for (const card of cards) {
    const text = normalize(card.innerText)
    if (/تکمیل ظرفیت|ظرفیت تکمیل/.test(text)) {
      recognized++
      continue
    }
    const button = [...card.querySelectorAll('button')].find(element =>
      !element.disabled && element.getAttribute('aria-disabled') !== 'true' &&
      /انتخاب (بلیط|بلیت)/.test(element.innerText) && element.getClientRects().length)
    if (!button) continue
    recognized++
    const times = text.match(/\b\d{1,2}:\d{2}\b/g) || []
    const price = text.match(/([\d,٬]+)\s*تومان/)
    const seats = text.match(/(\d+)\s*صندلی\s*باقی[\s\u200c]*مانده/)
    const names = [...card.querySelectorAll('strong')].map(element => element.innerText.trim()).filter(name => /[آ-ی]/.test(name))
    rows.push({name: names.slice(0, 2).join(' · ') || 'قطار', from: times[0], to: times[1], price: price?.[1], seats: seats ? Number(seats[1]) : null})
  }
  const body = document.body.innerText
  const route = body.match(/^بلی[طت] قطار .+$/m)?.[0]
  const empty = /قطاری موجود نیست|قطاری یافت نشد|قطاری پیدا نشد|بلیطی یافت نشد|نتیجه‌ای یافت نشد|نتایج\s*:\s*[۰0]\b/.test(body)
  return {rows, route, recognized, empty}
}

export function trainSearch(value) {
  const url = new URL(value)
  if (url.protocol !== 'https:' || !['alibaba.ir','www.alibaba.ir'].includes(url.hostname) ||
      url.port || url.username || url.password || !/^\/train\/[A-Z0-9]+-[A-Z0-9]+\/?$/.test(url.pathname)) throw Error('url')
  url.hostname = 'www.alibaba.ir'
  url.hash = ''
  const day = url.searchParams.get('departing')
  const returning = url.searchParams.get('returning')
  const today = Object.fromEntries(new Intl.DateTimeFormat('en-US-u-ca-persian', {
    timeZone: 'Asia/Tehran', year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts().map(part => [part.type,part.value]))
  const valid = date => /^14\d{2}-(0[1-9]|1[012])-(0[1-9]|[12]\d|3[01])$/.test(date) && !(Number(date.slice(5,7)) > 6 && date.endsWith('-31'))
  if (!valid(day) || (returning && (!valid(returning) || returning < day))) throw Error('date')
  if (day < [today.year,today.month,today.day].join('-')) throw Error('past')
  const count = Number(url.searchParams.get('adult') || 1) + Number(url.searchParams.get('child') || 0)
  if (!Number.isInteger(count) || count < 1) throw Error('url')
  return {url: url.href, day, returning, count}
}
