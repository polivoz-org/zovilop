// Unas tareas, varias a la vez. Lo comparten el ejecutor de las comprobaciones
// y las dos herramientas que abren varias pestañas, las capturas y la sonda.
//
// No es una herramienta: no hace nada al cargarse.

// Cada tarea con `hacer`, `n` a la vez como mucho y en su orden: cada
// trabajador toma la siguiente al acabar la suya. Sin cerrojos: entre dos
// `await` no se ejecuta nada más, así que tomarla es atómico. Vuelve cuando han
// acabado todas.
export async function enParalelo(tareas, n, hacer) {
  let siguiente = 0;
  await Promise.all(Array.from({ length: Math.max(1, Math.min(n, tareas.length)) }, async () => {
    while (siguiente < tareas.length) await hacer(tareas[siguiente++]);
  }));
}
