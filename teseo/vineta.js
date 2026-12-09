/* Viñeta: oscurece suavemente los bordes de la imagen en todos los recorridos, para que la luz «pinte» el centro
   del plano en vez de iluminarlo todo por igual. Sin coste de render (es CSS sobre el lienzo) y sin bloquear clics. */
(function(){
  const st=document.createElement('style');
  st.textContent='#vineta{position:fixed;inset:0;pointer-events:none;background:radial-gradient(ellipse at 50% 46%,rgba(0,0,0,0) 52%,rgba(8,5,2,.30) 80%,rgba(6,4,2,.62) 100%)}'
    +'body.peli #vineta{background:radial-gradient(ellipse at 50% 46%,rgba(0,0,0,0) 44%,rgba(8,5,2,.38) 76%,rgba(6,4,2,.72) 100%)}'; /* en las películas, algo más cerrada */
  document.head.appendChild(st);
  const v=document.createElement('div'); v.id='vineta'; v.setAttribute('aria-hidden','true');
  (document.body?Promise.resolve():new Promise(r=>addEventListener('DOMContentLoaded',r))).then(()=>{ const cv=document.querySelector('canvas#c')||[...document.querySelectorAll('canvas')].sort((a,b)=>b.width*b.height-a.width*a.height)[0]; if(cv&&cv.parentNode) cv.after(v); else document.body.prepend(v); }); /* justo encima del lienzo 3D: menús y subtítulos quedan por encima */
})();
