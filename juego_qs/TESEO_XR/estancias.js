// Las recetas y el shader aged se importan de arte.js en el generador del piloto.
function estancias(){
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
 let inflight,prepared=false,failed=false
 function prepare(){
 if(inflight)return inflight
 inflight=Promise.allSettled([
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
  path.loadAsync('a3/luis.glb').then(async ({scene:s,animations})=>{
   const perch=await window.SENDA_PROPS?.poner('nave','caja_metal',4.35,0,1.02,0,{par:group}).catch(()=>null)
   if(perch)perch.scale.set(.6,.345,.46)
   robot=s;clips=animations
   const box=new T.Box3().setFromObject(s)
   robot.position.set(4.35,-box.min.y,1.52);robot.rotation.y=.07
   robot.traverse(o=>{if(o.isMesh){
    o.material=aged(o.material);o.material.envMap=probe.texture;o.castShadow=o.receiveShadow=true
   }})
   group.add(robot);foot=contact(4.35,0,1.52,.88,.62)
   mix=new T.AnimationMixer(robot);routine=rutinaComedor({robot,mix,clips,perch});follow.disabled=false
  })
 ]).then(results=>{
  failed=results.some(v=>v.status==='rejected')
  prepared=true
  if(failed)console.warn('Comedor disponible con equipamiento básico')
 })
 return inflight
 }
 function update(t){
  const p=head()
  if(deck===0&&p.x<10||deck===FL[1]&&p.x<5)prepare()
  const near=p.x<6.2&&deck===0||p.x>=3.9&&p.x<18.1&&p.z>2.9&&p.z<4.4
  if(near!==zone){zone=near;apply(zone?chosen:-1)}
  if(profile>=0){
   corridor.position.set(Math.max(6.7,Math.min(17,Math.round(p.x/3)*3)),deck+2.25,3.64)
   r.shadowMap.enabled=!session&&p.x<7
   for(const [o,q] of contacts)q.position.copy(o.position).y+=.005
  }
   if(mix){
    const dt=Math.min(.09,(t-time)/1000)
    if(mix.timeScale)routine.tick(dt,p)
    foot.position.x=robot.position.x;foot.position.z=robot.position.z
    mix.update(dt)
    for(const m of variants.values())if(m.name==='ojos')m.emissiveIntensity=.9+.1*Math.sin(t*.002)
   }
  time=t
 }
 choose(0)
 return {choose,update,prepare,get ready(){return prepare()},get prepared(){return prepared},get failed(){return failed},follow,get routine(){return routine},get clips(){return clips},get perch(){return group.getObjectByName('caja_metal')},get robot(){return robot},get profile(){return profile},get count(){return changed.length},get mix(){return mix}}
}
