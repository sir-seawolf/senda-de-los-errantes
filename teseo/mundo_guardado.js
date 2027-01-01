/* mundo_guardado.js — dónde se guarda el mundo generado de la partida (D27). Lo usan el muelle de EP-9 y los hallazgos de otros lugares: un solo mundo, una sola clave.
   SENDA_GUARDADO.clave · .azarosa() semilla nueva · .mundo() → {M, guardar(), fresco()}: M es el mundo, o null si lo guardado no se entiende (no se pisa). ?semilla=clave usa uno de prueba aparte. */
(function(){
  const q=new URLSearchParams(location.search).get('semilla')||'', prueba=/^[A-Za-z0-9_-]{1,48}$/.test(q)?q:null, clave=(window.SENDA_CLAVE||String)('senda.mundo.1')+(prueba?'.prueba.'+prueba:'');
  const azarosa=()=>{ const a=new Uint8Array(9); crypto.getRandomValues(a); return Array.from(a,x=>'abcdefghjkmnpqrstuvwxyz23456789'[x%31]).join(''); }, lee=()=>{ try{ return localStorage.getItem(clave); }catch(e){ return null; } };
  function mundo(){ const W=window.SENDA_VISITAS, B=window.SENDA_BANCO, o={M:null,guardar:()=>false,fresco:()=>true}; let u; if(!W) return o; const carga=()=>{ u=lee(); try{ o.M=W.cargar(u?JSON.parse(u):null); }catch(e){ console.warn('mundo',e); o.M=null; return; } if(!o.M){ o.M=W.crear(prueba||azarosa()); if(B){ W.ponerAlDia(o.M,B.deposito().minutos); o.M.minuto=0; } } };
    carga(); o.fresco=()=>{ if(lee()===u) return true; carga(); return false; }; o.guardar=()=>{ if(!o.M) return false; try{ const g=JSON.stringify(o.M); localStorage.setItem(clave,g); u=g; return true; }catch(e){ return false; } }; return o; }
  window.SENDA_GUARDADO={clave,prueba,azarosa,mundo};
})();
