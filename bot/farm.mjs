import {DatabaseSync} from 'node:sqlite'
import {mkdirSync} from 'node:fs'
import {dirname} from 'node:path'
import './widget/catalog.js'
const {catalog,items,unlock,gates,levelOf,plotLevelFor,goods,category}=globalThis.kfarmRules
const THEME_IDS=new Set(['1','85','309','321','809','900'])
const emptyFarm=()=>({gold:5000,xp:0,rev:0,theme:'1',farms:[24,18,18].map(n=>Array(n).fill(null)),logs:[]})
const normalizeFarm=farm=>{
 if(!THEME_IDS.has(farm?.theme))farm.theme='1'
 return farm
}
const emptyUser=()=>({gems:0,owned:[],wear:[null,null,null],bag:{}})
const normalizeUser=user=>({...emptyUser(),...user,bag:{...user?.bag}})
const cycle=(id,now)=>{
 const duration=20+5*unlock[id]
 return {id,duration,end:now+duration*1000}
}
const fail=text=>({error:true,text})
function change(farm,user,a,now){
 if(a.type==='buy'){
  if(typeof a.id!=='string'||!Object.hasOwn(goods,a.id))return fail('Món đồ này không có trong cửa hàng.')
  const [name,,price]=goods[a.id]
  if(!user.owned.includes(a.id)){
   if(user.gems<price)return fail('Không đủ kim cương: cần '+price+' 💎, bạn còn '+user.gems+' 💎.')
   user.gems-=price
   user.owned.push(a.id)
  }
  user.wear[category(a.id)]=a.id
  return {text:'Đã trang bị '+name,personal:true}
 }
 if(a.type==='theme'){
  if(farm.rev!==a.rev)return fail('Vườn vừa thay đổi ở chỗ khác. Đã đồng bộ lại, bạn thử lại nhé.')
  if(typeof a.id!=='string'||!THEME_IDS.has(a.id))return fail('Cảnh vườn này không có trong bộ sưu tập.')
  farm.theme=a.id
  farm.rev++
  return {type:'theme',theme:a.id,text:'đổi cảnh vườn'}
 }
 if(a.type==='sell'){
  if(farm.rev!==a.rev)return fail('Vườn vừa thay đổi ở chỗ khác. Đã đồng bộ lại, bạn thử lại nhé.')
  const bag=user.bag||(user.bag={})
  const ids=a.id===undefined?Object.keys(bag):[a.id]
  if(typeof a.id!=='string'&&a.id!==undefined)return fail('Sản phẩm cần bán không hợp lệ.')
  if(!ids.length)return fail('Kho chưa có sản phẩm nào để bán.')
  let total=0
  const sold=[]
  for(const id of ids){
   const qty=bag[id]
   if(typeof id!=='string'||!Number.isInteger(qty)||qty<=0){
    if(a.id!==undefined)return fail('Trong kho không có sản phẩm này.')
    continue
   }
   const item=items[id]
   if(!item)return fail('Sản phẩm này không có trong kho.')
   const value=qty*item[4]
   total+=value
   sold.push({id,qty,value})
   delete bag[id]
  }
  if(!sold.length)return fail('Kho chưa có sản phẩm nào để bán.')
  farm.gold+=total
  farm.rev++
  return {sold,total,text:'bán '+sold.length+' loại nông sản • +'+total+' xu chung',type:'sell'}
 }
 const k=a.k,l=levelOf(farm.xp)
 if(!Number.isInteger(k)||!farm.farms[k])return fail('Khu vườn này không tồn tại.')
 if(l<gates[k])return fail('Chưa mở khu này — cần đạt cấp '+gates[k]+'.')
 if(a.type!=='fill'&&a.type!=='care'&&a.type!=='harvest'&&a.type!=='clear')return fail('Thao tác không hợp lệ.')
 if(farm.rev!==a.rev)return fail('Vườn vừa thay đổi ở chỗ khác. Đã đồng bộ lại, bạn thử lại nhé.')
 if(a.index!==undefined&&(!Number.isInteger(a.index)||a.index<0||a.index>=farm.farms[k].length))return fail('Ô này không tồn tại.')
 const cells=[]
 let coins=0,xp=0,why=''
 const no=msg=>{if(!why)why=msg}
 farm.farms[k].forEach((p,i,plots)=>{
  if(a.index!==undefined&&a.index!==i)return
  const locked=plotLevelFor(k,i)>l
  // Bỏ qua ô chưa mở khi làm cả loạt; chỉ nói lý do khi người chơi chọn
  // riêng một ô đang khoá.
  if(locked){if(a.index!==undefined)no('Ô này chưa mở khóa — cần đạt cấp '+plotLevelFor(k,i)+'.');return}
  if(a.type==='fill'){
   if(p){no('Ô này đã có cây rồi.');return}
   const item=catalog[k].find(row=>row[0]===a.id)
   if(!item){no('Không có loại này trong cửa hàng.');return}
   if(unlock[a.id]>l){no('Cần đạt cấp '+unlock[a.id]+' để dùng '+item[1]+'.');return}
   if(farm.gold<item[2]){no('Không đủ xu: cần '+item[2]+' xu, còn '+farm.gold+' xu.');return}
   coins-=item[2];farm.gold-=item[2];plots[i]=cycle(a.id,now)
  }else if(a.type==='care'){
   if(!p){no('Ô này đang trống.');return}
   if(p.end<=now){no('Cây đã chín rồi — không cần chăm nữa.');return}
   if(p.cared){no('Ô này đã được chăm sóc rồi.');return}
   p.cared=true;p.end-=8000
  }else if(a.type==='harvest'){
   if(!p){no('Ô này đang trống.');return}
   if(p.end>now){no('Chưa chín — còn '+Math.ceil((p.end-now)/1000)+' giây.');return}
   const [, , ,qty,price]=catalog[k].find(row=>row[0]===p.id)
   // The web port follows QFarm's warehouse loop by default. Omitting
   // `store` keeps the original auto-sell contract used by the bot API.
   if(a.store===true)user.bag[p.id]=(user.bag[p.id]||0)+qty
   else coins+=qty*price
   xp+=20+2*(unlock[p.id]-1)
   plots[i]=k===1?cycle(p.id,now):null
  }else{
   if(!p){no('Ô này đang trống.');return}
   plots[i]=null
  }
  cells.push(i)
 })
 if(!cells.length)return fail(why||'Không có ô nào phù hợp để làm thao tác này.')
 if(xp){
  farm.gold+=coins;farm.xp+=xp;user.gems+=cells.length
 }
 farm.rev++
 const n=cells.length
 const stored=a.type==='harvest'&&a.store===true
 const text=xp?'thu '+n+' ô • '+(stored?'vào kho':'+'+coins+' xu chung')+' • +'+n+' 💎':a.type==='care'?'chăm '+n+' ô • −8 giây':a.type==='clear'?'dọn '+n+' ô':(k?'thả giống ':'gieo ')+n+' ô • '+coins+' xu'
 return {k,cells,text,type:a.type}
}

