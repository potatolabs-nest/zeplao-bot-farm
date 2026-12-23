import {test} from 'node:test'
import assert from 'node:assert/strict'
import {FarmStore} from './farm.mjs'
import {handler} from './bot.mjs'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

function fixture(file=':memory:'){
 let now=10000,n=0
 const store=new FarmStore(file,()=>now)
 return {store,advance:ms=>now+=ms,
  act:(userId,type,params={})=>store.act('g',{userId},{type,k:0,id:'c2',rev:store.state('g',userId).farm.rev,nonce:String(++n),...params}),
  get:(id='a',room='g')=>store.state(room,id)}
}
test('concurrent harvest and replay credit exactly one collector',()=>{
 const {act,get,advance}=fixture()
 act('a','fill');act('b','care');act('a','harvest')
 assert.equal(get().farm.gold,4500)
 advance(17000)
 const action={rev:2,nonce:'same'}
 act('b','harvest',action);act('a','harvest',action);act('b','harvest',action)
 assert.equal(get().farm.gold,5588)
 assert.equal(get().farm.xp,80)
 assert.equal(get().me.gems,0)
 assert.equal(get('b').me.gems,4)
 assert.equal(get('b','other').farm.gold,5000)
 act('b','buy',{id:'shirt'});act('b','buy',{id:'shirt'});act('b','buy',{id:'home'})
 assert.equal(get('b','other').me.gems,1)
 assert.deepEqual(get('b','other').me.owned,['shirt'])
 assert.equal(get().farm.gold,5588)
})
test('reject locked land, invalid items, early harvest and client balances',()=>{
 const {act,get}=fixture()
 for(const param of [{index:0},{id:'constructor'},{k:2,id:'f2'},{id:'c1'},{index:-1}])act('a','fill',param)
 act('a','buy',{id:'villa',gems:999});assert.equal(get().farm.rev,0)
 act('a','fill',{index:7,gold:500000,price:0});act('a','harvest',{now:9e9})
 assert.equal(get().farm.gold,4875);assert.equal(get().me.gems,0)
})
test('offline growth, storage and presence expiration',t=>{
 const dir=mkdtempSync(join(tmpdir(),'kfarm-'))
 t.after(()=>rmSync(dir,{recursive:true,force:true}))
 const file=join(dir,'game.db'),a=fixture(file)
 a.act('a','fill');a.store.db.close()
 const b=fixture(file);b.advance(26000);b.act('b','harvest')
 assert.equal(b.get('b').me.gems,4)
 b.advance(66000);assert.equal(b.get().people.length,0)
 b.store.db.close()
})
test('Zeplao shares a session, uses verified sender, targets private pushes and rejects wrong room',async()=>{
 const {store,get}=fixture(),calls=[]
 const run=handler(store,async(method,p)=>{calls.push({method,...p});return {id:'sid'}},'kfarmbot')
 for(const userId of ['a','b'])await run({kind:'message',message:{from:{userId},command:'farm',conversationId:'g'}})
 assert.equal(calls.filter(c=>c.method==='createSession').length,1)
 const send=(conversationId,action)=>run({kind:'widget_action',widgetAction:{conversationId,from:{userId:'a'},sessionId:'sid',action}})
 const action={type:'fill',k:0,rev:0,id:'c2',nonce:'1',userId:'b'}
 await send('wrong',action);assert.equal(get().farm.rev,0)
 await send('g',action);assert.equal(get().farm.rev,1)
 for(const c of calls.filter(c=>c.method==='pushState')){
  assert.ok(c.to);assert.equal(c.to,c.state.me.id)
  assert.ok(c.state.people.every(p=>!('gems' in p)))
 }
 await send('g',{closed:true});assert.equal(get().people.length,1)
})

test('Zeplao pins widget versions per session, so a new upload rolls the session without losing the farm',async()=>{
 const {store,act,get}=fixture(),calls=[]
 let version=1,created=0
 const run=handler(store,async(method,p)=>{
  calls.push({method,...p})
  if(method==='createSession')return {id:'sid'+(++created),widgetVersion:version}
  return {}
 },'kfarmbot',()=>version)
 const message=()=>run({kind:'message',message:{from:{userId:'a'},command:'farm',conversationId:'g'}})
 await message()
 act('a','fill',{index:7})
 await message()
 assert.equal(calls.filter(c=>c.method==='createSession').length,1)

 version=2
 await message()
 assert.equal(calls.filter(c=>c.method==='createSession').length,2)
 assert.equal(store.get('session:g'),'sid2')
 assert.equal(store.get('sessionVersion:g'),2)
 assert.equal(get().farm.rev,1,'garden data survives a session roll')

 const from={userId:'a'}
 await run({kind:'widget_action',widgetAction:{conversationId:'g',sessionId:'sid1',from,action:{type:'fill',k:0,id:'c2',index:8,rev:1,nonce:'old'}}})
 assert.equal(get().farm.rev,1,'the widget pinned to the old version cannot mutate the farm')
 await run({kind:'widget_action',widgetAction:{conversationId:'g',sessionId:'sid2',from,action:{type:'fill',k:0,id:'c2',index:8,rev:1,nonce:'new'}}})
 assert.equal(get().farm.rev,2,'the newly pinned session can mutate the farm')
})

