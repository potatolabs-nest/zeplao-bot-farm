import {FarmStore} from './farm.mjs'
import {pathToFileURL} from 'node:url'
import {setTimeout as wait} from 'node:timers/promises'

export function handler(store,call,username,widgetVersion=0){
 const currentVersion=()=>typeof widgetVersion==='function'?widgetVersion():widgetVersion
 async function apply(room,sessionId,who,action){
  if(!who?.userId)return
  const event=store.act(room,who,action)
  // A targeted push keeps the wallet out of the shared session cache.
  const recipients=event.only?[who.userId]:Array.from(store.room(room).keys())
  await Promise.all(recipients.map(to=>{
   const visible=event.personal&&to!==who.userId?{}:event
   return call('pushState',{sessionId,to,state:{...store.state(room,to),event:visible}})
    .catch(e=>console.error('pushState',e.message))
  }))
 }
 return async update=>{
  if(update.kind==='bot_removed'){
   const id=update.membership.conversationId
   store.put('session:'+id,null);store.put('sessionVersion:'+id,null);store.online.delete(id)
  }
  if(update.kind==='message'){
    const {conversationId:id,from,command,text}=update.message
    if(command!=='farm'&&!['/farm','@'+username,'/farm@'+username].includes(text?.trim()))return
    const show=sessionId=>call('showSession',{sessionId,to:from.userId})
    let session=store.get('session:'+id)
    const version=currentVersion()
    // Zeplao pins a session to the widget version that existed when it was
    // created. A newly uploaded widget does not change existing sessions, so
    // roll the session on the next /farm while keeping the farm data intact.
    if(session&&store.get('sessionVersion:'+id)!==version)session=null
    if(session){
     try{await show(session)}catch(e){
      if(![400,404,409,410].includes(e.status))throw e
     session=null
    }
   }
    if(!session){
     const created=await call('createSession',{conversationId:id,title:'KFarm • Vườn chung',userIds:[from.userId]})
     session=created.id
     store.put('session:'+id,session)
     store.put('sessionVersion:'+id,Number.isFinite(created.widgetVersion)?created.widgetVersion:version)
     await show(session)
    }
   await apply(id,session,from,{type:'sync'})
  }
  if(update.kind==='widget_action'){
   const {conversationId:id,sessionId,from,action}=update.widgetAction
   if(!id||!sessionId||sessionId!==store.get('session:'+id))return
   await apply(id,sessionId,from,action)
  }
 }
}
async function run(){
 const token=process.env.ZEPLAO_BOT_TOKEN
 if(!token)throw Error('Cần ZEPLAO_BOT_TOKEN của bot KFarm mới')
 const api=process.env.ZEPLAO_BOT_API||'https://api-bot.kuku.vn'
 const store=new FarmStore(process.env.KFARM_DB||'data/kfarm.sqlite')
 async function call(method,body){
  const res=await fetch(api+'/'+method,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(40000)})
  if(!res.ok)throw Object.assign(Error(method+' HTTP '+res.status),{status:res.status})
  return res.json()
 }
 const me=await call('getMe')
 if(me.username!==(process.env.KFARM_USERNAME||'kfarmbot'))throw Error('Tên bot không khớp KFARM_USERNAME')
 await call('setCommands',{commands:[{command:'farm',opensWidget:true,description:'Mở vườn KFarm của cuộc trò chuyện'}]})
 console.log("KFarm @"+me.username+" ready • widget v"+me.widgetVersion)
 const handle=handler(store,call,me.username,()=>me.widgetVersion)
 let offset=store.get('offset',0)
 for(;;){
  try{
   const updates=await call('getUpdates?offset='+offset+'&timeout=30')
   for(const update of updates){
    try{await handle(update)}catch(e){if(!e.status||e.status>=500||e.status===429)throw e;console.error(e.message)}
    store.put('offset',offset=update.id)
   }
  }catch(e){console.error(e.message);await wait(2000)}
 }
}
if(import.meta.url===pathToFileURL(process.argv[1]).href)await run()
