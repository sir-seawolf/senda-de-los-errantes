/* FACHADAS DE MÓDULOS (Oasis): lo que se repite cientos de veces en la calle.
   · modulos(): las piezas de ladrillo del catálogo. De cerca, el modelo; a partir de CERCA metros, un plano por módulo con la imagen del propio modelo
     (se hace una vez al cargar, no se descarga nada). No entran en el mapa de sombras: sobresalen 26 cm de una torre que ya da la suya.
   · interiores(): INTERIOR SIMULADO. Un plano por ventana cuyo sombreador traza la mirada dentro de una habitación de caja (pared, suelo, techo, lámpara, un mueble,
     cortinas o estor). Da profundidad al caminar sin una sola pieza dentro. Solo para ventanas a las que no se puede entrar.
     Dos triángulos por ventana y una llamada para toda la calle. Lo que hay en cada piso sale de su posición: es siempre el mismo.
   Uso: SENDA_FACHADAS.modulos(nombre,[[x,y,z,ry,esc,0,0,color]…],grupo) · .interiores([[x,y,z,ry]…],grupo,luz) · .hora(0–1): cuántas y cuánto lucen. */
(function(){ const T=window.THREE; if(!T) return;
  const CERCA=26, U={uLuz:{value:0.8},uT:{value:0},uCielo:{value:new T.Color(0x5a5560)}};
  function modulos(n,L,par){ const v=n==='ladrillo_ventana'; return SENDA_PROPS.instancias('fachadas',n,L,par,{sombra:false,sin:['MI_FakeInterior','MI_Glass'] /* el reflejo del cristal lo pone el interior simulado */,lod:v?{cerca:CERCA,plana:0.02}:false}); }
  const VS=`varying vec3 vP; varying vec3 vR; varying vec3 vS;`, FS=`uniform float uLuz,uT; uniform vec3 uCielo;
    float hs(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
    float caja(vec2 p,vec2 c,vec2 m){ vec2 d=abs(p-c)-m; return 1.-smoothstep(0.,.02,max(d.x,d.y)); }
    vec3 cuarto(vec3 P,vec3 V,vec3 Q){ vec3 s=floor(Q*7.+.5); float a=hs(s), b=hs(s+7.1), c=hs(s+19.7), e=hs(s+31.3); vec3 r=normalize(V)+vec3(1e-4);
      float tq=floor(uT/75.+e*9.); bool on=hs(s+tq*.37)<.10+.42*uLuz; /* alguien enciende o apaga cada poco más de un minuto, cada piso a su hora */ float D=1.7+1.6*b; vec3 M=vec3(1.0,1.35,D);              /* media anchura, media altura, fondo */
      vec3 o=vec3(P.xy,0.), q; q.xy=(sign(r.xy)*M.xy-o.xy)/r.xy; q.z=-D/r.z; float t=min(q.x,min(q.y,q.z)); vec3 h=o+r*t;
      vec3 pared=b<.3?vec3(.62,.50,.36):b<.55?vec3(.42,.50,.46):b<.8?vec3(.58,.42,.38):vec3(.50,.50,.54), k; float pr=-h.z/D;
      if(t==q.z){ k=pared; float x=h.x, y=h.y+M.y; vec2 p=vec2(x,y);
        if(c<.34){ k=mix(k,vec3(.16,.10,.07),caja(p,vec2(-.35,1.0),vec2(.38,1.0))); k=mix(k,vec3(.24,.16,.11),caja(p,vec2(-.35,1.0),vec2(.30,.90))); }  /* puerta */
        else if(c<.68){ float E=caja(p,vec2(.2,1.05),vec2(.6,1.05)); vec2 g=vec2(floor((x+.4)*14.),floor(y*2.6)); float l=hs(vec3(g,s.x)); vec3 lib=mix(vec3(.5,.2,.15),vec3(.2,.32,.42),l)*(.5+.8*fract(l*7.)); float bal=step(.12,fract(y*2.6))*step(fract(y*2.6),.55+.35*l); k=mix(k,mix(vec3(.14,.09,.06),lib,bal),E); }  /* estantería */
        else { k=mix(k,vec3(.10,.08,.07),caja(p,vec2(.05,1.65),vec2(.42,.3))); k=mix(k,mix(vec3(.7,.55,.3),vec3(.25,.4,.45),e),caja(p,vec2(.05,1.65),vec2(.37,.25))); }  /* cuadro */
        k*=1.-.35*smoothstep(.55,1.,abs(x)); }
      else if(t==q.y) k=r.y>0.?vec3(.66,.62,.56):vec3(.24,.16,.11)*(.8+.35*step(.5,fract(h.x*4.)));
      else k=pared*.82;
      float tm=-D*.55/r.z; if(tm<t){ vec3 m=o+r*tm; vec2 p=vec2(m.x,m.y+M.y); float w=e<.35?caja(p,vec2(.25,.42),vec2(.62,.42)):e<.6?max(caja(p,vec2(-.35,.36),vec2(.5,.05)),max(caja(p,vec2(-.75,.18),vec2(.04,.18)),caja(p,vec2(.05,.18),vec2(.04,.18)))):0.; k=mix(k,e<.18?vec3(.30,.16,.14):vec3(.20,.22,.26),w); }  /* sofá o mesa, a medio fondo */
      if(on&&b>.5){ float px=(sin(uT*.21+a*40.)+.5*sin(uT*.13+c*30.))*.75, tp=-D*.4/r.z; if(tp<t){ vec3 m=o+r*tp; vec2 p=vec2(m.x-px,m.y+M.y); float per=max(1.-smoothstep(.115,.135,length((p-vec2(0.,1.58))*vec2(1.,.85))),caja(p,vec2(0.,1.02+.02*sin(uT*2.+a*9.)),vec2(.21,.36))); per=max(per,caja(p,vec2(0.,.4),vec2(.15,.4))); k=mix(k,vec3(.10,.075,.07)+.10*vec3(e,.4,c),per); } }  /* alguien que va y viene por la habitación */
      vec3 L=vec3(0.,M.y-.35,-D*.5); float d=length(h-L); vec3 tono=c<.55?vec3(1.,.72,.42):c<.85?vec3(1.,.84,.62):e<.5?vec3(.72,.86,1.):vec3(1.,.55,.72);
      vec3 luz=on?tono*(.35+1.5/(1.+1.6*d*d)):vec3(.030,.032,.046)*(1.+1.4*(1.-pr)); k*=luz;
      float tl=-D*.5/r.z; vec3 l=o+r*tl; float lam=1.-smoothstep(.10,.15,length((l.xy-vec2(0.,M.y-.33))*vec2(1.,1.5))); if(on&&tl<=t+.01) k=mix(k,tono*2.1,lam);
      float tc=-.10/r.z; vec2 p=(o+r*tc).xy; float ap=hs(s+3.3), pl=.72+.28*sin(p.x*46.+sin(p.y*3.)*.6);                                    /* cortinas a 10 cm del cristal */
      vec3 tela=mix(vec3(.62,.55,.44),vec3(.40,.24,.24),step(.6,e))*pl; vec3 tl2=on?tono*.62:vec3(.05,.052,.07);
      if(ap<.55){ float ab=.16+.30*b; k=mix(k,tela*tl2,smoothstep(ab-.01,ab+.01,abs(p.x))); }
      else if(ap<.75){ float bj=M.y*.55-1.5*c; float es=step(bj,p.y); k=mix(k,vec3(.60,.54,.42)*(.86+.14*step(.5,fract(p.y*14.)))*tl2,es); }
      float F=pow(1.-abs(r.z),3.); k=k*(.6+.4*uLuz)*(1.-.5*F)+uCielo*(.05+.42*F)*step(.02,fract(P.x*.5+P.y*.31+.4)); /* cielo reflejado en el cristal, más cuanto más de lado se mira */ return k; }`;
  function material(){ const m=new T.MeshBasicMaterial({color:0xffffff}); m.name='interior_simulado'; m.customProgramCacheKey=()=>'interior1';
    m.onBeforeCompile=s=>{ Object.assign(s.uniforms,U); s.vertexShader=VS+'\n'+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
      { mat4 W=modelMatrix*instanceMatrix; vec3 q=(W*vec4(position,1.)).xyz-cameraPosition; vR=vec3(dot(q,normalize(W[0].xyz)),dot(q,normalize(W[1].xyz)),dot(q,normalize(W[2].xyz))); vP=position; vS=W[3].xyz; }`);
      s.fragmentShader='varying vec3 vP; varying vec3 vR; varying vec3 vS;\n'+FS+'\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb=cuarto(vP,vR,vS);'); }; return m; }
  /* 1,8 × 2,6 m: algo mayor que el hueco del ladrillo, que la recorta */
  function interiores(L,par,luz,w,h){ if(luz!=null) hora(luz); if(!L.length) return null; const im=new T.InstancedMesh(new T.PlaneGeometry(w||1.8,h||2.6),material(),L.length), o=new T.Object3D();
    L.forEach(([x,y,z,ry],i)=>{ o.position.set(x,y,z); o.rotation.set(0,ry||0,0); o.updateMatrix(); im.setMatrixAt(i,o.matrix); }); im.name='interiores'; im.frustumCulled=false; im.userData.vivo=true; im.onBeforeRender=pulso; par.add(im); return im; }
  /* marcos de ventana de chapa con repisa (contenedores habitados): una pieza para todos. Mismas posiciones que interiores() */
  function marcos(L,par,w,h,color){ if(!L.length) return null; const P=[],N=[],I=[], pon=(sx,sy,sz,x,y,z)=>{ const g=new T.BoxGeometry(sx,sy,sz), b=P.length/3; g.translate(x,y,z); P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); for(const i of g.index.array) I.push(b+i); }; const e=0.055;
    [-1,1].forEach(s=>{ pon(e,h+2*e,0.09,s*(w+e)/2,0,0.02); pon(w,e,0.09,0,s*(h+e)/2,0.02); }); pon(0.03,h,0.05,0,0,0.015); pon(w+0.22,0.035,0.17,0,-h/2-e-0.01,0.07);
    const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(P,3)); g.setAttribute('normal',new T.Float32BufferAttribute(N,3)); g.setIndex(I); const im=new T.InstancedMesh(g,new T.MeshStandardMaterial({color:color||0x6a655e,metalness:0.5,roughness:0.6}),L.length), o=new T.Object3D();
    L.forEach(([x,y,z,ry],i)=>{ o.position.set(x,y,z); o.rotation.set(0,ry||0,0); o.updateMatrix(); im.setMatrixAt(i,o.matrix); }); im.name='marcos_ventana'; im.frustumCulled=false; par.add(im); return im; }
  /* TORRES: por encima de los módulos, la misma rejilla de ventanas (2 × 3,2 m), en ladrillo del mismo tono por delante y hormigón en las medianeras.
     Una sola malla y un solo material para todas. Cada ventana, de cerca, tiene su habitación simulada; de lejos, solo su luz.
     L: [x0,z0,x1,z1,yBase,h, color delante y detrás, color a los lados, ladrillo 0/1] */
  function torres(L,par,muro){ const P=[],N=[],D=[],K=[],I=[], col=new T.Color(); let n=0;
    L.forEach(([x0,z0,x1,z1,y0,h,cf,cl,br],j)=>{ const cara=(a,b,nx,nz,w,c,lad)=>{ col.setRGB(c[0],c[1],c[2]); [[a,y0,0],[b,y0,w],[b,h,w],[a,h,0]].forEach(([p,y,u])=>{ P.push(p[0],y,p[1]); N.push(nx,0,nz); D.push(u,y-y0,j*4+(nx?nx+1:nz+2),lad); K.push(col.r,col.g,col.b); }); I.push(n,n+1,n+2,n,n+2,n+3); n+=4; };
      cara([x0,z1],[x1,z1],0,1,x1-x0,cf,br); cara([x1,z0],[x0,z0],0,-1,x1-x0,cf,br); cara([x1,z1],[x1,z0],1,0,z1-z0,cl,0); cara([x0,z0],[x0,z1],-1,0,z1-z0,cl,0);
      P.push(x0,h,z0,x0,h,z1,x1,h,z1,x1,h,z0); for(let i=0;i<4;i++){ N.push(0,1,0); D.push(0,0,-1,0); K.push(cl[0],cl[1],cl[2]); } I.push(n,n+1,n+2,n,n+2,n+3); n+=4; });
    const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(P,3)); g.setAttribute('normal',new T.Float32BufferAttribute(N,3)); g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(n*2),2)); g.setAttribute('aD',new T.Float32BufferAttribute(D,4)); g.setAttribute('color',new T.Float32BufferAttribute(K,3)); g.setIndex(I);
    const m=new T.MeshStandardMaterial({vertexColors:true,roughness:0.88,metalness:0.02}); m.name='torres'; m.customProgramCacheKey=()=>'torres1'; m.userData.vivo=true;
    m.onBeforeCompile=s=>{ Object.assign(s.uniforms,U,{tMuro:{value:muro}}); s.vertexShader='attribute vec4 aD; varying vec4 vD; varying vec3 vQ; varying vec3 vNw;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n vD=aD; vQ=(modelMatrix*vec4(position,1.)).xyz-cameraPosition; vNw=normal;');
      s.fragmentShader='varying vec4 vD; varying vec3 vQ; varying vec3 vNw; uniform sampler2D tMuro;\n'+FS+`\n vec3 TV; float TW;
        float rect(vec2 p,vec2 c,vec2 m,vec2 a){ vec2 d=abs(p-c)-m; vec2 k=1.-smoothstep(-a,a,d); return k.x*k.y; }\n`+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        TV=vec3(0.); TW=0.; if(vD.z>-.5){ vec2 G=vec2(2.,3.2), cel=floor(vD.xy/G), f=vD.xy-cel*G-vec2(1.,0.), a=max(fwidth(vD.xy)*.7,vec2(.004)); float D=length(vQ), h=hs(vec3(cel,floor(vD.z+.5))+.5), lad=vD.w, fina=1.-smoothstep(.02,.07,max(a.x,a.y)); vec3 mt=texture2D(tMuro,vD.xy*.21+vD.z*.13).rgb; float lum=.55+1.1*mt.g; vec3 c=diffuseColor.rgb*lum;
          if(lad>.5){ vec2 b=vec2(vD.x/.24,vD.y/.08); b.x+=.5*mod(floor(b.y),2.); vec2 e=fract(b); float ju=max(step(.93,e.x),step(.84,e.y)); c*=mix(1.,mix(1.12+.25*(hs(vec3(floor(b),3.))-.5),.62,ju),fina); }
          else { float ju=max(1.-smoothstep(.0,.03+a.y,abs(f.y-3.1)),1.-smoothstep(.0,.02+a.x,abs(abs(f.x)-1.))); c*=1.-.35*ju; }                       /* juntas del encofrado */
          float ho=(lad>.5||h>.30)?1.:0.;                                                                                                        /* en las medianeras faltan ventanas */
          float losa=rect(f,vec2(0.,.09),vec2(1.1,.09),a); c=mix(c,vec3(.36,.31,.25)*lum*(lad>.5?1.:.55),losa*(lad>.5?1.:.8));                         /* imposta de cada planta */
          float ch=ho*rect(f,vec2(.12*sin(h*40.),.45),vec2(.30,.30),vec2(.18,.25)); c*=1.-.38*ch;                                                        /* escurrido bajo el alféizar */
          float ma=ho*rect(f,vec2(0.,1.52),vec2(.47,.86),a), hu=ho*rect(f,vec2(0.,1.53),vec2(.36,.74),a), al=ho*rect(f,vec2(0.,.66),vec2(.54,.05),a);
          c=mix(c,vec3(.40,.35,.27)*(.8+.4*lum)*(lad>.5?1.:.6),max(ma,al)); float cr=max(1.-smoothstep(.0,.025+a.x,abs(f.x)),1.-smoothstep(.0,.03+a.y,abs(f.y-1.55)))*fina;
          if(hu>.01){ vec3 N=normalize(vNw), Tg=vec3(N.z,0.,-N.x), R=vec3(dot(vQ,Tg),vQ.y,dot(vQ,N)); vec3 S=vec3(cel*3.+.2,floor(vD.z+.5)*5.+.2), v;
            if(D<75.){ v=cuarto(vec3(f.x,f.y-1.5,0.),R,S); } else { vec3 s=floor(S*7.+.5); float e=hs(s+31.3), cc=hs(s+19.7); bool on=hs(s+floor(uT/75.+e*9.)*.37)<.10+.42*uLuz; v=on?(cc<.55?vec3(.62,.42,.22):vec3(.60,.50,.36))*.62*(.6+.4*uLuz):vec3(.02,.021,.03); v+=uCielo*.12; }
            float so=smoothstep(.0,.16,2.27-f.y)*.5+.5; TV=mix(v*so,vec3(.10,.085,.07),cr*.85); TW=hu; c*=1.-hu; }
          diffuseColor.rgb=c; }`).replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=TV*TW;').replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,.35,TW);'); };
    m.extensions={derivatives:true}; const me=new T.Mesh(g,m); me.name='torres'; me.userData.vivo=false; me.onBeforeRender=pulso; par.add(me); return me; }
  const pulso=()=>{ U.uT.value=performance.now()/1000%7500; const f=window.SENDA&&SENDA.scene&&SENDA.scene().fog; if(f) U.uCielo.value.copy(f.color); };
  function hora(k){ U.uLuz.value=Math.max(0,Math.min(1,k)); }
  window.SENDA_FACHADAS={modulos,interiores,marcos,torres,hora,CERCA};
})();
