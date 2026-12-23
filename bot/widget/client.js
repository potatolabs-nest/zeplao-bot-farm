const host=window.Zeplao
let people=[],lastSync=0
let panelSig=''
let pendingNonce='',pendingTimer=0,shownEvent=''
function ack(nonce){
 if(pendingNonce!==nonce)return
 pendingNonce='';clearTimeout(pendingTimer)
 document.body.classList.remove('busy')
 document.body.removeAttribute('aria-busy')
}
const send=(type,params={})=>{
 if(!s||pendingNonce)return
 box.close()
 const nonce=Date.now()+'-'+Math.random()
 pendingNonce=nonce
 document.body.classList.add('busy')
 document.body.setAttribute('aria-busy','true')
 $('#status').textContent='Đang xử lý…'
 clearTimeout(pendingTimer)
 pendingTimer=setTimeout(()=>{
  if(pendingNonce!==nonce)return
  pendingNonce='';document.body.classList.remove('busy');document.body.removeAttribute('aria-busy');$('#status').textContent=''
  notice('Máy chủ chưa trả lời — kiểm tra kết nối rồi thử lại.','error')
 },8000)
 host.send({type,k:s.k,rev:s.rev,nonce,...params})
}
// Trong lúc chờ máy chủ xác nhận thì không cho bấm dồn thêm thao tác.
document.addEventListener('click',e=>{
 if(!pendingNonce)return
 e.preventDefault();e.stopImmediatePropagation()
},true)
function fill(id=s.chosen[s.k],index){
 s.chosen[s.k]=id
 send('fill',{id,index})
}
function care(index){send('care',{index})}
function harvest(index){send('harvest',{index})}
function safe(text){
 const span=document.createElement('span')
 span.textContent=text
 return span.innerHTML
}
function panel(kind,index){
 if(!s)return
 const k=s.k
 let title,html
 if(kind==='shop'){
  title=['Hạt giống','Vật nuôi','Thủy sản'][k]
  html='<p>Chi từ quỹ chung • '+fmt(s.gold)+' xu</p><div class="grid">'+catalog[k].map(([id,n,price])=>{
   const label=picture(id)+n
   if(level()<unlock[id])return '<button class="btn" disabled>'+label+' · Cần cấp '+unlock[id]+'</button>'
   return btn(label+'<span>'+fmt(price)+' xu</span>',"fill('"+id+"',"+index+")",id===s.chosen[k]?'green':'')
  }).join('')+'</div>'
 }else if(kind==='detail'){
  const p=plots()[index]
  if(!p){box.close();return}
  title=items[p.id][1]
  html=picture(p.id)+'<p><span data-left></span> • '+fmt(items[p.id][3]*items[p.id][4])+' xu chung • 1 💎 riêng</p>'
  html+=!remaining(p)?btn('Thu hoạch','harvest('+index+')','green'):p.cared?'Đã chăm sóc':btn('Chăm sóc','care('+index+')')
 }else if(kind==='me'){
  title='Tài sản của tôi • '+me.gems+' 💎'
  html='<p>Thu hoạch mỗi ô nhận 1 💎. Đồ đã mua dùng được ở mọi nhóm.</p><div class="grid">'+Object.entries(goods).map(([id,[name,emoji,price]])=>{
   const active=me.wear.includes(id),owned=me.owned.includes(id)
   const label='<b style="font-size:34px">'+emoji+'</b>'+name+'<span>'+(active?'Đang dùng':owned?'Trang bị':price+' 💎')+'</span>'
   return active||(!owned&&me.gems<price)?'<button class="btn" disabled>'+label+'</button>':btn(label,"send('buy',{id:'"+id+"'})",'green')
  }).join('')+'</div>'
 }else{
  title='Vườn chung • '+fmt(s.gold)+' xu'
  html='<p>Chạm bãi cỏ để đi. Cả nhóm cùng gieo và chăm sóc. Khi thu hoạch, sản phẩm tự bán lấy xu chung. Người thu nhận kim cương riêng.</p><p>Đang chơi · '+people.map(p=>safe(p.name)).join(', ')+'</p><hr>'+s.logs.map(l=>'<p>'+safe(l)+'</p>').join('')
 }
 // Nội dung đổi theo thời gian (đồng hồ đếm ngược) được cập nhật riêng ở dưới, nên
 // chữ ký KHÔNG chứa phần đó: mỗi pushState / tick không được thay lại cả dialog.
 const sig=kind+'\0'+(index??'')+'\0'+title+'\0'+html
 if(sig!==panelSig){
  content.innerHTML='<h2>'+title+'</h2>'+html
  panelSig=sig
 }
 box.dataset.kind=kind
 box.dataset.index=index??''
 if(kind==='detail')refreshDetail(index)
 if(!box.open)box.showModal()
}
function refreshDetail(index){
 const p=plots()[index]
 if(!p){box.close();return}
 const left=content.querySelector('[data-left]')
 if(!left)return
 const t=remaining(p),text=t?'Còn '+t+' giây':'Có thể thu hoạch'
 if(left.textContent!==text)left.textContent=text
}
function renderPeople(){
 const layer=$('#people')
 const old=new Map([...layer.children].map(el=>[el.dataset.uid,el]))
 for(const p of people){
  let el=old.get(p.id)
  if(!el){
   el=document.createElement('div')
   el.className='farmer'+(p.id===me.id?' mine':'')
   el.dataset.uid=p.id
   el.innerHTML='<span></span><div></div>'
   layer.append(el)
  }
  old.delete(p.id)
  if(el.style.left!==p.x+'%')el.style.left=p.x+'%'
  if(el.style.top!==p.y+'%')el.style.top=p.y+'%'
  if(el.firstChild.textContent!==p.name)el.firstChild.textContent=p.name
  const sig=p.wear.join(',')
  if(el.dataset.wear===sig)continue
  el.dataset.wear=sig
  const [shirt,vehicle,house]=p.wear.map(id=>goods[id]?.[1]||'')
  const color=shirt==='👕'?'#2591cf':shirt?'#f06b89':['#ea8732','#408953','#9861bc'][Array.from(p.id).reduce((n,c)=>n+c.codePointAt(0),0)%3]
  el.lastChild.innerHTML=`<b>${house}</b><svg viewBox="0 0 52 65" aria-hidden="true">
   <ellipse cx="26" cy="60" rx="19" ry="4" fill="#27392155"/>
   <g stroke="#55351d" stroke-width="2" stroke-linejoin="round">
   <path fill="#42506c" d="M16 44h20v14h-8l-2-8-2 8h-8Z"/>
   <path fill="#804523" d="M15 55h9v5H12q-1-4 3-5 M28 55h9q4 1 3 5H28Z"/>
   <path fill="#ffcd91" d="M15 34Q3 50 12 49L21 40M36 34Q50 50 40 49L31 40"/>
   <path fill="${color}" d="M19 29L9 37l6 4 3-3-3 11h22l-3-11 3 3 6-4-10-8Z"/>
   <rect x="11" y="10" width="30" height="24" rx="12" fill="#ffce91"/>
   <path fill="#704025" d="M10 23q4 0 10-9l16 3 6 8V10H10Z"/>
   <path fill="#ffd25c" d="M12 11Q14 1 26 2t14 9q19 6-14 5T12 11Z"/>
   <path stroke="#ba5934" fill="none" d="M14 9h24"/>
   <path stroke-linecap="round" fill="none" d="M20 21v2m12-2v2m-9 4q3 3 6 0"/>
   </g></svg><i>${vehicle}</i>`
 }
 old.forEach(el=>el.remove())
}
$('main').addEventListener('click',e=>{
 if(!s||e.target.closest('button,header,footer,aside'))return
 const r=$('#people').getBoundingClientRect()
 send('move',{x:100*(e.clientX-r.left)/r.width,y:100*(e.clientY-r.top)/r.height})
})
host.onState(next=>{
 if(!next?.farm||!next.me||next.farm.rev<(s?.rev??0))return
 const prev=s
 const changed=!prev||prev.rev!==next.farm.rev
 lastSync=Date.now();delta=next.now-lastSync
 const ev=next.event
 if(ev?.nonce)ack(ev.nonce)
 if(!pendingNonce&&$('#status').textContent)$('#status').textContent=''
 me=next.me;people=next.people
 s={...next.farm,k:s?.k??0,chosen:s?.chosen??['c2','a1001','f2']}
 if(changed){
  // Đổi cấp thì cảnh đổi (ô mở thêm, nút khoá đổi), còn một hành động thường chỉ đổi
  // đúng một ô — patch tại chỗ thay vì innerHTML lại nav/field/footer.
  if(!prev||levelOf(prev.xp)!==levelOf(s.xp))draw()
  else patchState(prev)
 }
 const gems=String(me.gems)
 if($('#gems').textContent!==gems)$('#gems').textContent=gems
 renderPeople()
 if(changed&&ev?.k===s.k&&ev.cells){
  for(const i of ev.cells)effect(i,ev.type==='care'&&!s.k?'water':'seed')
 }
 if(ev?.text){
  const key=ev.nonce??ev.text
  if(key!==shownEvent){shownEvent=key;notice((ev.name?ev.name+' · ':'')+ev.text,ev.error?'error':'')}
 }
 if(box.open)panel(box.dataset.kind,box.dataset.index===''?undefined:Number(box.dataset.index))
})
function sync(){host.send({type:'sync'})}
for(const ms of [0,300,1200])setTimeout(()=>{
 if(!s){host.setSize?.(1036,738);host.ready();sync()}
},ms)
setInterval(()=>{
 if(!document.hidden){
  if(!pendingNonce&&Date.now()-lastSync>45000)$('#status').textContent='Đang đồng bộ…'
  sync()
 }
},20000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()})
setInterval(()=>{
 if(!s||document.hidden)return
 tick()
 if(box.open&&box.dataset.kind==='detail')panel('detail',box.dataset.index===''?undefined:Number(box.dataset.index))
},500)
