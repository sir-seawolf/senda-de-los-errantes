// Nivel 1. Adaptación local del interior habitable de EP-7.
function estacionEP(vehiculo,embarcar){
 const world=new T.Scene(),grp=new T.Group(),obst=[[]],TS=2,XL=56,HH=22,y0=0
 const {steel,black,gold,texPlate,steelfang}=vehiculo
 const materials=new Map()
 const cm=color=>{
  if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.72}))
  return materials.get(color)
 }
 const M={frame:cm(0x46535b),haz:gold,steel,glass:cm(0x174c58),dark:black}
 const light=new T.MeshBasicMaterial({color:0x9af8ef})
 const amber=new T.MeshBasicMaterial({color:0xffbc65})
 let cur=null
 // INTERIOR_EP7
 world.background=new T.Color(0x07141c)
 world.add(grp,new T.HemisphereLight(0xfff0d7,0x829ccc,1.12))
 const hang=new T.Group(),hall=new T.Group(),bay=new T.Group()
 grp.add(hang,hall,bay)
 const doors=[{x:42,z:26},{x:48,z:28.5}]
 const labels=[]
 function label(text,x,z,y,back=false){
  const c=document.createElement('canvas');c.width=512;c.height=88
  const g=c.getContext('2d')
  g.fillStyle='#10212a';g.fillRect(0,0,512,88);g.fillStyle='#ffc574';g.fillRect(0,0,9,88)
  g.fillStyle='#c9fff6';g.font='600 42px sans-serif';g.textAlign='center';g.fillText(text,256,58,482)
  const m=new T.MeshBasicMaterial({map:new T.CanvasTexture(c)})
  const o=new T.Mesh(new T.PlaneGeometry(2.4,.41),m)
  o.position.set(x,y,z);if(back)o.rotation.y=Math.PI
  cur.add(o);labels.push(m)
 }
 function lamp(x,z,y,color){
  const l=new T.PointLight(color,1.45,10);l.position.set(x,y,z);grp.add(l)
  box(x-1,z-.06,x+1,z+.06,y+.02,y+.07,amber)
 }
 cur=hang
 // COSTILLAS_EP7
 box(0,0,56,26,-.08,0,steel)
 box(0,0,56,26,22,22.1,black)
 wall('x',56,0,26,0,22,[],steel,-1)
 wall('x',0,0,26,0,22,[],steel,1)
 cur=hall
 wall('z',26,0,56,0,22,[[41.35,42.65,0,2.2]],steel,-1)
 cur=hang
 // Silueta atracada y campo del exterior, sin duplicar la nave completa.
 box(7,8.5,43,17.5,1,8,cm(0x4a3c30))
 const craft=steelfang(51,6);craft.rotation.y=Math.PI/2;hang.add(craft)
 lamp(47,15,3.8,0xb0deff)
 lamp(49,6,4,0xffdab0);lamp(42,24,3.8,0xffcd92)
 box(46.9,6,47.06,23.5,.001,.012,amber)
 box(42,23.35,47,23.5,.001,.012,amber)
 box(41.92,23.35,42.08,25.9,.001,.012,amber)
 label('01   /   ESTACIÓN',42,25.85,2.54,true)
 label('←   STEELFANG',45,25.85,1.65,true)
 cur=hall
 box(40,26,56,28.5,-.1,0,steel);box(40,26,56,28.5,3.2,3.3,black)
 for(const x of [40,56])wall('x',x,26,28.5,0,3.2,[],steel,1)
 wall('z',28.5,40,56,0,3.2,[[47.35,48.65,0,2.2]],steel,1)
 lamp(45,27,3,0xa6dbff)
 label('HANGAR   /   01',42,26.06,2.55)
 label('ALMACÉN   /   01',48,28.43,2.55,true)
 label('ALMACÉN   ←   6 m',42,28.43,1.6,true)
 // Mismas puertas que el Teseo (contexto.js): modos, guardado y eventos comunes.
 const umbral=d=>Math.abs(head().z-d.z)<.39&&Math.abs(head().x-d.x)<.9
 const puertas=doors.map((d,i)=>puertaInteractiva(i?'ep7.almacen':'ep7.hangar',()=>umbral(d)))
 const abierta=i=>puertas[i].modo==='abierta'
 const carga=estadoInteractivo('ep7.carga',{examinado:false})
 for(const [i,d] of doors.entries()){
  d.open=abierta(i)?1:0
  d.mesh=box(d.x-.66,d.z-.04,d.x+.66,d.z+.04,0,2.21,M.frame)
  d.mesh.position.x+=1.38*d.open
  box(d.x+.78,d.z-.17,d.x+1.04,d.z+.17,1,1.48,black)
  box(d.x+.81,d.z-.18,d.x+1.01,d.z+.18,1.13,1.36,light)
 }
 cur=hall;lamp(48,32,2.95,0xffdfae)
 let loaded=false
 function prepare(){
  if(loaded)return
  cur=bay
  box(40,28.5,56,36,-.08,0,steel);box(40,28.5,56,36,3.2,3.3,black)
  for(const x of [40,56])wall('x',x,28.5,36,0,3.2,[],steel,1)
  wall('z',36,40,56,0,3.2,[],steel,-1)
  label('SALIDA   /   CORREDOR',48,28.64,2.55)

  // ALMACEN_EP7
  loaded=true
 }
 const place=()=>head().z<26?'Hangar':head().z<28.5?'Corredor':'Almacén'
 const distance=(x,z)=>Math.hypot(head().x-x,head().z-z)
 function valid(x,z){
  if(x<=40.35||x>=55.65||z<.8||z>=35.65)return false
  if(z<22&&x<45.8||Math.abs(x-51)<3.05&&Math.abs(z-6)<3.85)return false
  if(z>28.5&&!loaded)return false
  if(doors.some(d=>Math.abs(z-d.z)<.38&&(d.open<.99||Math.abs(x-d.x)>.39)))return false
  return !obst[0].some(([a,b,c,d])=>x>a-.28&&x<c+.28&&z>b-.28&&z<d+.28)
 }
 let message='',until=0
 function context(){
  if(distance(47.1,6)<1.9)return ['Embarcar',embarcar]
  const i=doors.findIndex(d=>distance(d.x,d.z)<1.78)
  if(i>=0){
   const d=doors[i]
   if(Math.abs(head().z-d.z)<.39)return ['Despeja el umbral',()=>{}]
   return ['Activar · '+(abierta(i)?'cerrar':'abrir')+' · '+(i?'almacén':'hangar'),()=>{
    if(i)prepare()
    const antes=abierta(i),res=puertas[i].orden(antes?'cerrada':'abierta')
    if(abierta(i)===antes){message=res;until=performance.now()+3000;return}
    audioA5.tone(1,[d.x,1,d.z],210,abierta(i)?500:90,.38)
   }]
  }
  if(head().z>28.9&&obst[0].some(([a,b,c,d])=>distance(T.MathUtils.clamp(head().x,a,c),T.MathUtils.clamp(head().z,b,d))<1.6))
   return ['Examinar · carga',()=>{message=fichasA12['ep7.carga'].detalle;until=performance.now()+5000;carga.cambiar('examinar',{examinado:true});audioA5.tone(1,head().toArray(),600,900,.15)}]
  return [place()+' · Plano',()=>{entrada.display(true);mapOpen=true;wrist.visible=true;drawMenu()}]
 }
 function update(dt){
  const p=head()
  if(p.z>23||abierta(1))prepare()
  doors.forEach((d,i)=>{
   if(Math.abs(p.z-d.z)<.4&&!abierta(i))puertas[i].orden('abierta',true)
   d.open=T.MathUtils.clamp(d.open+(abierta(i)?1:-1)*dt*1.65,0,1)
   d.mesh.position.x=d.x+1.38*d.open
  })
  // Las paredes de separación permanecen visibles desde ambos lados.
  hang.visible=p.z<26.4||doors[0].open>0
  bay.visible=p.z>28.1||doors[1].open>0
  if(mapOpen)drawMenu()
 }
 function map(){
  ink.fillStyle='#ffe0a6';ink.fillText('EP-7   /   01   ·   '+place(),18,50)
  ink.strokeStyle='#89cccb';ink.lineWidth=3
  const X=x=>85+(x-40)*18,Z=z=>90+z*16
  for(const [a,b,n] of [[0,26,'Hangar'],[26,28.5,'Corredor'],[28.5,36,'Almacén']]){
   ink.strokeRect(X(40),Z(a),288,(b-a)*16);ink.fillText(n,126,Z(a)+31)
  }
  ink.fillText('Steelfang',X(48),Z(6))
  for(const d of doors){ink.fillStyle=d.open>.99?'#8ff5ad':'#ffb04d';ink.fillRect(X(d.x)-11,Z(d.z)-5,22,10)}
  ink.fillStyle='#ff6969';ink.beginPath();ink.arc(X(head().x),Z(head().z),8,0,7);ink.fill()
  ink.fillText('●  Tú',80,731);textureMenu.needsUpdate=true
 }
 function dispose(){
  const owned=new Set()
  grp.traverse(o=>{if(o.geometry)owned.add(o.geometry);if(o.material&&![steel,black,gold,craft.children[2].material].includes(o.material))owned.add(o.material)})
  for(const m of labels)m.map.dispose()
  owned.forEach(x=>x.dispose())
 }
 return {world,valid,context,update,map,place,dispose,doors,puertas,prepare,bay,hang,notice:()=>performance.now()<until?message:''}
}
