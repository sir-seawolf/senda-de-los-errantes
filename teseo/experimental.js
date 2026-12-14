// Un agente recorre un grafo de puntos transitables. La ficha aporta clips, límites y reacciones.
function habitante({model,mixer,clips,points,valid,speed=.66,react,animation}){
 const actions=new Map(clips.map(c=>[c.name,mixer.clipAction(c)]))
 let state='',current,remaining=0,next=1,follow=false,step=0,noticed=false,face=null
 const p=model.position
 function play(key,seconds=Infinity,once=false){
  if(state===key)return
  const a=actions.get(animation[key])||actions.get(animation.idle)
  if(current!==a){
   current?.fadeOut(.17)
   a.reset().setLoop(once?T.LoopOnce:T.LoopRepeat,once?1:Infinity)
   a.clampWhenFinished=once;a.fadeIn(.17).play();current=a
  }
  state=key;remaining=once?a.getClip().duration:seconds
 }
 function turn(x,z,dt){
  const delta=Math.atan2(x-p.x,z-p.z)-model.rotation.y
  const a=Math.atan2(Math.sin(delta),Math.cos(delta))
  model.rotation.y+=T.MathUtils.clamp(a,-dt*3.8,dt*3.8)
  return Math.abs(a)<.43
 }
 function clear(x,z){
  const n=Math.ceil(Math.hypot(x-p.x,z-p.z)/.09)
  for(let i=1;i<=n;i++)if(!valid(p.x+(x-p.x)*i/n,p.z+(z-p.z)*i/n))return false
  return true
 }
 function tick(dt,eye){
  const d=Math.hypot(p.x-eye.x,p.z-eye.z)
  const near=d<1.38&&Math.abs(eye.y-p.y)<2.6
  if(near&&!noticed)react('saludo',p)
  noticed=near
  remaining-=dt
  if(state==='enter'||state==='exit'){
   if(remaining<=0)state==='enter'?play('sit',3.6):play('idle',.6)
   return
  }
  if(state==='sit'){
   if(near||follow||remaining<=0)play('exit',0,true)
   return
  }
  if(near){play('look',1);turn(eye.x,eye.z,dt);return}
  if(state!=='walk'&&state!=='turn'&&remaining>0&&!follow){
   if(face)turn(face.x,face.z,dt)
   return
  }
  let target=points[next]
  if(follow){
   if(d<1.45){play('look',1);turn(eye.x,eye.z,dt);return}
   // Elegir el punto visible más cercano al jugador si la mesa corta el trayecto.
   const candidates=points.filter(q=>clear(q.x,q.z)).sort((a,b)=>Math.hypot(a.x-eye.x,a.z-eye.z)-Math.hypot(b.x-eye.x,b.z-eye.z))
   target=clear(eye.x,eye.z)?eye:candidates[0]
   if(!target){play('look');return}
  }
  if(!clear(target.x,target.z)){
   next=points.findIndex(q=>clear(q.x,q.z))
   if(next<0)next=0
   play('idle',.5);return
  }
  const len=Math.hypot(target.x-p.x,target.z-p.z)
  if(len<.05){
   if(follow){play('look');turn(eye.x,eye.z,dt);return}
   next=(next+1)%points.length
   if(target.action)react(target.action,p)
   face=target.face||null
   play(target.rest?'enter':'idle',target.wait||1.7,!!target.rest)
   return
  }
  if(!turn(target.x,target.z,dt)){play('turn');return}
  play('walk')
  const advance=Math.min(dt*speed,len)
  p.x+=(target.x-p.x)*advance/len;p.z+=(target.z-p.z)*advance/len
  step+=advance
  if(step>.31){react('paso',p);step=0}
 }
 play('idle',2)
 return {tick,get state(){return state},get follow(){return follow},toggle(){
  follow=!follow;remaining=0
  if(!follow){next=points.findIndex(q=>clear(q.x,q.z));if(next<0)next=0}
 }}
}
function rutinaComedor(h){
 const points=[{x:4.35,z:1.52,rest:true},{x:4.86,z:2.6,action:'consulta',face:{x:5.68,z:2.77},wait:2.4},
  {x:4.61,z:1.56},{x:2.64,z:1.54,wait:2},{x:1.26,z:1.54},{x:2.8,z:1.54}]
 const valid=(x,z)=>x>1&&x<5.13&&z>1.18&&z<3.05&&free(x,z,0)
 return habitante({model:h.robot,mixer:h.mix,clips:h.clips,points,valid,
  animation:{idle:'idle',walk:'walk',enter:'sit_enter',sit:'sit',exit:'sit_exit',look:'idle',turn:'idle'},
  react:(accion,pos)=>window.dispatchEvent(new CustomEvent('senda:evento',{detail:{tipo:'habitante',id:'luis',accion,posicion:pos.toArray()}}))})
}

// Solo mobiliario inmóvil. No tocar puertas, personajes, pantallas ni objetos interactivos.
function zonasVisita(){
 const buckets=new Map(),lots=[],hidden=[],stats={grupos:0,piezas:0,ocultas:0}
 const base=window.ship.muebles
 scene.updateMatrixWorld(true)
 const seen=new Set()
 function id(g){
  if(g.type!=='BoxGeometry')return g.uuid
  // Las cajas con UV escaladas solo se agrupan si sus dimensiones coinciden.
  return JSON.stringify(g.parameters)
 }
 for(const o of base.children){
  if(!o.isMesh||o.children.length||!o.visible||o.isSkinnedMesh||o.isInstancedMesh||o.userData.a3||
    !o.material?.isMeshStandardMaterial||o.material.transparent||o.material.emissiveMap||
    o.geometry.type!=='BoxGeometry'||o.position.x<6.1||o.position.x>17.9)continue
  const p=o.position
  const key=[Math.floor(p.x/3),p.z<3?0:p.z>4.25?2:1,p.y>2.8,o.material.uuid,id(o.geometry)].join('|')
  if(!buckets.has(key))buckets.set(key,[])
  buckets.get(key).push(o)
 }
 for(const items of buckets.values()){
  if(items.length<4)continue
  const o=items[0],mesh=new T.InstancedMesh(o.geometry,o.material,items.length)
  items.forEach((v,i)=>{mesh.setMatrixAt(i,v.matrix);seen.add(v)})
  base.add(mesh);lots.push([mesh,items]);stats.grupos++;stats.piezas+=items.length
 }
 // Cajas de visibilidad en coordenadas mundiales. Solo se ocultan interiores tras mamparos cerrados.
 const eligible=rooms.filter(a=>['camA','camB','nev','med','ban','dro','seg','comms','cap','obs','cyb'].includes(a[0]))
 const zones=eligible.map(a=>({a,meshes:[],doors:doorObjs.filter(d=>d.lvl===a[3]&&d.x>=a[4]&&d.x<=a[6]&&Math.min(Math.abs(d.z-a[5]),Math.abs(d.z-a[7]))<.01)}))
 const box=new T.Box3()
 scene.traverse(o=>{
  if(!o.isMesh||!o.visible||o.isSkinnedMesh||o.isInstancedMesh||seen.has(o)||o.children.length||o.userData.a3||!o.geometry?.attributes.position)return
  if(o.parent!==base&&o.parent!==window.ship.interior)return
  if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
  box.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld)
  const {min:l,max:h}=box
  if(!Number.isFinite(l.x+h.x))return
  const zone=zones.find(({a})=>l.y>=FL[a[3]]-.001&&h.y<FL[a[3]]+2.64&&l.x>a[4]+.08&&h.x<a[6]-.08&&l.z>a[5]+.08&&h.z<a[7]-.08)
  if(zone)zone.meshes.push(o)
 })
 let enabled=!new URLSearchParams(location.search).has('sinZonas')
 function update(){
  const p=head()
  while(hidden.length)hidden.pop().visible=true
  for(const [mesh,items] of lots){
   mesh.visible=enabled
   for(const o of items)o.visible=!enabled
  }
  if(enabled&&p.x>6.36&&p.x<17.45&&p.z>=3.3&&p.z<=4){
   for(const z of zones){
    if(z.a[3]===rooms[index][3]&&(!z.doors.length||z.doors.some(d=>d.open)))continue
    for(const o of z.meshes)if(o.visible){o.visible=false;hidden.push(o)}
   }
  }
  stats.ocultas=hidden.length
 }
 return {update,stats,set(v){enabled=v;update()}}
}

