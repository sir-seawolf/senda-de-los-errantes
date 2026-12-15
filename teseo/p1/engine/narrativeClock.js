// Los plazos se expresan en minutos de ficción. Los pulsos no son minutos.
export function reloj(mundo) {
  return mundo.reloj ??= { minutos: 0, pulsos: 0, eventos: [] };
}

export function programar(mundo, id, demora, flag) {
  const r = reloj(mundo);
  if (!Number.isSafeInteger(demora) || demora < 0 || !Number.isSafeInteger(r.minutos + demora))
    throw new RangeError("Plazo inválido");
  if (r.eventos.some(e => e.id === id)) return;
  r.eventos.push({ id, vence: r.minutos + demora, flag, ejecutado: false });
}

export function avanzar(mundo, minutos, pulsos = 0) {
  const r = reloj(mundo);
  if (![minutos,pulsos,r.minutos+minutos,r.pulsos+pulsos].every(n=>Number.isSafeInteger(n) && n>=0))
    throw new RangeError("Tiempo inválido");
  r.minutos += minutos;
  r.pulsos += pulsos;
  for (const e of r.eventos.slice().sort((a,b)=>a.vence-b.vence)) {
    if (e.ejecutado || e.vence > r.minutos) continue;
    mundo.flags[e.flag] = true;
    e.ejecutado = true;
  }
}
