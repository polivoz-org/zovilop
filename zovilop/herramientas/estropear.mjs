// Sesiones estropeadas, para probar desde fuera el validador de los ficheros de
// sesión.
//
// «Seguir una sesión guardada» carga un fichero que alguien pudo editar. La
// puerta (`sesionValida`, en `sesion.ts`) rechaza lo que no tiene la forma o la
// coherencia debidas; lo demás entra. Este guion guarda la sesión de un rol en
// una fase y la estropea sin cambiar los tipos: un texto por otro de la misma
// sesión, una cifra por otra, una lista con un elemento de menos o repetido, un
// objeto sin una clave, un sí por un no. Después la carga y recorre las
// pantallas. Apunta lo que entra y rompe algo (un error en la consola, un texto
// roto a la vista, como «undefined», una pantalla en blanco), no lo que la
// puerta rechaza. Apunta también la sesión que la puerta admite y el arranque
// descarta: quien la siguió se queda sin la suya y sin la del fichero.
//
// Primero elige al azar una pieza de lo guardado (la sesión, el reloj de la
// DEMO, el marco, el correo del servicio o un campo de las casas o de los
// comicios) y después un camino dentro de ella. Sin ese primer paso, el libro
// de comparaciones, con cientos de filas, se llevaría casi todos los cambios.
// Lo que el fichero lleva aparte (borradores, lo leído) no se toca: la carga lo
// revisa por su cuenta.
//
// Como la sonda, no afirma nada sabido de antemano. Con la misma semilla
// estropea lo mismo.
//
//   node herramientas/estropear.mjs                                      cien sesiones de Anfitrión en Votación
//   node herramientas/estropear.mjs --rol Participante --fase Publicación --veces 300 --semilla 8
//   node herramientas/estropear.mjs --rol Técnico
//
// Necesita la aplicación servida (`npm run dev`): pide la sesión al servicio
// por `window.ng`. Sale con 1 si alguna entra y rompe algo.
import { URL as DEMO, entrar, quieto, nuevaPagina, chromiumDeLaMaquina, exigirLaAplicacion, svc, svcCon, TEXTO_ROTO } from '../pruebas/comun.mjs';
import { leerArgumentos, parar, unoDe } from './argumentos.mjs';
// El azar sembrado del núcleo (Mulberry32), el mismo que la sonda.
import { azarSembrado } from '../src/services/nucleo.ts';
// Los roles y las fases, de donde los escribe la aplicación.
import { ROLES } from '../src/services/tipos.ts';
import { FASES_DEL_CALENDARIO } from '../src/services/calendario.ts';
import { esDelServicio } from '../src/services/roles.ts';
import { PESTANAS_DE_TRANSPARENCIA, REGISTRO_ADMINISTRATIVO } from '../src/components/transparencia/pestanas.ts';

const { tiene, opcion, entero } = leerArgumentos({ conValor: ['--rol', '--fase', '--veces', '--semilla'] });
const ROL = unoDe('rol', opcion('rol', 'Anfitrión'), ROLES);
// Técnico y Dirección son del servicio: no entran por un comicio.
const DEL_SERVICIO = esDelServicio(ROL);
if (DEL_SERVICIO && tiene('fase')) parar(`--fase no va con ${ROL}, que es del servicio y no entra por un comicio.`);
// Las del calendario: antes de la primera no hay nada que estropear.
const FASE = DEL_SERVICIO ? null : unoDe('fase', opcion('fase', 'Votación'), FASES_DEL_CALENDARIO);
const VECES = entero('veces', 100, 1);
const azar = azarSembrado(entero('semilla', 1, 0));
const de = (xs) => xs[Math.floor(azar() * xs.length)];

// Las pantallas que se recorren tras cargar; de Transparencia, cada documento,
// porque sin fragmento solo abre el último publicado. Las que no son del rol
// las desvía su guardián, que también cuenta: decide con lo cargado.
const PANTALLAS = ['inicio', ...[...PESTANAS_DE_TRANSPARENCIA, REGISTRO_ADMINISTRATIVO].map((d) => `auditoria#${d.fragmento}`),
  'comunicacion', 'votar', 'publicar', 'espacio', 'espacios', 'servicio', 'permisos', 'verificacion', 'mi-perfil'];
// Lo que la pantalla de acceso pide al servicio para guardar y revisar una
// sesión, y cómo la carga: recargando la pestaña con ella.
const GUARDAR = (s) => s.ficheroDeLaSesion().contenido;
const REVISAR = (s, t) => s.motivoSinCargar(t);
const CARGAR = (texto) => window.ng.getComponent(document.querySelector('app-acceso'))
  .cargarSesion({ nombre: 'estropeada.json', texto });

const { chromium } = await import('playwright');
await exigirLaAplicacion();
const navegador = await chromium.launch({ executablePath: chromiumDeLaMaquina(chromium) });
const abrir = async (fallos) => nuevaPagina(navegador, fallos, { viewport: { width: 1400, height: 1000 } });

// La sesión de partida, guardada como la guarda la pantalla de acceso.
const inicial = await abrir([]);
await inicial.goto(DEMO + '/#/login', { waitUntil: 'networkidle' });
await entrar(inicial, ROL, FASE);
const original = JSON.parse(await svc(inicial, GUARDAR));
await inicial.close();

