/* particulas.js — detalles que dan vida, baratos (interno, no es contrato).
   La página declara window.SENDA.particulas = () => ({ polvo, vapor:[[x,y,z],...], chispas:[[x,y,z],...] })
     polvo:   motas suspendidas alrededor de la cámara (interiores). true o {color, n}
     vapor:   columnas de vapor que suben y se deshacen (alcantarillas, generadores)
     chispas: soldadura: ráfagas de chispas cada pocos segundos, con destello
   Solo se animan los emisores a menos de 30 m; cuántas se dibujan lo dice perfiles.js. Si la página no declara nada, no hace nada. */
(function(){
  const G=window.SENDA; if(!G||!G.particulas||!window.THREE) return; let C; try{ C=G.particulas()||{}; }catch(e){ return; }
  const scene=G.scene(), cam=G.cam(); const PF=window.SENDA_PERFIL, K=()=>PF?PF.v('particulas'):1; let TODAS=[]; /* cuántas: perfiles.js */
  const disco=(()=>{ const c=document.createElement('canvas'); c.width=c.height=32; const g=c.getContext('2d'), gr=g.createRadialGradient(16,16,0,16,16,16); gr.addColorStop(0,'rgba(255,255,255,1)'); gr.addColorStop(0.4,'rgba(255,255,255,.5)'); gr.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=gr; g.fillRect(0,0,32,32); return new THREE.CanvasTexture(c); })();
  const pts=(n,col,size,op,add)=>{ const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*3),3)); const m=new THREE.PointsMaterial({color:col,size,map:disco,transparent:true,opacity:op,depthWrite:false,blending:add?THREE.AdditiveBlending:THREE.NormalBlending}); const p=new THREE.Points(geo,m); p.frustumCulled=false; TODAS.push([p,n]); geo.setDrawRange(0,Math.round(n*K())); scene.add(p); return p; };
  addEventListener('senda-perfil',()=>TODAS.forEach(([p,n])=>p.geometry.setDrawRange(0,Math.round(n*K()))));
  const vp=new THREE.Vector3(); const R=Math.random;
  // polvo
  let polvo=null; if(C.polvo){ const o=C.polvo===true?{}:C.polvo, n=o.n||260; polvo={p:pts(n,o.color||0xe8dcc8,0.03,0.4,true),n,v:[]};
    const a=polvo.p.geometry.attributes.position.array; for(let i=0;i<n;i++){ a.set([(R()-0.5)*12,R()*4,(R()-0.5)*12],i*3); polvo.v.push([(R()-0.5)*0.05,(R()-0.5)*0.03,(R()-0.5)*0.05]); } }
  // vapor
  const VA=(C.vapor||[]).map(([x,y,z])=>{ const n=48, p=pts(n,0xc8c8d0,0.55,0.13,false), a=p.geometry.attributes.position.array, life=[]; for(let i=0;i<n;i++){ life.push(R()); a.set([x,y+R()*3,z],i*3); } return {x,y,z,p,n,life}; });
  // chispas
  const CH=(C.chispas||[]).map(([x,y,z])=>{ const n=30, p=pts(n,0xffb040,0.09,1,true), v=[]; p.material.toneMapped=false; for(let i=0;i<n;i++) v.push([0,0,0]); const l=new THREE.PointLight(0xffa040,0,6,2); l.position.set(x,y,z); scene.add(l); return {x,y,z,p,n,v,t:R()*3,on:0,l}; });
  const dentro=()=>!(G.EXT&&G.EXT())&&!(G.FLY&&G.FLY());
  let last=performance.now();
  function paso(){ const now=performance.now(), dt=Math.min(0.05,(now-last)/1000); last=now; cam.getWorldPosition(vp);
    if(polvo){ polvo.p.visible=dentro(); if(polvo.p.visible){ const a=polvo.p.geometry.attributes.position.array, cy=vp.y-1.6; // motas en coordenadas de mundo; las que se alejan reaparecen al otro lado (paralaje real)
      for(let i=0;i<polvo.n;i++){ const v=polvo.v[i], j=i*3; a[j]+=v[0]*dt*10; a[j+1]+=v[1]*dt*10; a[j+2]+=v[2]*dt*10;
        if(a[j]-vp.x>6) a[j]-=12; else if(a[j]-vp.x<-6) a[j]+=12; if(a[j+2]-vp.z>6) a[j+2]-=12; else if(a[j+2]-vp.z<-6) a[j+2]+=12; if(a[j+1]-cy>4) a[j+1]-=4; else if(a[j+1]-cy<0) a[j+1]+=4; }
      polvo.p.geometry.attributes.position.needsUpdate=true; } }
    VA.forEach(V=>{ const near=Math.hypot(vp.x-V.x,vp.z-V.z)<30; V.p.visible=near; if(!near) return; const a=V.p.geometry.attributes.position.array; for(let i=0;i<V.n;i++){ V.life[i]+=dt*0.35; if(V.life[i]>1){ V.life[i]=0; a[i*3]=V.x+(R()-0.5)*0.3; a[i*3+1]=V.y; a[i*3+2]=V.z+(R()-0.5)*0.3; } const sp=0.25+V.life[i]*1.6; a[i*3]+=(R()-0.5)*dt*sp; a[i*3+1]+=dt*(1.2-V.life[i]*0.5); a[i*3+2]+=(R()-0.5)*dt*sp; } V.p.geometry.attributes.position.needsUpdate=true; });
    CH.forEach(S=>{ const near=Math.hypot(vp.x-S.x,vp.z-S.z)<30; S.p.visible=near&&S.on>0; S.t-=dt; if(near&&S.t<=0){ S.t=1.5+R()*4; S.on=0.9; const a=S.p.geometry.attributes.position.array; for(let i=0;i<S.n;i++){ a.set([S.x,S.y,S.z],i*3); S.v[i]=[(R()-0.5)*3,R()*2.5,(R()-0.5)*3]; } }
      if(S.on>0){ S.on-=dt; const a=S.p.geometry.attributes.position.array; for(let i=0;i<S.n;i++){ const v=S.v[i]; v[1]-=9.8*dt; a[i*3]+=v[0]*dt; a[i*3+1]=Math.max(S.y-1.2,a[i*3+1]+v[1]*dt); a[i*3+2]+=v[2]*dt; } S.p.geometry.attributes.position.needsUpdate=true; S.l.intensity=S.on>0.55?2.4*Math.random():0; } else S.l.intensity=0; });
    requestAnimationFrame(paso); }
  requestAnimationFrame(paso);
})();
