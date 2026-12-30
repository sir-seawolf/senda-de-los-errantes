/* niebla.js — láminas de niebla (interno, no es contrato). Bancos bajos y jirones entre torres, sin cálculo volumétrico: unas pocas láminas que miran a la cámara
   girando solo sobre su eje vertical, con un ruido que se desplaza despacio. Todas en una llamada de dibujo.
   Se funden por los bordes, por abajo y cerca de la cámara, así que no cortan el suelo ni tapan a quien se tiene delante. Lo caro es la superficie que cubren: pocas y bajas.
     SENDA_NIEBLA.poner(grupo, [[x,y,z,ancho,alto,opacidad],…], {color:()=>THREE.Color, luz:{p:Vector3 (mundo), color, fuerza:()=>n, radio}, cerca:4, viento:0.03}) → malla
   «y» es la base de la lámina. «luz»: un fuego o un foco que tiñe la niebla de alrededor. Quien pida menos movimiento en su sistema, la ve quieta. ?niebla=0 la quita. */
(function(){ if(!window.THREE) return; const T=THREE, calma=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches, no=/[?&]niebla=0/.test(location.search);
  let tex=null; function ruido(){ if(tex) return tex; const n=128, c=document.createElement('canvas'); c.width=c.height=n; const g=c.getContext('2d'), im=g.createImageData(n,n), S=[4,8,16,32].map((k,o)=>{ const r=[]; let s=97+o*31; for(let i=0;i<k*k;i++){ s=(s*16807)%2147483647; r.push(s/2147483647); } return [k,r]; });
    for(let y=0;y<n;y++) for(let x=0;x<n;x++){ let v=0, a=0.52; for(const [k,r] of S){ const u=x/n*k, w=y/n*k, i=u|0, j=w|0, fu=u-i, fw=w-j, su=fu*fu*(3-2*fu), sw=fw*fw*(3-2*fw), q=(p,h)=>r[(h%k)*k+(p%k)]; v+=a*((q(i,j)*(1-su)+q(i+1,j)*su)*(1-sw)+(q(i,j+1)*(1-su)+q(i+1,j+1)*su)*sw); a*=0.5; } const p=(y*n+x)*4; im.data[p]=im.data[p+1]=im.data[p+2]=Math.round(v*255); im.data[p+3]=255; }
    g.putImageData(im,0,0); tex=new T.CanvasTexture(c); tex.wrapS=tex.wrapT=T.RepeatWrapping; return tex; }
  const VS='#include <common>\n#include <logdepthbuf_pars_vertex>\nattribute vec4 aL; varying vec2 vU; varying vec3 vP; varying float vA, vS;\n'
    +'void main(){ vec3 c=(modelMatrix*instanceMatrix*vec4(0.0,0.0,0.0,1.0)).xyz; vec3 d=cameraPosition-c; d.y=0.0; d=normalize(d+vec3(1e-4,0.0,0.0)); vec3 r=vec3(d.z,0.0,-d.x);\n'
    +' vP=c+r*position.x*aL.x+vec3(0.0,(position.y+0.5)*aL.y,0.0); vU=uv; vA=aL.z; vS=aL.w; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.0);\n#include <logdepthbuf_vertex>\n}';
  const FS='#include <common>\n#include <logdepthbuf_pars_fragment>\nuniform sampler2D uR; uniform float uT, uCe, uO, uRa; uniform vec3 uC, uLp, uLc; varying vec2 vU; varying vec3 vP; varying float vA, vS;\n'
    +'void main(){\n#include <logdepthbuf_fragment>\n vec2 e=vU*2.0-1.0; float b=(1.0-smoothstep(0.35,1.0,abs(e.x)))*smoothstep(0.0,0.3,vU.y)*(1.0-smoothstep(0.35,1.0,vU.y));\n'
    +' float n=texture2D(uR,vec2(vU.x*0.9+vS+uT,vU.y*0.45+vS*3.1)).r, m=texture2D(uR,vec2(vU.x*1.9+vS*1.7-uT*1.6,vU.y*0.8-uT*0.3)).r; float k=smoothstep(0.32,0.78,n*0.65+m*0.35);\n'
    +' float a=vA*uO*b*k*smoothstep(uCe*0.35,uCe*1.6,distance(cameraPosition,vP)); if(a<0.004) discard;\n'
    +' vec3 q=vP-uLp; gl_FragColor=vec4(uC+uLc/(1.0+dot(q,q)/(uRa*uRa)*4.0),a);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}';
  function poner(par,L,o){ o=o||{}; const g=new T.PlaneGeometry(1,1), A=new Float32Array(L.length*4), q=new T.InstancedMesh(g,null,L.length), M=new T.Matrix4(), caja=new T.Box3(), v=new T.Vector3();
    L.forEach((l,i)=>{ q.setMatrixAt(i,M.makeTranslation(l[0],l[1],l[2])); A.set([l[3],l[4],l[5],(i*0.377)%1],i*4); [[-1,0],[1,1]].forEach(([s,t])=>caja.expandByPoint(v.set(l[0]+s*l[3]/2,l[1]+t*l[4],l[2]+s*l[3]/2))); }); g.setAttribute('aL',new T.InstancedBufferAttribute(A,4)); g.boundingSphere=caja.getBoundingSphere(new T.Sphere()); g.boundingBox=caja;
    const U={uR:{value:ruido()},uT:{value:0},uCe:{value:o.cerca||4},uO:{value:1},uRa:{value:o.luz&&o.luz.radio||4},uC:{value:new T.Color(0x8890a0)},uLp:{value:new T.Vector3()},uLc:{value:new T.Color(0)}};
    q.material=new T.ShaderMaterial({uniforms:U,vertexShader:VS,fragmentShader:FS,transparent:true,depthWrite:false,side:T.DoubleSide,fog:false}); q.name='niebla_laminas'; q.renderOrder=4; q.castShadow=q.receiveShadow=false; q.userData.fijo=true; q.raycast=()=>{}; q.visible=!no; const cl=o.luz?new T.Color(o.luz.color||0xff9a50).convertSRGBToLinear():null;
    q.onBeforeRender=()=>{ U.uT.value=calma?0:(performance.now()/1000*(o.viento||0.03))%1000; if(o.color){ const c=o.color(); if(c) U.uC.value.copy(c); } if(o.opacidad) U.uO.value=o.opacidad(); if(cl){ U.uLp.value.copy(o.luz.p); U.uLc.value.copy(cl).multiplyScalar(o.luz.fuerza?o.luz.fuerza():1); } }; par.add(q); return q; }
  window.SENDA_NIEBLA={poner}; })();
