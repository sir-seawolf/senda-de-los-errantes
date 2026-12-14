const presets=[
 ['Normal',0xffb36d,2.1,0x68bcff,1.3,.52,.034],
 ['Nocturno',0xff904d,.7,0x5495ff,.95,.23,.06],
 ['Emergencia',0xff3926,2.55,0xff9834,.56,.27,.078],
 ['Combate',0xff8138,2.25,0x36dbff,1.9,.45,.045]]
const masters={
 acero_pulido:[0xb6b8af,.88,.29],junta_goma:[0x302f2b,.01,.88],
 carcasa_marfil:[0xb6a789,.09,.63],metal_expuesto:[0x96948d,.77,.44],
 mecanica:[0x434851,.68,.57],marcas_rojas:[0xbc4e2c,.32,.6],oxido:[0x9b4421,.14,.86]}
const params=new URLSearchParams(location.search)
let mode=Number(params.get('v')||0),env=Number(params.get('l')||0),clip=params.get('clip')||'idle'
let ready=false,close=false,measureOn=false,framesLab=[],previous=0
const originals=new Map(),variants=new Map(),hemi=scene.children.find(o=>o.isHemisphereLight)
const originalSteel=steel.clone(),oldStrip=strip.color.clone()
const extras=new T.Group()
scene.add(extras)
const keyLight=new T.SpotLight(0xffbf86,2.7,6,.94,.46,1.3)
keyLight.position.set(-.34,2.43,.34)
keyLight.target.position.set(.35,.68,-.91)
keyLight.castShadow=true
keyLight.shadow.mapSize.set(1024,1024)
keyLight.shadow.camera.near=.12
keyLight.shadow.camera.far=6
keyLight.shadow.normalBias=.002
keyLight.shadow.bias=-.00015
extras.add(keyLight,keyLight.target)
r.shadowMap.type=T.PCFSoftShadowMap
function repairCup(){
 const cup=scene.getObjectByName('taza_teseo')
 if(!cup)return
 let badge
 cup.traverse(o=>{
  if(o.isMesh){
   if(o.material.map)badge=o.material
   o.visible=false
  }
 })
 const body=new T.Group()
 body.position.set(.36,.925,-.9)
 scene.add(body)
 const enamel=new T.MeshStandardMaterial({color:0xaba395,roughness:.54,envMapIntensity:.22,side:T.DoubleSide})
 const profile=[[0,0],[.033,0],[.036,.003],[.044,.096],[.043,.099],[.041,.1],[.039,.098],[.031,.01],[0,.01]]
 body.add(new T.Mesh(new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),40),enamel))
 const curve=new T.CatmullRomCurve3([[.039,.08],[.063,.081],[.072,.068],[.069,.046],[.054,.031],[.036,.026]].map(p=>new T.Vector3(...p,0)))
 body.add(new T.Mesh(new T.TubeGeometry(curve,24,.005,8,false),enamel))
 if(badge){
  const logo=new T.Mesh(new T.CircleGeometry(.019,24),badge)
  logo.position.set(0,.052,.041);logo.rotation.x=.085
  body.add(logo)
 }
 cupControl=manipulable(body,{home:body.position.clone(),radius:.074,height:.1,
 surfaces:[[-.975,.975,-1.44,-.62,.925],[-.75,-.21,-1.14,-.96,1.42],[1.7,2.3,-1.3,-.7,1.2],[-1.7,-1.14,-1.36,-.94,1.2],[-2.49,-1.81,-1.38,-1,1.85]]})
 document.querySelector('#recover').onclick=cupControl.reset
 document.querySelector('#grasp').onclick=e=>{closed=!closed;e.target.textContent=closed?'Abrir mano':'Cerrar mano'}
}
const reflection=new T.Scene()
reflection.background=new T.Color(0x243243)
for(const side of [-1,1]){
 const m=new T.Mesh(new T.PlaneGeometry(3,2),new T.MeshBasicMaterial({color:side>0?0x99ceff:0xffcd86,side:T.DoubleSide}))
 m.position.set(side*2,1,-1);m.lookAt(0,0,0);reflection.add(m)
}
const pm=new T.PMREMGenerator(r),probe=pm.fromScene(reflection,.06)
pm.dispose()
const plate=new T.TextureLoader().load('img/tex/metal_plate_diff.jpg')
plate.encoding=T.sRGBEncoding
const normal=new T.TextureLoader().load('img/tex/metal_plate_nor.jpg')
const shadow=document.createElement('canvas')
shadow.width=shadow.height=128
const ctx=shadow.getContext('2d'),gradient=ctx.createRadialGradient(64,64,1,64,64,64)
gradient.addColorStop(0,'rgba(0,0,0,.8)');gradient.addColorStop(1,'rgba(0,0,0,0)')
ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128)
const shade=new T.MeshBasicMaterial({map:new T.CanvasTexture(shadow),transparent:true,depthWrite:false})
for(const [x,z,w,h] of [[1.29,-.68,.78,.62],[0,-1.03,2.8,1.22],[-1.42,-1.15,.84,.68]]){
 const q=new T.Mesh(new T.PlaneGeometry(w,h),shade)
 q.rotation.x=-Math.PI/2;q.position.set(x,.004,z);extras.add(q)
}
const motes=[]
for(let i=1;i<90;i++)motes.push(i*1.791%5-2.5,i*.77%2.6,i*.473%3-1.5)
const dust=new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(motes,3)),new T.PointsMaterial({color:0xffdfad,size:.006,transparent:true,opacity:.32,depthWrite:false}))
extras.add(dust)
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
function apply(){
 const enhanced=mode>0
 for(const [o,m] of originals)o.material=enhanced?aged(m):m
 const rich=mode>=2
 const [name,warm,a,cool,b,h,fog]=presets[env]
 steel.copy(originalSteel)
 if(rich){steel.map=plate;steel.normalMap=mode===3?null:normal;steel.normalScale.set(.35,.35);steel.color.setHex(0x839fb3)}
 steel.needsUpdate=true;plate.wrapS=plate.wrapT=normal.wrapS=normal.wrapT=T.RepeatWrapping;plate.repeat.set(5,3);normal.repeat.set(5,3)
 scene.environment=rich?probe.texture:null
 scene.fog=rich?new T.FogExp2(cool,fog):null
 extras.visible=rich;dust.visible=mode===2
 r.shadowMap.enabled=rich
 keyLight.position.set(-1.12,2.31,.45)
 keyLight.color.setHex(warm);keyLight.intensity=a*1.32
 keyLight.castShadow=mode===2
 lamp.color.setHex(rich?warm:0xffac60);lamp.intensity=rich?a*.15:1.9;lamp.visible=true
 cold.color.setHex(rich?cool:0x84cdff);cold.intensity=rich?b:1.25
 hemi.intensity=rich?h*.49:.86
 strip.color.copy(oldStrip);if(rich)strip.color.setHex(warm)
 $('mode').textContent=['A · Original','B · Luis PBR','C · Taller PBR','D · Quest'][$('modeIndex')?.value||mode]
 $('env').textContent=name
 framesLab=[];previous=0
}
function play(){
 mixer.stopAllAction()
 mixer.clipAction(clips.find(c=>c.name===clip)).reset().play()
 $('clip').textContent=clip
}
function zoom(){
 close=!close
 if(session)return
 if(close){rig.position.set(.66,0,.14);cam.position.set(0,.84,.105);cam.rotation.set(-.21,-.59,0,'YXZ')}
 else reset()
}
const meter=document.createElement('canvas')
meter.width=768;meter.height=86
const readout=new T.Mesh(new T.PlaneGeometry(.8,.09),new T.MeshBasicMaterial({map:new T.CanvasTexture(meter),depthTest:false}))
readout.position.set(0,-.3,-1.2);readout.renderOrder=9999;readout.visible=false;cam.add(readout)
function measure(time){
 if(!ready)return
 if(dust.visible)dust.position.y=.045*Math.sin(time*.0006)
 if(!measureOn)return
 if(previous)framesLab.push(time-previous)
 previous=time
 const total=framesLab.reduce((a,b)=>a+b,0)
 if(total<1000)return
 const ms=total/framesLab.length,p95=framesLab.sort((a,b)=>a-b)[Math.ceil(.95*framesLab.length)-1]
 framesLab=[]
 const {render:m,memory:n}=r.info
 const label=[mode+' / '+env+' · '+(1000/ms).toFixed(1)+' FPS · '+ms.toFixed(1)+' ms · p95 '+p95.toFixed(1),m.calls+' llamadas · '+m.triangles+' tris · '+n.textures+' tex · '+n.geometries+' geo']
 document.querySelector('output').textContent=label.join(' · ')
 const c=meter.getContext('2d');c.fillStyle='#061521';c.fillRect(0,0,768,86);c.font='25px monospace';c.fillStyle='#abffe8'
 label.forEach((s,i)=>c.fillText(s,10,32+i*38,745))
 readout.material.map.needsUpdate=true;readout.visible=!!session
}
actor.then(()=>{
 if(!robot)return
 repairCup()
 scene.traverse(o=>{
  if(o.isMesh&&o.material!==shade&&!o.material.transparent){
   o.castShadow=o!==floor&&(o.geometry!==unit||o.position.y<2)
   o.receiveShadow=true
  }
 })
 floor.castShadow=false
 robot.traverse(o=>{if(o.isMesh)originals.set(o,o.material)})
 $('mode').onclick=()=>{mode=(mode+1)%4;apply()}
 $('env').onclick=()=>{mode=Math.max(mode,2);env=(env+1)%4;apply()}
 $('clip').onclick=()=>{clip=clip==='idle'?'walk':clip==='walk'?'sit':'idle';play()}
 $('closeup').onclick=zoom
 $('stats').onclick=()=>{measureOn=!measureOn;readout.visible=false;previous=0;framesLab=[];document.querySelector('output').textContent=''}
 play();apply();ready=true
 if(params.has('foto')){zoom();document.body.classList.add('clean');mixer.setTime(.34);mixer.timeScale=0}
 if(params.has('dorso'))robot.rotation.y+=Math.PI
 if(params.has('cara')){rig.position.set(.9,0,-.18);cam.position.set(0,1.04,0);cam.lookAt(1.29,.99,-.68)}
 if(params.has('sala')){document.body.classList.add('clean');cam.rotation.set(-.37,-.11,0,'YXZ')}
 if(params.has('taza')){rig.position.set(.42,0,-.61);cam.position.set(0,1.12,0);cam.rotation.set(-.44,.15,0,'YXZ');document.body.classList.add('clean')}
 if(params.has('test')){
  for(const c of clips){
   mixer.stopAllAction();mixer.clipAction(c).play()
   for(const f of [.12,.5,.88]){
    mixer.setTime(c.duration*f);robot.updateMatrixWorld(true)
    robot.traverse(o=>{if(!o.matrixWorld.elements.every(Number.isFinite))throw Error(c.name)})
   }
  }
  console.log('LAB READY clips',clips.map(c=>c.name).join(','))
  play();mixer.timeScale=1;mixer.setTime(.34)
  if(params.has('foto'))mixer.timeScale=0
  actuate(0)
  $('stats').click()
  r.render(scene, cam)
  console.log('LAB READY',mode,env,clip,originals.size,variants.size,r.info.render.calls,r.info.render.triangles)
 }
})
window.addEventListener('pagehide',e=>{if(!e.persisted){probe.dispose();dispose(reflection);for(const m of [...variants.values(),...originals.values()])m.dispose();plate.dispose();normal.dispose()}})
