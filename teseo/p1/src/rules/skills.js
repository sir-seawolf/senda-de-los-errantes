// Catálogo de habilidades y resolución del valor con que se tira.
//
// ANEXO A2 §1 da la rama de cada habilidad. Quickstart vigente (Parte 1):
// «Habilidad efectiva = valor de la categoría + puntos de la habilidad
// concreta». Quien no tiene la especialidad tira con la general de su rama
// (CAP02 Paso 5). Las tarjetas del Quickstart usan además algunos nombres
// propios, cuya rama declara la propia tarjeta («Tecnológica (45) + …»).

export const GENERALES = ["Académicas", "Tecnológica", "Atlética", "Social"];

const ANEXO = {
  "Académicas": ["Ciencias", "Biotecnología", "Navegación", "Burocracia", "Buscar información", "Programación", "Diagnóstico",
    "Investigación", "Juego", "Diseño Hardware", "Sentido del Negocio", "Supervivencia", "Vigilar / Rastrear"],
  "Tecnológica": ["Armería", "Artesanía", "Ciber-tecnología", "Demoliciones", "Disfraz", "Electrónica", "Falsificación", "Química",
    "Mecánica", "Manos ágiles", "Seguridad", "Primeros Auxilios", "Trajes Servoasistidos"],
  "Atlética": ["Acrobacias", "Resistir", "Proezas"],
  "Social": ["Absorción", "Autocontrol", "Bajos Fondos", "Empatía", "Interrogatorio", "Liderazgo", "Manejo de Animales",
    "Persuasión", "Seducción", "Estilo"]
};

// Nombres de las tarjetas de pregenerados del Quickstart vigente, con la rama
// que declara cada tarjeta. Solo para fichas del Quickstart.
export const QUICKSTART = {
  "Engaño": "Social",
  "Leyes y Trámites": "Académicas",
  "Instrumental médico": "Tecnológica",
  "Electrónica/Ciber-Seguridad": "Tecnológica",
  "Programación/Diseño Hardware": "Académicas",
  "Biotecnología/Ciencias": "Académicas",
  "Investigación/Buscar información": "Académicas"
};

// Combate: bases propias, sin general de rama.
export const COMBATE = ["Iniciativa", "Alerta", "Esquivar", "Distancia Corta", "Distancia Media", "Distancia Larga",
  "Sin Armas", "Arma CC Corta", "Arma CC Media", "Arma CC Larga"];

// Rama dual: la declara el obstáculo o el vehículo, nunca la ficha.
export const DUALES = { "Sigilo": ["Atlética", "Tecnológica"], "Conducir": ["Atlética", "Tecnológica"], "Pilotar": ["Atlética", "Tecnológica"] };

export function ramaDe(nombre, { quickstart = false } = {}) {
  if (GENERALES.includes(nombre)) return nombre;
  if (COMBATE.includes(nombre)) return "Combate";
  for (const [rama, lista] of Object.entries(ANEXO)) if (lista.includes(nombre)) return rama;
  if (quickstart && QUICKSTART[nombre]) return QUICKSTART[nombre];
  return null;
}

// Valor de tirada de un personaje. Orden: la habilidad exacta; una entrada de
// la tarjeta que la nombra como parte («Investigación/Buscar información»
// sirve para Investigación y para Buscar información); la alternativa que
// declare la escena (obligatoria para ramas duales); la general de su rama.
export function valorDeHabilidad(habilidades, nombre, alternativa = null) {
  if (habilidades[nombre] !== undefined) return { skillId: nombre, valor: habilidades[nombre] };
  for (const [clave, valor] of Object.entries(habilidades)) {
    if (clave.includes("/") && clave.split("/").map(s => s.trim()).includes(nombre)) return { skillId: clave, valor };
  }
  // Sin especialidad se tira con la general, pero la habilidad usada sigue
  // siendo la pedida: si progresa, nace como especialidad (progression.js).
  if (alternativa && habilidades[alternativa] !== undefined) return { skillId: nombre, valor: habilidades[alternativa], desde: alternativa };
  const rama = ramaDe(nombre);
  if (rama && GENERALES.includes(rama) && habilidades[rama] !== undefined) return { skillId: nombre, valor: habilidades[rama], desde: rama };
  return { skillId: nombre, valor: 0, desde: null };
}
