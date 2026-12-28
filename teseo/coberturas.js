/* coberturas.js — PRUEBA EXPERIMENTAL (interno): coberturas que se rompen por secciones, según material y espesor. Se pide con torre.html?coberturas=1#asedio; sin eso no se carga.
   Cuatro cosas separadas: el Blindaje que da la pieza (solidez de coberturas/<escena>.json, CAP03) no cambia mientras siga en pie; la resistencia y los PDE salen de
   reglas/taller.js (EXPERIMENTAL.seccion / impacto); perforar deja agujero y no destruye; y al llegar a 0 PDE la sección cae: cambia a la vez lo que se ve, lo que protege y por dónde se pasa.
   Muros (menos de 0,4 m de grueso): paños de 1 m, en dos alturas. Lo demás (mesa, depósito, máquina, chimenea): la pieza entera, que deja un resto bajo. */
(function(){
  const LADO=1, ALTO=1.35, NX=5, NY=6;
  function crear(o){ const T=o.THREE, X=o.reglas.EXPERIMENTAL, cajas=o.cajas, solidos=o.solidos||[], S=[], DE=new Map(), MUROS=[], bb=new T.Box3();
    const azar=s=>()=>(s=(s*16807)%2147483647)/2147483647;
    const igual=(b,c)=>[c.x0,c.z0,c.x1,c.z1,c.y0,c.y1].every((v,i)=>Math.abs(v-b[i])<0.02);
    const cambia=(c,nuevos)=>solidos.forEach(L=>{ const i=L.findIndex(b=>igual(b,c)); if(i>=0) L.splice(i,1,...nuevos); });
    function seccion(c,d,extra){ const w=c.x1-c.x0, f=c.z1-c.z0, area=(d.muro?Math.max(w,f):(w+f)/2)*(c.y1-c.y0), q=X.seccion({material:d.material,espesor:d.espesor_cm,area});
      const s=Object.assign({id:d.id,nombre:c.nombre,caja:c,material:d.material,espesor:d.espesor_cm,resistencia:q.resistencia,total:q.pde,pde:q.pde,estado:'intacto',impactos:0,agujeros:0},extra); S.push(s); DE.set(c,s); return s; }
    /* mallas cuya caja cabe en la pieza (sin las que se dibujan por copias) */
    const mallasEn=(c,m)=>{ const L=[]; o.mallas.forEach(ob=>{ if(!ob.isMesh||ob.isInstancedMesh||!ob.geometry) return; bb.setFromObject(ob); if(!bb.isEmpty()&&bb.min.x>c.x0-m&&bb.max.x<c.x1+m&&bb.min.z>c.z0-m&&bb.max.z<c.z1+m&&bb.min.y>c.y0-m&&bb.max.y<c.y1+m) L.push(ob); }); return L; };
    function pieza(c,d){ const w=c.x1-c.x0, f=c.z1-c.z0, h=c.y1-c.y0; d=Object.assign({},d,{muro:Math.min(w,f)<0.4&&h>0.5});
      if(!d.muro){ seccion(c,d,{resto:d.resto==null?0.4:d.resto,mallas:mallasEn(c,0.16)}); return; }
      const ejeX=w>=f, L=ejeX?w:f, nx=Math.max(1,Math.round(L/LADO)), ny=h>ALTO*1.4?2:1, i0=cajas.indexOf(c), nuevas=[], M={ejeX,nx,ny,sec:[],malla:null,cuelga:[],f0:1};
      const todas=mallasEn(c,0.16); M.malla=todas.sort((a,b)=>{ const v=m=>{ bb.setFromObject(m); return (bb.max.x-bb.min.x+bb.max.z-bb.min.z)*(bb.max.y-bb.min.y); }; return v(b)-v(a); })[0]||null;
      for(let j=0;j<ny;j++) for(let i=0;i<nx;i++){ const a0=(ejeX?c.x0:c.z0)+L*i/nx, a1=(ejeX?c.x0:c.z0)+L*(i+1)/nx, k=Object.assign({},c,{y0:c.y0+h*j/ny,y1:c.y0+h*(j+1)/ny}); if(ejeX){ k.x0=a0; k.x1=a1; } else { k.z0=a0; k.z1=a1; } nuevas.push(k); M.sec.push(seccion(k,d,{muro:M,i,j})); }
      todas.slice(1).forEach(m=>{ bb.setFromObject(m); const v=bb.getCenter(new T.Vector3()), s=M.sec.find(q=>v.x>=q.caja.x0-.1&&v.x<=q.caja.x1+.1&&v.z>=q.caja.z0-.1&&v.z<=q.caja.z1+.1&&v.y>=q.caja.y0&&v.y<=q.caja.y1); if(s) M.cuelga.push([m,s]); });
      cajas.splice(i0,1,...nuevas); cambia(c,nuevas.map(k=>[k.x0,k.z0,k.x1,k.z1,k.y0,k.y1])); MUROS.push(M); }
    /* el muro se rehace en una sola malla: los paños sanos, de una pieza; los tocados, en láminas con huecos y bordes doblados */
    function rehacer(M){ const m=M.malla; if(!m) return; if(!M.base){ bb.setFromObject(m); M.base=bb.clone(); m.geometry=m.geometry.clone(); } const B=M.base, P=[], N=[], U=[], I=[], a0=M.ejeX?B.min.x:B.min.z, L=(M.ejeX?B.max.x:B.max.z)-a0, y0=B.min.y, H=B.max.y-y0, g0=M.ejeX?B.min.z:B.min.x, G=(M.ejeX?B.max.z:B.max.x)-g0;
      const lam=(u0,u1,v0,v1,d,tumba)=>{ const q=(u,v,g)=>{ if(tumba) return M.ejeX?[a0+u*L,y0+0.03+g*0.02,g0+tumba+(v-v0)*H]:[g0+tumba+(v-v0)*H,y0+0.03+g*0.02,a0+u*L]; return M.ejeX?[a0+u*L,y0+v*H,g0+g*G+d]:[g0+g*G+d,y0+v*H,a0+u*L]; };
        const cara=(p,uv)=>{ const i=P.length/3; const e1=p[1].map((x,k)=>x-p[0][k]), e2=p[2].map((x,k)=>x-p[0][k]); let n=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]]; const l=Math.hypot(...n)||1; n=n.map(x=>x/l); const c=[0,1,2].map(k=>(p[0][k]+p[2][k])/2-cen[k]), fuera=n[0]*c[0]+n[1]*c[1]+n[2]*c[2]>=0; if(!fuera) n=n.map(x=>-x); p.forEach((x,k)=>{ P.push(...x); N.push(...n); U.push(...uv[k]); }); fuera?I.push(i,i+1,i+2,i,i+2,i+3):I.push(i,i+2,i+1,i,i+3,i+2); };
        const v=[[u0,v0],[u1,v0],[u1,v1],[u0,v1]], k0=v.map(([u,w])=>q(u,w,0)), k1=v.map(([u,w])=>q(u,w,1)), cen=[0,1,2].map(k=>(k0[0][k]+k1[2][k])/2); cara(k0,v); cara(k1,v); for(let k=0;k<4;k++){ const z=(k+1)%4; cara([k0[k],k0[z],k1[z],k1[k]],[v[k],v[z],v[z],v[k]]); } };
      M.sec.forEach((s,n)=>{ const u0=s.i/M.nx, u1=(s.i+1)/M.nx, v0=s.j/M.ny, v1=(s.j+1)/M.ny; if(s.estado==='intacto'||s.estado==='dañado'){ lam(u0,u1,v0,v1,0); return; }
        const R=azar(7919+n*131), roto=s.estado==='destruido', vivo=(i,j)=>{ const q=M.sec.find(z=>z.i===i&&z.j===j); return q&&q.estado!=='destruido'; }, chapa=s.material==='chapa'||s.material==='metal';
        for(let j=0;j<NY;j++) for(let i=0;i<NX;i++){ const r=R(), r2=R(), borde=(i===0&&(s.i===0||vivo(s.i-1,s.j)))||(i===NX-1&&(s.i===M.nx-1||vivo(s.i+1,s.j)))||(j===0&&s.j===0)||(j===NY-1&&vivo(s.i,s.j+1)), centro=Math.hypot(i-(NX-1)/2,j-(NY-1)/2)<1.3; if(roto?!(borde&&r<0.5):centro&&r<0.55) continue;
          const p=(u1-u0)/NX, q=(v1-v0)/NY; lam(u0+i*p,u0+(i+(roto?0.55+r2*0.4:1))*p,v0+j*q,v0+(j+1)*q,chapa?(r2-0.5)*(roto?0.16:0.05):0); }
        if(roto) for(let k=0;k<3;k++){ const p=(u1-u0)*(0.25+R()*0.3), u=u0+R()*(u1-u0-p); lam(u,u+p,0,0.12+R()*0.12,0,(R()<0.5?-1:1)*(0.25+R()*0.7)); } });
      const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(P,3)); g.setAttribute('normal',new T.Float32BufferAttribute(N,3)); g.setAttribute('uv',new T.Float32BufferAttribute(U,2)); g.setIndex(I); m.updateWorldMatrix(true,false); g.applyMatrix4(new T.Matrix4().copy(m.matrixWorld).invert()); m.geometry.dispose(); m.geometry=g; }
    function hundir(s){ const k=s.resto/(s.caja.y1-s.caja.y0), y=s.caja.y0, R=azar(4243+S.indexOf(s)*97); s.mallas.forEach((m,i)=>{ m.updateWorldMatrix(true,false); const p=m.getWorldPosition(new T.Vector3()); p.y=y+(p.y-y)*k; m.parent.worldToLocal(p); m.position.copy(p); m.scale.y*=k; m.rotation.z+=(R()-0.5)*0.22; m.rotation.x+=(R()-0.5)*0.12; m.updateMatrixWorld(true); }); }
    function cae(s,p){ if(s.caido) return; s.caido=true; s.pde=0; s.estado='destruido'; const c=s.caja, b=[c.x0,c.z0,c.x1,c.z1,c.y0,c.y1]; o.DET&&o.DET.borrar&&o.DET.borrar(b,0.12);
      if(s.muro){ c.transparente=true; solidos.forEach(L=>{ const i=L.findIndex(q=>igual(q,c)); if(i>=0) L.splice(i,1); }); s.muro.cuelga.forEach(([m,q])=>{ if(q===s) m.visible=false; }); const enc=s.muro.sec.find(q=>q.i===s.i&&q.j===s.j+1); if(enc) cae(enc); rehacer(s.muro); }
      else { const y1=c.y0+s.resto; cambia(c,[[c.x0,c.z0,c.x1,c.z1,c.y0,y1]]); hundir(s); c.y1=y1; }
      if(o.DET&&o.DET.fragmentos){ const n=new T.Vector3(0,1,0), v=p||new T.Vector3((c.x0+c.x1)/2,(b[4]+b[5])/2,(c.z0+c.z1)/2); o.DET.fragmentos(v,n,14,{madera:0x7a5a3a,ladrillo:0x7a4636,hormigon:0x77777a}[s.material]||0x6a6e72); } }
    /** Un disparo parado por la cobertura. exitos: los de la tirada; dano y pen: los del arma. Devuelve qué le ha pasado a la sección, o null si la pieza no se rompe. */
    function golpe(caja,g){ const s=DE.get(caja); if(!s||s.caido) return null; const antes=s.estado, r=X.impacto({material:s.material,resistencia:s.resistencia,exitos:g.exitos,dano:g.dano,pen:g.pen,pde:s.pde,total:s.total}); s.impactos++; s.pde=r.pde; if(r.perfora) s.agujeros++; s.estado=r.estado;
      if(r.destruida) cae(s,g.punto); else if(s.estado!==antes&&s.muro&&s.estado==='averiado') rehacer(s.muro);
      const ev={id:s.id,nombre:s.nombre,material:s.material,antes,estado:s.estado,pierde:r.pierde,pde:s.pde,total:s.total,perfora:r.perfora,seccion:s.muro?s.i+'/'+s.j:null}; dispatchEvent(new CustomEvent('senda:cobertura',{detail:ev})); return ev; }
    (o.piezas||[]).forEach(d=>{ cajas.slice().forEach(c=>{ if(DE.has(c)||c.transparente) return; const x=(c.x0+c.x1)/2, z=(c.z0+c.z1)/2, y=(c.y0+c.y1)/2, k=d.caja; if(x>=k[0]-.05&&x<=k[2]+.05&&z>=k[1]-.05&&z<=k[3]+.05&&y>=k[4]-.05&&y<=k[5]+.05&&!(d.solo==='muro'&&Math.min(c.x1-c.x0,c.z1-c.z0)>=0.4)) pieza(c,d); }); });
    return {golpe,secciones:S,muros:MUROS,de:c=>DE.get(c)||null}; }
  window.SENDA_COBERTURAS={crear};
})();
