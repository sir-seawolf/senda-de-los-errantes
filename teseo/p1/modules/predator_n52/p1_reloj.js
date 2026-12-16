// Acontecimientos autónomos de CHAFRY tras la entrada del grupo en el piso de
// Arthur (PDF «Modulo 0.5 PREDATOR N», escena 2). Plazos contados desde esa
// entrada, en minutos de ficción del reloj narrativo. Solo fija banderas y lo
// que sabe CHAFRY; lo que ocurre en pantalla al vencer lo decide cada escena.
import { programar } from "../../src/engine/narrativeClock.js";

export const VIGILANCIA_CHAFRY = [
  // «Un par de horas más adelante» llegan mercenarios para asaltar el piso y
  // ven los vídeos del pasillo: saben que alguien estuvo allí, no quién.
  { id: "asalto_piso", demora: 2 * 60, flag: "asalto_piso_arthur",
    efecto: { npcLearn: [{ npc: "chafry", id: "grupo.grabado", via: "camaras_pasillo" }] } },
  // «Al cabo de 16 horas» reconocen al grupo con su base de datos.
  { id: "identificar", demora: 16 * 60, flag: "chafry_identifica",
    efecto: { npcLearn: [{ npc: "chafry", id: "grupo.identidad", via: "base_de_datos" }] } },
  // «A las 20 horas» de la entrada, cinco mercenarios llegan a casa del grupo.
  { id: "domicilio", demora: 20 * 60, flag: "llegada_domicilio", efecto: null }
];

export function programarVigilancia(state) {
  for (const e of VIGILANCIA_CHAFRY) programar(state, e.id, e.demora, e.flag, e.efecto);
}
