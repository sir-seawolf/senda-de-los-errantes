function visit(i){
 const chosen=(i+rooms.length)%rooms.length
 const [, ,name,l,a,b,c,d]=rooms[chosen]
 let best=Infinity,dest
 for(let x=a+.35;x<c-.3;x+=.22)for(let z=b+.35;z<d-.3;z+=.22){
 const cost=Math.hypot(x-(a+c)/2,z-(b+d)/2)
 if(cost<best&&!inStair(x,z)&&free(x,z,l)){best=cost;dest=[x,z]}
 }
 if(!dest){console.warn('Sin destino',name);return}
 index=menu.selectedIndex=chosen
 rig.position.y+=FL[l]-deck
 deck=FL[l]
 move(...dest)
 rig.updateMatrixWorld(true)
}
menu.onchange=()=>visit(menu.selectedIndex)
function hit(){
 const dir=ray.ray.direction
 if(dir.y>-.06)return
 const distance=(deck-ray.ray.origin.y)/dir.y
 if(distance<0||distance>6)return
 ray.ray.at(distance,point)
 const start=head()
 for(let n=1;n<=40;n++){
 const x=start.x+(point.x-start.x)*n/40,z=start.z+(point.z-start.z)*n/40
 if(inStair(x,z)||!free(x,z,rooms[index][3]))return
 }
 return 'floor'
}
let last=new T.Vector3(100,100,100)
function navigate(){
 let step=0
 if(session)for(const src of session.inputSources){
 const b=src.gamepad?.buttons
 if(src.handedness==='right'&&b?.[5]?.pressed)step=1
 if(src.handedness==='left'&&b?.[4]?.pressed)step=-1
 }
 if(step&&!held)visit(index+step)
 held=!!step
 const p=head()
 if(last.distanceToSquared(p)<.04)return
 last.copy(p)
 doorObjs.forEach(d=>{
 const open=d.lvl===rooms[index][3]&&Math.hypot(p.x-d.x,p.z-d.z)<1.9
 d.open=Number(open)
 d.leaf.visible=!open
 })
 lights.sort((a,b)=>a.position.distanceToSquared(p)-b.position.distanceToSquared(p))
 lights.forEach((v,i)=>v.visible=i<4)
}
reset()

