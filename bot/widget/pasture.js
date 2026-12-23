// Position in the original 1036 x 803 scene, measured at the animal's feet.
const herd=new Map()
const hasAnimalArt=id=>art[id]==='.webp'
const animalSrc=(id,pose='idle')=>'assets/'+id+(pose==='idle'?'':'-'+pose)+'.webp?v=10'
let pastureFrame
function mountHerd(){
 cancelAnimationFrame(pastureFrame)
 if(s.k!==1)return
 const floor=$('.k1')
 const actors=[]
 floor.querySelectorAll('.roamer').forEach((el,i)=>{
  const pet=plots()[i]
  if(!pet){herd.delete(i);return}
  let a=herd.get(i)
  if(a?.id!==pet.id){
   a={id:pet.id,x:250+530*((i*7+1)%18)/18,y:370+280*((i*5+2)%18)/18,
      vx:i%2?1:-1,vy:i%3?1:-1,time:1+Math.random()*3,speed:31+Math.random()*16}
   herd.set(i,a)
  }
  const img=el.querySelector('img')
  if(img&&hasAnimalArt(a.id)){
   img.loading='eager'
   for(const direction of ['up','down'])new Image().src=animalSrc(a.id,direction)
  }
  let drag=null,pose='',suppressClick=false
  const paint=()=>{
   el.style.left=a.x/10.36+'%'
   el.style.top=a.y/8.03+'%'
   el.style.zIndex=drag?45:Math.floor(a.y/20)
   const next=drag||!a.vx?'idle':a.vy>0?'down':'up'
   if(img&&next!==pose){
    pose=next
    if(hasAnimalArt(a.id))img.src=animalSrc(a.id,pose)
   }
   if(img)img.style.transform=a.vx>0?'scaleX(-1)':'none'
  }
  // Dùng property handler để mountHerd() có thể chạy lại trên cùng nút sau một
  // pushState mà không chồng thêm listener cũ.
  el.onpointerdown=e=>{
   if(e.button!==0||drag)return
   suppressClick=false
   const r=floor.getBoundingClientRect()
   drag={pid:e.pointerId,x:e.clientX,y:e.clientY,ax:a.x,ay:a.y,w:r.width,h:r.height,moved:false}
   el.setPointerCapture(e.pointerId)
   paint()
  }
  el.onpointermove=e=>{
   if(drag?.pid!==e.pointerId)return
   const dx=e.clientX-drag.x,dy=e.clientY-drag.y
   if(!drag.moved&&Math.hypot(dx,dy)<5)return
   drag.moved=true
   a.x=Math.min(780,Math.max(250,drag.ax+dx*1036/drag.w))
   a.y=Math.min(650,Math.max(370,drag.ay+dy*803/drag.h))
   paint()
  }
  const release=e=>{
   if(drag?.pid!==e.pointerId)return
   if(drag.moved){suppressClick=true;a.vx=a.vy=0;a.time=1.4}
   drag=null;paint()
  }
  // Open details on the native click so a touch cannot also hit a dialog action.
  el.onpointerup=release
  el.onpointercancel=release
  el.onlostpointercapture=release
  el.onclick=e=>{if(!suppressClick||e.detail===0)slot(i)}
  paint()
  actors.push({a,step(dt){
   if(drag)return
   a.time-=dt
   if(a.time<=0){
    if(a.vx&&Math.random()<.32){a.vx=a.vy=0;a.time=.6+Math.random()*1.2}
    else{a.vx=Math.random()<.5?-1:1;a.vy=Math.random()<.5?-1:1;a.time=1.5+Math.random()*3}
   }
   let dx=a.vx*a.speed*dt,dy=a.vy*a.speed*dt
   for(const other of actors){
    const b=other.a
    if(b===a)continue
    const rx=a.x-b.x,ry=a.y-b.y
    if(rx*rx+ry*ry<65*65&&rx*dx+ry*dy<0){
     if(Math.abs(rx)>Math.abs(ry)){a.vx*=-1;dx*=-1}
     else{a.vy*=-1;dy*=-1}
    }
   }
   if(a.x+dx<250||a.x+dx>780){a.vx*=-1;dx*=-1}
   if(a.y+dy<370||a.y+dy>650){a.vy*=-1;dy*=-1}
   a.x+=dx;a.y+=dy;paint()
  }})
 })
 let last=performance.now()
 function loop(now){
  const dt=Math.max(0,Math.min(.08,(now-last)/1000))
  last=now
  if(!box.open)for(const actor of actors)actor.step(dt)
  pastureFrame=requestAnimationFrame(loop)
 }
 pastureFrame=requestAnimationFrame(loop)
}
