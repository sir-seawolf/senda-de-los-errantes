/* predator_red.js — SENDA_PARTIDA: una aventura compartida sobre la sala de «Jugar juntos» (multi.js, mensajes «j»).
   Autoridad: el anfitrión. Tira los dados, resuelve las acciones, lleva el estado y lo reparte; cada jugador
   solo decide por su personaje y manda peticiones. Si juegas solo, el anfitrión eres tú.
   Quién es el anfitrión: al entrar en la página con una sala abierta se pregunta («quien»); si alguien responde
   («soy»), ese manda. Si nadie responde en 1,5 s, mandas tú. Si coinciden dos anfitriones, se queda la partida más avanzada (y, a igualdad, el id menor).
   Si el anfitrión se va, manda el jugador de la partida con el id menor que siga aquí, con el último estado.
   Sin el relé «j» desplegado en el servidor de salas, nadie responde: cada uno juega su partida y se ven pasear.
   Mensajes (campo k): quien · soy {estado} · estado {estado} · ev {tipo,d} · pide {tipo,d} · priv {para,tipo,d}.
   Uso:  const P=SENDA_PARTIDA.crear(estadoInicial);  P.on('estado',S=>…); P.on('ev:narra',d=>…); P.on('pide:accion',(d,de)=>…)
         P.anfitrion (bool) · P.yo · P.estado · P.difundir() · P.evento(tipo,d) · P.pedir(tipo,d) · P.a(id,tipo,d) · P.presentes() */
(function(){
  function crear(inicial){
    const J=()=>window.SENDA_JUNTOS, oy={};
    const P={ yo:'solo', jefe:'solo', estado:inicial, red:false };
    const lanzar=(k,d,de)=>(oy[k]||[]).slice().forEach(f=>{ try{ f(d,de); }catch(e){ console.warn('partida',k,e); } });
    const enRed=()=>{ const j=J(); return !!(j&&j.sala&&j.sala()&&j.conectado()&&j.yo()); };
    const mandar=(k,d)=>{ if(enRed()) J().enviar({k,d}); };
    const esJefe=()=>P.jefe===P.yo;
    function hacerseJefe(motivo){ P.jefe=P.yo; lanzar('anfitrion',{yo:true,motivo}); difundir(); }
    function difundir(){ if(!esJefe()) return; P.estado.seq=(P.estado.seq||0)+1; mandar('estado',P.estado); lanzar('estado',P.estado,P.yo); }
    function evento(tipo,d){ if(!esJefe()) return; mandar('ev',{tipo,d}); lanzar('ev:'+tipo,d,P.yo); }
    function pedir(tipo,d){ if(esJefe()) lanzar('pide:'+tipo,d,P.yo); else mandar('pide',{tipo,d}); }
    function a(id,tipo,d){ if(id===P.yo) lanzar('priv:'+tipo,d,P.yo); else mandar('priv',{para:id,tipo,d}); }
    /* los que están en esta página y en la partida (yo incluido) */
    function presentes(){ const j=J(), ids=[P.yo]; if(enRed()) j.otros().forEach((o,id)=>{ if(o.pag===j.pag) ids.push(id); }); return ids; }
    let espera=null;
    function preguntar(){ clearTimeout(espera); P.jefe=null; mandar('quien',{}); espera=setTimeout(()=>{ if(P.jefe==null) hacerseJefe('nadie responde'); },1500); } /* mientras se pregunta, nadie manda aquí */
    function recibir(m){
      if(m.t==='_tu'){ const viejo=P.yo; P.yo=m.id; P.red=true; lanzar('yo',{viejo,yo:P.yo}); preguntar(); return; }
      if(m.t==='_adios'){ lanzar('seva',m.id); if(m.id===P.jefe){ const ids=Object.keys(P.estado.jug||{}).filter(i=>i!==m.id&&presentes().includes(i)); if(!ids.includes(P.yo)) ids.push(P.yo); ids.sort(); if(ids[0]===P.yo) hacerseJefe('el anfitrión se ha ido'); else P.jefe=ids[0]; } return; }
      if(m.t==='_hola'){ lanzar('llega',m); return; }
      if(m.t!=='j') return; const de=m.id, d=m.d;
      if(m.k==='quien'){ if(esJefe()) mandar('soy',P.estado); return; }
      if(m.k==='soy'||m.k==='estado'){
        if(esJefe()&&de!==P.yo){ const s1=(d&&d.seq)||0, s0=P.estado.seq||0; if(s1>s0||(s1===s0&&de<P.yo)){ P.jefe=de; lanzar('anfitrion',{yo:false}); } else { mandar('soy',P.estado); return; } } /* dos anfitriones: la partida más avanzada; a igualdad, el id menor */
        if(de!==P.jefe){ if(m.k!=='soy'&&P.jefe!=null) return; P.jefe=de; lanzar('anfitrion',{yo:false}); }
        clearTimeout(espera); if(d&&(m.k==='soy'||(d.seq||0)>=(P.estado.seq||0))){ P.estado=d; lanzar('estado',d,de); } return; }
      if(m.k==='ev'){ if(de===P.jefe&&d) lanzar('ev:'+d.tipo,d.d,de); return; }
      if(m.k==='pide'){ if(esJefe()&&d) lanzar('pide:'+d.tipo,d.d,de); return; }
      if(m.k==='priv'){ if(d&&d.para===P.yo) lanzar('priv:'+d.tipo,d.d,de); return; }
    }
    function enganchar(){ const j=J(); if(!j||!j.on){ return false; } j.on(recibir); if(enRed()){ P.yo=j.yo(); P.red=true; preguntar(); } return true; }
    if(!enganchar()) addEventListener('load',()=>setTimeout(enganchar,50));
    Object.assign(P,{ on:(k,f)=>{ (oy[k]=oy[k]||[]).push(f); }, difundir, evento, pedir, a, presentes, enRed,
      ponerEstado:S=>{ if(esJefe()){ P.estado=S; difundir(); } } });
    Object.defineProperty(P,'anfitrion',{ get:esJefe, enumerable:true }); /* getter de verdad: Object.assign copiaría el valor del momento */
    return P;
  }
  window.SENDA_PARTIDA={ crear };
})();
