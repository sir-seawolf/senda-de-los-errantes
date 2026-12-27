/* horizonte.js — el mundo que hay fuera de cada página: sol, lunas y lugares lejanos, a partir de la ficha de datos del mundo (interno, no es contrato).
   Datos: mundos/<mundo>.json, copia que genera JUEGO_QS/tools/croquis_mundo.mjs desde docs/webxr/geografia. Si cambia el croquis, cambia aquí; no se escribe ningún rumbo en las páginas.
   Ejes de todas las páginas: −Z norte, +X este.
   Lo usa estetica.js cuando el estado del cielo trae «momento» (una clave de «momentos» o una hora):
     SENDA_MUNDO.sol(momento) → [x,y,z]      SENDA_MUNDO.lunas(momento) → [{id, dir, radio (rad), luz, color}]
     SENDA_MUNDO.astro(momento) → {dir, luna, color, fuerza, tinte, kTinte}: el astro que manda en la luz (sol, crepúsculo o la luna que más alumbra) y lo que aporta la otra luna
     SENDA_MUNDO.iluminar(direccional, hemi, momento) → orienta la luz principal hacia ese astro; la segunda luna solo tiñe la luz ambiental (ni otra luz ni otro mapa de sombras)
     SENDA_MUNDO.reloj() → {dia, hora} de la partida, o null si no ha empezado      SENDA_MUNDO.ambiente({clave: momento, …}) → la clave más cercana a esa hora (a 3 h o menos) o null
       La hora la mandan los capítulos; ambiente() solo elige cómo se encuentra una página en exploración libre.
     SENDA_MUNDO.mirada('torre','palacio') → {d km, rumbo, bajo, alto, ancho} en radianes
     SENDA_MUNDO.horizonte({scene, cam, malla, E}) → palacio y Central City a su rumbo, altura y tamaño reales, velados por la distancia y el tiempo (E.lluvia).
   Las siluetas van justo por delante de la cúpula: las tapa cualquier edificio de la página. Dos mallas y un programa. */
