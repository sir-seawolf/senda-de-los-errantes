/* suelos.js — suelos hechos de planchas (interno, no es contrato): chapas de distinto tamaño, forma y material soldadas unas a otras, como lo que se
   levanta con lo que hay. Una malla por material, sin capas superpuestas: el píxel cuesta lo mismo que con un suelo de una sola textura.
     SENDA_SUELOS.planchas(THREE, grupo, {x0,z0,x1,z1,y, semilla, min, max, base:false si ya hay algo opaco debajo, familias:[{m:material, peso, t:metros por repetición, tintes:[hex,…], gira}] })
   Los bordes se oscurecen en los vértices (la soldadura y la mugre de la junta), sin rendijas que titilen a lo lejos.
   Cada material necesita vertexColors:true y su textura con repetición 1×1; la escala la pone «t». */
(function(){ window.SENDA_SUELOS={planchas(T,grp,o){ let S=o.semilla||7; const r=()=>(S=(S*16807)%2147483647)/2147483647, y=o.y||0, mn=o.min||1.1, mx=o.max||5, F=o.familias, tot=F.reduce((a,f)=>a+f.peso,0);
    const B=F.map(()=>({P:[],N:[],U:[],C:[],I:[]})), c=new T.Color(), elige=no=>{ for(let k=0;k<6;k++){ let u=r()*tot, i=0; while(i<F.length-1&&(u-=F[i].peso)>0) i++; if(i!==no) return i; } return (no+1)%F.length; };
    /* polígono convexo [[x,z],…] visto desde arriba */
    function plancha(L,i,dy,tope){ const f=F[i], b=B[i], n=L.length, v0=b.P.length/3, gx=L.reduce((a,p)=>a+p[0],0)/n, gz=L.reduce((a,p)=>a+p[1],0)/n, g=f.gira===0?0:r()<0.5?1:0, ox=r()*7, oz=r()*7, k=0.86+r()*0.24; c.setHex(f.tintes?f.tintes[(r()*f.tintes.length)|0]:0xffffff).convertSRGBToLinear().multiplyScalar(k);
      const rad=Math.min(...L.map(p=>Math.hypot(p[0]-gx,p[1]-gz))), me=1-Math.min(0.5,(tope||0.075)/Math.max(rad,0.1)), pon=(x,z,q)=>{ b.P.push(x,y+(dy||0),z); b.N.push(0,1,0); const a=(x+ox)/f.t, d=(z+oz)/f.t; b.U.push(g?d:a,g?a:-d); b.C.push(c.r*q,c.g*q,c.b*q); };
      L.forEach(p=>pon(p[0],p[1],0.30)); L.forEach(p=>pon(gx+(p[0]-gx)*me,gz+(p[1]-gz)*me,1)); 
      let ar=0; L.forEach((p,j)=>{ const q=L[(j+1)%n]; ar+=p[0]*q[1]-q[0]*p[1]; }); const s=ar>0; /* mirando hacia arriba, sea cual sea el sentido en que se dé */
      const tri=(a,d,e)=>s?b.I.push(v0+a,v0+e,v0+d):b.I.push(v0+a,v0+d,v0+e);
      for(let j=0;j<n;j++){ const q=(j+1)%n; tri(j,q,n+q); tri(j,n+q,n+j); } for(let j=1;j<n-1;j++) tri(n,n+j,n+j+1); }
    function hoja(a,b,p,q){ const w=p-a, h=q-b, u=r(), i=elige(-1), R=[[a,b],[p,b],[p,q],[a,q]];
      if(u<0.16&&Math.min(w,h)>1.3){ const e=Math.min(w,h)*(0.18+r()*0.14), j=elige(i); /* esquinas cortadas y sus cartelas */ plancha([[a+e,b],[p-e,b],[p,b+e],[p,q-e],[p-e,q],[a+e,q],[a,q-e],[a,b+e]],i); [[[a,b],[a+e,b],[a,b+e]],[[p,b],[p,b+e],[p-e,b]],[[p,q],[p-e,q],[p,q-e]],[[a,q],[a,q-e],[a+e,q]]].forEach(t=>plancha(t,j)); return; }
      if(u<0.32&&w*h>4){ const j=elige(i), k1=0.25+r()*0.5, k2=0.25+r()*0.5; /* corte en diagonal: dos trapecios */ if(w>h){ plancha([[a,b],[a+w*k1,b],[a+w*k2,q],[a,q]],i); plancha([[a+w*k1,b],[p,b],[p,q],[a+w*k2,q]],j); } else { plancha([[a,b],[p,b],[p,b+h*k1],[a,b+h*k2]],i); plancha([[a,b+h*k2],[p,b+h*k1],[p,q],[a,q]],j); } return; }
      plancha(R,i); if(u>0.93&&Math.min(w,h)>1.5){ const x=(a+p)/2, z=(b+q)/2, t=[]; for(let k=0;k<16;k++) t.push([x+Math.cos(k*Math.PI/8)*0.42,z+Math.sin(k*Math.PI/8)*0.42]); plancha(t,elige(i),0.008,0.05); } } /* tapa redonda de registro */
    function parte(a,b,p,q,n){ const w=p-a, h=q-b, L=Math.max(w,h); if(L<=mx&&(L<mn*2.1||r()<0.34+n*0.03)){ hoja(a,b,p,q); return; } const k=0.32+r()*0.36, x=w>h*(0.8+r()*0.4); if((x?w:h)<mn*2){ hoja(a,b,p,q); return; } const d=Math.round((x?a+w*k:b+h*k)*10)/10; if(x){ parte(a,b,d,q,n+1); parte(d,b,p,q,n+1); } else { parte(a,b,p,d,n+1); parte(a,d,p,q,n+1); } }
    parte(o.x0,o.z0,o.x1,o.z1,0);
    if(o.base!==false){ const base=new T.Mesh(new T.PlaneGeometry(o.x1-o.x0,o.z1-o.z0),new T.MeshBasicMaterial({color:0x14100e})); base.rotation.x=-Math.PI/2; base.position.set((o.x0+o.x1)/2,y-0.02,(o.z0+o.z1)/2); base.renderOrder=1; base.name='suelo_base'; grp.add(base); } /* detrás de todo: tapa los puntos que el redondeo deja entre planchas */
    return B.map((b,i)=>{ if(!b.I.length) return null; const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(b.P,3)); g.setAttribute('normal',new T.Float32BufferAttribute(b.N,3)); g.setAttribute('uv',new T.Float32BufferAttribute(b.U,2)); g.setAttribute('color',new T.Float32BufferAttribute(b.C,3)); g.setIndex(b.I); const m=new T.Mesh(g,F[i].m); m.name='suelo_planchas'; m.receiveShadow=true; grp.add(m); return m; }).filter(Boolean); } };
})();
