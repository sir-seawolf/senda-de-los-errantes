/* perfiles.js — un solo sitio para decidir cuánto se pone de cada efecto y qué aspecto tiene cada escenario (D36; interno, no es contrato).
   Se carga después de three.js y antes que etalonaje.js, en todas las páginas del juego. Los módulos preguntan; ninguno decide por su cuenta.
     DISPOSITIVOS[dispositivo][nivel][efecto]  cuánto: 0 = nada. Aquí se ajusta el rendimiento.
     ESCENARIOS[nombre]                        cómo: paleta, reflejos, resplandor, niebla baja… Aquí se ajusta la identidad. Puede retocar efectos
                                               con «multiplica» (p. ej. {luces:0.8}), pero nunca encender lo que el dispositivo apaga.
   SENDA_PERFIL.v('brillo') da el valor de ahora. pon({brillo:0}) cambia uno en marcha y avisa con el suceso «senda-perfil».
   Un escenario nuevo solo necesita su fila y su página en PAGINA. Direcciones de prueba: ?perfil=visor, ?fx=brillo:0,sombras:512
   Los valores de «visor» son una propuesta hasta medirlos en un Quest 3S. El coste de cada efecto se mide con pruebas_navegador/vistas.py (EFECTOS=1). */
(function(W){
  /* efecto            qué es                                                        unidad
     resolucion        puntos de pantalla por punto de página, como mucho             nº
     brillo            resplandor de neones y lámparas (pase final)                   factor de fuerza
     sombras           mapa de sombras de la luna o el sol                            lado en píxeles
     contacto          mancha bajo personas y vehículos                               0/1
     haces             conos de luz y halos simulados                                 0/1
     luces             lámparas puntuales a la vez (donde hay luces.js)               parte del máximo de la página
     particulas        vapor, polvo, chispas, salpicaduras                            parte del máximo
     mojado            reflejo de neones y lámparas en el suelo                       0/1
     niebla            bancos bajos de humedad                                        parte del máximo
     lejos             distancia a la que se deja de dibujar lo menudo                metros
     extras            figurantes que no son necesarios para la escena                0/1 */
  const DISPOSITIVOS={
    pc:{
      alta: {resolucion:2,brillo:1,sombras:2048,contacto:1,haces:1,luces:1,particulas:1,mojado:1,niebla:1,lejos:40,extras:1},
      media:{resolucion:1,brillo:0,sombras:1024,contacto:1,haces:1,luces:1,particulas:1,mojado:1,niebla:0.6,lejos:28,extras:1},
      baja: {resolucion:1,brillo:0,sombras:0,contacto:1,haces:1,luces:0,particulas:0.5,mojado:1,niebla:0,lejos:22,extras:0}},
    movil:{
      alta: {resolucion:2,brillo:0,sombras:2048,contacto:1,haces:1,luces:1,particulas:1,mojado:1,niebla:0.6,lejos:40,extras:1},
      media:{resolucion:1,brillo:0,sombras:1024,contacto:1,haces:1,luces:1,particulas:0.7,mojado:1,niebla:0.4,lejos:28,extras:1},
      baja: {resolucion:1,brillo:0,sombras:0,contacto:1,haces:1,luces:0,particulas:0.5,mojado:1,niebla:0,lejos:22,extras:0}},
    visor:{ /* dos ojos y 13,9 ms: sin pases finales ni capas grandes superpuestas. Sin medir en Quest 3S */
      alta: {resolucion:1,brillo:0,sombras:1024,contacto:1,haces:1,luces:0.67,particulas:0.6,mojado:1,niebla:0.3,lejos:32,extras:1},
      media:{resolucion:1,brillo:0,sombras:1024,contacto:1,haces:1,luces:0.5,particulas:0.5,mojado:1,niebla:0,lejos:26,extras:1},
      baja: {resolucion:1,brillo:0,sombras:0,contacto:1,haces:0,luces:0,particulas:0.3,mojado:1,niebla:0,lejos:20,extras:0}}};
  const NIVELES=['alta','media','baja'];

  /* paleta: sombras y luces = tinte RGB (se iguala su luminosidad: tiñe, no aclara ni oscurece); sat = saturación; con = contraste alrededor de «eje», el gris que
       no cambia; lineal = página sin salida sRGB (etalonaje.js). entorno: la habitación de paneles de color que reflejan metales y suelos mojados;
       mate y brillante, cuánto recibe cada tipo de material. brillo: resplandor (estetica.js) */
  const ESCENARIOS={
    teseo:{ /* nave habitada: ámbar sobre sombra fría */
      paleta:{sombras:[0.90,1.00,1.10],luces:[1.07,1.00,0.88],sat:1.06,con:0.16,eje:0.16,lineal:1},
      entorno:{base:0x14100c,mate:0.2,brillante:1.0,paneles:[[0xffb060,2.0,0,7,0,10,3],[0xfff0d8,1.4,-8,3,0,3,2],[0x4fc8d8,1.0,8,2,4,2,1]]},
      brillo:{fuerza:0.6,radio:0.4,umbral:0.85,gamma:false}},
    ep7:{ /* estación: acero azulado, luz limpia */
      paleta:{sombras:[0.88,0.99,1.16],luces:[0.99,1.00,1.02],sat:0.94,con:0.09,eje:0.26,lineal:1},
      entorno:{base:0x0c1016,mate:0.2,brillante:1.0,paneles:[[0xd8e8f0,2.0,0,8,0,10,2],[0x5fd3ff,1.6,-8,3,4,3,1],[0xffb060,1.2,8,2,-5,2,1]]},
      brillo:{fuerza:0.6,radio:0.4,umbral:0.85,gamma:false}},
    ep9:{ /* puerto industrial: noche azul, lámparas de trabajo */
      paleta:{sombras:[0.88,1.00,1.14],luces:[1.07,1.00,0.90],sat:1.04,con:0.14,eje:0.20},
      entorno:{base:0x0a121a,mate:0.22,brillante:1.05,paneles:[[0x8fd0ea,1.5,0,3,-9,16,5],[0xffa850,0.9,-8,6,2,4,2],[0xd8ecf6,1.0,3,8,3,8,2],[0x3a5a70,0.7,8,3,6,6,4]]},
      brillo:{fuerza:0.5,radio:0.45,umbral:0.86}},
    oasis:{ /* arrabales: violeta en la sombra, ámbar en la luz */
      paleta:{sombras:[0.98,0.97,1.17],luces:[1.06,1.00,0.92],sat:1.04,con:0.20,eje:0.22},
      entorno:{base:0x0b0b12,mate:0.25,brillante:1.4,paneles:[[0xe884b0,1.3,-8,3,-6,6,1.2],[0x8fd4e6,2,8,4,5,5,1],[0xffb258,3,0,2,9,8,2],[0xffb258,1.8,-3,1.6,-9,5,1.4],[0x585a82,0.7,0,9,0,14,14],[0x9ae0b0,0.7,-9,1.5,6,3,0.8]]}, /* lo que refleja el metal: ámbar de los puestos y cielo gris violáceo; con los neones puros, bidones y postes salían rosas */
      brillo:{fuerza:0.85,radio:0.45,umbral:0.86}},
    torre:{ /* atardecer: el hogar, cálido, contra el violeta */
      paleta:{sombras:[1.00,0.94,1.20],luces:[1.10,0.99,0.84],sat:1.05,con:0.18,eje:0.24},
      entorno:{base:0x2a1e26,mate:0.3,brillante:1.3,paneles:[[0xffa050,3.2,-9,1.5,-2,9,3],[0xc07090,1.6,0,6,6,12,6],[0x3a3060,1.2,0,9,0,14,14],[0xff5ab4,2.5,7,2,-6,3,0.8],[0x5fe0ff,2.5,-6,2.5,8,3,0.8]]},
      brillo:{fuerza:0.7,radio:0.5,umbral:0.88}},
    palacio:{ /* oro dentro, noche fuera */
      paleta:{sombras:[0.90,1.00,1.14],luces:[1.08,1.00,0.86],sat:1.04,con:0.18,eje:0.22},
      entorno:{base:0x14100c,mate:0.16,brillante:1.0,paneles:[[0xffd6a0,1.8,0,9,0,14,14],[0x35556b,1.2,0,3,12,8,2],[0xdce7e5,0.8,8,4,-6,4,2]]},
      brillo:{fuerza:0.55,radio:0.4,umbral:0.86}},
    finca:{ /* claro en la selva: sol dorado, sombra verde */
      paleta:{sombras:[0.92,1.01,1.04],luces:[1.04,1.00,0.93],sat:1.02,con:0.14,eje:0.36},
      entorno:{base:0x1a2414,mate:0.3,brillante:1.0,paneles:[[0xbfd8e8,1.6,0,9,0,14,14],[0xffe0b0,2.4,-8,4,-4,6,3],[0x4a7a3a,1.2,6,1,6,10,2]]},
      brillo:{fuerza:0.5,radio:0.4,umbral:0.92}},
    ruinas:{ /* luna fría, focos cálidos */
      paleta:{sombras:[0.84,0.99,1.24],luces:[1.05,1.00,0.92],sat:0.90,con:0.20,eje:0.18},
      entorno:{base:0x0a1018,mate:0.12,brillante:1.0,paneles:[[0x6a80b0,1.8,0,9,0,14,14],[0x2a4a2a,1.0,8,1,0,6,2],[0xffe8c0,2.2,-7,3,5,2,1]]},
      brillo:{fuerza:0.6,radio:0.45,umbral:0.86}},
    tierra:{ /* la Tierra: casi neutra, su cielo es una foto */
      paleta:{sombras:[0.96,1.00,1.06],luces:[1.02,1.00,0.98],sat:0.98,con:0.08,eje:0.40}}
  };
  const PAGINA={index:'teseo',nave:'teseo',xr:'teseo','':'teseo',experimental:'teseo',ep7:'ep7',ep9:'ep9',contenedores:'oasis',torre:'torre',palacio:'palacio',finca:'finca',ruinas:'ruinas',tierra:'tierra'};

  /* quién es: la dirección manda; luego, si hay una sesión inmersiva; luego el navegador del visor; luego la pantalla táctil */
  function dispositivo(o){ return DISPOSITIVOS[o.pedido]?o.pedido:o.inmersivo||/OculusBrowser|\bQuest\b/.test(o.agente||'')?'visor':o.tactil?'movil':'pc'; }
  function pide(t){ const r={}; String(t||'').split(',').forEach(p=>{ const [k,v]=p.split(':'); if(k in DISPOSITIVOS.pc.alta&&v!==''&&isFinite(v)) r[k]=Math.max(0,+v); }); return r; }
  /* valores finales: dispositivo y nivel, por el retoque del escenario, y encima lo pedido a mano */
  function calcula(dis,nivel,esc,mano){ const b=DISPOSITIVOS[dis][nivel]||DISPOSITIVOS[dis].alta, m=(ESCENARIOS[esc]||{}).multiplica||{}, r={}; for(const k in b) r[k]=b[k]*(m[k]==null?1:m[k]); return Object.assign(r,mano||{}); }

  const q=s=>(new RegExp('[?&]'+s+'=([^&]*)').exec(W.location?W.location.search:'')||[])[1];
  const pag=W.location?(W.location.pathname.split('/').pop()||'').replace(/\.html$/,''):'', esc=PAGINA[pag]||null;
  let guardado=null; try{ guardado=W.localStorage.getItem('teseoCalidad'); }catch(e){}
  /* sin elección guardada, un móvil modesto empieza en baja; perf.js mide después la fluidez y puede bajar un escalón */
  const N=W.navigator||{}, modesto=()=>tactil()&&((N.deviceMemory||4)<=4||(N.hardwareConcurrency||4)<=4), tactil=()=>!!(W.matchMedia&&W.matchMedia('(pointer:coarse)').matches);
  let nivel=NIVELES.includes(guardado)?guardado:modesto()?'baja':'alta', inmersivo=false, mano=pide(q('fx')), V=null;
  const dis=()=>dispositivo({pedido:q('perfil'),inmersivo,agente:W.navigator&&W.navigator.userAgent,tactil:tactil()});
  const rehaz=aviso=>{ V=calcula(dis(),nivel,esc,mano); if(aviso&&W.dispatchEvent) W.dispatchEvent(new W.CustomEvent('senda-perfil',{detail:V})); };
  rehaz();
  W.SENDA_PERFIL={DISPOSITIVOS,ESCENARIOS,PAGINA,NIVELES,calcula,elige:dispositivo,pide,
    get dispositivo(){ return dis(); }, get nivel(){ return nivel; }, set nivel(n){ if(NIVELES.includes(n)&&n!==nivel){ nivel=n; rehaz(true); } },
    elegido:NIVELES.includes(guardado)?guardado:null, get escenario(){ return esc; }, get aspecto(){ return ESCENARIOS[esc]||{}; }, v:k=>V[k], efectos:()=>Object.assign({},V),
    pon(o){ Object.assign(mano,o); rehaz(true); },
    visor(on){ if(inmersivo!==!!on){ inmersivo=!!on; rehaz(true); } } };
})(window);
