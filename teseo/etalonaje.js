/* etalonaje.js — una paleta por escenario, dentro de la curva de tono (interno, no es contrato).
   Se carga justo después de three.js y antes de crear el dibujante. No añade pase final, texturas ni uniformes: son constantes en el sombreador,
   así que llega igual al visor, al móvil y al resplandor de la calidad alta.
   No toca lo que emite con color propio (toneMapped:false: neones, rótulos, pantallas), ni el cielo ni la niebla, que ya traen el color de su hora.
   Paleta: sombras y luces = tinte RGB (se iguala su luminosidad: tiñe, no aclara ni oscurece); sat = saturación; con = contraste (0 = nada; máximo 0,2)
   alrededor de «eje», el gris que no cambia (0,3 si no se dice; más bajo en sitios oscuros, para no cerrar las sombras).
   ?et=0 lo apaga para comparar; ?et=<paleta> prueba otra. Un escenario nuevo solo necesita su fila y su página. */
(function(){ if(!window.THREE) return;
  /* LÁMPARAS FUERA DE ALCANCE. three.js calcula en cada píxel el brillo completo de todas las lámparas, aunque el punto quede fuera de su alcance y el resultado
     sea cero (en el claro de la finca, las doce de la casa). Aquí se salta ese cálculo: la imagen es la misma. Va aquí porque este archivo se carga en todas las
     páginas antes de crear el dibujante. ?lamp=0 vuelve a lo de siempre, para comparar. */
  if(!/[?&]lamp=0/.test(location.search)){ const R='RE_Direct( directLight, geometry, material, reflectedLight );', C=THREE.ShaderChunk, q=C.lights_fragment_begin.split(R);
    if(q.length===4) C.lights_fragment_begin=q[0]+'if ( directLight.visible ) { '+R+' }'+q[1]+'if ( directLight.visible ) { '+R+' }'+q[2]+R+q[3]; } /* puntuales y focos; la direccional, siempre */
  /* COLORES LISOS. En r128 un color hexadecimal se toma tal cual como luz lineal: un cuero 0x2a1c14 salía beige y un granate, rosa, y lo liso parecía de juguete junto a lo
     texturizado. SENDA_TONO lo devuelve a su sitio a medio camino (exponente 1,5; la conversión completa sería 2,2 y las lámparas ya están ajustadas a lo de ahora).
     Solo materiales sin textura y solo en páginas con salida sRGB. ?tono=0 lo apaga para comparar. */
  const TONO=/[?&]tono=0/.test(location.search)?1:1.5; window.SENDA_TONO=m=>{ if(TONO!==1&&m&&m.color&&!m.map&&!m.vertexColors){ const c=m.color; c.setRGB(Math.pow(c.r,TONO),Math.pow(c.g,TONO),Math.pow(c.b,TONO)); } return m; };
  const P=window.SENDA_PALETAS={
    teseo:  {sombras:[0.90,1.00,1.10],luces:[1.07,1.00,0.88],sat:1.06,con:0.16,eje:0.16,lineal:1}, /* nave habitada: ámbar sobre sombra fría */
    ep7:    {sombras:[0.88,0.99,1.16],luces:[0.99,1.00,1.02],sat:0.94,con:0.09,eje:0.26,lineal:1}, /* estación: acero azulado, luz limpia */
    ep9:    {sombras:[0.88,1.00,1.14],luces:[1.07,1.00,0.90],sat:1.04,con:0.14,eje:0.20}, /* puerto industrial: noche azul, lámparas de trabajo */
    oasis:  {sombras:[0.98,0.97,1.17],luces:[1.06,1.00,0.92],sat:1.04,con:0.20,eje:0.22}, /* arrabales: violeta en la sombra, ámbar en la luz */
    torre:  {sombras:[1.00,0.94,1.20],luces:[1.10,0.99,0.84],sat:1.05,con:0.18,eje:0.24}, /* atardecer: el hogar, cálido, contra el violeta */
    palacio:{sombras:[0.90,1.00,1.14],luces:[1.08,1.00,0.86],sat:1.04,con:0.18,eje:0.22}, /* oro dentro, noche fuera */
    finca:  {sombras:[0.92,1.01,1.04],luces:[1.04,1.00,0.93],sat:1.02,con:0.14,eje:0.36}, /* claro en la selva: sol dorado, sombra verde */
    ruinas: {sombras:[0.84,0.99,1.24],luces:[1.05,1.00,0.92],sat:0.90,con:0.20,eje:0.18}, /* luna fría, focos cálidos */
    tierra: {sombras:[0.96,1.00,1.06],luces:[1.02,1.00,0.98],sat:0.98,con:0.08,eje:0.40}  /* la Tierra: casi neutra, su cielo es una foto */
  };
  const PAG={index:'teseo',nave:'teseo',xr:'teseo','':'teseo',ep7:'ep7',ep9:'ep9',contenedores:'oasis',experimental:'teseo',torre:'torre',palacio:'palacio',finca:'finca',ruinas:'ruinas',tierra:'tierra'};
  const pag=(location.pathname.split('/').pop()||'').replace(/\.html$/,''), q=(/[?&]et=(\w+)/.exec(location.search)||[])[1], base=P[PAG[pag]], p=q==='0'?null:P[q]||base;
  if(!base) return;
  const S=THREE.ShaderChunk, f=v=>v.toFixed(4), v3=a=>{ const l=a[0]*0.2126+a[1]*0.7152+a[2]*0.0722; return 'vec3('+a.map(x=>f(x/l)).join(',')+')'; };
  let G='vec3 etalona( vec3 c ) { return c; }\n';
  if(p) G='vec3 etalona( vec3 c ) {\n'+(base.lineal?'':' c=sqrt(max(c,vec3(0.0)));\n')+
    ' float l=dot(c,vec3(0.2126,0.7152,0.0722)); c=max(mix(vec3(l),c,'+f(p.sat)+'),vec3(0.0));\n'+
    ' c*=mix(mix('+v3(p.sombras)+','+v3(p.luces)+',smoothstep(0.08,0.55,l)),vec3(1.0),0.8*smoothstep(0.60,0.95,l));\n'+ /* cerca del blanco no se tiñe ni se contrasta: ni manchas en las paredes al sol ni resplandor donde no lo había */
    ' vec3 k=min(c,vec3(1.0)); c+='+f(p.con*7)+'*k*(k-'+f(p.eje||0.3)+')*(1.0-k)*(1.0-k);\n'+(base.lineal?'':' c*=c;\n')+' return c;\n}\n';
  let T=S.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }',G+
    /* Teseo y EP-7 (salida sin sRGB): hombro suave. Hasta 0,5 el color no cambia; por encima se comprime sin perder el tono, y las chapas junto a una lámpara conservan juntas y remaches */
    'vec3 CustomToneMapping( vec3 color ) { float m=max(color.r,max(color.g,color.b)); if(m>0.5) color*=(0.5+0.4*(1.0-exp(-(m-0.5)/0.55)))/m; return etalona(color); }');
  if(T.indexOf('etalona')<0){ console.warn('etalonaje: three.js ha cambiado; sin paleta'); return; }
  if(!base.lineal){ /* las demás: ACES y, a su salida, la paleta. «etalona» tiene que ir antes que quien la usa */
    T=T.replace(G,'').replace('vec3 ACESFilmicToneMapping(',G+'vec3 ACESFilmicToneMapping(').replace(/(vec3 ACESFilmicToneMapping[\s\S]*?)return saturate\( color \);/,'$1return etalona( saturate( color ) );'); }
  S.tonemapping_pars_fragment=T;
  /* en las páginas lineales, MeshBasic es luz propia: no se toca */
  if(base.lineal) THREE.ShaderLib.basic.fragmentShader=THREE.ShaderLib.basic.fragmentShader.replace('#include <tonemapping_fragment>','');
  window.SENDA_ETALONAJE={paleta:p,pagina:pag};
})();
