/* charlas.js — conversaciones ambientales: dos o tres frases entre gente que ya está junta, cuando el jugador pasa cerca.
   Son ambiente. No dan pistas ni datos de aventura, no abren objetivos y no nombran hechos del canon: eso va en los diálogos de cada página.
   Los textos están en LUGARES. Cada charla: q = quién habla (dos papeles: un oficio, 'mayor', 'joven' o '*'), si = condición ('lluvia'), t = réplicas alternas.
   Uso: SENDA_CHARLAS.iniciar({ lugar:'mercado', parejas:()=>[[a,b],…], habla:(quien,aQuien,segundos)=>{…}, ctx:()=>({lluvia:true}) })
        a y b: { g:Group, oficio, edad, alto }. Una charla a la vez por lugar; no se repite ninguna hasta agotar las que encajan. */
(function(){
  const T=window.THREE; if(!T) return;
  const LUGARES={
    mercado:[
      {q:['*','puestero'],t:['¿Esto funciona?','Funcionaba cuando lo compré.','¿Y cuándo fue eso?','Antes de que dejara de funcionar.']},
      {q:['*','puestero'],t:['¿Tiene garantía?','Hasta la esquina.','¿Qué esquina?','Esa.']},
      {q:['*','puestero'],si:'lluvia',t:['Ayer valía la mitad.','Ayer llovía menos.','¿Y qué tiene que ver?','Que la lona no se paga sola.']},
      {q:['*','tendero'],t:['¿Esto es pan?','Tiene forma de pan.','No es lo mismo.','Tiene precio de pan.']},
      {q:['*','*'],si:'lluvia',t:['¿Cuándo dicen que para?','¿Quién lo dice?','Nadie.','Pues entonces.']},
      {q:['*','*'],t:['Te has cambiado el ojo.','El izquierdo.','¿Y ves mejor?','Veo más anuncios.']},
      {q:['*','*'],t:['Llegas tarde.','Se ha parado la pasarela.','La pasarela no se mueve.','Pues eso.']},
      {q:['mayor','*'],t:['Esto antes era una calle tranquila.','¿Cuándo?','Antes de que hubiera calle.']},
      {q:['*','obrero'],t:['¿Habéis arreglado el ascensor?','El ascensor está perfecto.','No sube.','Eso es cosa del edificio.']},
      {q:['*','sanitario'],t:['¿Esto es grave?','¿Duele?','Solo cuando miro la factura.','Entonces es lo normal.']},
      {q:['*','tecnico'],t:['¿Has probado a apagarlo y encenderlo?','Es un horno.','¿Y?']},
      /* el puesto de fideos, que gusta a todo el barrio */
      {q:['*','*'],t:['¿Has probado el 88?','Dos veces.','¿Tan bueno está?','La segunda fue por la primera.']},
      {q:['*','*'],t:['Hay cola en los fideos.','Siempre hay cola.','Pues yo me pongo.','Por eso siempre hay cola.']},
      {q:['*','*'],si:'lluvia',t:['Con esta lluvia, un caldo.','Con sol también dices caldo.','El caldo no mira el tiempo.']},
      {q:['*','puestero'],t:['¿Qué lleva el caldo?','Paciencia.','¿Y de carne?','Paciencia.']},
      {q:['*','*'],t:['Mi primo dice que el del 88 usa agua de la calle.','¿Tu primo el que repite?','Ese.']},
      /* cotilleos */
      {q:['*','*'],t:['La del tercero ha vuelto a tender con lluvia.','Así se lava dos veces.','Y no se seca ninguna.']},
      {q:['*','*'],t:['Han cambiado la cerradura del portal.','¿Quién?','El que ya no puede entrar no fue.']},
      {q:['mayor','*'],t:['El del quinto tiene novia.','¿Cómo lo sabe?','Ha comprado una planta.']},
      {q:['*','*'],t:['En el callejón están pintando otra vez.','¿Y qué ponen?','Oasis.','Por si se nos olvida.']},
      {q:['*','*'],si:'lluvia',t:['El sumidero se ha tragado un zapato.','¿El tuyo?','Ahora ya no.']},
      /* solo si de verdad acaba de pasar algo cerca (percepcion.js) */
      {q:['*','*'],si:'alboroto',t:['¿Has oído eso de antes?','Yo no he oído nada.','Estabas debajo de un puesto.','No oyendo nada.']},
      {q:['*','*'],si:'alboroto',t:['Dicen que ha habido tiros.','¿Quién lo dice?','Los agujeros.']},
      {q:['*','*'],si:'alboroto',t:['¿Y la policía?','Ha venido a preguntar.','¿Qué?','Si quedaban fideos.']},
      {q:['grafitero','grafitero'],t:['Te has comido la segunda S.','Es perspectiva.','Es que no cabe.','Eso es la perspectiva.']},
      {q:['grafitero','grafitero'],t:['¿Y si vienen?','Decimos que ya estaba.','Está fresca.','Decimos que llueve.']},
      {q:['*','grafitero'],t:['¿Tenéis permiso?','Tenemos pared.']}
    ],
    torre:[
      {q:['*','puestero'],t:['¿De qué son los fritos?','De hoy.','No he preguntado eso.','Ya.']},
      {q:['*','puestero'],t:['¿Son especias o es óxido?','Depende del guiso.']},
      {q:['*','*'],t:['¿Todo eso lo subes a pie?','Bajarlo es peor.','¿Por qué?','Porque baja solo.']},
      {q:['*','*'],t:['¿Quién ha tendido en mi cable?','Era el único seco.','Era.']},
      {q:['*','*'],t:['Te oigo roncar tres contenedores más allá.','Será la grúa.','La grúa no habla en sueños.']},
      {q:['*','*'],t:['Se mueve la torre.','Respira.','Preferiría que no.']},
      {q:['joven','mayor'],t:['¿Aquí siempre ha vivido tanta gente?','No. Antes cabíamos.']},
      {q:['*','obrero'],t:['¿Eso aguanta?','Aguanta lo que hay encima.','¿Y si subo yo?','Avisa.']}
    ],
    bar:[
      {q:['*','*'],t:['¿Cómo se llama este sitio?','El bar.','¿Y el de la otra calle?','El otro bar.']},
      {q:['*','*'],t:['Este café sabe a quemado.','Es que lo está.','Ah. Menos mal.']},
      {q:['*','*'],t:['¿Otra?','La última.','Eso dijiste de la anterior.','Y era verdad cuando lo dije.']},
      {q:['*','*'],t:['Ese cartel busca camarero.','Lleva años ahí.','Será exigente.']}
    ],
    gala:[
      {q:['*','*'],t:['Espléndida velada.','¿Ha probado los canapés?','He probado a encontrarlos.']},
      {q:['*','*'],t:['¿Y usted a qué se dedica?','A que no se note.']},
      {q:['*','*'],t:['Me encanta su traje.','Es alquilado.','Lo mío también.','¿El traje?','El entusiasmo.']},
      {q:['*','*'],t:['¿Reconoce a alguien?','A todos los que fingen no reconocerme.']},
      {q:['*','*'],t:['¿No le da vértigo?','Solo cuando pienso en quién paga los motores.']},
      {q:['*','*'],t:['Aquel invitado no ha tocado su copa.','Será abstemio.','Lleva una hora mirando las puertas.','Será arquitecto.']},
      {q:['*','*'],t:['La vista es lo mejor de la ciudad.','Desde aquí no se huele.','A eso me refería.']}
    ] };
  const CERCA=6.5, _c=new T.Vector3(), _p=new T.Vector3();
  function rotulo(){ const cv=document.createElement('canvas'); cv.width=640; cv.height=160; const x=cv.getContext('2d'), tx=new T.CanvasTexture(cv); tx.encoding=T.sRGBEncoding; tx.minFilter=T.LinearFilter; tx.generateMipmaps=false;
    const s=new T.Sprite(new T.SpriteMaterial({map:tx,transparent:true,depthWrite:false,fog:false,toneMapped:false})); s.renderOrder=20; s.visible=false; s.name='charla';
    s.userData.pon=t=>{ x.clearRect(0,0,640,160); x.font='600 34px Inter,system-ui,sans-serif'; const L=['']; t.split(' ').forEach(w=>{ const k=L.length-1, n=(L[k]+' '+w).trim(); if(x.measureText(n).width>560&&L[k]) L.push(w); else L[k]=n; }); const w=Math.max(...L.map(l=>x.measureText(l).width))+44, h=L.length*42+24, x0=(640-w)/2, y0=150-h;
      x.fillStyle='rgba(14,15,18,0.72)'; x.beginPath(); if(x.roundRect) x.roundRect(x0,y0,w,h,16); else x.rect(x0,y0,w,h); x.fill(); x.fillStyle='#f4efe6'; x.textAlign='center'; x.textBaseline='middle'; L.forEach((l,i)=>x.fillText(l,320,y0+12+21+i*42)); tx.needsUpdate=true; };
    return s; }
  function iniciar(o){ const L=LUGARES[o.lugar]; if(!L) return null; const usada=new Set(); let S=null, act=null, espera=4+Math.random()*5; const es=(p,q)=>q==='*'||p.oficio===q||p.edad===q;
    const vale=p=>p.g.visible&&p.g.userData.modelo, pos=p=>p.g.getWorldPosition(_p);
    const cara=(f,...a)=>{ const C=window.SENDA_ROSTRO; if(C) C[f](...a); };
    const calla=()=>{ if(act) act.par.forEach(p=>{ cara('escuchar',p.g,false); cara('callar',p.g); }); act=null; if(S) S.visible=false; };
    const paso=dt=>{ const SE=window.SENDA, cam=SE&&SE.cam&&SE.cam(), sc=SE&&SE.scene&&SE.scene(); if(!cam||!sc||document.hidden) return; if(window.__peliCam){ calla(); return; } cam.getWorldPosition(_c);
      if(act){ const p=act.par[act.k%2]; if(!act.par.every(vale)||pos(p).distanceTo(_c)>CERCA*1.7||(o.sigue&&!o.sigue(act.par))){ calla(); espera=8; return; } S.position.set(_p.x,_p.y+(p.alto||1.72)*(p.st==="sit"||p.poi&&p.poi.sit?0.74:1)+0.12,_p.z); if((act.t-=dt)>0) return;
        if(++act.k>=act.c.t.length){ calla(); espera=16+Math.random()*16; return; } dice(); return; }
      if((espera-=dt)>0) return; espera=1.5; const X=o.ctx?o.ctx():{}, P=o.parejas().filter(([a,b])=>vale(a)&&vale(b)&&pos(a).distanceTo(_c)<CERCA); if(!P.length) return;
      const C=[]; P.forEach(([a,b])=>[[a,b],[b,a]].forEach(q=>L.forEach((c,i)=>{ if((!c.si||X[c.si])&&(c.si!=='alboroto'||!usada.has(i))&&es(q[0],c.q[0])&&es(q[1],c.q[1])&&!(c.q[1]==='*'&&/puestero|tendero/.test(q[1].oficio||''))) C.push({par:q,c,i,n:c.q.filter(z=>z!=='*').length}); }))); if(!C.length) return;
      let N=C.filter(e=>!usada.has(e.i)); if(!N.length){ usada.clear(); N=C; } const m=Math.max(...N.map(e=>e.n)), Q=N.filter(e=>e.n===m||e.c.si==='alboroto'||Math.random()<0.4); const e=Q[(Math.random()*Q.length)|0]; usada.add(e.i); if(!S){ S=rotulo(); S.scale.set(1.76,0.44,1); S.center.set(0.5,0); sc.add(S); } act={par:e.par,c:e.c,k:0,t:0}; dice(); };
    function dice(){ const s=act.c.t[act.k], p=act.par[act.k%2], q=act.par[(act.k+1)%2]; act.t=1.5+s.length*0.055; S.userData.pon(s); pos(p); S.position.set(_p.x,_p.y+(p.alto||1.72)*(p.st==="sit"||p.poi&&p.poi.sit?0.74:1)+0.12,_p.z); S.visible=true; o.habla&&o.habla(p,q,act.t,s); cara('callar',q.g); cara('escuchar',q.g,true); cara('escuchar',p.g,false); cara('hablar',p.g,{texto:s,dura:act.t-0.5}); if(/!/.test(s)&&Math.random()<0.6) cara('emocion',p.g,Math.random()<0.7?'sonrisa':'sorpresa',{fuerza:0.45,dura:act.t}); else if(/\?/.test(s)) cara('emocion',p.g,'duda',{fuerza:0.4,dura:act.t});
      /* la cabeza acompaña a lo que se dice, y quien escucha encaja el remate: con media sonrisa o sin verle la gracia, y siempre un poco después */
      if(/^(No|Nadie|Ninguno|Tampoco|Preferiría que no)(?![a-zñáéíóú])/.test(s)) cara('gesto',p.g,'negar'); else if(/^(Sí|Claro|Ya|Pues eso|Era|Exacto)(?![a-zñáéíóú])/.test(s)) cara('gesto',p.g,'asentir');
      if(act.k===act.c.t.length-1){ const e=act; setTimeout(()=>{ if(act!==e) return; const v=Math.random(); if(v<0.55) cara('emocion',q.g,'sonrisa',{fuerza:0.35+Math.random()*0.3,dura:2.6}); else if(v<0.85) cara('emocion',q.g,'duda',{fuerza:0.45,dura:2}); else cara('gesto',q.g,'negar'); },500+act.t*550); } }
    const id=setInterval(()=>paso(0.25),250); return {paso,calla,get activa(){ return act&&{texto:act.c.t[act.k],k:act.k,rotulo:S}; },para:()=>{ clearInterval(id); calla(); }}; }
  /* parejas de un VIDA.mundo: quietos, sin miedo, a menos de 2,1 m y con papel (los personajes de la historia no tienen oficio y no entran) */
  const vecinos=W=>()=>{ const G=W.gente.filter(p=>p.g.visible&&p.oficio&&p.st!=='walk'&&!p.re&&!(p.miedo>0)), R=[]; G.forEach((a,i)=>G.slice(i+1).forEach(b=>{ if(Math.hypot(a.g.position.x-b.g.position.x,a.g.position.z-b.g.position.z)<2.1) R.push([a,b]); })); return R; };
  const vida=(W,lugar,ctx)=>iniciar({lugar,ctx,parejas:vecinos(W),sigue:P=>P.every(p=>p.st!=='walk'&&!p.re&&!(p.miedo>0)),habla:(p,q,s,txt)=>{ q.habla=0; p.decir=/^(No|Nadie|Ninguno|Tampoco|Preferiría que no)\b/.test(txt)?'Idle_No_Loop':/^(Sí|Claro|Pues eso|Era|Ya|Depende)\b/.test(txt)?'Yes':null; q.decir=null; p.habla=s; p.charla=true; p.mira=q; q.mira=p; p.t=Math.max(p.t,s+1.5); q.t=Math.max(q.t,s+1.5); }});
  const corros=(C,lugar)=>{ const de=g=>{ const f=g.userData.poblacion||{}; return g._ch||(g._ch={g,oficio:f.oficio,edad:f.edad,alto:(f.altura||1.7)*(f.estatura||1)}); }; return iniciar({lugar,parejas:()=>{ const R=[]; C.grupos.forEach(k=>k.c.forEach((a,i)=>k.c.slice(i+1).forEach(b=>R.push([de(a),de(b)])))); return R; },habla:(p,q,s)=>{ const k=C.grupos.find(k=>k.c.includes(p.g)); if(k) C.turno(k,p.g,q.g,s+0.5); }}); };
  window.SENDA_CHARLAS={LUGARES,iniciar,vida,corros};
})();
