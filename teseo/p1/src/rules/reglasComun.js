// reglasComun.js — el reglamento común (reglas.js, UMD) para los módulos ES del juego.
// En Node, reglas.js es CommonJS y llega como `default`; en el navegador, importarlo lo ejecuta y deja window.SENDA_REGLAS.
// Así el QS, el táctico y los recorridos de teseo/ usan exactamente el mismo archivo: no hay una segunda implementación.
import * as modulo from "./reglas.js";
import * as moduloEquipo from "./catalogoEquipo.js";
const R = (modulo && modulo.default) || globalThis.SENDA_REGLAS;
import * as moduloTaller from "./taller.js";
export const TALLER = (moduloTaller && moduloTaller.default) || globalThis.SENDA_TALLER;
export const EQUIPO = (moduloEquipo && moduloEquipo.default) || globalThis.SENDA_EQUIPO;
export default R;
