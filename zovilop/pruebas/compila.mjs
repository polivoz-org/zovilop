// La aplicación compila para producción sin diagnósticos, y su fuente cumple lo
// que se vigila sin navegador.
//
// No basta el código de salida: un `RouterLink` importado y sin usar es un
// NG8113 que Angular da como aviso, y `ng build` termina en cero. Se lee
// lo que dice la compilación: un aviso que no rompe nada se acumula.
//
// Lo demás que se vigila sin navegador va por temas, cada uno en su módulo de
// `compila/`, que se ejecutan en este orden; lo que comparten (la compilación,
// el fuente leído y las rutas) está en `base.mjs`:
//
//   paquete         lo que lleva el paquete que se publicaría
//   diseno          el sistema de diseño: paleta, estados, formas y piezas
//   un-solo-sitio   lo que se decide o se escribe en un solo sitio
//   flujo           la integración continua, frente al ejecutor y los README
//   documentacion   la prosa de los README y la portada, frente al código
//   fuente          las normas del fuente y de las plantillas
//   guiones         las comprobaciones y las herramientas
//
// Cada detector se prueba además con un cebo, casi siempre en la aserción que
// sigue a la suya: sin eso, un patrón roto no encontraría nada y aprobaría en
// vacío.
for (const tema of ['paquete', 'diseno', 'un-solo-sitio', 'flujo', 'documentacion', 'fuente', 'guiones']) {
  await import(`./compila/${tema}.mjs`);
}

// Una comprobación no deja rastro: la carpeta temporal se borra, y `dist/` no
// se ha tocado.
const { fin } = await import('./compila/base.mjs');
fin();
