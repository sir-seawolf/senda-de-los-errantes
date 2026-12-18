// Reloj de Chafry tras la entrada del grupo en el piso de Arthur (Quickstart
// vigente, Escena 2, «RELOJ DE CHAFRY»). Plazos desde esa entrada, en minutos
// de ficción. Solo fija banderas y lo que sabe Chafry; lo que ocurre en
// pantalla al vencer lo decide cada escena.
import { programar } from "../../src/engine/narrativeClock.js";

export const VIGILANCIA_CHAFRY = [
  // Entrada: quedan grabados en el pasillo. +16 h: Chafry cruza las cintas y
  // obtiene sus identidades.
  { id: "identificar", demora: 16 * 60, flag: "chafry_identifica",
    efecto: { npcLearn: [{ npc: "chafry", id: "grupo.identidad", via: "cintas_pasillo" }] } },
  // +20 h: llega un grupo de exterminio a su domicilio.
  { id: "domicilio", demora: 20 * 60, flag: "llegada_domicilio", efecto: null }
];

export function programarVigilancia(state) {
  for (const e of VIGILANCIA_CHAFRY) programar(state, e.id, e.demora, e.flag, e.efecto);
}
