const $=s=>document.querySelector(s), box=$('dialog'), content=$('article')
const fmt=n=>Number(n||0).toLocaleString('vi-VN')
const names=['Nông trại','Trang trại','Ao cá']
const navThumb=['c2','a1001','f2']
const THEMES=[
 ['1','Đồng quê','qfarm-scene.webp'],
 ['85','Quảng trường ngọt ngào','qfarm-theme-85.webp'],
 ['309','Đồi cỏ mây','qfarm-theme-309.webp'],
 ['321','Xứ sở kẹo ngọt','qfarm-theme-321.webp'],
 ['809','Mỏ pha lê biển sâu','qfarm-theme-809.webp'],
 ['900','Bánh răng thời gian','qfarm-theme-900.webp']
]
const ATLASES=[{file:'crops-atlas.webp',cols:32,rows:24},{file:'animals-atlas.webp',cols:32,rows:10},{file:'fish-atlas.webp',cols:32,rows:1}]
// Four catalog rows do not have a source image in the web asset set. They stay
// in the shop with a clear fallback instead of turning into broken images.
const NO_ART=new Set(['c120','a1025','a1141','a1532'])
const spriteIndex=new Map()
catalog.forEach((group,k)=>group.forEach((row,i)=>spriteIndex.set(row[0],[k,i])))
const esc=t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
let s,me,timer,delta=0
let shopQuery='',shopSlot
const level=()=>levelOf(s.xp)
const threshold=l=>40*l*(l-1)
const plots=()=>s.farms[s.k]
const remaining=p=>Math.max(0,Math.ceil((p.end-(Date.now()+delta))/1000))
const cost=id=>items[id][2]
const plotLevel=i=>plotLevelFor(s.k,i)
const btn=(label,action,cls='')=>`<button type="button" class="btn ${cls}" onclick="${action.replaceAll('"','&quot;')}">${label}</button>`

