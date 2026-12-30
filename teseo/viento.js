/* viento.js — telas que se mueven con el viento (interno, no es contrato). Ropa tendida, lonas colgadas, estandartes, cortinas.
   No simula nada: dobla la malla en el sombreador de vértices. No cuesta procesador ni añade llamadas de dibujo.
   La tela tiene que colgar por arriba: el borde de uv.y = 1 no se mueve y el de uv.y = 0 es el que más. Conviene partirla un poco (4 × 4 basta).
     SENDA_VIENTO.tela(material, {fuerza:0.09, pliegue:7})     fuerza en metros en el borde libre (en unidades de la pieza si está escalada)
     SENDA_VIENTO.colada(THREE, grupo, [[x,y,z,ry,ancho,alto,color],…], opciones) → una sola malla instanciada; «y» es el centro de la prenda
     SENDA_VIENTO.racha = 1                                     viento general (0 = calma). Quien pida menos movimiento en su sistema, lo ve en calma. */
(function(){ const calma=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  const V=window.SENDA_VIENTO={racha:1}, uV={get value(){ return (performance.now()/1000)%6283.185; }}, uR={get value(){ return calma?0:V.racha; }};
  V.tela=function(m,o){ o=o||{}; const f=(o.fuerza||0.09).toFixed(4), k=(o.pliegue||7).toFixed(3);
    m.onBeforeCompile=sh=>{ sh.uniforms.uVt=uV; sh.uniforms.uVr=uR;
      sh.vertexShader='uniform float uVt,uVr;\n'+sh.vertexShader
        .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
 vec4 vtO=modelMatrix*
 #ifdef USE_INSTANCING
  instanceMatrix*
 #endif
  vec4(0.0,0.0,0.0,1.0);
 float vtP=vtO.x*1.3+vtO.z*2.1+vtO.y*0.7, vtL=(1.0-uv.y); vtL*=vtL;
 float vtG=uVr*(0.55+0.45*sin(uVt*0.37+vtO.x*0.08+vtO.z*0.05)); /* la racha recorre la calle */
 float vtF=uv.x*${k}+vtP;
 float vtD=${f}*vtG*vtL*(0.55*sin(uVt*1.25+vtP)+0.30*sin(uVt*2.3+vtF)+0.15*sin(uVt*3.9+vtF*1.9));
 vec3 vtN=objectNormal;
 objectNormal=normalize(objectNormal+vec3(-1.0,0.0,0.0)*(${f}*${k}*vtG*vtL*(0.30*cos(uVt*2.3+vtF)+0.28*cos(uVt*3.9+vtF*1.9))));`)
        .replace('#include <begin_vertex>','#include <begin_vertex>\n transformed+=vtN*vtD; transformed.y+=abs(vtD)*0.18;'); };
    m.customProgramCacheKey=()=>'senda-viento'+f+k; m.userData.vivo=true; m.needsUpdate=true; return m; };
  /* prendas: camiseta, pantalón, sábana con cenefa y toalla, en blanco con sus pliegues; el color lo pone cada pieza */
  let PR=null; function prendas(T){ if(PR) return PR; const c=document.createElement('canvas'); c.width=512; c.height=160; const g=c.getContext('2d');
    const pliegues=(x,w,h,n)=>{ g.save(); g.globalCompositeOperation='source-atop'; for(let i=0;i<n;i++){ const a=x+(i+0.5)*w/n; const d=g.createLinearGradient(a-w/n/2,0,a+w/n/2,0); d.addColorStop(0,'rgba(0,0,0,.20)'); d.addColorStop(0.5,'rgba(0,0,0,0)'); d.addColorStop(1,'rgba(0,0,0,.14)'); g.fillStyle=d; g.fillRect(a-w/n/2,0,w/n+1,h); } g.restore(); };
    g.fillStyle='#fff'; g.beginPath(); [[8,8],[46,4],[64,16],[82,4],[120,8],[124,56],[98,58],[96,150],[32,150],[30,58],[4,56]].forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y)); g.fill();
    g.beginPath(); [[158,4],[226,4],[236,154],[202,154],[193,60],[182,154],[148,154]].forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y)); g.fill(); g.fillRect(260,4,120,146); g.fillRect(404,4,84,120);
    pliegues(0,128,160,5); pliegues(140,104,160,6); pliegues(260,120,160,7); pliegues(404,84,160,4); g.fillStyle='rgba(0,0,0,.22)'; g.fillRect(260,132,120,5); g.fillRect(404,104,84,4); g.fillRect(404,112,84,4); g.fillRect(158,14,68,2);
    PR=new T.CanvasTexture(c); PR.anisotropy=4; return PR; }
  /* o.lisa: paños enteros sin recortar (lonas, cortinas) */
  V.colada=function(T,grp,L,o){ if(!L.length) return null; o=o||{}; const lisa=!!o.lisa, m=V.tela(new T.MeshStandardMaterial(Object.assign({color:0xffffff,roughness:0.95,side:T.DoubleSide},lisa?(o.map?{map:o.map}:{}):{map:prendas(T),alphaTest:0.5})),o), G=new T.PlaneGeometry(1,1,5,4);
    if(!lisa){ const f=m.onBeforeCompile, k=m.customProgramCacheKey(); m.onBeforeCompile=sh=>{ f(sh); sh.vertexShader='attribute float prenda;\n'+sh.vertexShader.replace('#include <uv_vertex>','vUv=vec2((uv.x+prenda)*0.25,uv.y);'); }; m.customProgramCacheKey=()=>k+'p'; G.setAttribute('prenda',new T.InstancedBufferAttribute(Float32Array.from(L,(q,i)=>(i*7+(i>>2))%4),1)); }
    const I=new T.InstancedMesh(G,m,L.length), d=new T.Object3D(), c=new T.Color();
    L.forEach(([x,y,z,ry,w,h,col],i)=>{ d.position.set(x,y,z); d.rotation.set(0,ry||0,0); d.scale.set(w,h,1); d.updateMatrix(); I.setMatrixAt(i,d.matrix); I.setColorAt(i,c.setHex(col).convertSRGBToLinear()); }); I.name='colada'; I.frustumCulled=false; grp.add(I); return I; };
})();
