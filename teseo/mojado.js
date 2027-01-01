/* mojado.js — suelos mojados para cualquier escenario (D36; interno, no es contrato). Dos piezas que comparten el mismo dibujo de charcos, así que el reflejo cae donde hay agua:
     SENDA_MOJADO.suelo(material,{charcos:0.5, escala:0.13, cuanto:()=>1})
        → el propio material del suelo se encharca: donde hay agua es más oscuro, liso y brillante. No añade mallas ni llamadas. Vale para MeshStandardMaterial.
          charcos: parte del suelo con agua (0–1). cuanto(): 1 mojado, 0 seco (la lluvia para y se seca).
     SENDA_MOJADO.luces(grupo, [[x,z,altura,color,ancho,fuerza],…], {y, charcos, escala, cuanto}) → malla
        → el reflejo roto de cada lámpara o neón, alargado hacia quien mira y colocado donde lo pondría un espejo. Todos en una llamada de dibujo.
   «y»: altura del suelo. perfiles.js («mojado») lo apaga. No es un espejo: no refleja personas ni paredes. */
(function(){ if(!window.THREE) return; const T=THREE, PF=window.SENDA_PERFIL; let tex=null;
  /* ruido que se repite: R, manchas grandes (dónde hay agua); G, grano medio (bordes); B, grano fino (ondas) */
  function ruido(){ if(tex) return tex; const n=128, c=document.createElement('canvas'); c.width=c.height=n; const g=c.getContext('2d'), im=g.createImageData(n,n); let s=911; const capa=k=>{ const r=[]; for(let i=0;i<k*k;i++){ s=(s*16807)%2147483647; r.push(s/2147483647); } return (x,y)=>{ const u=x/n*k, w=y/n*k, i=u|0, j=w|0, f=u-i, h=w-j, a=f*f*(3-2*f), b=h*h*(3-2*h), q=(p,o)=>r[(o%k)*k+p%k]; return (q(i,j)*(1-a)+q(i+1,j)*a)*(1-b)+(q(i,j+1)*(1-a)+q(i+1,j+1)*a)*b; }; };
    const A=capa(4), B=capa(9), C=capa(18), D=capa(40), E=capa(64); for(let y=0;y<n;y++) for(let x=0;x<n;x++){ const p=(y*n+x)*4; im.data[p]=255*(A(x,y)*0.5+B(x,y)*0.32+C(x,y)*0.18); im.data[p+1]=255*(C(x,y)*0.55+D(x,y)*0.45); im.data[p+2]=255*(D(x,y)*0.4+E(x,y)*0.6); im.data[p+3]=255; }
    g.putImageData(im,0,0); tex=new T.CanvasTexture(c); tex.wrapS=tex.wrapT=T.RepeatWrapping; tex.anisotropy=4; return tex; }
  /* agua(p): 0 seco, 1 charco. El umbral sale de la parte pedida; el ruido está centrado en 0,5 */
  const AGUA='uniform sampler2D uMr; uniform vec3 uMo; float agua(vec2 p){ vec3 a=texture2D(uMr,p*uMo.x).rgb; float v=a.r+(a.g-0.5)*0.10, u=0.5+(0.5-uMo.y)*0.42; return smoothstep(u-0.02,u+0.045,v)*uMo.z; }\n';
  const U=o=>({uMr:{value:ruido()},uMo:{value:new T.Vector3((o.escala||0.13)*0.5,o.charcos==null?0.4:o.charcos,1)}});
  function suelo(m,o){ o=o||{}; const u=U(o), antes=m.onBeforeCompile, k0=m.customProgramCacheKey(); /* un material ya retocado no comparte programa con otro */ m.userData.vivo=true; m.userData.mojado=u;
    m.onBeforeCompile=function(sh,r){ if(antes) antes.call(this,sh,r); Object.assign(sh.uniforms,u); sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vMo;').replace('#include <project_vertex>','#include <project_vertex>\n vMo=(modelMatrix*vec4(transformed,1.0)).xz;');
      sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vMo;\n'+AGUA)
        .replace('#include <map_fragment>','#include <map_fragment>\n float moA=agua(vMo); diffuseColor.rgb*=mix(1.0,0.42,moA)*mix(1.0,0.8,uMo.z);')
        .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor*mix(1.0,0.82,uMo.z),0.07,moA);')
        .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n normal=normalize(mix(normal,geometryNormal,moA*0.94));'); };
    m.customProgramCacheKey=()=>'senda-mojado|'+k0; m.needsUpdate=true; if(o.cuanto) LISTA.push([u,o.cuanto,o.seca||6]); return m; }
  const LISTA=[]; let t0=0; function paso(t){ requestAnimationFrame(paso); const dt=Math.min(0.1,(t-t0)/1000||0); t0=t; LISTA.forEach(([u,f,s])=>{ const k=f(), v=u.uMo.value; v.z+=(k-v.z)*Math.min(1,dt/s*3); }); } requestAnimationFrame(paso); /* se moja y se seca poco a poco */
  const VS='#include <common>\n#include <logdepthbuf_pars_vertex>\nattribute vec4 aL; attribute vec3 aC; uniform float uY; varying vec2 vU, vP; varying vec3 vC; varying float vK;\n'
    +'void main(){ vec2 d=cameraPosition.xz-aL.xy; float D=max(length(d),0.01); d/=D; float hc=max(cameraPosition.y-uY,0.2), c=D*aL.z/(aL.z+hc); /* punto del espejo */\n'
    +' float a=c*0.5, b=min(c*1.5+0.6,D-0.25), w=aL.w*(0.75+0.35*c/max(aL.z,1.0)); vec2 q=aL.xy+d*mix(a,b,uv.y)+vec2(-d.y,d.x)*position.x*w; vU=vec2(position.x*2.0,uv.y); vP=q; vC=aC; vK=smoothstep(0.3,1.6,D)*(1.0-smoothstep(38.0,60.0,D))*step(a,b)*step(0.0,cameraPosition.y-uY); gl_Position=projectionMatrix*viewMatrix*vec4(q.x,uY,q.y,1.0);\n#include <logdepthbuf_vertex>\n}';
  const FS='#include <common>\n#include <logdepthbuf_pars_fragment>\n'+AGUA+'varying vec2 vU, vP; varying vec3 vC; varying float vK;\nvoid main(){\n#include <logdepthbuf_fragment>\n vec3 n=texture2D(uMr,vP*0.37).rgb, f=texture2D(uMr,vP*1.3+n.rg*0.2).rgb; float ag=agua(vP);\n'
    +' float u=vU.x+(n.g-0.5)*mix(1.5,0.35,ag); float ba=exp(-u*u*mix(3.0,9.0,ag)); float lo=smoothstep(0.0,0.22,vU.y)*(1.0-smoothstep(0.45,1.0,vU.y));\n'
    +' float gr=mix(smoothstep(0.55,0.8,f.b)*0.4+0.10,(0.35+0.85*smoothstep(0.36,0.64,texture2D(uMr,vec2(vU.x*0.1+vC.g,vU.y*1.9+vC.r)).g))*(0.85+0.15*f.g),ag); /* asfalto: destellos sueltos en el grano; charco: mancha limpia */\n'
    +' float k=ba*lo*gr*vK*uMo.z*mix(0.5,1.0,ag)*smoothstep(1.0,0.82,abs(vU.x)); if(k<0.004) discard; vec3 l=vC*k*0.5; gl_FragColor=vec4(l/(1.0+1.6*max(l.r,max(l.g,l.b))),1.0);\n#include <encodings_fragment>\n}';
  function luces(par,L,o){ o=o||{}; const g=new T.PlaneGeometry(1,1), A=new Float32Array(L.length*4), C=new Float32Array(L.length*3), k=new T.Color(), caja=new T.Box3(), v=new T.Vector3(), y=(o.y||0)+0.012; L.forEach(([x,z,h,c,w,f],i)=>{ A.set([x,z,h,w||1],i*4); k.set(c).convertSRGBToLinear().multiplyScalar(f==null?1:f); C.set([k.r,k.g,k.b],i*3); caja.expandByPoint(v.set(x-25,y,z-25)); caja.expandByPoint(v.set(x+25,y,z+25)); });
    const q=new T.InstancedMesh(g,null,L.length), u=Object.assign(U(o),{uY:{value:y}}), M=new T.Matrix4(); for(let i=0;i<L.length;i++) q.setMatrixAt(i,M); g.setAttribute('aL',new T.InstancedBufferAttribute(A,4)); g.setAttribute('aC',new T.InstancedBufferAttribute(C,3)); g.boundingBox=caja; g.boundingSphere=caja.getBoundingSphere(new T.Sphere());
    q.material=new T.ShaderMaterial({uniforms:u,vertexShader:VS,fragmentShader:FS,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,fog:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}); q.name='mojado_luces'; q.renderOrder=2; q.castShadow=q.receiveShadow=false; q.userData.sr=1; q.userData.vivo=true; q.userData.sinColision=true; q.raycast=()=>{};
    const ve=()=>{ q.visible=!PF||PF.v('mojado')>0; }; ve(); addEventListener('senda-perfil',ve); if(o.cuanto) LISTA.push([u,o.cuanto,o.seca||6]); par.add(q); return q; }
  window.SENDA_MOJADO={suelo,luces};
})();