// Síntesis local. Un contexto y un oyente para toda la visita.
function ambienteNave(){
 const names=['Ambiente','Mecanismos','Pasos','Habitantes','Comunicaciones','Alarmas']
 const levels=[.42,.55,.42,.55,.45,.32],flows=[],controls=[]
 const field=document.createElement('fieldset')
 field.innerHTML='<legend>Audio espacial</legend>'
 $('xrbar').append(field)
 let ac,master,muted=false,lastStep,travel=0,alarm=0,profile=-1
 const key='teseo.audio.1'
 try{
  const saved=JSON.parse(localStorage.getItem(key))
  if(saved){muted=!!saved.muted;levels.forEach((v,i)=>{if(Number.isFinite(saved.levels[i]))levels[i]=T.MathUtils.clamp(saved.levels[i],0,1)})}
 }catch{}
 function sync(){
  if(master)master.gain.setTargetAtTime(muted?0:.65,ac.currentTime,.025)
  mute.textContent=muted?'Activar sonido':'Silenciar'
  controls.forEach((el,i)=>{
   el.value=levels[i]
   if(flows[i])flows[i].gain.setTargetAtTime(levels[i],ac.currentTime,.03)
  })
  try{localStorage.setItem(key,JSON.stringify({muted,levels}))}catch{}
 }
 const mute=document.createElement('button')
 field.append(mute)
 mute.onclick=()=>{start();muted=!muted;sync()}
 names.forEach((name,i)=>{
  const l=document.createElement('label'),b=document.createElement('input')
  b.type='range';b.min=0;b.max=1;b.step=.05
  b.oninput=()=>{levels[i]=Number(b.value);sync()}
  controls.push(b);l.append(name,b);field.append(document.createElement('br'),l)
 })
 const pos=(n,p)=>{n.positionX.value=p[0];n.positionY.value=p[1];n.positionZ.value=p[2]}
 function source(i,p){
  const node=ac.createPanner()
  node.panningModel='equalpower';node.refDistance=1.1;node.rolloffFactor=1.45
  pos(node,p);node.connect(flows[i]);return node
 }
 function tone(i,p,f,to,duration,volume=.11,type='sine'){
  if(!ac||muted||!levels[i]||ac.state!=='running')return
  const pan=source(i,p),o=ac.createOscillator(),v=ac.createGain(),t=ac.currentTime
  o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(to,t+duration)
  v.gain.setValueAtTime(.0001,t);v.gain.linearRampToValueAtTime(volume,t+.009);v.gain.exponentialRampToValueAtTime(.0001,t+duration)
  o.connect(v);v.connect(pan);o.onended=()=>{pan.disconnect();o.disconnect();v.disconnect()}
  o.start();o.stop(t+duration+.01)
 }
 function start(){
  if(ac){if(ac.state==='suspended')ac.resume().catch(()=>{});return}
  const C=window.AudioContext||window.webkitAudioContext
  if(!C)return
  ac=new C();master=ac.createGain();master.connect(ac.destination)
  for(const name of names){const b=ac.createGain();b.connect(master);flows.push(b)}
  sync()
  const noise=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate)
  const data=noise.getChannelData(0)
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
  for(const [x,y,z,hz,gain] of [[32,1,6,46,.42],[32,1,1,92,.21],[24,2,4,58,.21],[3,2.4,.4,125,.065],[9,2.4,3.6,0,.24],[13,5.2,3.6,0,.24],[2,2.3,5,0,.29]]){
   const v=ac.createGain();v.gain.value=gain;v.connect(source(0,[x,y,z]))
   if(hz){const o=ac.createOscillator();o.frequency.value=hz;o.connect(v);o.start()}
   else{const n=ac.createBufferSource(),f=ac.createBiquadFilter();n.buffer=noise;n.loop=true;f.frequency.value=580;n.connect(f);f.connect(v);n.start()}
  }
 }
 for(const evt of ['pointerdown','keydown','touchend'])window.addEventListener(evt,start,{passive:true})
 document.addEventListener('visibilitychange',()=>{if(ac)(document.hidden?ac.suspend():ac.resume()).catch(()=>{})})
 const oldDoors=new Map()
 function update(time){
  if(!ac)return
  const p=head(),dir=cam.getWorldDirection(new T.Vector3()),l=ac.listener
  if(l.positionX){
   pos(l,p.toArray());l.forwardX.value=dir.x;l.forwardY.value=dir.y;l.forwardZ.value=dir.z
  }
  const delta=lastStep?Math.hypot(p.x-lastStep.x,p.z-lastStep.z):0
  lastStep=p
  if(delta<.55)travel+=delta
  else travel=0
  if(travel>.67){travel=0;tone(2,[p.x,deck+.1,p.z],148,42,.14,.24,'triangle')}
  for(const d of doorObjs){
   if(!d.contextual&&oldDoors.has(d)&&d.open!==oldDoors.get(d))tone(1,[d.x,FL[d.lvl]+1,d.z],210,d.open?480:92,.38)
   oldDoors.set(d,d.open)
  }
  if(profile!==habitat.profile){profile=habitat.profile;alarm=0}
  if(profile>=2&&time>alarm){
   const f=profile===2?620:430
   tone(5,[p.x,deck+2.4,p.z],f,f*1.35,.55,.12)
   alarm=time+(profile===2?3600:2200)
  }
 }
 window.addEventListener('senda:evento',({detail:d})=>{
  if(!d)return
  if(d.tipo==='habitante'){
   if(d.accion==='paso')tone(3,d.posicion,270,87,.09,.19,'triangle')
   else tone(3,d.posicion,570,d.accion==='saludo'?1120:780,.26,.14)
  }
  if(d.accion==='puerta')tone(1,[6,1,3.65],310,d.estado.modo==='abierta'?620:155,.26)
  if(d.accion==='depositar'&&d.posicion)tone(1,d.posicion,810,620,.1)
  if(d.accion==='utilizar')tone(1,[3.1,.95,3.8],820,1120,.13)
  if(d.accion==='consulta')tone(1,[5.68,1,2.77],820,1120,.13)
  if(d.tipo==='megafonia')tone(4,d.posicion||head().toArray(),460,680,.48,.12)
 })
 const test=document.createElement('button')
 test.textContent='Probar aviso'
 test.onclick=()=>{start();window.dispatchEvent(new CustomEvent('senda:evento',{detail:{tipo:'megafonia'}}))}
 field.append(test)
 sync()
 return {update,start,get ctx(){return ac},get levels(){return levels},get muted(){return muted},
 rows:()=>[[mute.textContent,()=>mute.click()],...names.map((n,i)=>[n+' · '+Math.round(levels[i]*100)+'%',()=>{levels[i]=levels[i]>=1?0:Math.min(1,levels[i]+.2);sync()}]),['Probar aviso',()=>test.click()],['Volver',()=>{audioMenu=false}]]}
}

const presets=[
 ['Normal',0xffb36d,2.1,0x68bcff,1.3,.52,.034],
 ['Nocturno',0xff904d,.7,0x5495ff,.95,.23,.06],
 ['Emergencia',0xff3926,2.55,0xff9834,.56,.27,.078],
 ['Combate',0xff8138,2.25,0x36dbff,1.9,.45,.045]]
const masters={
 acero_pulido:[0xb6b8af,.88,.29],junta_goma:[0x302f2b,.01,.88],
 carcasa_marfil:[0xb6a789,.09,.63],metal_expuesto:[0x96948d,.77,.44],
 mecanica:[0x434851,.68,.57],marcas_rojas:[0xbc4e2c,.32,.6],oxido:[0x9b4421,.14,.86]}
