function changeDeck(){
 if(ruta.boarding.perfil!=='exploracion')return
 showLinks()
 const nearby=links.find(link=>link.sign.visible)
 if(nearby)return climb(nearby)
 visit(rooms.findIndex(a=>a[0]===(rooms[index][3]?'pasL':'pasU')))
}
document.querySelector('#deck').onclick=changeDeck
r.domElement.onpointercancel=()=>{start=null}
window.addEventListener('keydown',e=>{
 if(session||e.repeat||e.target.matches('select,input'))return
 if(e.code==='KeyC')changeDeck()
 if(e.code==='KeyM')toggleStats()
})
const out=document.querySelector('#report'),button=document.querySelector('#stats')
const chart=document.createElement('canvas')
chart.width=768;chart.height=112
const pen=chart.getContext('2d'),texture=new T.CanvasTexture(chart)
const hud=new T.Mesh(new T.PlaneGeometry(.76,.111),new T.MeshBasicMaterial({map:texture,depthTest:false,depthWrite:false}))
hud.renderOrder=9999
hud.position.set(0,-.29,-1.15)
cam.add(hud)
hud.visible=false
let enabled=false,prev=0,frames=[]
function toggleStats(){
 enabled=!enabled
 button.textContent=enabled?'Ocultar métricas':'Métricas'
 prev=0;frames=[];out.textContent=''
 hud.visible=false
}
button.onclick=toggleStats
for(const event of ['sessionstart','sessionend'])r.xr.addEventListener(event,()=>{prev=0;frames=[];hud.visible=false})
function sample(time){
 if(!enabled)return
 if(prev&&time>prev)frames.push(time-prev)
 prev=time
 if(frames.length<2||frames.reduce((a,b)=>a+b,0)<1000)return
 const ms=frames.reduce((a,b)=>a+b,0)/frames.length
 const p95=frames.sort((a,b)=>a-b)[Math.ceil(.95*frames.length)-1]
 frames=[]
 const {render,memory}=r.info
 const lines=[(1000/ms).toFixed(1)+' FPS   '+ms.toFixed(1)+' ms   p95 '+p95.toFixed(1)+' ms',
 render.calls+' llamadas · '+render.triangles+' tris · '+memory.textures+' tex · '+memory.geometries+' geo']
 out.textContent=lines.join(' · ')
 pen.fillStyle='#061521';pen.fillRect(0,0,768,112)
 pen.fillStyle='#9af5de';pen.font='25px monospace'
 lines.forEach((s,i)=>pen.fillText(s,15,40+i*46,738))
 texture.needsUpdate=true
 hud.visible=r.xr.isPresenting
}
if(location.search==='?prueba'){
 toggleStats()
 window.addEventListener('load',()=>{
 const results=[]
 for(const link of links){
 visit(rooms.findIndex(a=>a[0]===link.id))
 const v=link.sign.position
 move(v.x+(link.id==='han'?1:-1),v.z)
 rig.updateMatrixWorld(true)
 showLinks()
 link.sign.updateMatrixWorld()
 ray.set(head(),v.clone().sub(head()).normalize())
 const target=hit()
 const before=head().y
 select(target)
 results.push([link.to,target===link,rooms[index][0]===link.to,free(head().x,head().z,rooms[index][3]),Math.abs(Math.abs(head().y-before)-2.9)<.001])
 }
 console.log('ESCALERAS '+JSON.stringify(results))
 reset()
 })
}
