export async function searchMrbilit(browser, watch) {
  const page = await browser.newPage()
  const [, month, day] = watch.day.split('-').map(Number)
  const dateText = month + '/' + day
  let stage = 'navigation'
  try {
    const response = await page.goto(watch.mrUrl, {waitUntil:'domcontentloaded',timeout:12000}).catch(()=>null)
    if ((response && !response.ok()) || new URL(page.url()).pathname !== new URL(watch.mrUrl).pathname) throw Error('http-'+(response?.status() || 'redirect'))
    stage = 'calendar'
    await page.waitForSelector('.day-view-container', {timeout:6000})
    const requested = new URL(watch.mrUrl).searchParams.get('departureDate')
    if (new URL(page.url()).searchParams.get('departureDate') !== requested) throw Error()
    const dateVisible = await page.evaluate(date => {
      const match = [...document.querySelectorAll('.day-view-container')].find(item =>
        [...item.querySelectorAll('p')].some(label => label.textContent.trim().endsWith(' '+date)))
      if (!match) return false
      if (!match.classList.contains('selected')) match.click()
      return true
    }, dateText)
    if (!dateVisible) return {status:'date-unavailable',rows:[]}
    await page.evaluate(() => document.querySelector('.cards-container')?.scrollIntoView())
    stage = 'results'
    await page.waitForFunction(date => {
      const selected = document.querySelector('.day-view-container.selected')
      return [...(selected?.querySelectorAll('p') || [])].some(label => label.textContent.trim().endsWith(' '+date)) &&
        (document.querySelector('.cards-container article.trip-card') || /نتیجه‌ای یافت نشد|قطاری یافت نشد|بلیطی یافت نشد/.test(document.body.innerText))
    }, {timeout:12000}, dateText)
    const result = await page.evaluate(count => {
      const rows = []
      const cards = [...document.querySelectorAll('.cards-container article.trip-card')]
      for (const card of cards) {
        const button = card.querySelector('button.reserve-button:not(:disabled)')
        if (!button || !button.innerText.includes('رزرو آنلاین') || !button.getClientRects().length) continue
        const text = card.innerText.replace(/[۰-۹٠-٩]/g,digit=>digit.charCodeAt(0)&15)
        const times = text.match(/\b\d{1,2}:\d{2}\b/g) || []
        const seats = Number(text.match(/(\d+)\s*\+?\s*صندلی/)?.[1])
        const price = card.querySelector('.pricing-container .price')?.innerText.trim() || text.match(/([\d,٬]+)\s*تومان/)?.[1]
        if (!Number.isFinite(seats) || seats < count || !price) continue
        rows.push({name:text.split('\n').find(line=>line.trim())?.trim() || 'قطار',from:times[0],to:times[1],seats,price})
      }
      return {status:rows.length?'found':'empty',rows}
    }, watch.count)
    return {...result,url:watch.mrUrl}
  } catch (error) {
    return {status:'unreadable',reason:error.message.startsWith('http-')?error.message:stage,rows:[]}
  } finally {
    await page.close().catch(()=>{})
  }
}
