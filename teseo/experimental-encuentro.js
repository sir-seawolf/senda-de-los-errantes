// Simulación local. Nunca escribe en el marcador ni cambia datos de campaña.
export function encuentro({scene,ship,S,sound,mode='simulacion'}){
 if(mode!=='simulacion')throw Error('Modalidad sin validar')
 const T=THREE,AY=new T.Vector3(0,1,0),CZ=true,SHM=null,dmgE={style:{}}
 const WORLD=new T.Group(),PB=new T.Group(),arena=new T.Group()
 const origin=ship.position.clone(),orientation=ship.quaternion.clone()
 const shipP=new T.Vector3(),toLocal=v=>v,updWorld=()=>{},hudDraw=()=>{}
 const sfx=sound
 let CB,result='',disposed=false
 function finishRound(ok){result=ok?'Zona despejada':'Fin de la ronda'}
 let SEED=7; const rnd=()=>{ SEED=(SEED*16807)%2147483647; return SEED/2147483647; };
const GOLD=S(0xd8b04a,0.9,0.28,{emissive:0x4a3408}), GLOW=new THREE.MeshBasicMaterial({color:0xffe9a0}), RED=new THREE.MeshBasicMaterial({color:0xff3a20}), ROCK=S(0x5b544c,0.1,0.95,{flatShading:true});

function mkDrone(){ const g=new THREE.Group(), a=(geo,m,x,y,z)=>{ const o=new THREE.Mesh(geo,m); o.position.set(x,y,z); g.add(o); return o; };
  a(new THREE.SphereGeometry(0.9,14,10),M.dark,0,0,0); const r=a(new THREE.TorusGeometry(1.25,0.12,8,20),M.steel,0,0,0); r.rotation.x=Math.PI/2;
  [[1,0],[-1,0],[0,1],[0,-1]].forEach(([x,z])=>{ a(new THREE.BoxGeometry(x?1.4:0.18,0.16,z?1.4:0.18),M.frame,x*1.6,0,z*1.6); a(new THREE.CylinderGeometry(0.5,0.5,0.06,12),M.steel,x*2.3,0.15,z*2.3); });
  a(new THREE.SphereGeometry(0.32,10,8),RED,0,0,0.8); return g; }
function mkAngel(){ const g=new THREE.Group(), a=(geo,m,x,y,z)=>{ const o=new THREE.Mesh(geo,m); o.position.set(x,y,z); g.add(o); return o; };
  a(new THREE.CylinderGeometry(0.32,0.22,1.5,10),GOLD,0,0,0); a(new THREE.SphereGeometry(0.24,10,8),GOLD,0,0.95,0); a(new THREE.TorusGeometry(0.3,0.03,6,16),GLOW,0,1.3,0).rotation.x=Math.PI/2;
  [1,-1].forEach(sg=>{ const w=a(new THREE.BoxGeometry(0.06,0.9,2.4),GOLD,0,0.4,sg*1.3); w.rotation.x=sg*0.5; a(new THREE.BoxGeometry(0.04,0.12,2.2),GLOW,0.04,0.65,sg*1.35).rotation.x=sg*0.5; });
  a(new THREE.ConeGeometry(0.22,0.9,8),GLOW,0,-1.1,0).rotation.x=Math.PI; g.scale.setScalar(1.4); return g; }
function mkArc(){ const g=new THREE.Group(), a=(geo,m,x,y,z,rz)=>{ const o=new THREE.Mesh(geo,m); o.position.set(x,y,z); o.rotation.z=rz||0; g.add(o); return o; };
  a(new THREE.CylinderGeometry(10,26,170,8),GOLD,0,0,0,Math.PI/2); a(new THREE.ConeGeometry(10,60,8),GOLD,-115,0,0,Math.PI/2);
  for(let k=0;k<5;k++){ const x=-50+k*28; a(new THREE.ConeGeometry(3,26+k*4,6),GOLD,x,18+k*1.5,0); a(new THREE.TorusGeometry(20+k*1.2,1.2,6,28),GOLD,x,0,0).rotation.y=Math.PI/2; }
  [1,-1].forEach(sg=>{ const w=a(new THREE.BoxGeometry(90,3,60),GOLD,30,0,sg*40); w.rotation.x=sg*0.25; a(new THREE.BoxGeometry(80,0.8,2),GLOW,30,2,sg*62).rotation.x=sg*0.25; });
  a(new THREE.BoxGeometry(2,6,40),GLOW,-20,0,0); a(new THREE.CircleGeometry(14,8),GLOW,86,0,0).rotation.y=Math.PI/2; return g; }
function boom(p,sz,col){ const m=new THREE.Mesh(new THREE.SphereGeometry(1,12,8),new THREE.MeshBasicMaterial({color:col||0xffa040,transparent:true,opacity:0.9})); m.position.copy(p); WORLD.add(m); CB.fx.push({m,t:0,sz}); }

function begin(){CB={en:[],bolts:[],shots:[],fx:[],sh:100,hp:100,kd:0,ka:0,nd:8,na:3,over:false,t:0}; CB.shM=CZ?100:320; CB.hpM=CZ?100:260; CB.sh=CB.shM; CB.hp=CB.hpM; /* el Teseo aguanta mucho más que el caza, y su escudo se recarga si deja de recibir (Miguel, 7-dic) */
  SEED=4242; for(let i=0;i<110;i++){ const r=55+rnd()*480, th=rnd()*6.283, ph=(rnd()-0.5)*1.6, m=new THREE.Mesh(new THREE.DodecahedronGeometry(1.5+rnd()*rnd()*12,0),ROCK); m.position.set(-Math.cos(th)*Math.cos(ph)*r,Math.sin(ph)*r*0.5,Math.sin(th)*Math.cos(ph)*r); m.rotation.set(rnd()*3,rnd()*3,0); WORLD.add(m); }
  const arc=mkArc(); arc.position.set(-620,70,-180); arc.rotation.y=0.5; WORLD.add(arc); const al=new THREE.PointLight(0xffd27a,1.2,500,1); al.position.set(-560,90,-150); WORLD.add(al);
  for(let i=0;i<CB.nd;i++){ const m=mkDrone(); m.position.set(-90-rnd()*160,(rnd()-0.5)*60,(rnd()-0.5)*160); WORLD.add(m); CB.en.push({m,k:'d',hp:2,cd:2+rnd()*4,ph:rnd()*6}); }
  for(let i=0;i<CB.na;i++){ const m=mkAngel(); m.position.set(-420-rnd()*60,40+rnd()*30,-120+i*40); WORLD.add(m); CB.en.push({m,k:'a',hp:4,cd:4+rnd()*3,ph:rnd()*6}); }
  hudDraw(); }

function hitEnemy(e){ e.hp--; boom(e.m.position,e.hp>0?1.5:(e.k==='d'?7:9),e.hp>0?0xfff0c0:(e.k==='d'?0xff8030:0xffe080));
  if(e.hp<=0){ sfx('boom',{big:e.k!=='d'}); WORLD.remove(e.m); CB.en=CB.en.filter(q=>q!==e); if(e.k==='d') CB.kd++; else CB.ka++; if(!CB.en.length){ CB.over=true; finishRound(true,'Zona despejada: ni un dron ni una arcanita a la vista.'); return; } } hudDraw(); }
const SHOTG=new THREE.CylinderGeometry(0.32,0.32,12,6), FLASHG=new THREE.SphereGeometry(1,10,8);
function spawnShot(o,d,col){ if(!CB||CB.over) return; const Mi=WORLD.matrix.clone().invert(), p=o.clone().applyMatrix4(Mi), v=d.clone().transformDirection(Mi);
  const m=new THREE.Mesh(SHOTG,new THREE.MeshBasicMaterial({color:col})); m.position.copy(p); m.quaternion.setFromUnitVectors(AY,v); WORLD.add(m); CB.shots.push({m,v,t:2.2});
  const f=new THREE.Mesh(FLASHG,new THREE.MeshBasicMaterial({color:0xfff0c0,transparent:true,opacity:0.9})); f.position.copy(o); f.scale.setScalar(CZ?0.4:0.9); f.userData.t=0.08; PB.add(f); }
let pcool=0;

function cbUpdate(dt){ if(!CB) return; CB.t+=dt; pcool=Math.max(0,pcool-dt); updWorld();
  PB.children.slice().forEach(m=>{ m.userData.t-=dt; if(m.userData.t<=0) PB.remove(m); });
  CB.fx=CB.fx.filter(f=>{ f.t+=dt; const k=f.t/0.6; f.m.scale.setScalar(f.sz*(0.3+k)); f.m.material.opacity=0.9*(1-k); if(k>=1){ WORLD.remove(f.m); return false; } return true; });
  if(SHM) SHM.opacity=Math.max(0.05,SHM.opacity-dt*0.4);
  if(!CZ&&!CB.over&&CB.sh<CB.shM&&CB.t-(CB.lh||0)>3){ CB.sh=Math.min(CB.shM,CB.sh+dt*8); if(Math.random()<dt*2) hudDraw(); } CB.shots=CB.shots.filter(q=>{ q.t-=dt; q.m.position.addScaledVector(q.v,230*dt); const e=CB.en.find(e=>e.m.position.distanceTo(q.m.position)<(e.k==='d'?4.2:4.6)); if(e||q.t<=0){ WORLD.remove(q.m); if(e) hitEnemy(e); return false; } return true; });
  const tmp=new THREE.Vector3();
  CB.en.forEach(e=>{ const to=tmp.copy(shipP).sub(e.m.position), d=to.length(); to.normalize();
    if(e.k==='d'){ const side=new THREE.Vector3().crossVectors(to,AY).normalize(); const v=d>70?to.clone().multiplyScalar(24):side.multiplyScalar(13).add(to.clone().multiplyScalar((d-45)*0.35)); e.m.position.addScaledVector(v,dt); e.m.lookAt(shipP); e.m.children[1].rotation.z+=dt*3; }
    else { e.ph+=dt; const tg=shipP.clone().add(new THREE.Vector3(Math.sin(e.ph*0.7)*60,Math.cos(e.ph*0.9)*28,Math.cos(e.ph*0.6)*60)); const v=tg.sub(e.m.position); const L=v.length(); if(L>1){ v.multiplyScalar(Math.min(40,L*1.5)/L); e.m.position.addScaledVector(v,dt); e.m.lookAt(e.m.position.clone().add(v)); e.m.rotateX(Math.PI/2); } }
    e.cd-=dt; if(e.cd<=0&&d<170&&!CB.over){ e.cd=(e.k==='d'?3.5:2.2)+Math.random()*2.5; const b=new THREE.Mesh(new THREE.SphereGeometry(e.k==='d'?0.5:0.6,8,6),e.k==='d'?RED:GLOW); b.position.copy(e.m.position); WORLD.add(b); CB.bolts.push({m:b,v:to.clone().multiplyScalar(e.k==='d'?55:70),t:4,dm:e.k==='d'?7:11}); } });
  CB.bolts=CB.bolts.filter(b=>{ b.t-=dt; b.m.position.addScaledVector(b.v,dt); if(b.t<=0){ WORLD.remove(b.m); return false; }
    if(b.m.position.distanceTo(shipP)<(CZ?4:14)&&!CB.over){ WORLD.remove(b.m); const lx=toLocal(b.m.position).x; sfx('impact'); if(!CZ&&lx<24&&CB.sh>0){ CB.sh-=b.dm; CB.lh=CB.t; if(SHM) SHM.opacity=0.5; } else { CB.hp-=b.dm; dmgE.style.opacity=1; setTimeout(()=>dmgE.style.opacity=0,250); }
      if(CB.hp<=0){ CB.over=true; finishRound(false,CZ?'Caza derribado. Los PD ya están buscando piezas.':'El Teseo ha caído. Hestia ya está calculando la próxima vez.'); } else hudDraw(); return false; } return true; }); }

 // El eje de salida del encuentro original es -X. Se alinea con la proa local -Z.
 arena.position.copy(origin)
 arena.quaternion.copy(orientation).multiply(new T.Quaternion().setFromAxisAngle(AY,-Math.PI/2))
 arena.add(WORLD,PB)
 arena.updateMatrixWorld(true)
 const inverse=arena.matrixWorld.clone().invert()
 const owned=new Set([GOLD,GLOW,ROCK,RED,SHOTG,FLASHG])
 function collect(o){
  if(o.geometry)owned.add(o.geometry)
  if(o.material)owned.add(o.material)
 }
 const M={dark:S(0x24303a),steel:S(0x85969a),frame:S(0x404a54)}
 begin()
 arena.traverse(collect)
 // Recursos temporales de la ronda. No liberar mallas compartidas al retirar una instancia.
 for(const group of [WORLD,PB]){
  const remove=group.remove.bind(group)
  group.remove=o=>{
   if(o.geometry&&!owned.has(o.geometry))o.geometry.dispose()
   if(o.material&&!owned.has(o.material))o.material.dispose()
   return remove(o)
  }
 }
 scene.add(arena)
 function sync(){shipP.copy(ship.position).applyMatrix4(inverse)}
 function fire(){
  if(disposed||CB.over||pcool>0)return
  ship.updateMatrixWorld(true);sync();pcool=.13;sfx('laser')
  const forward=new T.Vector3(0,0,-1).applyQuaternion(ship.quaternion).transformDirection(inverse)
  const target=shipP.clone().addScaledVector(forward,300)
  for(const x of [-1.6,1.6]){
   const o=new T.Vector3(x,-.64,-1.1).applyMatrix4(ship.matrixWorld).applyMatrix4(inverse)
   spawnShot(o,target.clone().sub(o).normalize(),0x7fe8ff)
  }
 }
 function update(dt){
  if(disposed)return
  sync()
  // Subpasos estables incluso cuando la aplicación pierde fotogramas.
  const n=Math.max(1,Math.ceil(dt*60))
  for(let i=0;i<n;i++)cbUpdate(dt/n)
 }
 function status(){
  return result||('SIM · Casco '+Math.max(0,CB.hp)+' · Drones '+(CB.nd-CB.kd)+' · Arcanitas '+(CB.na-CB.ka))
 }
 function draw(g){
  g.fillStyle='#061621';g.fillRect(0,0,1024,256)
  g.fillStyle='#f6bc75';g.font='bold 34px monospace';g.fillText(status(),26,55,716)
  g.fillStyle='#b4f4ed';g.font='29px monospace'
  g.fillText('STEELFANG  /  ENTRENAMIENTO',26,115)
  g.fillText('D: acción   I: salir',26,210)
  g.strokeStyle='#537980';g.beginPath();g.arc(875,128,100,0,7);g.stroke()
  const inv=ship.quaternion.clone().invert()
  let closest=Infinity,vertical=0
  for(const e of CB.en){
   const v=e.m.position.clone().sub(shipP).applyQuaternion(arena.quaternion).applyQuaternion(inv)
   if(v.length()<closest){closest=v.length();vertical=v.y}
   v.clampLength(0,190)
   g.fillStyle=e.k==='d'?'#ff6656':'#ffce70';g.fillRect(870+v.x*.48,123+v.z*.48,10,10)
  }
  g.fillStyle='#b4f4ed';g.fillText('▲',866,136)
  if(Number.isFinite(closest))g.fillText('Contacto '+Math.round(closest)+' m · ΔY '+Math.round(vertical),26,164)
 }
 function dispose(){
  if(disposed)return
  disposed=true;scene.remove(arena);arena.traverse(collect)
  owned.forEach(x=>x.dispose());owned.clear()
 }
 return {dispose,update,fire,status,draw,get state(){return CB}}
}