// Las recetas y el shader aged se importan de arte.js en el generador del piloto.
function estancias(){
function aged(src){
 if(variants.has(src))return variants.get(src)
 const m=src.clone(),recipe=masters[src.name]
 if(recipe){
 const [color,metalness,roughness]=recipe
 m.envMapIntensity=.38;m.color.setHex(color).convertSRGBToLinear();m.metalness=metalness;m.roughness=roughness
 m.onBeforeCompile=s=>{
 s.vertexShader='varying vec3 rest;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nrest=position;')
 s.fragmentShader=`varying vec3 rest;
 float grain(vec3 p){
 vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 vec4 d=dot(i,vec3(1.,57.,113.))+vec4(0.,1.,57.,58.);
 vec4 a=mix(fract(sin(d)*43758.55),fract(sin(d+113.)*43758.55),f.z);
 return mix(mix(a.x,a.y,f.x),mix(a.z,a.w,f.x),f.y);}
 `+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 float fine=grain(rest*310.);
 float wear=smoothstep(.64,.82,grain(rest*36.)*.61+fine*.39);
 diffuseColor.rgb*=.79+.26*fine;
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.21,.062,.019),wear*.86);`).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+.3*(fine-.5)+wear*.2,.27,.96);')
 }
 }else if(src.name==='ojos'){m.color.setHex(0x54f792);m.emissive.setHex(0x03cd45)}
 variants.set(src,m);return m
}

 const variants=new Map()
 const group=new T.Group(),changed=[],cache=new Map(),assets=new T.TextureLoader()
 scene.add(group)
 const finish=new T.MeshStandardMaterial({color:0x587383,roughness:.58,metalness:.55})
 const rubber=assets.load('a3/normalogl.jpg'),rough=assets.load('a3/roughness.jpg')
 for(const t of [rubber,rough]){t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(2,2)}
 const materials={wall:[0x738b98,.42,.71],wallW:[0x9ca5a3,.36,.78],frame:[0x365568,.63,.4],steel:masters.acero_pulido,
  metal:[0x567485,.55,.49],white:masters.carcasa_marfil,fab:[0x83533b,.04,.8],ceil:[0x728189,.32,.82]}
 const roomMaterials=new Map(Object.keys(materials).map(k=>[metal[k],k]))
 const room=new T.Scene()
 room.background=new T.Color(0x263244)
 for(const s of [-1,1]){
  const panel=new T.Mesh(new T.PlaneGeometry(3,2),new T.MeshBasicMaterial({color:s>0?0xa9dfff:0xffbd76,side:T.DoubleSide}))
  panel.position.set(s*2,1,-1);panel.lookAt(0,0,0);room.add(panel)
 }
 const pm=new T.PMREMGenerator(r),probe=pm.fromScene(room,.06)
 pm.dispose()
 room.children.forEach(o=>{o.geometry.dispose();o.material.dispose()})
 function adapt(o){
  if(!o.isMesh||o.userData.a3)return
  const p=o.getWorldPosition(new T.Vector3())
  if(!(p.x>=0&&p.x<=6&&p.y<2.7&&p.z>=0&&p.z<7.3||p.x>=4&&p.x<18&&p.z>=3&&p.z<=4.3))return
  const src=o.material,k=roomMaterials.get(src)
  if(!src?.isMeshStandardMaterial)return
  o.userData.a3=true
  let m=src
  if(k||o.parent?.parent?.name?.startsWith('taza')){
   if(!cache.has(src)){
    m=src.clone()
    const [color,met,ro]=materials[k]||[0xffedce,.06,.36]
    m.color.setHex(color);m.metalness=met;m.roughness=ro;m.envMap=probe.texture;m.envMapIntensity=.43
    if(k==='fab'){m.normalMap=rubber;m.normalScale.set(.38,.38);m.roughnessMap=rough}
    if(k==='wall'||k==='wallW'){m.normalScale.set(.28,.28);m.roughnessMap=null}
    cache.set(src,m)
   }
   m=cache.get(src)
  }
  changed.push([o,src,m,o.castShadow,o.receiveShadow])
 }
 scene.updateMatrixWorld(true)
 scene.traverse(adapt)
 const sun=new T.SpotLight(0xffbf89,2,5,1.04,.66,1)
 sun.position.set(2.15,2.52,3.43);sun.target.position.set(2.85,.65,3.6)
 sun.castShadow=true;sun.shadow.mapSize.set(512,512);sun.shadow.bias=-.0006;sun.shadow.normalBias=.012
 const rim=new T.PointLight(0x73caff,1,4.7),corridor=new T.PointLight(0xffbf81,1,4)
 rim.position.set(4.95,1.86,1.56)
 group.add(sun,sun.target,rim,corridor)
 const hemi=scene.children.find(o=>o.isHemisphereLight)
 const old=[hemi.intensity,hemi.color.clone(),scene.fog,fill.intensity]
 const shade=document.createElement('canvas');shade.width=shade.height=64
 const ctx=shade.getContext('2d'),g=ctx.createRadialGradient(32,32,1,32,32,32)
 g.addColorStop(0,'rgba(3,10,20,.85)');g.addColorStop(1,'rgba(3,10,20,0)')
 ctx.fillStyle=g;ctx.fillRect(0,0,64,64)
 const shadow=new T.MeshBasicMaterial({map:new T.CanvasTexture(shade),transparent:true,depthWrite:false})
 function contact(x,y,z,w,d){
  const q=new T.Mesh(new T.PlaneGeometry(w,d),shadow)
  q.rotation.x=-Math.PI/2;q.position.set(x,y+.005,z);group.add(q)
  return q
 }
 contact(2.8,0,3.65,4.25,3.5)
 for(const z of [2.33,4.98])contact(2.8,0,z,3.8,1.1)
 const contacts=[]
 let profile=-1,robot,mix,clips=[],time=0,zone=false,routine,foot
 const follow=document.createElement('button')
 follow.disabled=true;follow.textContent='Luis · seguir'
 follow.onclick=()=>{routine.toggle();follow.textContent=routine.follow?'Luis · volver a rutina':'Luis · seguir'}
 $('xrbar').append(follow)
 const path=new T.GLTFLoader()
 function apply(i){
  profile=i
  const enabled=i>=0
  group.visible=enabled
  for(const [o,src,m,c,recv] of changed){
   o.material=enabled?m:src
   o.castShadow=enabled?o.position.y<2.36&&!src.transparent:c
   o.receiveShadow=enabled||recv
  }
  r.shadowMap.enabled=enabled&&!session
  if(!enabled){
   hemi.intensity=old[0];hemi.color.copy(old[1]);scene.fog=old[2];fill.intensity=old[3]
   return
  }
  const [,warm,a,cool,b,h,fog]=presets[i]
  sun.color.setHex(warm);sun.intensity=a*1.65
  rim.color.setHex(cool);rim.intensity=b*1.3
  corridor.color.setHex(warm);corridor.intensity=a*.68
  hemi.color.setHex(cool);hemi.intensity=h*.6
  fill.intensity=.23
  scene.fog=new T.FogExp2(new T.Color(cool).multiplyScalar(.095),fog*.72)
 }
 const select=document.createElement('select')
 select.id='ambiente';select.ariaLabel='Iluminación'
 select.add(new Option('Original','-1'))
 presets.forEach(([name],i)=>select.add(new Option(name,i)))
 let chosen=0
 function choose(i){chosen=i;select.value=String(i);apply(zone?i:-1)}
 select.onchange=()=>choose(Number(select.value))
 document.querySelector('#xrbar').append(select)
 const ready=Promise.all([
  window.vajillaA1?.then(items=>{
   for(const o of items)if(o){
    o.updateMatrixWorld(true);o.traverse(adapt)
    contacts.push([o,contact(0,.78,0,.32,.27)])
   }
   apply(profile)
  }),
  path.loadAsync('a3/estante.gltf').then(({scene:s})=>{
   const box=new T.Box3().setFromObject(s),size=box.getSize(new T.Vector3())
   const holder=new T.Group()
   s.position.sub(box.getCenter(new T.Vector3()))
   holder.scale.set(.92/size.x,.65/size.y,.32/size.z)
   holder.position.set(4.02,1.27,.26)
   finish.envMap=probe.texture;finish.envMapIntensity=.5
   s.traverse(o=>{if(o.isMesh){o.material=finish;o.castShadow=o.receiveShadow=true}})
   holder.add(s);group.add(holder)
  }),
  path.loadAsync('a3/luis.glb').then(({scene:s,animations})=>{
   robot=s;clips=animations
   const box=new T.Box3().setFromObject(s)
   robot.position.set(4.35,-box.min.y,1.52);robot.rotation.y=.07
   robot.traverse(o=>{if(o.isMesh){
    o.material=aged(o.material);o.material.envMap=probe.texture;o.castShadow=o.receiveShadow=true
   }})
   group.add(robot);foot=contact(4.35,0,1.52,.88,.62)
   mix=new T.AnimationMixer(robot);routine=rutinaComedor({robot,mix,clips});follow.disabled=false
  })
 ])
 ready.catch(e=>console.warn('A3 · recurso opcional',e))
 function update(t){
  const p=head()
  const near=p.x<6.2&&deck===0||p.x>=3.9&&p.x<18.1&&p.z>2.9&&p.z<4.4
  if(near!==zone){zone=near;apply(zone?chosen:-1)}
  if(profile>=0){
   corridor.position.set(Math.max(6.7,Math.min(17,Math.round(p.x/3)*3)),deck+2.25,3.64)
   r.shadowMap.enabled=!session&&p.x<7
   for(const [o,q] of contacts)q.position.copy(o.position).y+=.005
   if(mix&&p.x<9){
    const dt=Math.min(.09,(t-time)/1000)
    if(mix.timeScale)routine.tick(dt,p)
    foot.position.x=robot.position.x;foot.position.z=robot.position.z
    mix.update(dt)
    for(const m of variants.values())if(m.name==='ojos')m.emissiveIntensity=.9+.1*Math.sin(t*.002)
   }
  }
  time=t
 }
 choose(0)
 return {choose,update,ready,follow,get routine(){return routine},get clips(){return clips},get robot(){return robot},get profile(){return profile},get count(){return changed.length},get mix(){return mix}}
}

// Adaptadores de exploración. El pilotaje vive en su página independiente.
function entradaUniversal(){
 const bar=$('xrbar'),ui=document.createElement('div')
 ui.id='a3bar'
 bar.before(ui)
 const style=document.createElement('style')
 style.textContent=`body>#a3bar{display:flex!important;position:fixed;top:10px;left:10px;z-index:100001;align-items:center;gap:8px;color:#b5eee9;font:12px system-ui}
 #a3bar button,#xrbar button,#xrbar select{background:#122931;color:#a6eee4;border:1px solid #477579;border-radius:4px;padding:8px;cursor:pointer}
 #a3bar button{background:#16353bee;min-height:40px}
 #xrbar{top:58px;max-height:68vh;width:min(380px,86vw);overflow:auto;border:1px solid #558487;border-left:3px solid #65ddd0;border-radius:6px;box-shadow:0 6px 26px #0008}
 #xrbar[hidden]{display:none!important} #xrbar button:focus,#xrbar select:focus{outline:2px solid #ffca91}
 #xrbar button:disabled{opacity:.55} #xrbar fieldset{margin:8px 0;border:1px solid #467079}
 #xrbar input[type=range]{width:115px;vertical-align:middle} #xrbar section{background:#173942}
 #a3bar #joy{position:fixed;bottom:24px;left:20px;touch-action:none;width:92px;height:92px;border-radius:50%;background:#10232b99;font-size:22px}
 #a3bar #joy[hidden]{display:none} #a3bar output{background:#0d2028dd;padding:5px;border-radius:4px}
 @media(max-width:600px){#a3bar output{max-width:48vw;font-size:11px}}
 `
 document.body.append(style)
 ui.innerHTML='<button id="wbtn">◈ Brazal · I</button><output id="device"></output><button hidden id="joy" aria-label="Desplazamiento">✥</button>'
 const settings=document.createElement('fieldset')
 settings.innerHTML='<legend>Exploración · mandos</legend><label>Sensibilidad <input id="sens" type="range" min=".3" max="2" step=".1" value="1"></label><br><label>Zona muerta <input id="dz" type="range" min=".05" max=".45" step=".01" value=".18"></label><br><label><input id="invX" type="checkbox">Invertir X</label> <label><input id="invY" type="checkbox">Invertir Y</label><br><button id="mapa">Mapa</button> <a href="a3/creditos.txt" target="_blank" rel="noopener">Créditos</a>'
 bar.append(settings)
 const key='teseo.entrada.1'
 const options=['sens','dz','invX','invY']
 for(const id of options){
  const el=$(id),prop=el.type==='checkbox'?'checked':'value'
  try{const val=JSON.parse(localStorage.getItem(key+'.'+id));if(val!==null)el[prop]=val}catch{}
  el.oninput=()=>{try{localStorage.setItem(key+'.'+id,JSON.stringify(el[prop]))}catch{}}
 }
 const gain=axis=>Number($('sens').value)*($('inv'+axis).checked?-1:1)
 const axis=v=>Math.sign(v)*Math.max(0,Math.abs(v)-Number($('dz').value))/(1-Number($('dz').value))
 let device='',lastButtons=[],touch=[0,0],stickId=null,armed=true,raise=0,brace,fade
 const labels={key:'WASD / flechas · I',mouse:'Arrastrar · mirar',touch:'Palanca · arrastrar',pad:'Mando · A usar · ☰ brazal',xr:'XR · gatillo y agarre'}
 function input(id){
  if(device===id)return
  device=id;$('device').textContent=labels[id]
  clearTimeout(fade);$('device').hidden=false
  fade=setTimeout(()=>$('device').hidden=true,4200)
  $('joy').hidden=id!=='touch'
 }
 input(matchMedia('(pointer:coarse)').matches?'touch':'key')
 const button=$('wbtn')
 bar.hidden=true
 function display(v){
  if(session){setMenu(v);return}
  bar.hidden=!v;button.textContent=v?'× Cerrar · I':'◈ Brazal · I'
  if(!v){mapOpen=false;wrist.visible=false;document.activeElement?.blur()}
  else bar.scrollTop=0
 }
 button.onclick=()=>display(bar.hidden)
 $('mapa').onclick=()=>{mapOpen=!mapOpen;drawMenu();wrist.visible=mapOpen}
 new MutationObserver(changes=>{if(!session&&changes.some(c=>c.target.tagName==='SECTION'&&!c.target.hidden))display(true)}).observe(bar,{subtree:true,attributes:true,attributeFilter:['hidden']})
 window.addEventListener('keydown',e=>{
  if(session||e.repeat)return
  input('key')
  if(e.code==='KeyI'||e.code==='Escape')display(e.code!=='Escape'&&bar.hidden)
  if(e.code==='KeyF'&&bar.hidden)use()
  if(e.code==='KeyI')e.preventDefault()
  if(e.code.startsWith('Arrow')&&bar.hidden)e.preventDefault()
 })
 window.addEventListener('pointerdown',e=>input(e.pointerType==='touch'?'touch':'mouse'),true)
 const joy=$('joy')
 function steer(e){
  if(stickId!==e.pointerId)return
  const b=joy.getBoundingClientRect()
  touch=[(e.clientX-b.left-46)/38,(b.top+46-e.clientY)/38]
 }
 joy.onpointerdown=e=>{stickId=e.pointerId;joy.setPointerCapture(stickId);steer(e)}
 joy.onpointermove=steer
 joy.onlostpointercapture=()=>{touch=[0,0];stickId=null}
 window.addEventListener('blur',()=>{lastButtons=[];touch=[0,0]})
 function use(){
  ray.setFromCamera({x:0,y:0},cam)
  const item=comedorA1?.pick(ray)
  if(item)contexto?.mostrar(item.id)
  else select(hit())
 }
 function menuStep(step,confirm){
  const buttons=[...bar.querySelectorAll('button:not(:disabled),select,input,a')].filter(b=>b.getClientRects().length)
  if(!buttons.length)return
  const n=buttons.indexOf(document.activeElement)
  const el=buttons[n<0?0:(n+step+buttons.length)%buttons.length]
  el.focus()
  if(confirm){
   if(el.tagName==='SELECT'){el.selectedIndex=(el.selectedIndex+1)%el.options.length;el.dispatchEvent(new Event('change'))}
   else el.click()
  }
 }
 function readPad(g,dt){
  if(!g||!document.hasFocus()){lastButtons=[];return [0,0]}
  const bits=g.buttons.map(b=>b.pressed),down=i=>bits[i]&&!lastButtons[i]
  const [x,z,u,v]=g.axes.slice(0,4).map(axis)
  if(bits.some(Boolean)||x||z||u||v)input('pad')
  if(down(9))display(bar.hidden)
  else if(down(1))display(false)
  else if(!bar.hidden){
   if(down(12)||down(13)||down(0))menuStep(down(12)?-1:down(13)?1:0,down(0))
   if(down(14)||down(15)){
    const el=document.activeElement
    if(el.type==='range'){down(14)?el.stepDown():el.stepUp();el.dispatchEvent(new Event('input'))}
   }
  }else{
   if(down(0))use()
   if(down(2)){
    ray.setFromCamera({x:0,y:0},cam)
    const item=comedorA1?.active||comedorA1?.pick(ray)
    if(item){comedorA1.toggle(item.id);display(false)}
   }
   if(comedorA1?.active&&device==='pad')comedorA1.follow()
   cam.rotation.y-=u*dt*2*gain('X')
   cam.rotation.x=T.MathUtils.clamp(cam.rotation.x-v*dt*1.6*gain('Y'),-1.48,1.48)
  }
  lastButtons=bits
  return bar.hidden?[x,-z]:[0,0]
 }
 const ready=new T.GLTFLoader().loadAsync('a3/brazal.gltf').then(({scene:s})=>{
  const center=s.getObjectByName('brazal')
  const origin=center.position.clone(),q=center.quaternion.clone().invert()
  s.children.forEach(o=>{
   o.position.sub(origin).applyQuaternion(q);o.quaternion.premultiply(q)
   o.material=new T.MeshStandardMaterial(o===center?{color:0x684b39,roughness:.65}:{color:0x7affed,emissive:0x21baa8})
  })
  s.scale.setScalar(.52);s.rotation.x=Math.PI/2
  brace=new T.Group();brace.add(s);scene.add(brace);brace.visible=false
 })
 ready.catch(()=>console.warn('Brazal sin malla · se mantiene el panel'))
 function tick(dt){
  const left=[leftHand,otherHand].find(h=>h.visible&&h.userData.side==='left')
  if(brace)brace.visible=false
  if(session){
   input('xr')
   if(left){
    const p=left.getWorldPosition(new T.Vector3()),eye=head()
    const offset=p.clone().sub(eye),front=cam.getWorldDirection(new T.Vector3())
    const raised=offset.y>-.25&&offset.y<.14&&offset.length()<.75&&offset.dot(front)>.22
    if(offset.y<-.38){armed=true;raise=0}
    raise=raised?raise+dt:0
    if(armed&&raise>.45&&!menuOpen&&!comedorA1?.active){armed=false;setMenu(true)}
    if(brace){
     brace.visible=true;brace.quaternion.copy(left.getWorldQuaternion(new T.Quaternion()))
     brace.position.copy(p).add(new T.Vector3(0,0,.135).applyQuaternion(brace.quaternion))
    }
   }
   return [0,0]
  }
  if(!bar.hidden){
   if(brace){
    brace.visible=true;brace.position.copy(cam.localToWorld(new T.Vector3(.105,-.148,-.48)))
    brace.quaternion.copy(cam.getWorldQuaternion(new T.Quaternion())).multiply(new T.Quaternion().setFromEuler(new T.Euler(0,1.24,.23))).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),-Math.PI/2))
   }
   if(mapOpen){
    wrist.scale.setScalar(.67)
    wrist.position.copy(cam.localToWorld(new T.Vector3(.15,.024,-.7)))
    wrist.quaternion.copy(cam.getWorldQuaternion(new T.Quaternion()))
   }
  }
  const pad=Array.from(navigator.getGamepads?.()||[]).find(g=>g?.mapping==='standard'&&g.axes.length>=4)
  if(!pad&&device==='pad'){input('key');if(comedorA1?.active)comedorA1.cancelCarry()}
  const [x,z]=readPad(pad,dt)
  return [x+touch[0],z+touch[1]]
 }
 r.xr.addEventListener('sessionend',()=>{display(false);input('key')})
 return {axis,gain,tick,ready,readPad,display,get device(){return device},get brace(){return brace}}
}

// Definiciones independientes de las instancias de Three y del guardado.
const fichasA12={
 taza_teseo:{nombre:'Taza del Teseo',detalle:'Esmalte con el emblema de la nave.',contenidos:[
  {tipo:'capítulo',titulo:'7 · Ruinas y sombras',url:'https://elpeciodeseawolf.blogspot.com/2025/10/ruinas-y-sombras.html'}]},
 vaso:{nombre:'Vaso',detalle:'Vaso de la mesa del comedor.'},
 termo:{nombre:'Termo',detalle:'Tapón con cierre. Utilizar alterna entre abierto y cerrado.'},
 consola:{nombre:'Consola del comedor',detalle:'Cubierta inferior · paso del comedor al pasillo.'}
}
const modosA2=['cerrada','abierta','bloqueada','averiada','acceso restringido']
function estadoInteractivo(id,defaults){
 const key='senda.contexto.1.'+id
 const data={...defaults}
 try{
  const saved=JSON.parse(localStorage.getItem(key))
  for(const k in defaults)if(typeof saved?.[k]===typeof defaults[k])data[k]=saved[k]
 }catch{}
 function emitir(accion){
  window.dispatchEvent(new CustomEvent('senda:evento',{detail:{tipo:'interaccion',id,accion,estado:{...data}}}))
 }
 return {data,emitir,cambiar(accion,patch){
  Object.assign(data,patch)
  try{localStorage.setItem(key,JSON.stringify(data))}catch{}
  emitir(accion)
 }}
}
function puertaInteractiva(id,ocupada){
 const s=estadoInteractivo(id,{modo:'cerrada'})
 if(!modosA2.includes(s.data.modo))s.data.modo='cerrada'
 return {get modo(){return s.data.modo},orden(modo,diagnostico=false){
  if(!modosA2.includes(modo))return 'Orden desconocida'
  if(!diagnostico&&(!modosA2.slice(0,2).includes(s.data.modo)||!modosA2.slice(0,2).includes(modo)))return 'Paso denegado · '+s.data.modo
  if(modo!=='abierta'&&ocupada())return 'Umbral ocupado'
  s.cambiar('puerta',{modo})
  return 'Puerta · '+modo
 }}
}
function conectarContexto(api,door,consoleModel){
 const panel=document.createElement('section')
 panel.style.cssText='padding:6px;border-top:1px solid #599;line-height:1.5'
 document.querySelector('#xrbar').prepend(panel)
 const term=estadoInteractivo('comedor.termo',{abierto:false})
 const port=puertaInteractiva('comedor.paso',()=>cerca(.53,.82))
 let focus=null,info='',last=0,progress=port.modo==='abierta'?1:0
 function cerca(dx=1.95,dz=1.8){
  const p=head()
  return deck===0&&Math.abs(p.x-door.x)<dx&&Math.abs(p.z-door.z)<dz
 }
 function orden(m,prueba=false){
  info=port.orden(m,prueba)
  render()
 }
 function mostrar(id){
  focus=id;info='';render()
  if(!session)entrada.display(true)
  if(session){contextoXR=true;setMenu(true)}
 }
 function cerrar(){focus=null;info='';contextoXR=false;render();if(menuOpen)setMenu(false)}
 function choices(){
  if(!focus)return []
  const f=fichasA12[focus]
  const say=text=>{info=text;render()}
  const list=[['Examinar',()=>say(f.detalle)]]
  if(focus==='consola'){
   list.push(['Activar · '+(port.modo==='abierta'?'cerrar':'abrir'),()=>orden(port.modo==='abierta'?'cerrada':'abierta')],
    ['Información',()=>say('Cubierta inferior · comedor ↔ pasillo')],
    ['Simular bloqueo',()=>orden('bloqueada',true)],['Simular avería',()=>orden('averiada',true)],
    ['Simular restricción',()=>orden('acceso restringido',true)],['Restablecer',()=>orden('cerrada',true)])
  }else{
   list.push(['Información',()=>say(f.nombre+' · '+(api.active?'en mano':'depositado'))])
   if(focus==='termo')list.push(['Utilizar · '+(term.data.abierto?'cerrar':'abrir'),()=>{
    term.cambiar('utilizar',{abierto:!term.data.abierto});say(term.data.abierto?'Termo abierto':'Termo cerrado')
   }])
   if(!session)list.push([api.active?'Depositar':'Agarrar',()=>{api.toggle(focus);render()}])
   for(const c of f.contenidos||[])list.push([c.tipo+' '+c.titulo,()=>{
    if(c.url&&new URL(c.url,location.href).protocol==='https:'){
     if(session){say('Sal de VR para leer en el navegador');return}
     window.open(c.url,'_blank','noopener,noreferrer')
    }else say(c.texto||c.titulo)
   }])
  }
  return [...list,['Cerrar panel',cerrar]]
 }
 function title(){return focus==='consola'?'Puerta · '+port.modo:fichasA12[focus]?.nombre||''}
 function render(){
  panel.replaceChildren()
  if(!focus){panel.hidden=true;return}
  panel.hidden=false
  const heading=document.createElement('div')
  heading.textContent=title()+' · '+info
  panel.append(heading)
  for(const [text,fn] of choices()){
   const b=document.createElement('button');b.textContent=text;b.onclick=fn;panel.append(b)
  }
  if(contextoXR)drawMenu()
 }
 function wristRows(){return [[info||title(),()=>{}],...choices()]}
 function target(){
  if(cerca()&&ray.intersectObjects([door.leaf.parent,consoleModel].filter(Boolean),true).length)return ()=>mostrar('consola')
  if(session){
   const item=api.pick(ray)
   if(item)return ()=>mostrar(item.id)
  }
 }
 function update(time){
  if(port.modo!=='abierta'&&cerca(.43,.75)&&progress>.85)orden('abierta',true)
  const dt=Math.max(0,Math.min(.1,(time-last)/1000));last=time
  progress=T.MathUtils.clamp(progress+(port.modo==='abierta'?1:-1)*dt*1.6,0,1)
  door.leaf.position.x=progress*1.08
  door.leaf.visible=progress<1
  door.open=Number(progress>.96)
  if(focus==='consola'&&!cerca()||focus&&focus!=='consola'&&!api.reachable(focus))cerrar()
  button.hidden=!cerca()
 }
 const button=document.createElement('button')
 button.textContent='Consola · paso';button.onclick=()=>mostrar('consola')
 document.querySelector('#xrbar').append(button)
 const shortcut=document.createElement('button')
 shortcut.textContent='Ir a consola'
 shortcut.onclick=()=>{
  if(session)return
  visit(rooms.findIndex(a=>a[0]==='com'));rig.rotation.set(0,0,0);move(4.85,3.65)
  rig.updateMatrixWorld(true);cam.lookAt(6,1,3.15);mostrar('consola')
 }
 button.after(shortcut)
 if(new URLSearchParams(location.search).get('zona')==='comedor'&&!session){
  visit(rooms.findIndex(a=>a[0]==='com'));rig.rotation.set(0,0,0);move(5.04,5.97)
  rig.updateMatrixWorld(true);cam.lookAt(2.4,1,2.55)
 }
 api.onSelect=i=>{if(i&&!session)mostrar(i.id);else if(focus)cerrar()}
 api.refresh=render
 door.contextual=true
 render();update(performance.now())
 return {target,update,wristRows,mostrar,port,door,orden,api}
}

// A1. Coordenadas en metros. Las instancias registradas conservan el pivote inferior.
function objetosA1(zone,bounds,surfaces){
 const items=[],fixed=[],hands=[leftHand,otherHand],canvas=r.domElement
 const ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,1,0))
 const [xmin,xmax,zmin,zmax,ceiling]=bounds
 const key='senda.a1.1.'+zone
 let active=null,owner=null,selected=null
 const label=document.createElement('output')
 const store=document.createElement('button')
 store.textContent='Guardar en su sitio'
 store.hidden=true
 document.querySelector(lab?'aside':'#xrbar').append(label,store)
 const ring=new T.Mesh(new T.RingGeometry(.08,.088,32),new T.MeshBasicMaterial({color:0x5effcd,side:T.DoubleSide}))
 scene.add(ring);ring.rotation.x=-Math.PI/2;ring.visible=false
 const inside=(p,d=0)=>Number.isFinite(p.x+p.y+p.z)&&p.x>=xmin+d&&p.x<=xmax-d&&p.z>=zmin+d&&p.z<=zmax-d&&p.y>=-.2&&p.y<=ceiling
 function support(p,d,drop){
  let y=0
  for(const [a,b,c,e,h] of surfaces)
   if(p.x>a-d&&p.x<b+d&&p.z>c-d&&p.z<e+d){
    if(drop&&(p.x<a+d||p.x>b-d||p.z<c+d||p.z>e-d))return null
    y=Math.max(y,h)
   }
  return y
 }
 function persist(){
  try{localStorage.setItem(key,JSON.stringify(Object.fromEntries(items.map(i=>[i.id,i.object.position.toArray()]))))}
  catch{label.textContent='Sin guardado local'}
 }
 function place(i,p,drop){
  const {radius:d,height:h,object}=i
  if(!inside(p,d))return false
  const y=support(p,d,drop)
  if(y===null)return false
  const base=drop?y:Math.min(ceiling-h,Math.max(y,p.y))
  for(const b of fixed)if(base<b.max.y&&base+h>b.min.y&&p.x>b.min.x-d&&p.x<b.max.x+d&&p.z>b.min.z-d&&p.z<b.max.z+d)return false
  for(const j of items)if(j!==i){
   const q=j.object.position
   if(Math.hypot(p.x-q.x,p.z-q.z)<d+j.radius&&base<q.y+j.height&&base+h>q.y)return false
   // Reservar el hueco de retorno de cada objeto.
   if(Math.hypot(p.x-j.home.x,p.z-j.home.z)<d+j.radius)return false
  }
  object.position.set(p.x,base,p.z)
  return true
 }
 function selectItem(i){
  selected=i;store.hidden=!i
  label.textContent=i?' · '+i.text+' ':''
  api.onSelect?.(i)
 }
 function clear(a,b){
  if(!inside(a)||!inside(b))return false
  const line=new T.Line3(a,b)
  const probe=new T.Ray(a,b.clone().sub(a).normalize())
  for(const box of fixed){
   const hit=probe.intersectBox(box,new T.Vector3())
   if(hit&&a.distanceTo(hit)<line.distance()-.005)return false
  }
  for(const [x,X,z,Z,y] of surfaces){
   const box=new T.Box3(new T.Vector3(x,0,z),new T.Vector3(X,y-.002,Z))
   const hit=probe.intersectBox(box,new T.Vector3())
   if(hit&&a.distanceTo(hit)<line.distance()-.005)return false
  }
  return true
 }
 function take(i,who,p){
  if(!i||active||menuOpen||!inside(head())||head().distanceTo(i.object.position)>2.35||
     p.distanceTo(i.object.position)>.235)return false
  const center=i.object.position.clone();center.y+=i.height/2
  if(!clear(head(),center)||!clear(p,center))return false
  active=i;owner=who;selectItem(i)
  notify(i,'agarrar')
  return true
 }
 function release(who,recover=false){
  if(!active||owner!==who)return false
  if(recover||!place(active,active.object.position,true))active.object.position.copy(active.home)
  const i=active
  active=owner=null;persist();notify(i,recover?'recuperar':'depositar');api.refresh?.();return true
 }
 function notify(i,accion){
  window.dispatchEvent(new CustomEvent('senda:evento',{detail:{tipo:'interaccion',id:zone+'.'+i.id,accion,posicion:i.object.position.toArray()}}))
 }
 function reset(){
  active=owner=null
  for(const i of items)i.object.position.copy(i.home)
  selectItem(null);persist()
 }
 store.onclick=()=>{if(selected&&!active){selected.object.position.copy(selected.home);persist()}}
 function register(object,config){
  const i={id:object.name,text:object.name,home:object.position.clone(),...config,object}
  items.push(i)
  return i
 }
 function restore(){
  try{
   const data=JSON.parse(localStorage.getItem(key))
   for(const i of items){
    const a=data?.[i.id]
    if(Array.isArray(a)&&a.length===3&&a.every(Number.isFinite))place(i,new T.Vector3(...a),true)
   }
  }catch{}
 }
 function nearest(p){
  let best=null,dist=.235
  for(const i of items){
   const d=i.object.position.distanceTo(p)
   if(d<dist){dist=d;best=i}
  }
  return best
 }
 for(const [n,g] of hands.entries()){
  const source=r.xr.getController(n)
  source.addEventListener('squeezestart',()=>{
   if(!session||!g.visible)return
   const p=g.getWorldPosition(new T.Vector3())
   if(inside(p))take(nearest(p),g,p)
  })
  source.addEventListener('squeezeend',()=>release(g))
  source.addEventListener('disconnected',()=>release(g,true))
 }
 function recover(){release(owner,true)}
 r.xr.addEventListener('sessionend',recover)
 window.addEventListener('blur',recover)
 window.addEventListener('keydown',e=>{if(e.code==='KeyR')reset()})
 function project(e){
  const b=canvas.getBoundingClientRect()
  ray.setFromCamera({x:2*(e.clientX-b.left)/b.width-1,y:1-2*(e.clientY-b.top)/b.height},cam)
 }
 canvas.addEventListener('pointerdown',e=>{
  if(owner==='carry'){release(owner);e.stopImmediatePropagation();return}
  if(session||!e.isPrimary||e.button!==0||active||!inside(head()))return
  project(e)
  const hit=ray.intersectObjects(items.map(i=>i.object),true)[0]
  if(!hit){selectItem(null);return}
  const i=items.find(i=>i.object.getObjectById(hit.object.id))
  if(take(i,e.pointerId,i.object.position)){
   plane.constant=-i.object.position.y
   e.stopImmediatePropagation();canvas.setPointerCapture(e.pointerId)
  }
 },true)
 canvas.addEventListener('pointermove',e=>{
  if(owner!==e.pointerId&&owner!=='carry')return
  project(e)
  const p=ray.ray.intersectPlane(plane,new T.Vector3())
  if(p&&head().distanceTo(p)<2.35){p.y+=.12;place(active,p,false)}
  e.stopImmediatePropagation()
 },true)
 for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>{
  if(release(e.pointerId,event!=='pointerup'))e.stopImmediatePropagation()
 },true)
 function update(){
  if(active&&(!inside(head())||menuOpen||head().distanceTo(active.object.position)>2.5))recover()
  if(active&&typeof owner!=='number'&&owner!=='carry'){
   const p=owner.localToWorld(new T.Vector3(-.05,-.05,-.035))
   if(!owner.visible||!inside(p))recover()
   else place(active,p,false)
  }
  let focus=active
  if(!focus&&session)for(const g of hands)if(g.visible){
   focus=nearest(g.getWorldPosition(new T.Vector3()))
   if(focus)break
  }
  ring.visible=!!focus
  if(focus){ring.position.copy(focus.object.position);ring.position.y+=.004}
 }
 function reachable(id){
  const i=items.find(i=>i.id===id)
  return i&&inside(head())&&head().distanceTo(i.object.position)<2.35
 }
 function pick(ray){
  const h=ray.intersectObjects(items.map(i=>i.object),true)[0]
  return h&&items.find(i=>i.object.getObjectById(h.object.id)&&reachable(i.id)&&clear(head(),h.point))
 }
 function toggle(id){
  if(owner==='carry')return release(owner)
  const i=items.find(i=>i.id===id)
  if(i&&take(i,'carry',i.object.position))plane.constant=-i.object.position.y
 }
 function follow(){
  if(owner!=='carry')return
  const p=head().addScaledVector(cam.getWorldDirection(new T.Vector3()),1.2)
  place(active,p,false)
 }
 const api={register,restore,update,reset,reachable,pick,toggle,follow,cancelCarry:()=>release('carry',true),get active(){return active},block:o=>fixed.push(new T.Box3().setFromObject(o))}
 if(new URLSearchParams(location.search).has('test'))
  window.testA1={items,take,release,place,reset,head,cam,rig,nearest,update,hands,clear,get active(){return active}}
 return api
}
function manipulable(object,config){
 const api=objetosA1('lab',[-2.5,2.5,-1.52,1.52,2.66],config.surfaces)
 api.register(object,{...config,id:'taza_teseo',text:'Taza del Teseo · esmalte con emblema'})
 api.restore()
 return api
}
function iniciarComedor(objects){
 const api=objetosA1('comedor',[.1,5.9,.1,7.2,2.66],[
  [1.6,4,2.7,4.6,.78],[1.6,4,2.15,2.5,.45],[1.6,4,4.8,5.15,.45]])
 const specs={taza_teseo:[.078,.11,'Taza del Teseo · emblema de la nave'],
  vaso:[.046,.12,'Vaso del comedor'],termo:[.053,.285,'Termo del comedor']}
 for(const object of objects){
  if(!object)continue
  if(!Object.hasOwn(specs,object.name)){api.block(object);continue}
  const [radius,height,text]=specs[object.name]
  api.register(object,{radius,height,text})
 }
 api.restore()
 const mesa=document.createElement('button')
 mesa.textContent='Mesa · A1'
 mesa.onclick=()=>{
  if(session)return
  visit(rooms.findIndex(a=>a[0]==='com'))
  rig.rotation.set(0,0,0)
  move(1,3)
  rig.updateMatrixWorld(true)
  cam.lookAt(2,.8,3)
 }
 document.querySelector('#xrbar').append(mesa)
 return api
}

const T=THREE,{ren:r,scene,cam,ROOMS,FL,free,doorObjs,lights,inStair}=window.ship
const btn=document.querySelector('#xrbar button'),msg=document.querySelector('#xrbar span'),failures=[]
const rig=new T.Group()
scene.add(rig)
rig.add(cam)
r.xr.enabled=true
r.xr.setFramebufferScaleFactor(.75)
r.setPixelRatio(1)
cam.far=45
cam.updateProjectionMatrix()
const resize=()=>{cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()}
const mixer=null,light=()=>{}
let active=true,deck=0,index=0,held=false
function dispose(root){
 root.traverse(o=>{o.geometry?.dispose();for(const m of [].concat(o.material||[])){
 for(const t of Object.values(m))if(t?.isTexture)t.dispose()
 m.dispose()
 }})
}
const rooms=[...ROOMS,['han',14,'Hangar',0,18,1.6,30,7.3]]
rooms.push(['cab',0,'Cabina de Juanda · visita',0])
const menu=document.querySelector('#rooms')
rooms.forEach(a=>menu.add(new Option(a[2])))
function reset(){
 rig.position.set(0,0,0)
 rig.rotation.set(0,0,0)
 cam.position.set(0,1.74,0)
 cam.rotation.set(-.12,0,0,'YXZ')
 visit(index)
}

// El seguimiento físico también desplaza la cámara entre teletransportes.
const safe=new T.Vector3()
let anchor=false, firstPose=true
const originalMove=move, originalNavigate=navigate, originalHit=hit
move=function(x,z){
 originalMove(x,z)
 safe.set(x,deck,z)
 anchor=true
}
function clearPath(a,b){
 const length=Math.hypot(b.x-a.x,b.z-a.z)
 if(!Number.isFinite(length)||length>8)return false
 const steps=Math.max(1,Math.ceil(length/.045))
 const level=rooms[index][3]
 for(let i=1;i<=steps;i++){
  const x=a.x+(b.x-a.x)*i/steps,z=a.z+(b.z-a.z)*i/steps
  if(level===0&&habitat?.profile>=0&&habitat.robot&&Math.hypot(x-habitat.robot.position.x,z-habitat.robot.position.z)<.44)return false
  if(level===0&&Math.abs(x-5.68)<.45&&Math.abs(z-2.77)<.5)return false
  if(inStair(x,z)||!free(x,z,level))return false
  if(doorObjs.some(d=>d.lvl===level&&!d.open&&Math.hypot(x-d.x,z-d.z)<.34))return false
 }
 return true
}
hit=function(){
 const result=originalHit()
 return result&&clearPath(head(),point)?result:undefined
}
r.xr.addEventListener('sessionstart',()=>{firstPose=true})
navigate=function(){
 if(r.xr.isPresenting&&anchor&&rooms[index][0]!=='cab'){
  if(firstPose){
   originalMove(safe.x,safe.z)
   firstPose=false
  }else{
   const p=head()
   if(clearPath(safe,p))safe.copy(p)
   else originalMove(safe.x,safe.z)
  }
  rig.updateMatrixWorld(true)
 }
 originalNavigate()
}

const ray=new T.Raycaster(), point=new T.Vector3(), axis=new T.Vector3(0,1,0)
function head(){
 return cam.getWorldPosition(new T.Vector3())
}
function move(x,z){
 const p=head()
 rig.position.x+=x-p.x
 rig.position.z+=z-p.z
}
function turn(sign){
 const angle=sign*Number(document.querySelector("#comfort").value)*Math.PI/180
 const p=head()
 rig.rotateY(angle)
 rig.updateMatrixWorld(true)
 // En XR la cámara estéreo se actualiza al renderizar. Girar el origen alrededor de la cabeza.
 rig.position.sub(p).applyAxisAngle(axis,angle).add(p)
}
function visit(i){
 const chosen=(i+rooms.length)%rooms.length
 const [, ,name,l,a,b,c,d]=rooms[chosen]
 if(rooms[chosen][0]==='cab'){
 const eye=window.ship.MECHEYE.getWorldPosition(new T.Vector3())
 index=menu.selectedIndex=chosen
 rig.position.y+=eye.y-1.74-deck
 deck=eye.y-1.74
 rig.rotation.y=Math.PI/2
 cam.rotation.y=0
 move(eye.x,eye.z)
 rig.updateMatrixWorld(true)
 return
}
let best=Infinity,dest
 for(let x=a+.35;x<c-.3;x+=.22)for(let z=b+.35;z<d-.3;z+=.22){
 const cost=Math.hypot(x-(a+c)/2,z-(b+d)/2)
 if(cost<best&&!inStair(x,z)&&free(x,z,l)){best=cost;dest=[x,z]}
 }
 if(!dest){msg.textContent='Sin espacio libre en '+name;menu.selectedIndex=index;return}
 index=menu.selectedIndex=chosen
 rig.position.y+=FL[l]-deck
 deck=FL[l]
 move(...dest)
 rig.updateMatrixWorld(true)
}
menu.onchange=()=>visit(menu.selectedIndex)
function hit(){
 if(rooms[index][0]==='cab')return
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
const plate=new T.TextureLoader().load('img/tex/metal_plate_nor.jpg')
plate.wrapS=plate.wrapT=T.RepeatWrapping
plate.repeat.set(2,2)
const metal=window.ship.M
metal.wallW.normalMap=plate
metal.wallW.normalScale.set(.38,.38)
metal.wall.normalScale.set(.65,.65)
metal.floor.normalScale.set(.55,.55)
const fill=new T.PointLight(0x86caff,.46,4)
rig.add(fill)
fill.position.set(.5,2.1,.4)
let last=new T.Vector3(100,100,100)
function navigate(){
 let step=0
 if(session)for(const src of session.inputSources){
 const b=src.gamepad?.buttons
 if(src.handedness==='right'&&b?.[5]?.pressed)step=1
 if(src.handedness==='left'&&b?.[4]?.pressed)step=-1
 if(src.handedness==="left"&&b?.[5]?.pressed)step=2
 }
 if(step&&!held&&!menuOpen){
 if(step===2)changeDeck()
 else visit(index+step)
}
 held=!!step
 const p=head()
 if(last.distanceToSquared(p)<.04)return
 last.copy(p)
 doorObjs.forEach(d=>{
 if(d.contextual)return
 const open=d.lvl===rooms[index][3]&&Math.hypot(p.x-d.x,p.z-d.z)<1.9
 d.open=Number(open)
 d.leaf.visible=!open
 })
 const score=v=>v.position.distanceToSquared(p)+(p.x<18&&Math.abs(v.position.y-p.y)>2?80:0)
 lights.sort((a,b)=>score(a)-score(b))
 lights.forEach((v,i)=>v.visible=i<3)
}
reset()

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
 const action=contexto?.target();if(action)return action
 for(const link of links){
 if(link.sign.visible&&ray.intersectObject(link.sign).length)return link
 }
 return previousHit()
}


function select(target){
 if(typeof target==="function")return target()
 if(target==="floor"&&!tele.checked)return
 if(target?.spots)return climb(target)
 if(target==='light')light()
 if(target==='floor')move(point.x,point.z)
}
const controllers=[0,1].map(i=>{
 const c=r.xr.getController(i)
 rig.add(c)
 const line=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3(0,0,-1)]),new T.LineBasicMaterial({color:0x72efff}))
 c.add(line)
 const ring=new T.Mesh(new T.RingGeometry(.105,.13,24),new T.MeshBasicMaterial({color:0x72efff,side:T.DoubleSide}))
 ring.rotation.x=-Math.PI/2
 ring.visible=false
 scene.add(ring)
 function aim(){
 ray.ray.origin.setFromMatrixPosition(c.matrixWorld)
 ray.ray.direction.set(0,0,-1).transformDirection(c.matrixWorld)
 return wristHit()||hit()
 }
 c.addEventListener('select',()=>select(aim()))
 c.addEventListener('connected',e=>c.userData.side=e.data.handedness)
 return ()=>{
 const dest=session&&c.visible&&aim()
 ring.visible=tele.checked&&dest==='floor'
 if(ring.visible)ring.position.copy(point).setY(deck+.008)
 line.material.color.setHex(dest?.spots?0xffbe68:0x72efff)
 line.scale.z=dest?.spots?ray.ray.origin.distanceTo(dest.sign.position):ring.visible?ray.ray.origin.distanceTo(point):.45
 }
})
let session,latched=false,calibrate=false,buttonHeld=false
const heightSelect=document.querySelector('#height')
function adjustHeight(frame){
 if(!session||!frame||frame.session!==session)return
 const pressed=Array.from(session.inputSources).some(src=>
   src.handedness==='right'&&src.gamepad?.mapping==='xr-standard'&&src.gamepad.buttons[4]?.pressed)
 if(pressed&&!buttonHeld)calibrate=true
 buttonHeld=pressed
 if(!calibrate)return
 const pose=frame.getViewerPose(r.xr.getReferenceSpace())
 if(!pose)return
 const y=pose.transform.position.y
 const target=Number(heightSelect.value)
 rig.position.y=deck+(target?target-y:0)
 rig.updateMatrixWorld(true)
 calibrate=false
 msg.textContent='Altura inicial del visor '+y.toFixed(2)+' m'
}
function inputs(){
 controllers.forEach(update=>update())
 if(!session)return

}
let start
r.domElement.onpointerdown=e=>{if(!session){start=[e.clientX,e.clientY,cam.rotation.y,cam.rotation.x];r.domElement.setPointerCapture(e.pointerId)}}
r.domElement.onpointermove=e=>{
 if(start&&!session){
 cam.rotation.y=start[2]+(start[0]-e.clientX)*.004*entrada.gain("X")
 cam.rotation.x=T.MathUtils.clamp(start[3]+(start[1]-e.clientY)*.004*entrada.gain("Y"),-1.48,1.48)
 }}
r.domElement.onpointerup=e=>{
 if(start&&!session&&Math.hypot(start[0]-e.clientX,start[1]-e.clientY)<5){
 ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},cam)
 select(hit())
 }
 start=null
}
window.onkeydown=e=>{if(!session)({q:()=>turn(1),e:()=>turn(-1),l:light})[e.key.toLowerCase()]?.()}
async function detect(){
 try{
 const ok=await navigator.xr?.isSessionSupported('immersive-vr')
 btn.disabled=!ok
 if(!failures.length)msg.textContent=ok?'VR disponible':'Vista de escritorio · VR no disponible'
 }catch{msg.textContent='No se pudo consultar WebXR'}
}
detect()
btn.onclick=async()=>{
 if(session)return session.end()
 btn.disabled=true
 try{
 session=await navigator.xr.requestSession('immersive-vr',{requiredFeatures:['local-floor']})
 session.addEventListener('end',()=>{
 session=null
 reset()
 cam.matrixAutoUpdate=true
 latched=false
 btn.textContent='Entrar en VR'
 btn.disabled=false
 requestAnimationFrame(resize)
 },{once:true})
 reset()
 cam.position.setScalar(0)
 cam.rotation.set(0,0,0)
 calibrate=true
 buttonHeld=false
 await r.xr.setSession(session)
 btn.textContent='Salir de VR'
 }catch(e){
 await session?.end().catch(()=>{})
 msg.textContent='VR · '+e.name
 }finally{btn.disabled=false}
}
function changeDeck(){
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

const lab=false
const $=id=>document.getElementById(id)
const comfort=$('comfort'),tele=$('tele')
comfort.add(new Option('Continuo','-1'))
const config='senda.piloto.1'
try{
 const saved=JSON.parse(localStorage.getItem(config))
 if(saved){
 comfort.value=saved.turn
 heightSelect.value=saved.height
 tele.checked=saved.tele
 }
}catch{}
function save(){
 try{localStorage.setItem(config,JSON.stringify({turn:comfort.value,height:heightSelect.value,tele:tele.checked}))}catch{}
 calibrate=true
 drawMenu()
}
for(const el of [comfort,tele,heightSelect])el.addEventListener('change',save)
function cycle(el){el.selectedIndex=(el.selectedIndex+1)%el.options.length;save()}
const leftHand=r.xr.getControllerGrip(0),otherHand=r.xr.getControllerGrip(1)
for(const hand of [leftHand,otherHand]){
 rig.add(hand)
 hand.addEventListener('connected',e=>hand.userData.side=e.data.handedness)
}
const pad=document.createElement('canvas')
pad.width=512;pad.height=768
const ink=pad.getContext('2d'),textureMenu=new T.CanvasTexture(pad)
const wrist=new T.Mesh(new T.PlaneGeometry(.31,.465),new T.MeshBasicMaterial({map:textureMenu,side:T.DoubleSide,depthTest:false,depthWrite:false}))
wrist.renderOrder=9998
scene.add(wrist)
wrist.visible=false
let menuOpen=false,pressed=false,before=0,mapOpen=false
let contextoXR=false,audioMenu=false,extraMenu=false
function actions(){
 if(contextoXR)return contexto.wristRows()
 if(audioMenu)return audioA5.rows()
 if(extraMenu)return [['Audio',()=>{audioA5.start();audioMenu=true}],[habitat.follow.textContent,()=>habitat.follow.click()],['Métricas',()=>$('stats').click()],['Volver',()=>{extraMenu=false}]]
 return [
 ['Giro · '+comfort.selectedOptions[0].text,()=>cycle(comfort)],
 [heightSelect.value==='0'?'De pie · real':'Sentado · '+heightSelect.value+' m',()=>cycle(heightSelect)],
 ['Salto · '+(tele.checked?'sí':'no'),()=>{tele.checked=!tele.checked;save()}],
 ...(lab?['mode','env','clip'].map(id=>[$(id).textContent,()=>$(id).click()]):[
 ['Mapa · '+rooms[index][2],()=>{mapOpen=true}],
 ['Cambiar cubierta',changeDeck],
 ['Luz · '+$('ambiente').selectedOptions[0].text,()=>{const el=$('ambiente');el.selectedIndex=(el.selectedIndex+1)%5;el.onchange()}]]),
 ['Audio · Luis · métricas',()=>{extraMenu=true}],
 ['Cerrar menú',()=>setMenu(false)],
 ['Salir de VR',()=>session?.end()]
 ]
}
function drawMenu(){
 ink.fillStyle='#102330';ink.fillRect(0,0,512,768)
 ink.font='bold 30px sans-serif'
 if(mapOpen){
  const p=head()
  ink.fillStyle='#ffcb86'
  ink.fillText(deck?'Cubierta superior':'Cubierta inferior',20,48)
  ink.strokeStyle='#9af5e2'
  for(const [,n,,l,x,z,u,v] of rooms){
   if(FL[l]!==deck||x===undefined)continue
   ink.strokeRect(26+z*60,78+x*18,(v-z)*60,(u-x)*18)
   if(n)ink.fillText(String(n),28+z*60,108+x*18)
  }
  ink.fillStyle='#ff775a';ink.beginPath();ink.arc(26+p.z*60,78+p.x*18,10,0,Math.PI*2);ink.fill()
  ink.fillText('Gatillo · volver',20,740)
  textureMenu.needsUpdate=true
  return
 }
 actions().forEach(([name],i)=>{
 ink.fillStyle=i===8?'#ffc18a':'#a4f3e7'
 ink.fillText(name,22,54+i*768/9,470)
 ink.fillRect(20,79+i*768/9,470,1)
 })
 textureMenu.needsUpdate=true
}
function setMenu(v){if(!v)contextoXR=audioMenu=extraMenu=false;menuOpen=v;mapOpen=false;wrist.visible=v;drawMenu()}
$('options').onclick=()=>{cycle(comfort)}
$('options').textContent='Cambiar giro'
function wristHit(){
 if(!menuOpen)return
 if(mapOpen)return ()=>{mapOpen=false;drawMenu()}
 const h=ray.intersectObject(wrist)[0]
 if(!h)return ()=>{}
 const action=actions()[Math.min(8,Math.floor((1-h.uv.y)*9))]?.[1]||(()=>{})
 return ()=>{action();drawMenu()}
}
r.xr.addEventListener('sessionend',()=>setMenu(false))
const keys=new Set()
window.addEventListener('keydown',e=>{if(!e.target.matches('input,select'))keys.add(e.code)})
window.addEventListener('keyup',e=>keys.delete(e.code))
window.addEventListener('blur',()=>keys.clear())
const stick=v=>entrada.axis(v)
const dir=new T.Vector3(),right=new T.Vector3(),up=new T.Vector3(0,1,0)
function drive(time){
 const dt=Math.max(0,Math.min(.05,(time-before)/1000))
 before=time
 let x=Number(keys.has('KeyD'))-Number(keys.has('KeyA')),z=Number(keys.has('KeyW'))-Number(keys.has('KeyS')),yaw=0,push=false
 const axes=entrada.tick(dt)
 x+=axes[0]+Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft'))
 z+=axes[1]+Number(keys.has('ArrowUp'))-Number(keys.has('ArrowDown'))
 if(session)for(const src of session.inputSources){
 const g=src.gamepad
 if(!g)continue
 if(src.handedness==='left'){x=stick(g.axes[2]||0);z=-stick(g.axes[3]||0)}
 if(src.handedness==='right'){yaw=stick(g.axes[2]||0)*Math.sign(entrada.gain("X"));push=g.buttons[3]?.pressed}
 }
 if(push&&!pressed)setMenu(!menuOpen)
 pressed=push
 if(menuOpen){
 const hand=[leftHand,otherHand].find(h=>h.visible&&h.userData.side==='left')
 if(hand)(entrada.brace||hand).getWorldPosition(wrist.position)
 else wrist.position.copy(head()).addScaledVector(cam.getWorldDirection(dir),.7)
 wrist.position.y+=.19;wrist.scale.setScalar(.68)
 wrist.lookAt(head());wrist.updateMatrixWorld()
 return
 }
 if(comfort.value==='-1'&&yaw){
 const p=head(),angle=-yaw*dt*.87*Math.abs(entrada.gain("X"))
 rig.rotateY(angle);rig.position.sub(p).applyAxisAngle(up,angle).add(p)
 rig.updateMatrixWorld(true)
 }else if(Number(comfort.value)>0){
 if(Math.abs(yaw)<.3)latched=false
 if(!latched&&Math.abs(yaw)>.7){turn(-Math.sign(yaw));latched=true}
 }
 if(!(x||z)||(!lab&&rooms[index][0]==='cab'))return
 cam.getWorldDirection(dir);dir.y=0;dir.normalize()
 right.crossVectors(dir,up)
 dir.multiplyScalar(z).addScaledVector(right,x).clampLength(0,1).multiplyScalar(dt*1.35)
 const p=head()
 for(const k of ['x','z']){
 const next=p.clone();next[k]+=dir[k]
 if(lab?Math.abs(next.x)<2.13&&next.z>-.22&&next.z<1.17:clearPath(p,next))p.copy(next)
 }
 move(p.x,p.z);rig.updateMatrixWorld(true)
}


let comedorA1,contexto
function conectarMesa(){window.vajillaA1?.then(async objects=>{
 comedorA1=iniciarComedor(objects)
 const door=doorObjs.find(d=>d.lvl===0&&d.x===6&&d.z===3.65)
 if(!door)return
 const model=await SENDA_PROPS.poner('nave','consola',5.68,0,2.77,-Math.PI/2,{par:scene})
 contexto=conectarContexto(comedorA1,door,model)
 if(location.search.includes('test'))window.testContexto={...contexto,clearPath}
})}
if(window.vajillaA1)conectarMesa()
else window.addEventListener('load',conectarMesa,{once:true})
const habitat=estancias(),entrada=entradaUniversal(),audioA5=ambienteNave(),zonas=zonasVisita()
if(new URLSearchParams(location.search).has('test'))window.testA3={habitat,entrada,r,scene,cam,rig,visit,rooms,move,zonas,audioA5}
const clock=new T.Clock()
r.setAnimationLoop((time,frame)=>{
 adjustHeight(frame)
 mixer?.update(Math.min(clock.getDelta(),.06))
 navigate()
 showLinks()
 drive(time)
 habitat.update(time)
 zonas.update()
 audioA5.update(time)
 comedorA1?.update()
 contexto?.update(time)
 inputs()
 r.render(scene,cam)
 sample(time)
})
window.addEventListener('pagehide',e=>{
 if(e.persisted)return
 active=false
 session?.end()
 r.setAnimationLoop(null)
 mixer?.stopAllAction()
 dispose(scene)
 r.dispose()
})
