const $=s=>document.querySelector(s), box=$('dialog'), content=$('article')
const fmt=n=>n.toLocaleString('vi-VN')
const names=['Nông trại','Trang trại','Ao cá']
const btn=(label,action,cls='')=>`<button class="btn ${cls}" onclick="${action.replaceAll('"','&quot;')}">${label}</button>`
const picture=id=>!art[id]?'<span title="Thiếu hình gốc">'+(id[0]==='a'?'🐾':'🌼')+'</span>':`<img alt="" loading="lazy" src="${id[0]==='a'?animalSrc(id):'assets/'+id+art[id]}" >`

let s,me,timer,delta=0
const level=()=>levelOf(s.xp)
const cost=id=>items[id][2]
const plotLevel=i=>plotLevelFor(s.k,i)
const threshold=l=>40*l*(l-1)
function visit(k){
 if(level()<gates[k])return notice('Cần đạt cấp '+gates[k]+' để mở '+names[k]+'.','error')
 clearTimeout(timer);$('#toast').textContent='';document.querySelectorAll('.fx').forEach(el=>el.remove())
 s.k=k;draw()
}
const plots=()=>s.farms[s.k], remaining=p=>Math.max(0,Math.ceil((p.end-(Date.now()+delta))/1000))
function notice(msg,kind){
 clearTimeout(timer);const t=$('#toast');t.textContent=msg;t.dataset.kind=kind||''
 t.setAttribute('role',kind==='error'?'alert':'status')
 timer=setTimeout(()=>{t.textContent='';t.dataset.kind=''},2300)
}
function draw(){

 document.body.style.setProperty('--bg','none')
 $('#money').textContent=fmt(s.gold)
 const l=level()
 $('#level').textContent='Cấp '+l
 $('#xp').textContent=(s.xp-threshold(l))+' / '+80*l+' XP'
 $('.user').style.setProperty('--progress',100*(s.xp-threshold(l))/(80*l)+'%')
 $('nav').innerHTML=names.map((n,i)=>btn(n+(l<gates[i]?' <span class="gate">cần cấp '+gates[i]+'</span>':''),'visit('+i+')',(s.k===i?'active ':'')+(l<gates[i]?'locked':''))).join('')
 $('#field').className='k'+s.k+' '+(s.soil||'')
 cancelAnimationFrame(pastureFrame)

 if(s.k===2)$('#field').classList.add('k0')
 $('#field').innerHTML=s.k===1?pastureScene():farmScene()
 if(s.k!==1)paintPond(s.bg)
 if(s.k===1)mountHerd()
 $('footer').innerHTML=[['shop','Cửa hàng',"panel('shop')"],['hoe',s.k===1?'Thả đàn':s.k?'Thả giống':'Gieo hết','fill()'],['water',s.k?'Cho ăn':'Tưới nước','care()'],['hand','Thu hết','harvest()'],['pack','Cá nhân',"panel('me')"],['log','Nhật ký',"panel('log')"]].map(([ic,n,a],i)=>btn('<img class="ticon" src="assets/qf-'+ic+'.png" alt="">'+n,a,i===3?'green':'')).join('')
 tick()
}
function farmScene(){
 const field=s.farms[0].map((p,i)=>{
  const x=i%6,y=Math.floor(i/6),locked=plotLevelFor(0,i)>level()
  return `<button class="plot ${locked?'locked':''} ${p?.cared?'wet':''}" style="left:${100*(352+76.5*(x-y))/1036}%;top:${100*(320+38.25*(x+y))/803}%;z-index:${x+y+1}" onclick="enterSlot(0,${i})" title="${locked?'Mở cấp '+plotLevelFor(0,i):p?items[p.id][1]:'Ô trống'}"><span class="soil"></span>${p?picture(p.id):''}</button>`
 }).join('')
 const fish=s.farms[2].map((p,i)=>{
  const n=i*7%18,u=41+74*(n%6),v=53+94*Math.floor(n/6)
  const x=514+u+v,y=662+(u-v)/2,locked=level()<plotLevelFor(2,i)
  return `<button class="swimmer ${locked?'unavailable':''}" style="left:${x/10.36}%;top:${y/8.03}%;--delay:-${i*.61}s" onclick="enterSlot(2,${i})" title="${p?items[p.id][1]:locked?'Cấp '+plotLevelFor(2,i):'Thả cá'}">${p?picture(p.id):''}</button>`
 }).join('')
 return '<img class="terrain" alt="" src="assets/terrain.webp">'+field+'<div class="wide-pond"><button class="pond" aria-label="Ao cá • chọn giống" onclick="openShop(2)">' + pondWater() + '</button><canvas width="778" height="412"></canvas></div>'+fish
}
function enterSlot(k,i){
 if(k!==s.k)visit(k)
 slot(i)
}
function openShop(k){
 if(k!==s.k)visit(k)
 if(level()<gates[k])return
 const i=order.find(i=>i<plots().length&&!plots()[i]&&plotLevel(i)<=level())
 if(i===undefined)return notice('Không còn ô trống nào để gieo ở cấp hiện tại.','error')
 panel('shop',i)
}
function pastureScene(){
 const lv=level()>=10?8:1
 return `<button class="building feeder" onclick="care()" title="Cho ăn"><img src="assets/feed${plots().some(p=>p?.cared)?4:1}.png"></button><button class="building shed" onclick="openShop(1)" title="Chuồng"><img src="assets/shed${lv}.png"></button><button class="building nest" onclick="openShop(1)" title="Ổ"><img src="assets/nest${lv}.png"></button>`+
 plots().map((p,i)=>{
  return `<button class="roamer" title="${p?items[p.id][1]:''}" ${p?'':'hidden'}>${p?picture(p.id):''}</button>`
 }).join('')
}
const targets=()=>document.querySelectorAll(['.plot','.roamer','.swimmer'][s.k]||'.none')
function tick(){

 for(const k of s.k===1?[1]:[0,2]){
 document.querySelectorAll(['.plot','.roamer','.swimmer'][k]).forEach((el,i)=>{
  const p=s.farms[k][i],t=p&&remaining(p)
  if(plotLevelFor(k,i)>level())return
  if(p){
   const title=items[p.id][1]+(t?' • Còn '+t+' giây':' • Có thể thu hoạch')
   if(el.title!==title)el.title=title
  }
  const vacant=!p
  if(el.classList.contains('vacant')!==vacant)el.classList.toggle('vacant',vacant)
  if(k!==1){
   const wet=!!p?.cared
   if(el.classList.contains('wet')!==wet)el.classList.toggle('wet',wet)
  }
  if(!p||k===1)return
  const img=el.querySelector('img')
  if(!img)return
  const stage=t?Math.min(2,Math.floor((1-t/p.duration)*3)):3
  if(el.dataset.stage==stage)return
  const id=Number(p.id.slice(1))
  if(!k&&t&&(id<=11||stage<2))img.src='assets/st'+(id<=11&&!(id===9&&!stage)?id:2)+'-'+stage+'.webp'
  else img.src='assets/'+p.id+art[p.id]
  img.style.scale=k?1:[.55,.72,.87,1][stage]
  img.animate([{transform:'scale(.4) translateY(12px)'},{transform:'scale(1.14)'},{transform:'scale(1)'}],{duration:520})
  if(k===s.k&&stage===3&&el.dataset.stage)effect(i,'ripe')
  el.dataset.stage=stage
 })
 }
}
// Một pushState sau một hành động chỉ khác vài ô. Sửa đúng những ô đó và các con số
// trên header; không dựng lại field/nav/footer, không reset animation hay herd.
function patchState(prev){
 const l=level(),money=fmt(s.gold),xp=(s.xp-threshold(l))+' / '+80*l+' XP'
 if($('#money').textContent!==money)$('#money').textContent=money
 if($('#xp').textContent!==xp)$('#xp').textContent=xp
 $('.user').style.setProperty('--progress',100*(s.xp-threshold(l))/(80*l)+'%')
 let herdChanged=false
 for(const k of s.k===1?[1]:[0,2]){
  document.querySelectorAll(['.plot','.roamer','.swimmer'][k]).forEach((el,i)=>{
   const p=s.farms[k][i],q=prev.farms[k]?.[i]
   if(k===1){
    if(p?.id===q?.id)return
    el.hidden=!p
    el.innerHTML=p?picture(p.id):''
    el.title=p?items[p.id][1]:''
    herdChanged=true
    return
   }
   if(p?.id===q?.id)return
   if(k===0)el.innerHTML='<span class="soil"></span>'+(p?picture(p.id):'')
   else el.innerHTML=p?picture(p.id):''
   delete el.dataset.stage
   if(p)el.title=items[p.id][1]
   else if(k===0)el.title=plotLevelFor(0,i)>l?'Mở cấp '+plotLevelFor(0,i):'Ô trống'
   else el.title=plotLevelFor(2,i)>l?'Cấp '+plotLevelFor(2,i):'Thả cá'
  })
 }
 if(herdChanged)mountHerd()
 tick()
}
function slot(i){
 if(plotLevel(i)>level())return notice('Cần đạt cấp '+plotLevel(i)+' để mở ô này.','error')
 let p=plots()[i]
 if(!p)return panel('shop',i)
 if(!remaining(p))return harvest(i)
 panel('detail',i)
}
function effect(i,type,id){
 const target=targets()[i];if(!target||target.hidden)return
 const rect=target.getBoundingClientRect()
 const x=rect.left+rect.width/2,y=rect.top+rect.height*.48
 function launch(html,frames,duration,delay=0){
  const el=document.createElement('div')
  el.className='fx '+type;el.innerHTML=html
  Object.assign(el.style,{left:x+'px',top:y+'px'})
  document.body.append(el)
  el.animate(frames,{duration,delay,fill:'both',easing:'ease-out'}).onfinish=()=>el.remove()
 }
 if(type==='harvest'){
  const dest=$('footer button:nth-child(5)').getBoundingClientRect()
  launch(picture(id).replace('loading="lazy"',''),[{transform:'scale(.8)'},{transform:'translateY(-90px) scale(1.3)',offset:.32},{transform:'translate('+(dest.left+dest.width/2-x)+'px,'+(dest.top-y)+'px) scale(.25)'}],1050,i*25)
 }
 for(let n=0;n<12;n++){
  const dx=(Math.random()-.5)*rect.width*.77,h=25+Math.random()*65
  if(type==='water'){
   launch('💧',[{transform:'translate('+(dx+25)+'px,-110px) scale(.8)',opacity:0},{opacity:1,offset:.15},{transform:'translate('+dx+'px,0) scale(.65)',opacity:1,offset:.82},{transform:'translate('+dx+'px,-12px) scale(1.4,.2)',opacity:0}],650,n*58)
  }else{
   launch(type==='seed'?'●':'✦',[{transform:'scale(.3)'},{transform:'translate('+dx+'px,-'+h+'px) rotate(90deg)',offset:.55},{transform:'translate('+dx*1.2+'px,0) rotate(200deg) scale(.1)',opacity:0}],650+Math.random()*500,n*24)
  }
 }
}
