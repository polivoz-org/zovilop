// Un recorrido al azar por la DEMO, para encontrar lo que ninguna comprobación
// busca.
//
// Entra con cada rol (y, si es de una casa, con cada fase) o llega sin sesión a
// la portada. El Participante, con la cuenta ya activada si la semilla es
// impar, como la de fábrica.
//
// Después actúa sin plan: pulsa lo que se puede pulsar (con preferencia por las
// pantallas aún sin visitar y por el botón principal de cada una), escribe o
// pega en los campos (vacío, espacios, emojis, árabe, cinco mil letras), pulsa
// teclas sueltas, va atrás y adelante, escribe direcciones mal formadas, cambia
// el ancho, recarga, gira la rueda y, si se le pide, suspende el aparato. Solo
// deja sin pulsar «Cerrar sesión» y los enlaces que llevan fuera de la DEMO o a
// otra pestaña. Tras cada paso comprueba:
//
// - errores y avisos de la consola, y peticiones que fallan (como
//   `pruebas/comun.mjs` en cada comprobación);
// - «undefined», «NaN», «null», «Infinity», «Invalid Date» o «[object Object]»
//   en el texto, y una fecha ISO a la vista fuera de las actas, que la dan en
//   UTC a propósito;
// - ids repetidos, y `aria-*` o `label for` que apuntan a un id que no está;
// - lo que se sale: la página más ancha que la ventana; lo fijo, lo pegado o
//   lo flotante que no se ve entero; el globo de una pista cortado; el texto
//   que corta una caja sin dejar desplazarse hasta él o que pisa a otro; el
//   control o la chapa que asoma de su recuadro, y el punto medio que separa y
//   abre renglón o se sale de su dato;
// - el contenido en blanco;
// - el foco caído al cuerpo cuando lo pulsado se va, salvo al cerrar un
//   diálogo que se abrió sin nada enfocado;
// - con `--teclado`, tras cada tecla, lo enfocado: que se vea entero y sin
//   nada fijo encima (WCAG 2.4.11), con el anillo entero y a 3:1 de lo que
//   tiene debajo (WCAG 1.4.11), y que el tabulador avance por el documento en
//   su sentido (WCAG 2.4.3);
// - el aviso de la raíz que acaba en «: estás en…» tras pulsar algo, que
//   delata un enlace a una dirección que no existe o que el rol no abre;
// - lo que se mueve en la vista sin un gesto que lo explique (lo que mide CLS);
//   ir atrás o adelante, o escribir una dirección, cuentan como gesto;
// - la respuesta a cada pulsación o tecla (lo que mide INP): la que tarda más
//   de 300 ms en atenderse y pintarse, una vez por gesto, con su reparto entre
//   guion, estilo, maqueta, pintado y lo demás;
// - y, cada tantos pasos, axe-core y los signos del texto: «¿» y «¡» que
//   abren, comillas que cierran, ningún espacio antes de una coma.
//
// Lo que falla en el texto o en las referencias se mira otra vez con la
// pantalla asentada, y solo se apunta lo que persiste: mientras se monta, a una
// pantalla le falta lo que Angular aún no ha repasado.
//
// Y un recorrido fijo, «Votar», para el gesto que más se repite y que el azar
// casi nunca alcanza: vota una docena de veces con la espera adelantada y
// cambia de pantalla cada pocos votos, con el procesador frenado, y dice cuánto
// tarda en pintarse la respuesta a confirmar un voto y a cambiar de pantalla.
// Atiende a las mismas opciones, salvo `--teclado`, `--dormir` y las que dicen
// cuánto dura el paseo y qué se busca en él. Solo da las cifras, sin umbral:
// dependen de la máquina, y sirven para comparar antes y después de un cambio.
//
// No afirma nada sabido de antemano: un hallazgo dice dónde mirar, no es un
// fallo. Con la misma semilla hace lo mismo, salvo lo que dependa de la
// velocidad de la máquina; el diario dice qué hizo, paso a paso. Al final dice
// qué pantallas visitó y cuáles del enrutador no.
//
//   node herramientas/sonda.mjs                                todos los recorridos al azar y el fijo
//   node herramientas/sonda.mjs --semilla 7 --pasos 200        otro azar, más largo
//   node herramientas/sonda.mjs --solo "Gestor:Votación,Técnico,Visitante"
//   node herramientas/sonda.mjs --solo Votar --cpu 6             solo el recorrido fijo, con otro freno
//   node herramientas/sonda.mjs --tactil                       a 390 px, con el dedo
//   node herramientas/sonda.mjs --teclado                      sin ratón: tabulador, Intro, Escape…
//   node herramientas/sonda.mjs --sin-almacen                  con el almacén bloqueado: la DEMO, en memoria
//   node herramientas/sonda.mjs --oscuro --letra muy-grande    con el sistema en oscuro y la letra del perfil
//   node herramientas/sonda.mjs --letra-navegador 24           con la letra del navegador a 24 px («Muy grande» en Chrome)
//   node herramientas/sonda.mjs --latencia 400                 cada petición tarda 400 ms en ir y volver
//   node herramientas/sonda.mjs --cpu 4                        con el procesador cuatro veces más lento
//   node herramientas/sonda.mjs --huso Pacific/Kiritimati      con el aparato en otra zona horaria (UTC+14)
//   node herramientas/sonda.mjs --sin-movimiento               con el movimiento reducido del sistema
//   node herramientas/sonda.mjs --teclado --contraste          con más contraste del sistema: el anillo, más grueso
//   node herramientas/sonda.mjs --espaciado                    con el texto espaciado que pide aguantar WCAG 1.4.12
//   node herramientas/sonda.mjs --teclado --colores-forzados   con los colores del sistema (alto contraste de Windows)
//   node herramientas/sonda.mjs --teclado --densidad 1.25      con la pantalla escalada al 125 %, como en Windows
//   node herramientas/sonda.mjs --fecha 2026-12-31T23:58:00+01:00   con el aparato en otro día: cada recorrido arranca ahí
//   node herramientas/sonda.mjs --dormir                       el aparato se duerme a ratos: una hora, una noche, una semana
//   node herramientas/sonda.mjs --axe 0 --diario capturas/sonda.json
//
// Necesita la aplicación servida (`npm run dev`). Sale con 1 si hay hallazgos.
// Con la máquina ocupada todo responde tarde: para medir la respuesta, mejor un
// recorrido a la vez (`--a-la-vez 1`), o subir el umbral (`--lenta 500`; 0 no
// la mide).
import { accessSync, constants, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { dirname, resolve } from 'node:path';
import { URL as DEMO, AXE, infraccionesDeAxe, anillosRecortados, anilloSinContraste, entrar, nuevaPagina, chromiumDeLaMaquina, sinAlmacen, correrFecha, exigirLaAplicacion, letraDelNavegador, letraDeLaCasa, textoQuePisa, fueraDeSuRecuadro, puntosQueSeparan, ESPACIADO as HOJA_DEL_ESPACIADO, CLAVES, activarCuenta, atrasarDuelo, hasta, hastaQueElServicio, quieto, svc, TEXTO_ROTO } from '../pruebas/comun.mjs';
import { cuenta, leerArgumentos, parar, unoDe, variosDe } from './argumentos.mjs';
import { enParalelo } from './paralelo.mjs';
// Las fases del calendario, las letras del perfil y los roles, de donde los
// escribe la aplicación.
import { LETRAS } from '../src/components/ui/aparato.ts';
import { FASES_DEL_CALENDARIO as FASES } from '../src/services/calendario.ts';
import { ROLES } from '../src/services/tipos.ts';
import { esRolDeCasa } from '../src/services/roles.ts';
// El azar sembrado del núcleo (Mulberry32), el mismo que `estropear`.
import { azarSembrado } from '../src/services/nucleo.ts';

// Las sesiones que se exploran: cada rol de una casa en cada fase del
// calendario, y los del servicio, que no entran por un comicio, sin fase.
const SESIONES = ROLES.flatMap((rol) => esRolDeCasa(rol) ? FASES.map((fase) => [rol, fase]) : [[rol, null]]);

// ---------------------------------------------------------------------------
// Los argumentos.
const { tiene, opcion, entero } = leerArgumentos({
  conValor: ['--semilla', '--pasos', '--solo', '--a-la-vez', '--axe', '--lenta', '--diario', '--letra', '--latencia', '--huso',
    '--fecha', '--densidad', '--cpu', '--letra-navegador'],
  sinValor: ['--tactil', '--teclado', '--sin-almacen', '--oscuro', '--sin-movimiento', '--contraste', '--espaciado',
    '--colores-forzados', '--dormir']
});
const SEMILLA = entero('semilla', 1, 0);
const PASOS = entero('pasos', 120);
const A_LA_VEZ = entero('a-la-vez', Math.max(1, Math.min(3, availableParallelism() - 1)));
// Cada cuántos pasos pasa axe; 0 no lo pasa.
const CADA_AXE = entero('axe', 12, 0);
// El procesador, tantas veces más lento (`Emulation.setCPUThrottlingRate`),
// como un teléfono modesto: lo que depende de cuándo llega cada cosa (un plazo
// frente a un pintado, el foco tras un fundido) puede llegar en otro orden.
const CPU = entero('cpu', 1);
// Desde cuántos milisegundos una respuesta es lenta; 0 no lo mira. Con el
// procesador frenado, otras tantas veces más: el retraso del freno no cuenta.
const LENTA = entero('lenta', 300 * CPU, 0);
// Lo que han de sumar los saltos de la maqueta de un paso para apuntarlo: la
// mitad del CLS bueno de toda una visita (0,1).
const UMBRAL_SALTO = 0.05;
// El diario se escribe al final, tras todos los recorridos. Su carpeta se crea
// ahora, y lo que impida escribirlo se dice antes de empezar: si no, se
// perderían el resumen y el veredicto, y saldría con 1 como si hubiera
// hallazgos.
const DIARIO = opcion('diario', null);
if (DIARIO !== null) {
  try {
    mkdirSync(dirname(resolve(DIARIO)), { recursive: true });
    if (existsSync(DIARIO) && statSync(DIARIO).isDirectory()) throw new Error('es una carpeta');
    accessSync(existsSync(DIARIO) ? DIARIO : dirname(resolve(DIARIO)), constants.W_OK);
  } catch (e) { parar(`--diario no se podrá escribir en «${DIARIO}»: ${e.message}.`); }
}
// Lo que tarda cada petición en ir y volver, en milisegundos, como con mala
// cobertura: la primera vez que se abre una sala se espera su trozo, y
// mientras tanto se sigue pulsando. 0, lo que tarde la máquina.
const LATENCIA = entero('latencia', 0, 0);
const TACTIL = tiene('tactil');
const TECLADO = tiene('teclado');
if (TACTIL && TECLADO) parar('--tactil y --teclado no van juntos: uno pulsa con el dedo y el otro no pulsa.');
// Sin almacén, la sesión está en la memoria de la pestaña: recargar la pierde
// y devuelve a la puerta, y se vuelve a entrar.
const SIN_ALMACEN = tiene('sin-almacen');
// El tema del sistema, que la DEMO sigue mientras el perfil diga «Sistema»; y
// la letra del perfil, que se guarda en el almacén antes de entrar, como la
// dejaría elegida quien vuelve.
const OSCURO = tiene('oscuro');
const LETRA = unoDe('letra', opcion('letra', 'normal'), LETRAS.map((l) => l.valor));
if (SIN_ALMACEN && LETRA !== 'normal') parar('--letra y --sin-almacen no van juntos: sin almacén, la letra elegida no se guarda y recargar la perdería.');
// Un número entre dos topes, escrito con su forma, o `null` si no se pide.
const numeroEntre = (nombre, forma, desde, hasta, que) => {
  const valor = opcion(nombre, null);
  if (valor === null) return null;
  if (!forma.test(valor) || Number(valor) < desde || Number(valor) > hasta) parar(`--${nombre} quiere ${que}, y ha recibido «${valor}».`);
  return Number(valor);
};
// Y la letra del navegador (`Page.setFontSizes`), en píxeles, de 9 a 72 como
// en sus ajustes: la del perfil la multiplica. A diferencia de esa, mueve
// también los cortes de las consultas de medio en rem: a 24 px, la barra
// lleva los destinos desde 1536 px y la pantalla es baja hasta 720 px de alto.
const LETRA_NAVEGADOR = numeroEntre('letra-navegador', /^\d+$/, 9, 72, 'un entero de 9 a 72, en píxeles');
// La zona horaria del aparato, de la que la DEMO saca las horas que enseña y la
// zona que propone al convocar: las de media hora o de catorce, las que cambian
// de hora en otro día. Y el movimiento reducido del sistema, que acaba los
// fundidos y los desplazamientos en el acto.
const HUSO = opcion('huso', null);
if (HUSO) {
  try { new Intl.DateTimeFormat('es', { timeZone: HUSO }); }
  catch { parar(`--huso quiere una zona IANA, como «Pacific/Chatham», y ha recibido «${HUSO}».`); }
}
const SIN_MOVIMIENTO = tiene('sin-movimiento');
// Y más contraste del sistema (`prefers-contrast: more`): bordes más oscuros,
// enlaces subrayados y el anillo del foco más grueso, que recorta antes.
const CONTRASTE = tiene('contraste');
// Y el texto espaciado que WCAG 1.4.12 pide aguantar sin perder nada (`ESPACIAR`):
// lo que se corta, se sale o se tapa con él lo ven las comprobaciones de siempre.
const ESPACIADO = tiene('espaciado');
// Y los colores forzados del sistema (el alto contraste de Windows): fondos y
// sombras se pierden, y lo actual y los anillos se pintan con contornos
// propios (`forced-colors` en styles.css), que pueden recortarse o tapar.
// El contraste de axe no vale ahí: lee `-webkit-text-fill-color`, que Chrome
// deja con el color de la página aunque pinte el del sistema; y los colores
// son los que elige quien lee. El de la página lo miden `legible` y
// `accesible`.
const FORZADOS = tiene('colores-forzados');
// Y los píxeles del aparato por píxel CSS (`densidad` de `nuevaPagina`): 1,25 y
// 1,5 en un Windows escalado, 2,625 en muchos Android. Con una fraccionaria,
// bordes, anillos y renglones caen entre píxeles y se redondean: lo que se
// recorta o se sale por medio píxel, o un texto que salta de renglón.
const DENSIDAD = numeroEntre('densidad', /^\d+(\.\d+)?$/, 1, 4, 'un número de 1 a 4, como 1.25 o 2.625');
// Y el día del aparato, para lo que solo pasa en ciertas fechas: el último del
// año, el primero de un mes, el 29 de febrero, la noche de un cambio de hora.
// Cada recorrido arranca en ese instante, y de ahí sigue. Solo se mueve la hora
// del aparato (`fecha` de `nuevaPagina`): el reloj falso de Playwright movería
// también `performance`, con la que se miden las respuestas y los saltos.
const FECHA = opcion('fecha', null);
if (FECHA !== null && (!/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?(Z|[+-]\d\d:\d\d)$/.test(FECHA) || Number.isNaN(Date.parse(FECHA)))) {
  parar(`--fecha quiere un instante ISO con su zona, como «2026-12-31T23:58:00+01:00», y ha recibido «${FECHA}».`);
}

// Y el aparato que se duerme: la tapa cerrada y abierta luego, la pestaña que
// se queda abierta de un día para otro. A ratos, la hora del aparato salta
// hacia delante (`SUENOS`); como con `--fecha`, solo ella: los plazos, los
// fotogramas y `performance` siguen con lo suyo. Al despertar, el latido de la
// aplicación lo nota en su segundo, y la DEMO cambia de día, y quizá de fase,
// con la pantalla abierta.
const DORMIR = tiene('dormir');
const SUENOS = [['un cuarto de hora', 15 * 60_000], ['una hora', 3_600_000], ['una noche', 10 * 3_600_000],
  ['un día', 24 * 3_600_000], ['un fin de semana', 62 * 3_600_000], ['una semana', 7 * 24 * 3_600_000]];

// Las sesiones, y quien llega sin ninguna: la portada, el manifiesto, la
// metodología y el acceso, que desde dentro casi no se pisan.
const TODOS = [...SESIONES, ['Visitante', null]].map(([rol, fase], i) => ({ rol, fase, etiqueta: fase ? `${rol}:${fase}` : rol, semilla: SEMILLA * 1000 + i }));
// Y el recorrido fijo de votar (`votando`), que no depende de la semilla.
TODOS.push({ rol: 'Participante', fase: 'Votación', etiqueta: 'Votar', semilla: null, fijo: true });
const pedidos = tiene('solo') ? variosDe('solo', opcion('solo', ''), TODOS.map((t) => t.etiqueta)) : [];
const RECORRIDOS = pedidos.length ? TODOS.filter((t) => pedidos.includes(t.etiqueta)) : TODOS;

// ---------------------------------------------------------------------------
// El azar, sembrado: la misma semilla, los mismos pasos.
function azar(semilla) {
  const r = azarSembrado(semilla);
  return { r, de: (xs) => xs[Math.floor(r() * xs.length)], entre: (a0, b0) => a0 + Math.floor(r() * (b0 - a0 + 1)) };
}

// Lo que se escribe: lo vacío, lo largo, lo que no es latino, lo que parece
// código, cifras imposibles y las claves de alta sembradas.
const TEXTOS = [
  '', ' ', 'Hola', 'a'.repeat(600), '  espacios  al  borde  ', '<b>negrita</b>', '"; DROP TABLE x; --',
  '😀 \u{1F469}\u200D\u{1F469}\u200D\u{1F467}\u200D\u{1F466} 🇪🇸', 'مرحبا بالعالم', 'Ñandú ÁÉÍÓÚ ü', '\u200B\u200B', 'línea\nsegunda', '12345678901234567890',
  '-1', '0', '1e309', 'NaN', '2026-13-45', '99/99/9999', 'Europe/Madrid', 'Mars/Olympus', 'x'.repeat(5000),
  'Juan Bonito Bueno', 'juan bonito bueno', '   ', 'Ana', '000000', '123456', ...[...new Set(Object.values(CLAVES))].sort()
];
// «NaN» solo va a un campo de cifras, que lo lee como número: en uno de texto,
// la aplicación lo repetiría tal cual en otra pantalla, y el que se busca en
// el texto (`INVARIANTES`) es el que sale de una cuenta.
const PARA_TEXTO = TEXTOS.filter((t) => !TEXTO_ROTO.test(t));
// Lo que pulsa algo de la página, con el ratón, el dedo o el teclado (y
// escribir o pegar, que a veces acaban en Intro); y el aviso de la raíz que
// dice que la dirección pedida no existe o no es del rol, y que se ha llevado
// a otra parte.
const PULSAR = /^(clic|toque|Enter|Space|tecla (Enter|Space)|escribir|pegar)\b/;
const REBOTE = /: estás en/;
const TECLAS = ['Escape', 'Enter', 'Tab', 'Shift+Tab', 'ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End',
  'Space', '?', 'g', 'i', 'v', 'p', 't', 'c', '/', 'k', 'Control+k', 'Meta+k', 'Backspace', 'Delete', 'PageDown', 'PageUp', '1', '2'];
// Los anchos (y altos) a los que cambia la ventana; el último, el de una
// pantalla de 1280 × 1024 ampliada al 400 %, el caso de WCAG 1.4.10.
const ANCHOS = [[320, 640], [390, 844], [768, 1024], [1024, 700], [1400, 1200], [844, 390], [320, 256]];
// Las direcciones de las pantallas, del enrutador de la página, y cómo se
// tuercen al escribirlas a mano: el de Angular no sabe leer algunas, y la
// navegación fallaría o caería en la portada sin decir nada.
const RUTAS = () => {
  const r = window.ng?.getComponent(document.querySelector('app-root'))?.enrutador;
  const rutas = (r?.config ?? []).map((x) => x.path).filter((p) => p && p !== '**' && !p.includes(':'));
  return [...rutas, 'manual/indice', 'manual/gestor'];
};
// Las pantallas que tiene el enrutador, para decir al final cuáles no se pisaron.
const ENRUTADOR = new Set();
const DESVIOS = [
  (r, z) => { const i = z.entre(0, r.length - 2); return r.length < 2 ? r : r.slice(0, i) + r[i + 1] + r[i] + r.slice(i + 2); },
  (r) => r.toUpperCase(),
  (r, z) => `${r}/${z.de(['x', '1', 'nada'])}`,
  (r) => `${r}(aux:x)`,
  (r) => `${r}/(x)`,
  (r) => `${r}((`,
  (r, z) => r + z.de(['%', '%E0%A4%A', '%ZZ']),
  (r, z) => `${r}?${z.de(['buscar=', 'buscar=votaci%C3%B', 'x=(y)', 'vista=nada'])}`,
  (r, z) => `${r}#${z.de(['', 'nada', 'Referentes', '%'])}`,
  (r) => `/${r}`
];
const CAMPOS_DE_TEXTO = ['text', 'search', 'email', 'number', 'tel', 'url', 'password', 'textarea', 'date', 'time', 'datetime-local'];
// Lo que escribe la sonda sale después tal cual donde se muestra (una cifra de
// veinte dígitos, comillas rectas): no es de la aplicación, y los signos del
// texto lo quitan antes de mirar (`SIGNOS`). Los invariantes no: un «NaN» de
// la aplicación se escondería tras el que escribió ella; solo quitan el eco
// entero de lo que sigue escrito en un campo (`INVARIANTES`). Los más largos
// primero, que contienen a otros.
const PROPIOS = [...new Set(TEXTOS.map((t) => t.trim().replace(/\s+/g, ' ')))].filter((t) => t.length >= 2)
  .sort((a, b) => b.length - a.length);

// ---------------------------------------------------------------------------
// Lo que se mira tras cada paso, dentro de la página.

// Las respuestas apuntadas desde la última vez, con lo que tardó cada una en
// el hilo de la página: del evento al final del fotograma largo en que se
// atendió, que es el que la pinta; sin fotograma largo, al final de sus
// oyentes, porque el pintado acabó antes de 50 ms. Y en qué se fue el
// fotograma: el guion (con el que más tardó), y estilo, maqueta y pintado. Si
// no suman casi nada, el tiempo suele haberse ido fuera de la aplicación, en
// una máquina cargada.
//
// Un gesto da varios eventos (un toque, `pointerdown`, `pointerup` y `click`;
// una tecla, `keydown` y `keyup`), casi siempre en el mismo fotograma: se
// apunta una vez, con todos ellos y lo que tardó el más lento, como cuenta el
// navegador (INP).
const RESPUESTAS = () => {
  const medidas = (window.__sondaRespuestas?.splice(0) ?? []).map(({ tipo, inicio, atendida, nombre, gesto }) => {
    const marco = window.__sondaMarcos.find(([desde, hasta]) => desde <= atendida && atendida <= hasta);
    const ms = Math.round((marco ? marco[1] : atendida) - inicio);
    const desglose = marco && `guion ${marco[2]} ms${marco[4] ? `, sobre todo «${marco[4]}»` : ''}; estilo, maqueta y pintado ${marco[3]} ms; lo demás, ${Math.max(0, ms - marco[2] - marco[3])} ms`;
    return { tipo, nombre, origen: performance.timeOrigin, inicio, ms, desglose, gesto };
  });
  const porGesto = new Map();
  for (const m of medidas) {
    const visto = porGesto.get(m.gesto);
    if (!visto) { porGesto.set(m.gesto, { ...m, tipos: [m.tipo] }); continue; }
    if (!visto.tipos.includes(m.tipo)) visto.tipos.push(m.tipo);
    if (m.ms > visto.ms) Object.assign(visto, { nombre: m.nombre, ms: m.ms, desglose: m.desglose });
    visto.inicio = Math.min(visto.inicio, m.inicio);
  }
  return [...porGesto.values()].map(({ tipos, ...m }) => ({ ...m, tipo: tipos.length > 1 ? `${tipos.slice(0, -1).join(', ')} y ${tipos.at(-1)}` : tipos[0] }));
};
// Los avisos de la raíz («…: estás en Inicio») que han salido desde la última
// vez, con el reloj de su documento (`__sondaAvisos`).
const AVISOS = () => (window.__sondaAvisos?.splice(0) ?? []).map((a) => ({ ...a, origen: performance.timeOrigin }));
// Los saltos de la maqueta desde la última vez, con el reloj de su documento,
// salvo los de la respuesta a un gesto. El gesto se sabe después de pintarse
// su respuesta, a veces tras el salto: los del último tercio de segundo
// esperan a la próxima vez.
const SALTOS = () => {
  const hasta = performance.now() - 300;
  const listos = window.__sondaSaltos?.filter((s) => s.inicio < hasta) ?? [];
  window.__sondaSaltos = window.__sondaSaltos?.filter((s) => s.inicio >= hasta) ?? [];
  return listos.filter((s) => !window.__sondaGestos.some(([desde, fin]) => desde <= s.inicio && s.inicio <= fin + 20))
    .map((s) => ({ ...s, origen: performance.timeOrigin }));
};
// Lo que la sonda hace sin pulsar ni teclear (elegir una opción, rellenar un
// campo) cuenta como un gesto de medio segundo, como lo sería a mano.
const GESTO = () => { const t = performance.now(); window.__sondaGestos?.push([t, t + 500]); };
// Una de cada cuatro veces que escribe, la sonda pega: copia al portapapeles y
// pulsa Ctrl+V (⌘V en un Mac) donde está el cursor. Así llegan `paste` y un
// `beforeinput` de tipo `insertFromPaste`, que escribir no da; el tope de
// largo (`zvLargo`) recorta lo pegado a su manera, y un campo de una línea
// cambia los saltos por espacios. Sin portapapeles, escribe.
const PEGAR = 0.25;
async function pegar(page, texto) {
  const copiado = await page.evaluate((t) => navigator.clipboard.writeText(t).then(() => true, () => false), texto).catch(() => false);
  if (copiado) await page.keyboard.press('ControlOrMeta+V');
  else await page.keyboard.insertText(texto);
}
// La hora del aparato, que salta al dormir (`--dormir`) además de lo que
// ya la corra `--fecha`. La corre `correrFecha`, de las comprobaciones,
// que viaja con ella como texto. Lo dormido se guarda en una cookie del
// recorrido, para que una recarga no vuelva atrás en el tiempo. Va en
// `addInitScript`, que se ejecuta también en la página en blanco a la que lleva
// «atrás» desde la primera pantalla, sin origen ni cookies: de ahí los `try`.
const DORMIBLE = (correrFecha) => {
  let dormido = 0;
  try { dormido = Number(/(?:^|;\s*)sonda-dormido=(\d+)/.exec(document.cookie)?.[1] ?? 0); } catch { /* sin origen */ }
  const correr = correrFecha(dormido);
  window.__sondaDormir = (ms) => {
    dormido += ms;
    correr(ms);
    try { document.cookie = `sonda-dormido=${dormido}; path=/; max-age=86400`; } catch { /* sin origen */ }
    // Despertar es como volver a la pestaña: lo que se mueva hasta que lo vea
    // el latido, en su segundo, es de ese gesto.
    const t = performance.now();
    window.__sondaGestos?.push([t, t + 1500]);
  };
};
// El reloj de la página: cada documento tiene el suyo, que empieza en cero.
const RELOJ = () => ({ origen: performance.timeOrigin, t: performance.now() });
// El espaciado de WCAG 1.4.12, la hoja de las comprobaciones (`ESPACIADO`, en
// `comun.mjs`). Desde que nace el documento, antes de pintarse nada: un estilo
// que llegara después movería la pantalla entera sin gesto.
const ESPACIAR = (hoja) => {
  const estilo = document.createElement('style');
  estilo.textContent = hoja;
  const poner = () => document.documentElement.append(estilo);
  if (document.documentElement) poner();
  else new MutationObserver((_, o) => { if (document.documentElement) { o.disconnect(); poner(); } }).observe(document, { childList: true });
};

// Hasta que nada se desplace en cinco fotogramas seguidos, o dos segundos: el
// desplazamiento que anima el navegador (Fin, una flecha) da un `scroll` por
// fotograma, y sigue tras la tecla siguiente.
const QUIETO = () => new Promise((listo) => {
  let quietos = 0;
  const movido = () => { quietos = 0; };
  const acabar = () => { removeEventListener('scroll', movido, true); clearTimeout(tope); listo(); };
  const tope = setTimeout(acabar, 2000);
  addEventListener('scroll', movido, { capture: true, passive: true });
  const mirar = () => { if (++quietos >= 5) acabar(); else requestAnimationFrame(mirar); };
  requestAnimationFrame(mirar);
});

// Antes de axe, que lee cada color con la opacidad del momento, se espera a
// tres fotogramas seguidos con la pantalla montada (con su pie, que lo llevan
// todas), sin navegación en curso (`window.ng`, con `ng serve`), encendida y
// sin fundidos a medias; como mucho, cinco segundos. Con `--latencia` el trozo
// llega tarde, y la pantalla nueva se encendería (120 ms, `[data-pantalla]`) a
// mitad de la pasada, con contrastes que no son. Tras una recarga («Sí,
// reiniciar»), la aplicación aún no ha arrancado y no hay `main` ni `h1`.
const ASENTADA = () => new Promise((listo) => {
  let seguidos = 0, acabada = false;
  const acabar = () => { acabada = true; clearTimeout(tope); listo(); };
  const tope = setTimeout(acabar, 5000);
  const mirar = () => {
    if (acabada) return;
    const router = window.ng?.getComponent(document.querySelector('app-root'))?.enrutador;
    const pantalla = document.querySelector('[data-pantalla]');
    const ya = document.readyState === 'complete' && !!document.querySelector('app-root footer')
      && !router?.currentNavigation() && (!pantalla || getComputedStyle(pantalla).opacity === '1')
      && document.getAnimations().every((a) => a.playState !== 'running' || !Number.isFinite(a.effect?.getComputedTiming().endTime));
    seguidos = ya ? seguidos + 1 : 0;
    if (seguidos >= 3) acabar(); else requestAnimationFrame(mirar);
  };
  requestAnimationFrame(mirar);
});

// Quita la marca de lo pulsado (ver `vigilarFoco`).
const DESMARCAR = () => {
  document.querySelectorAll('[data-sonda-pulsado]').forEach((e) => e.removeAttribute('data-sonda-pulsado'));
  window.__sondaDesdeElCuerpo = false;
};
const INVARIANTES = (textoRoto) => {
  const fallas = [];
  const cuerpo = document.body?.innerText ?? '';
  const trozo = (i, antes = 60) => cuerpo.slice(Math.max(0, i - antes), i + 40).replace(/\s+/g, ' ');
  // `Buscar «NaN» en el Manual` repite lo escrito: se quita el eco de cada
  // campo que lo lleva, entero, y lo demás se mira. Si lo escrito es la
  // palabra sola, solo entre comillas: suelta, podría ser de la aplicación.
  const RARO = new RegExp(textoRoto);
  const plano = (x) => x.trim().replace(/\s+/g, ' ');
  const ecos = [...document.querySelectorAll('input, textarea')].map((e) => plano(e.value ?? ''))
    .filter((v) => v.length >= 2 && RARO.test(v))
    .map((v) => v.replace(RARO, '') === '' ? `«${v}»` : v).sort((a, b) => b.length - a.length);
  const mirado = ecos.reduce((x, v) => x.replaceAll(v, '…'), plano(cuerpo));
  const m = mirado.match(RARO);
  if (m) fallas.push(`texto «${m[0]}»: …${mirado.slice(Math.max(0, m.index - 60), m.index + 40)}…`);
  // Las actas dan el instante en UTC a propósito («…, en UTC
  // 2026-11-14T11:00:00.000Z»).
  const iso = cuerpo.replace(/en UTC \d{4}-\d{2}-\d{2}T[\d:.]+Z/g, '').match(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/);
  if (iso) fallas.push(`fecha ISO a la vista: …${trozo(cuerpo.indexOf(iso[0]), 40)}…`);
  const ids = new Map();
  for (const e of document.querySelectorAll('[id]')) ids.set(e.id, (ids.get(e.id) ?? 0) + 1);
  const repetidos = [...ids].filter(([, n]) => n > 1).map(([k, n]) => `${k}×${n}`);
  if (repetidos.length) fallas.push('ids repetidos: ' + repetidos.slice(0, 6).join(', '));
  const nombre = window.__sondaNombre;
  for (const atr of ['aria-labelledby', 'aria-describedby', 'aria-controls', 'aria-activedescendant', 'aria-owns', 'aria-errormessage', 'aria-details']) {
    for (const e of document.querySelectorAll(`[${atr}]`)) {
      const v = e.getAttribute(atr).trim();
      if (!v) { fallas.push(`${atr} vacío en ${nombre(e)}`); continue; }
      for (const id of v.split(/\s+/)) if (!document.getElementById(id)) fallas.push(`${atr}="${id}" sin destino en ${nombre(e)}`);
    }
  }
  for (const l of document.querySelectorAll('label[for]')) {
    if (!document.getElementById(l.htmlFor)) fallas.push(`label for="${l.htmlFor}" sin destino «${l.textContent.trim().slice(0, 40)}»`);
  }
  // Si algún antepasado de un elemento, sin pasar de `tope`, lo recorta o lo
  // desplaza (`enCaja`), o cumple lo que se pida.
  const enCaja = (estilo) => estilo.overflowX !== 'visible';
  const encerrado = (e, tope = null, si = enCaja) => {
    for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) {
      if (si(getComputedStyle(a))) return true;
      if (a === tope) return false;
    }
    return false;
  };
  const ancho = document.documentElement.scrollWidth;
  if (ancho > innerWidth + 1) {
    // El primero que se sale, sin contar lo fijo ni lo que recorta o desplaza
    // una caja de las suyas, que no ensancha la página: si no, se nombraría la
    // fila de una tabla que se desplaza en su marco, y no la barra que se sale.
    const culpable = [...document.querySelectorAll('body *')].find((e) => {
      const r = e.getBoundingClientRect();
      return r.right > innerWidth + 1 && r.width > 0 && getComputedStyle(e).position !== 'fixed' && !encerrado(e, null, (s) => enCaja(s) || s.position === 'fixed');
    });
    const donde = culpable ? ` ${nombre(culpable)} hasta ${Math.round(culpable.getBoundingClientRect().right)}px` : '';
    fallas.push(`desborde horizontal: ${ancho} > ${innerWidth}${donde}`);
  }
  // Lo fijo o pegado que asoma en la ventana y pasa de sus bordes, salvo lo que
  // recorta una caja (un carril que se desplaza). A lo fijo solo lo recorta lo
  // suyo; a lo pegado, también su carril, pero no la raíz, que se desplaza con
  // la ventana: si contara como caja, nada de lo pegado se saldría nunca (la
  // barra de arriba, con el menú de la cuenta). Lo que está fuera del todo es
  // lo que espera a abrirse, como el salto al contenido.
  const todos = [...document.querySelectorAll('body *')];
  const posiciones = todos.map((e) => getComputedStyle(e).position);
  const fijos = todos.filter((e, i) => /^(fixed|sticky)$/.test(posiciones[i]));
  const seSale = (grupo, sale, seVe, que, donde = '') => {
    for (const g of grupo.filter((g) => !grupo.some((o) => o !== g && o.contains(g)))) {
      const fijo = getComputedStyle(g).position === 'fixed' ? g : null;
      const fuera = [g, ...g.querySelectorAll('*')].find((e) => {
        const r = e.getBoundingClientRect();
        return r.width >= 2 && r.height >= 2 && r.right > 0 && sale(r) && e.checkVisibility(seVe) && !e.closest('.sr-only') && (e === fijo || !encerrado(e, fijo));
      });
      if (!fuera) continue;
      const r = fuera.getBoundingClientRect();
      fallas.push(`${que}: ${nombre(fuera)} va de ${Math.round(r.left)} a ${Math.round(r.right)}${donde}`);
    }
  };
  seSale(fijos, (r) => r.left < innerWidth && (r.left < -1 || r.right > innerWidth + 1), { visibilityProperty: true }, 'lo fijo se sale de la ventana', ` en ${innerWidth}`);
  // Lo que flota sobre la página (un menú desplegado) y asoma por la izquierda
  // sin caber: lo que se sale por la derecha ensancha la página, y eso ya se
  // apunta arriba, pero por la izquierda no hay adónde desplazarse y se
  // pierde. Salvo lo que recorta una caja (un carril corrido) y lo que va
  // dentro de lo fijo, que ya se mira.
  seSale(todos.filter((e, i) => posiciones[i] === 'absolute' && !fijos.some((f) => f.contains(e))),
    (r) => r.left < -1, { visibilityProperty: true, opacityProperty: true }, 'lo que flota se sale por la izquierda');
  // El globo de una pista a la vista (con el ratón, el foco o el dedo) que
  // asoma cortado por lo que lo recorta, por desbordamiento o `clip-path` (el
  // carril de una tabla, una ficha), o por la ventana. Es un seudoelemento,
  // que lo de arriba no ve. Salvo si su rótulo ya asoma a medias (una tabla
  // corrida de lado): ahí no cabe dónde ponerlo, y lo apartado no se ve.
  for (const p of document.querySelectorAll('.pista:hover, .pista:focus-visible, .pista[data-pista-tocada]')) {
    const s = getComputedStyle(p, '::after'), r = p.getBoundingClientRect();
    if (s.display === 'none' || r.width < 2 || !p.checkVisibility({ visibilityProperty: true })) continue;
    const ancho = parseFloat(s.width), desplaza = s.transform === 'none' ? 0 : new DOMMatrixReadOnly(s.transform).m41;
    const izq = r.left + p.clientLeft + parseFloat(s.left) + desplaza;
    let de = 0, hasta = document.documentElement.clientWidth;
    for (let a = p.parentElement; a && a !== document.body; a = a.parentElement) {
      const c = getComputedStyle(a);
      if (c.overflowX === 'visible' && c.clipPath === 'none') continue;
      const q = a.getBoundingClientRect();
      de = Math.max(de, q.left); hasta = Math.min(hasta, q.right);
      break;
    }
    if (r.left < de - 1 || r.right > hasta + 1) continue;
    if (izq < de - 1 || izq + ancho > hasta + 1) {
      fallas.push(`el globo de una pista asoma cortado: «${(p.getAttribute('data-pista') ?? '').slice(0, 40)}» va de ${Math.round(izq)} a ${Math.round(izq + ancho)} en ${Math.round(de)}–${Math.round(hasta)}`);
    }
  }
  // El texto que corta una caja que oculta lo que desborda (`overflow` en
  // `hidden` o `clip`, en un eje o en los dos): la que lo lleva para redondear
  // sus esquinas, o con un alto fijo, deja fuera los renglones que la letra muy
  // grande añade, sin ensanchar la página ni dejar desplazarse hasta ellos. Lo
  // de dentro de otra caja que desborda se mira con ella. Salvo lo cortado a
  // propósito, con sus puntos suspensivos o su tope de renglones, y lo que no
  // se lee: lo apartado para los lectores de pantalla, la copia del rótulo en
  // el relleno de la barra de confirmar (`aria-hidden`).
  const oculta = (v) => v === 'hidden' || v === 'clip';
  for (const caja of todos) {
    const c = getComputedStyle(caja);
    const enX = oculta(c.overflowX), enY = oculta(c.overflowY);
    if (!enX && !enY || caja.clientWidth < 2 || caja.clientHeight < 2) continue;
    if (c.textOverflow === 'ellipsis' || c.webkitLineClamp !== 'none') continue;
    if (!(enX && caja.scrollWidth > caja.clientWidth + 1) && !(enY && caja.scrollHeight > caja.clientHeight + 1)) continue;
    if (caja.closest('[aria-hidden="true"], .sr-only')) continue;
    const r = caja.getBoundingClientRect();
    const izq = r.left + caja.clientLeft, arr = r.top + caja.clientTop;
    const der = izq + caja.clientWidth, aba = arr + caja.clientHeight;
    const recorrido = document.createTreeWalker(caja, NodeFilter.SHOW_TEXT);
    let cortado = null;
    for (let t = recorrido.nextNode(); t && !cortado; t = recorrido.nextNode()) {
      const e = t.parentElement;
      if (!t.data.trim() || !e || e.closest('[aria-hidden="true"], .sr-only, input, textarea, select')) continue;
      let otra = false;
      for (let a = e; a !== caja && !otra; a = a.parentElement) {
        const s = getComputedStyle(a);
        otra = s.overflowX !== 'visible' || s.overflowY !== 'visible';
      }
      if (otra || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
      const rango = document.createRange();
      rango.selectNodeContents(t);
      for (const q of rango.getClientRects()) {
        const fuera = Math.max(enX ? Math.max(izq - q.left, q.right - der) : 0, enY ? Math.max(arr - q.top, q.bottom - aba) : 0);
        if (q.width >= 1 && q.height >= 1 && fuera > 1) { cortado = { texto: t.data.trim().replace(/\s+/g, ' ').slice(0, 40), fuera }; break; }
      }
    }
    if (cortado) {
      const clase = [...caja.classList].slice(0, 4).join('.');
      fallas.push(`texto cortado por su caja: «${cortado.texto}» sale ${Math.round(cortado.fuera)}px de <${caja.tagName.toLowerCase()}${clase ? '.' + clase : ''}>`);
    }
  }
  return fallas;
};

// Lo que se puede pulsar o rellenar ahora, marcado con `data-sonda` para
// encontrarlo después. Con un diálogo modal abierto, solo lo suyo.
const CANDIDATOS = () => {
  const visible = (e) => {
    const r = e.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    // Lo de un `<details>` cerrado tiene caja, pero no se pinta.
    return e.checkVisibility({ visibilityProperty: true }) && !e.closest('[inert],[aria-hidden="true"]');
  };
  const modal = [...document.querySelectorAll('dialog')].find((d) => d.matches(':modal'));
  document.querySelectorAll('[data-sonda]').forEach((e) => e.removeAttribute('data-sonda'));
  const lista = [];
  const sel = 'button, a[href], input, textarea, select, summary, [role="button"], [role="tab"], [role="option"], [role="menuitem"], [role="checkbox"], [role="switch"], [role="slider"], [tabindex="0"]';
  for (const e of (modal ?? document).querySelectorAll(sel)) {
    if (!visible(e) || e.disabled) continue;
    // Ni salir ni lo de fuera (`__sondaVedado`).
    if (window.__sondaVedado?.(e)) continue;
    const texto = (e.textContent || e.getAttribute('aria-label') || e.getAttribute('placeholder') || '').trim().replace(/\s+/g, ' ').slice(0, 50);
    e.setAttribute('data-sonda', String(lista.length));
    // A qué pantalla lleva, si es un enlace a una (`#/…`).
    const destino = e.tagName === 'A' && e.href.startsWith(location.origin) ? new URL(e.href).hash : '';
    lista.push({ i: lista.length, tipo: e.tagName === 'INPUT' ? (e.type || 'text') : e.tagName.toLowerCase(), texto,
                 cifras: e.type === 'number' || /^(numeric|decimal)$/.test(e.inputMode),
                 camino: destino.startsWith('#/') ? destino.slice(2).split(/[?#]/)[0] : null,
                 primario: e.matches('.boton-primario, [type="submit"]'), donde: window.__sondaDonde?.(e) ?? '' });
  }
  return lista;
};

// Los signos del texto que se ve, bloque a bloque (lo que va seguido en un
// párrafo, una celda o un botón). No se mira lo que es código o tecla («?» abre
// la lista de atajos), lo que se escribe en los campos ni lo que escribió la
// sonda. Lo que escribió, si tiene dos signos o más, se quita dondequiera que
// salga, aunque el campo ya no esté: el vínculo corregido a teclazos vuelve en
// el registro, «Escalera 4 → Escalera 4k?». Un bloque que es entero suyo,
// aunque sea un signo suelto, se salta: un mensaje de un solo «?», ya enviado.
const SIGNOS = ({ propios, enteros }) => {
  const suyos = new Set(enteros);
  const FUERA = 'code, pre, kbd, samp, script, style, textarea, input, select, [contenteditable], svg, [aria-hidden="true"]';
  const enLinea = new Map();
  const esEnLinea = (e) => {
    if (!enLinea.has(e)) enLinea.set(e, getComputedStyle(e).display.startsWith('inline'));
    return enLinea.get(e);
  };
  const porBloque = new Map();
  // Lo de fuera cuenta como una palabra: «pásale `sha256sum`: tiene» no lleva
  // un espacio antes de los dos puntos.
  const vistos = new Set();
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const padre = n.parentElement;
    if (!padre || !n.textContent.trim() || !padre.checkVisibility({ visibilityProperty: true })) continue;
    const fuera = padre.closest(FUERA);
    if (fuera && vistos.has(fuera)) continue;
    if (fuera) vistos.add(fuera);
    let bloque = fuera ?? padre;
    while (bloque.parentElement && bloque !== document.body && esEnLinea(bloque)) bloque = bloque.parentElement;
    porBloque.set(bloque, (porBloque.get(bloque) ?? '') + (fuera ? 'x' : n.textContent));
  }
  // Y lo que sigue escrito en un campo, aunque no sea entero de la lista: «x»
  // con un «?» pulsado después vuelve en el aviso como «x?».
  const escritos = window.__sondaEscritos().filter((v) => v.length >= 2);
  const quitar = [...new Set([...escritos, ...enteros.filter((v) => v.length >= 2), ...propios])].sort((a, b) => b.length - a.length);
  const fallas = [];
  for (const crudo of porBloque.values()) {
    const plano = crudo.replace(/\s+/g, ' ').trim();
    if (suyos.has(plano)) continue;
    const t = quitar.reduce((t, p) => t.split(p).join('x'), plano);
    const cita = (i) => `«…${t.slice(Math.max(0, i - 50), i + 20)}…»`;
    // Una pregunta o exclamación, desde el último punto o signo de cierre: un
    // «?» pegado a lo que sigue es de una dirección («#/auditoria?censo=12»), y
    // entre comillas, el nombre de la tecla.
    for (const [cierra, abre] of [['?', '¿'], ['!', '¡']]) {
      for (let i = t.indexOf(cierra); i >= 0; i = t.indexOf(cierra, i + 1)) {
        if (/[^\s»)”.,;:?!…]/.test(t[i + 1] ?? ' ') || (t[i - 1] === '«' && t[i + 1] === '»')) continue;
        const desde = Math.max(t.lastIndexOf('.', i - 1), t.lastIndexOf(cierra, i - 1), t.lastIndexOf(cierra === '?' ? '!' : '?', i - 1));
        if (!t.slice(desde + 1, i).includes(abre)) { fallas.push(`«${cierra}» sin «${abre}»: ${cita(i)}`); break; }
      }
    }
    const abiertas = (t.match(/«/g) ?? []).length, cerradas = (t.match(/»/g) ?? []).length;
    if (abiertas !== cerradas) fallas.push(`comillas sin pareja (${abiertas} « y ${cerradas} »): ${cita(t.indexOf(abiertas > cerradas ? '«' : '»'))}`);
    for (const [re, que] of [[/\s[,.;:](?=\s|$)/, 'espacio antes del signo'], [/([,;:])\1|(?<!\.)\.\.(?!\.)/, 'signo repetido'],
                             [/\.\.\./, 'tres puntos en vez de «…»'], [/"/, 'comillas rectas']]) {
      const m = t.match(re);
      if (m) fallas.push(`${que}: ${cita(m.index)}`);
    }
    // Un código personal, de seis cifras, no es una cantidad: no se separa.
    const cifra = [...t.matchAll(/(?<![\d.,\w-])\d{5,}(?![\d.,\w-])/g)]
      .find((m) => !/c[óo]digo(?: personal)?[,:]? $/i.test(t.slice(Math.max(0, m.index - 20), m.index)));
    if (cifra) fallas.push(`cifra larga sin separar los millares: ${cita(cifra.index)}`);
  }
  return fallas;
};

// Lo enfocado tras un tabulador: que se vea, en la vista y sin algo fijo o
// pegado encima que lo tape entero (WCAG 2.4.11). Lo que se enfoca sin verse
// (el radio transparente de `app-opciones`) pinta su anillo en lo de al lado.
const TAPADO = () => {
  const e = document.activeElement;
  if (!e || e === document.body || e === document.documentElement) return null;
  const seVe = (x) => !!x && x.getBoundingClientRect().width > 1 && x.checkVisibility({ visibilityProperty: true, opacityProperty: true });
  const pinta = seVe(e) ? e : seVe(e.nextElementSibling) ? e.nextElementSibling : e;
  const nombre = window.__sondaNombre(e);
  const r = pinta.getBoundingClientRect();
  if (r.width < 1 || r.height < 1 || !pinta.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return `foco en algo que no se ve: ${nombre}`;
  const izq = Math.max(0, r.left), arr = Math.max(0, r.top), der = Math.min(innerWidth, r.right), aba = Math.min(innerHeight, r.bottom);
  if (der - izq < 1 || aba - arr < 1) return `foco fuera de la vista: ${nombre}`;
  // Nueve puntos de lo que se ve; cada uno, tapado si encima hay algo fijo o
  // pegado que no es suyo.
  let tapa = null;
  for (const fx of [0.1, 0.5, 0.9]) {
    for (const fy of [0.1, 0.5, 0.9]) {
      const encima = document.elementFromPoint(izq + (der - izq) * fx, arr + (aba - arr) * fy);
      if (!encima || pinta.contains(encima) || encima.contains(pinta)) return null;
      let fijo = encima;
      while (fijo && !['fixed', 'sticky'].includes(getComputedStyle(fijo).position)) fijo = fijo.parentElement;
      if (!fijo || fijo.contains(pinta)) return null;
      tapa = fijo;
    }
  }
  return `foco tapado: ${nombre}, bajo <${tapa.tagName.toLowerCase()}${tapa.classList.length ? '.' + [...tapa.classList].slice(0, 2).join('.') : ''}>`;
};

// ---------------------------------------------------------------------------
// Una pestaña con las variantes que pide la orden: el aparato, el sistema, la
// letra, la red y el procesador (`cpu`, tantas veces más lento). La abren los
// recorridos al azar y el fijo, que después la recargan: `nuevaPagina` deja la
// puerta cargada, y lo de `addInitScript` vale desde la carga siguiente. Con
// ella da cómo reponer la letra del navegador, que un cambio de ventana
// devuelve a la de fábrica, como en `legible`.
async function abrirPestana(navegador, errores, cpu) {
  const page = await nuevaPagina(navegador, errores, {
    ...(TACTIL ? { viewport: { width: 390, height: 844 }, tactil: true } : { viewport: { width: 1400, height: 1000 } }),
    ...(HUSO ? { huso: HUSO } : {}), ...(FECHA ? { fecha: FECHA } : {}), ...(DENSIDAD ? { densidad: DENSIDAD } : {}) });
  if (SIN_ALMACEN) await page.addInitScript(sinAlmacen);
  if (ESPACIADO) await page.addInitScript(ESPACIAR, HOJA_DEL_ESPACIADO);
  if (OSCURO || SIN_MOVIMIENTO || CONTRASTE || FORZADOS) {
    await page.emulateMedia({ ...(OSCURO ? { colorScheme: 'dark' } : {}), ...(SIN_MOVIMIENTO ? { reducedMotion: 'reduce' } : {}), ...(CONTRASTE ? { contrast: 'more' } : {}),
      ...(FORZADOS ? { forcedColors: 'active' } : {}) });
  }
  if (LETRA !== 'normal') await letraDeLaCasa(page, LETRA, { recargar: false });
  if (LATENCIA || cpu > 1) {
    const cdp = await page.context().newCDPSession(page);
    if (LATENCIA) {
      await cdp.send('Network.enable');
      await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: LATENCIA, downloadThroughput: -1, uploadThroughput: -1 });
    }
    if (cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  }
  const ponerLetra = LETRA_NAVEGADOR ? await letraDelNavegador(page, LETRA_NAVEGADOR) : null;
  return { page, ponerLetraDelNavegador: async () => { await ponerLetra?.().catch(() => {}); } };
}

// ---------------------------------------------------------------------------
// Un recorrido: un rol, una fase y su semilla.
async function recorrer(navegador, { rol, fase, etiqueta, semilla }) {
  const z = azar(semilla);
  const VISITANTE = rol === 'Visitante';
  const errores = [];
  const hallazgos = [];
  const diario = [];
  // Los pasos dados en cada pantalla, por su camino («manual/gestor»): lo que
  // un barrido no pisa, no lo mira.
  const pantallas = {};
  // Cada hallazgo, una vez por recorrido, aunque se repita en otros pasos: lo
  // dice `clave`, sin lo que varía de un paso a otro.
  const apuntar = (paso, accion, ruta, clave, texto = clave) => {
    if (hallazgos.some((h) => h.clave === clave)) return;
    hallazgos.push({ clave, texto: `paso ${paso} [${accion}] ${ruta} ${texto}` });
  };
  const { page, ponerLetraDelNavegador } = await abrirPestana(navegador, errores, CPU);
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: DEMO });
  page.on('dialog', (d) => {
    // Sin almacén, salir con algo hecho pide confirmación, porque se perdería.
    // Es lo que debe hacer, y se acepta.
    if (SIN_ALMACEN && d.type() === 'beforeunload') return void d.accept().catch(() => {});
    hallazgos.push({ clave: 'diálogo nativo', texto: `diálogo nativo (${d.type()}): ${d.message()}` });
    d.dismiss().catch(() => {});
  });
  page.context().on('page', (otra) => { if (otra !== page) otra.close().catch(() => {}); });
  // «Seguir una sesión guardada» abre el selector de ficheros. Sin atenderlo,
  // Chromium intenta abrir el diálogo, y en una ventana menor de 400 × 300 lo
  // suprime con un aviso de consola que se apuntaría como hallazgo: un falso
  // positivo de la sonda. Se atiende sin elegir nada, como quien lo cancela, y
  // lo dice el diario.
  let selectorDeFicheros = false;
  page.on('filechooser', () => { selectorDeFicheros = true; });
  // Un documento nuevo en camino, el que pide la propia página: la recarga de
  // «Sí, reiniciar» o la de cargar una sesión. Hasta que llega, lo que se mire
  // es del que se va o de uno sin montar (con `--latencia`), así que cada paso
  // lo espera antes de mirar (`esperarAlDocumento`).
  let documentoEnCamino = false;
  const delDocumento = (r) => r.isNavigationRequest() && r.frame() === page.mainFrame();
  page.on('request', (r) => { if (delDocumento(r)) documentoEnCamino = true; });
  page.on('requestfailed', (r) => { if (delDocumento(r)) documentoEnCamino = false; });
  page.on('download', () => { documentoEnCamino = false; });
  page.on('load', () => { documentoEnCamino = false; });
  const esperarAlDocumento = async () => {
    if (documentoEnCamino) await page.waitForEvent('load', { timeout: 30_000 }).catch(() => { documentoEnCamino = false; });
  };
  // Imprimir abriría el diálogo del sistema, que nadie cierra.
  await page.addInitScript(() => { window.print = () => {}; });
  if (DORMIR) await page.addInitScript({ content: `(${DORMIBLE})(${correrFecha})` });
  // Dónde está lo que se nombra, si no es en el contenido de la pantalla: en
  // una ventana, la hoja del día, la barra o la navegación de abajo. Un «Por
  // qué» o un «Cerrar» se repiten, y sin esto el de la hoja se tomaría por el
  // de la sala.
  //
  // Y cómo se nombra, igual en todo lo que se apunta: la etiqueta y lo que
  // dice (su nombre si lo lleva, su texto o lo que pide el campo), en un
  // renglón y corto, con dónde está. Y lo escrito en los campos de texto (solo
  // en los de texto: el «on» de una casilla o la cifra de un campo de cifras
  // también salen en lo que se lee).
  await page.addInitScript(() => {
    window.__sondaDonde = (e) => {
      const r = e?.closest?.('dialog, [role="dialog"]') ?? (e?.closest?.('main') ? null : e?.closest?.('aside, nav, header, footer'));
      if (!r || r === e) return '';
      const titulo = r.getAttribute('aria-labelledby')?.split(/\s+/)[0];
      const n = (r.getAttribute('aria-label') || (titulo && document.getElementById(titulo)?.textContent) || '').trim().replace(/\s+/g, ' ').slice(0, 30);
      return ` en ${r.tagName.toLowerCase()}${n ? ` «${n}»` : ''}`;
    };
    window.__sondaNombre = (e) => !e?.tagName ? 'algo que ya no está'
      : `<${e.tagName.toLowerCase()}> «${(e.getAttribute('aria-label') || e.textContent || e.getAttribute('placeholder') || '').trim().replace(/\s+/g, ' ').slice(0, 40)}»${window.__sondaDonde(e)}`;
    window.__sondaEscritos = () => [...document.querySelectorAll('textarea, input:is([type="text"], [type="search"], [type="email"], [type="url"], [type="tel"], :not([type]))')]
      .map((e) => e.value.replace(/\s+/g, ' ').trim()).filter(Boolean);
    // Lo que el recorrido no pulsa, ni con el ratón ni con el teclado: salir
    // acabaría el paseo, y lo de fuera se abre en otra pestaña (o en el
    // correo), donde lo que falle ya no es de la DEMO.
    window.__sondaVedado = (e) => /Cerrar sesión/.test((e.textContent || e.getAttribute('aria-label') || e.getAttribute('placeholder') || '').trim().replace(/\s+/g, ' ').slice(0, 50))
      || e.tagName === 'A' && (e.target === '_blank' || /^(https?:|mailto:|tel:)/.test(e.getAttribute('href')) && !e.href.startsWith(location.origin));
  });
  // Con las teclas, lo mismo: Intro pulsa lo enfocado, y Espacio también,
  // salvo un enlace. Si es algo vedado, en su lugar, el tabulador.
  const sinPulsarLoVedado = async (tecla) => ['Enter', 'Space'].includes(tecla) && await page.evaluate((tecla) => {
    const e = document.activeElement;
    return !!e && e !== document.body && !!window.__sondaVedado?.(e) && (tecla === 'Enter' || e.tagName !== 'A');
  }, tecla).catch(() => false) ? 'Tab' : tecla;
  // Cada vez que sale el aviso de la raíz, con la hora, que dice de qué paso
  // es. Un aviso repetido se vacía y vuelve 100 ms después
  // (`REPETICION_AVISO`), quizá ya en el paso siguiente, que lo tomaría por
  // suyo: tras «#/inicio/x» o «#/panel-tecnico(aux:x)», el rebote se apuntaría
  // al Intro siguiente. Por eso el repetido cuenta desde que se vació.
  await page.addInitScript(() => {
    window.__sondaAvisos = [];
    let visto = null, ultimo = null, vaciado = 0;
    new MutationObserver(() => {
      const texto = document.querySelector('[data-aviso-navegacion]')?.textContent.trim() || null;
      const ahora = performance.now();
      if (texto && texto !== visto) window.__sondaAvisos.push({ inicio: texto === ultimo && ahora - vaciado < 250 ? vaciado : ahora, texto });
      if (!texto && visto) vaciado = ahora;
      if (texto) ultimo = texto;
      visto = texto;
    }).observe(document, { childList: true, subtree: true, characterData: true });
  });
  // Un diálogo abierto sin nada enfocado devuelve el foco al cuerpo al
  // cerrarse, que es adonde debe: se le marca al abrirlo.
  await page.addInitScript(() => {
    const abrir = HTMLDialogElement.prototype.showModal;
    HTMLDialogElement.prototype.showModal = function () {
      const a = document.activeElement;
      this.toggleAttribute('data-sonda-desde-el-cuerpo', !a || a === document.body);
      return abrir.call(this);
    };
  });
  // Cada pulsación o tecla que tarda en verse, y los fotogramas largos (de
  // más de 50 ms), desde antes de que arranque la aplicación: con los dos se
  // sabe cuánto tardó la página (`RESPUESTAS`).
  await page.addInitScript((umbral) => {
    window.__sondaRespuestas = [];
    window.__sondaMarcos = [];
    const oir = (que, hacer) => new PerformanceObserver((lista) => { for (const e of lista.getEntries()) hacer(e); }).observe(que);
    // Solo los cincuenta últimos: lo que se mira es del paso.
    const apuntarEn = (lista, x) => { lista.push(x); lista.splice(0, Math.max(0, lista.length - 50)); };
    oir({ type: 'long-animation-frame' }, (m) => {
      const mayor = [...m.scripts].sort((x, y) => y.duration - x.duration)[0];
      const fichero = mayor?.sourceURL?.split(/[?#]/)[0].split('/').pop();
      const quien = mayor && `${mayor.invoker}${mayor.sourceFunctionName ? ` / ${mayor.sourceFunctionName}` : ''}${fichero ? ` en ${fichero}` : ''}`.slice(0, 80);
      apuntarEn(window.__sondaMarcos, [m.startTime, m.startTime + m.duration,
        Math.round(m.scripts.reduce((t, x) => t + x.duration, 0)),
        m.styleAndLayoutStart ? Math.round(m.startTime + m.duration - m.styleAndLayoutStart) : 0, quien]);
    });
    oir({ type: 'event', durationThreshold: umbral }, (e) => {
      if (e.interactionId) window.__sondaRespuestas.push({ tipo: e.name, inicio: e.startTime, atendida: e.processingEnd, nombre: window.__sondaNombre(e.target), gesto: e.interactionId });
    });
    // Lo que se mueve en la vista sin un gesto que lo explique (CLS): el
    // navegador no cuenta lo que se mueve en el medio segundo que sigue a una
    // pulsación o una tecla. Tampoco cuenta aquí lo que se mueve hasta que se
    // pinta la respuesta a un gesto (`__sondaGestos`): con `ng serve` y tres
    // recorridos a la vez, a veces pasa del medio segundo. De cada salto, lo
    // que más se movió.
    window.__sondaGestos = [];
    oir({ type: 'event', durationThreshold: 16 }, (e) => { if (e.interactionId) apuntarEn(window.__sondaGestos, [e.startTime, e.startTime + e.duration]); });
    window.__sondaSaltos = [];
    oir({ type: 'layout-shift' }, (e) => {
      if (e.hadRecentInput) return;
      const fuentes = (e.sources ?? []).map((f) => ({
        quien: window.__sondaNombre(f.node?.nodeType === 1 ? f.node : f.node?.parentElement),
        dy: Math.round(f.currentRect.y - f.previousRect.y), dx: Math.round(f.currentRect.x - f.previousRect.x),
        area: f.previousRect.width * f.previousRect.height
      })).sort((a, b) => b.area - a.area);
      window.__sondaSaltos.push({ inicio: e.startTime, valor: e.value, fuente: fuentes[0] });
    });
  }, Math.max(16, LENTA));
  // Sin recargar, nada de lo de `addInitScript` contaría hasta la primera
  // recarga del paseo (`abrirPestana`).
  await page.reload({ waitUntil: 'networkidle' });
  // Una respuesta se sabe un fotograma después, a veces ya en el paso
  // siguiente: se apunta al paso en que empezó, por el reloj de la página. Cada
  // paso marca cuándo empieza, y el que estrena documento (al recargar o al
  // volver a entrar) marca que lo de este es suyo desde el principio.
  const marcas = [];
  // Lo que suman los saltos de cada paso, que pueden leerse en dos veces.
  const saltosPorPaso = new Map();
  const marcar = async (paso, etiqueta) => {
    const r = await page.evaluate(RELOJ).catch(() => null);
    if (r) marcas.push({ paso, etiqueta, origen: r.origen, t: r.t });
  };
  const seguirDocumento = async (paso) => {
    const r = await page.evaluate(RELOJ).catch(() => null);
    if (r && r.origen !== marcas.at(-1)?.origen) marcas.push({ paso, origen: r.origen, t: 0 });
  };
  const deQuePaso = (r, paso, accion) => {
    const m = marcas.findLast((m) => m.origen === r.origen && m.t <= r.inicio);
    return m ? [m.paso, m.etiqueta ?? diario[m.paso] ?? accion] : [paso, accion];
  };
  // Quien llega sin sesión empieza en la portada, y vuelve a ella si se sale
  // de la DEMO.
  const aLaPortada = async () => {
    await page.goto(DEMO + '/#/', { waitUntil: 'networkidle' });
    await page.locator('app-portada h1').first().waitFor({ timeout: 10_000 });
  };
  // Para volver a entrar, la puerta ha de enseñar los roles:
  //   - El acceso recuerda su paso: si la sonda dejó otro rol elegido, o el
  //     alta a medias, se ven sus fases o su formulario. Se vuelve atrás por
  //     sus propios botones; si no, `entrar` esperaría medio minuto a un botón
  //     que no está.
  //   - Una ventana abierta sigue abierta al cambiar de pantalla debajo y deja
  //     inerte la puerta: se cierra con Escape, como haría cualquiera.
  //   - Con el día de la DEMO movido, la fase de partida puede haber pasado: se
  //     entra por la primera que ofrezca la puerta. Quien participa entra por
  //     la casa del comicio que esté en esa fase, que puede ser otra; si esa
  //     casa no admite altas y no tiene cuenta en ella, la puerta se le cierra
  //     con razón, y se prueba la fase siguiente.
  // Si aun así no entra, se apunta: si no, cada paso en la puerta perdería
  // medio minuto en intentarlo.
  const volverAEntrar = async (paso) => {
    if (VISITANTE) {
      await aLaPortada();
      return 'volver a la portada';
    }
    await page.goto(DEMO + '/#/login', { waitUntil: 'networkidle' });
    for (let i = 0; i < 3 && await page.locator('dialog[open]').count().catch(() => 0); i++) await page.keyboard.press('Escape');
    // Cada vuelta atrás, cuando la anterior ya ha cambiado la pantalla: si no,
    // «Volver a los roles» aún no está y `entrar` buscaría los roles entre las
    // fases.
    for (const atras of ['Volver a las fases', 'Volver a los roles']) {
      const boton = page.getByRole('button', { name: atras });
      if (await boton.isVisible().catch(() => false)) {
        await boton.click({ timeout: 5000 }).catch(() => {});
        await boton.waitFor({ state: 'hidden', timeout: 5000 }).catch(() => {});
      }
    }
    let suya = fase;
    if (fase && await page.getByRole('button', { name: new RegExp('^' + rol) }).click({ timeout: 5000 }).then(() => true, () => false)) {
      await page.locator('app-fases button').first().waitFor({ timeout: 5000 }).catch(() => {});
      const ofrecidas = [];
      for (const f of FASES) if (await page.getByRole('button', { name: new RegExp(`^${f}$`) }).count()) ofrecidas.push(f);
      const candidatas = ofrecidas.includes(fase) ? [fase, ...ofrecidas.filter((f) => f !== fase)] : ofrecidas;
      suya = candidatas[0] ?? fase;
      if (rol === 'Participante') {
        const cerrada = page.getByText(/^Esta organización (ya|aún) no admite altas$/);
        const abierta = page.locator('#clave-de-alta').or(page.getByRole('button', { name: /Crear cuenta|Retomar mi cuenta|Entrar en mi cuenta/ }));
        for (const f of candidatas) {
          suya = f;
          await page.getByRole('button', { name: new RegExp(`^${f}$`) }).click({ timeout: 5000 }).catch(() => {});
          await abierta.or(cerrada).first().waitFor({ timeout: 5000 }).catch(() => {});
          const sinAltas = await cerrada.isVisible().catch(() => false);
          await page.getByRole('button', { name: 'Volver a las fases' }).click({ timeout: 5000 }).catch(() => {});
          if (!sinAltas) break;
        }
      }
      await page.getByRole('button', { name: 'Volver a los roles' }).click({ timeout: 5000 }).catch(() => {});
    }
    await entrar(page, rol, suya).catch((e) => apuntar(paso, 'volver a entrar', '#/login', 'no vuelve a entrar',
      `no vuelve a entrar como ${rol}${suya ? ` en ${suya}` : ''}: ${e.message.split('\n')[0]}`));
    return suya === fase ? 'volver a entrar' : `volver a entrar en ${suya}`;
  };
  // Tras pulsar lo marcado con `data-sonda-pulsado`: si se ha ido y el foco ha
  // caído al cuerpo, quien navega con el teclado vuelve a empezar desde arriba.
  // Se da casi un segundo a que la pantalla lo lleve a su sitio.
  const vigilarFoco = async (paso, accion, que) => {
    let perdido = false;
    for (let i = 0; i < 6; i++) {
      await page.waitForTimeout(150);
      perdido = await page.evaluate(() => {
        // Sin la marca de la pulsación, es otro documento (una recarga, como
        // la de «Sí, reiniciar»), que empieza con el foco al principio.
        if (window.__sondaDesdeElCuerpo !== false) return false;
        const e = document.querySelector('[data-sonda-pulsado]');
        const ido = !e || !e.isConnected || !e.checkVisibility({ visibilityProperty: true });
        return ido && (document.activeElement === document.body || document.activeElement === null);
      }).catch(() => false);
      if (!perdido) break;
    }
    if (perdido) apuntar(paso, accion, new URL(page.url()).hash, `foco al cuerpo tras ${que}, que se va`);
    await page.evaluate(DESMARCAR).catch(() => {});
  };
  // Lo enfocado tras una tecla o «atrás», a la vista y sin tapar. Tras el
  // tabulador lo trae el navegador; tras Intro, Espacio, Escape o «atrás», la
  // aplicación, que a veces lo deja donde estaba mientras la página cambia
  // alrededor (al deshacer un filtro desde una fila lejana, a miles de
  // píxeles), y el navegador, que al cerrar un diálogo lo devuelve sin traerlo
  // a la vista. Lo que no se veía antes de la tecla (`seVeia`) y sigue enfocado
  // no cuenta. Se espera a que acabe el desplazamiento, y lo que no se ve se
  // mira otra vez con la pantalla asentada: la que llega tarde (`--latencia`)
  // enfoca su título un fotograma antes de empezar a encenderse.
  const mirarElFoco = async (paso, accion, seVeia = true, anilloEntero = true) => {
    const ver = (...mirada) => page.evaluate(...mirada).catch(() => null);
    const dosVeces = async (...mirada) => {
      if (!(await ver(...mirada))?.length) return [];
      await ver(ASENTADA);
      await ver(QUIETO);
      return await ver(...mirada) ?? [];
    };
    const sigueEnfocado = () => ver(() => document.activeElement === window.__sondaAntes);
    await ver(QUIETO);
    const tapado = await dosVeces(TAPADO);
    if (tapado.length && !seVeia && await sigueEnfocado()) return;
    if (tapado.length) return apuntar(paso, accion, new URL(page.url()).hash, tapado);
    // Y su anillo, entero: ni lo recorta una caja ni lo saca de la ventana lo
    // pegado a ella (`anillosRecortados`, como en `accesible`).
    const recortado = await dosVeces(anillosRecortados, { todo: false });
    if (recortado.length && !anilloEntero && await sigueEnfocado()) return;
    if (recortado.length) apuntar(paso, accion, new URL(page.url()).hash, `anillo recortado: ${recortado[0]}`);
    const apagado = await ver(anilloSinContraste);
    if (apagado) apuntar(paso, accion, new URL(page.url()).hash, `anillo sin contraste: ${apagado[0]}`, `anillo sin contraste: ${apagado.join(', ')}`);
  };
  // Una dirección escrita a mano en la barra, torcida (`DESVIOS`). La que no
  // existe lleva a algún sitio y lo dice: el aviso no es un rebote.
  const escribirDireccion = async () => {
    const hash = '/' + z.de(DESVIOS)(z.de(await page.evaluate(RUTAS)), z);
    await page.evaluate(GESTO);
    await page.evaluate((h) => { location.hash = h; }, hash);
    return `dirección «#${hash.slice(0, 40)}»`;
  };

  // Tras el tabulador, el foco sigue el orden del documento (WCAG 2.4.3): Tab
  // lo lleva a algo que va detrás de lo que lo tenía, y Mayúsculas+Tab,
  // delante. Sin tabindex positivo ni trampas propias, el navegador solo da la
  // vuelta desde el final: al principio, pasando por fuera de la página (el
  // cuerpo), o, en un diálogo modal, a su primer control, o al diálogo mismo si
  // no cabe y se desplaza. El final es el último control o lo que va tras él.
  // Un diálogo se abre con el foco en su título (`tabindex="-1"`), delante de
  // sus controles, y Mayúsculas+Tab desde ahí da la vuelta al último. El foco
  // tampoco se mueve si la tecla cierra la lista abierta de un desplegable.
  // Cualquier otro salto lo ha dado un guion que movió el foco, o lo enfocado,
  // mientras se tabulaba.
  const mirarElOrden = async (paso, accion, atras) => {
    const salto = await page.evaluate((atras) => {
      const antes = window.__sondaAntes, ahora = document.activeElement;
      if (!antes?.isConnected || !ahora || ahora === document.body || ahora === document.documentElement) return null;
      const ambito = ahora.closest('dialog:modal') ?? document;
      const tabulables = [...ambito.querySelectorAll('a[href], button, input, select, textarea, summary, iframe, [tabindex], [contenteditable]')]
        .filter((e) => e.tabIndex >= 0 && !e.matches(':disabled, [type=hidden]') && !e.closest('[inert]') && e.checkVisibility({ visibilityProperty: true }));
      const [primero, ultimo] = atras ? [tabulables.at(-1), tabulables[0]] : [tabulables[0], tabulables.at(-1)];
      const sentido = atras ? Node.DOCUMENT_POSITION_PRECEDING : Node.DOCUMENT_POSITION_FOLLOWING;
      // Si entre lo que tenía el foco y el borde del ámbito, en el sentido del
      // tabulador, no queda ningún control, lo que toca es la vuelta.
      const enElBorde = ambito.contains(antes) && !tabulables.some((e) => e !== antes && antes.compareDocumentPosition(e) & sentido);
      // Desde el diálogo mismo, que va delante de lo suyo, Mayúsculas+Tab da
      // la vuelta a su último control.
      if (ahora === ambito || (ahora === primero && (antes === ultimo || antes === ambito || enElBorde))) return null;
      if (ahora === antes && window.__sondaAbierto) return null;
      const nombre = window.__sondaNombre;
      if (ahora === antes) return `el tabulador no mueve el foco de ${nombre(antes)}`;
      const sigue = antes.compareDocumentPosition(ahora) & sentido;
      return sigue ? null : `${atras ? 'Mayúsculas+Tab' : 'Tab'} lleva el foco ${atras ? 'adelante' : 'atrás'}, de ${nombre(antes)} a ${nombre(ahora)}`;
    }, atras).catch(() => null);
    if (salto) apuntar(paso, accion, new URL(page.url()).hash, salto);
  };
  try {
    await marcar(0, 'entrar');
    if (VISITANTE) await aLaPortada(); else await entrar(page, rol, fase);
    // La cuenta de la DEMO nace sin activar, y el azar casi nunca da con los
    // dos botones que la activan. Con una semilla impar se activa antes de
    // empezar, y el paseo llega al duelo y al editor; con una par, ve lo que
    // enseñan las salas a quien aún no la activó.
    if (rol === 'Participante' && SEMILLA % 2) await activarCuenta(page);
  } catch (e) {
    await page.close().catch(() => {});
    return { etiqueta, semilla, hallazgos: [{ clave: 'no entra', texto: `no entra: ${e.message.split('\n')[0]}` }], diario, pantallas };
  }
  for (const p of await page.evaluate(() => (window.ng?.getComponent(document.querySelector('app-root'))?.enrutador?.config ?? [])
    .filter((x) => !x.redirectTo).map((x) => x.path).filter((p) => typeof p === 'string')).catch(() => [])) ENRUTADOR.add(p);
  let vistos = 0;
  // Lo que ha habido escrito en los campos tras cada paso, aunque luego se
  // vaya: un mensaje de un solo «?», enviado, vuelve entero en «Enviados»
  // (ver `SIGNOS`).
  const escritosDeLaSonda = new Set();
  for (let paso = 0; paso < PASOS; paso++) {
    let accion = '';
    // Otro ancho de ventana, y la letra del navegador otra vez: un cambio de
    // ventana la devuelve a la de fábrica.
    const cambiarDeAncho = async () => {
      const [w, h] = z.de(ANCHOS);
      accion = `ancho ${w}×${h}`;
      await page.setViewportSize({ width: w, height: h });
      await ponerLetraDelNavegador();
    };
    await marcar(paso);
    try {
      // Fuera de la DEMO (atrás desde la primera pantalla) o de vuelta en la
      // puerta (un olvido, una baja), se vuelve a entrar.
      const dentro = page.url().startsWith(DEMO);
      if (!dentro || (!VISITANTE && new URL(page.url()).hash.startsWith('#/login') && z.r() < 0.5)) {
        accion = 'volver a entrar';
        accion = await volverAEntrar(paso);
        diario[paso] = accion;
        await seguirDocumento(paso);
        continue;
      }
      const dado = z.r();
      if (DORMIR && dado < 0.02) {
        const [cuanto, ms] = z.de(SUENOS);
        accion = `dormir ${cuanto}`;
        await page.evaluate((ms) => window.__sondaDormir(ms), ms).catch(() => {});
        await page.waitForTimeout(1200);
      } else if (TECLADO && dado >= 0.96) {
        // Sin ratón también se vuelve atrás, se escribe en la barra y se gira el
        // teléfono.
        if (dado >= 0.99) accion = await escribirDireccion();
        else if (dado < 0.97) {
          // Lo enfocado al volver, a la vista como tras Intro: la pantalla vuelve
          // a la altura en que se dejó, con su título arriba.
          accion = 'atrás';
          await page.evaluate(() => { window.__sondaAntes = document.activeElement; }).catch(() => {});
          const seVeia = !(await page.evaluate(TAPADO).catch(() => 'no se sabe'));
          await page.evaluate(GESTO).catch(() => {});
          await page.goBack({ timeout: 5000 }).catch(() => {});
          await mirarElFoco(paso, accion, seVeia);
        } else {
          await cambiarDeAncho();
        }
      } else if (TECLADO) {
        // Sin ratón: casi siempre el tabulador; a veces hacia atrás, Intro,
        // espacio, Escape o una flecha; en un campo de texto, a veces se escribe.
        const elegida = dado < 0.66 ? 'Tab' : dado < 0.76 ? 'Shift+Tab' : dado < 0.84 ? 'Enter' : dado < 0.89 ? 'Space'
          : dado < 0.93 ? 'Escape' : z.de(['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End']);
        // Antes, se espera a que acabe el desplazamiento de la tecla anterior:
        // si no, se llevaría fuera de la vista lo que enfoque esta, y eso es
        // cosa del navegador.
        await page.evaluate(QUIETO).catch(() => {});
        const antes = await page.evaluate(() => {
          const e = document.activeElement;
          if (!e || e === document.body) return null;
          e.setAttribute('data-sonda-pulsado', '');
          window.__sondaDesdeElCuerpo = !!e.closest('dialog[data-sonda-desde-el-cuerpo]');
          window.__sondaAntes = e;
          // Con su lista abierta, el tabulador la cierra y no se mueve.
          try { window.__sondaAbierto = e.matches(':open'); } catch { window.__sondaAbierto = false; }
          const texto = e.matches('input, textarea') && !['checkbox', 'radio', 'button', 'submit', 'range'].includes(e.type);
          // Lo que Espacio pulsa; en lo demás, desplaza la página, y lo
          // enfocado se va de la vista porque lo pide quien lee.
          const espacio = e.matches('button, summary, select, input:is([type=checkbox], [type=radio], [type=button], [type=submit], [type=reset], [type=file], [type=color]), :is([role=button], [role=checkbox], [role=switch], [role=radio], [role=tab], [role^=menuitem], [role=option])');
          return { texto, espacio, cifras: e.type === 'number' || /^(numeric|decimal)$/.test(e.inputMode), nombre: window.__sondaNombre(e) };
        });
        const tecla = await sinPulsarLoVedado(elegida);
        // Si ya estaba fuera de la vista (lo desplazó la rueda, Fin o un cambio
        // de ancho), quedarse ahí no es de la tecla. Ni su anillo recortado, si
        // ya lo estaba: al pasar a 844 × 390, el interruptor de la lista de
        // atajos se queda a medias por debajo, e Intro no lo mueve.
        const pulsa = !!antes && ['Enter', 'Space', 'Escape'].includes(tecla);
        const seVeia = pulsa && !(await page.evaluate(TAPADO).catch(() => 'no se sabe'));
        const anilloEntero = !pulsa || !(await page.evaluate(anillosRecortados, { todo: false }).catch(() => [])).length;
        if (antes?.texto && z.r() < 0.4) {
          const t = z.de(antes.cifras ? TEXTOS : PARA_TEXTO);
          const pegando = z.r() < PEGAR;
          accion = `${pegando ? 'pegar' : 'escribir'} «${t.slice(0, 30)}» en ${antes.nombre}`;
          // Sin teclas: `insertText` no da `keydown`, y el navegador no excusa
          // lo que mueve la respuesta (el buscador que acota la tabla). A
          // mano, cada letra es una tecla: cuenta como gesto.
          await page.evaluate(GESTO);
          if (pegando) await pegar(page, t); else await page.keyboard.insertText(t);
          await page.evaluate(DESMARCAR);
        } else {
          accion = `${tecla}${antes ? ' en ' + antes.nombre : ''}`;
          await page.keyboard.press(tecla);
          if (pulsa) {
            await vigilarFoco(paso, accion, `${tecla} en ${antes.nombre}`);
            if (tecla !== 'Space' || antes.espacio) await mirarElFoco(paso, accion, seVeia, anilloEntero);
          } else await page.evaluate(DESMARCAR);
          if (tecla.endsWith('Tab')) {
            if (antes) await mirarElOrden(paso, accion, tecla === 'Shift+Tab');
            await mirarElFoco(paso, accion);
          }
        }
      } else if (dado < 0.62) {
        const lista = await page.evaluate(CANDIDATOS);
        if (!lista.length) { accion = 'Escape, sin nada que pulsar'; await page.keyboard.press('Escape'); diario[paso] = accion; continue; }
        // Un enlace a una pantalla que el recorrido aún no ha pisado sale más a
        // menudo, para que cada uno vea más. El botón principal (enviar,
        // firmar, guardar, confirmar), que entre las filas de una tabla larga
        // casi nunca saldría, se elige una vez de cada cuatro o cinco, para ver
        // más de lo que sigue a un acto.
        const nuevas = lista.filter((x) => x.camino !== null && !(x.camino in pantallas));
        const primarios = lista.filter((x) => x.primario);
        const c = primarios.length && z.r() < 0.2 ? z.de(primarios) : nuevas.length && z.r() < 0.3 ? z.de(nuevas) : z.de(lista);
        const loc = page.locator(`[data-sonda="${c.i}"]`);
        if (CAMPOS_DE_TEXTO.includes(c.tipo)) {
          const t = z.de(c.cifras ? TEXTOS : PARA_TEXTO);
          // Una fecha o una hora no se pegan: se eligen por partes.
          const pegando = z.r() < PEGAR && !/^(date|time|datetime-local)$/.test(c.tipo);
          accion = `${pegando ? 'pegar' : 'escribir'} «${t.slice(0, 30)}» en ${c.tipo} «${c.texto}»${c.donde}`;
          await page.evaluate(GESTO);
          if (pegando) {
            // Sobre lo que hubiera, como `fill`: se marca todo y se pega encima.
            await loc.focus({ timeout: 2000 }).catch(() => {});
            await page.keyboard.press('ControlOrMeta+A');
            await pegar(page, t);
          } else await loc.fill(t, { timeout: 2000 }).catch(() => loc.click({ timeout: 1500 }).catch(() => {}));
          if (z.r() < 0.4) await page.keyboard.press('Enter');
        } else if (c.tipo === 'select') {
          const n = await loc.evaluate((e) => e.options?.length ?? 0, undefined, { timeout: 2000 }).catch(() => 0);
          const k = z.entre(0, Math.max(0, n - 1));
          accion = `elegir la opción ${k} de «${c.texto}»`;
          await page.evaluate(GESTO);
          await loc.selectOption({ index: k }, { timeout: 2000 }).catch(() => {});
        } else if (c.tipo === 'range') {
          accion = `deslizar «${c.texto}»`;
          await loc.focus({ timeout: 2000 }).catch(() => {});
          await page.keyboard.press(z.de(['ArrowRight', 'End', 'ArrowLeft', 'Home']));
        } else if (z.r() < 0.1) {
          accion = `arrastrar ${c.tipo} «${c.texto}»`;
          const caja = await loc.boundingBox({ timeout: 2000 }).catch(() => null);
          if (caja) {
            await page.mouse.move(caja.x + 5, caja.y + caja.height / 2);
            await page.mouse.down();
            await page.mouse.move(caja.x + caja.width * z.r() * 1.5 + 5, caja.y + caja.height / 2, { steps: 8 });
            await page.mouse.up();
          }
        } else {
          accion = `${TACTIL ? 'toque' : 'clic'} en ${c.tipo} «${c.texto}»${c.donde}`;
          const enfocable = await page.evaluate((i) => {
            const e = document.querySelector(`[data-sonda="${i}"]`);
            if (!e) return false;
            e.setAttribute('data-sonda-pulsado', '');
            window.__sondaDesdeElCuerpo = !!e.closest('dialog[data-sonda-desde-el-cuerpo]');
            return e.matches('button, a[href], input, select, textarea, summary, [tabindex]:not([tabindex="-1"])');
          }, c.i);
          // Lo que no se deja pulsar casi siempre está debajo de algo abierto a
          // propósito (un menú, la hoja del día, un diálogo): no se apunta.
          const pulsado = await (TACTIL ? loc.tap({ timeout: 2000 }) : loc.click({ timeout: 2000 })).then(() => true, () => false);
          if (pulsado && enfocable) await vigilarFoco(paso, accion, `pulsar ${c.tipo} «${c.texto}»`);
          else await page.evaluate(DESMARCAR);
        }
      } else if (dado < 0.85) {
        const t = await sinPulsarLoVedado(z.de(TECLAS));
        accion = `tecla ${t}`;
        await page.keyboard.press(t);
      } else if (dado < 0.9) {
        accion = 'atrás';
        await page.evaluate(GESTO).catch(() => {});
        await page.goBack({ timeout: 5000 }).catch(() => {});
      } else if (dado < 0.92) {
        accion = 'adelante';
        await page.evaluate(GESTO).catch(() => {});
        await page.goForward({ timeout: 5000 }).catch(() => {});
      } else if (dado < 0.96) {
        await cambiarDeAncho();
      } else if (dado < 0.97) {
        accion = 'recargar';
        await page.reload({ waitUntil: 'networkidle', timeout: 30_000 }).catch(() => {});
      } else if (dado < 0.98) {
        accion = await escribirDireccion();
      } else {
        accion = 'rueda';
        await page.mouse.wheel(0, z.entre(-800, 1600));
      }
      if (selectorDeFicheros) { accion += ', que abre el selector de ficheros: se cancela'; selectorDeFicheros = false; }
      diario[paso] = accion;
      await esperarAlDocumento();
      await seguirDocumento(paso);
      await page.waitForTimeout(z.entre(30, 260));
      // Atrás desde la primera pantalla sale de la DEMO: ahí no hay nada que mirar.
      if (!page.url().startsWith(DEMO)) continue;
      const ruta = new URL(page.url()).hash;
      const camino = ruta.replace(/^#\/?/, '').split(/[?#]/)[0];
      pantallas[camino] = (pantallas[camino] ?? 0) + 1;
      for (const e of errores.slice(vistos)) apuntar(paso, accion, ruta, e);
      vistos = errores.length;
      // Una pantalla recién montada aún no tiene sus bloques (`@if`, `@for`)
      // hasta que Angular la repasa, antes de pintarla: una sección sin su
      // título, con el `aria-labelledby` sin destino. Lo que sale se mira otra
      // vez con la pantalla asentada, y se apunta lo que queda.
      //
      // También se mira, en la vista, el texto que pisa a otro y el control o
      // la chapa que asoma de su recuadro (`textoQuePisa` y
      // `fueraDeSuRecuadro`, como `ajustes`), y el punto medio que separa: que
      // no abra renglón, no quede fuera de la caja de lo de delante ni se pegue
      // a lo de al lado (`puntosQueSeparan`, como `legible`, que lo mira a
      // cinco anchos y con la letra de siempre).
      const invariantesDe = async () => [...await page.evaluate(INVARIANTES, TEXTO_ROTO.source),
        ...(await page.evaluate(textoQuePisa, { vista: true })).slice(0, 1).map((p) => `texto que pisa a otro: ${p}`),
        ...(await page.evaluate(fueraDeSuRecuadro, { vista: true })).slice(0, 1).map((p) => `control o chapa que asoma de su recuadro: ${p}`),
        ...await page.evaluate(puntosQueSeparan).then((m) => [
          ...m.abren.map((p) => `punto que abre renglón: ${p}`), ...m.fuera.map((p) => `punto fuera de la caja de lo que lo precede: ${p}`),
          ...m.sinAire.map((p) => `punto pegado a lo de al lado: ${p}`), ...m.sinPegar.map((p) => `punto tras un espacio que parte: ${p}`)].slice(0, 1))];
      let invariantes = await invariantesDe();
      let donde = ruta;
      if (invariantes.length) {
        await page.evaluate(ASENTADA).catch(() => {});
        invariantes = await invariantesDe();
        donde = new URL(page.url()).hash;
      }
      for (const f of invariantes) apuntar(paso, accion, donde, f.replace(/\d+px/g, ''), f);
      const escritos = await page.evaluate(() => window.__sondaEscritos());
      for (const v of escritos) escritosDeLaSonda.add(v);
      for (const a of await page.evaluate(AVISOS)) {
        const [suyo, suya] = deQuePaso(a, paso, accion);
        if (PULSAR.test(suya) && REBOTE.test(a.texto)) apuntar(suyo, suya, ruta, `rebota: ${a.texto}`);
      }
      if (LENTA) {
        for (const r of await page.evaluate(RESPUESTAS)) {
          if (r.ms < LENTA) continue;
          const [suyo, suya] = deQuePaso(r, paso, accion);
          apuntar(suyo, suya, ruta, `respuesta lenta a ${r.tipo} en ${r.nombre}`, `respuesta lenta a ${r.tipo} en ${r.nombre}: ${r.ms} ms${r.desglose ? ` (${r.desglose})` : ''}`);
        }
      }
      // Los saltos de un mismo paso se suman, como hace el navegador en una
      // ventana de cinco segundos (CLS); se apunta el paso que pasa de
      // `UMBRAL_SALTO`.
      for (const s of await page.evaluate(SALTOS)) {
        const [suyo, suya] = deQuePaso(s, paso, accion);
        const p = saltosPorPaso.get(suyo) ?? { suya, valor: 0, fuentes: [] };
        p.valor += s.valor;
        if (s.fuente) p.fuentes.push(s.fuente);
        saltosPorPaso.set(suyo, p);
      }
      for (const [suyo, { suya, valor, fuentes }] of saltosPorPaso) {
        if (valor < UMBRAL_SALTO) continue;
        const f = fuentes.sort((a, b) => b.area - a.area)[0];
        const clave = `salto de la maqueta en ${f?.quien ?? 'algo'}`;
        apuntar(suyo, suya, ruta, clave, `${clave}: ${valor.toFixed(3)}${f ? ` (${f.dy ? `${f.dy > 0 ? '+' : ''}${f.dy} px abajo` : ''}${f.dy && f.dx ? ', ' : ''}${f.dx ? `${f.dx > 0 ? '+' : ''}${f.dx} px a la derecha` : ''})` : ''}`);
      }
      if (CADA_AXE && paso % CADA_AXE === CADA_AXE - 1) {
        await page.waitForTimeout(400);
        await page.evaluate(ASENTADA);
        if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ content: AXE });
        // Las reglas de `accesible`; a mitad de paseo, sin lo que asoma bajo lo
        // que flota (`infraccionesDeAxe`).
        for (const { id, impacto, nodos: [n, ...otros] } of await page.evaluate(infraccionesDeAxe, { sinLoQueFlota: true })) {
          if (FORZADOS && id === 'color-contrast') continue;
          const clave = `axe ${id} en ${n.donde}`;
          apuntar(paso, accion, ruta, clave, `${clave} (${impacto}, ${otros.length + 1}): ${n.resumen}${n.cerca ? ` [junto a ${n.cerca}]` : ''}`);
        }
        for (const f of await page.evaluate(SIGNOS, { propios: PROPIOS, enteros: [...escritosDeLaSonda] })) apuntar(paso, accion, ruta, f);
      }
      // En blanco: se le dan tres segundos a lo que tarda en llegar.
      const enBlanco = () => page.evaluate(() => (document.querySelector('main')?.innerText ?? '').trim().length < 5 && !location.hash.startsWith('#/login'));
      if (await enBlanco()) {
        await page.waitForTimeout(3000);
        if (page.url().startsWith(DEMO) && await enBlanco()) apuntar(paso, accion, ruta, 'pantalla en blanco');
      }
    } catch (e) {
      apuntar(paso, accion, '', `excepción de la sonda: ${e.message.split('\n')[0]}`);
      diario[paso] = accion + ' (excepción)';
      if (/closed|Target/.test(e.message)) break;
    }
  }
  await page.close().catch(() => {});
  return { etiqueta, semilla, hallazgos, diario, pantallas };
}

// ---------------------------------------------------------------------------
// El recorrido fijo: votar. Vota `VOTOS` veces como a mano, con la espera de
// treinta segundos adelantada (`atrasarDuelo`) y la barra confirmada desde el
// teclado (`End`), y cada `CADA` votos va al Inicio y vuelve por la navegación
// principal. De cada gesto se lee en la página la duración de sus eventos, como
// mide INP: lo que se atiende en menos de 16 ms no deja medida (es el mínimo
// que da el navegador) y se cuenta como tal.
//
// El procesador va frenado (`--cpu`; si no se da, cuatro veces, como un
// teléfono modesto): en una máquina rápida, todo respondería al instante.
const VOTOS = 12;
const CADA = 3;
const CPU_AL_VOTAR = tiene('cpu') ? CPU : 4;

// Las duraciones de los eventos de cada gesto, apuntadas en la página.
const DURACIONES = () => {
  window.__sondaDuraciones = [];
  new PerformanceObserver((lista) => {
    for (const e of lista.getEntries()) if (e.interactionId) window.__sondaDuraciones.push({ inicio: e.startTime, ms: e.duration });
  }).observe({ type: 'event', durationThreshold: 16, buffered: true });
};

async function votando(navegador, { etiqueta }) {
  const errores = [];
  const hallazgos = [];
  const diario = [];
  const tiempos = { voto: [], pantalla: [] };
  const { page } = await abrirPestana(navegador, errores, CPU_AL_VOTAR);
  await page.addInitScript(DURACIONES);
  await page.reload({ waitUntil: 'networkidle' });
  // Lo que tarda un gesto: se anota la hora, se hace, se espera a lo que trae
  // y a que el navegador entregue sus medidas (llegan tras el pintado). La más
  // larga de sus eventos, o `null` si ninguno llegó a 16 ms.
  const medir = async (gesto, hecho) => {
    const desde = await page.evaluate(() => performance.now());
    await gesto();
    await hecho();
    await page.evaluate(() => new Promise((listo) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(listo, 50)))));
    return page.evaluate((t) => {
      const suyas = window.__sondaDuraciones.filter((e) => e.inicio >= t).map((e) => e.ms);
      window.__sondaDuraciones = [];
      return suyas.length ? Math.max(...suyas) : null;
    }, desde);
  };
  const enLaSala = () => hasta(page, () => document.querySelectorAll('main [data-duelo]').length === 2, undefined, 30_000);
  const ir = (ruta) => page.locator(`nav[aria-label="Principal"] a[href$="#${ruta}"]`).first();
  // En el teléfono, la sala de votación va concentrada, sin los destinos: al
  // Inicio se va por su salida.
  const salida = page.locator('a[data-salida]');
  const alInicio = async () => (await salida.count()) ? salida.first() : ir('/panel');
  try {
    await entrar(page, 'Participante', 'Votación');
    if (!(await activarCuenta(page))) throw new Error('no se pudo activar la cuenta');
    await page.goto(DEMO + '/#/votar');
    await quieto(page);
    await enLaSala();
    for (let k = 1; k <= VOTOS; k++) {
      const antes = await svc(page, (s) => s.actividadPropia().votosDados);
      // Elegido un lado y cumplida la espera, la barra se deja confirmar.
      await atrasarDuelo(page);
      await page.getByRole('button', { name: /^Votar públicamente/ }).first().click();
      await hasta(page, () => document.querySelector('app-barra-confirmar [role=slider]')?.getAttribute('aria-disabled') === null, undefined, 15_000);
      tiempos.voto.push(await medir(() => page.getByRole('slider').first().press('End'), async () => {
        await hastaQueElServicio(page, (s, n) => s.actividadPropia().votosDados === n, antes + 1).catch(() => {});
        await enLaSala();
      }));
      const emitidos = await svc(page, (s) => s.actividadPropia().votosDados);
      diario.push(`voto ${k}: ${emitidos === antes + 1 ? `${tiempos.voto.at(-1) ?? 'menos de 16'} ms` : 'no se emitió'}`);
      if (emitidos !== antes + 1) { hallazgos.push({ clave: 'voto', texto: `el voto ${k} no se emitió al confirmar con la barra` }); break; }
      if (k % CADA === 0 && k < VOTOS) {
        const inicio = await alInicio();
        tiempos.pantalla.push(await medir(() => inicio.click(), () => page.locator('app-inicio-participacion').waitFor()));
        tiempos.pantalla.push(await medir(() => ir('/votar').click(), enLaSala));
        diario.push(`al Inicio y de vuelta: ${tiempos.pantalla.slice(-2).map((ms) => `${ms ?? 'menos de 16'} ms`).join(' y ')}`);
      }
    }
  } catch (e) {
    hallazgos.push({ clave: 'excepción', texto: `excepción del recorrido fijo: ${e.message.split('\n')[0]}` });
  }
  for (const e of errores) hallazgos.push({ clave: e, texto: `consola: ${e}` });
  await page.close().catch(() => {});
  return { etiqueta, semilla: null, hallazgos, diario, pantallas: { votar: VOTOS, panel: Math.floor((VOTOS - 1) / CADA) }, tiempos };
}