test('thao tác hỏng trả đúng lý do, không đổi vườn',()=>{
 const {act,get}=fixture()
 let r=act('a','fill',{index:0})
 assert.equal(r.error,true);assert.equal(r.only,true);assert.match(r.text,/chưa mở khóa/)
 assert.equal(get().farm.gold,5000)
 r=act('a','care',{index:7})
 assert.equal(r.error,true);assert.equal(r.text,'Ô này đang trống.')
 r=act('a','fill',{index:7});assert.ok(r.cells)
 r=act('a','care',{index:7});assert.ok(r.cells)
 r=act('a','care',{index:7})
 assert.equal(r.error,true);assert.match(r.text,/đã được chăm sóc rồi/)
 r=act('a','harvest',{index:7})
 assert.equal(r.error,true);assert.match(r.text,/Chưa chín — còn \d+ giây/)
 const rev=get().farm.rev
 r=act('a','fill',{index:7,rev:rev-1})
 assert.equal(r.error,true);assert.match(r.text,/vừa thay đổi/)
 assert.equal(get().farm.rev,rev)
 r=act('a','buy',{id:'villa'})
 assert.equal(r.error,true);assert.match(r.text,/Không đủ kim cương/)
 // Cùng nonce: không chạy lại thao tác, có lời giải thích riêng.
 const f=fixture()
 const first=f.act('a','fill',{nonce:'same'})
 assert.ok(first.cells)
 const after=f.get().farm.rev
 const dup=f.act('a','fill',{nonce:'same'})
 assert.equal(dup.error,true);assert.match(dup.text,/đã được gửi rồi/)
 assert.equal(f.get().farm.rev,after)
})

test('QFarm warehouse loop: harvest stores produce, selling credits the shared fund',()=>{
 const {act,get,advance}=fixture()
 act('a','fill',{index:7})
 act('a','care',{index:7})
 advance(17000)
 const h=act('a','harvest',{index:7,store:true})
 assert.equal(h.error,undefined)
 assert.equal(h.type,'harvest')
 assert.equal(get().farm.gold,4875)
 assert.equal(get().farm.xp,20)
 assert.deepEqual(get('a').me.bag,{c2:16})
 assert.deepEqual(get('b').me.bag,{})
 assert.equal(get().me.gems,1)

 const bad=act('b','sell',{id:'c2'})
 assert.equal(bad.error,true)
 assert.match(bad.text,/không có sản phẩm/)
 const sell=act('a','sell')
 assert.equal(sell.error,undefined)
 assert.equal(sell.total,272)
 assert.deepEqual(get('a').me.bag,{})
 assert.equal(get().farm.gold,5147)
 assert.equal(get().farm.rev,4)

 // Re-sending a successful sale must not pay twice.
 const replay=act('a','sell',{nonce:sell.nonce})
 assert.equal(replay.error,true)
 assert.match(replay.text,/đã được gửi rồi/)
 assert.equal(get().farm.gold,5147)
})

test('QFarm catalog and land operations are available in the shared store',()=>{
 const {act,get}=fixture()
 assert.deepEqual(globalThis.kfarmRules.catalog.map(group=>group.length),[753,300,16])
 assert.ok(globalThis.kfarmRules.items.c1048)
 let r=act('a','fill',{index:7})
 assert.equal(r.error,undefined)
 r=act('a','clear',{index:7})
 assert.equal(r.error,undefined)
 assert.equal(get().farm.farms[0][7],null)
 assert.equal(get().farm.rev,2)
 const before=get().farm.gold
 r=act('a','sell',{id:'not-an-item'})
 assert.equal(r.error,true)
 assert.equal(get().farm.gold,before)
})

test('QFarm background themes are shared and validated',()=>{
 const {act,get}=fixture()
 assert.equal(get().farm.theme,'1')
 const r=act('a','theme',{id:'809'})
 assert.equal(r.error,undefined)
 assert.equal(get().farm.theme,'809')
 assert.equal(get('b').farm.theme,'809')
 const bad=act('a','theme',{id:'not-a-theme'})
 assert.equal(bad.error,true)
 assert.equal(get().farm.theme,'809')
})
