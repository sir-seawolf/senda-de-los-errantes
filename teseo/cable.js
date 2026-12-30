/* cable.js — figuras sobre un cable: a cuatro patas, colgadas, en salto (interno, no es contrato).
   Manos y pies se apoyan en puntos fijos del cable y no resbalan: la pisada se calcula con los metros recorridos, no con el reloj. De una postura a otra se pasa con mezcla.
   Vale para cualquier figura con el esqueleto común (pelvis, spine_*, upperarm_*, thigh_*…), también Robogato.
   N=SENDA_CABLE.poner(G,{curva}) · N.s metros desde el principio · N.dir 1|-1 · N.pasa(modo,seg)
   modos: 'corre' (galope a cuatro patas) · 'quieta' (agazapada, las cuatro en el cable) · 'cojea' · 'cuelga' (de las dos manos) · 'vuela' (salto: N.libre=Vector3, N.hacia=Vector3)
   N.balanceo: ángulo al colgar (rad) · N.coloca() cada fotograma, después de cambiar N.s · SENDA_CABLE.quitar(G)
   Solo presentación: no toca reglas ni colisiones. */
(function(){ if(!window.THREE) return; const T=THREE, V=T.Vector3, ARR=new V(0,1,0);
  const v1=new V(), v2=new V(), v3=new V(), q1=new T.Quaternion(), q2=new T.Quaternion(), q3=new T.Quaternion();
  const mz=(a,b,k)=>a+(b-a)*k, sv=k=>{ k=Math.max(0,Math.min(1,k)); return k*k*(3-2*k); };
  function gira(b,q){ b.parent.getWorldQuaternion(q2); q3.copy(q2).invert().multiply(q).multiply(q2); b.quaternion.premultiply(q3); b.updateMatrixWorld(true); } // giro dado en ejes del mundo
  function apunta(b,h,dir){ b.updateWorldMatrix(true,true); b.getWorldPosition(v1); h.getWorldPosition(v2).sub(v1).normalize(); gira(b,q1.setFromUnitVectors(v2,v3.copy(dir).normalize())); }
  const a1=new V(), a2=new V(), a3=new V(), D=new V(), P=new V(), codo=new V(), fin=new V();
  function alcanza(a,b,c,meta,polo){ a.updateWorldMatrix(true,true); a.getWorldPosition(a1); b.getWorldPosition(a2); c.getWorldPosition(a3); const l1=a1.distanceTo(a2), l2=a2.distanceTo(a3); D.copy(meta).sub(a1); const d=Math.max(Math.abs(l1-l2)+0.01,Math.min(l1+l2-0.004,D.length())); D.normalize();
    P.copy(polo).addScaledVector(D,-polo.dot(D)).normalize(); const k=(l1*l1+d*d-l2*l2)/(2*l1*d); codo.copy(D).multiplyScalar(k*l1).addScaledVector(P,Math.sqrt(Math.max(0,1-k*k))*l1); fin.copy(D).multiplyScalar(d).sub(codo).normalize(); apunta(a,b,codo); apunta(b,c,fin); }
  function huesos(m){ const h=n=>m.getObjectByName(n), H={pelvis:h('pelvis'),e1:h('spine_01'),e2:h('spine_02'),e3:h('spine_03'),cuello:h('neck_01'),cabeza:h('Head'),lados:['l','r'].map(k=>({b:h('upperarm_'+k),a:h('lowerarm_'+k),m:h('hand_'+k),d:h('middle_01_'+k),mu:h('thigh_'+k),pa:h('calf_'+k),pi:h('foot_'+k),pu:h('ball_'+k),dedos:['index','middle','ring','pinky'].flatMap(f=>[1,2,3].map(j=>h(f+'_0'+j+'_'+k))).filter(Boolean)}))};
    return H.pelvis&&H.cuello&&H.cabeza&&H.lados.every(l=>l.b&&l.a&&l.m&&l.mu&&l.pa&&l.pi)?H:null; }
  /* postura: P pelvis · N hacia dónde va la espalda · L mirada · H manos · F pies (tobillos) · ch, cf hacia dónde doblan codos y rodillas · puño 0-1 */
  const nueva=()=>({P:new V(),N:new V(),L:new V(),H:[new V(),new V()],F:[new V(),new V()],ch:[new V(),new V()],cf:[new V(),new V()],puno:0});
  const mezcla=(a,b,k,r)=>{ ['P','N','L'].forEach(q=>r[q].lerpVectors(a[q],b[q],k)); ['H','F','ch','cf'].forEach(q=>[0,1].forEach(i=>r[q][i].lerpVectors(a[q][i],b[q][i],k))); r.puno=mz(a.puno,b.puno,k); return r; };
  const Z=1.36; // metros por zancada
  function poner(G,o){ const d=G&&G.userData.modelo; if(!d||!window.SENDA_MODELO||!SENDA_MODELO.pose) return null; const H=huesos(d.m); if(!H) return null; const e=(G.userData.alto||G.userData.alt||1.75)/1.8;
    const lon=o.curva.getLength(), C=new V(), F=new V(), U=new V(), R=new V(), A=nueva(), B=nueva(), S=nueva(); let mez=1, dur=0.3, ant=null, t=Math.random()*9, tM=0;
    const N={curva:o.curva,lon,s:0,dir:1,modo:'quieta',balanceo:0,libre:null,hacia:null,encoge:0,G,
      pasa(m,seg){ if(m===N.modo&&ant===null) return N; ant=nueva(); mezcla(S,S,0,ant); N.modo=m; mez=0; dur=seg==null?0.3:seg; tM=0; if(dur<=0){ mez=1; ant=null; } return N; },
      punto(s,r){ return N.curva.getPointAt(Math.max(0,Math.min(1,s/lon)),r||new V()); },
      coloca(){ if(N.libre){ G.position.copy(N.libre); F.copy(N.hacia||F).normalize(); } else { N.punto(N.s,G.position); F.copy(N.curva.getTangentAt(Math.max(0,Math.min(1,N.s/lon)))).multiplyScalar(N.dir); } G.rotation.set(0,Math.atan2(-F.x,-F.z),0); C.copy(G.position); return N; } };
    const en=(s,al,la,r)=>N.punto(N.s+s*N.dir,r).addScaledVector(U,al).addScaledVector(R,la);
    // una extremidad: apoyada (retrocede lo que el cuerpo avanza, así que en el cable está quieta) o en el aire hacia el siguiente apoyo
    function pisa(fase,base,alza,r,la,al){ const x=((N.s/(Z*e)+fase)%1+1)%1, a=Z*e/4; let q, y=0; if(x<0.5) q=a-x*Z*e; else { const w=(x-0.5)*2; q=mz(-a,a,sv(w)); y=Math.sin(w*Math.PI)*alza*e; } return en(base*e+q,al*e+y,la*e,r); }
    function calcula(m,r){ const i2=[0,1], sg=i=>i?1:-1, lat=0.035;
      R.crossVectors(F,ARR).normalize(); U.crossVectors(R,F).normalize();
      if(m==='cuelga'){ const w=N.balanceo+Math.sin(t*1.9)*0.05, cw=Math.cos(w), sw=Math.sin(w), ab=(k,ad,la,o2)=>o2.copy(C).addScaledVector(ARR,-k*cw*e).addScaledVector(F,-k*sw*e+ad*e).addScaledVector(R,la*e); /* cuelga a plomo, no perpendicular al cable */
        ab(1.02,0,0,r.P); r.N.copy(ARR).multiplyScalar(cw).addScaledVector(F,sw+0.06); r.L.copy(F).addScaledVector(ARR,-0.25); i2.forEach(i=>{ r.H[i].copy(C).addScaledVector(R,sg(i)*0.05*e).addScaledVector(F,sg(i)*0.07*e).addScaledVector(ARR,-0.04*e); r.ch[i].copy(R).multiplyScalar(sg(i)).addScaledVector(F,0.5);
          const pa=Math.sin(t*1.7+i*2.4)*0.07; ab(1.02+0.66-N.encoge*0.3+(i?0.05:0),0.02-(i?0.16:0.02)+pa+N.encoge*0.22,sg(i)*0.10,r.F[i]); r.cf[i].copy(F).addScaledVector(R,sg(i)*0.25); }); r.puno=1; return r; }
      if(m==='vuela'){ const k=N.encoge; r.P.copy(C).addScaledVector(ARR,0.45*e); r.N.copy(F).addScaledVector(ARR,0.25); r.L.copy(F).addScaledVector(ARR,-0.1); i2.forEach(i=>{ r.H[i].copy(r.P).addScaledVector(F,mz(1.0,0.55,k)*e).addScaledVector(ARR,mz(0.12,-0.28,k)*e).addScaledVector(R,sg(i)*0.13*e); r.ch[i].copy(ARR).multiplyScalar(-1).addScaledVector(R,sg(i)*0.6);
          r.F[i].copy(r.P).addScaledVector(F,mz(-0.74,0.12,k)*e).addScaledVector(ARR,mz(-0.05,-0.42,k)*e).addScaledVector(R,sg(i)*0.10*e); r.cf[i].copy(F).multiplyScalar(0.5).addScaledVector(ARR,-0.6).addScaledVector(R,sg(i)*0.5); }); r.puno=0.1; return r; }
      const f=N.s/(Z*e)*Math.PI*2, cor=m==='corre'?1:m==='cojea'?0.45:0, res=Math.sin(t*2.1)*0.008, baja=m==='quieta'?-0.10*N.encoge:0, al=0.42+baja+Math.sin(f+0.6)*0.04*cor+res; /* la espalda se arquea y se estira con la zancada */
      en((-0.30-0.10*N.encoge)*e,al*e,0,r.P); const cab=-0.05+0.12*N.encoge+Math.cos(f)*0.14*cor; r.N.copy(F).addScaledVector(U,cab); r.L.copy(F).addScaledVector(ARR,-0.08);
      i2.forEach(i=>{ if(m==='quieta'){ en((0.20+(i?0.17:0))*e,0.03*e,sg(i)*lat*e,r.H[i]); en((-0.36+(i?0:0.20))*e,0.085*e,sg(i)*lat*e,r.F[i]); }
        else if(m==='cojea'){ pisa(i?0.5:0,0.20,0.07,r.H[i],sg(i)*lat,0.03); if(i) en(-0.42*e,(0.20+Math.sin(f)*0.03)*e,0.09*e,r.F[i]); /* la pata herida, recogida */ else pisa(0.5,-0.30,0.08,r.F[i],-lat,0.085); }
        else { pisa(i?0.12:0,0.21,0.13,r.H[i],sg(i)*lat,0.03); pisa(i?0.58:0.46,-0.24,0.12,r.F[i],sg(i)*lat,0.085); }
        r.ch[i].copy(F).multiplyScalar(-0.8).addScaledVector(R,sg(i)*0.55).addScaledVector(U,0.25); r.cf[i].copy(F).multiplyScalar(0.9).addScaledVector(R,sg(i)*0.5).addScaledVector(U,0.35); }); r.puno=0.55; return r; }
    const base=[H.pelvis,H.e1,H.e2,H.e3,H.cuello,H.cabeza]; H.lados.forEach(l=>base.push(l.b,l.a,l.m,l.mu,l.pa,l.pi,...l.dedos)); if(H.lados[0].pu) H.lados.forEach(l=>l.pu&&base.push(l.pu));
    const G0=base.map(b=>({q:b.quaternion.clone(),p:b.position.clone()})), cara=new V(), sale=new V();
    const paso=(v,dt)=>{ t+=dt; tM+=dt; if(F.lengthSq()<0.5) N.coloca(); base.forEach((b,i)=>{ G0[i].q.copy(b.quaternion); G0[i].p.copy(b.position); }); paso.hecho=true;
      calcula(N.modo,A); if(ant){ mez=Math.min(1,mez+dt/dur); mezcla(ant,A,sv(mez),S); if(mez>=1) ant=null; } else mezcla(A,A,0,S);
      d.m.updateMatrixWorld(true); G.getWorldQuaternion(q1); cara.set(0,0,-1).applyQuaternion(q1); H.cabeza.getWorldQuaternion(q1).invert(); cara.applyQuaternion(q1); // hacia dónde mira la cara, en ejes de la cabeza
      apunta(H.pelvis,H.cuello,S.N); H.pelvis.parent.updateWorldMatrix(true,false); H.pelvis.position.copy(H.pelvis.parent.worldToLocal(v1.copy(S.P))); H.pelvis.updateMatrixWorld(true);
      const sube=v1.copy(S.N).normalize().dot(ARR); if(sube<0.8&&H.e2){ sale.copy(S.N).normalize().addScaledVector(ARR,0.22*(0.8-Math.max(0,sube))); apunta(H.e3||H.e2,H.cuello,sale); sale.copy(S.L).normalize().addScaledVector(ARR,0.75); apunta(H.cuello,H.cabeza,sale); }
      H.cabeza.getWorldQuaternion(q1); v1.copy(cara).applyQuaternion(q1); gira(H.cabeza,q1.setFromUnitVectors(v1,v2.copy(S.L).normalize()));
      H.lados.forEach((l,i)=>{ alcanza(l.b,l.a,l.m,S.H[i],S.ch[i]); alcanza(l.mu,l.pa,l.pi,S.F[i],S.cf[i]); if(l.d){ sale.copy(F).multiplyScalar(N.modo==='cuelga'?0.25:0.85).addScaledVector(ARR,N.modo==='cuelga'?0.9:-0.35); apunta(l.m,l.d,sale); } if(l.pu){ sale.copy(F).multiplyScalar(N.modo==='vuela'?-0.5:0.8).addScaledVector(ARR,N.modo==='cuelga'?-0.7:-0.3); apunta(l.pi,l.pu,sale); }
        if(S.puno>0) l.dedos.forEach(b=>{ q2.setFromAxisAngle(v1.set(1,0,0),S.puno*0.95); b.quaternion.multiply(q2); }); }); };
    paso.antes=()=>{ if(paso.hecho) base.forEach((b,i)=>{ b.quaternion.copy(G0[i].q); b.position.copy(G0[i].p); }); paso.hecho=false; }; // el mezclador no reescribe lo que no cambia: se le devuelve su pose
    calcula.F=F; N.coloca(); calcula(N.modo,S); N.medir=()=>{ d.m.updateMatrixWorld(true); return H.lados.map((l,i)=>[l.m.getWorldPosition(new V()).distanceTo(S.H[i]),l.pi.getWorldPosition(new V()).distanceTo(S.F[i])]); };
    SENDA_MODELO.pose(G,paso); return G.userData.cable=N; }
  window.SENDA_CABLE={poner,quitar(G){ if(!G) return; window.SENDA_MODELO&&SENDA_MODELO.pose&&SENDA_MODELO.pose(G,null); delete G.userData.cable; G.rotation.x=G.rotation.z=0; }};
})();