// Cada camino hasta un valor, agrupado por su pieza. La sesión y el reloj de la
// DEMO son una pieza cada uno. Del servicio, es una pieza cada cosa que guarda
// suelta (el marco, su correo) y cada campo de las casas o de los comicios,
// tomado en todos a la vez: el nombre de todas las casas es una sola pieza.
const piezaDe = (camino) => camino[0] !== 'servicio' ? camino[0]
  : ['casas', 'comicios'].includes(camino[1]) ? `${camino[1]}.${camino[3] ?? ''}` : `servicio.${camino[1] ?? ''}`;
const caminos = new Map();
const anotar = (valor, camino) => {
  const pieza = piezaDe(camino);
  if (!caminos.has(pieza)) caminos.set(pieza, []);
  caminos.get(pieza).push(camino);
  if (valor && typeof valor === 'object') {
    for (const k of Object.keys(valor)) anotar(valor[k], [...camino, Array.isArray(valor) ? Number(k) : k]);
  }
};
// Ni lo de aparte ni la versión: con otra versión, la puerta rechaza el fichero
// entero sin mirar más, y aquí se busca lo que entra.
for (const clave of Object.keys(original).filter((k) => k !== 'aparte' && k !== 'version')) anotar(original[clave], [clave]);
const leer = (o, camino) => camino.reduce((x, k) => x[k], o);
// Los textos de la sesión, para cambiar uno por otro que también es de ella:
// un nombre por una fecha, un identificador por otro.
const textos = [...new Set([...caminos.values()].flat().map((c) => leer(original, c))
  .filter((v) => typeof v === 'string' && v.length < 80))];

// Un cambio en un valor que se deje cambiar: lo nulo y lo vacío se saltan.
const estropear = (sesion) => {
  let cambio = null;
  for (let intento = 0; !cambio && intento < 50; intento++) cambio = estropearUno(sesion);
  return cambio ?? 'nada que cambiar';
};
const estropearUno = (sesion) => {
  const camino = de(caminos.get(de([...caminos.keys()])));
  // El segundo cambio puede caer en lo que el primero quitó.
  let padre;
  try { padre = leer(sesion, camino.slice(0, -1)); } catch { return null; }
  if (!padre || typeof padre !== 'object') return null;
  const clave = camino.at(-1);
  const valor = padre[clave];
  let cambio;
  if (typeof valor === 'string') {
    padre[clave] = de(textos);
    cambio = `«${valor}» → «${padre[clave]}»`;
  } else if (typeof valor === 'number') {
    padre[clave] = de([0, 1, 2, valor + 1, valor - 1, valor * 10, 999999]);
    cambio = `${valor} → ${padre[clave]}`;
  } else if (typeof valor === 'boolean') {
    padre[clave] = !valor;
    cambio = `${valor} → ${!valor}`;
  } else if (Array.isArray(valor) && valor.length) {
    const i = Math.floor(azar() * valor.length);
    if (azar() < 0.5) { valor.splice(i, 1); cambio = `sin [${i}] de ${valor.length + 1}`; }
    else { valor.push(structuredClone(valor[i])); cambio = `[${i}] repetido`; }
  } else if (valor && typeof valor === 'object' && Object.keys(valor).length) {
    const quitada = de(Object.keys(valor));
    delete valor[quitada];
    cambio = `sin ${quitada}`;
  } else {
    return null;
  }
  return `${camino.join('.')}: ${cambio}`;
};

let rechazadas = 0, cargadas = 0, rotas = 0;
for (let i = 0; i < VECES; i++) {
  const sesion = structuredClone(original);
  const cambios = [estropear(sesion)];
  if (azar() < 0.3) cambios.push(estropear(sesion));
  const texto = JSON.stringify(sesion);
  const fallos = [];
  const page = await abrir(fallos);
  await page.goto(DEMO + '/#/login', { waitUntil: 'networkidle' });
  if (await svcCon(page, REVISAR, texto)) {
    rechazadas++;
    await page.close();
    continue;
  }
  cargadas++;
  // Cargar recarga la pestaña: se espera a la página nueva.
  await Promise.all([page.waitForEvent('load', { timeout: 30_000 }).catch(() => {}),
    page.evaluate(CARGAR, texto)]);
  await quieto(page).catch(() => {});
  // Descartada la sesión al arrancar, lo que sigue solo recorrería el acceso.
  const vistas = await svc(page, (s) => s.sesionDescartada()).catch(() => true) ? ['al arrancar: se descarta la sesión que la puerta admitió'] : [];
  for (const pantalla of PANTALLAS) {
    await page.goto(`${DEMO}/#/${pantalla}`).catch(() => {});
    await quieto(page, 1500).catch(() => {});
    const t = await page.evaluate(() => (document.querySelector('main')?.innerText ?? '').trim()).catch(() => '');
    const raro = t.match(TEXTO_ROTO);
    if (raro) vistas.push(`${pantalla}: …${t.slice(Math.max(0, raro.index - 40), raro.index + 40).replace(/\s+/g, ' ')}…`);
    else if (t.length < 5) vistas.push(`${pantalla}: en blanco`);
  }
  // Los avisos de la consola no son fallos; lo demás, sí.
  const problemas = [...new Set([...fallos.filter((f) => !f.startsWith('aviso')), ...vistas])];
  if (problemas.length) {
    rotas++;
    console.log(`#${i} ${cambios.join(' | ')}\n   ${problemas.slice(0, 6).join('\n   ')}`);
  }
  await page.close();
}
await navegador.close();
console.log(`\n${VECES} sesiones de ${ROL}${FASE ? ` en ${FASE}` : ''} estropeadas: ${rechazadas} rechazadas, ${cargadas} cargadas, ${rotas} que rompen algo.`);
process.exit(rotas ? 1 : 0);
