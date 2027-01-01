importScripts('scan.js')
const db=chrome.storage.session
const get=async id=>(await db.get(String(id)))[id]
async function notify(id,message){
 await chrome.notifications.create(String(id),{type:'basic',iconUrl:'icon.png',title:'دیدبان قطار',message,priority:2,requireInteraction:true})
}
async function clear(id){
 await db.remove(String(id))
 await chrome.alarms.clear(String(id))
 await chrome.action.setBadgeText({tabId:id,text:''}).catch(()=>{})
}
async function finish(s,status,badge){
 if((await get(s.id))?.token!==s.token)return
 s.running=false
 s.status=status
 await db.set({[s.id]:s})
 await chrome.alarms.clear(String(s.id))
 await chrome.action.setBadgeText({tabId:s.id,text:badge})
 await notify(s.id,status+' · '+new URL(s.url).hostname)
}
async function check(s,first=false){
 const {id}=s
 const tab=await chrome.tabs.get(id)
 if((tab.pendingUrl&&tab.pendingUrl!==s.url)||tab.url!==s.url)return finish(s,'آدرس تغییر کرد، پایش متوقف شد','!')
 const [{result}]=await chrome.scripting.executeScript({target:{tabId:id},func:scan,args:[s.mark,Number(s.signal)]})
 if((await get(id))?.token!==s.token)return
 if(result==='blocked')return finish(s,'سایت بررسی دستی می‌خواهد','!')
 if(result==='missing'&&first) return finish(s,'نتایج شناسایی نشد. بعد از بارگذاری کامل دوباره شروع کن.','!')
 if(result&&result!=='missing')return finish(s,'ظرفیت احتمالی · '+s.mark+' · '+result,'✓')
 s.seen ||= result!=='missing'
 if(Date.now()+500>=s.next){
  if(!s.seen)return finish(s,'نتایج قابل تأیید نیست، تب را بررسی کن','!')
  s.next=Date.now()+s.period*1000
  s.seen=false
  s.status='در حال بازخوانی'
  await db.set({[id]:s})
  await chrome.tabs.reload(id)
 }else{
  s.status=(s.seen?'فعال · ':'منتظر نتایج · ')+new Date().toLocaleTimeString('fa-IR')
  await db.set({[id]:s})
 }
}
async function handle(s){
 const {id,op}=s
 if(op==='test'){await notify(id,'آزمون هشدار ظرفیت قطار');return 'نمایش اعلان سیستم را بررسی کن.'}
 if(op==='stop'){await clear(id);return 'متوقف شد'}
 const url=new URL(s.url)
 const host=url.hostname.replace(/^www\./,'')
 if(url.protocol!=='https:' || !['alibaba.ir','mrbilit.com','raja.ir'].includes(host))return 'روی تب نتایج قطار علی‌بابا، مستربلیط یا رجا اجرا کن.'
 if(host==='raja.ir' && s.mark.length<2)return 'یک عبارت ثابت مخصوص این سفر مثل تاریخ حرکت وارد کن.'
 if(host==='mrbilit.com' && !url.searchParams.has('departureDate') && !s.mark)return 'برای این لینک یک عبارت ثابت مخصوص سفر وارد کن یا تاریخ را از تقویم انتخاب کن.'
 if(!Number.isInteger(+s.signal)||+s.signal<1||+s.signal>100||s.period<30||s.period>3600)return 'حداقل صندلی و فاصله بررسی را کنترل کن.'
 await clear(id)
 Object.assign(s,{token:crypto.randomUUID(),running:true,next:Date.now()+s.period*1000})
 await db.set({[id]:s})
 await chrome.action.setBadgeText({tabId:id,text:'ON'})
 await chrome.alarms.create(String(id),{periodInMinutes:s.period/60})
 await check(s,true)
 return s.status
}
chrome.runtime.onMessage.addListener((s,_,reply)=>{
 handle(s).then(reply).catch(async()=>{await clear(s.id);reply('دسترسی یا اعلان ناموفق بود. پایش متوقف شد.')})
 return true
})
chrome.alarms.onAlarm.addListener(async a=>{
 const s=await get(a.name)
 if(!s?.running)return
 try{await check(s)}catch{await finish(s,'دسترسی قطع شد؛ تب را بررسی کن','!')}
})
chrome.tabs.onRemoved.addListener(clear)
chrome.tabs.onUpdated.addListener(async(id,info)=>{
 const s=await get(id)
 if(!s?.running)return
 if(info.url&&info.url!==s.url)return finish(s,'آدرس تغییر کرد، پایش متوقف شد','!')
 if(info.status==='complete'){
  for(const ms of [1200,4000,9000])setTimeout(async()=>{
   const current=await get(id)
   if(current?.running&&current.token===s.token)try{await check(current)}catch{await finish(current,'دسترسی قطع شد','!')}
  },ms)
 }
})
chrome.notifications.onClicked.addListener(async key=>{
 const t=await chrome.tabs.update(+key,{active:true}).catch(()=>null)
 if(t)await chrome.windows.update(t.windowId,{focused:true})
})