export class FarmStore{
 constructor(file,clock=Date.now){
  this.now=clock
  mkdirSync(dirname(file),{recursive:true})
  this.db=new DatabaseSync(file)
  this.db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS kv(key TEXT PRIMARY KEY, value TEXT NOT NULL)')
  this.read=this.db.prepare('SELECT value FROM kv WHERE key=?')
  this.write=this.db.prepare('INSERT OR REPLACE INTO kv VALUES(?,?)')
  this.online=new Map()
 }
 get(key,fallback){const row=this.read.get(key);return row?JSON.parse(row.value):fallback}
 put(key,val){this.write.run(key,JSON.stringify(val))}
 room(id){
  if(!this.online.has(id))this.online.set(id,new Map())
  const room=this.online.get(id)
  for(const [uid,p] of room)if(this.now()-p.time>65000)room.delete(uid)
  return room
 }
 state(id,uid){
  const room=this.room(id)
  const people=Array.from(room,([key,p])=>({id:key,name:p.name,x:p.x,y:p.y,wear:this.get('user:'+key,emptyUser()).wear}))
  const farm=normalizeFarm(this.get('farm:'+id,emptyFarm()))
  return {farm,now:this.now(),people,me:{id:uid,...normalizeUser(this.get('user:'+uid,emptyUser()))}}
 }
 act(id,who,a){
  const uid=who.userId,room=this.room(id),now=this.now()
  const name=String(who.displayName||'Nông dân').slice(0,24)
  if(a?.closed===true){room.delete(uid);return {}}
  const pos=room.get(uid)??{x:27+room.size%5*14,y:20+Math.floor(room.size/5)%4*9}
  const join=!room.has(uid)
  room.set(uid,{...pos,name,time:now})
  if(a?.type==='sync')return {only:!join}
  if(a?.type==='move'&&Number.isFinite(a.x)&&Number.isFinite(a.y)){
   room.set(uid,{name,time:now,x:Math.max(5,Math.min(92,a.x)),y:Math.max(16,Math.min(88,a.y))})
   return {}
  }
  if(!a||typeof a.nonce!=='string'||!a.nonce.length||a.nonce.length>80)return {only:true,error:true,text:'Thao tác thiếu mã chống lặp.'}
  this.db.exec('BEGIN IMMEDIATE')
  try{
   const farm=normalizeFarm(this.get('farm:'+id,emptyFarm())),user=normalizeUser(this.get('user:'+uid,emptyUser()))
   const recent=this.get('seen:'+uid,[])
   if(recent.includes(a.nonce)){
    this.db.exec('COMMIT')
    return {only:true,error:true,text:'Thao tác này đã được gửi rồi.',nonce:a.nonce}
   }
   const result=change(farm,user,a,now)
   if(result){
    this.put('seen:'+uid,[a.nonce,...recent.slice(0,63)])
    if(!result.error&&!result.personal){
     farm.logs.unshift(name+' · '+result.text)
     farm.logs.length=Math.min(15,farm.logs.length)
     this.put('farm:'+id,farm)
    }
    if(!result.error)this.put('user:'+uid,user)
   }
   this.db.exec('COMMIT')
   if(!result)return {only:true,error:true,text:'Thao tác không hợp lệ.',nonce:a.nonce}
   return result.error?{only:true,...result,nonce:a.nonce}:{...result,by:uid,name,nonce:a.nonce}
  }catch(e){this.db.exec('ROLLBACK');throw e}
 }
}
