const el=id=>document.getElementById(id)
async function init(){
 const [t]=await chrome.tabs.query({active:true,currentWindow:true})
 const all=await chrome.storage.session.get(null), s=all[t.id]
 const show=v=>el('msg').textContent=v
 show(s?.status||'برای هر فروشنده یک تب نتایج باز کن.')
 if(s) for(const k of ['mark','signal','period']) el(k).value=s[k]
 for(const [id,v] of Object.entries(all)){
  if(!v.running)continue
  const b=document.createElement('button')
  b.textContent=new URL(v.url).hostname+' · '+v.mark+' · '+v.status
  b.onclick=async()=>{const x=await chrome.tabs.update(+id,{active:true});await chrome.windows.update(x.windowId,{focused:true})}
  el('list').append(b)
 }
 for(const op of ['start','stop','test'])el(op).onclick=async()=>{
  try{
   const result=await chrome.runtime.sendMessage({op,id:t.id,url:t.url,mark:el('mark').value.trim(),signal:el('signal').value.trim(),period:+el('period').value})
   show(result)
   if(op==='stop')location.reload()
  }catch{show('دسترسی به تب ممکن نیست. دوباره افزونه را باز کن.')}
 }
}
init()
