/* cine_asedio.js — puesta en escena de tres momentos del cap. 12 en torre.html: las tirolinas, Nadine sobre los cables y la caída de Miguel (interno, no es contrato).
   Todo sale de t (los segundos del texto), así que «Siguiente» puede saltar a cualquier punto. Cada acción tiene anticipación, gesto y recuperación; los planos alternan general, medio y detalle
   y van con el personaje. Las posturas son de cable.js. Uso: const CI=SENDA_CINE_ASEDIO({cam,G,F,Y,CE,CW,LE,LW,TES,sfx,rayo,chispas,velo,calle}); CI.tirolinas(t,dt,p) … CI.fin() */
(function(){ if(!window.THREE) return; const T=THREE, V=T.Vector3, ARR=new V(0,1,0), lim=(x,a,b)=>Math.max(a,Math.min(b,x)), sv=k=>{ k=lim(k,0,1); return k*k*(3-2*k); }, tr=(t,a,b)=>lim((t-a)/(b-a),0,1), mz=(a,b,k)=>a+(b-a)*k;
  window.SENDA_CINE_ASEDIO=function(o){ const {cam,G,F,Y,sfx,rayo,chispas}=o, fov0=cam.fov; let pl=null, hechos={}, cp=new V(), cm=new V(), fv=1, ref=null, rf0=new V(), luzT=0;
    const una=(k,f)=>{ if(!hechos[k]){ hechos[k]=1; f(); } };
    /* cámara: al cambiar de plano, corte; dentro del plano sigue con un poco de retraso, como llevada a mano */
    function plano(id,pos,mira,dt,f){ if(pl!==id){ pl=id; cp.copy(pos); cm.copy(mira); fv=f||1; cam.fov=fov0*fv; cam.updateProjectionMatrix(); } else { if(ref){ const d=ref.clone().sub(rf0); if(d.lengthSq()<9){ cp.addScaledVector(d,0.94); cm.addScaledVector(d,0.98); } } cp.lerp(pos,1-Math.exp(-dt*9)); cm.lerp(mira,1-Math.exp(-dt*11)); } if(ref) rf0.copy(ref); cam.position.copy(cp); cam.lookAt(cm); }
    /* de noche y a contraluz las figuras se pierden: se les sube el reflejo del cielo mientras dura la escena (sin luces nuevas, que obligan a recompilar) */
    function realza(k,dt){ if(k!==1&&(luzT-=dt)>0) return; luzT=0.7; Object.values(F).forEach(g=>g&&g.traverse(q=>{ const m=q.material; if(m) (Array.isArray(m)?m:[m]).forEach(m=>{ if(m.envMapIntensity===undefined) return; if(k===1){ if(m.userData.envC!==undefined){ m.envMapIntensity=m.userData.envC; delete m.userData.envC; } } else { if(m.userData.envC===undefined) m.userData.envC=m.envMapIntensity; m.envMapIntensity=m.userData.envC*k; } }); })); }
    const PRE=1.1; /* alto del pretil de la azotea (torre.html) */
    const toma=(t,L)=>{ let r=L[0]; for(const q of L) if(t>=q[0]) r=q; return r; };
    const lado=(f,r)=>(r||new V()).crossVectors(f,ARR).normalize(), junto=(c,f,ad,la,al)=>c.clone().addScaledVector(f,ad).addScaledVector(lado(f),la).addScaledVector(ARR,al);
    function monta(k,curva){ const g=F[k]; if(!g||!g.userData.modelo||!window.SENDA_CABLE) return null; let N=g.userData.cable; if(!N||N.curva!==curva){ SENDA_CABLE.quitar(g); N=SENDA_CABLE.poner(g,{curva}); } return N; }
    function suelta(k){ const g=F[k]; if(g&&g.userData.cable) SENDA_CABLE.quitar(g); return g; }
    const gesto=(p,k,n)=>{ const g=F[k]; if(!p.f[k]) p.f[k]={de:[0,0]}; if(p.f[k]._an!==n&&g&&g.userData.modelo){ p.f[k]._an=n; SENDA_MODELO.anim(g,n); } };
    const tg=(c,s,dir)=>c.getTangentAt(lim(s/c.getLength(),0,1)).multiplyScalar(dir||1), pt=(c,s)=>c.getPointAt(lim(s/c.getLength(),0,1)), llano=v=>v.clone().setY(0).normalize();
    /* un salto de A a B: se estira al salir y se recoge al llegar; giro: vueltas sobre sí misma */
    function salto(N,A,B,q,alto,giro,f){ N.libre=(N.libre||new V()).lerpVectors(A,B,q); N.libre.y+=Math.sin(q*Math.PI)*alto; N.hacia=llano(f||B.clone().sub(A)); if(giro) N.hacia.applyAxisAngle(ARR,giro*Math.PI*2*sv(q)); N.encoge=q<0.3?1-q/0.3:sv((q-0.6)/0.4); if(N.modo!=='vuela') N.pasa('vuela',0.12); }
    const posa=(N,m,s,dir,seg)=>{ N.libre=null; N.s=s; N.dir=dir; if(N.modo!==m) N.pasa(m,seg==null?0.25:seg); };
    let cuerda=null, gran=null;
    function atar(a,b){ if(!cuerda){ cuerda=new T.Mesh(new T.CylinderGeometry(0.02,0.02,1,6),new T.MeshStandardMaterial({color:0x4a4648,metalness:0.7,roughness:0.5})); G.add(cuerda); } cuerda.visible=true; const d=b.clone().sub(a); cuerda.scale.y=d.length(); cuerda.position.copy(a).addScaledVector(d,0.5); cuerda.quaternion.setFromUnitVectors(ARR,d.normalize()); }

    // ===== «Como una unidad»: Miguel (4), Isthar (17), Nadine (24,6) y Luis (34,5) se lanzan; al final, el que se queda =====
    const TZ=()=>({miguel_jr:[o.CE,4.2,13.8,12.22,-2.4,o.LE,-99],isthar:[o.CW,17.0,22.8,-12.22,-3.4,o.LW,13.5],nadine:[o.CE,24.6,30.8,12.22,-2.4,o.LE,22.4],luis:[o.CW,34.5,44.3,-12.22,-3.4,o.LW,30.5]});
    function tirolinas(t,dt,p){ realza(2.4,dt); const Z=TZ(), al0=Y+PRE; for(const k in Z){ const [c,t0,t1,x,z,lle,sube]=Z[k], g=F[k]; if(!g||!g.visible) continue; const L=c.getLength(), s0=2.6, f0=llano(tg(c,s0)), cuad=k==='nadine', baja=cuad?0:k==='luis'?0.72:1.0;
        if(t<t0-0.6){ suelta(k); if(t<sube) g.position.set(x>0?9.3:-9.3,Y,z+(k==='luis'?2.6:1.2)); else g.position.set(x,al0,z); g.rotation.y=Math.atan2(-f0.x,-f0.z); gesto(p,k,t>t0-1.7?'Crouch_Idle_Loop':k==='luis'?'idle':'Idle_Loop'); continue; } /* se agacha antes de saltar */
        if(t>=t1){ suelta(k); g.position.set(lle.x,lle.y,lle.z+(k==='nadine'||k==='luis'?1.1:0)); gesto(p,k,k==='luis'?'idle':'Idle_Loop'); continue; }
        const N=monta(k,c); if(!N) continue; gesto(p,k,k==='luis'?'idle':'Idle_Loop');
        if(t<t0) salto(N,new V(x,al0+0.35,z),pt(c,s0).addScaledVector(ARR,-baja),tr(t,t0-0.6,t0),0.45,0,f0);
        else { una('z'+k,()=>{ sfx('turbo'); sfx('clang'); }); const w=tr(t,t0,t1), q=1-Math.pow(1-Math.pow(w,1.35),1.2), s=s0+(L-s0-1.6)*q, d=t-t0; if(cuad){ posa(N,'quieta',s,1,0.22); N.encoge=0.75; } else { posa(N,'cuelga',s,1,0.22); N.balanceo=-0.75*Math.exp(-d*0.8)*Math.cos(d*2.9)-0.12+0.5*sv((w-0.9)/0.1); N.encoge=0.4*sv((w-0.85)/0.15); } }
        N.coloca(); }
      const M=toma(t,[[0,'miguel_jr','pie'],[3.65,'miguel_jr','lado'],[7.4,'miguel_jr','bajo'],[10.8,'miguel_jr','manos'],[13.75,'isthar','pie'],[16.5,'isthar','lado'],[19.6,'isthar','cara'],[22.6,'nadine','pie'],[24.1,'nadine','lado'],[27.6,'nadine','cara'],[30.75,'luis','pie'],[34.0,'luis','lado'],[37.6,'luis','manos'],[41.2,'luis','bajo'],[44.25,'hacedor','fin']]), k=M[1], g=F[k]; if(!g) return true; const id=k+M[2];
      if(M[2]==='fin'){ const h=g.position, q=tr(t,44.4,50); ref=null; plano(id,new V(h.x+mz(1.9,1.5,q),h.y+1.6,h.z+0.75),new V(h.x,h.y+1.46,h.z),dt,0.8); return true; }
      const c=Z[k][0], sd=k==='miguel_jr'||k==='nadine'?-1:1, f=llano(tg(c,g.userData.cable?g.userData.cable.s:2)), C=g.position.clone(), av=g.userData.cable&&!g.userData.cable.libre?sv((g.userData.cable.s-3)/7):0, nad=k==='nadine', ro=k==='luis', al=mz(g.userData.cable&&g.userData.cable.libre?0.35:nad?0.35:ro?-0.62:-0.95,nad?0.35:ro?-0.62:-0.95,sv((t-Z[k][1])/0.5));
      if(M[2]==='pie'){ const e=ro?0.72:1, A=new V(Z[k][3],al0,Z[k][4]); ref=null; plano(id,junto(A,f,2.6*e,1.15*sd,0.75*e),A.clone().addScaledVector(ARR,0.85*e),dt,0.9); }
      else if(M[2]==='lado') { ref=C; plano(id,junto(C,f,mz(2.7,1.0,av),mz(1.0,nad?2.1:ro?1.6:2.3,av)*sd,al+0.25),junto(C,f,0.2,0,al),dt,0.9); }
      else if(M[2]==='bajo') { ref=C; plano(id,junto(C,f,-2.5,1.0*sd,ro?-1.7:-2.5),junto(C,f,1.0,0,ro?-0.4:-0.7),dt,0.9); }
      else if(M[2]==='manos') { ref=C; plano(id,junto(C,f,1.05,0.62*sd,0.05),junto(C,f,0,0,ro?-0.2:-0.22),dt,0.8); }
      else { ref=C; plano(id,junto(C,f,nad?1.75:1.5,0.6*sd,nad?0.3:-0.35),junto(C,f,0,0,nad?0.32:-0.6),dt,0.8); }
      return true; }

    // ===== «Nadine era otra historia» =====
    function cae(p,k,N0,t,t0){ const g=F[k]; if(!g) return; suelta(k); const d=t-t0; g.visible=d<2.6; gesto(p,k,'Death01'); g.position.set(N0.x+d*0.8,N0.y-1.75+0.6*d-4.9*d*d,N0.z+d*0.9); g.rotation.set(-d*1.1,d*0.7,d*0.6); }
    function nadine(t,dt,p){ realza(2.4,dt); const g=F.nadine, c=o.CE, N=g&&g.visible&&monta('nadine',c); if(!N) return false; const L=c.getLength(), sA=L*0.47, sB=L*0.66, sH=L*0.42; gesto(p,'nadine','Idle_Loop');
      /* recorrido: [segundo, metros]; entre dos marcas distintas corre, entre iguales espera agazapada */
      const K=[[0,15],[3.4,15],[13.2,L*0.78],[13.5,L*0.78],[21,sA-6],[21.2,sA-5.2],[22.9,sA-5.2],[23.7,sA],[26.2,sA],[29.4,sB-4.6],[30.2,sB-4.6],[30.9,sB],[31.9,sB],[36,L*0.9],[36.3,L*0.9],[47,L*0.32],[48.5,L*0.32],[49.6,L*0.32+4.6],[51.0,L*0.32+4.6],[51.9,L*0.32+1.2],[53,L*0.32+1.2],[56.2,sH],[67.2,sH],[76.5,sH+7]];
      let i=0; while(i<K.length-2&&t>=K[i+1][0]) i++; const [ta,sa]=K[i], [tb,sb]=K[i+1], q=tr(t,ta,tb), SAL={22.9:[1.1,0],30.2:[0.9,0],48.5:[1.7,1],51:[1.2,-0.5]}[ta], dir=sb>sa?1:sb<sa?-1:(N.dir||1);
      if(SAL){ una('s'+ta,()=>sfx('turbo')); salto(N,pt(c,sa),pt(c,sb),q,SAL[0],SAL[1],SAL[1]===-0.5?tg(c,sa):null); N.dir=SAL[1]===-0.5?-1:1; }
      else if(t>=56.2&&t<62.4){ /* el proyectil la tumba: queda colgada, se balancea y vuelve a subir */ const d=t-56.2; posa(N,'cuelga',sH,1,0.18); N.balanceo=0.95*Math.exp(-d*0.55)*Math.cos(d*2.7+0.5); N.encoge=sv((d-4.6)/1.4); }
      else if(sa===sb){ const it=t-ta, carga=t<3.4?sv((t-1.6)/1.5):t<23?sv(it/0.9):t<27?1-0.8*sv((it-0.3)/1.2):t<30.3?sv(it/0.4):t<33?1-sv((it-0.2)/0.8):t<48.6?sv(it/0.9):t<51.1?1-0.5*sv(it/0.7):t<56?1-sv(it/0.8):0.85-0.35*Math.abs(Math.sin(t*1.6)); posa(N,'quieta',sa,t<3.5||t>21&&t<33?1:dir,t>62&&t<63?0.8:0.2); N.encoge=carga; }
      else { posa(N,t>67?'cojea':'corre',mz(sa,sb,ta===3.4?Math.pow(q,1.2):q),dir,0.3); N.encoge=0; }
      N.coloca(); const C=g.position.clone(), f=llano(tg(c,N.s,N.dir));
      // los soldados que suben por el cable, y los que disparan desde la azotea tomada
      [['s1',sA,23.7,15],['s2',sB,30.9,24]].forEach(([k,s,th,t0])=>{ const s1=F[k]; if(!s1||!s1.userData.modelo) return; if(t<t0||t>th+2.6){ s1.visible=false; return; } s1.visible=true; if(t<th){ const M=monta(k,c); if(!M) return; s1.rotation.x=s1.rotation.z=0; gesto(p,k,'idle'); posa(M,'cuelga',s+(th-t)*0.28,-1,0); M.balanceo=Math.sin(t*2.2)*0.16; M.encoge=0.25+0.25*Math.sin(t*2.2); M.coloca(); } else { una('c'+k,()=>{ sfx('impact'); sfx('hit'); chispas(pt(c,s),8); }); cae(p,k,pt(c,s),t,th); } });
      [['s3',10.7,3.4],['s4',10.9,5.6]].forEach(([k,x,z])=>{ const s=F[k]; if(!s) return; s.visible=t>27&&t<60&&!(k==='s4'&&t>28.5&&t<33.3)&&!(k==='s3'&&t>42.3&&t<45.1); s.position.set(x,Y,z); s.rotation.y=Math.atan2(-(C.x-x),-(C.z-z)); gesto(p,k,'Pistol_Aim_Neutral'); });
      if(t>29.5&&t<47&&Math.random()<dt*6){ const s=F[Math.random()<0.5?'s3':'s4'], h=s&&s.position; if(h){ const a=new V(h.x,h.y+1.45,h.z).addScaledVector(llano(C.clone().sub(h)),0.7); rayo(a,C.clone().add(new V((Math.random()-0.5)*1.6,(Math.random()-0.3)*1.6,(Math.random()-0.5)*1.6)).sub(a).multiplyScalar(1.5).add(a)); if(Math.random()<0.6) sfx('laser'); } }
      if(t>56.2) una('golpe',()=>{ sfx('impact'); chispas(C.clone().addScaledVector(ARR,0.3),12); });
      const h=F.hacedor; if(h){ h.visible=t>=76.3&&!!h.userData.ok; if(h.visible){ h.position.set(-2.5,Y,4.3); h.rotation.y=Math.PI/2; gesto(p,'hacedor','Crouch_Idle_Loop'); if(h.userData.modelo){ const d=h.userData.modelo; if(!d.mano) SENDA_MODELO.sostener(h,{gesto:'tocar',en:[0.12,0.8,-0.5]}); if(d.mano) d.mano.en=[0.12+Math.sin(t*2.7)*0.05,0.8+Math.sin(t*4.3)*0.035,-0.5]; } } }
      const mS=(k,at,la,al)=>{ const s=F[k].position, d=llano(C.clone().sub(s)); return junto(s,d,-at,la,al); }, M=toma(t,[[0,'abismo'],[2.2,'fija'],[4.2,'lado'],[9.3,'patas'],[13.55,'frente'],[17.2,'general'],[21.1,'hombro'],[22.85,'vuelo'],[23.75,'cae'],[26.3,'lado'],[28.6,'tirador'],[30.15,'vuelo'],[30.95,'cae'],[33.2,'frente'],[36.35,'lejos'],[42.4,'tirador2'],[45,'patas'],[47,'vuelo2'],[50.6,'vuelo3'],[53,'lado'],[56.15,'colgada'],[59.6,'cara'],[62.2,'sube'],[67,'frente'],[71.8,'seva'],[76.4,'nave'],[81.6,'nave2']])[1], id=M+toma(t,[[0,0],[26,1],[45,2],[53,3],[67,4]])[1]+(/vuelo|nave|tirador|fija/.test(M)?'':N.dir);
      ref=/fija|vuelo$|tirador|nave/.test(M)?null:C;
      if(M==='abismo') plano(id,junto(C,f,-1.9,-0.95,0.75),junto(C,f,1.6,0,0.12),dt,0.95);
      else if(M==='fija'){ const A=pt(c,17.4), b=llano(tg(c,17.4)); plano(id,junto(A,b,0,0.62,0.28),junto(C,f,0.1,0,0.34),dt,0.85); }
      else if(M==='lado') plano(id,junto(C,f,0.7,-2.35,0.5),junto(C,f,0.25,0,0.26),dt,0.9);
      else if(M==='patas') plano(id,junto(C,f,1.05,-1.15,0.22),junto(C,f,0.05,0,0.17),dt,0.85);
      else if(M==='frente') plano(id,junto(C,f,1.95,0.5,0.14),junto(C,f,0,0,0.32),dt,0.8);
      else if(M==='general') plano(id,junto(C,f,1.9,-2.7,-0.8),junto(C,f,0.3,0,0.2),dt,0.85);
      else if(M==='hombro') plano(id,junto(C,f,-1.75,0.75,0.95),junto(C,f,3.2,0,-0.35),dt,0.85);
      else if(M==='vuelo'){ const sX=t>29?sB:sA, A=pt(c,sX-2.4), b=llano(tg(c,sX)); plano(id,junto(A,b,0.6,-3.3,-0.1),C.clone().lerp(A,0.25).addScaledVector(ARR,-0.1),dt,0.9); }
      else if(M==='cae') plano(id,junto(C,f,1.7,-0.9,-0.12),junto(C,f,0,0,0.28),dt,0.85);
      else if(M==='tirador'||M==='tirador2'){ const k=M==='tirador'?'s3':'s4'; plano(id,mS(k,4.2,0.55,2.15),C.clone().addScaledVector(ARR,0.1),dt,0.2); }
      else if(M==='lejos') plano(id,junto(C,f,1.2,2.7,0.7),junto(C,f,0.3,0,0.2),dt,0.85);
      else if(M==='vuelo2') plano(id,junto(C,llano(tg(c,N.s)),0.8,-2.5,-0.35),C.clone().addScaledVector(ARR,0.3),dt,0.9);
      else if(M==='vuelo3') plano(id,junto(C,llano(tg(c,N.s)),-1.6,-1.7,0.3),C.clone().addScaledVector(ARR,0.3),dt,0.85);
      else if(M==='colgada') plano(id,junto(C,f,2.0,-1.7,-0.75),junto(C,f,0,0,-0.8),dt,0.9);
      else if(M==='cara') plano(id,junto(C,f,1.5,-0.55,-0.5),junto(C,f,0,0,-0.5),dt,0.8);
      else if(M==='sube') plano(id,junto(C,f,1.3,-1.8,0.35),junto(C,f,0,0,0.22),dt,0.85);
      else if(M==='seva') plano(id,junto(C,f,-2.6,0.7,0.75),junto(C,f,1.6,0,0.2),dt,0.9);
      else { const q=tr(t,76.4,86), A=h?h.position:C; if(M==='nave') plano(id,new V(A.x-0.2,A.y+1.25,A.z+mz(2.0,1.7,q)),new V(A.x-0.45,A.y+0.72,A.z),dt,0.8); else plano(id,new V(A.x-1.25,A.y+1.0,A.z-0.75),new V(A.x-0.1,A.y+0.98,A.z),dt,0.75); }
      return true; }

    // ===== «Hacia el vacío»: la granada, el salto y la caída de Miguel =====
    function granada(){ if(gran) return gran; gran=new T.Group(); const m=(c,r)=>{ const q=new T.MeshStandardMaterial({color:c,metalness:0.6,roughness:r}); q.color.convertSRGBToLinear(); return q; }; const b=new T.Mesh(new T.SphereGeometry(0.042,14,10),m(0x55603a,0.55)); b.scale.y=1.25; gran.add(b); const k=new T.Mesh(new T.CylinderGeometry(0.017,0.02,0.035,10),m(0x9a9a92,0.35)); k.position.y=0.062; gran.add(k); const e=new T.Mesh(new T.BoxGeometry(0.014,0.085,0.022),m(0x9a9a92,0.35)); e.position.set(0.04,0.035,0); e.rotation.z=0.25; gran.add(e);
      const l=new T.Mesh(new T.SphereGeometry(0.008,8,6),new T.MeshBasicMaterial({color:0xff4020})); l.position.set(0,0.03,0.045); gran.add(l); gran.userData.luz=l; return gran; }
    const mano=new V(), cab=new V();
    function caida(t,dt,p){ realza(2.4,dt); const g=F.miguel_jr, L=o.LE; if(!g||!g.visible||!g.userData.modelo||!L) return false; const m=g.userData.modelo.m, X=o.calle(), O=granada(), fr=new V(-10,0,4).normalize(), base=new V(L.x,L.y,L.z), hue=n=>m.getObjectByName(n);
      const suelto=new V(L.x+0.5,L.y+1.9,L.z-1.0), pies=new V(L.x-0.42,L.y+0.055,L.z+0.38); hue('hand_r').getWorldPosition(mano); hue('Head').getWorldPosition(cab); O.userData.luz.visible=Math.sin(t*12)>0;
      if(t<17.2){ suelta('miguel_jr'); g.position.copy(base); g.rotation.set(0,Math.atan2(-fr.x,-fr.z),0); gesto(p,'miguel_jr','Idle_Loop'); if(t>6.8){ const k=sv((t-14.6)/2.4), d=g.userData.modelo; if(!d.mano||d.mano.obj!==O) SENDA_MODELO.sostener(g,{obj:O,en:[0.16,1.22,-0.38],gesto:'copa'}); O.visible=true; if(d.mano) d.mano.en=[mz(0.16,0.42,k),mz(1.22,1.62,k),mz(-0.38,0.26,k)]; } else O.visible=false; } /* la saca, la mira y lleva el brazo atrás */
      else { una('tiro',()=>{ sfx('laser'); sfx('hit'); chispas(mano.clone(),14); }); if(g.userData.modelo.mano) SENDA_MODELO.sostener(g,null); if(O.parent!==G) G.add(O); O.visible=t<73; if(!O.userData.de) O.userData.de=mano.clone(); const A=O.userData.de;
        if(t<27.6){ const q=tr(t,17.2,27.6), e=1-Math.pow(1-q,1.6); O.position.lerpVectors(A,suelto,e); O.position.y+=Math.sin(e*Math.PI)*0.55; O.rotation.set(t*2.2,t*1.3,t*0.7); }
        else { una('rebote',()=>{ sfx('clang'); chispas(suelto.clone(),6); }); const q=tr(t,27.6,29.4); O.position.lerpVectors(suelto,pies,1-Math.pow(1-q,1.5)); O.position.y=pies.y+(suelto.y-pies.y)*(q<0.55?1-Math.pow(q/0.55,2):Math.sin((q-0.55)/0.45*Math.PI)*0.12); O.rotation.set(1.4+(1-q)*9,0.4,(1-q)*6); if(q>0.55) una('suelo',()=>sfx('clang')); } }
      if(t>=17.2&&t<46.0){ suelta('miguel_jr'); g.position.copy(base); g.rotation.set(0,Math.atan2(-fr.x,-fr.z),0); gesto(p,'miguel_jr',t<19.4?'Hit_Chest':t<29.2?'Pistol_Idle_Loop':t<44.8?'Idle_Loop':'Crouch_Idle_Loop'); if(SENDA_MODELO.mirar) t>28&&t<44?SENDA_MODELO.mirar(g,O,{max:0.9,vel:5}):SENDA_MODELO.mirar(g,null); }
      let P=null; if(t>=46&&t<90.5){ if(SENDA_MODELO.mirar) una('nomira',()=>SENDA_MODELO.mirar(g,null)); const N=monta('miguel_jr',o.CE); if(!N) return false; gesto(p,'miguel_jr','Idle_Loop');
        const a=tr(t,46.3,50.5), b=tr(t,50.5,55.5), c=tr(t,55.5,84.5), d=tr(t,84.5,90.5), ba=b*b*0.24+c*0.46+d*d*0.30; P=new V(L.x+(X-L.x)*(0.55*sv(a)+0.45*b),L.y+0.9+Math.sin(a*Math.PI)*0.75+(0.5-L.y-0.9)*ba,L.z+1.5*a);
        if(t<55.5||t>=84.5){ N.libre=(N.libre||new V()).copy(P); N.hacia=new V(-1,0,0.3).applyAxisAngle(ARR,(t<55.5?a+b:1.9+d*1.5)*0.9); N.encoge=t<46.6?0.8:0.32+0.3*Math.sin(t*4.6); if(N.modo!=='vuela') N.pasa('vuela',0.25); if(cuerda) cuerda.visible=false; }
        else { una('agarra',()=>{ sfx('clang'); chispas(P.clone().addScaledVector(ARR,0.8),14); }); const w=Math.sin(t*2.1)*0.35*Math.exp(-c*1.4)+0.1; N.libre=(N.libre||new V()).copy(P).addScaledVector(ARR,0.85); N.hacia=new V(-1,0,0.35); if(N.modo!=='cuelga') N.pasa('cuelga',0.22); N.balanceo=w; N.encoge=0.25+0.2*Math.sin(t*3.1); atar(new V(L.x-0.6,L.y+1.9,L.z+0.4),N.libre); } /* los cables se tensan y lo frenan */
        N.coloca(); }
      else if(cuerda) cuerda.visible=false;
      if(t>=73) una('bum',()=>{ chispas(new V(L.x,L.y+0.4,L.z),46); sfx('boom',{big:true}); o.velo('#ffb060',0.4); });
      if(t>=90.5){ suelta('miguel_jr'); g.rotation.set(0,1.2,0); g.position.set(X,0.02,L.z+1.5); una('golpe',()=>{ sfx('impact'); sfx('slam'); }); gesto(p,'miguel_jr','Death01'); }
      const h=F.hacedor; if(h){ h.visible=t>=101.6&&t<106.4&&!!h.userData.ok; h.position.set(10.9,Y,-1.2); h.rotation.y=-Math.PI/2; }
      const cu=base.clone(), M=toma(t,[[0,'medio'],[6.6,'mano'],[12.2,'medio2'],[17.2,'vuela'],[21.8,'dolor'],[27.2,'pies'],[33,'pies2'],[38,'cara'],[43.2,'contra'],[45.8,'salta'],[51,'vacio'],[55.4,'frena'],[61.5,'manos'],[66,'bajo'],[73,'estalla'],[78.5,'frena2'],[84.4,'vacio2'],[90.4,'golpe'],[96,'yace'],[101.8,'grito'],[106.4,'lejos']])[1], C=P||g.position.clone().addScaledVector(ARR,0.9); ref=/^(vacio|frena|manos|bajo|estalla)/.test(M)?C:M==='vuela'?O.position:null;
      if(M==='medio') plano(M,junto(cu,fr,2.5,-0.95,1.5),new V(cu.x,cu.y+1.2,cu.z),dt,0.85);
      else if(M==='mano') plano(M,mano.clone().addScaledVector(fr,0.62).addScaledVector(lado(fr),0.32).addScaledVector(ARR,0.12),mano.clone().addScaledVector(ARR,0.03),dt,0.75);
      else if(M==='medio2') plano(M,junto(cu,fr,1.7,1.35,1.45),new V(cu.x,cu.y+1.32,cu.z),dt,0.85);
      else if(M==='vuela') plano(M,O.position.clone().addScaledVector(fr,0.85).addScaledVector(ARR,0.05).addScaledVector(lado(fr),0.25),O.position,dt,0.75);
      else if(M==='dolor') plano(M,junto(cu,fr,1.45,-0.8,1.5),cab,dt,0.8);
      else if(M==='pies') plano(M,junto(pies,fr,1.35,0.7,0.35),O.position.clone().lerp(pies,0.5),dt,0.85);
      else if(M==='pies2') plano(M,junto(pies,fr,0.55,0.25,0.12),pies.clone().addScaledVector(ARR,0.02),dt,0.75);
      else if(M==='cara') plano(M,cab.clone().addScaledVector(fr,mz(0.95,0.72,tr(t,38,43))).addScaledVector(lado(fr),0.22).addScaledVector(ARR,0.02),cab,dt,0.7);
      else if(M==='contra') plano(M,junto(pies,fr,0.42,-0.16,0.03),new V(cu.x,cu.y+1.25,cu.z),dt,1.05);
      else if(M==='salta') plano(M,new V(L.x-5.2,L.y+0.5,L.z+4.4),C,dt,0.9);
      else if(M==='vacio'||M==='vacio2') plano(M,C.clone().add(new V(0.7,3.1,-0.9)),C,dt,0.95);
      else if(M==='frena'||M==='frena2') plano(M,C.clone().add(new V(-2.5,0.35,1.7)),C.clone().addScaledVector(ARR,0.1),dt,0.9);
      else if(M==='manos') plano(M,C.clone().add(new V(-0.95,0.95,0.55)),C.clone().addScaledVector(ARR,0.72),dt,0.8);
      else if(M==='bajo') plano(M,C.clone().add(new V(-1.6,-3.4,1.5)),C.clone().addScaledVector(ARR,0.7),dt,0.95);
      else if(M==='estalla') plano(M,C.clone().add(new V(-1.5,-2.2,2.6)),C.clone().lerp(new V(L.x,L.y,L.z),0.3),dt,1);
      else if(M==='golpe') plano(M,new V(X-1.9,0.42,L.z+3.0),new V(X,0.5,L.z+1.5),dt,0.85);
      else if(M==='yace') plano(M,new V(X-1.5,1.7,L.z+2.7),cab,dt,0.8);
      else if(M==='grito'&&h){ const a=h.position; plano(M,new V(a.x+0.95,a.y+1.66,a.z+0.32),new V(a.x,a.y+1.66,a.z),dt,0.75); }
      else plano(M,new V(X-0.6,mz(5,9,tr(t,106.4,112)),L.z+1.9),new V(X,0,L.z+1.5),dt,0.9);
      return true; }
    // ===== «El Teseo rugió»: el despegue y la pérdida del hogar. La torre real no se mueve (el recorrido la necesita): tiemblan, resbalan y caen las cosas de casa, y el polvo hace el resto =====
    let casa=null; function hogar(){ if(casa) return casa; const g=new T.Group(), mt=(c,r,m)=>{ const q=new T.MeshStandardMaterial({color:c,roughness:r,metalness:m||0}); q.color.convertSRGBToLinear(); return q; }, me=(gg,ge,ma,x,y,z)=>{ const q=new T.Mesh(ge,ma); q.position.set(x,y,z); gg.add(q); return q; };
      const taza=new T.Group(), lo=mt(0xe8e0d0,0.4); me(taza,new T.CylinderGeometry(0.045,0.036,0.095,18,1,true),lo,0,0.0475,0).material.side=T.DoubleSide; me(taza,new T.CircleGeometry(0.041,18),mt(0x2a1608,0.15),0,0.074,0).rotation.x=-Math.PI/2; me(taza,new T.TorusGeometry(0.028,0.008,6,14),lo,0.05,0.048,0);
      const tiesto=new T.Group(); me(tiesto,new T.CylinderGeometry(0.2,0.15,0.32,14),mt(0x8a4a30,0.9),0,0.16,0); const ho=mt(0x3f6a34,0.8); for(let i=0;i<11;i++){ const h=new T.Mesh(new T.ConeGeometry(0.035,0.42,4),ho), a=i*2.4, q=0.25+0.55*(i/11); h.position.set(Math.sin(a)*q*0.2,0.32+0.19*Math.cos(q),Math.cos(a)*q*0.2); h.rotation.set(Math.cos(a)*q,0,-Math.sin(a)*q); tiesto.add(h); }
      const silla=new T.Group(), ma=mt(0x7a5636,0.8), fe=mt(0x4a4c50,0.5,0.7); me(silla,new T.BoxGeometry(0.44,0.05,0.44),ma,0,0.445,0); me(silla,new T.BoxGeometry(0.44,0.45,0.04),ma,0,0.725,-0.2); [-1,1].forEach(a=>[-1,1].forEach(b=>me(silla,new T.BoxGeometry(0.04,0.42,0.04),fe,a*0.19,0.21,b*0.19)));
      g.add(taza,tiesto,silla); G.add(g); return casa={g,taza,tiesto,silla}; }
    const caeDe=(q,x,y,z,vx,vz,d,gi)=>{ q.position.set(x+vx*d,y-4.9*d*d,z+vz*d); q.rotation.set(gi*d*1.3*Math.sign(vz||1),0,-gi*d*Math.sign(vx||1)); };
    function despegue(t,dt,p){ const H=hogar(), S=o.TES, P=S.position, tem=t<1?0:t<20?0.006:t<34?0.014:t<38.4?0.03:t<56?0.035:0.01, rz=a=>(Math.random()-0.5)*a; H.g.visible=true; ref=null;
      // la taza vibra con los motores, resbala cuando gime la torre y se cae de la mesa; el tiesto se va por el borde; la silla la tumba el chorro
      { const r=t<5?0:Math.min(1,(t-5)/8)*0.0035, q=Math.pow(tr(t,20,23.3),2); if(t<23.3){ H.taza.position.set(4.95-0.72*q+rz(r),Y+0.78+Math.abs(rz(r)),3.62+0.1*q+rz(r)); H.taza.rotation.set(0,1.2+q*2,q>0.96?(q-0.96)*9:0); } else { const d=Math.min(0.4,t-23.3); caeDe(H.taza,4.2,Y+0.76,3.72,-0.8,0,d,7); if(t>23.72){ H.taza.visible=false; una('rompe',()=>{ sfx('hit'); chispas(new V(3.9,Y+0.05,3.72),3); }); } } if(t<23.6) H.taza.visible=true; }
      { const q=Math.pow(tr(t,23.6,27.4),2.2); if(t<27.4){ H.tiesto.position.set(3+rz(0.004),Y,8.75+0.72*q); H.tiesto.rotation.set(0.5*Math.pow(q,3),q*0.6,0); H.tiesto.visible=true; } else { const d=t-27.4; caeDe(H.tiesto,3,Y-0.02,9.47,0,0.9,d,2.2); H.tiesto.rotation.x+=0.5; H.tiesto.visible=d<2.2; } }
      { const q=tr(t,35.0,36.1), e=q*q; H.silla.position.set(2.2+1.1*sv(tr(t,34.2,37.5)),Y+(q>0?0.04:0),5.2+rz(t>33?0.01:0)); H.silla.rotation.set(0,Math.PI/2,0); H.silla.rotation.z=-e*1.5; if(q>=1) una('silla',()=>sfx('clang')); }
      if(t>39&&t<56&&Math.random()<dt*3) o.escombro(-10+Math.random()*20,10.5+Math.random()*2.5);
      const M=toma(t,[[0,'general'],[3.6,'tobera'],[9.4,'mesa'],[19.8,'taza'],[24.0,'tiesto'],[29.3,'cabina'],[34,'sube'],[38.4,'atras'],[44.6,'fachada'],[50.2,'hogar'],[56,'polvo']])[1], TB=new V(); let giro=0;
      if(M==='general') plano(M,new V(9-t*0.35,Y+3.4,17-t*0.5),new V(P.x+1,P.y+0.6,P.z),dt,0.75);
      else if(M==='tobera'){ o.TOB[0].getWorldPosition(TB); let mx=TB; o.TOB.forEach(q=>{ const w=q.getWorldPosition(new V()); if(w.x+w.z>mx.x+mx.z) mx=w; }); const q=tr(t,3.6,9.4); plano(M,new V(mx.x+mz(2.6,2.0,q),Y+0.42,mx.z+mz(1.9,1.3,q)),new V(mx.x-0.3,mx.y+0.35,mx.z-0.2),dt,0.8); }
      else if(M==='mesa'){ const q=tr(t,9.4,19.8); plano(M,new V(mz(7.6,6.5,q),Y+1.22,mz(4.7,4.35,q)),new V(P.x+2,P.y+1.0,P.z-0.6),dt,0.72); }
      else if(M==='taza') plano(M,new V(5.05,Y+1.12,4.72),new V(Math.max(4.1,H.taza.position.x),Y+0.8,3.66),dt,0.55);
      else if(M==='tiesto') plano(M,new V(4.9,Y+0.5,12.6),new V(3,Math.max(Y-1.9,H.tiesto.position.y+0.25),H.tiesto.position.z),dt,0.75);
      else if(M==='cabina') plano(M,new V(-15.8,Y+2.3,11.6),new V(P.x-2.2,P.y+1.4,P.z),dt,0.75);
      else if(M==='sube') plano(M,new V(4.9,Y+0.5,6.1),new V(mz(0.2,P.x,0.62),mz(Y+0.8,P.y+1.2,0.62),P.z),dt,0.95);
      else if(M==='atras'){ plano(M,new V(P.x+3.6,P.y+3.4,P.z+3.8),new V(3.2,Y-1,3.4),dt,0.95); giro=-0.06-0.1*tr(t,38.4,44.6); }
      else if(M==='fachada') plano(M,new V(-5.5,Y-2.6,18.6),new V(-0.5,Y-4.4,9.4),dt,0.9);
      else if(M==='hogar'){ const q=tr(t,50.2,56); plano(M,new V(8.3,Y+1.9,6.6),new V(4.4,Y+0.65,3.7),dt,0.8); giro=0.24*q*q; }
      else { const q=tr(t,56,65); plano(M,new V(mz(26,33,q),Y+mz(9,13,q),mz(30,38,q)),new V(mz(0,P.x*0.6,q),mz(Y-2,P.y*0.6+Y*0.35,q),mz(2,P.z,q)),dt,0.9); }
      cam.position.x+=rz(tem); cam.position.y+=rz(tem); if(giro) cam.rotateZ(giro); return true; }
    function fin(){ pl=null; ref=null; realza(1,0); hechos={}; Object.keys(F).forEach(k=>{ const g=F[k]; suelta(k); if(g){ g.rotation.x=g.rotation.z=0; if(g.userData.modelo&&window.SENDA_MODELO){ SENDA_MODELO.sostener(g,null); SENDA_MODELO.mirar(g,null); } } }); if(casa) casa.g.visible=false; if(cuerda) cuerda.visible=false; if(gran){ gran.visible=false; gran.userData.de=null; } if(cam.fov!==fov0){ cam.fov=fov0; cam.updateProjectionMatrix(); } }
    return {tirolinas,nadine,caida,despegue,fin}; };
})();
