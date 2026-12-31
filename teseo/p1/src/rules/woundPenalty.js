// Penalizador de habilidad por nivel de herida — QS línea 230 / CAP03 (Vida y
// heridas graves): "Herido (−10 a todas las habilidades), Tullido (−20 a
// todas las habilidades)". Único punto central de cálculo: cualquier tirada
// que pase por src/ui/rollDisplay.js aplica esto automáticamente — ninguna
// escena tiene que acordarse de restarlo por su cuenta.
// aguante: nivel de la runa Aguante encendida (CAP04c §1). El 1 quita el de Herido; el 2, también el de Tullido.
export function penalizadorPorNivel(nivel, aguante = 0) {
  if (aguante >= 2 || (aguante === 1 && nivel === "herido")) return 0;
  if (nivel === "tullido") return -20;
  if (nivel === "herido") return -10;
  return 0;
}
