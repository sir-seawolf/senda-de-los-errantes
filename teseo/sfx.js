/* Efectos de sonido sintetizados (Web Audio, sin archivos): común al Teseo y a EP-7.
   Pasan por el mismo volumen general que la música. La página expone window.SENDA.audio() → {AC, master} y SENDA.audioInit().
   Uso: SFX('laser') · SFX('boom',{big:true}) · SFX.engine(nivel 0..1) para el zumbido continuo de los propulsores. */
(function(){
  let A=null, out=null, NB=null, eng=null;
  function ctx(){ const G=window.SENDA; if(!G||!G.audio) return null; let a=G.audio(); if(!a.AC&&G.audioInit){ G.audioInit(); a=G.audio(); } if(!a.AC) return null;
    if(A!==a.AC){ A=a.AC; out=A.createGain(); out.gain.value=0.55; out.connect(a.master); NB=A.createBuffer(1,A.sampleRate,A.sampleRate); const d=NB.getChannelData(0); for(let i=0;i<d.length;i++) d[i]=Math.random()*2-1; eng=null; }
    if(A.state==='suspended') A.resume(); return A; }
  const env=(g,t,a,peak,d)=>{ g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(peak,t+a); g.gain.exponentialRampToValueAtTime(0.0001,t+a+d); };
  function osc(type,f0,f1,dur,vol,delay){ const t=A.currentTime+(delay||0), o=A.createOscillator(), g=A.createGain(); o.type=type; o.frequency.setValueAtTime(f0,t); if(f1) o.frequency.exponentialRampToValueAtTime(f1,t+dur); env(g,t,0.005,vol,dur); o.connect(g).connect(out); o.start(t); o.stop(t+dur+0.05); }
  function noise(dur,vol,fType,f0,f1,q,delay){ const t=A.currentTime+(delay||0), s=A.createBufferSource(), f=A.createBiquadFilter(), g=A.createGain(); s.buffer=NB; s.loop=true; f.type=fType||'lowpass'; f.frequency.setValueAtTime(f0||1200,t); if(f1) f.frequency.exponentialRampToValueAtTime(f1,t+dur); f.Q.value=q||0.7; env(g,t,0.004,vol,dur); s.connect(f).connect(g).connect(out); s.start(t,Math.random()*0.5); s.stop(t+dur+0.05); }
  const last={};
  const LIB={
    laser(){ osc('square',1400,220,0.12,0.18); osc('sine',2200,600,0.08,0.08); },           // ráfaga de bláster
    hit(){ noise(0.08,0.25,'bandpass',2500,800,2); osc('triangle',600,200,0.06,0.1); },      // impacto en un enemigo
    boom(o){ const b=o&&o.big; noise(b?1.4:0.7,b?0.9:0.6,'lowpass',b?900:1400,60); osc('sine',b?90:120,b?30:40,b?1.0:0.5,b?0.6:0.4); }, // explosión / caza desactivado
    impact(){ noise(0.25,0.5,'lowpass',900,120); osc('sawtooth',160,60,0.2,0.15); },        // te dan
    clang(){ osc('triangle',900,700,0.35,0.22); osc('triangle',1340,1100,0.3,0.12); noise(0.05,0.2,'highpass',3000); }, // disparo parado con el antebrazo
    turbo(){ noise(0.9,0.35,'bandpass',300,2600,3); osc('sawtooth',90,320,0.8,0.12); },    // turbo
    thrust(){ noise(1.2,0.4,'bandpass',500,1800,2); osc('sawtooth',70,140,1.0,0.12); },    // propulsores dorsales (salto)
    slam(){ noise(0.6,0.9,'lowpass',500,50); osc('sine',70,28,0.7,0.7); osc('triangle',300,90,0.25,0.2); }, // la mecha contra el casco
    door(){ noise(0.45,0.22,'bandpass',600,1800,1.5); osc('sine',180,120,0.4,0.05); },     // puerta corredera neumática
    fluo(){ [0,0.07,0.16].forEach((d,i)=>{ noise(0.03,0.12,'highpass',4000,null,1,d); }); osc('sawtooth',100,100,0.5,0.025,0.2); }, // fluorescente que arranca
    /* golpes de objetos: v de 0 a 1 */
    loza(o){ const v=(o&&o.v)||0.4, f=1900+Math.random()*500; osc('sine',f,f*0.98,0.16,0.16*v); osc('sine',f*2.63,f*2.6,0.09,0.09*v); noise(0.025,0.22*v,'highpass',3500); },
    lata(o){ const v=(o&&o.v)||0.4, f=720+Math.random()*180; osc('triangle',f,f*0.96,0.22,0.16*v); osc('triangle',f*2.31,f*2.25,0.13,0.09*v); noise(0.03,0.2*v,'bandpass',2600,1500,2); },
    madera(o){ const v=(o&&o.v)||0.4; osc('triangle',260+Math.random()*60,170,0.07,0.28*v); noise(0.04,0.26*v,'bandpass',900,500,2); },
    papel(o){ noise(0.07,0.2*((o&&o.v)||0.4),'lowpass',700,250); },
    step(){ noise(0.07,0.16,'bandpass',700+Math.random()*300,300,3); osc('sine',140,90,0.06,0.05); }, // paso en rejilla metálica
    mstep(){ noise(0.18,0.4,'lowpass',400,80); osc('sine',80,45,0.2,0.35); },              // paso de mecha
    hatch(){ noise(0.25,0.2,'bandpass',1200,400,2); osc('square',300,300,0.04,0.06,0.22); osc('square',420,420,0.04,0.06,0.3); }, // cúpula / cabina
    transform(){ for(let k=0;k<5;k++){ osc('sawtooth',220+k*60,330+k*90,0.25,0.07,k*0.22); noise(0.06,0.18,'highpass',2500,null,1,k*0.22+0.2); } osc('sine',60,120,1.2,0.15); }, // servos de transformación
    alarm(){ [0,0.45,0.9].forEach(d=>osc('square',880,660,0.35,0.07,d)); },                // la fragata transmite / alerta
    win(){ [523,659,784,1046].forEach((f,i)=>osc('triangle',f,f,0.25,0.12,i*0.12)); },
    lose(){ [392,330,262,196].forEach((f,i)=>osc('triangle',f,f*0.97,0.3,0.12,i*0.16)); },
    beep(){ osc('square',1200,1200,0.05,0.05); } };
  function SFX(name,o){ if(!LIB[name]) return; const now=performance.now(), gap={step:180,mstep:300,fluo:250,laser:60,hit:40}[name]||30; if(last[name]&&now-last[name]<gap) return; last[name]=now;
    try{ if(!ctx()) return; LIB[name](o); }catch(e){} }
  // zumbido continuo de propulsores (moto/caza): nivel 0 lo apaga
  SFX.engine=function(level,turbo){ try{ if(!level){ if(eng){ eng.g.gain.setTargetAtTime(0,A.currentTime,0.15); } return; } if(!ctx()) return;
    if(!eng){ const o1=A.createOscillator(), o2=A.createOscillator(), n=A.createBufferSource(), f=A.createBiquadFilter(), g=A.createGain(); o1.type='sawtooth'; o2.type='square'; n.buffer=NB; n.loop=true; f.type='lowpass'; f.frequency.value=500; g.gain.value=0;
      const ng=A.createGain(); ng.gain.value=0.5; o1.connect(f); o2.connect(f); n.connect(ng).connect(f); f.connect(g).connect(out); o1.start(); o2.start(); n.start(); eng={o1,o2,f,g}; }
    const t=A.currentTime; eng.o1.frequency.setTargetAtTime(55+level*50+(turbo?40:0),t,0.2); eng.o2.frequency.setTargetAtTime(110+level*95+(turbo?80:0),t,0.2); eng.f.frequency.setTargetAtTime(380+level*500+(turbo?900:0),t,0.2); eng.g.gain.setTargetAtTime(0.05+level*0.05+(turbo?0.04:0),t,0.15); }catch(e){} };
  window.SFX=SFX;
})();
