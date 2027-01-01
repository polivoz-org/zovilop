// Qué comprobaciones con navegador pide un pull request, según los ficheros que
// cambia. La regla está escrita como datos: `compila` la prueba, y se puede
// preguntar en local:
//
//   node herramientas/seleccion.mjs --desde origin/main
//   node herramientas/seleccion.mjs --desde origin/main --capturas
//
// Escribe en la salida de error por qué pide lo que pide, y en la estándar la
// lista que el flujo pasa al ejecutor, vacía si son todas. Con `--capturas`
// escribe «si» o «no»: si el PR saca la tanda corta de capturas (`CAPTURAS`).
//
// Los ficheros son los que cambian desde que la rama se separó de la base, con
// lo que aún no se ha confirmado y los nuevos, para preguntar mientras se
// trabaja. Los movidos cuentan también por su origen (`--no-renames`): el que
// sale de `src/components/ui/` toca lo que comparten todas las pantallas. Si
// git no puede decir cuáles son, sale con 2 sin escribir nada, para que el paso
// no quede en verde sin haber mirado el PR.
//
// Al cargarse como módulo no hace nada: lo importa `compila`.
import { spawnSync } from 'node:child_process';
import { leerArgumentos, parar } from './argumentos.mjs';

// Los recorridos críticos, que pasa todo PR antes de integrarse.
export const CRITICAS = ['acceso', 'ambito', 'firma', 'eleccion', 'espera', 'reposo', 'fase', 'recarga', 'olvidocasa',
  'nombres', 'clave', 'guardia', 'paquete'];

// Lo que comparten todas las pantallas o todas las comprobaciones, con la
// siembra, cuyos nombres y claves cita la mayoría: un PR que lo toca las pide
// todas. `compila` comprueba que lo que importa `main.ts` esté aquí.
export const TODAS = /^zovilop\/((package(-lock)?\.json|\.nvmrc|angular\.json|tsconfig\.json|\.postcssrc\.json|src\/styles\.css|main\.ts|src\/app\.routes\.ts|index\.html|src\/app\.component\.ts|src\/services\/datos-demo\.ts|pruebas\/comun\.mjs|pruebas\/ejecutar\.mjs)$|src\/components\/ui\/)/;

