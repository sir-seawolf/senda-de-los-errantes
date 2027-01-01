/* runas.js — runas de objeto fuera del combate: Luz y Silencio en los escenarios 3D (D34). Las demás solo cambian tiradas y van en el combate.
   Cuentas: reglas/taller.js (coste, recarga, resonancia, radios). Objetos: el depósito único (SENDA_BANCO), donde se inscriben desde el banco del Teseo.
   La exploración no lleva puntos de vida: aquí una runa se paga con distorsión de una perla (CAP04b §4). Dura seis asaltos de 6 s (CAP03) y tarda en recargarse lo que diga su inscripción.
   SENDA_RUNAS.luz → metros que alumbra ahora (0 apagada) · .silencio → 0, 1 (solo sus pasos) o 2 (radio corto) · .mudo(suceso) · .calla(sonido,opciones)
   Usa window.SENDA (yo, scene, cam), común a las páginas. Sin ninguna runa de estas, no crea nada. */
(function(){
  const W=window.SENDA_TALLER, B=window.SENDA_BANCO; if(!W||!B) return;
  const AQUI={luz:'Luz',silencio:'Silencio'}, ASALTO=6, PERLA=100, ON=new Map(); let corta=false, lamp=null, bt=null, dlg=null, msg='';
  const seg=()=>performance.now()/1000, A=()=>window.SENDA_AVENTURA, S=()=>window.SENDA;
  /* el reloj con el que se recarga: lo trabajado en el banco más lo que lleva la partida */
  const minuto=()=>(B.deposito().minutos||0)+((A()&&A().estado&&A().estado.tiempo)||0);
  /** Quien juega, si su ficha sabe de runas. El Hacedor, sin ficha propia cargada, no sabe. */
  function quien(){ const f=A()&&A().ficha, d=f&&f.distorsion; return f?{id:'ficha:'+f.nombre,nombre:f.nombre,valor:(f.habilidades||{})['Herrero Rúnico']||0,runas:(d&&d.runas)||{},perlas:(d&&d.perlas)||0}:null; }
  /* las perlas se apuntan en el depósito la primera vez; volver a cargar la ficha no las rellena */
  function perlas(){ const q=quien(); if(!q) return []; const D=B.deposito(), L=D.distorsion=D.distorsion||{}; return L[q.id]||(L[q.id]=Array(q.perlas).fill(PERLA)); }
  const pd=()=>perlas().reduce((s,n)=>s+n,0);
  function gasta(n){ const L=perlas(); while(n>0){ const m=Math.min(...L.filter(x=>x>0)), i=L.indexOf(m), u=Math.min(n,m); L[i]-=u; n-=u; } }
  function moler(){ const L=perlas(), i=L.indexOf(PERLA); if(i<0) return false; L.splice(i,1); W.pulverizar(B.deposito()); B.guardar(); return true; }
  const lista=()=>{ const D=B.deposito(), L=[]; Object.keys(D.objetos||{}).forEach(k=>{ const o=D.objetos[k]; if(!o.desmontado) (o.runas||[]).forEach(r=>{ if(AQUI[r.runa]) L.push({o:k,r}); }); }); return L; };
  const queda=r=>Math.max(0,(ON.get(r.id)||0)-seg()), nivel=k=>lista().reduce((m,x)=>x.r.runa===k&&queda(x.r)>0?Math.max(m,x.r.nivel):m,0);
  function encender(id){ B.fresco(); const q=quien(), x=lista().find(y=>y.r.id===id); if(!x) return 'Esa runa ya no está.'; if(!q) return 'Carga primero la ficha de quien la lleva.'; const c=W.costeRuna(x.r,q.id,x.r.nivel);
    if(c.pd>pd()) return 'No te queda distorsión en las perlas. En la exploración no se paga con vida.'; const a=W.activarRuna(x.r,{quien:q.id,minuto:minuto(),pd:x.r.nivel}); if(!a.ok) return 'Se está recargando.';
    gasta(a.pd); B.guardar(); ON.set(id,seg()+x.r.asaltos*ASALTO); corta=false; if(window.SFX) SFX('beep'); try{ dispatchEvent(new CustomEvent('senda:evento',{detail:{tipo:'runa',id:x.r.runa,nivel:x.r.nivel}})); }catch(e){} return ''; }
  /* ---- luz ---- fría, en el pecho, un poco por delante. Su alcance es el radio de la runa; N2 puede recogerse al corto */
  const radio=()=>{ const n=nivel('luz'); return n?W.radioRuna('luz',corta?1:n):0; };
  function alumbra(){ const s=S(), T=window.THREE, m=radio(); if(!lamp){ if(!m||!T||!s||!s.scene||!s.cam) return; lamp=new T.PointLight(0xbfe2ff,0,10,1.3); lamp.name='runa_luz'; s.scene().add(lamp); }
    const c=s.cam(), fin=Math.min(...lista().filter(x=>x.r.runa==='luz'&&queda(x.r)>0).map(x=>queda(x.r))), v=m?Math.min(1,fin/1.5)*(1+Math.sin(seg()*3.1)*.03):0; lamp.distance=m*2; lamp.intensity+=(v*(m>6?2.3:1.9)-lamp.intensity)*.18; lamp.visible=lamp.intensity>.01; /* distance es donde se anula: a la distancia del radio aún queda un cuarto */
    lamp.position.set(0,-.25,-.35).applyQuaternion(c.quaternion).add(c.position); }
  /* ---- silencio ---- */
  const PASOS=/^m?step$/, CERCA=/^(m?step|hatch|clang|hit|door|impact)$/;
  const cerca=p=>{ const s=S(), c=s&&s.cam&&s.cam(); return !!c&&Math.hypot(p[0]-c.position.x,p[2]-c.position.z)<=W.radioRuna('silencio',2); };
  const calla=(n,o)=>{ const k=ON.size&&nivel('silencio'); return !!k&&(o&&o.pos?k>1&&cerca(o.pos):(k>1?CERCA:PASOS).test(n)); };
  const mudo=s=>{ const k=ON.size&&nivel('silencio'); return !!k&&!s.megafonia&&(s.tipo==='paso'&&s.autor==='jugador'||k>1&&cerca(s.pos)); };
  /* ---- interfaz ---- */
  const el=(t,x,c)=>{ const e=document.createElement(t); if(x!=null) e.textContent=x; if(c) e.className=c; return e; }, rato=m=>m<60?m+' min':Math.floor(m/60)+' h'+(m%60?' '+m%60+' min':'');
  function pinta(){ const L=lista(); if(!bt){ if(!L.length) return; const s=el('style'); s.textContent='#runas{position:fixed;left:16px;bottom:16px;z-index:30;min-height:44px;padding:8px 14px;border-radius:10px;border:1px solid #6f93a8;background:rgba(12,20,27,.9);color:#e4f3fb;font:600 14px Inter,system-ui,sans-serif;cursor:pointer}@media(pointer:coarse){#runas{bottom:auto;top:96px}}#drunas{border:1px solid #6f93a8;border-radius:12px;background:#111a20;color:#eef4f7;font:400 16px/1.5 Inter,system-ui,sans-serif;width:min(28rem,calc(100vw - 32px));max-height:80vh;overflow:auto;padding:20px}#drunas h2{margin:0 0 4px;font-size:20px}#drunas h3{margin:14px 0 2px;font-size:16px}#drunas p{margin:0 0 8px}#drunas button{min-height:44px;padding:8px 14px;margin:4px 8px 4px 0;border-radius:8px;border:1px solid #6f93a8;background:#1c2a33;color:#eef4f7;font:600 15px Inter,system-ui,sans-serif;cursor:pointer}#drunas button:disabled{opacity:.5;cursor:default}';
      document.head.append(s); bt=el('button'); bt.id='runas'; bt.type='button'; bt.onclick=()=>{ bt.blur(); abrir(); }; document.body.append(bt); }
    const V=L.filter(x=>queda(x.r)>0), t=V.length?V.map(x=>AQUI[x.r.runa]+' '+Math.ceil(queda(x.r)/ASALTO)).join(' · '):'Runas', k=!L.length||!!window.__peliCam; if(bt.textContent!==t) bt.textContent=t; bt.style.display=k?'none':''; bt.title=V.length?'Asaltos que quedan':'Encender una runa'; }
  function abrir(){ if(!dlg){ dlg=el('dialog'); dlg.id='drunas'; dlg.setAttribute('aria-labelledby','drunast'); document.body.append(dlg); } const q=quien(), h=el('h2','Runas'), R=[h]; h.id='drunast';
    R.push(el('p',(q?q.nombre+' · '+pd()+' PD en perlas.':'Nadie con ficha las lleva.')+' Experimental.')); const p=el('p',msg); p.setAttribute('role','status'); if(msg) R.push(p); msg='';
    let espera=0; lista().forEach(({r})=>{ const n=W.CANON.RUNAS[r.runa], f=Math.max(0,r.lista-minuto()), on=queda(r)>0; R.push(el('h3',n.nombre+' N'+r.nivel),el('p',n.efecto[r.nivel]+'. '+(on?'Encendida.':f?'Se recarga en '+rato(f)+'.':'Lista: cuesta '+r.nivel+' PD y dura seis asaltos.')));
      const b=el('button','Encender '+n.nombre); b.type='button'; b.disabled=on||f>0; b.onclick=()=>{ msg=encender(r.id); msg?abrir():dlg.close(); }; if(!on) R.push(b); else if(r.runa==='luz'&&r.nivel>1){ const c=el('button',corta?'Abrir la luz':'Recoger la luz'); c.type='button'; c.onclick=()=>{ corta=!corta; dlg.close(); }; R.push(c); } if(f&&!on) espera=espera?Math.min(espera,f):f; });
    if(espera&&A()&&A().tiempo){ const b=el('button','Descansar '+rato(espera)); b.type='button'; b.onclick=()=>{ A().tiempo(espera); msg='Pasa el tiempo y la runa vuelve a responder.'; abrir(); }; R.push(b); }
    const x=el('button','Cerrar'); x.type='button'; x.onclick=()=>dlg.close(); R.push(x); dlg.replaceChildren(...R); if(!dlg.open) dlg.showModal(); }
  let t0=0; function tic(t){ requestAnimationFrame(tic); if(t-t0>250){ t0=t; pinta(); ON.forEach((f,k)=>{ if(f<seg()-2) ON.delete(k); }); } if(lamp||ON.size) alumbra(); }
  window.SENDA_RUNAS={quien,perlas,pd,moler,lista,encender,calla,mudo,abrir,queda,get luz(){ return ON.size?radio():0; },get silencio(){ return ON.size?nivel('silencio'):0; },get lampara(){ return lamp; }};
  requestAnimationFrame(tic);
})();
