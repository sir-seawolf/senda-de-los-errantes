/* teseo_comun.js — lo que el Teseo tiene igual por dentro y por fuera. Lo leen index.html (interior y casco) y ep7.html (la nave atracada).
   VENTANAS: [sala, cubierta 0|1, eje de la pared ('x' = proa, 'z' = costado de estribor), pared interior, desde, hasta, alto inferior, alto superior, paños, luz de fuera].
     Las alturas se miden desde el suelo de su cubierta. Quien cambie una ventana aquí la cambia dentro, fuera, en el plano y en las colisiones.
   TOBERAS: centros (z) de las dos toberas de proa; van a los lados del ventanal del comedor (z 2,2–5,1) y no lo tapan. */
window.TESEO={
  VENTANAS:[['mando',1,'x',0,0.8,6.5,0.95,2.25,4,'mando'],['obs',1,'z',7.3,9.1,12.4,0.85,2.3,3,'sala'],['com',0,'x',0,2.2,5.1,1.2,1.75,3,'sala'],['cap',1,'z',7.3,4.6,6.2,1.25,1.8,2,'cama']],
  ROTULO:[8,20.4], /* centro (x) del nombre pintado: babor y estribor; a estribor va detrás de las ventanas del camarote y de Observación */
  TOBERAS:[0.8,6.5], CUBIERTA:[0,2.9],
  /* huecos vistos desde fuera, con la altura ya sumada: [eje, a, b, y0, y1, paños, luz] */
  fuera(){ return this.VENTANAS.map(([,c,e,,a,b,y0,y1,n,l])=>[e,a,b,y0+this.CUBIERTA[c],y1+this.CUBIERTA[c],n,l]); }
};
