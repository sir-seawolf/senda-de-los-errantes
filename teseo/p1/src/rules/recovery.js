// Reglas del tiempo muerto entre aventuras (interludios), sin subsistema
// propio: funciones puras que gameState.pasarTiempoMuerto() aplica sobre el
// runtime de la partida.
//
// Recuperación natural · CAP03 «Curación», tabla de Recuperación natural:
//   Sano 1 h/PV (30 min con atención) · Herido 1 día/PV (12 h) ·
//   Tullido 1 semana/PV (3–4 días con atención; se toma 4, el extremo prudente).
// La curación rellena en orden inverso al daño: Tullido, luego Herido, luego Sano.
//
// Entrenamiento colectivo · CAP03 «Entrenamiento colectivo»: fallo → +1
// permanente (más la mejora normal si fue pifia); éxito → nada, salvo la
// mejora normal si fue crítico. Un mismo programa solo concede el +1 una vez.

const HORAS_POR_PV = {
  tullido: { sin: 168, con: 96 },
  herido: { sin: 24, con: 12 },
  sano: { sin: 1, con: 0.5 }
};

export function recuperarNatural(vidaActual, niveles, horas, atencion = false) {
  const vida = { ...vidaActual };
  let resto = horas;
  for (const nivel of ["tullido", "herido", "sano"]) {
    const coste = HORAS_POR_PV[nivel][atencion ? "con" : "sin"];
    const hueco = Math.max(0, (niveles?.[nivel] ?? 0) - (vida[nivel] ?? 0));
    const puntos = Math.min(hueco, Math.floor(resto / coste));
    vida[nivel] = (vida[nivel] ?? 0) + puntos;
    resto -= puntos * coste;
    if (puntos < hueco) break; // el nivel no se completa: el siguiente espera
  }
  return vida;
}

// `tirada`: resultado de interpretarTirada (exito, esCritico, esPifia, tirada).
// Devuelve el +1 de aprendizaje (o 0); la mejora por crítico o pifia la aplica
// aplicarProgreso() con el mismo resultado, como en cualquier tirada.
export function aprendizajeColectivo(tirada) {
  return tirada.exito ? 0 : 1;
}