// La mediana y la más lenta de unas medidas, en palabras; lo que no llegó a
// 16 ms cuenta como lo más rápido.
const resumenDe = (medidas) => {
  if (!medidas.length) return 'sin medidas';
  const orden = medidas.map((ms) => ms ?? 0).sort((a, b) => a - b);
  const escrita = (ms) => ms ? `${Math.round(ms)} ms` : 'menos de 16 ms';
  return `mediana de ${escrita(orden[Math.floor((orden.length - 1) / 2)])} y la más lenta, ${escrita(orden.at(-1))} (${medidas.length})`;
};

// ---------------------------------------------------------------------------
// Los recorridos, varios a la vez, y el resumen.
const { chromium } = await import('playwright');
await exigirLaAplicacion();
const navegador = await chromium.launch({ executablePath: chromiumDeLaMaquina(chromium) });
console.log(`${cuenta(RECORRIDOS.length, 'recorrido', 'recorridos')} en ${DEMO}, de ${cuenta(PASOS, 'paso', 'pasos')} los que van al azar, semilla ${SEMILLA}${TACTIL ? ', táctil' : TECLADO ? ', sin ratón' : ''}${SIN_ALMACEN ? ', sin almacén' : ''}${OSCURO ? ', en oscuro' : ''}${LETRA !== 'normal' ? `, letra ${LETRA.replace('-', ' ')}` : ''}${LETRA_NAVEGADOR ? `, con la letra del navegador a ${LETRA_NAVEGADOR} px` : ''}${LATENCIA ? `, ${LATENCIA} ms por petición` : ''}${CPU > 1 ? `, con el procesador ${CPU} veces más lento` : ''}${HUSO ? `, en ${HUSO}` : ''}${SIN_MOVIMIENTO ? ', sin movimiento' : ''}${CONTRASTE ? ', con más contraste' : ''}${ESPACIADO ? ', con el texto espaciado' : ''}${FORZADOS ? ', con los colores forzados' : ''}${DENSIDAD ? `, a ${String(DENSIDAD).replace('.', ',')} píxeles por píxel CSS` : ''}${FECHA ? `, desde ${FECHA}` : ''}${DORMIR ? ', con el aparato que se duerme a ratos' : ''}\n`);
const resultados = [];
const hacer = async (recorrido) => {
  const t0 = Date.now();
  const res = recorrido.fijo ? await votando(navegador, recorrido) : await recorrer(navegador, recorrido);
  res.segundos = Math.round((Date.now() - t0) / 1000);
  resultados.push(res);
  const cual = recorrido.fijo ? `recorrido fijo, con el procesador ${CPU_AL_VOTAR > 1 ? `${CPU_AL_VOTAR} veces más lento` : 'sin frenar'}` : `semilla ${res.semilla}`;
  console.log(`${res.etiqueta} (${cual}, ${res.segundos} s): ${res.hallazgos.length || 'sin'} hallazgo${res.hallazgos.length === 1 ? '' : 's'}`);
  if (res.tiempos) {
    console.log(`   confirmar un voto: ${resumenDe(res.tiempos.voto)}`);
    console.log(`   cambiar de pantalla: ${resumenDe(res.tiempos.pantalla)}`);
  }
  for (const h of res.hallazgos) console.log('   ' + h.texto);
};
// Los recorridos al azar, varios a la vez; el fijo, después y solo: lo que mide
// no ha de repartirse el procesador con nadie.
await enParalelo(RECORRIDOS.filter((r) => !r.fijo), A_LA_VEZ, hacer);
for (const r of RECORRIDOS.filter((r) => r.fijo)) await hacer(r);
await navegador.close();
if (DIARIO) {
  writeFileSync(DIARIO, JSON.stringify(resultados.map(({ hallazgos, ...r }) => ({ ...r, hallazgos: hallazgos.map((h) => h.texto) })), null, 1));
  console.log(`\nEl diario de cada recorrido, en ${DIARIO}.`);
}
// Las pantallas pisadas, con sus pasos, y las del enrutador que nadie pisó:
// «manual/:fichero» cuenta con cualquier manual, y la portada es «». Las que
// solo desvían («inicio», «manual», la que no existe) no se pisan nunca.
const pisadas = {};
for (const r of resultados) for (const [c, n] of Object.entries(r.pantallas)) pisadas[c] = (pisadas[c] ?? 0) + n;
const pisa = (patron) => Object.keys(pisadas).some((c) => new RegExp(`^${patron.replace(/:[^/]+/g, '[^/]+')}$`).test(c));
const sinPisar = [...ENRUTADOR].filter((p) => !pisa(p));
const nombre = (c) => '#/' + c;
console.log(`\nPantallas pisadas (pasos): ${Object.entries(pisadas).sort((a, b) => b[1] - a[1]).map(([c, n]) => `${nombre(c)} ${n}`).join(', ')}.`);
if (sinPisar.length) console.log(`Sin pisar: ${sinPisar.map(nombre).join(', ')}.`);
const total = resultados.reduce((n, r) => n + r.hallazgos.length, 0);
console.log(`\n${total ? `${total} hallazgo${total === 1 ? '' : 's'}: sitios donde mirar, no fallos seguros.` : 'Sin hallazgos.'}`);
process.exitCode = total ? 1 : 0;
