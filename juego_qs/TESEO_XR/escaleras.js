const links=[]
function stair(id,x,z,title,to,spots){
 const canvas=document.createElement('canvas')
 canvas.width=512;canvas.height=128
 const ctx=canvas.getContext('2d')
 ctx.fillStyle='#10212b';ctx.fillRect(0,0,512,128)
 ctx.strokeStyle='#ffbe68';ctx.lineWidth=10;ctx.strokeRect(0,0,512,128)
 ctx.fillStyle='#ffe2ad';ctx.font='bold 49px sans-serif';ctx.textAlign='center'
 ctx.fillText(title,256,82)
 const sign=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(canvas)}))
 sign.scale.set(.86,.215,1)
 sign.position.set(x,FL[rooms.find(a=>a[0]===id)[3]]+1.08,z)
 scene.add(sign)
 links.push({id,to,spots,sign})
}
const ladder=[[2.8,6],[2.6,5.6],[3,5.4],[2.2,6.2],[2.4,5]]
stair('mando',3.48,6.55,'↓ COMEDOR','com',ladder)
stair('com',3.55,6.65,'↑ MANDO','mando',ladder)
stair('pasU',19.95,.74,'↓ HANGAR','han',[[26.55,.7],[26.8,1],[26.4,1.7],[26.2,2]])
stair('han',26.05,.74,'↑ PASARELA','pasU',[[19.45,.75],[19.4,1.35],[19.4,2.4]])
function showLinks(){
 const p=head()
 for(const {id,sign} of links){
 const near=id==='pasU'?p.x>17.85&&p.x<20.25:id==='han'?p.x>25.4&&p.x<30:p.x<4.2
 sign.visible=near&&rooms[index][0]!=='cab'&&FL[rooms.find(a=>a[0]===id)[3]]===deck&&p.distanceTo(sign.position)<4.4
 }
}
function climb(link){
 const dest=rooms.findIndex(a=>a[0]===link.to),level=rooms[dest][3]
 const spot=link.spots.find(([x,z])=>free(x,z,level)&&!inStair(x,z))
 if(!spot)return visit(dest)
 index=menu.selectedIndex=dest
 rig.position.y+=FL[level]-deck
 deck=FL[level]
 move(...spot)
 rig.updateMatrixWorld(true)
 showLinks()
}
const previousHit=hit
hit=function(){
 ray.camera=cam
 for(const link of links){
 if(link.sign.visible&&ray.intersectObject(link.sign).length)return link
 }
 return previousHit()
}

