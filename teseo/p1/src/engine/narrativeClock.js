// Los plazos se expresan en minutos de ficción. Los pulsos no son minutos.
// Un evento puede llevar un efecto sobre los PNJ (npcLearn, npcRemember,
// npcAttitude): así un actor aprende fuera de cámara una sola vez.
import { aplicarConsecuenciasPnj } from "./npcKnowledge.js";
export function reloj(mundo) {
  return mundo.reloj ??= { minutos: 0, pulsos: 0, eventos: [] };
}

export function programar(mundo, id, demora, flag, efecto = null) {
  const r = reloj(mundo);
  if (!Number.isSafeInteger(demora) || demora < 0 || !Number.isSafeInteger(r.minutos + demora))
    throw new RangeError("Plazo inválido");
  if (r.eventos.some(e => e.id === id)) return;
  r.eventos.push({ id, vence: r.minutos + demora, flag, ejecutado: false, ...(efecto ? { efecto } : {}) });
}

export function avanzar(mundo, minutos, pulsos = 0) {
  const r = reloj(mundo);
  if (![minutos,pulsos,r.minutos+minutos,r.pulsos+pulsos].every(n=>Number.isSafeInteger(n) && n>=0))
    throw new RangeError("Tiempo inválido");
  r.minutos += minutos;
  r.pulsos += pulsos;
  for (const e of r.eventos.slice().sort((a,b)=>a.vence-b.vence)) {
    if (e.ejecutado || e.vence > r.minutos) continue;
    if (e.flag) mundo.flags[e.flag] = true;
    if (e.efecto) aplicarConsecuenciasPnj(mundo, e.efecto, e.id, { escena: null, minuto: e.vence });
    e.ejecutado = true;
  }
}