function picture(id,size=64){
 const at=spriteIndex.get(id)
 if(!at||NO_ART.has(id))return `<span class="missing-art" style="width:${size}px;height:${size}px" aria-label="Chưa có hình">${id.startsWith('a')?'🐾':'🌱'}</span>`
 const [k,i]=at,a=ATLASES[k],col=i%a.cols,row=Math.floor(i/a.cols)
 // Percentage positioning is relative to (container - image) distance,
 // so a positive percentage moves the oversized sheet up/left by one cell.
 const x=a.cols>1?col/(a.cols-1)*100:0
 const y=a.rows>1?row/(a.rows-1)*100:0
 return `<span class="sprite" aria-hidden="true" style="width:${size}px;height:${size}px;background-image:url(assets/${a.file});background-size:${a.cols*100}% ${a.rows*100}%;background-position:${x}% ${y}%"></span>`
}
function notice(msg,kind){
 clearTimeout(timer)
 const t=$('#toast');t.textContent=msg;t.dataset.kind=kind||''
 t.setAttribute('role',kind==='error'?'alert':'status')
 timer=setTimeout(()=>{t.textContent='';t.dataset.kind=''},2600)
}
function updateHud(){
 const l=level(),lo=threshold(l),span=80*l
 $('#who').textContent=people?.find(p=>p.id===me?.id)?.name||me?.id||'Nông dân'
 $('#level').textContent='Cấp '+l
 $('#money').textContent=fmt(s.gold)
 $('#gems').textContent=fmt(me?.gems||0)
 $('#xp').textContent=(s.xp-lo)+' / '+span+' XP'
 $('#xpfill').style.width=Math.max(0,Math.min(100,100*(s.xp-lo)/span))+'%'
}
function visit(k){
 if(k!==s.k&&level()<gates[k])return notice('Cần đạt cấp '+gates[k]+' để mở '+names[k]+'.','error')
 s.k=k;shopQuery=''
 if(box.open)box.close()
 draw()
}
function shopTab(k){
 if(level()<gates[k])return notice('Cần đạt cấp '+gates[k]+' để mở '+names[k]+'.','error')
 s.k=k;shopQuery=''
 draw();panel('shop')
}
function cropStage(id,stage){
 if(stage>=3)return picture(id,64)
 const n=Number(id.slice(1))
 const src=n<=11&&!(n===9&&stage===0)?'assets/st'+n+'-'+stage+'.webp':'assets/st2-'+stage+'.webp'
 return `<img class="growth" src="${src}" alt="" draggable="false">`
}
function stageOf(p){
 const left=remaining(p)
 return left?Math.max(0,Math.min(2,Math.floor((1-left/p.duration)*3))):3
}
function farmScene(){
 const field=s.farms[0].map((p,i)=>{
  const x=i%6,y=Math.floor(i/6),locked=plotLevelFor(0,i)>level(),stage=p?stageOf(p):0
  return `<button type="button" class="plot ${locked?'locked':''} ${p?.cared?'wet':''}" style="left:${100*(352+76.5*(x-y))/1024}%;top:${100*(320+38.25*(x+y))/800}%" onclick="enterSlot(0,${i})" title="${locked?'Mở cấp '+plotLevelFor(0,i):p?items[p.id][1]:'Ô trống'}"><span class="soil"></span>${p?cropStage(p.id,stage):''}</button>`
 }).join('')
 const theme=THEMES.find(t=>t[0]===(s.theme||'1'))||THEMES[0]
 return '<img class="qfarm-scene" alt="" src="assets/'+theme[2]+'">'+field
}
function navIcon(i){
 if(i===0)return '<img src="assets/qf-farm.png" alt="">'
 if(i===1)return '<img src="assets/qf-pasture.png" alt="">'
 return picture('f2',36)
}
function fishScene(){
 const fish=s.farms[2].map((p,i)=>{
  const n=i*7%18,u=41+74*(n%6),v=53+94*Math.floor(n/6)
  const x=514+u+v,y=662+(u-v)/2,locked=level()<plotLevelFor(2,i)
  return `<button type="button" class="swimmer ${locked?'unavailable':''}" style="left:${x/10.36}%;top:${y/8.03}%;--delay:-${i*.61}s" onclick="enterSlot(2,${i})" title="${p?items[p.id][1]:locked?'Cấp '+plotLevelFor(2,i):'Thả cá'}">${p?picture(p.id,64):''}</button>`
 }).join('')
 return '<img class="terrain" alt="" src="assets/terrain.webp"><div class="wide-pond"><button type="button" class="pond" aria-label="Ao cá • chọn giống" onclick="openShop(2)">'+pondWater()+'</button><canvas width="778" height="412"></canvas></div>'+fish
}
function pastureScene(){
 const lv=level()>=10?8:1
 return `<button type="button" class="building feeder" onclick="care()" title="Cho ăn"><img src="assets/feed${plots().some(p=>p?.cared)?4:1}.png" alt="Máng ăn"></button><button type="button" class="building shed" onclick="openShop(1)" title="Chuồng"><img src="assets/shed${lv}.png" alt="Chuồng"></button><button type="button" class="building nest" onclick="openShop(1)" title="Ổ"><img src="assets/nest${lv}.png" alt="Ổ"></button>`+
 plots().map((p,i)=>`<button type="button" class="roamer" title="${p?items[p.id][1]:''}" ${p?'':'hidden'}>${p?picture(p.id,80):''}</button>`).join('')
}
function draw(){
 if(!s)return
 updateHud()
 const l=level()
 $('nav').innerHTML=names.map((n,i)=>{
  const locked=l<gates[i],tip=locked?'Cần đạt cấp '+gates[i]+' để mở '+n:n
  return `<button type="button" class="btn nav-btn ${s.k===i?'active ':''}${locked?'locked':''}" title="${tip}" aria-label="${tip}" onclick="visit(${i})"><span class="nav-ico">${navIcon(i)}</span><span class="nav-label">${n}</span></button>`
 }).join('')+'<button type="button" class="btn nav-btn" title="Đổi cảnh vườn" aria-label="Đổi cảnh vườn" onclick="panel(\'theme\')"><span class="nav-ico"><img src="assets/qf-decorate.png" alt=""></span><span class="nav-label">Đổi cảnh</span></button>'
 cancelAnimationFrame(pastureFrame)
 $('#field').className='k'+s.k+(s.k===0?' '+(s.soil||''):'')
 if(s.k===1){
  $('#field').innerHTML=pastureScene();mountHerd()
 }else if(s.k===2){
  $('#field').innerHTML=fishScene();paintPond(s.bg)
 }else{
  $('#field').innerHTML=farmScene()
 }
 $('aside').innerHTML=''
 const bag=Object.values(me?.bag||{}).reduce((n,v)=>n+(Number(v)||0),0)
 const tools=s.k===1?[
  ['shop','Cửa hàng',"panel('shop')",'qf-shop.png'],
  ['fill','Thả đàn','fill()','qf-hoe.png'],
  ['water','Cho ăn','care()','qf-water.png'],
  ['harvest','Thu sản phẩm','harvest()','qf-hand.png'],
  ['bag','Nhà kho',"panel('bag')",'qf-pack.png'],
  ['log','Nhật ký',"panel('log')",'qf-log.png']
 ]:s.k===2?[
  ['shop','Cửa hàng',"panel('shop')",'qf-shop.png'],
  ['fill','Thả giống','fill()','qf-hoe.png'],
  ['water','Cho ăn','care()','qf-water.png'],
  ['harvest','Thu hoạch','harvest()','qf-hand.png'],
  ['bag','Nhà kho',"panel('bag')",'qf-pack.png'],
  ['log','Nhật ký',"panel('log')",'qf-log.png']
 ]:[
  ['shop','Cửa hàng',"panel('shop')",'qf-shop.png'],
  ['fill','Gieo hết','fill()','qf-hoe.png'],
  ['water','Tưới nước','care()','qf-water.png'],
  ['harvest','Thu hết','harvest()','qf-hand.png'],
  ['bag','Nhà kho',"panel('bag')",'qf-pack.png'],
  ['log','Nhật ký',"panel('log')",'qf-log.png']
 ]
 $('footer').innerHTML=tools.map(([tool,label,action,icon])=>`<button type="button" class="btn" data-tool="${tool}" title="${label}" aria-label="${label}" onclick="${action}"><img class="ticon" src="assets/${icon}" alt=""><span class="tool-label">${label}</span>${tool==='bag'&&bag?`<b class="bag-badge">${bag>999?'999+':bag}</b>`:''}</button>`).join('')
 tick()
}
function enterSlot(k,i){
 if(k!==s.k&&level()<gates[k])return notice('Cần đạt cấp '+gates[k]+' để mở '+names[k]+'.','error')
 if(k!==s.k)visit(k)
 slot(i)
}
function openShop(k){
 if(k!==s.k){
  if(level()<gates[k])return notice('Cần đạt cấp '+gates[k]+' để mở '+names[k]+'.','error')
  s.k=k;shopQuery='';draw()
 }
 const i=order.find(i=>i<plots().length&&!plots()[i]&&plotLevel(i)<=level())
 if(i===undefined)return notice('Không còn ô trống nào để gieo ở cấp hiện tại.','error')
 panel('shop',i)
}
function setTheme(id){send('theme',{id},{close:false})}
function slot(i){
 if(plotLevel(i)>level())return notice('Cần đạt cấp '+plotLevel(i)+' để mở ô này.','error')
 const p=plots()[i]
 if(!p)return panel('shop',i)
 if(!remaining(p))return harvest(i)
 panel('detail',i)
}
function fill(id=s.chosen[s.k],index){
 if(!id)return
 if(unlock[id]===undefined)return notice('Giống này không có trong cửa hàng.','error')
 if(unlock[id]>level())return notice('Cần đạt cấp '+unlock[id]+' để dùng '+(items[id]?.[1]||id)+'.','error')
 s.chosen[s.k]=id
 send('fill',{id,index})
}
function care(index){send('care',{index})}
function harvest(index){send('harvest',{index,store:true})}
function clearPlot(index){send('clear',{index})}
function sell(id){send('sell',id===undefined?{}:{id},{close:false})}
function buy(id){send('buy',{id},{close:false})}
function shopPick(id){
 if(unlock[id]>level())return notice('Cần đạt cấp '+unlock[id]+' để dùng '+items[id][1]+'.','error')
 s.chosen[s.k]=id
 fill(id,shopSlot)
}
const norm=t=>String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d')
function shopRows(){
 let arr=catalog[s.k].map((row,i)=>({row,i,lock:unlock[row[0]]}))
 arr.sort((a,b)=>a.lock-b.lock||a.i-b.i)
 if(shopQuery.trim())arr=arr.filter(({row})=>norm(row[1]+' '+row[0]).includes(norm(shopQuery.trim())))
 const total=arr.length
 return {rows:arr.slice(0,shopQuery.trim()?total:120),total,shown:Math.min(total,120)}
}
function shopGrid(rows){
 return rows.length?rows.map(({row,lock})=>{
  const [id,name,price]=row,locked=level()<lock,selected=s.chosen[s.k]===id
  return `<button type="button" class="shop-item ${locked?'locked':''} ${selected?'selected':''}" ${locked?'disabled':''} onclick="shopPick('${id}')" title="${esc(name)}"><span class="thumb">${picture(id,60)}</span><span class="nm">${esc(name)}</span><span class="meta">${locked?'Cấp '+lock:(price?fmt(price)+' xu':'Miễn phí')}</span></button>`
 }).join(''):'<p class="empty">Không tìm thấy loại này. Thử tên khác hoặc mã số.</p>'
}
function reshop(){
 const g=$('#shop-grid');if(!g)return
 const {rows,total,shown}=shopRows()
 g.innerHTML=shopGrid(rows)
 $('#shop-shown').textContent='Hiện '+shown+' / '+total+' loại'
}
function listShop(){
 const {rows,total,shown}=shopRows()
 const tabs=names.map((n,i)=>`<button type="button" class="tab ${i===s.k?'active':''} ${level()<gates[i]?'disabled':''}" onclick="shopTab(${i})">${picture(navThumb[i],22)} ${n}</button>`).join('')
 const hint=total>shown?'<p class="hint">Nhập tên hoặc mã để tìm trong toàn bộ '+catalog[s.k].length+' loại.</p>':''
 return `<div class="shop-tabs">${tabs}</div><label class="searchbox"><span>⌕</span><input id="shop-search" type="search" autocomplete="off" placeholder="Tìm trong ${catalog[s.k].length} giống…" value="${esc(shopQuery)}" aria-label="Tìm giống"></label><div class="shop-meta"><span id="shop-shown">Hiện ${shown} / ${total} loại</span><span>Cấp ${level()} • ${fmt(s.gold)} xu</span></div><div class="grid shop" id="shop-grid">${shopGrid(rows)}</div>${hint}`
}
function panel(kind,index){
 if(!s)return
 const k=s.k
 let title='',html=''
 if(kind==='shop'){
  title=['Hạt giống','Vật nuôi','Thủy sản'][k]+' • '+catalog[k].length+' loại'
  shopSlot=index
  if(!box.open)shopQuery=''
  html=listShop()
 }else if(kind==='detail'){
  const p=plots()[index]
  if(!p){box.close();return}
  const info=items[p.id],left=remaining(p),isCrop=k===0
  title=info[1]
  html=`<div class="detail-card">${picture(p.id,146)}<div class="detail-copy"><p class="eyebrow">${names[k]}</p><p class="detail-name">${esc(info[1])}</p><p>Sản phẩm: <b>${esc(info[5]||info[1])}</b></p><p>Sản lượng: <b>${info[3]}</b> • giá bán <b>${fmt(info[4])}</b> xu</p></div></div><div class="progress"><i data-progress></i></div><p class="countdown"><span data-left></span></p><div class="actions">${left?(!p.cared?btn(isCrop?'Tưới nước':'Cho ăn',`care(${index})`,'green'):'<span class="note">Đã chăm sóc xong cho vụ này.</span>'):btn(isCrop?'Thu hoạch':'Thu sản phẩm',`harvest(${index})`,'green')}${btn('Dọn ô',`clearPlot(${index})`,'ghost')}</div>`
 }else if(kind==='bag'){
  const bag=me?.bag||{},rows=Object.entries(bag).filter(([,qty])=>qty>0)
  const total=rows.reduce((n,[id,qty])=>n+qty*(items[id]?.[4]||0),0)
  const count=rows.reduce((n,[,qty])=>n+qty,0)
  title='Nhà kho • '+fmt(count)+' nông sản'
  if(!rows.length)html='<p class="empty">Kho đang trống.</p><p>Khi thu hoạch, sản phẩm được đưa về kho. Bán ở đây để cộng xu vào quỹ chung của cả vườn.</p>'
  else html=`<div class="bag-top"><p>Bán nông sản để cộng tiền vào quỹ chung. Tiền không bị chia nhỏ khi bán lẻ.</p><button type="button" class="btn green" onclick="sell()">Bán tất cả • +${fmt(total)} xu</button></div><div class="grid bag">${rows.map(([id,qty])=>`<button type="button" class="bag-item" onclick="sell('${id}')" title="Bán toàn bộ ${esc(items[id]?.[5]||id)}"><span class="thumb">${picture(id,52)}</span><span class="nm">${esc(items[id]?.[5]||id)} × ${fmt(qty)}</span><small>${fmt(qty*(items[id]?.[4]||0))} xu</small></button>`).join('')}</div>`
 }else if(kind==='me'){
  title='Trang bị • '+fmt(me.gems||0)+' 💎'
  html='<p>Thu hoạch mỗi ô nhận 1 💎. Đồ đã mua dùng được ở mọi nhóm.</p><div class="grid goods">'+Object.entries(goods).map(([id,[name,emoji,price]])=>{
   const active=me.wear.includes(id),owned=me.owned.includes(id),disabled=active||(!owned&&me.gems<price)
   return `<button type="button" class="good ${active?'active':''}" ${disabled?'disabled':''} onclick="buy('${id}')"><b>${emoji}</b><span>${name}</span><small>${active?'Đang dùng':owned?'Trang bị':fmt(price)+' 💎'}</small></button>`
  }).join('')+'</div>'
 }else if(kind==='theme'){
  title='Đổi cảnh vườn'
  const current=s.theme||'1'
  html='<p>Chọn cảnh nền cho vườn chung. Cảnh đổi ngay cho mọi người trong nhóm, vườn và cây trồng giữ nguyên.</p><div class="theme-grid">'+THEMES.map(([id,name,file])=>`<button type="button" class="theme-card ${current===id?'active':''}" onclick="setTheme('${id}')"><img src="assets/${file}" alt=""><span>${name}</span>${current===id?'<b>Đang dùng</b>':''}</button>`).join('')+'</div>'
 }else if(kind==='log'){
  title='Sổ nhật ký'
  const online=(people||[]).map(p=>esc(p.name)).join(', ')||'Chỉ có bạn'
  html='<div class="rule"><b>Nông trại</b> Cùng gieo, tưới và thu hoạch. Vàng và XP thuộc về cả vườn.</div><div class="rule"><b>Nhà kho</b> Thu hoạch đưa nông sản vào kho. Bán ở Nhà kho để lấy xu chung.</div><div class="rule"><b>Kim cương</b> Người thu hoạch nhận một 💎 mỗi ô để mua trang bị riêng.</div><hr><p><b>Đang chơi:</b> '+online+'</p>'+btn('Đổi cảnh vườn',"panel('theme')")+(s.logs||[]).map(l=>'<p class="logline">'+esc(l)+'</p>').join('')
 }else{
  kind='log';panel(kind,index)
  return
 }
 const sig=kind+'\0'+(index??'')+'\0'+title+'\0'+html
 if(sig!==panelSig){
  content.innerHTML='<h2>'+esc(title)+'</h2>'+html
  panelSig=sig
 }
 box.dataset.kind=kind;box.dataset.index=index??''
 if(kind==='detail')refreshDetail(index)
 if(!box.open)box.showModal()
}
function tick(){
 if(!s||s.k===1)return
 const targetsList=s.k===1?[]:document.querySelectorAll(s.k===0?'.plot':'.swimmer')
 targetsList.forEach((el,i)=>{
  const p=(s.k===0?s.farms[0]:s.farms[2])[i],l=level()
  if(plotLevelFor(s.k,i)>l)return
  const t=p&&remaining(p)
  el.title=p?items[p.id][1]+(t?' • còn '+t+' giây':' • sẵn sàng thu hoạch'):(s.k===0?'Ô trống':'Thả cá')
  el.classList.toggle('vacant',!p)
  if(s.k===0){
   el.classList.toggle('wet',!!p?.cared)
   if(!p){el.innerHTML='<span class="soil"></span>';el.dataset.stage='';return}
   const stage=stageOf(p)
   if(String(stage)!==el.dataset.stage){el.dataset.stage=String(stage);el.innerHTML='<span class="soil"></span>'+cropStage(p.id,stage);const img=el.querySelector('.growth,.sprite');if(img)img.animate?.([{transform:'scale(.55) translateY(8px)'},{transform:'scale(1.12)'},{transform:'scale(1)'}],{duration:420})}
   return
  }
  if(!p){el.innerHTML='';return}
  if(el.dataset.stage!==p.id){el.dataset.stage=p.id;el.innerHTML=picture(p.id,64)}
 })
}
function refreshDetail(index){
 const p=plots()[index]
 if(!p){box.close();return}
 const left=content.querySelector('[data-left]')
 if(left)left.textContent=remaining(p)?'Còn '+remaining(p)+' giây':'Sẵn sàng thu hoạch'
 const bar=content.querySelector('[data-progress]')
 if(bar)bar.style.width=(p.duration?Math.min(100,100*(1-remaining(p)/p.duration)):100)+'%'
}
function targets(){
 const sel=['.plot','.roamer','.swimmer'][s.k]
 return [...document.querySelectorAll(sel||'.none')]
}
function effect(i,type,id){
 const target=targets()[i]
 if(!target||target.hidden)return
 const rect=target.getBoundingClientRect(),x=rect.left+rect.width/2,y=rect.top+rect.height*.48
 function launch(html,frames,duration,delay=0,cls=''){
  const el=document.createElement('div');el.className='fx '+cls;el.innerHTML=html
  Object.assign(el.style,{left:x+'px',top:y+'px'})
  document.body.append(el)
  el.animate(frames,{duration,delay,fill:'both',easing:'ease-out'}).onfinish=()=>el.remove()
 }
 if(type==='harvest'){
  const dest=document.querySelector('[data-tool="bag"]')?.getBoundingClientRect()||{left:x,top:y,width:0,height:0}
  if(id)launch(picture(id,48),[{transform:'scale(.8)'},{transform:'translateY(-90px) scale(1.3)',offset:.32},{transform:'translate('+(dest.left+dest.width/2-x)+'px,'+(dest.top-y)+'px) scale(.25)'}],1050,i*25,'harvest')
  launch('+1 💎',[{opacity:0,transform:'translateY(8px) scale(.7)'},{opacity:1,transform:'translateY(-14px) scale(1.05)',offset:.3},{opacity:0,transform:'translateY(-50px) scale(.9)'}],950,80,'gain')
 }
 for(let n=0;n<12;n++){
  const dx=(Math.random()-.5)*rect.width*.77,h=25+Math.random()*65
  if(type==='water'||type==='feed')launch(type==='water'?'💧':'💚',[{transform:'translate('+(dx+25)+'px,-110px) scale(.8)',opacity:0},{opacity:1,offset:.15},{transform:'translate('+dx+'px,0) scale(.65)',opacity:1,offset:.82},{transform:'translate('+dx+'px,-12px) scale(1.4,.2)',opacity:0}],650,n*58)
  else if(type==='clear')launch('💨',[{transform:'scale(.3)',opacity:0},{opacity:.85,offset:.2},{transform:'translate('+dx+'px,-'+h+'px) rotate(90deg) scale(.9)',opacity:0}],550,n*30)
  else launch(type==='seed'?'●':'✦',[{transform:'scale(.3)'},{transform:'translate('+dx+'px,-'+h+'px) rotate(90deg)',offset:.55},{transform:'translate('+dx*1.2+'px,0) rotate(200deg) scale(.1)',opacity:0}],650+Math.random()*500,n*24)
 }
}
function initGameUi(){
 content.addEventListener('input',e=>{if(e.target.id==='shop-search'){shopQuery=e.target.value;reshop()}})
}
initGameUi()