// Lo que añaden a los recorridos críticos los demás cambios: cada regla, con los
// ficheros que la disparan, las comprobaciones que añade y por qué. `elegir` lo
// dice con sus nombres delante (`Y «a» y «b», porque …`), o con `quienes` si
// son muchas. `pruebas/README.md` las resume, y `compila` exige que nombre las
// mismas que la regla del servicio.
export const REGLAS = [
  // Entre ellas, `cerrojos`, que existe para que los cerrojos estén en el
  // servicio; `techo` y `factura`, las únicas que cazan el techo sin aplicar y
  // los asientos mal contados; y `libro`, la única que comprueba de punta a
  // punta el acuse, los justificantes y el testigo que el servicio guarda en el
  // dispositivo.
  {
    ficheros: /^zovilop\/src\/services\//,
    pide: ['cerrojos', 'techo', 'factura', 'correo', 'dialogo', 'permisos', 'altas', 'rechazo', 'apreton', 'ajustes',
      'puertas', 'secreto', 'cotejo', 'caducidad', 'marco', 'rotacion', 'sello', 'rehacer', 'sorteo', 'libro', 'afectada'],
    quienes: 'las que vigilan el servicio',
    porque: 'lo toca.'
  },
  {
    ficheros: /^zovilop\/(public\/|herramientas\/icono\.mjs$)/,
    pide: ['ajustes', 'concordancia'],
    porque: 'toca el icono o el manifiesto: comparan la copia en PNG con el dibujo y el manifiesto con la aplicación.'
  },
  {
    ficheros: /^zovilop\/manuales\//,
    pide: ['manuales', 'medida', 'enteras', 'desborde', 'movil'],
    porque: 'toca los manuales: la primera los compara con el servicio, y las demás miden su texto.'
  },
  {
    ficheros: /^zovilop\/auditoria\.md$/,
    pide: ['manuales'],
    porque: 'toca la guía de auditoría: compara con el servicio lo que dice de los documentos que se descargan.'
  },
  // Las salas con comprobaciones propias que no son recorridos críticos: un
  // cambio en su componente las añade, para no esperar a que avance `main`.
  {
    ficheros: /^zovilop\/src\/components\/(manual\.component|manuales|secciones-del-manual)\.ts$/,
    pide: ['manuales', 'calles', 'terceros'],
    porque: 'toca la sala de los manuales: prueba su buscador y la carga de los documentos, mide sus cajas justificadas y recorre cada manual sin pedir nada fuera.'
  },
  {
    ficheros: /^zovilop\/src\/components\/permisos\.component\.ts$/,
    pide: ['permisos', 'tramos', 'busqueda', 'numeracion'],
    porque: 'toca la sala de Permisos, que pinta el censo por tramos, numera sus filas y deja buscar en él.'
  },
  {
    ficheros: /^zovilop\/src\/components\/verificacion\.component\.ts$/,
    pide: ['cotejo', 'verificacion', 'rechazo', 'vinculo', 'busqueda', 'numeracion'],
    porque: 'toca la sala de Verificación, donde se coteja, se corrige un vínculo, se declina un alta y se busca en la cola, con sus filas numeradas.'
  },
  {
    ficheros: /^zovilop\/src\/components\/transparencia\//,
    pide: ['documentos', 'libro', 'sello', 'actas', 'tramos', 'tablon', 'terceros', 'busqueda', 'numeracion', 'husos'],
    porque: 'toca la sala de Transparencia, que da el veredicto de los cinco documentos, pinta por tramos el censo y las contribuciones, pone bajo la clasificación la respuesta de la casa y se recorre pestaña a pestaña sin pedir nada fuera. En ella se busca, se numeran las filas y las horas van en UTC, se mire desde donde se mire.'
  },
  {
    ficheros: /^zovilop\/src\/components\/(comunicacion\.component|vistas-de-comunicacion|tablon-de-avisos\.component)\.ts$/,
    pide: ['correo', 'dialogo', 'busqueda', 'tablon', 'numeracion'],
    porque: 'toca la sala de Comunicación: el buzón, el redactor que abre, su buscador, el tablón de los avisos de la casa y el directorio, con sus filas numeradas.'
  },
  {
    ficheros: /^zovilop\/src\/components\/perfil\.component\.ts$/,
    pide: ['ajustes', 'manuales'],
    porque: 'toca Mi perfil, donde se eligen los ajustes del aparato y se ejerce el derecho al olvido, como dicen los manuales.'
  },
  {
    ficheros: /^zovilop\/src\/components\/votacion\.component\.ts$/,
    pide: ['sorteo', 'techo', 'ranuras'],
    porque: 'toca la sala de votación: lo que enseña del sorteo, el techo común y lo que dice cerrada.'
  },
  {
    ficheros: /^zovilop\/src\/components\/publicacion\.component\.ts$/,
    pide: ['ranuras'],
    porque: 'toca la sala de publicación: lo que dice cerrada.'
  },
  {
    ficheros: /^zovilop\/src\/components\/configuracion\.component\.ts$/,
    pide: ['pendiente', 'ratio', 'rotacion', 'marco'],
    porque: 'toca la configuración del Anfitrión: lo que no se guarda, la ratio, la clave de alta y el marco del servicio.'
  },
  {
    ficheros: /^zovilop\/src\/components\/(servicio|inicio-propietario)\.component\.ts$/,
    pide: ['marco', 'factura', 'pendiente'],
    porque: 'toca la pantalla del servicio o el Inicio de la Dirección.'
  },
  // Los cinco Inicios: el de quien participa y los de los otros cuatro roles.
  {
    ficheros: /^zovilop\/src\/components\/inicio-(participacion|gestor|anfitrion|tecnico|propietario)\.component\.ts$/,
    pide: ['panel', 'concordancia', 'afectada', 'tablon', 'techo', 'comicios', 'verificacion'],
    porque: 'toca un Inicio: lo que dice que te queda por hacer, lo que cuentan sus cifras, las actas que te conciernen, los avisos de la casa por leer, los votos que ya no caben y los comicios de la casa. Y, sin Gestor, lo que coteja el Anfitrión.'
  },
  {
    ficheros: /^zovilop\/src\/components\/espacios\.component\.ts$/,
    pide: ['puertas', 'pendiente', 'tramos'],
    porque: 'toca Espacios, donde el Técnico despliega y visita las casas.'
  },
  {
    ficheros: /^zovilop\/src\/components\/ayuda\.component\.ts$/,
    pide: ['ayudarol', 'guias', 'concordancia', 'busqueda', 'manuales'],
    porque: 'toca el Centro de ayuda, que cuenta las reglas que el servicio aplica y vuelve con «atrás» como se dejó.'
  },
  {
    ficheros: /^zovilop\/src\/components\/metodologia\.component\.ts$/,
    pide: ['concordancia', 'calles'],
    porque: 'toca la Metodología, cuya calculadora calcula con la regla del servicio, y que se lee justificada.'
  },
  {
    ficheros: /^zovilop\/src\/components\/manifiesto\.component\.ts$/,
    pide: ['concordancia', 'calles'],
    porque: 'toca el Manifiesto, que cierra con la conclusión del diseño, citada como suya, y se lee justificado.'
  },
  {
    ficheros: /^zovilop\/src\/components\/(portada\.component|comicio-de-ejemplo)\.ts$/,
    pide: ['aviso', 'concordancia', 'documentos'],
    porque: 'toca la portada o su comicio de ejemplo: abre el aviso de la DEMO, dice qué es con las palabras de su descripción y su ejemplo cuadra con los documentos.'
  }
];

