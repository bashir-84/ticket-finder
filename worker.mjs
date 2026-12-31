import {launch} from '@cloudflare/puppeteer'
import html from './index.html'
import {parse} from './scan.mjs'
const get=e=>e.DB.get('watch','json')
const save=(e,v)=>e.DB.put('watch',JSON.stringify(v))
async function run(e,v){
 if(!v?.active||Date.now()-v.at<240000)return
 const today=new Date().toLocaleDateString('en-US-u-ca-persian',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'}).split('/')
 if(v.day<[today[2],today[0],today[1]].join('-')||v.left<=0){await save(e,{...v,active:false});return}
 let b
 try{
 b=await launch(e.BROWSER)
 const p=await b.newPage()
 const r=await p.goto(v.url,{waitUntil:'domcontentloaded',timeout:16000})
 if(!r.ok())throw Error()
 await p.waitForFunction(()=>/صندلی\s*باقی|تکمیل ظرفیت/.test(document.body.innerText),{timeout:6500})
 if(p.url()!==v.url)throw Error()
 v.rows=parse(await p.evaluate(()=>document.body.innerText),v.count,v.day)
 v.error=false
 }catch{v.error=true;v.rows=[]}finally{if(b)await b.close().catch(()=>{})}
 v.left--;v.at=Date.now()
 if(v.rows.length||!v.left)v.active=false
 if((await get(e))?.id===v.id)await save(e,v)
}
export default {
 async scheduled(_,e){await run(e,await get(e))},
 async fetch(req,e,ctx){const headers={'Access-Control-Allow-Origin':'https://bashir-84.github.io','Access-Control-Allow-Headers':'Authorization','Access-Control-Allow-Methods':'POST, GET, OPTIONS'};if(req.method==='OPTIONS')return new Response(null,{headers});const res=await this.route(req,e,ctx);for(const [k,v] of Object.entries(headers))res.headers.set(k,v);return res},async route(req,e,ctx){
 const path=new URL(req.url).pathname
 if(path==='/')return new Response(html,{headers:{'Content-Type':'text/html;charset=utf-8','Referrer-Policy':'no-referrer'}})
 if(!e.KEY||req.headers.get('Authorization')!=='Bearer '+e.KEY)return new Response('',{status:401})
 let v=await get(e)
 if(req.method==='POST'){
 if(path==='/start'){
 const {day,count}=await req.json()
 if(!/^14\d\d-(0[1-9]|1[012])-(0[1-9]|[12]\d|3[01])$/.test(day)||![1,2,3,4,5,6].includes(count))return new Response('',{status:400})
 const url='https://www.alibaba.ir/train/THR-MHD?adult='+count+'&child=0&infant=0&departing='+day+'&ticketType=Family&isExclusive=false&isTransitCar=false'
 v={day,count,url,id:crypto.randomUUID(),active:true,at:0,left:18,rows:[]}
 await save(e,v);ctx.waitUntil(run(e,{...v}))
 }else if(path==='/stop'){v={...v,active:false,id:crypto.randomUUID()};await save(e,v)}
 }
 return Response.json(v||{},{headers:{'Cache-Control':'no-store'}})
 }}
