import {launch} from '@cloudflare/puppeteer'
import html from './index.html'
import {alibabaLink, stations} from './cities.mjs'
import {searchMrbilit} from './mrbilit.mjs'
import {readResults, trainSearch} from './scan.mjs'

const browserTimeout = 24000
const lifetime = 24 * 3600
const interval = 5 * 60 * 1000
const sessionPattern = /^[a-f0-9-]{36}$/
const json = (body, status = 200) => Response.json(body, {status, headers:{'Cache-Control':'no-store'}})
const load = (env, key) => env.DB.get(key, 'json')
const save = (env, key, data) => env.DB.put(key, JSON.stringify(data), {expirationTtl:lifetime})

async function run(env, watch) {
  const previous = await load(env, 'result:' + watch.id)
  if (previous && (!previous.active || Date.now() - previous.at < interval - 30000)) return
  const remaining = (previous?.remaining ?? 18) - 1
  const result = {at:Date.now(), remaining, active:remaining > 0, status:'unreadable', rows:[]}
  let browser
  try {
    trainSearch(watch.url)
    browser = await launch(env.BROWSER)
    const mr = watch.mrUrl ? searchMrbilit(browser,watch) : null
    try {
      const page = await browser.newPage()
      const response = await page.goto(watch.url,{waitUntil:'domcontentloaded',timeout:browserTimeout})
      if (!response?.ok()) throw Error('upstream')
      await page.waitForFunction(() => document.querySelector('.available-card') ||
        /قطاری موجود نیست|قطاری یافت نشد|قطاری پیدا نشد|بلیطی یافت نشد|نتیجه‌ای یافت نشد/.test(document.body.innerText), {timeout:8000})
      const reached = trainSearch(page.url())
      const expected = new URL(watch.url)
      const actual = new URL(reached.url)
      if (actual.pathname !== expected.pathname ||
          ['departing','returning','adult','child','infant','ticketType','isExclusive','isTransitCar'].some(key =>
            actual.searchParams.get(key) !== expected.searchParams.get(key))) throw Error('redirect')
      const results = await page.evaluate(readResults)
      result.route = results.route
      result.rows = results.rows.filter(row => row.seats === null || row.seats >= watch.count)
      result.status = result.rows.length ? 'found' : results.recognized || results.empty ? 'empty' : 'unreadable'
    } catch {
      result.status = 'unreadable'
    }
    if (mr) result.mrbilit = await mr
    if (result.rows.length || result.mrbilit?.rows.length) result.active = false
  } catch (error) {
    if (error.message === 'past') {
      result.active = false
      result.status = 'expired'
    }
  } finally {
    if (browser) await browser.close().catch(() => {})
  }
  await save(env, 'result:' + watch.id, result)
}

export default {
  async scheduled(_, env) {
    const {keys} = await env.DB.list({prefix:'watch:',limit:100})
    // At most one browser per scheduled tick to fit the free browser tier.
    const pending = []
    for (const key of keys) {
      const watch = await load(env,key.name)
      if (!watch || watch.stopped) continue
      const result = await load(env,'result:'+watch.id)
      if (result?.active === false) continue
      pending.push({watch, at:result?.at || watch.created})
    }
    pending.sort((a,b) => a.at-b.at)
    if (pending.length) await run(env,pending[0].watch)
  },
  async fetch(request,env,ctx) {
    const url = new URL(request.url)
    let session = request.headers.get('Cookie')?.match(/(?:^|;\s*)rail_session=([^;]+)/)?.[1]
    if (url.pathname === '/' && request.method === 'GET') {
      const headers = {'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer'}
      if (!sessionPattern.test(session || '')) {
        session = crypto.randomUUID()
        headers['Set-Cookie'] = 'rail_session='+session+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=2592000'
      }
      return new Response(html.replace('/* STATIONS */[]',JSON.stringify(stations)),{headers})
    }
    if (!sessionPattern.test(session || '')) return json({error:'session'},401)
    if (request.method === 'POST' && request.headers.get('Origin') !== url.origin) return json({error:'origin'},403)
    const key = 'watch:' + session
    const watch = await load(env,key)
    if (url.pathname === '/start' && request.method === 'POST') {
      let search
      try {
        const body = await request.text()
        if (body.length > 4096) return json({error:'url'},400)
        const form = JSON.parse(body)
        search = trainSearch(form.url || alibabaLink(form.origin,form.destination,form.day,form.adult))
        if (!form.url) {
          const origin = stations.find(station=>station.code===form.origin)
          const destination = stations.find(station=>station.code===form.destination)
          search.mrUrl = 'https://mrbilit.com/trains/'+origin.slug+'-'+destination.slug+'?departureDate='+search.day
        }
      }
      catch(error) { return json({error:error.message === 'past' ? 'past' : 'url'},400) }
      if (watch && Date.now()-watch.created < 30000) return json({error:'cooldown'},429)
      const next = {...search,id:crypto.randomUUID(),created:Date.now()}
      await save(env,key,next)
      if (env.CHECK_LIMIT && (await env.CHECK_LIMIT.limit({key:'immediate'})).success) ctx.waitUntil(run(env,next))
      return json({...next,active:true,status:'pending',remaining:18})
    }
    if (!watch) return json({})
    if (url.pathname === '/stop' && request.method === 'POST') await save(env,key,{...watch,stopped:true})
    else if (url.pathname !== '/state' || request.method !== 'GET') return json({},404)
    const result = await load(env,'result:'+watch.id)
    const stopped = watch.stopped || url.pathname === '/stop'
    return json({...watch,active:true,status:'pending',remaining:18,...result,...(stopped?{active:false,status:'stopped'}:{})})
  }
}