(function(){
  const T=window.THREE; if(!T) return;
  const rad=Math.PI/180; let D=null, H=null; const P=(location.pathname.split('/').pop()||'').toLowerCase();
  const W=window.SENDA_MUNDO={get listo(){ return !!D; }, get datos(){ return D; }, get dia(){ const r=W.reloj(); return r?r.dia:0; }};
  W.cargar=n=>fetch('mundos/'+n+'.json').then(r=>r.ok?r.json():null).then(j=>{ D=j; }).catch(()=>{});
  const hora=m=>typeof m==='number'?m:(D.momentos&&D.momentos[m])||D.dia.horas/2;
  /* ángulo horario y declinación → dirección, con el sur en +Z y el este en +X */
  const dir=(h,dec)=>{ const l=D.latitud.grados*rad, c=Math.cos(dec), y=Math.sin(l)*Math.sin(dec)+Math.cos(l)*c*Math.cos(h), s=Math.sin(l)*c*Math.cos(h)-Math.cos(l)*Math.sin(dec); return [-c*Math.sin(h),y,s]; };
  W.sol=m=>dir((hora(m)/D.dia.horas-0.5)*Math.PI*2,0);
  W.lunas=m=>D.lunas.map(L=>{ const f=(L.fase_inicial+(W.dia+hora(m)/D.dia.horas)/L.periodo_dias)%1; return {id:L.id,fase:f,dir:dir((hora(m)/D.dia.horas-0.5-f)*Math.PI*2,L.inclinacion*rad),radio:L.diametro_grados*rad/2,luz:L.luz,color:L.color}; });
  const alza=v=>{ const y=Math.max(v[1],0.34), h=Math.hypot(v[0],v[2])||1, k=Math.sqrt(1-y*y)/h; return [v[0]*k,y,v[2]*k]; }; /* cerca del horizonte la luz llega del lado del astro, pero no a ras: 20° como poco */
  W.astro=m=>{ const s=W.sol(m); if(s[1]>-0.27) return {dir:alza(s),luna:null,fuerza:1,kTinte:0}; /* hasta unos 15° por debajo queda resplandor de su lado */
    const L=W.lunas(m).map(l=>Object.assign(l,{k:l.dir[1]>0?l.luz*(0.5-0.5*(l.dir[0]*s[0]+l.dir[1]*s[1]+l.dir[2]*s[2]))*Math.min(1,l.dir[1]*2.2):0})).sort((a,b)=>b.k-a.k); /* luz × parte iluminada × altura */
    return {dir:alza(L[0].dir),luna:L[0].id,color:L[0].color,fuerza:L[0].k,tinte:L[1]&&L[1].color,kTinte:L[1]?Math.min(0.3,L[1].k*1.2):0}; };
  W.iluminar=(L,h,m)=>{ const a=W.astro(m); if(L){ L.userData.dir=(L.userData.dir||new T.Vector3()).fromArray(a.dir); if(!L.castShadow) L.position.copy(L.userData.dir).multiplyScalar(200).add(L.target.position); }
    if(h){ const u=h.userData; if(u.tinte&&h.color.equals(u.tinte)) h.color.copy(u.base); if(a.kTinte>0.01){ u.base=h.color.clone(); const c=new T.Color(a.tinte), y=c.r*0.3+c.g*0.59+c.b*0.11, z=h.color.r*0.3+h.color.g*0.59+h.color.b*0.11; h.color.lerp(c.multiplyScalar(z/y),a.kTinte); u.tinte=h.color.clone(); } else u.tinte=null; } return a; };
  W.reloj=()=>{ const A=window.SENDA_AVENTURA, t=A&&A.estado&&A.estado.tiempo; if(!D||!(t>0)) return null; const h=(D.dia.inicio_hora||0)+t/60; return {dia:Math.floor(h/D.dia.horas),hora:h%D.dia.horas}; };
  W.ambiente=O=>{ const r=W.reloj(); if(!r) return null; let mj=null, q=3; for(const k in O){ let d=Math.abs(hora(O[k])-r.hora); d=Math.min(d,D.dia.horas-d); if(d<=q){ q=d; mj=k; } } return mj; };
  const lugar=id=>D.lugares.find(l=>l.id===id);
  W.aqui=()=>D&&D.lugares.find(l=>l.pagina===P);
  W.mirada=(a,b)=>{ a=typeof a==='string'?lugar(a):a; b=typeof b==='string'?lugar(b):b; const x=b.pos[0]-a.pos[0], n=b.pos[1]-a.pos[1], d=Math.hypot(x,n), m=Math.max(d*1000,1), cae=m*m/(2*D.radioPlaneta.km*1000), el=y=>Math.atan2(y-cae-a.ojo,m); return {d,rumbo:Math.atan2(x,n),bajo:el(b.hito.base),alto:el(b.hito.base+b.hito.alto),ancho:2*Math.atan(b.hito.ancho/2/m)}; };

  /* resplandor de la ciudad en el cielo nocturno, hacia donde está: [x, z, fuerza] */
  W.resplandor=m=>{ const a=W.aqui(); if(!a||a.zona==='ciudad'||W.sol(m)[1]>-0.2) return [0,0,0]; const r=W.mirada(a,'central').rumbo; return [Math.sin(r),-Math.cos(r),0.16]; };

  // ---------- siluetas: R = masa, G = ventana cálida, B = luz fría ----------
  const lienzo=(w,h,f)=>{ const c=document.createElement('canvas'); c.width=w; c.height=h; const g=c.getContext('2d'); let s=17; const r=()=>(s=(s*16807)%2147483647)/2147483647; g.fillStyle='#000'; g.fillRect(0,0,w,h); f(g,w,h,r); const t=new T.CanvasTexture(c); t.generateMipmaps=true; t.minFilter=T.LinearMipmapLinearFilter; t.anisotropy=4; return t; };
  const DIB={
    /* ficha del palacio §1: masa estratificada de esquinas suavizadas, terrazas y grandes cristaleras; suspendido, con la base recogida por debajo */
    palacio:()=>lienzo(512,144,(g,w,h,r)=>{ const capa=(x0,x1,y0,y1,q)=>{ g.fillStyle='#f00'; g.beginPath(); if(g.roundRect) g.roundRect(x0,y0,x1-x0,y1-y0,q); else g.rect(x0,y0,x1-x0,y1-y0); g.fill(); };
      g.fillStyle='#f00'; g.beginPath(); g.moveTo(26,92); g.lineTo(486,92); g.quadraticCurveTo(430,116,330,124); g.lineTo(292,140); g.lineTo(220,140); g.lineTo(182,124); g.quadraticCurveTo(82,116,26,92); g.fill();
      capa(6,506,74,96,8); capa(48,464,50,78,8); capa(104,408,30,54,8); capa(176,336,12,34,7); capa(238,274,2,16,4);
      const fila=(x0,x1,y,a,p)=>{ for(let x=x0;x<x1;x+=6) if(r()<p){ g.fillStyle=r()<0.88?'rgb(150,255,0)':'rgb(150,0,255)'; g.fillRect(x,y,4,a); } };
      fila(16,496,80,8,0.72); fila(58,454,57,12,0.82); fila(114,398,36,11,0.8); fila(184,328,18,9,0.7); g.fillStyle='rgb(150,0,255)'; for(let x=60;x<460;x+=40) g.fillRect(x,104-Math.abs(256-x)*0.05,8,3); }),
    /* Central City: la zona pulida de la ciudad; torres más altas hacia el centro */
    central:()=>lienzo(1024,160,(g,w,h,r)=>{ for(let k=0;k<150;k++){ const x=r()*w, u=1-Math.abs(x/w-0.5)*2, a=h*(0.14+r()*(0.22+0.64*u*u)), b=8+r()*22; g.fillStyle='rgb('+(150+r()*105|0)+',0,0)'; g.fillRect(x-b/2,h-a,b,a); if(r()<0.2) g.fillRect(x-1,h-a-10,2,10); for(let y=h-a+4;y<h-3;y+=5) for(let q=x-b/2+2;q<x+b/2-2;q+=4) if(r()<0.26){ g.fillStyle=r()<0.7?'rgb(150,255,0)':'rgb(150,0,255)'; g.fillRect(q,y,2,2); } } })
  };
  const VS='#include <common>\n#include <logdepthbuf_pars_vertex>\nvarying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);\n#include <logdepthbuf_vertex>\n}';
  const FS='#include <logdepthbuf_pars_fragment>\nuniform sampler2D uM; uniform vec3 uS; uniform float uA,uZ,uB; varying vec2 vU; void main(){\n#include <logdepthbuf_fragment>\n vec3 t=texture2D(uM,vU).rgb; float m=smoothstep(0.08,0.5,t.r)*mix(1.0,smoothstep(0.0,0.45,vU.y),uB); vec2 z=smoothstep(vec2(0.0),vec2(0.5),t.gb); /* de lejos la textura promedia ventana y muro: se recupera el brillo */ vec3 l=(vec3(1.0,0.76,0.46)*z.x+vec3(0.5,0.8,1.0)*z.y)*uZ; float a=max(m*uA,max(l.r,l.b)*mix(1.0,smoothstep(0.0,0.3,vU.y),uB)); gl_FragColor=vec4(mix(uS,l+uS*uA,clamp(max(l.r,l.b)*1.4,0.0,1.0)),a); }';
  function crear(id,m,R){ const a=m.ancho, t=DIB[id](), h0=Math.tan(Math.max(m.bajo,-0.03))*R, h1=Math.tan(m.alto)*R, g=new T.CylinderGeometry(R,R,h1-h0,id==='central'?24:4,1,true,-a/2,a); g.translate(0,(h0+h1)/2,0); /* visto desde dentro: la textura se invierte */ const uv=g.attributes.uv; for(let i=0;i<uv.count;i++) uv.setX(i,1-uv.getX(i));
    const q=new T.Mesh(g,new T.ShaderMaterial({uniforms:{uM:{value:t},uS:{value:new T.Color()},uA:{value:0},uZ:{value:0},uB:{value:id==='central'?1:0}},vertexShader:VS,fragmentShader:FS,transparent:true,depthWrite:false,side:T.BackSide,fog:false})); q.name='horizonte_'+id; q.renderOrder=-1; q.rotation.y=Math.PI-m.rumbo; q.userData={d:m.d,alto:m.bajo>0.05,sr:1}; return q; }
  const _v=new T.Vector3(), _c=new T.Color();
  W.horizonte=({scene,cam,malla,E})=>{ if(H===null){ const a=W.aqui(); H=[]; if(a&&a.zona==='ciudad'){ /* desde la selva los tapan los árboles: de noche solo se adivina el resplandor (estetica.js) */ malla.geometry.computeBoundingSphere(); const R=malla.geometry.boundingSphere.radius*0.94; ['central','palacio'].forEach(id=>{ const m=W.mirada(a,id); if(m.d<0.3||m.ancho<0.35*rad) return; const q=crear(id,m,R); scene.add(q); H.push(q); }); } }
    if(!H.length) return; cam.getWorldPosition(_v); const cl=E.clave+(E.lluvia?'l':''), V=E.lluvia?D.visibilidad.lluvia_km:D.visibilidad.bruma_km;
    H.forEach(q=>{ q.visible=malla.visible; q.position.copy(_v); if(q.userData.cl===cl) return; q.userData.cl=cl; const U=q.material.uniforms, k=q.userData.d/(V*(q.userData.alto?(E.lluvia?1.5:2.2):1)); /* la bruma es de niveles bajos: lo que flota por encima se ve más limpio */ /* la masa se vela antes que las luces */ U.uA.value=Math.exp(-1.6*k); U.uZ.value=Math.exp(-0.8*k)*(W.sol(E.momento)[1]<-0.1?1.5:0.7); U.uS.value.set(E.medio).lerp(_c.set(0x000000),0.45); }); };
  W.pronto=W.cargar('oasis');
})();
