// senda-salas: salas en directo para recorrer juntos los escenarios de La Senda (2 a 6 personas por sala).
// Cada sala es un Durable Object con WebSockets en hibernación: sólo reparte mensajes, no guarda nada.
// Además guarda la bolsa de cada jugador (PC y mochila de las tiendas) bajo un código largo al azar: /bolsa/CODIGO (GET y PUT).
// Mensajes (JSON): hola {nombre,pj,pag} · pos {pag,x,y,z,r,m,mo (montura)} · chat {txt} · j {k,…} (juego: aventuras compartidas,
// p. ej. predator.html; el contenido lo decide la página y el servidor no lo mira). El servidor añade el id y los reenvía a los demás.
const MAX=6, ORIGENES=/^(https:\/\/sir-seawolf\.github\.io|http:\/\/localhost(:\d+)?|http:\/\/127\.0\.0\.1(:\d+)?)$/;
const txt=(v,n)=>String(v==null?'':v).replace(/[\u0000-\u001f]/g,'').slice(0,n);
const num=v=>{ const x=+v; return Number.isFinite(x)?Math.round(Math.max(-1e5,Math.min(1e5,x))*100)/100:0; };

export class Sala {
  constructor(state){ this.state=state; }
  async fetch(req){
    if(req.headers.get('Upgrade')!=='websocket') return new Response('Se espera WebSocket',{status:426});
    const socks=this.state.getWebSockets();
    if(socks.length>=MAX) return new Response('Sala llena',{status:409});
    const pair=new WebSocketPair(), [cli,srv]=Object.values(pair), id=crypto.randomUUID().slice(0,8);
    this.state.acceptWebSocket(srv); srv.serializeAttachment({id,nombre:'',pj:'',pag:'',t:0,n:0});
    srv.send(JSON.stringify({t:'tu',id,max:MAX,otros:socks.map(w=>w.deserializeAttachment()).filter(a=>a&&a.nombre).map(({id,nombre,pj,pag})=>({id,nombre,pj,pag}))}));
    return new Response(null,{status:101,webSocket:cli});
  }
  reparte(de,obj){ const s=JSON.stringify(obj); for(const w of this.state.getWebSockets()) if(w!==de) try{ w.send(s); }catch(e){} }
  async webSocketMessage(ws,msg){
    if(typeof msg!=='string'||msg.length>8000) return; /* «j» puede llevar el estado de la partida; el resto, como antes, hasta 800 */
    let d; try{ d=JSON.parse(msg); }catch(e){ return; }
    if(!d||typeof d!=='object'||(d.t!=='j'&&msg.length>800)) return;
    const a=ws.deserializeAttachment()||{}, now=Date.now();
    if(now-a.t>1000){ a.t=now; a.n=0; } a.n++;
    if(a.n>25){ ws.serializeAttachment(a); return; } /* más de 25 mensajes por segundo: se ignoran */
    let out=null;
    if(d.t==='hola'){ a.nombre=txt(d.nombre,24)||'Errante'; a.pj=txt(d.pj,40); a.pag=txt(d.pag,60); out={t:'hola',id:a.id,nombre:a.nombre,pj:a.pj,pag:a.pag}; }
    else if(d.t==='pos'){ a.pag=txt(d.pag,60)||a.pag; out={t:'pos',id:a.id,pag:a.pag,x:num(d.x),y:num(d.y),z:num(d.z),r:num(d.r),m:d.m?1:0,mo:txt(d.mo,16)}; }
    else if(d.t==='j'&&a.nombre&&typeof d.k==='string'){ out=Object.assign({},d,{t:'j',id:a.id,k:txt(d.k,24)}); }
    else if(d.t==='chat'&&a.nombre){ const t=txt(d.txt,200).trim(); if(t) out={t:'chat',id:a.id,nombre:a.nombre,txt:t}; }
    ws.serializeAttachment(a);
    if(out) this.reparte(ws,out);
  }
  async webSocketClose(ws,code){ const a=ws.deserializeAttachment()||{}; this.reparte(ws,{t:'adios',id:a.id}); try{ ws.close(code===1005?1000:code,'adios'); }catch(e){} }
  async webSocketError(ws){ const a=ws.deserializeAttachment()||{}; this.reparte(ws,{t:'adios',id:a.id}); }
}

// La bolsa: un objeto por código. Guarda {pc, moch:{id:n}, v}. PUT con la versión que leíste; si otro dispositivo escribió antes, 409 con la actual.
export class Bolsa {
  constructor(state){ this.state=state; this.t=0; this.n=0; }
  async fetch(req){
    const cab={'access-control-allow-origin':'*','content-type':'application/json; charset=utf-8','cache-control':'no-store'};
    const cur=(await this.state.storage.get('b'))||{pc:null,moch:{},v:0};
    if(req.method==='GET') return new Response(JSON.stringify(cur),{headers:cab});
    if(req.method!=='PUT') return new Response('{"error":"método"}',{status:405,headers:cab});
    const now=Date.now(); if(now-this.t>60000){ this.t=now; this.n=0; } if(++this.n>60) return new Response('{"error":"despacio"}',{status:429,headers:cab});
    let d; try{ const tx=await req.text(); if(tx.length>4000) throw 0; d=JSON.parse(tx); }catch(e){ return new Response('{"error":"datos"}',{status:400,headers:cab}); }
    if((d.v|0)!==cur.v) return new Response(JSON.stringify(cur),{status:409,headers:cab});
    const pc=Math.round(+d.pc); if(!Number.isFinite(pc)||pc<0||pc>1e7) return new Response('{"error":"pc"}',{status:400,headers:cab});
    const moch={}; let k=0; for(const [id,n] of Object.entries(d.moch||{})){ if(++k>60) break; const c=Math.round(+n); if(/^[a-z0-9_]{1,32}$/.test(id)&&Number.isFinite(c)&&c>0&&c<10000) moch[id]=c; }
    const nb={pc,moch,v:cur.v+1}; await this.state.storage.put('b',nb); return new Response(JSON.stringify(nb),{headers:cab});
  }
}

export default {
  async fetch(req,env){
    const u=new URL(req.url), cab={'access-control-allow-origin':'*','content-type':'text/plain; charset=utf-8'};
    if(u.pathname==='/'||u.pathname==='/salud') return new Response('senda-salas: en marcha',{headers:cab});
    const o=req.headers.get('Origin'); if(o&&!ORIGENES.test(o)) return new Response('Origen no permitido',{status:403,headers:cab});
    const b=u.pathname.match(/^\/bolsa\/([A-Z0-9]{16})$/);
    if(b){ if(req.method==='OPTIONS') return new Response(null,{headers:{'access-control-allow-origin':'*','access-control-allow-methods':'GET, PUT','access-control-allow-headers':'content-type','access-control-max-age':'86400'}});
      return env.BOLSAS.get(env.BOLSAS.idFromName(b[1])).fetch(req); }
    const m=u.pathname.match(/^\/sala\/([A-Z0-9]{4,8})$/); if(!m) return new Response('No encontrado',{status:404,headers:cab});
    return env.SALAS.get(env.SALAS.idFromName(m[1])).fetch(req);
  }
};