// Lo que cambia lo que se ve en las capturas: un PR que lo toca saca la tanda
// corta (el paso «Las capturas, en corto»). Es lo de `TODAS`, las salas, el
// servicio, los manuales (tres escenarios los fotografían), `public/` y la
// propia herramienta con lo que importa de `herramientas/`. `compila` exige que
// estén sus importaciones.
export const CAPTURAS = new RegExp(String.raw`${TODAS.source}|^zovilop\/(src\/(components|services)\/|manuales\/|public\/|herramientas\/(capturas|argumentos|paralelo)\.mjs$)`);

// Si un PR saca la tanda corta de capturas, y por qué.
export function capturas(cambiados) {
  const tocan = cambiados.filter((f) => CAPTURAS.test(f));
  return tocan.length
    ? { saca: true, dicho: `Capturas, porque el PR toca lo que se ve en ellas: ${tocan.slice(0, 3).join(' ')}${tocan.length > 3 ? ' …' : ''}` }
    : { saca: false, dicho: 'Sin capturas: el PR no toca nada que se vea en ellas.' };
}

// Las comprobaciones que el PR cambia o añade y que siguen en él: si no, su
// fallo no se vería hasta avanzar `main`. `comun` y `ejecutar` no son
// comprobaciones, y ya piden todas. Son las de `NO_SON_COMPROBACIONES`, que no
// se importa porque `comun.mjs` carga módulos de la aplicación y `axe-core`;
// `compila` exige que coincidan.
export const propias = (quedan) => quedan
  .map((f) => f.match(/^zovilop\/pruebas\/([^/]+)\.mjs$/)?.[1])
  .filter((n) => n && n !== 'comun' && n !== 'ejecutar');

// Unos nombres para leerlos: «a», «b» y «c», con «e» delante de lo que suena «i».
const nombrados = (ns) => ns.map((n) => `«${n}»`)
  .reduce((dicho, n, i) => i === 0 ? n : `${dicho}${i < ns.length - 1 ? ',' : /^«h?i(?![aeouáéó])/i.test(n) ? ' e' : ' y'} ${n}`, '');

// Lo que pide un PR: todas, o los recorridos críticos con lo que añaden sus
// cambios, sin repetir ninguna y en el orden en que se añaden. `dicho`, por
// qué.
export function elegir(cambiados, quedan = cambiados) {
  if (cambiados.some((f) => TODAS.test(f))) {
    return { todas: true, lista: [], dicho: ['El PR toca dependencias, estilos, piezas compartidas, la raíz de la aplicación, lo que usan todas las comprobaciones o configuración: todas.'] };
  }
  const lista = [...CRITICAS];
  const dicho = [`Recorridos críticos antes de integrar: ${CRITICAS.join(' ')}`];
  const anadir = (nombres) => { for (const n of nombres) if (!lista.includes(n)) lista.push(n); };
  for (const { ficheros, pide, quienes, porque } of REGLAS) {
    if (!cambiados.some((f) => ficheros.test(f))) continue;
    anadir(pide);
    dicho.push(`Y ${quienes ?? nombrados(pide)}, porque ${porque}`);
  }
  const suyas = propias(quedan);
  if (suyas.length) {
    anadir(suyas);
    dicho.push(`Y las que cambia el PR: ${suyas.join(' ')}`);
  }
  return { todas: false, lista, dicho };
}

// Lo que cambia en el disco desde que la rama se separó de la base, y los
// ficheros nuevos que git aún no sigue; o `null` si git no puede decirlo.
function cambiosDesde(base, { borrados = true } = {}) {
  const git = (...orden) => {
    const r = spawnSync('git', orden, { encoding: 'utf8' });
    return r.status === 0 ? r.stdout.split('\n').filter(Boolean) : null;
  };
  const cambiados = git('diff', '--name-only', '--no-renames', ...(borrados ? [] : ['--diff-filter=d']), '--merge-base', base);
  const nuevos = git('ls-files', '--others', '--exclude-standard', '--full-name', ':/');
  return cambiados && nuevos && [...cambiados, ...nuevos];
}

if (import.meta.main) {
  const { opcion, tiene } = leerArgumentos({ conValor: ['--desde'], sinValor: ['--capturas'] });
  const base = opcion('desde', null);
  if (!base) parar('Pide la base con la que se compara: node herramientas/seleccion.mjs --desde origin/main');
  const cambiados = cambiosDesde(base), quedan = cambiosDesde(base, { borrados: false });
  if (!cambiados || !quedan) parar(`git no puede decir qué cambia desde «${base}»: sin eso no se elige nada.`);
  if (tiene('capturas')) {
    const { saca, dicho } = capturas(cambiados);
    console.error(dicho);
    console.log(saca ? 'si' : 'no');
  } else {
    const { lista, dicho } = elegir(cambiados, quedan);
    for (const frase of dicho) console.error(frase);
    console.log(lista.join(' '));
  }
}
