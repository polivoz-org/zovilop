// Lo que toda comprobación necesita y ninguna decide. Aquí no se afirma nada:
// cada guion decide lo que afirma, sus esperas y su ventana.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NG } from '../herramientas/construir.mjs';
import { carpetaServible } from '../herramientas/estatico.mjs';
import { CLAVES_DEL_APARATO, LETRAS, temaGuardado } from '../src/components/ui/aparato.ts';
import { ROLES_DEL_SERVICIO } from '../src/services/tipos.ts';
import { ROLES_QUE_COTEJAN } from '../src/services/alta.ts';
import { CLAVE_AVISO_VISTO } from '../src/services/sesion.ts';
import { CARACTERES_AL_NACER, RANGOS_DEL_MARCO } from '../src/services/reglas.ts';
import { actaDelDespliegue, actaDelCotejo, actaDeLaCorreccion, actaDelCodigo, actaDelRol, actaDelRelevo, ACTA_DEL_ALTA, ACTA_DE_LA_ACTIVACION } from '../src/services/actas.ts';
import { lectorDe } from '../src/services/texto.ts';

// Los ficheros de esta carpeta que no son comprobaciones. Los leen el ejecutor,
// para no lanzarlos, y `compila`, para no contarlos.
export const NO_SON_COMPROBACIONES = ['ejecutar.mjs', 'comun.mjs'];

// Las comprobaciones de una carpeta, por orden alfabético: sus `.mjs`, sin los
// que no lo son. Las piden el ejecutor, `compila` y la tabla que escribe
// `npm run documentacion`.
export const comprobacionesDe = (carpeta) =>
  readdirSync(carpeta).filter((f) => f.endsWith('.mjs') && !NO_SON_COMPROBACIONES.includes(f)).sort();

// Si una comprobación abre navegador, por su fuente: si importa
// `abrirNavegador` de aquí. Por la importación y no por el nombre, que
// también sale en `compila`. Lo preguntan el ejecutor, que con
// `--con-navegador` omite las que no lo abren, y `compila`, que exige que el
// trabajo sin navegador las pase todas.
export const abreNavegador = (fuente) =>
  /^import \{[^}]*\babrirNavegador\b[^}]*\} from '\.\/comun\.mjs';$/m.test(fuente);

// El Chromium con el que abrir la aplicación. Manda `ZOVILOP_CHROME`; sin él,
// el primero que esté en disco: el de Playwright, los de su depósito
// (`PLAYWRIGHT_BROWSERS_PATH`), del más reciente al más antiguo por número de
// compilación, y los del sistema. Playwright espera una compilación concreta, y
// en los contenedores es habitual que haya otra. Del depósito se prueban las
// dos formas de carpeta: `chrome-linux64` y, en arm64 o en compilaciones
// antiguas, `chrome-linux`. Lo usan el ejecutor, `abrirNavegador` (también con
// una comprobación suelta), `dialogo` y las herramientas; sin ninguno,
// `undefined`, y Playwright dice cómo instalar el suyo.
export function chromiumDeLaMaquina(chromium, deposito = process.env.PLAYWRIGHT_BROWSERS_PATH) {
  if (process.env.ZOVILOP_CHROME) return process.env.ZOVILOP_CHROME;
  const candidatos = [];
  try { candidatos.push(chromium.executablePath()); } catch { /* sin navegador propio */ }
  if (deposito && existsSync(deposito)) {
    candidatos.push(...readdirSync(deposito)
      .map((d) => ({ d, n: /^chromium-(\d+)$/.exec(d)?.[1] }))
      .filter(({ n }) => n !== undefined)
      .sort((a, b) => Number(b.n) - Number(a.n))
      .flatMap(({ d }) => ['chrome-linux64', 'chrome-linux'].map((forma) => join(deposito, d, forma, 'chrome'))));
  }
  candidatos.push('/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome');
  return candidatos.find((c) => c && existsSync(c));
}

// Un número escrito con letra, en cifras, para las comprobaciones que vigilan
// las cifras en prosa («quedan seis»). Lo que no sabe leer da `undefined`.
export const enCifras = (t) => {
  const texto = (t || '').trim().toLowerCase().replace(/\s+/g, ' ');
  const sinTilde = (x) => x.replace(/[áéíóú]/g, c => 'aeiou'['áéíóú'.indexOf(c)]);
  const UNIDADES = {
    cero: 0, un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5,
    seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12,
    trece: 13, catorce: 14, quince: 15
  };
  const DECENAS = {
    veinte: 20, treinta: 30, cuarenta: 40, cincuenta: 50,
    sesenta: 60, setenta: 70, ochenta: 80, noventa: 90
  };
  if (texto in UNIDADES) return UNIDADES[texto];
  // Del dieciséis al veintinueve van pegados, y algunos con tilde: se parten
  // por el prefijo.
  for (const [prefijo, base] of [['dieci', 10], ['veinti', 20]]) {
    const plano = sinTilde(texto);
    if (!plano.startsWith(prefijo)) continue;
    const resto = UNIDADES[plano.slice(prefijo.length)];
    return resto === undefined ? undefined : base + resto;
  }
  // Las centenas, hasta novecientos noventa y nueve: no hacen falta mayores.
  const CENTENAS = {
    cien: 100, ciento: 100, doscientos: 200, trescientos: 300, cuatrocientos: 400,
    quinientos: 500, seiscientos: 600, setecientos: 700, ochocientos: 800, novecientos: 900
  };
  const [primera, ...resto] = texto.split(' ');
  if (primera in CENTENAS) {
    if (!resto.length) return CENTENAS[primera];
    const bajo = enCifras(resto.join(' '));
    return bajo === undefined ? undefined : CENTENAS[primera] + bajo;
  }

  const [decena, , unidad] = texto.split(' ');   // «cuarenta y nueve»
  if (!(decena in DECENAS)) return undefined;
  if (unidad === undefined) return DECENAS[decena];
  return unidad in UNIDADES ? DECENAS[decena] + UNIDADES[unidad] : undefined;
};

// Las comprobaciones hablan con el servicio por `window.ng`, que Angular instala
// al arrancar. Que la página haya cargado no dice que la aplicación esté en pie:
// sin esperarla, la comprobación se interrumpiría con un «Cannot read
// properties of undefined» ajeno a lo que comprueba.
export const esperarAngular = (page) => page.waitForFunction(() => {
  const raiz = document.querySelector('app-root');
  return !!(raiz && window.ng && window.ng.getComponent(raiz));
}, null, { timeout: 30_000 });

// Atrasar el emparejamiento abierto en vez de esperar treinta segundos por voto.
// No apaga la regla: `votar()` sigue exigiendo `esperaCumplida`; cambia cuándo se
// sirvió el duelo, un dato de su fila y no una opción del servicio. Un reloj
// sustituible en él sí sería una puerta trasera.
//
// Mueve todos los duelos abiertos de quien vota y devuelve cuántos movió. Va
// como fuente porque se ejecuta en el navegador: `svc` lo serializa y `eval` lo
// revive allí.
const ATRASAR_DUELO = function (s, segundos = 31) {
  const libro = s.comicio(s.comicioActivo()).libro;
  const votante = s.miNombre();
  const cerrados = new Set(libro.filter(l => l.tipo === 'voto').map(l => l.duelo));
  const abierto = (l) =>
    l.votante === votante && !cerrados.has(l.duelo) && l.tipo === 'emparejamiento';
  const movidos = libro.filter(abierto).length;
  // Se atrasa lo que mide la espera (`inicioDeLaEspera`): cuándo se sirvió, con
  // el reloj real, o, en una fila sin esa marca, su hora. La hora de la fila no
  // se toca, porque el libro no retrocede: queda ese tiempo por delante del
  // reloj real, y con él, el reloj del comicio (`instanteDe`). Cerca de un
  // cierre, lo que falta se cuenta con el reloj del comicio.
  if (movidos) {
    s.enComicio(s.comicioActivo(), _c => ({ ..._c, libro: libro.map(l => !abierto(l) ? l
      : l.escrita !== undefined ? { ...l, escrita: l.escrita - segundos * 1000 }
      : { ...l, fechada: l.fechada - segundos * 1000 }) }));
  }
  return movidos;
};

// Lo mismo para la espera de la firma: atrasa la apertura de la sala de
// publicación, o la abre ya atrasada si no se pasó por `/#/publicar`. Devuelve
// si estaba abierta.
const ATRASAR_FIRMA = function (s, segundos = 301) {
  const yo = s.miNombre();
  const abierta = s.comicio(s.comicioActivo()).salasDeFirma[yo];
  const movida = (abierta === undefined ? Date.now() : abierta) - segundos * 1000;
  s.enComicio(s.comicioActivo(), _c => ({ ..._c, salasDeFirma: { ..._c.salasDeFirma, [yo]: movida } }));
  return abierta !== undefined;
};

// Y el olvido de otra persona de la casa: se ejerce con su sesión, como
// Participante, y la cierra; se vuelve a la de antes, que sigue leyendo la
// casa. Devuelve si se ejerció.
const OLVIDAR_COMO = function (s, quien) {
  const previa = s._sesion();
  s._sesion.set({ ...previa, nombre: quien, puesto: 'Participante' });
  const hecho = s.ejercerElOlvido() === 'ok';
  s._sesion.set(previa);
  return hecho;
};

// El servicio, preguntado a `app-root`, montado en todas las rutas: `fn` lo
// recibe con los datos de Node, si los hay, y detrás los tres ayudantes de
// arriba: `(s, atrasarDuelo, atrasarSala, olvidarComo)`.
const conElServicio = async (page, fn, datos) => {
  await esperarAngular(page);
  return page.evaluate(([f, d, ayudantes]) => {
    const s = window.ng.getComponent(document.querySelector('app-root')).servicio;
    return eval('(' + f + ')')(s, ...d, ...ayudantes.map((a) => eval('(' + a + ')')));
  }, [fn.toString(), datos, [ATRASAR_DUELO, ATRASAR_FIRMA, OLVIDAR_COMO].map(String)]);
};
export const svc = (page, fn) => conElServicio(page, fn, []);

// `svc` con un dato de Node, que viaja serializado (un texto, una cifra, un
// objeto plano): `fn` recibe el servicio y el dato, como en
// `hastaQueElServicio`, y detrás los tres ayudantes.
export const svcCon = (page, fn, dato) => conElServicio(page, fn, [dato]);

// Atrasar el duelo fuera de un `svc`, para las que votan por pantalla: sirven
// el duelo, lo atrasan y arrastran la barra sin esperar.
export const atrasarDuelo = (page, segundos = 31) =>
  svc(page, new Function('s', 'atrasar', `return atrasar(s, ${Number(segundos)});`));

// Votar como desde la sala hasta el techo, sin esperar: pedir el duelo,
// atrasarlo y votarlo mientras quede techo. Da lo emitido y el techo.
export const agotarElTecho = (page) => svc(page, (s, atrasar) => {
  for (let k = 0; k < 200 && s.actividadPropia().votosDados < s.limiteEfectivo(); k++) {
    const par = s.proponerComparacion();
    if (!par) break;
    atrasar(s);
    s.votar(par[0].id, par[1].id);
  }
  return { emitidos: s.actividadPropia().votosDados, techo: s.limiteEfectivo() };
});

// Atrasar la firma fuera de un `svc`, para las que firman por pantalla. Por
// defecto, algo más de los cinco minutos del reglamento.
export const atrasarFirma = (page, segundos = 301) =>
  svc(page, new Function('s', 'atrasarDuelo', 'atrasarSala', `return atrasarSala(s, ${Number(segundos)});`));

// Como `svc`, pero con un componente de la sala de Transparencia, que son seis
// (el de las pestañas y un hijo por documento, montado con la suya): se dice
// a cuál. Los documentos descargables los escribe el servicio y se leen con
// `svc`. Con otra pantalla, su etiqueta (`app-servicio`). Un dato de Node, como
// en `svcCon`, llega a `fn` tras el componente.
//
// Espera a la sala, que se monta al llegar la ruta: antes, `querySelector` da
// `null` y Angular contesta «Expecting instance of DOM Element».
export const comp = async (page, fn, sala = 'app-transparencia', dato) => {
  await esperarAngular(page);
  await page.waitForFunction((s) => !!document.querySelector(s), sala, { timeout: 30_000 });
  return page.evaluate(([f, s, d]) => {
    const c = window.ng.getComponent(document.querySelector(s));
    return eval('(' + f + ')')(c, d);
  }, [fn.toString(), sala, dato]);
};

// Si algo se ve sin desplazar nada de lado: entero dentro de su carril (el
// primer antepasado con desplazamiento horizontal) y de la ventana, y encima de
// lo demás (`elementFromPoint` en su centro). Lo lleva a media altura solo en
// vertical: traerlo con el navegador o Playwright movería también el carril.
export const aLaVista = (locator) => locator.evaluate((e) => {
  window.scrollBy(0, e.getBoundingClientRect().top - innerHeight / 2);
  const r = e.getBoundingClientRect();
  let carril = e.parentElement;
  while (carril && !/(auto|scroll)/.test(getComputedStyle(carril).overflowX)) carril = carril.parentElement;
  const c = carril ? carril.getBoundingClientRect() : { left: 0, right: innerWidth };
  const dentro = r.width > 0 && r.left >= Math.max(c.left, 0) - 1 && r.right <= Math.min(c.right, innerWidth) + 1;
  return dentro && e.contains(document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2));
});

// Si algo se ve entero de arriba abajo en la ventana, tal como está, sin
// moverla: la barra de guardar de un formulario, clavada o al pie.
export const enteroEnLaVentana = async (locator) => {
  const caja = await locator.boundingBox();
  const alto = locator.page().viewportSize()?.height ?? 0;
  return !!caja && caja.y >= 0 && caja.y + caja.height <= alto;
};

// Los colores, en el navegador, escritos una vez para todas. Llegan en
// `oklch()` y se resuelven pintando un píxel y leyéndolo.
//   · `rgba(c)`: [r, g, b, a], los canales de 0 a 255 y el alfa de 0 a 1; lo
//     que no se entiende sale negro;
//   · `rgb(c)`, y `token(n)` para una variable de la raíz: `r,g,b,a`, los
//     cuatro de 0 a 255, para comparar;
//   · `luz(c)`: la luminancia relativa de WCAG de [r, g, b], con `lineal`
//     para cada canal;
//   · `razon(x, y)`: el contraste entre dos colores opacos, de 1 a 21;
//   · `sobre(x, base)`: `x`, con su alfa, fundido sobre `base`;
//   · `fondoDe(el)`: el fondo que se ve detrás de `el`, el del primer
//     antepasado opaco (o el blanco) con los translúcidos fundidos encima;
//   · `pixeles(png)`: una captura, en base64, como `ImageData`.
// Y, porque viaja con ellos, una medida: `px(css)`, una longitud de CSS
// (`var(…)`, `env(…)`, `calc(…)`) en píxeles, el alto de un `div` oculto.
// Viaja como texto: dentro de `evaluate`, que recibe `COLORES` como argumento,
// `const { rgb, token } = (0, eval)(COLORES)();`. O con `conColores`.
export const COLORES = (() => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 1;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  const pintado = (c) => { cx.clearRect(0, 0, 1, 1); cx.fillStyle = '#000'; cx.fillStyle = c; cx.fillRect(0, 0, 1, 1); return cx.getImageData(0, 0, 1, 1).data; };
  const rgba = (c) => { const [r, g, b, a] = pintado(c); return [r, g, b, a / 255]; };
  const rgb = (c) => [...pintado(c)].join(',');
  const raiz = getComputedStyle(document.documentElement);
  // Un solo umbral, el de sRGB: con canales enteros, el de WCAG 2 (0,03928)
  // clasifica igual, y con los fundidos la luz apenas cambia.
  const lineal = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const luz = ([r, g, b]) => 0.2126 * lineal(r) + 0.7152 * lineal(g) + 0.0722 * lineal(b);
  const razon = (x, y) => { const [a, b] = [luz(x), luz(y)].sort((p, q) => q - p); return (a + 0.05) / (b + 0.05); };
  const sobre = ([r, g, b, a], base) => [r * a + base[0] * (1 - a), g * a + base[1] * (1 - a), b * a + base[2] * (1 - a), 1];
  // `slate-100` al 70 % sobre blanco no es `slate-100`.
  const fondoDe = (el) => {
    const capas = [];
    let base = [255, 255, 255, 1];
    for (let n = el; n; n = n.parentElement) {
      const c = rgba(getComputedStyle(n).backgroundColor);
      if (c[3] >= 0.99) { base = c; break; }
      if (c[3] > 0) capas.push(c);
    }
    return capas.reduceRight((debajo, capa) => sobre(capa, debajo), base);
  };
  const pixeles = async (png) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + png;
    await img.decode();
    const lienzo = Object.assign(document.createElement('canvas'), { width: img.naturalWidth, height: img.naturalHeight });
    const c = lienzo.getContext('2d', { willReadFrequently: true });
    c.drawImage(img, 0, 0);
    return c.getImageData(0, 0, lienzo.width, lienzo.height);
  };
  const px = (css) => {
    const d = document.createElement('div');
    d.style.cssText = `position:absolute;visibility:hidden;height:${css}`;
    document.body.append(d);
    const h = d.getBoundingClientRect().height;
    d.remove();
    return h;
  };
  return { rgba, rgb, token: (n) => rgb(raiz.getPropertyValue(n).trim()), lineal, luz, razon, sobre, fondoDe, pixeles, px };
}).toString();

// Una función para `evaluate` (o para el `evaluate` de un localizador) que
// recibe el juego de `COLORES` como primer argumento, y detrás lo que le pase
// `evaluate`. Se arma con el texto de las dos, y viaja entera.
export const conColores = (fn) => new Function(`return (...args) => (${fn})((${COLORES})(), ...args);`)();

// Lo que se puede enfocar en la página, que recorren las dos medidas del anillo
// (`anillosRecortados` y `anilloSinContraste`). Se ejecutan en la página, que
// no ve lo de aquí: `conEnfocable` se lo pone delante, como `conColores` pone
// su juego.
const ENFOCABLE = 'a[href], button:not(:disabled), input:not(:disabled):not([type="hidden"]), select:not(:disabled), '
  + 'textarea:not(:disabled), summary, [tabindex]:not([tabindex="-1"])';
const conEnfocable = (fn) => new Function(`return (...args) => (${fn})(${JSON.stringify(ENFOCABLE)}, ...args);`)();

// Los píxeles de un recorte de la pantalla, mirados en la página: `fn` recibe
// el juego de `COLORES`, la captura como `ImageData` y `dato`.
export async function enLaCaptura(page, clip, fn, dato) {
  const png = await page.screenshot({ clip });
  return page.evaluate(conColores(async (k, [datos, f, d]) => (0, eval)('(' + f + ')')(k, await k.pixeles(datos), d)),
    [png.toString('base64'), fn.toString(), dato]);
}

// Los documentos en CSV, leídos como los leería quien los descarga: campos
// entrecomillados, la comilla doblada dentro y comas en el texto; las líneas de
// la cabecera que explica el libro o los Referentes, que no son filas, fuera.
// Son las que empiezan por «#» fuera de comillas, como las salta `comment='#'`
// en pandas: la primera columna de Referentes también se llama «#», pero va
// entre comillas. Con `comentarios`, también esas líneas, como las lee una
// hoja de cálculo, que no salta nada. `enTabla` da cada fila con el nombre de
// su columna. Lo usan las que leen un documento, y `rehacer`, que con él rehace
// el sorteo desde fuera.
export const leerCSV = (texto, { comentarios = false } = {}) => {
  const filas = [];
  let campo = '', fila = [], dentro = false;
  for (let i = 0; i < texto.length; i++) {
    const ch = texto[i];
    if (!comentarios && !dentro && ch === '#' && campo === '' && !fila.length) {
      const fin = texto.indexOf('\n', i);
      i = fin < 0 ? texto.length : fin;
      continue;
    }
    if (dentro) {
      if (ch === '"') {
        if (texto[i + 1] === '"') { campo += '"'; i++; } else dentro = false;
      } else campo += ch;
    } else if (ch === '"') dentro = true;
    else if (ch === ',') { fila.push(campo); campo = ''; }
    else if (ch === '\n') { fila.push(campo); filas.push(fila); fila = []; campo = ''; }
    else if (ch !== '\r') campo += ch;
  }
  if (campo !== '' || fila.length) { fila.push(campo); filas.push(fila); }
  return filas.filter(f => f.length > 1);
};
export const enTabla = (texto) => {
  const [cabecera, ...filas] = leerCSV(texto);
  return filas.map(f => Object.fromEntries(cabecera.map((c, i) => [c, f[i] ?? ''])));
};

// Lo escrito sin tildes y en minúsculas, como lo teclea quien busca deprisa
// (`llano`); y, para comparar lo que se ve con lo que se oye, también sin
// signos y con los blancos juntos (`sinSignos`). Son de las pruebas, como las
// recetas de abajo: donde se mide la búsqueda de la aplicación (`sinTildes`),
// el oráculo no es el suyo. Fuera de Node no llegan: lo que se compara en la
// página se escribe allí.
export const llano = (t) => (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const sinSignos = (t) => llano(t).replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim();

// Las recetas de las huellas, como las cuenta el README («El sorteo, paso a
// paso» y «Formato de los documentos»), con el SHA-256 de Node: son de las
// pruebas, y no se toman de `nucleo.ts`, que es lo que miden.
//   - La huella en hexadecimal, de un texto o de los octetos de un fichero.
//   - La hoja de una fila: la de su sal, dos puntos y sus celdas, como van
//     escritas en el documento.
//   - El par de una fila del libro: quince dígitos de la huella de sus campos,
//     cada uno con su largo delante.
//   - Una extracción de un flujo: los trece primeros dígitos de la huella de
//     sus partes unidas por dos puntos, divididos por 2^52. La de la numeración
//     es («numeracion», semilla, lista, k), y la del sorteo de un votante,
//     («sorteo», semilla, lista, su número del censo, k).
export const huellaHex = (datos) => createHash('sha256').update(datos).digest('hex');
export const hojaRehecha = (sal, ...celdas) => huellaHex(`${sal}:${celdas.map(c => `"${c.replaceAll('"', '""')}"`).join(',')}`);
export const parDeCampos = (...campos) => huellaHex(campos.map(t => t.length + ':' + t).join('|')).slice(0, 15);
export const extraccionRehecha = (...partes) => parseInt(huellaHex(partes.join(':')).slice(0, 13), 16) / 2 ** 52;

// El medidor de contraste de `legible`, que usa también
// `herramientas/capturas.mjs`: el mismo criterio en los dos, escrito una vez.
// Viaja entero al navegador, con el juego de `COLORES`
// (`page.evaluate(MEDIDOR)`, o su texto revivido con `eval` dentro de otro
// `evaluate`). `reforzado`: 7:1 el texto corriente (WCAG 1.4.6), 4,5:1 el
// grande y la frontera de un campo.
export const MEDIDOR = conColores(({ rgba, razon, sobre, fondoDe }, reforzado = false) => {
  const fallan = [];
  let medidos = 0;
  // Lo que está en plena transición, con lo que lleva dentro: un fundido de
  // entrada del panel también aclara su texto, y a medias no se mide.
  const animados = document.getAnimations().filter((a) => a.playState === 'running').map((a) => a.effect?.target).filter(Boolean);
  for (const el of document.querySelectorAll('body *')) {
    // El texto de sus nodos directos, aunque tenga hijos (un `strong` dentro).
    const t = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();
    // Un solo carácter también cuenta (distintivos de una cifra en
    // Transparencia).
    if (!t.length) continue;
    const s = getComputedStyle(el);
    if (s.visibility === 'hidden' || s.display === 'none') continue;
    // Exentos por norma: lo inactivo, también lo apagado sin soltar el foco.
    if (el.matches(':disabled') || el.closest('[disabled], [aria-disabled="true"]')) continue;
    // Lo que va fuera del árbol de accesibilidad también se ve, y se lee: el
    // número de un paso, la «/» del buscador, «Pts». Solo se salta el
    // separador suelto («·»), que hace de filete y no dice nada.
    if (/^[·•|]$/.test(t) && el.closest('[aria-hidden="true"]')) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) continue;
    // A media transición no se mide. Saltar los «oklab(…)» dejaría sin medir
    // todo color con opacidad de Tailwind v4.
    if (animados.some((a) => a.contains(el))) continue;
    const pura = rgba(s.color);
    const fondo = fondoDe(el);
    // La tinta se funde con el fondo según la opacidad acumulada de los
    // antepasados (que `color` no refleja) y su propio alfa, si lo lleva. Lo
    // tenue se mide: se ve, y es lo primero que se queda corto. Solo se salta
    // lo que no se ve (`opacity-0`).
    let alfa = pura[3];
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) alfa *= parseFloat(getComputedStyle(n).opacity);
    if (alfa < 0.05) continue;
    const tinta = pura.map((c, i) => i < 3 ? c * alfa + fondo[i] * (1 - alfa) : c);
    medidos++;
    const ratio = razon(tinta, fondo);
    const px = parseFloat(s.fontSize);
    const grande = px >= 24 || (px >= 18.66 && parseInt(s.fontWeight) >= 700);
    const minimo = reforzado ? (grande ? 4.5 : 7) : (grande ? 3 : 4.5);
    if (ratio < minimo) fallan.push(`${ratio.toFixed(2)}:1 (mínimo ${minimo}, ${px}px) «${t.slice(0, 40)}» — ${s.color}${alfa < 1 ? ` al ${Math.round(alfa * 100)} %` : ''} sobre ${fondo.slice(0, 3).join(',')}`);
  }

  // La frontera de cada campo, desplegable, área de texto e interruptor frente a
  // su fondo, a 3:1 (WCAG 1.4.11): borde o relleno, el que más destaque. El
  // enfocado no se mide: lo señala su anillo.
  const frontera = reforzado ? 4.5 : 3;
  const fronteras = [];
  let controles = 0;
  const CAMPOS = 'input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]), select, textarea, [role="switch"]';
  for (const el of document.querySelectorAll(CAMPOS)) {
    const s = getComputedStyle(el), r = el.getBoundingClientRect();
    if (s.visibility === 'hidden' || s.display === 'none' || r.width < 4 || r.height < 4) continue;
    if (el === document.activeElement || el.closest('[aria-hidden="true"]') || el.matches(':disabled')) continue;
    const detras = fondoDe(el.parentElement);
    let mejor = razon(sobre(rgba(s.backgroundColor), detras), detras);
    if (parseFloat(s.borderTopWidth) >= 1 && s.borderTopStyle !== 'none') mejor = Math.max(mejor, razon(sobre(rgba(s.borderTopColor), detras), detras));
    controles++;
    if (mejor < frontera) fronteras.push(`${mejor.toFixed(2)}:1 «${el.getAttribute('aria-label') || el.id || el.getAttribute('placeholder') || el.tagName.toLowerCase()}» — borde ${s.borderTopColor}, relleno ${s.backgroundColor}`);
    // La bola de un interruptor frente a su carril: indica su posición.
    const bola = el.matches('[role="switch"]') && el.querySelector(':scope > span');
    if (bola) {
      const carril = sobre(rgba(s.backgroundColor), detras);
      const contraste = razon(sobre(rgba(getComputedStyle(bola).backgroundColor), carril), carril);
      if (contraste < frontera) fronteras.push(`${contraste.toFixed(2)}:1 la bola de «${el.getAttribute('aria-label')}» frente a su carril`);
    }
  }

  // Cada borde frente a sus dos lados: en la tinta, un borde del tono del
  // hundido no separa nada. El borde se funde con lo de fuera, que es lo que
  // tiene debajo.
  const perdidos = [];
  let bordes = 0;
  for (const el of document.querySelectorAll('body *')) {
    const s = getComputedStyle(el), r = el.getBoundingClientRect();
    if (s.visibility === 'hidden' || s.display === 'none' || r.width < 4 || r.height < 4) continue;
    if (el.getAnimations().some((a) => a.playState === 'running')) continue;
    const lados = ['Top', 'Right', 'Bottom', 'Left'].filter((l) =>
      parseFloat(s[`border${l}Width`]) >= 1 && s[`border${l}Style`] !== 'none' && rgba(s[`border${l}Color`])[3] >= 0.3);
    if (!lados.length) continue;
    bordes++;
    const fuera = fondoDe(el.parentElement), dentro = fondoDe(el);
    const perdido = lados.find((l) => {
      const borde = sobre(rgba(s[`border${l}Color`]), fuera);
      return razon(borde, fuera) < 1.05 && razon(borde, dentro) < 1.05;
    });
    if (perdido) perdidos.push(`«${(el.innerText || el.tagName.toLowerCase()).trim().replace(/\s+/g, ' ').slice(0, 40)}», por ${{ Top: 'arriba', Right: 'la derecha', Bottom: 'abajo', Left: 'la izquierda' }[perdido]}: ${s[`border${perdido}Color`]} entre ${fuera.slice(0, 3).map(Math.round).join(',')} y ${dentro.slice(0, 3).map(Math.round).join(',')}`);
  }
  return { fallan, medidos, fronteras, controles, perdidos, bordes };
});

// La línea «por revisar» de un formulario (`[data-por-revisar]` dentro de
// `donde`), con lo que el botón apagado dice que falta: su `frase`, si es
// `grave` (en rojo) y su `id`, que el botón cita. Sin línea, la frase vacía, y
// lo demás, nada.
export const porRevisar = (page, donde) => {
  const linea = page.locator(`${donde} [data-por-revisar]`);
  const hay = async () => (await linea.count()) > 0;
  return {
    linea,
    frase: async () => (await hay()) ? (await linea.innerText()).replace(/\s+/g, ' ').trim() : '',
    grave: async () => (await hay()) ? await linea.getAttribute('data-grave') !== null : null,
    id: async () => (await hay()) ? await linea.getAttribute('id') : null
  };
};

// El registro administrativo, abierto como lo abre quien audita (desde
// Transparencia, por su enlace), y su texto: donde se busca el acta de lo que
// se acaba de hacer.
export async function leerElRegistro(page) {
  await page.goto(URL + '/#/auditoria'); await quieto(page);
  await page.getByRole('link', { name: /REGISTRO ADMINISTRATIVO/i }).click(); await asentado(page, 900);
  return page.locator('body').innerText();
}

// La primera columna de cada fila de la tabla, leída: los números de las actas
// (`actas`) o de los duelos (`libro`).
export const columnaID = async (page) => (await page.locator('tbody tr td:first-child').allInnerTexts()).map((t) => t.trim());

// Si cada fila del libro (`app-tabla-comparaciones`) lleva la contribución `n`
// entre sus duelos: lo que da el libro filtrado por ella, al que llevan su
// número en Contribuciones y la tarjeta de quien la firmó.
export const filasConLaContribucion = (page, n) => page.locator('app-tabla-comparaciones tbody tr').evaluateAll((trs, n) => trs.map(tr =>
  [...tr.querySelectorAll('button[aria-label$=": ver sus duelos"]')].some(b => b.innerText.trim() === n)), n);

// Las filas de acceso de un Inicio (`li[app-entrada]`), por su título: adónde
// llevan, si tienen chapa y lo que dicen.
export const filasDeAcceso = (page) => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('li[app-entrada]')].map(t => [
  t.querySelector('h3')?.textContent.trim(),
  { destino: t.querySelector('h3 a')?.getAttribute('href'), chapa: !!t.querySelector('[data-chapa]'), texto: t.querySelector(':scope > div > p')?.textContent.replace(/\s+/g, ' ').trim() ?? '' }])));

// Qué fila del cuerpo de la tabla lleva el foco, contada desde cero, o la
// etiqueta de lo que lo lleve si no es una fila: tras «Mostrar más», ha de
// pasar a la primera fila nueva.
export const filaEnfocada = (page) => page.evaluate(() => {
  const a = document.activeElement;
  return a?.matches('tbody tr.fila-cuerpo') ? [...a.parentElement.querySelectorAll('tr.fila-cuerpo')].indexOf(a) : a?.tagName;
});

// El puerto de `npm run dev`, el que fija `angular.json`.
export const PUERTO_DE_DESARROLLO = JSON.parse(readFileSync(new globalThis.URL('../angular.json', import.meta.url), 'utf8'))
  .projects.app.architect.serve.options.port;

// Dónde está la aplicación que se comprueba: donde la sirve `npm run dev`,
// salvo que `ZOVILOP_URL` diga otra cosa.
export const URL = (process.env.ZOVILOP_URL || `http://localhost:${PUERTO_DE_DESARROLLO}`);

// Las tipografías que viajan con la aplicación: las dependencias `@fontsource…`
// de `package.json`, por su último tramo («inter», «newsreader»…), que es
// también el nombre de sus ficheros y de la carpeta de su licencia
// (`licencias/<familia>`, que copia `angular.json`). Y la petición de uno de
// sus ficheros, para retenerlos.
export const TIPOGRAFIAS = Object.keys(JSON.parse(readFileSync(new globalThis.URL('../package.json', import.meta.url), 'utf8')).dependencies)
  .filter((n) => n.startsWith('@fontsource')).map((n) => n.split('/').pop());
export const FICHERO_DE_TIPOGRAFIA = new RegExp(`/(${TIPOGRAFIAS.join('|')})-[^/]*\\.woff2(\\?|$)`);

// Si una dirección sale de `casa`, el host con su puerto: lo que se pide a
// otro servidor. Lo que no viaja (`data:`, `blob:`, `about:`) no sale, y lo
// que no se entiende, sí. Con el mismo criterio lo miran `terceros`, en la
// aplicación en desarrollo, y `paquete`, en lo que se publicaría.
export const fueraDe = (casa) => (u) => {
  if (/^(data|blob|about):/.test(u)) return false;
  try { return new globalThis.URL(u).host !== casa; } catch { return true; }
};

// Que la aplicación en desarrollo responda antes de empezar, o salir con 2
// diciendo qué hacer: sin ella, cada paso fallaría por su cuenta y con otro
// mensaje. No vale el paquete compilado, que lleva un mapa de importación y no
// expone `window.ng`. Lo piden `ejecutar` y las herramientas que recorren la
// DEMO.
export async function exigirLaAplicacion(url = URL) {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (!r.ok || (await r.text()).includes('type="importmap"')) throw new Error();
  } catch {
    console.error(`En ${url} no responde la aplicación en desarrollo. Arráncala primero:\n  npm run dev`);
    process.exit(2);
  }
}

// Una cifra como se escribe, en dígitos exactos y sus decimales: «0,5808» son
// 5808 y cuatro; en coma flotante se redondearía hacia abajo lo que a mano
// sube. Lo que no es cifra ni coma (los puntos de los miles, la moneda) no
// cuenta.
export const exacta = (texto) => {
  const [entera, decimal = ''] = texto.replace(/[^\d,]/g, '').split(',');
  return { n: BigInt(entera + decimal), e: decimal.length };
};

// Si la cuenta del precio cuadra a mano, con sus cifras como se escriben
// (`exacta`):
//   - la media M es la raíz de los dos términos E·J si
//     (M − ½)² ≤ E·J < (M + ½)², en la escala de M;
//   - el precio P es el producto de los usuarios U, la tarifa T y la media,
//     redondeado a sus decimales con la mitad hacia arriba.
// Es el oráculo de `factura`, con lo que pinta la pantalla, y de `reglas`, con
// lo que escribe el módulo: aparte del cálculo del servicio.
export const cuadraAMano = ({ E, J, M, U, T, P }) => {
  const potencia = (e) => 10n ** BigInt(e);
  const izquierda = 4n * E.n * J.n * potencia(2 * M.e), escala = potencia(E.e + J.e);
  const raiz = (M.n === 0n || izquierda >= (2n * M.n - 1n) ** 2n * escala) && izquierda < (2n * M.n + 1n) ** 2n * escala;
  const sobran = T.e + M.e - P.e, exacto = U.n * T.n * M.n;
  return raiz && (sobran <= 0 ? exacto * potencia(-sobran) : (2n * exacto + potencia(sobran)) / (2n * potencia(sobran))) === P.n;
};

// Las pantallas de los cinco roles con lo que se pulsa para abrir algo en
// ellas: [rol, fase, rutas, botones]. Las recorren `encima` (lo que responde al
// pasar), `paso` (lo que lleva transición) y `ajustes` (lo que no cabe con la
// letra grande), y cada una añade lo suyo: `encima`, la sala de votación y otra
// búsqueda del manual; `ajustes`, la puerta de un comicio en Registro; `paso`
// mira la sala aparte, con su barra.
export const PANTALLAS = [
  [null, null, ['/#/', '/#/metodologia', '/#/manifiesto', '/#/login']],
  // La puerta con la clave y el vínculo.
  [null, null, ['/#/login'], [/^Participante/, /^Votación$/]],
  // Los manuales, también con lo que se busca.
  ['Participante', 'Votación', ['/#/panel', '/#/mi-perfil', '/#/comunicacion', '/#/ayuda', '/#/manual/participante',
    '/#/manual/participante?buscar=olvido', '/#/manual/indice']],
  ['Participante', 'Votación', ['/#/panel'], [/: tu cuenta$/]],
  ['Participante', 'Votación', ['/#/comunicacion#participantes'], [/^Escribir a /]],
  ['Participante', 'Publicación', ['/#/publicar']],
  ['Participante', 'Clasificación', ['/#/auditoria', '/#/auditoria#contribuciones', '/#/auditoria#comparaciones',
    '/#/auditoria#referentes', '/#/auditoria#administracion']],
  ['Gestor', 'Verificación', ['/#/panel-gestor', '/#/verificacion']],
  ['Anfitrión', 'Votación', ['/#/panel-anfitrion', '/#/espacio', '/#/permisos']],
  ['Técnico', null, ['/#/panel-tecnico', '/#/espacios']],
  ['Propietario', null, ['/#/panel-propietario', '/#/servicio', '/#/comunicacion']]
];

// Las pantallas con texto corrido que leer, por rol y fase: [rol, fase, rutas].
// Las recorren `enteras` (palabras partidas) y `medida` (renglones a medida),
// y cada una añade sus casos: las dos, la sala de votación con un duelo
// servido; `medida`, la visita del Técnico y la cuenta por cotejar.
export const PANTALLAS_DE_LECTURA = [
  [null, null, ['/#/', '/#/login', '/#/metodologia', '/#/manifiesto']],
  ['Participante', 'Votación', ['/#/panel', '/#/votar', '/#/auditoria#participantes', '/#/auditoria#contribuciones', '/#/auditoria#comparaciones',
    '/#/comunicacion', '/#/comunicacion#gestores', '/#/mi-perfil', '/#/ayuda', '/#/manual/indice', '/#/manual/participante']],
  ['Participante', 'Publicación', ['/#/panel', '/#/publicar']],
  ['Participante', 'Clasificación', ['/#/panel', '/#/auditoria#contribuciones', '/#/auditoria#referentes', '/#/auditoria#administracion']],
  ['Gestor', 'Verificación', ['/#/panel', '/#/verificacion', '/#/manual/gestor']],
  ['Anfitrión', 'Registro', ['/#/panel', '/#/espacio', '/#/permisos', '/#/manual/anfitrion']],
  ['Técnico', null, ['/#/panel', '/#/espacios', '/#/manual/tecnico']],
  ['Propietario', null, ['/#/panel', '/#/servicio', '/#/permisos', '/#/manual/propietario']]
];

// Lo que dicen las actas del registro de una casa, leído de sus frases, como
// las publica su documento. Cada una se lee con la frase que redacta
// `actas.ts`, convertida en lector por el mismo `lectorDe` que lee los
// documentos: los huecos (el nombre, el rol) se recuperan, y si la frase
// cambia, el lector cambia con ella.
const leer = (componer, ...huecos) => {
  const lector = lectorDe(componer, ...huecos);
  return (frase) => lector.exec(frase)?.slice(1) ?? null;
};
const DESPLIEGUE = leer(actaDelDespliegue, '.+?', '.+'), CODIGO = leer(actaDelCodigo, '.+'), ROL = leer(actaDelRol, '.+?', '.+');
const COTEJO = leer(actaDelCotejo, '.+?', '.+');
const CORRECCION = leer(actaDeLaCorreccion, '.+?', '.+?', '.+');
// El relevo se lee hasta su motivo, que puede ir en blanco y no se interpreta.
const RELEVO = leer(actaDelRelevo, '.+?', '[\\s\\S]*');
export const ACTAS = {
  // La fundadora que nombra el despliegue de la casa.
  fundadora: (frase) => DESPLIEGUE(frase)?.[1] ?? null,
  // A quién se emite un código.
  codigoPara: (frase) => CODIGO(frase)?.[0] ?? null,
  // El rol que se asigna, y a quién.
  rol: (frase) => { const m = ROL(frase); return m && { rol: m[0], quien: m[1] }; },
  // El vínculo que firma un cotejo o una corrección, y de quién.
  vinculo: (frase) => {
    const cotejo = COTEJO(frase), correccion = CORRECCION(frase);
    return cotejo ? { quien: cotejo[0], vinculo: cotejo[1] } : correccion && { quien: correccion[0], vinculo: correccion[2] };
  },
  // A quién releva de la anfitrionía, que vuelve a Participante.
  relevada: (frase) => RELEVO(frase)?.[0] ?? null,
  alta: (frase) => frase === ACTA_DEL_ALTA,
  activa: (frase) => frase === ACTA_DE_LA_ACTIVACION
};

// Las llamadas del servicio que escriben un acta, leídas de su fuente
// (`fuente`), cada una hasta su paréntesis de cierre, porque sus argumentos
// llevan otros. De cada una, su registro (`#actaEnComicio`, el de un comicio;
// `actaEnLaCasa`, todos los de la casa) y los tipos de acta que puede escribir,
// que van escritos en la llamada (`tipo: '…'`). Las dos declaraciones, que no
// escriben ninguno, no cuentan. Lo lee `reglas`, que exige que entre todas los
// escriban todos.
export const llamadasConActa = (fuente) => {
  const llamadas = [];
  for (const m of fuente.matchAll(/\b(actaEnComicio|actaEnLaCasa)\(/g)) {
    if (fuente.slice(m.index - 8, m.index).includes('private')) continue;
    let abiertos = 0, j = fuente.indexOf('(', m.index);
    for (; j < fuente.length; j++) {
      if (fuente[j] === '(') abiertos++;
      if (fuente[j] === ')' && --abiertos === 0) break;
    }
    const llamada = fuente.slice(m.index, j);
    const tipos = [...llamada.matchAll(/\btipo: '([a-z-]+)'/g)].map((t) => t[1]);
    if (tipos.length) llamadas.push({ registro: m[1], llamada, tipos });
  }
  return llamadas;
};

// Las reglas de la historia de una casa, sobre sus actas en orden, como las
// da el servicio (`{ actor, accion }`): las comprueban `escenario`, sobre la
// siembra, y `altas`, sobre lo que se publica.
//
// Quién emite un código sin un acta anterior que le dé el puesto, o después de
// que otra se lo quite: un rol que no coteja (`ROLES_QUE_COTEJAN`), o el relevo
// de la anfitrionía. Lo dan el despliegue de la casa, a quien la funda, y el
// nombramiento. Quien la despliega emite un solo código, el de quien la funda.
export const codigosSinPuesto = (actas) => {
  const puede = new Set(), malas = [];
  let despliega = null, funda = null;
  for (const { actor, accion } of actas) {
    const para = ACTAS.codigoPara(accion);
    if (para !== null && !puede.has(actor) && !(actor === despliega && para === funda)) malas.push(`${actor}: «${accion}»`);
    const fundadora = ACTAS.fundadora(accion);
    if (fundadora) { [despliega, funda] = [actor, fundadora]; puede.add(fundadora); }
    const rol = ACTAS.rol(accion);
    if (rol && ROLES_QUE_COTEJAN.includes(rol.rol)) puede.add(rol.quien);
    else if (rol) puede.delete(rol.quien);
    const relevada = ACTAS.relevada(accion);
    if (relevada) puede.delete(relevada);
  }
  return malas;
};

// Quién de `nombres` (un censo) no entró ni por su alta ni fundando la casa.
export const sinAltaNiFundacion = (nombres, actas) => {
  const altas = new Set(actas.filter((a) => ACTAS.alta(a.accion)).map((a) => a.actor));
  const fundadora = actas.map((a) => ACTAS.fundadora(a.accion)).find(Boolean);
  return nombres.filter((n) => n !== fundadora && !altas.has(n));
};

// El vínculo de cada cual según su último cotejo o corrección: el que ha de
// publicar el censo.
export const vinculosFirmados = (actas) => {
  const firmado = new Map();
  for (const { accion } of actas) {
    const v = ACTAS.vinculo(accion);
    if (v) firmado.set(v.quien, v.vinculo);
  }
  return firmado;
};

// Las claves de alta sembradas, por fase: la de la casa que la enseña. La
// Verificación y la Publicación se visitan en la misma casa y comparten clave.
export const CLAVES = {
  'Registro': 'H4PDW6',
  'Verificación': 'T9BXN2',
  'Publicación': 'T9BXN2',
  'Votación': 'K7MQ4R',
  'Clasificación': 'Z3FGK8'
};

// Qué hace la pantalla de acceso, preguntado desde el navegador. Las ramas de la
// clave y del alta se deciden con `count()`, que no espera: antes, la pantalla
// tiene que haberse decidido (unos 100 ms).
//
// `llegado`, porque salir de la puerta no es haber llegado al Inicio. `dentro`
// se queda desfasado si un guion vuelve a entrar con otro rol (`apreton` lo
// hace), así que solo va en la condición final.
//
// Los botones, solo los de la pantalla de acceso: Permisos, adonde se llega si
// se pidió antes de entrar, tiene los suyos con el nombre de un rol delante.
const MIRADA = `(() => {
  const raiz = document.querySelector('app-root');
  const s = raiz && window.ng && window.ng.getComponent(raiz)?.servicio;
  const visible = (el) => !!(el && el.offsetParent !== null);
  const botones = [...(document.querySelector('app-acceso')?.querySelectorAll('button') ?? [])].filter(visible);
  return {
    dentro: !!(s && s.haySesion()),
    clave: visible(document.querySelector('#clave-de-alta')),
    alta: botones.some(b => /Crear cuenta|Retomar mi cuenta|Entrar en mi cuenta/.test(b.textContent || '')),
    puerta: botones.some(b => /^(Participante|Gestor|Anfitrión|Técnico|Propietario)/.test((b.textContent || '').trim())),
    llegado: !location.hash.startsWith('#/login')
  };
})()`;

// A dónde ha llegado el enrutador, que no es lo que pone la barra: con una ruta
// de carga diferida, Angular deja montada la pantalla anterior mientras busca
// su trozo, y con la máquina cargada se leería la pantalla equivocada.
//
// `router.url` no cambia hasta que la navegación termina, así que se compara con
// la barra. Si un guardián redirige (`/permisos` a `/panel-gestor`), las dos se
// mueven juntas.
const ALCANZADA = `(() => {
  const raiz = document.querySelector('app-root');
  const c = raiz && window.ng && window.ng.getComponent(raiz);
  const r = c && c.enrutador;
  if (!r) return false;
  // Hay una navegación en curso. Cuando la empieza un clic, Angular escribe la
  // dirección al terminar: mientras busca el trozo diferido, barra y enrutador
  // siguen en el origen y la igualdad de abajo se cumpliría sin haber llegado.
  // Sin guarda: si el enrutador dejara de tener la señal, la espera fallaría en
  // vez de dejar de mirar.
  if (r.currentNavigation()) return false;
  // Sin fragmento aún no ha navegado nadie: recién recargada la página, la
  // barra está vacía hasta que Angular escribe la primera ruta.
  return !!(location.hash && location.hash.slice(1) === r.url);
})()`;

// Que la pantalla se haya asentado: `main` no cambia en tres fotogramas
// seguidos (unos cincuenta milisegundos). El contador está en `window`, se borra
// antes de cada espera y, a la derecha del `&&`, no cuenta hasta que se cumple lo
// de la izquierda.
const QUIETO = `${ALCANZADA} && (() => {
  const m = document.querySelector('main');
  const w = (window.__zovQuieto = window.__zovQuieto || {});
  // Una pantalla vacía también está quieta: sin esta guarda, preguntar justo
  // después de navegar contestaría que sí antes de que se pinte nada.
  if (!m || m.innerText.trim().length < 20) { w.t = null; w.n = 0; return false; }
  // Ni la que dice que aún le falta lo suyo, como el manual con «aria-busy»
  // mientras pide su documento.
  if (m.getAttribute('aria-busy') === 'true') { w.t = null; w.n = 0; return false; }
  // Se mira el texto y también el número de nodos: hay pantallas que se
  // recomponen sin cambiar una letra, y con solo el texto se darían por listas
  // a medio montar.
  const t = m.innerText.length + ':' + m.querySelectorAll('*').length;
  if (w.t === t) w.n = (w.n || 0) + 1; else { w.t = t; w.n = 0; }
  return w.n >= 3;
})()`;

// La firma de la pantalla: cuánto texto y cuántos nodos. Del cuerpo entero y no
// de `main`: hay diálogos y avisos que se pintan fuera.
const FIRMA = `(() => { const b = document.body; return b ? b.innerText.length + ':' + b.querySelectorAll('*').length : ''; })()`;

// Apuntar la firma al terminar. Lo hace toda espera: si no, la primera de cada
// bloque no tendría con qué comparar y leería la pantalla anterior.
const marcar = (page) => page.evaluate(`window.__zovFirma = ${FIRMA};`);

// El plazo es el máximo tolerado: vuelve en cuanto se cumple la condición.
const esperarA = (page, condicion, ms = 20_000) =>
  page.waitForFunction(`(() => { const e = ${MIRADA}; return ${condicion}; })()`, undefined, { timeout: ms });

// La misma espera, exigiendo además que la pantalla esté quieta.
const esperarQuieto = async (page, condicion, ms = 20_000) => {
  await page.evaluate(() => { delete window.__zovQuieto; });
  await esperarA(page, `(${condicion}) && ${QUIETO}`, ms);
  await marcar(page);
};

// La mirilla: con `ZOVILOP_ESPERAS=1`, cada espera dice desde qué renglón de
// la comprobación se pidió (el primero de la pila fuera de este fichero), y al
// terminar, un resumen por sitio de cuántas salieron por techo y cuánto
// tiempo costaron. Una que sale siempre por techo no espera nada: o lo que
// sigue afirma que algo no ha pasado, y es una ventana (`ventana`), o espera
// un estado que se sabe, y es un `hasta`, o una transición
// (`transicionesAcabadas`), o sigue a una quietud que ya se esperó.
const MIRILLA = !!process.env.ZOVILOP_ESPERAS;
export const sitioDeLlamada = (pila = new Error().stack ?? '') => {
  for (const renglon of pila.split('\n').slice(1)) {
    const m = renglon.match(/[\\/]([^\\/]+\.mjs):(\d+):\d+\)?\s*$/);
    if (m && m[1] !== 'comun.mjs') return `${m[1]}:${m[2]}`;
  }
  return 'comun.mjs';
};
const porSitio = new Map();
export const apuntarEspera = (sitio, ms, porTecho) => {
  const s = porSitio.get(sitio) ?? { llamadas: 0, porTecho: 0, ms: 0, msPorTecho: 0 };
  s.llamadas++; s.ms += ms;
  if (porTecho) { s.porTecho++; s.msPorTecho += ms; }
  porSitio.set(sitio, s);
};
// El resumen, de lo que más tiempo perdió por techo a lo que menos.
export const resumenDeEsperas = () => [...porSitio]
  .sort(([, a], [, b]) => b.msPorTecho - a.msPorTecho || b.porTecho - a.porTecho)
  .map(([sitio, s]) => `    [asentado ${sitio}  ${s.llamadas} llamadas, ${s.porTecho} por techo`
    + ` (${(s.msPorTecho / 1000).toFixed(1).replace('.', ',')} s)${s.porTecho === s.llamadas ? '  SIEMPRE POR TECHO' : ''}]`);
if (MIRILLA) {
  process.on('exit', () => {
    const lineas = resumenDeEsperas();
    if (lineas.length) console.error('\n    [resumen de las esperas de asentado, por sitio]\n' + lineas.join('\n'));
  });
}

// La quietud a secas, para después de navegar.
//
// Recibe la pestaña y, si acaso, el techo en milisegundos, y nada más: unas
// opciones de pestaña (el ancho, la zona) van a `ir` o a `nuevaSesion`, y aquí
// se perderían sin decir nada, con la pestaña en el ancho de siempre. Por eso
// lo que no es eso se rechaza.
export const quieto = async (page, ms = 20_000, ...sobra) => {
  if (sobra.length || !Number.isFinite(ms)) {
    throw new TypeError(`quieto(page, ms) recibe la pestaña y un techo en milisegundos; ha recibido además ${
      [ms, ...sobra].map((a) => JSON.stringify(a) ?? String(a)).join(', ')}. Las opciones de la pestaña, a \`ir\` o a \`nuevaSesion\`.`);
  }
  // La misma mirilla que `asentado` (`MIRILLA`): cada espera dice dónde salió
  // (barra, firma y primeras palabras), para ver si vuelve sobre la pantalla
  // anterior.
  const t0 = MIRILLA ? Date.now() : 0;
  await page.evaluate(() => { delete window.__zovQuieto; });
  await page.waitForFunction(QUIETO, undefined, { timeout: ms });
  if (MIRILLA) {
    const d = await page.evaluate(`(() => {
      const m = document.querySelector('main');
      const t = (m ? m.innerText : '').trim().slice(0, 90).replace(/\\s+/g, ' ');
      return { hash: location.hash, firma: ${FIRMA}, texto: t };
    })()`);
    console.error(`    [quieto ${String(Date.now() - t0).padStart(5)} ms  ${sitioDeLlamada()}  ${d.hash}  ${d.firma}  «${d.texto}»]`);
  }
  await marcar(page);
};

// Lo que se oye como descripción de un control: lo que dicen, en su orden, los
// elementos que cita su `aria-describedby`, también los ocultos.
export const descripcionDe = (control) => control.evaluate((e) => (e.getAttribute('aria-describedby') ?? '').split(/\s+/)
  .map((id) => document.getElementById(id)?.textContent.replace(/\s+/g, ' ').trim() ?? '').filter(Boolean).join(' '));

// Si un botón está apagado: con `disabled`, o sin soltar el foco, con
// `aria-disabled` (los que acompaña «Por revisar», para que el lector de
// pantalla los alcance y diga qué falta).
export const apagado = async (boton) => (await boton.getAttribute('aria-disabled')) === 'true' || await boton.isDisabled();

// La espera de después de pulsar. La quietud a secas no vale: si el efecto
// tarda, la pantalla anterior está quieta y la aserción fallaría.
//
// Se exige además que la firma cambie respecto a la apuntada en la espera
// anterior (al volver `click()` el cambio suele estar puesto). No se cuentan
// mutaciones: la primera puede llegar mucho antes que el cambio de verdad.
//
// El plazo es el techo para un clic que no cambia nada, contado en sondeos: en
// una máquina cargada se sondea más despacio y se concede más tiempo.
//
// No sabe si algo ha terminado de pintarse: un difuminado o una transición de
// color no tocan el DOM. La transición la espera `transicionesAcabadas`, y el
// difuminado, una espera fija con su motivo.
const sondeos = (ms) => Math.max(3, Math.ceil(ms / 16));

// Con `ALCANZADA` delante, como la quietud: mientras se navega no se cuentan
// sondeos.
//
// Cuenta también la posición de la ventana: saltar a una sección del manual es
// un desplazamiento suave sin DOM. Moverse no cuenta como cambio, porque
// Playwright desplaza antes de pulsar.
//
// `c` dice, para la mirilla, si la firma había cambiado al salir: la que
// cambió y siguió esperando a que parara la ventana, más allá del techo, salió
// por el cambio y no por el techo.
const ASENTADO = (techo) => `${ALCANZADA} && (() => {
  const w = (window.__zovAsiento = window.__zovAsiento || {});
  w.p = (w.p || 0) + 1;
  const t = ${FIRMA};
  const q = t + ' ' + scrollX + ',' + scrollY;
  if (w.q === q) w.n = (w.n || 0) + 1; else { w.q = q; w.n = 0; }
  w.c = t !== window.__zovFirma;
  return w.n >= 3 && (w.c || w.p >= ${techo});
})()`

// Con `ZOVILOP_ESPERAS=1`, cada espera dice desde dónde se pidió, si salió por
// cambio o por techo, con qué firmas y si se movió la ventana; y al terminar,
// el resumen por sitio de la mirilla.
export const asentado = async (page, ms = 400) => {
  const t0 = MIRILLA ? Date.now() : 0;
  const sitio = MIRILLA ? sitioDeLlamada() : '';
  const antes = MIRILLA ? await page.evaluate(`[window.__zovFirma, ${FIRMA}, scrollY]`) : null;
  await page.evaluate(() => { window.__zovAsiento = { p: 0, q: null, n: 0 }; });
  await page.waitForFunction(ASENTADO(sondeos(ms)), undefined, { timeout: 20_000 });
  if (MIRILLA) {
    const [p, cambio, ahora, y] = await page.evaluate(`[window.__zovAsiento.p, window.__zovAsiento.c, ${FIRMA}, scrollY]`);
    const techo = sondeos(ms);
    const tardo = Date.now() - t0;
    apuntarEspera(sitio, tardo, !cambio);
    console.error(`    [espera ${String(tardo).padStart(5)} ms  ${sitio}  ${cambio ? 'por cambio' : 'POR TECHO'}`
      + `  ${p}/${techo} sondeos (techo ${ms} ms)  apuntada=${antes[0]} entré=${antes[1]} salí=${ahora}`
      + `${y !== antes[2] ? `  ventana ${Math.round(antes[2])}→${Math.round(y)}` : ''}]`);
  }
  await marcar(page);
};

// Los fundidos y las transiciones de color, acabados. No tocan el DOM, y
// `asentado` no los ve; un color leído a medias sale en oklab y no en el del
// token, o con otra opacidad. Lo que no acaba nunca, como la raya de carga, no
// se espera. Da un minuto porque `legible` mide pantallas de cientos de filas
// en máquinas cargadas.
export const transicionesAcabadas = (page, ms = 60_000) => page.waitForFunction(() => document.getAnimations().every((a) =>
  a.playState !== 'running' || !Number.isFinite(a.effect?.getComputedTiming().endTime)), null, { timeout: ms });

// La espera de un estado concreto, cuando se sabe cuál toca. `asentado` mira la
// forma de la pantalla y confunde estados de igual forma («concierne a 2
// personas» y «a 3 personas», un botón que se apaga).
//
// No afirma: si no llega, devuelve `false` y lo dice la aserción de después.
// `condicion` se evalúa en la página con `arg`; si da un error (sala sin
// montar), aún no se cumple. Pero si no llega y lo último que dio fue un error
// (un selector mal escrito, un método del servicio que ya no se llama así), la
// aserción no lo diría: se dice aquí, con su mensaje y desde dónde se pidió.
// Apunta la firma al terminar, como toda espera.
export const hasta = async (page, condicion, arg, ms = 10_000) => {
  const t0 = Date.now();
  const llego = await page.waitForFunction(([f, a]) => {
    try { const si = !!eval('(' + f + ')')(a); window.__zovLanzo = null; return si; }
    catch (e) { window.__zovLanzo = String(e?.message ?? e); return false; }
  }, [condicion.toString(), arg], { timeout: ms }).then(() => true, () => false);
  const lanzo = llego ? null : await page.evaluate(() => window.__zovLanzo ?? null).catch(() => null);
  const porQue = lanzo ? `, y su condición daba el error «${lanzo}»` : '';
  if (MIRILLA) console.error(`    [hasta ${String(Date.now() - t0).padStart(5)} ms  ${sitioDeLlamada()}  ${llego ? 'llegó' : 'NO LLEGÓ' + porQue}]`);
  else if (lanzo) console.error(`    [hasta ${sitioDeLlamada()}: no llegó${porQue}]`);
  await marcar(page);
  return llego;
};

// Lo mismo preguntando al servicio, por la misma asa que `svc`: `fn` recibe el
// servicio y `arg`.
export const hastaQueElServicio = (page, fn, arg, ms = 10_000) => hasta(page, ([f, a]) => {
  const s = window.ng.getComponent(document.querySelector('app-root')).servicio;
  return eval('(' + f + ')')(s, a);
}, [fn.toString(), arg], ms);

// Y preguntando a un componente, como `comp`: `fn` recibe el de `sala` y `arg`.
// Mientras la sala no está montada, no llega.
export const hastaQueLaSala = (page, fn, sala, arg, ms = 10_000) => hasta(page, ([f, s, a]) => {
  const el = document.querySelector(s);
  return !!el && eval('(' + f + ')')(window.ng.getComponent(el), a);
}, [fn.toString(), sala, arg], ms);

// Que la sala de publicación dé la firma por hecha: su acuse (`resultado`).
// A diferencia de `hasta`, da un error si no llega.
export const firmaHecha = (page, ms = 5_000) => page.waitForFunction(() =>
  window.ng.getComponent(document.querySelector('app-publicacion')).resultado?.tipo === 'firmada', null, { timeout: ms });

// Dos fotogramas pintados, tras un cambio que no toca el DOM (desplazar la
// ventana, cambiarle el ancho, añadirle una hoja de estilos): en el primero
// responden los oyentes del desplazamiento y los observadores de tamaño, y en
// el segundo ya se ha pintado lo que cambiaron. `asentado` no ve esos cambios
// en su firma y agotaría siempre su techo.
//
// Con techo propio: en una pestaña que no pinta, la espera no acabaría nunca,
// y la comprobación ocuparía el plazo entero del ejecutor sin decir por qué.
export async function dosFotogramas(page, ms = 60_000) {
  const r = await conPlazo(page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))), ms);
  if (r === null) throw new Error(`la pestaña contesta, pero no pinta: dos fotogramas no llegan en ${Math.round(ms / 1000)} s (${sitioDeLlamada()})`);
  if (r.error) throw r.error;
  await marcar(page);
}

// Los desplazamientos suaves que pide la página, y cuándo se movió algo por
// última vez. El suave no arranca al pedirlo: lo empieza el compositor unos
// fotogramas después, muchos si la máquina va cargada, con la ventana
// aún quieta. Va en cada pestaña antes de que arranque la aplicación
// (`nuevaPagina`), porque el clic que lo pide ya ha pasado cuando se pregunta.
// La rueda cuenta como petición: Chromium la anima igual. Se mira en la fase
// de captura, que ve también las cajas que se desplazan por su cuenta. Lo
// pedido se pasa tal cual.
const VIGIA_DE_DESPLAZAMIENTOS = () => {
  const d = (window.__zovDesplazamientos = { pedido: -Infinity, movido: -Infinity });
  const vigilar = (donde, nombres) => {
    for (const nombre of nombres) {
      const original = donde[nombre];
      if (typeof original !== 'function') continue;
      donde[nombre] = function (...args) {
        if (args[0] && typeof args[0] === 'object' && args[0].behavior === 'smooth') d.pedido = performance.now();
        return original.apply(this ?? window, args);
      };
    }
  };
  vigilar(Element.prototype, ['scrollIntoView', 'scroll', 'scrollTo', 'scrollBy']);
  vigilar(window, ['scroll', 'scrollTo', 'scrollBy']);
  addEventListener('wheel', () => { d.pedido = performance.now(); }, { capture: true, passive: true });
  addEventListener('scroll', () => { d.movido = performance.now(); }, { capture: true, passive: true });
  // Y cuándo acabó el último, donde el motor lo dice.
  addEventListener('scrollend', () => { d.acabado = performance.now(); }, { capture: true, passive: true });
};

// Que la ventana haya dejado de desplazarse: el mismo desplazamiento, y lo
// enfocado en el mismo sitio, en tres fotogramas seguidos. Lo enfocado cuenta
// por las cajas que se desplazan por su cuenta, como el lateral del manual.
// Tras un desplazamiento suave (un clic que lleva a un campo lejano, el duelo
// que baja hasta su efecto): `asentado` no lo ve en su firma y saldría siempre
// por techo, y `dosFotogramas` leería a medio camino. Si hay uno pedido que aún
// no ha movido nada, se espera a que arranque: la quietud de antes no es la de
// después. Un segundo sin moverse es que no tenía adónde ir. Con `ALCANZADA`
// delante, como las demás: el que lleva a una sección también cambia la
// dirección.
//
// Tres fotogramas quietos no bastan tras moverse: con la máquina ocupada, el
// suave se detiene a medio camino, o arranca unos cincuenta milisegundos
// después de un salto de golpe, y la espera volvería a mitad del recorrido.
// Tras un movimiento reciente se pide además un rato sin moverse y, donde el
// motor lo da, el `scrollend` de después del último movimiento; un segundo sin
// moverse basta, como sin él.
const PARADA = `${ALCANZADA} && (() => {
  const w = window.__zovParada, r = document.activeElement?.getBoundingClientRect();
  const q = [scrollX, scrollY, r?.left, r?.top].join(',');
  if (w.q === q) w.n++; else { w.q = q; w.n = 0; }
  const d = window.__zovDesplazamientos, ahora = performance.now();
  if (!d) return w.n >= 3;
  const porArrancar = d.pedido > d.movido && ahora - d.pedido < 1000;
  const sinAcabar = ahora - d.movido < 1000
    && (ahora - d.movido < 150 || ('onscrollend' in window && !(d.acabado >= d.movido)));
  return w.n >= 3 && !porArrancar && !sinAcabar;
})()`;
export async function desplazamientoAcabado(page, ms = 10_000) {
  const t0 = Date.now();
  const antes = await page.evaluate(() => { window.__zovParada = { q: null, n: 0 }; return window.__zovDesplazamientos?.movido; });
  await page.waitForFunction(PARADA, undefined, { timeout: ms });
  if (MIRILLA) {
    const movido = await page.evaluate(() => window.__zovDesplazamientos?.movido);
    console.error(`    [parada ${String(Date.now() - t0).padStart(5)} ms  ${sitioDeLlamada()}  ${movido !== antes ? 'tras moverse' : 'sin moverse'}]`);
  }
  await marcar(page);
}

// Cambiar el ancho de la ventana (y su alto) y esperar a que la pantalla se
// recoloque: lo que responde al tamaño repinta en los fotogramas siguientes, y
// la quietud de `main` lo espera.
export async function alAncho(page, width, height) {
  await page.setViewportSize({ width, height });
  await dosFotogramas(page);
  await quieto(page);
}

// Llegar con el tabulador como desde lo de antes: el foco se pone en un `span`
// que solo se enfoca a mano, justo delante de `delante` (un localizador), y se
// pulsa el tabulador. Sin `delante`, el `span` va al principio del documento,
// como al llegar de la barra de direcciones. Va fuera del flujo: como una
// pieza más de una fila, la correría con su hueco, y lo que se mide después
// estaría en otro sitio. Al perder el foco se retira solo. Con
// `pulsar: false` deja el foco delante, sin el tabulador; con
// `desplazar: false`, enfocarlo no mueve la ventana.
export async function tabularDesdeAntes(page, delante = null, { pulsar = true, desplazar = true } = {}) {
  await (delante ?? page.locator('body')).evaluate((donde, [alPrincipio, desplazar]) => {
    const antes = Object.assign(document.createElement('span'), { tabIndex: -1 });
    antes.style.position = 'absolute';
    if (alPrincipio) donde.prepend(antes); else donde.before(antes);
    antes.focus({ preventScroll: !desplazar });
    antes.addEventListener('blur', () => antes.remove(), { once: true });
  }, [!delante, desplazar]);
  if (pulsar) await page.keyboard.press('Tab');
}

// La página en papel, como al imprimir: la hoja de impresión y el aviso
// `beforeprint`, con el que la aplicación despliega lo que en papel va
// abierto; y de vuelta, `afterprint` y la pantalla.
export async function aPapel(page) {
  await page.emulateMedia({ media: 'print' });
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
}
export async function aPantalla(page) {
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await page.emulateMedia({ media: 'screen' });
}

// Lo plegado de la pantalla, abierto: cada botón que despliega algo en su
// sitio (`aria-expanded`: los «Por qué», las notas, «Cómo se hace», las
// preguntas frecuentes, las reglas de la sala) y cada `<details>`. Los menús
// no, que se abren encima de lo demás. Lo que trae dentro lo abierto se pinta
// después, y se abre en la pasada siguiente. Un plegable nuevo entra sin
// nombrarlo: basta con que diga si está abierto. Devuelve cuántos abrió, tras
// la quietud.
export async function abrirLoPlegado(page) {
  let abiertos = 0;
  for (let pasada = 0; pasada < 5; pasada++) {
    const n = await page.evaluate(() => {
      const botones = [...document.querySelectorAll('main [aria-expanded="false"]')].filter((b) => !b.closest('app-menu'));
      for (const boton of botones) boton.click();
      const cerrados = [...document.querySelectorAll('main details:not([open])')];
      for (const d of cerrados) d.open = true;
      return botones.length + cerrados.length;
    });
    if (!n) break;
    abiertos += n;
    await quieto(page);
  }
  return abiertos;
}

// Una ventana: mirar durante `ms` que algo no pasa (que un contador no siga
// subiendo al soltar, que una casilla no cambie con un roce). Es una espera
// fija por naturaleza: no hay condición que diga cuándo dejar de mirar, y
// preguntar por el cambio volvería al primer sondeo. Escrita como un
// `asentado`, saldría siempre por techo, sin distinguirse de los que esperan
// algo; así lleva su motivo, que `compila` exige en un texto y cuenta, y la
// mirilla enseña.
export async function ventana(page, ms, motivo) {
  if (!Number.isFinite(ms) || ms <= 0 || typeof motivo !== 'string' || !motivo.trim()) {
    throw new Error('Una ventana dice cuánto mira y qué: ventana(page, ms, motivo)');
  }
  if (MIRILLA) console.error(`    [ventana ${String(ms).padStart(5)} ms  ${sitioDeLlamada()}  ${motivo}]`);
  await page.waitForTimeout(ms);
  await marcar(page);
}

// Lo que oye quien no ve la pantalla frente a lo que ve, mientras una cuenta
// atrás corre: cuántas veces cambian, en la misma ventana de dos segundos y
// medio, el renglón visible (`visible`) y la región viva (`vivo`), y lo que la
// región tiene puesto al acabar. Se miden los dos a la vez para que el silencio
// de la región no sea que no pasó nada. Sin uno de los dos, `{ error: true }`.
export async function escucharLaRegion(page, vivo, visible) {
  const puesta = await page.evaluate(([vivo, visible]) => {
    const v = document.querySelector(vivo), w = document.querySelector(visible);
    if (!v || !w) return false;
    const e = (window.__zovEscucha = { cambiosVivo: 0, cambiosVisible: 0, dice: v.textContent.trim(), ve: w.textContent.trim(), oyentes: [] });
    for (const [el, esVivo] of [[v, true], [w, false]]) {
      const oyente = new MutationObserver(() => {
        const t = el.textContent.trim();
        if (esVivo && t !== e.dice) { e.dice = t; e.cambiosVivo++; }
        if (!esVivo && t !== e.ve) { e.ve = t; e.cambiosVisible++; }
      });
      oyente.observe(el, { childList: true, subtree: true, characterData: true });
      e.oyentes.push(oyente);
    }
    return true;
  }, [vivo, visible]);
  if (!puesta) return { error: true };
  await ventana(page, 2600, 'que la región viva no anuncie nada mientras el renglón visible cuenta');
  return page.evaluate(() => {
    const { cambiosVivo, cambiosVisible, dice, oyentes } = window.__zovEscucha;
    for (const oyente of oyentes) oyente.disconnect();
    return { cambiosVivo, cambiosVisible, dice };
  });
}

// La pausa entre los dos toques que confirman una barra: el segundo solo cuenta
// pasados 400 ms del primero, por la hora de cada evento. Y entre dos toques en
// el mismo sitio, que más seguidos serían un doble toque (`noEncadenarClics`).
// Se espera de verdad, con holgura.
export async function pausaEntreToques(page) {
  await page.waitForTimeout(550);   // la pausa que piden `deslizador` y `atajo`, y nada que preguntar
}

// Un doble clic de persona: dos clics en el mismo punto, el segundo 120 ms
// después, cuando la pantalla ya pudo cambiar. Cae en lo que haya ahí para
// entonces (la pregunta que sustituyó al botón, el botón contrario) y llega
// como el de verdad, el segundo de un doble clic (`detail` 2). `dblclick()`
// manda los dos antes de que nada cambie, y dos `click()`, dos clics sueltos.
export async function dobleClic(page, locator) {
  await locator.scrollIntoViewIfNeeded();
  const caja = await locator.boundingBox();
  await page.mouse.move(caja.x + caja.width / 2, caja.y + caja.height / 2);
  await page.mouse.down(); await page.mouse.up();
  await page.waitForTimeout(120);   // el ritmo de una mano, dentro del plazo del doble clic
  await page.mouse.down({ clickCount: 2 }); await page.mouse.up({ clickCount: 2 });
}

// En Safari, pulsar un botón o un enlace no le da el foco, y se lo quita a
// quien lo tuviera. El WebKit de Playwright se lo da, como los otros dos
// motores. Con esto, que se pasa a `page.evaluate`, la página hace lo que haría
// en Safari hasta que se recarga.
export const COMO_SAFARI = () => addEventListener('mousedown', (e) => {
  if (!e.target.closest('button, a[href]')) return;
  e.preventDefault();
  document.activeElement?.blur();
}, true);

// Elegir en un carril de opciones (`app-opciones`) se hace como una persona:
// pulsando el rótulo, porque el radio va escondido y no se deja apuntar. El
// carril se busca por su nombre y la opción, por el de su radio.
export async function elegirOpcion(page, grupo, rotulo) {
  await page.getByRole('radiogroup', { name: grupo })
    .locator('label', { has: page.getByRole('radio', { name: rotulo, exact: true }) }).click();
}

// Entrar en la DEMO: rol, fase y, si la cuenta no existe en esa casa, el alta.
// Deja la sesión en el Inicio del rol.
export async function entrar(page, rol, fase, { departamento } = {}) {
  // Sin espera: `click()` ya aguarda a su objetivo.
  await page.getByRole('button', { name: new RegExp('^' + rol) }).click();
  // Técnico y Dirección son del servicio y no entran por un comicio. Sin fase
  // no se elige: hay recorridos que se quedan en la puerta.
  if (fase && !ROLES_DEL_SERVICIO.includes(rol)) {
    await page.getByRole('button', { name: new RegExp('^' + fase + '$') }).click();
    await esperarA(page, 'e.clave || e.alta || e.llegado');
    if (rol === 'Participante') {
      const clave = page.locator('#clave-de-alta');
      if (await clave.count()) { await clave.fill(CLAVES[fase]); await esperarA(page, 'e.alta || e.llegado'); }
      // El vínculo declarado al nacer, solo para comprobar ámbitos; si no, el
      // del formulario.
      if (departamento) {
        const info = page.locator('#vinculo-de-alta');
        if (await info.count()) await info.fill(departamento);
      }
      const alta = page.getByRole('button', { name: /Crear cuenta|Retomar mi cuenta|Entrar en mi cuenta/ });
      if (await alta.count()) await alta.click();
    }
  }
  // Al final: sesión abierta, sin puerta, llegada a algún sitio y quieta.
  await esperarQuieto(page, 'e.dentro && !e.puerta && e.llegado');
}

// Las escalas de la letra del perfil (`LETRAS`), con su nombre: las que miran
// cómo crece la página las prueban. `conLetra` la pone en la raíz, como el
// perfil (o la quita, con ''), y espera a que la página se asiente.
const escalaDe = (valor) => LETRAS.find((l) => l.valor === valor).escala;
export const GRANDE = escalaDe('grande');
export const MUY_GRANDE = escalaDe('muy-grande');
export async function conLetra(page, escala) {
  await page.evaluate((l) => { document.documentElement.style.fontSize = l; }, escala);
  await quieto(page);
}

// Que una espera del reglamento (`constante`: la del voto o la de la firma,
// importada de `reglas.ts`) no la mueve nadie. Buscar un nombre que no existe
// aprobaría sin mirar nada: se recorren las claves del marco del servicio, sus
// rangos y la configuración del comicio, y ninguna ha de hablar de esperas
// (`palabras`), aunque el buscador sabría reconocer una (`reconoce`). Después
// se escribe a cero donde estaría si fuera configurable (`enElMarco`,
// `enElComicio`) y se intenta el acto (`intentar`): la puerta sigue cerrada, y
// la espera, en sus `ms` (`dicha`, en palabras). Da lo que se afirma, para que
// lo afirme quien llama.
export async function laEsperaNoSeMueve(page, { constante, palabras, reconoce, enElMarco, enElComicio, intentar, ms, dicha }) {
  const d = await svc(page, (s) => ({ marco: Object.keys(s._marco()), comicio: Object.keys(s.comicio(s.comicioActivo()).config) }));
  const habla = (k) => palabras.test(k);
  const forzado = await svcCon(page, (s, [marco, comicio, f]) => {
    s._marco.update(m => ({ ...m, [marco]: 0 }));
    s.enComicio(s.comicioActivo(), _c => ({ ..._c, config: { ..._c.config, ...Object.fromEntries(comicio.map(k => [k, 0])) } }));
    return { admitido: eval('(' + f + ')')(s) };
  }, [enElMarco, enElComicio, intentar.toString()]);
  return [
    [d.marco.length > 0 && d.comicio.length > 0, `el marco tiene ${d.marco.length} casillas y el comicio ${d.comicio.length}: hay dónde buscar`],
    [!d.marco.some(habla), 'y ninguna casilla del marco del servicio habla de esperas'],
    [!RANGOS_DEL_MARCO.some(habla), `ni ninguno de los ${RANGOS_DEL_MARCO.length} rangos que el Propietario ajusta`],
    [!d.comicio.some(habla), 'ni ninguna casilla del comicio, que es lo que el Anfitrión configura'],
    [habla(reconoce), `y el buscador sabría encontrarla si estuviera: reconoce «${reconoce}»`],
    [forzado.admitido === false, 'poner la espera a cero en el marco y en el comicio no abre la puerta: no se lee de ahí'],
    [constante === ms, `y ${dicha} siguen siendo ${dicha}`]
  ];
}

// Reiniciar la DEMO desde el acceso, que es quien recarga tras borrar la
// sesión: el botón, su «Sí, reiniciar» y la recarga, ya quieta. `acceso` y
// `recarga`, que prueban la pregunta misma (Intro, Escape, desistir, el fallo
// del borrado), dan sus pasos a mano.
export async function reiniciarLaDemo(page) {
  await page.getByRole('button', { name: 'Reiniciar la DEMO con los datos de partida' }).click();
  await Promise.all([page.waitForEvent('load'), page.getByRole('button', { name: 'Sí, reiniciar' }).click()]);
  await quieto(page);
}

// La Dirección deja al Club Alpino, la casa en Registro, sin Gestora: nombra
// Participante a Irene Sanz. Da si se pudo. Lo piden las que miran una casa
// sin Gestor.
export const sinGestoraEnElClubAlpino = (page) =>
  svc(page, (s) => s.nombrar(s.casaDelComicio('3'), 'Irene Sanz', 'Participante') === 'ok');

// Una contribución tan larga como deja un comicio al nacer
// (`CARACTERES_AL_NACER`): con dos así, el duelo no cabe en la vista y la barra
// de confirmar se clava.
export const CONTRIBUCION_LARGA = ('Que cada concierto de la temporada abra con una obra escrita por alguien del coro, '
  + 'ensayada en las mismas semanas que el resto del programa y presentada por quien la compuso. '
  + 'Así el repertorio crece desde dentro, quien escribe aprende de las voces que lo cantan y el público '
  + 'descubre algo que no puede oír en ningún otro sitio. ').repeat(3).slice(0, CARACTERES_AL_NACER);

// Pasa el ratón por un rótulo con globo (`pista`, `pistas.ts`), desde fuera de
// la tabla, y espera a que el globo se vea; si no sale, lo dirá quien lo mida.
export async function pasarPorElRotulo(page, rotulo) {
  await page.mouse.move(1, 1); await rotulo.hover();
  await page.waitForFunction((e) => { const s = getComputedStyle(e, '::after'); return s.display === 'block' && s.opacity === '1'; },
    await rotulo.elementHandle(), { timeout: 5000 }).catch(() => {});
}

// El globo de un rótulo, para `evaluate` y con él a la vista: cuánto le sobra
// por cada lado, si cubre el centro de su rótulo, cuánto se corre de ese centro
// y en cuántos renglones va. Lo recorta la ventana y, antes, el primer
// antepasado que recorte, por desbordamiento o por `clip-path`: se busca
// preguntando cuál recorta y no por su clase, porque el marco de una tabla que
// cabe no recorta. Va `justo` si queda centrado cuando así guarda medio rem a
// los lados y, cuando no, corrido solo hasta dejar ese aire (`pistas.ts`).
export const GLOBO = (e) => {
  const s = getComputedStyle(e, '::after'), r = e.getBoundingClientRect(), raiz = document.documentElement;
  const ancho = parseFloat(s.width), desplaza = s.transform === 'none' ? 0 : new DOMMatrixReadOnly(s.transform).m41;
  // `left` cuenta desde dentro del borde del rótulo.
  const izq = r.left + e.clientLeft + parseFloat(s.left) + desplaza;
  let de = 0, hasta = raiz.clientWidth, { top: techo, bottom: pie } = raiz.getBoundingClientRect();
  for (let n = e.parentElement; n && n !== document.body; n = n.parentElement) {
    const c = getComputedStyle(n);
    if (c.overflowX === 'visible' && c.clipPath === 'none') continue;
    const k = n.getBoundingClientRect();
    de = Math.max(de, k.left + n.clientLeft); hasta = Math.min(hasta, k.left + n.clientLeft + n.clientWidth); techo = k.top; pie = k.bottom;
    break;
  }
  const centro = r.left + r.width / 2, centrado = centro - ancho / 2, corrido = izq - centrado;
  const aire = parseFloat(getComputedStyle(raiz).fontSize) / 2, sobraIzq = izq - de, sobraDer = hasta - (izq + ancho);
  const cabria = centrado >= de + aire && centrado + ancho <= hasta - aire;
  const bordes = s.boxSizing === 'border-box' ? parseFloat(s.paddingTop) + parseFloat(s.paddingBottom) + parseFloat(s.borderTopWidth) + parseFloat(s.borderBottomWidth) : 0;
  return {
    rotulo: e.firstChild?.textContent.trim() || e.textContent.trim(), pista: e.getAttribute('data-pista'),
    visto: s.display === 'block' && s.opacity === '1', enfocado: document.activeElement === e,
    ancho, aire, sobraIzq, sobraDer, sobraArriba: r.top + parseFloat(s.top) - techo, sobraAbajo: pie - r.bottom,
    cubre: izq < centro && centro < izq + ancho, cabria, corrido,
    justo: cabria ? Math.abs(corrido) < 1 : corrido > 0 ? Math.abs(sobraIzq - aire) < 1 : corrido < 0 && Math.abs(sobraDer - aire) < 1,
    renglones: Math.round((parseFloat(s.height) - bordes) / parseFloat(s.lineHeight))
  };
};

// Vuelve a la puerta y entra otra vez, con otro rol o en otra fase: lo que
// hacen los recorridos que miran la misma casa desde dos puestos.
export async function volverAEntrar(page, rol, fase, opciones) {
  await page.goto(URL + '/#/login'); await quieto(page);
  await entrar(page, rol, fase, opciones);
}

// Activar la cuenta como su titular: el código personal que la DEMO enseña en
// la tarjeta y «Activar cuenta». Sin activar, las salas enseñan otra pantalla.
//
// Devuelve si quedó activada, según el servicio; sin código dictado no toca
// nada y devuelve `false`. La aserción la pone quien llama.
//
// Espera a que se vaya la confirmación flotante, para que lo de después se mida
// siempre sin ella; `hasta` apunta la firma para que su marcha no cuente como
// cambio.
export async function activarCuenta(page) {
  const codigo = ((await page.locator('main').innerText()).match(/código personal:\s*(\d+)/) || [])[1];
  if (!codigo) return false;
  await page.getByLabel('Código personal').fill(codigo);
  await page.getByRole('button', { name: /Activar cuenta/i }).click();
  await asentado(page, 1200);
  await hasta(page, () => !document.querySelector('app-activar-cuenta [data-burbuja]'));
  return svc(page, (s) => s.miCuentaActivada());
}

// La sala de votación con un duelo servido: Participante en la Votación, con la
// cuenta activada (sin ella, la sala enseña cómo activarla y no hay voto que
// emitir), y los dos lados a la vista. Se activa en el Inicio y se llega a la
// sala después, recién cargada: lo que se tabule empieza por arriba, y no
// donde estaba el botón de activar.
export async function enLaSalaDeVotar(page) {
  await entrar(page, 'Participante', 'Votación');
  await activarCuenta(page);
  await page.goto(URL + '/#/votar'); await quieto(page);
  await hasta(page, () => document.querySelectorAll('[data-duelo]').length === 2);
}

// Cotejar y activar la cuenta de quien entró como Participante, por los actos
// del servicio: quien coteja en su casa (un Gestor o, si ninguno puede, el
// Anfitrión) emite su código con el vínculo que declaró, y el titular la
// activa. Para las que necesitan a quien participa como miembro de su casa en
// una fase en que su alta aún es nueva: sin cotejo no lee la casa
// (`leeLaCasa`), ni se le abre Transparencia. Vuelve a su Inicio y devuelve si
// la cuenta quedó activada; la aserción la pone quien llama.
export async function cotejarLaSesion(page) {
  const activada = await svc(page, (s) => {
    const yo = s.miNombre(), comicio = s.comicioActivo();
    let codigo = '';
    for (const rol of ['Gestor', 'Anfitrión']) {
      s.cerrarSesion();
      if (s.entrarConRol(rol, comicio)) codigo = s.emitirCodigo(yo);
      if (codigo) break;
    }
    s.cerrarSesion();
    return s.crearCuenta('', comicio) === 'ok' && s.miNombre() === yo && !!codigo
      && s.activarConCodigo(codigo) === 'ok' && s.miCuentaActivada();
  });
  await page.goto(URL + '/#/panel'); await quieto(page);
  return activada;
}

// Que a quien tiene la sesión abierta le llegue un mensaje de otro miembro de
// su casa, escrito por detrás: su buzón lo cuenta como nuevo.
export const llegaUnMensaje = (page) => svc(page, (s) => s.enCasa(s.casaActiva(), (c) => ({ ...c, correo: [...c.correo, { id: 'prueba-llegado',
  de: { miembro: 'Juan Pérez' }, para: { miembro: s.miNombre() }, grupo: 'gestores', cuerpo: 'Tengo una duda con mi código.', enviado: Date.now(), escrita: Date.now() }] })));

// Las peticiones que una comprobación hace fallar a propósito, por pestaña.
const PROVOCADAS = new WeakMap();

// Hacer fallar a propósito lo que case con `patron`: se corta, o se contesta con
// `estado`, y queda apuntado como provocado. Cualquier otro recurso que falla es
// un fallo de la DEMO.
export const provocarFallo = (page, patron, estado) => {
  if (!PROVOCADAS.has(page)) PROVOCADAS.set(page, new WeakSet());
  return page.route(patron, (route) => {
    PROVOCADAS.get(page).add(route.request());
    return estado ? route.fulfill({ status: estado, body: 'Fallo provocado' }) : route.abort();
  });
};

// Pulsa lo que descarga un fichero y devuelve su nombre y sus octetos.
export async function descargar(page, boton) {
  const [descarga] = await Promise.all([page.waitForEvent('download'), boton.click()]);
  return { nombre: descarga.suggestedFilename(), octetos: readFileSync(await descarga.path()) };
}

// Y con un navegador que no deja empezar la descarga: lo que dice la alerta de
// junto al botón y, al reintentar, qué se descarga y si la alerta se va.
export async function descargaQueFalla(page, boton, alerta) {
  await page.evaluate(() => { window.__crearUrl = URL.createObjectURL; URL.createObjectURL = () => { throw new Error('Sin blob'); }; });
  await boton.click(); await quieto(page);
  const dice = await alerta.count() === 1 && await alerta.getAttribute('role') === 'alert' ? await alerta.innerText() : '';
  await page.evaluate(() => { URL.createObjectURL = window.__crearUrl; });
  const { nombre } = await descargar(page, boton); await quieto(page);
  return { dice, nombre, seVa: await alerta.count() === 0 };
}

// Una pestaña que deja de responder colgaría su guion hasta agotar el plazo
// del ejecutor, en un `evaluate` que no vuelve, sin decir por qué. El vigía le
// pregunta cada `cada` por el protocolo del navegador, al margen de
// Playwright. Si en `plazo` no contesta, se corta lo que esté ejecutando, y
// quién contesta después dice qué la retenía:
//
//   · la pestaña: JavaScript;
//   · solo el navegador: la maqueta, el estilo o una espera síncrona;
//   · ninguno: no es la pestaña, sino el navegador entero o la máquina,
//     ahogada por lo que se ejecuta a la vez.
//
// Lo dice `alColgarse`, que por defecto lo da por fallo y termina el guion: un
// minuto en vez de media hora.
//
// Y la que contesta ha de pintar: una pestaña visible puede seguir con su
// JavaScript, sus temporizadores y su red sin dar ningún fotograma (se ha visto
// tras cambiar el ancho, con varias comprobaciones a la vez), y lo que espera
// fotogramas (`dosFotogramas`, los sondeos de `waitForFunction`) esperaría sin
// decir por qué. Se le pide uno en un mundo aparte, con el
// `requestAnimationFrame` del navegador: el de la página puede ser el del reloj
// falso de Playwright, que parado no da ninguno. A la oculta no se le pide.
//
// Con `pila` (`ZOVILOP_PILA=1`), antes de cortar, la pausa el depurador, y se
// ve dónde estaba. Ha de encenderse al abrir la pestaña, porque con ella
// colgada ya no se enciende, y encendido todo va un 7 % más despacio: por eso
// no va siempre. Una pausa que no ha pedido (un `debugger;`) sigue al momento.
//
// Devuelve la promesa de lo que pone en la pestaña: quien la abre la espera
// antes de cargar nada.
const colgada = (texto) => { console.log(`  FALLO ${texto}`); salir(1); };
const conPlazo = (promesa, ms) => new Promise((resolver) => {
  const t = setTimeout(resolver, ms, null);
  t.unref?.();
  promesa.then((v) => { clearTimeout(t); resolver({ v }); }, (error) => { clearTimeout(t); resolver({ error }); });
});
const marco = (f) => `${f.functionName || '(anónima)'} (${f.url.split(/[?#]/)[0].split('/').pop() || 'en línea'}:${f.location.lineNumber + 1})`;
// Si el navegador de la pestaña contesta por su propio protocolo: sí, no, o
// no se sabe (otro navegador, sin protocolo de Chromium).
const contestaElNavegador = async (page, ms) => {
  const navegador = page.context().browser?.();
  if (!navegador?.newBrowserCDPSession) return undefined;
  const sesion = await conPlazo(navegador.newBrowserCDPSession(), ms);
  if (!sesion) return false;
  if (sesion.error) return undefined;
  const version = await conPlazo(sesion.v.send('Browser.getVersion'), ms);
  sesion.v.detach().catch(() => {});
  return !!version && !version.error;
};
export async function vigia(page, marca = '', { cada = 15_000, plazo = 60_000, alColgarse = colgada, pila: conPila = !!process.env.ZOVILOP_PILA } = {}) {
  let cdp;
  try { cdp = await page.context().newCDPSession(page); } catch { return; }
  let pidiendo = false, alPausar;
  const pausada = new Promise((r) => { alPausar = r; });
  cdp.on('Debugger.paused', (e) => {
    if (pidiendo) alPausar(e.callFrames);
    cdp.send('Debugger.resume').catch(() => {});
  });
  if (conPila) await cdp.send('Debugger.enable').catch(() => {});
  const pregunta = (ms) => conPlazo(cdp.send('Runtime.evaluate', { expression: 'location.hash', returnByValue: true }), ms);
  // El mundo aparte del documento en curso: se crea al primer fotograma que se
  // pide y otra vez cuando el documento cambia, que se lo lleva. `false` solo
  // si el fotograma no llega; si no se puede preguntar (la pestaña navega, o se
  // cierra), no se acusa.
  let mundo = null;
  const FOTOGRAMA = `document.visibilityState === 'hidden' || new Promise((r) => requestAnimationFrame(() => r(true)))`;
  const enElMundo = async (ms) => {
    if (mundo === null) {
      const arbol = await conPlazo(cdp.send('Page.getFrameTree'), ms);
      const frameId = arbol?.v?.frameTree?.frame?.id;
      const creado = frameId && await conPlazo(cdp.send('Page.createIsolatedWorld', { frameId, worldName: 'vigia' }), ms);
      mundo = creado?.v?.executionContextId ?? null;
      if (mundo === null) return { error: true };
    }
    return conPlazo(cdp.send('Runtime.evaluate', { contextId: mundo, expression: FOTOGRAMA, awaitPromise: true, returnByValue: true }), ms);
  };
  const pinta = async (ms) => {
    let r = await enElMundo(ms);
    if (r?.error) { mundo = null; r = await enElMundo(ms); }
    return r !== null;
  };
  let donde = '';
  const ronda = async () => {
    if (page.isClosed()) return;
    const r = await pregunta(plazo);
    if (page.isClosed()) return;
    if (r) {
      donde = r.v?.result?.value || donde;
      const pintando = await pinta(plazo);
      if (page.isClosed()) return;
      if (!pintando) {
        alColgarse(`la pestaña${marca} contesta, pero no pinta: en ${Math.round(plazo / 1000)} s no ha dado ningún fotograma${donde ? `, en ${donde}` : ''}`);
        return;
      }
      setTimeout(ronda, cada).unref?.();
      return;
    }
    const breve = Math.min(5_000, plazo);
    pidiendo = conPila;
    const [, pila] = conPila ? await Promise.all([conPlazo(cdp.send('Debugger.pause'), breve), conPlazo(pausada, breve)]) : [];
    pidiendo = false;
    await conPlazo(cdp.send('Runtime.terminateExecution'), breve);
    const luego = await pregunta(2 * breve);
    const navegador = pila?.v || luego ? true : await contestaElNavegador(page, breve);
    const que = pila?.v ? `la retiene JavaScript, en ${pila.v.slice(0, 6).map(marco).join(' ← ')}`
      : luego ? `la retenía JavaScript: cortado, contesta${conPila ? '' : ' (dónde, con ZOVILOP_PILA=1)'}`
      : navegador ? 'y no es JavaScript: la retiene la maqueta, el estilo o una espera síncrona, que el navegador sí contesta'
      : navegador === false ? 'y tampoco contesta el navegador: se ha atascado él, o la máquina, ahogada por lo que se ejecuta a la vez'
      : 'y no es JavaScript: la retiene la maqueta, el estilo o el propio navegador';
    alColgarse(`la pestaña${marca} no contesta en ${Math.round(plazo / 1000)} s${donde ? `, en ${donde}` : ''}: ${que}`);
  };
  setTimeout(ronda, cada).unref?.();
}

// Lo que el navegador abandona al cambiar de pantalla o al recargar, cada
// motor lo dice a su manera: Chromium, `net::ERR_ABORTED`; Firefox,
// `NS_BINDING_ABORTED`, y WebKit, un motivo que contiene «cancelled». Son los
// criterios con que Playwright marca una petición como cancelada.
export const abandonada = (motivo) =>
  motivo === 'net::ERR_ABORTED' || motivo === 'NS_BINDING_ABORTED' || /cancelled/.test(motivo);

// Lo que Firefox atribuye al código del propio Playwright, que se ejecuta
// dentro del navegador (Juggler, en `chrome://juggler/`), no lo dice la DEMO.
// Al dar a una pestaña su tamaño, Juggler lee el de la ventana, también cuando
// se confirma una navegación; si es antes de que lleguen los estilos, Firefox
// avisa de que se forzó la maquetación antes de cargar la página («Layout was
// forced before the page was fully loaded»).
const delPropioPlaywright = (mensaje) => mensaje.location().url.startsWith('chrome://juggler/');
// Ni lo que Firefox apunta por su cuenta: avisa de que deja de anclar la página
// cuando una animación la mueve muchas veces menos de un píxel, y eso no
// cambia nada de lo que se ve.
const cuentaDeFirefox = (mensaje) => /^\[JavaScript Warning: "Scroll anchoring was disabled in a scroll container because of too many consecutive adjustments/.test(mensaje.text());

// Cada pestaña vigilada, con la promesa de su vigilancia: quien vuelve a
// pedirla espera a la misma. Y los contextos que ya oyen las pestañas que nacen
// en ellos, con cuántas abrirá `nuevaPagina`, que las vigila con su
// etiqueta.
const VIGILADAS = new WeakMap();
const CONTEXTOS = new WeakSet();
const PROPIAS = new WeakMap();
// Una vez por documento, aunque lo pongan la pestaña y su contexto.
const DELATAR_BUCLES = () => {
  if (globalThis.__zovDelatando) return;
  globalThis.__zovDelatando = true;
  addEventListener('error', (e) => {
    if (/^ResizeObserver loop/.test(e.message)) console.error(`${e.message} (en ${location.hash || location.pathname})`);
  });
};

// Apuntar en `fallos` lo que una pestaña hace mal: sus excepciones, los errores
// y los avisos de la consola y los recursos que no llegan. Estos se oyen en la
// red, que dice cuál y si se provocó con `provocarFallo`. Lo que el navegador
// abandona al cambiar de pantalla no cuenta, y lo pedido fuera lo vigila
// `terceros`. Los avisos no rompen nada a la vista, pero los de Angular
// delatan, por ejemplo, un `@for` con claves repetidas (NG0955).
//
// Y las pestañas que se abren desde esta, desde que nacen: un oyente en el
// contexto las recibe antes de que escriban nada. Cada pestaña y cada contexto
// se vigilan una vez.
//
// El bucle de ResizeObserver no llega ni a la consola ni a `pageerror`: el
// navegador lo lanza en `window` y sigue. Un guion lo pasa a la consola, con la
// pantalla; como ha de entrar antes que la página, `vigilar` devuelve una
// promesa, y quien abre una pestaña la espera antes de cargar nada.
export function vigilar(page, fallos, etiqueta = '') {
  if (VIGILADAS.has(page)) return VIGILADAS.get(page);
  const marca = etiqueta ? ` (${etiqueta})` : '';
  const provocada = (r) => PROVOCADAS.get(page)?.has(r) ?? false;
  page.on('pageerror', e => fallos.push(`pageerror${marca}: ` + e.message));
  page.on('response', r => { if (r.status() >= 400 && !provocada(r.request())) fallos.push(`recurso${marca}: ${r.status()} ${r.url()}`); });
  page.on('requestfailed', r => {
    const motivo = r.failure()?.errorText ?? '';
    if (!abandonada(motivo) && !provocada(r)) fallos.push(`recurso${marca}: ${motivo} ${r.url()}`);
  });
  page.on('console', m => {
    if (delPropioPlaywright(m) || cuentaDeFirefox(m)) return;
    if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) fallos.push(`console${marca}: ` + m.text());
    else if (m.type() === 'warning') fallos.push(`aviso${marca}: ` + m.text());
  });
  // La pestaña que se abre desde esta (un enlace con Ctrl o Cmd) nace en su
  // contexto, ya cargando su primer documento. Por eso el guion que delata el
  // bucle se pone también en el contexto, que lo da desde ese documento, y el
  // contexto escucha la consola, para que Playwright mande la de la pestaña
  // nueva desde el primer renglón. Las que abre `nuevaPagina` en un contexto
  // compartido no son de esas: las vigila ella, con su etiqueta.
  const contexto = page.context?.();
  const guiones = [page.addInitScript(DELATAR_BUCLES)];
  if (contexto && !CONTEXTOS.has(contexto)) {
    CONTEXTOS.add(contexto);
    contexto.on('console', () => {});
    contexto.on('page', (otra) => {
      const propias = PROPIAS.get(contexto) ?? 0;
      if (propias) { PROPIAS.set(contexto, propias - 1); return; }
      vigilar(otra, fallos, etiqueta ? `${etiqueta}, aparte` : 'aparte');
    });
    if (contexto.addInitScript) guiones.push(contexto.addInitScript(DELATAR_BUCLES));
  }
  const vigilada = Promise.all([...guiones.map(g => g.catch(() => {})), vigia(page, marca)]).then(() => {});
  VIGILADAS.set(page, vigilada);
  return vigilada;
}

// La próxima pestaña que se abra en un contexto compartido es de quien la abre,
// que la vigila con su propia etiqueta: si el contexto ya está vigilado, su
// oyente la daría por abierta desde otra de sus pestañas.
export function propiaDelContexto(contexto) {
  if (CONTEXTOS.has(contexto)) PROPIAS.set(contexto, (PROPIAS.get(contexto) ?? 0) + 1);
}

// Retira de `fallos` lo que case con `patron` y se apuntó desde `desde`: lo que
// una sección provocó a propósito (una sala que no llega, un bucle de
// ResizeObserver). Se guarda `desde = fallos.length` al empezar la sección,
// antes de provocar nada: si se barriera la lista entera, un error parecido de
// una sección anterior se borraría antes de `fin()`, y la comprobación
// aprobaría. Devuelve lo retirado, en su orden.
export function retirarProvocados(fallos, desde, patron) {
  if (!Number.isInteger(desde) || desde < 0) throw new Error('retirarProvocados quiere desde dónde: el largo de `fallos` al empezar la sección');
  const retirados = [];
  for (let i = fallos.length - 1; i >= desde; i--) if (patron.test(fallos[i])) retirados.unshift(...fallos.splice(i, 1));
  return retirados;
}

// Como con «no dejar que los sitios guarden datos»: tocar el almacén, el de la
// pestaña o el del navegador, lanza un SecurityError. Para `addInitScript`, que
// lo pone antes de que cargue nada.
export function sinAlmacen() {
  for (const nombre of ['localStorage', 'sessionStorage']) {
    Object.defineProperty(window, nombre, { configurable: true, get() {
      throw new DOMException('Access is denied for this document.', 'SecurityError');
    } });
  }
}

// Y el almacén lleno, en la página abierta: guardar lanza un
// QuotaExceededError, en todas las claves o en las que empiezan por `prefijo`
// (`zovilop-estado`, la de la sesión). Lo guardado sigue ahí. Con
// `cabeLoGuardado`, como cuando se agota la cuota de verdad: solo cabe lo que no
// pese más que lo que hay en esa clave. `conCuota` lo devuelve como estaba.
export const sinCuota = (page, prefijo = '', cabeLoGuardado = false) => page.evaluate(([p, cabe]) => {
  window.__zovGuardar ??= Storage.prototype.setItem;
  Storage.prototype.setItem = function (clave, valor) {
    if (clave.startsWith(p) && !(cabe && valor.length <= this.getItem(clave)?.length)) throw new DOMException('Sin cuota', 'QuotaExceededError');
    return window.__zovGuardar.call(this, clave, valor);
  };
}, [prefijo, cabeLoGuardado]);
export const conCuota = (page) => page.evaluate(() => {
  if (window.__zovGuardar) Storage.prototype.setItem = window.__zovGuardar;
});

// Lo que nunca se lee en una pantalla: un valor que no llegó, una cuenta
// imposible, una fecha inválida o un objeto sin nombre. Lo buscan las dos
// herramientas que exploran, `estropear` y la sonda.
export const TEXTO_ROTO = /\b(undefined|NaN|null|Infinity|Invalid Date)\b|\[object Object\]/;

// La hoja de espaciado de WCAG 2.2, 1.4.12, como la pone el marcador con que
// se comprueba: renglones a 1,5 veces la letra, 2 tras cada párrafo, y 0,12
// entre letras y 0,16 entre palabras. Es la cifra de una norma: se escribe aquí
// una vez, y la usan las comprobaciones y la sonda.
export const ESPACIADO = '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }';

// Corre la hora del aparato `desfase` milisegundos, y nada más: `Date.now()` y
// `new Date()` la dan corrida, y lo demás de `Date` sigue igual. Para
// `addInitScript`, como `sinAlmacen`. Devuelve con qué correrla más, para quien
// la mueve después: la sonda, que duerme el aparato a ratos.
export function correrFecha(desfase) {
  const Original = Date;
  function Corrida(...a) {
    if (!new.target) return new Original(Original.now() + desfase).toString();
    return a.length ? new Original(...a) : new Original(Original.now() + desfase);
  }
  Object.setPrototypeOf(Corrida, Original);
  Corrida.prototype = Original.prototype;
  Object.defineProperty(Original.prototype, 'constructor', { value: Corrida, writable: true, configurable: true });
  // No enumerable, como el de fábrica: el `Date` del reloj de Playwright
  // (`page.clock`) copia los propios enumerables del que sustituye, y con este
  // `now` daría en `Date.now()` la hora corrida y en `new Date()` la fijada.
  Object.defineProperty(Corrida, 'now', { value: () => Original.now() + desfase, writable: true, configurable: true });
  globalThis.Date = Corrida;
  return (ms) => { desfase += ms; };
}

// La letra por defecto del navegador, en píxeles (la que eligen sus ajustes:
// 24 es «Muy grande» en Chrome), por CDP, y la de ancho fijo en la proporción
// de fábrica, 13 de 16. A diferencia de la del perfil, mueve también los cortes
// de las consultas de medio en rem. Devuelve con qué volver a ponerla.
export async function letraDelNavegador(page, px) {
  const cdp = await page.context().newCDPSession(page);
  const poner = () => cdp.send('Page.setFontSizes', { fontSizes: { standard: px, fixed: Math.round(px * 13 / 16) } });
  await poner();
  return poner;
}

// Lo que se elige en el perfil, guardado donde lo guarda él (`aparato.ts`), y
// que la aplicación aplica al arrancar: sin `recargar: false`, recarga hasta
// quedar quieta. Sin almacén (`sinAlmacen`) no se guarda, y se queda lo de
// fábrica. `null` quita la clave.
async function guardarComoElPerfil(page, clave, valor, recargar) {
  await page.evaluate(([c, v]) => {
    try { if (v === null) localStorage.removeItem(c); else localStorage.setItem(c, v); } catch { /* sin almacén */ }
  }, [clave, valor]);
  if (recargar) { await page.reload(); await quieto(page); }
}

// La letra del perfil: `grande` o `muy-grande`, o `normal`, que la quita.
export const letraDeLaCasa = (page, letra, { recargar = true } = {}) =>
  guardarComoElPerfil(page, CLAVES_DEL_APARATO.letra, letra === 'normal' ? null : letra, recargar);

// El tema del perfil: `oscuro` o `claro`, o `sistema`, que lo quita.
export const temaDeLaCasa = (page, tema, { recargar = true } = {}) =>
  guardarComoElPerfil(page, CLAVES_DEL_APARATO.tema, temaGuardado(tema), recargar);

// El aviso de la DEMO, apartado como a quien ya lo vio: la marca de la pestaña
// que lee `aviso-demo.component.ts` (`CLAVE_AVISO_VISTO`). Para
// `addInitScript`, que la pone antes de que Angular pinte; `nuevaPagina` lo
// hace sola, y lo piden a mano las que abren la pestaña por su cuenta. Sin
// almacén, no hay marca: el aviso sale, como saldría a quien visita.
export const SIN_AVISO = new Function(`try { sessionStorage.setItem(${JSON.stringify(CLAVE_AVISO_VISTO)}, 'true'); } catch { /* sin almacén */ }`);

// La barra de desplazamiento, sin carril en los tres motores. Playwright la
// oculta en Chromium (`--hide-scrollbars`) y en Firefox (una hoja con
// `scrollbar-width: none`), y no en WebKit, donde la de la DEMO
// (`::-webkit-scrollbar`, de 6 px) ocupa el suyo. WebKit evalúa las consultas
// de medios sin ese carril: con la ventana a 1024 px, la página se maqueta como
// a 1018, y lo que se comprueba justo en un punto de corte (768 o 1024 px) se
// vería con la maquetación de debajo. Se oculta como en Firefox, con una hoja
// adoptada, que no añade nada al documento.
const SIN_CARRIL_DE_DESPLAZAMIENTO = () => {
  const hoja = new CSSStyleSheet();
  hoja.replaceSync('* { scrollbar-width: none !important; }');
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, hoja];
};

// Lo que una comprobación lee de la página llega con los espacios con que se
// escribió: la aplicación une con uno duro cada cifra a lo que cuenta («10
// reglas») y cada signo a lo suyo (`signos.ts`), y eso no cambia lo que dice. Se
// cambian una vez las lecturas de Playwright. Lo que se compara dentro de la
// página, o con la expresión regular de un localizador, ve el texto como está:
// ahí se escribe `\s`.
const comoSeEscribio = (x) => typeof x === 'string' ? x.replace(/(?<=\d)\u00a0(?=[%\p{L}])|\u00a0(?=·)/gu, ' ')
  : Array.isArray(x) ? x.map(comoSeEscribio)
  : x && Object.getPrototypeOf(x) === Object.prototype ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, comoSeEscribio(v)])) : x;
let cambiadas = false;
function cambiarLasLecturas(page) {
  if (cambiadas) return;
  cambiadas = true;
  for (const clase of [page, page.locator('html')].map(Object.getPrototypeOf)) {
    for (const lectura of ['evaluate', 'evaluateAll', 'innerText', 'textContent', 'allInnerTexts', 'allTextContents'].filter((l) => l in clase)) {
      const suya = clase[lectura];
      clase[lectura] = async function (...con) { return comoSeEscribio(await suya.apply(this, con)); };
    }
  }
}

// Abrir una pestaña vigilada en la puerta de la DEMO, con su `viewport`.
//
// `reloj` instala el reloj falso; con un instante, empieza en él (`husos`, que
// viaja por encima de un cambio de hora). `fecha` también empieza en un
// instante, pero solo corre la hora del aparato (`correrFecha`): los plazos,
// los fotogramas y `performance`, con la que mide la sonda las respuestas y los
// saltos, siguen igual, y cada documento con su origen. `huso` emula el huso
// horario. `peticiones` apunta todo lo que la pestaña pide, para `terceros`,
// desde antes de la primera carga. `tactil` la abre como un teléfono, sin
// ratón. `densidad` le da esos píxeles del aparato por píxel CSS (1,25 o 1,5 en
// un Windows escalado, 2,625 en muchos Android): con una fraccionaria, bordes y
// anillos caen entre píxeles. `contexto` la abre en un navegador ya abierto
// (`browser.newContext()`), junto a sus otras pestañas: comparten
// `localStorage`, y no `sessionStorage`; la ventana y lo demás son los suyos.
export async function nuevaPagina(navegador, fallos, { viewport, reloj = false, fecha, etiqueta = '', conAviso = false, huso, peticiones, tactil = false, densidad, contexto } = {}) {
  const propias = { viewport: viewport ?? { width: 1400, height: 1200 },
                    ...(huso ? { timezoneId: huso } : {}),
                    ...(tactil ? { hasTouch: true, isMobile: true } : {}),
                    ...(densidad ? { deviceScaleFactor: densidad } : {}) };
  if (contexto) propiaDelContexto(contexto);
  const page = await (contexto ? contexto.newPage() : navegador.newPage(propias));
  cambiarLasLecturas(page);
  if (peticiones) page.on('request', r => peticiones.push(r.url()));
  // Con la máquina cargada, los treinta segundos de Playwright se quedan cortos.
  // Se da más plazo, sin aflojar la condición.
  page.setDefaultNavigationTimeout(90_000);
  await vigilar(page, fallos, etiqueta);
  // El reloj falso se instala antes de cargar: después la aplicación ya ha leído
  // la hora.
  if (reloj) await page.clock.install(reloj === true ? undefined : { time: reloj });
  if (fecha) await page.addInitScript(correrFecha, Date.parse(fecha) - Date.now());
  // Se aparta el aviso de la DEMO, que bloquea la portada tres segundos, con
  // `addInitScript`, que se ejecuta antes de que Angular pinte. `conAviso` lo
  // deja, para `aviso` y `accesible`.
  if (!conAviso) await page.addInitScript(SIN_AVISO);
  if (motorPedido() === 'webkit') await page.addInitScript(SIN_CARRIL_DE_DESPLAZAMIENTO);
  await page.addInitScript(VIGIA_DE_DESPLAZAMIENTOS);
  await page.goto(URL + '/#/login');
  // Se espera a que lleguen las tipografías: con `font-display: swap` el
  // respaldo se pinta antes.
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  // También aquí: no toda comprobación pasa por `svc`.
  await esperarAngular(page);
  // Y que la puerta esté pintada.
  await esperarA(page, 'e.puerta');
  await marcar(page);
  return page;
}

// Lo que sigue a la afirmación de que no hay ninguna de unas faltas: si las hay,
// cuáles.
export const salvo = (faltas, tras = ': ', entre = ', ') => faltas.length ? tras + faltas.join(entre) : '';

// El banco de un guion: dónde se apuntan los fallos, cómo se afirma y cómo se
// cierra el recuento. `ok` solo cuenta.
export function banco() {
  const fallos = [];
  // Lo que `ok` apunta ya se dijo al afirmarlo; lo demás de `fallos` (lo que
  // apunta `vigilar`: la consola, una página que falla, un recurso que no
  // llega) solo lo dice `fin()`.
  const afirmadas = [];
  let cerrado = false;
  // El primer fallo ya marca la salida, por si el guion no llega a `fin()`.
  const ok = (c, t) => {
    console.log((c ? '  ok  ' : '  FALLO ') + t);
    if (!c) { fallos.push(t); afirmadas.push(t); process.exitCode = 1; }
  };
  // Que no haya ninguna de estas faltas.
  const ninguno = (faltas, t, ...como) => ok(!faltas.length, t + salvo(faltas, ...como));
  const fin = () => {
    cerrado = true;
    console.log('\n' + (fallos.length ? `${fallos.length} ${fallos.length === 1 ? 'FALLO' : 'FALLOS'}:\n - ` + fallos.join('\n - ') : 'sin fallos'));
    salir(fallos.length ? 1 : 0);
  };
  // Si un error corta el guion antes de `fin()` (una espera que vence porque la
  // página falló), lo apuntado y no dicho es lo que mejor lo explica: se vuelca
  // al salir, con escritura síncrona, que es la que admite `exit`. Con su propio
  // encabezado: el ejecutor lo pone tras el error, no en su lugar.
  process.on('exit', (codigo) => {
    if (cerrado || !codigo) return;
    const quedan = [...afirmadas];
    const apuntados = fallos.filter(f => { const i = quedan.indexOf(f); if (i < 0) return true; quedan.splice(i, 1); return false; });
    if (apuntados.length) writeSync(process.stdout.fd, `\n${APUNTADO_ANTES}\n - ${apuntados.join('\n - ')}\n`);
  });
  return { fallos, ok, ninguno, fin };
}
// El encabezado de lo que se vuelca tras un error, que el ejecutor busca.
export const APUNTADO_ANTES = 'Lo que la vigilancia apuntó antes del error:';

// Una carpeta del temporal del sistema que se borra al salir: también si el
// guion acaba en una excepción (`exit` llega igual) o lo para una
// señal, la que manda el ejecutor a su grupo al interrumpirlo o al pasar
// el plazo, que se atiende para salir por `exit`. La usa la compilación de
// producción de abajo, que si no se quedaría ahí.
function carpetaQueSeBorra(prefijo) {
  const carpeta = mkdtempSync(join(tmpdir(), prefijo));
  process.on('exit', () => rmSync(carpeta, { recursive: true, force: true }));
  for (const [senal, numero] of [['SIGTERM', 15], ['SIGINT', 2]]) {
    if (!SENALES_ATENDIDAS.has(senal)) { SENALES_ATENDIDAS.add(senal); process.on(senal, () => process.exit(128 + numero)); }
  }
  return carpeta;
}
const SENALES_ATENDIDAS = new Set();

// La compilación de producción, la de `npm run build`
// (`herramientas/construir.mjs`), para `compila` y `paquete`: en una carpeta
// del temporal que se borra al salir, porque la de fábrica pisaría y borraría
// el `dist/` de `npm run build`, también mientras `npm run preview` lo sirve.
// Sin colores, que llegarían al informe de abajo como secuencias de escape. Da
// lo que devolvió `spawnSync` (`compilado`), la carpeta (`salida`) y la que se
// serviría (`raiz`, o `null` si no hay `index.html`).
// Y lo que la compilación dice de sí misma, leído de lo que escribe para
// máquinas, no de lo que pinta para personas:
//   - su informe (`informe`, con `NG_BUILD_LOGS_JSON`): sus errores y sus
//     avisos, cada uno entero;
//   - el metafile del empaquetador (`metafile`, `browser-stats.json`, con
//     `--stats-json`): cada fichero del paquete con sus bytes, su punto de
//     entrada, lo que lleva del fuente (`inputs`) y lo que importa, al cargarse
//     (`import-statement`) o al llegar a una sala (`dynamic-import`).
// Cada uno, `null` si no se deja leer. Ninguno cambia el paquete.
export function compilarProduccion(prefijo) {
  const salida = carpetaQueSeBorra(prefijo);
  const compilado = spawnSync(process.execPath, [NG, 'build', '--configuration', 'production', '--stats-json', '--progress=false', '--output-path', salida], {
    cwd: fileURLToPath(new globalThis.URL('..', import.meta.url)), encoding: 'utf8', timeout: 300_000,
    env: { ...process.env, NG_BUILD_LOGS_JSON: '1', FORCE_COLOR: '0' }
  });
  const leido = (texto) => { try { return JSON.parse(texto); } catch { return null; } };
  const stats = join(salida, 'browser-stats.json');
  // El informe va solo en la salida, desde su primera llave.
  const escrito = compilado.stdout ?? '';
  return {
    compilado, salida, raiz: carpetaServible(salida),
    informe: leido(escrito.slice(Math.max(0, escrito.search(/^\{$/m)))),
    metafile: existsSync(stats) ? leido(readFileSync(stats, 'utf8')) : null
  };
}

// Los trozos que el arranque de un paquete (`main.ts`) importa al cargarse, y
// los que importan estos, según su metafile: los que el índice ha de anunciar
// con `<link rel="modulepreload">` para que el navegador los pida sin esperar
// a leerlo. Los anuncia Angular, diez como mucho; con Angular 22.3 no hay
// ninguno, porque el empaquetador lo junta todo en el arranque. Lo que importa
// al llegar a una sala no cuenta. Los leen `compila` y `paquete`.
export function trozosDelArranque(metafile) {
  const salidas = metafile?.outputs ?? {};
  const arranque = Object.keys(salidas).find(f => salidas[f].entryPoint === 'main.ts');
  if (!arranque) throw new Error('el metafile de la compilación no trae el arranque (`main.ts`)');
  const trozos = [];
  for (const pendientes = [arranque]; pendientes.length;) {
    for (const { path, kind } of salidas[pendientes.shift()]?.imports ?? []) {
      if (kind === 'import-statement' && path !== arranque && !trozos.includes(path)) { trozos.push(path); pendientes.push(path); }
    }
  }
  return trozos;
}

// Termina el proceso cuando lo escrito ha salido. `process.exit()` a secas no
// espera a la tubería, y el ejecutor perdería el recuento y las líneas «FALLO».
export function salir(codigo) {
  process.exitCode = codigo;
  let pendientes = 2;
  const vaciada = () => { if (--pendientes === 0) process.exit(); };
  process.stdout.write('', vaciada);
  process.stderr.write('', vaciada);
}

// El arranque: el Chromium de la máquina, el banco y la sesión con su ventana.
// Cada `nuevaSesion` puede pedir lo suyo (otro alto, reloj falso, etiqueta).
// `banco` va aparte porque `compila` cuenta sin navegador.
//
// Con `ZOVILOP_MOTOR=firefox` o `webkit`, el de Playwright de ese motor: la DEMO
// promete también Firefox y Safari, y la CI pasa en ellos unas pocas al avanzar
// `main`. Lo que solo tiene Chromium (CDP) se salta o no se usa en esas.
export const MOTORES = ['chromium', 'firefox', 'webkit'];
export function motorPedido() {
  const motor = process.env.ZOVILOP_MOTOR || 'chromium';
  if (!MOTORES.includes(motor)) throw new Error(`ZOVILOP_MOTOR quiere ${MOTORES.join(', ')}, y ha recibido «${motor}».`);
  return motor;
}
export async function abrirNavegador(viewport) {
  const playwright = await import('playwright');
  const motor = motorPedido();
  const b = motor === 'chromium'
    ? await playwright.chromium.launch({ executablePath: chromiumDeLaMaquina(playwright.chromium) })
    : await playwright[motor].launch();
  const { fallos, ok, fin: contarFallos } = banco();
  const nuevaSesion = (opciones = {}) => nuevaPagina(b, fallos, { viewport, ...opciones });
  return {
    b, fallos, ok, nuevaSesion,
    // Abrir pestaña, entrar con un rol e ir a una sala (opcional; `null`, sin
    // ella). La pestaña se abre con las `opciones` de `nuevaSesion` (otra
    // ventana, la zona, la etiqueta…). Para otra cosa, `nuevaSesion` y `entrar`.
    ir: async (rol, fase, ruta, opciones) => {
      const page = await nuevaSesion(opciones);
      await entrar(page, rol, fase);
      if (ruta) { await page.goto(URL + ruta); await quieto(page); }
      return page;
    },
    // Abrir pestaña en la sala de votación, con un duelo servido.
    enLaSala: async () => {
      const page = await nuevaSesion();
      await enLaSalaDeVotar(page);
      return page;
    },
    // Cierra el navegador antes de contar, que termina el proceso.
    fin: async () => { await b.close(); contarFallos(); }
  };
}

// Una sección de un guion: su título, que el ejecutor lee en la salida para
// decir dónde iba la que falla, y lo que hace con su pestaña, que se cierra al
// acabar. `pestana` es la promesa de la pestaña, como la dan `ir` y `enLaSala`.
export async function seccion(titulo, pestana, fn) {
  console.log(`\n— ${titulo} —`);
  const page = await pestana;
  await fn(page);
  await page.close();
}

// Confirma en pantalla el calendario que propone el formulario de un comicio
// que nace (despliegue o convocatoria), con la zona pedida.
export async function confirmarCalendario(page, { huso = 'UTC' } = {}) {
  await page.getByLabel('Zona horaria', { exact: true }).fill(huso);
  await quieto(page);
  await page.getByRole('checkbox', { name: /Confirmo estas fechas/ }).check();
  await quieto(page);
}

// Desplegar una casa desde Espacios, ya en la pantalla: su nombre, el de quien
// la funda, el calendario que propone el formulario, confirmado en UTC, y el
// botón. Las que piden otra zona o un vínculo lo escriben a mano.
export async function desplegarCasa(page, organizacion, anfitrion) {
  await page.locator('#nombre-de-la-organizacion').fill(organizacion);
  await page.locator('#anfitrion-de-la-casa').fill(anfitrion);
  await confirmarCalendario(page);
  await page.getByRole('button', { name: 'Desplegar la casa', exact: true }).click();
  await asentado(page, 800);
}

// «Visitar» una casa pide antes el motivo: se escribe uno y se inicia la
// visita. Deja la pregunta cerrada.
export async function visitarConMotivo(page, boton, motivo = 'Revisión de soporte') {
  if (boton) await boton.click();
  const pregunta = page.locator('dialog[data-motivo-de-la-visita]');
  await pregunta.waitFor({ state: 'visible', timeout: 5000 });
  await pregunta.locator('#motivo-de-la-visita').fill(motivo);
  await pregunta.locator('[data-iniciar-la-visita]').click();
  await pregunta.waitFor({ state: 'detached', timeout: 5000 });
}

// axe y las reglas que aquí se exigen: las de fábrica, y las apagadas que miden
// un criterio A o AA:
//   - el tamaño de lo que se pulsa (WCAG 2.2, 2.5.8: 24 px o hueco);
//   - la orientación, que no se impone (1.3.4);
//   - las tablas, con sus encabezados y sin un título de mentira (1.3.1).
// La de lo que se lee, en el nombre (2.5.3), se aplica de fábrica en la versión
// fijada; se pide igual, para que no se apague si otra la deja fuera. Lo pasan
// `accesible` y otras comprobaciones, en pantallas quietas, y la sonda, a mitad
// de paseo: con una sola lista no se separan.
export const AXE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

// Se ejecuta en la página, con `AXE` ya cargado: cada infracción con sus nodos,
// y de cada nodo, si es de tamaño, lo que tiene cerca (lo que lo tapa o se le
// arrima), para ir a mirarlo.
//
// Un rótulo que solo deja fuera la nota de su propio `aria-describedby` (y lo
// escondido al oído, el número de paso) no es una discrepancia. Con
// `sinLoQueFlota`, a mitad de paseo, tampoco es pequeño lo que asoma bajo lo
// que flota (la barra clavada arriba, un desplegable abierto) ni lo que queda
// fuera de la ventana; el vecino que flota con lo medido, o del mismo modo, sí
// cuenta. Lo pone a prueba `accesible`, al final.
export async function infraccionesDeAxe({ sinLoQueFlota = false } = {}) {
  const { violations } = await window.axe.run(document, { rules: {
    'target-size': { enabled: true }, 'css-orientation-lock': { enabled: true },
    'td-has-header': { enabled: true }, 'table-fake-caption': { enabled: true },
    'label-content-name-mismatch': { enabled: true } } });
  const limpio = (t) => (t || '').replace(/\s+/g, ' ').trim();
  const conSuNota = ({ target }) => {
    const e = target.length === 1 && document.querySelector(target[0]);
    const notas = !e ? [] : (e.getAttribute('aria-describedby') || '').split(/\s+/)
      .map((id) => id && document.getElementById(id)).filter((n) => n && e.contains(n));
    if (!notas.length) return false;
    const partes = [];
    const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      if (!notas.some((d) => d.contains(n)) && !n.parentElement.closest('[aria-hidden="true"]')) partes.push(n.textContent);
    }
    return limpio(partes.join(' ')) === limpio(e.getAttribute('aria-label'));
  };
  const desplegados = [...document.querySelectorAll('[aria-expanded="true"][aria-controls]')]
    .map((b) => document.getElementById(b.getAttribute('aria-controls')))
    .filter((p) => p && ['absolute', 'fixed'].includes(getComputedStyle(p).position));
  // Los ejes en que no se mueve al desplazar: lo fijo, en los dos; lo pegado,
  // en el de su borde, mientras está en él. La barra, pegada arriba, no sube
  // con la página; la columna de la acción, pegada a la derecha, no va a lo
  // ancho con su tabla, pero sube y baja con la página como lo demás. Y lo
  // pegado que aún no ha llegado a su borde, o que su contenedor ya empuja, va
  // con la página: la barra de guardar, pegada abajo, sube con su formulario
  // cuando se lee lo de debajo, y pasa bajo la barra de arriba como él.
  const puerto = (x) => {
    for (let p = x.parentElement; p && p !== document.documentElement; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (![s.overflowX, s.overflowY].every((o) => o === 'visible' || o === 'clip')) {
        const r = p.getBoundingClientRect();
        const izquierda = r.left + p.clientLeft, arriba = r.top + p.clientTop;
        return { izquierda, arriba, derecha: izquierda + p.clientWidth, abajo: arriba + p.clientHeight };
      }
    }
    return { izquierda: 0, arriba: 0, derecha: document.documentElement.clientWidth, abajo: innerHeight };
  };
  const ejes = (x) => {
    const s = getComputedStyle(x);
    if (s.position === 'fixed') return 'xy';
    if (s.position !== 'sticky') return '';
    const r = x.getBoundingClientRect(), p = puerto(x);
    const en = (lado, distancia) => s[lado] !== 'auto' && Math.abs(distancia - parseFloat(s[lado])) < 1;
    return (en('top', r.top - p.arriba) || en('bottom', p.abajo - r.bottom) ? 'y' : '')
      + (en('left', r.left - p.izquierda) || en('right', p.derecha - r.right) ? 'x' : '');
  };
  const fijoDe = (e) => {
    for (let x = e; x; x = x.parentElement) if (ejes(x)) return x;
    return null;
  };
  const quietoEn = (e) => {
    let q = '';
    for (let x = e; x; x = x.parentElement) q += ejes(x);
    return q;
  };
  // Tapa lo que flota si el objetivo no va dentro: un desplegable que no lo
  // contiene, o algo fijo, si el objetivo pasa por debajo al desplazarse en un
  // eje en que lo fijo no se mueve.
  const flota = (e, objetivo) => {
    const panel = desplegados.find((p) => p.contains(e));
    if (panel) return !panel.contains(objetivo);
    const fijo = fijoDe(e);
    if (!fijo || fijo.contains(objetivo)) return false;
    const suyo = quietoEn(objetivo);
    return [...quietoEn(fijo)].some((eje) => !suyo.includes(eje));
  };
  // Lo que lo tapa lo dice su comprobación `target-size`; la de los vecinos
  // (`target-offset`) los cuenta desde lo poco que asoma. Y si todo lo que
  // tiene cerca flota, lo que axe admite por el hueco que lo rodea (un enlace
  // de 20 px con aire alrededor) solo lo pierde al pasar bajo la barra.
  const cerca = (cs) => cs.flatMap((c) => c.relatedNodes ?? []);
  // Ni lo que no asoma: fuera de la ventana, o con su centro bajo lo que flota.
  // axe mide el aire con lo poco que ve de él y de sus vecinos: unos filtros de
  // la Verificación, uno por encima de la ventana y otro bajo la barra, se
  // quedan en 16 px.
  const noAsoma = (objetivo) => {
    const r = objetivo.getBoundingClientRect();
    if (r.bottom <= 0 || r.top >= innerHeight || r.right <= 0 || r.left >= innerWidth) return true;
    const encima = document.elementFromPoint(Math.min(Math.max((r.left + r.right) / 2, 0), innerWidth - 1),
      Math.min(Math.max((r.top + r.bottom) / 2, 0), innerHeight - 1));
    return !!encima && !objetivo.contains(encima) && flota(encima, objetivo);
  };
  const bajoLoQueFlota = ({ target, any, all, none }) => {
    const objetivo = document.querySelector(target[0]);
    const flotan = (cs) => {
      const nodos = cerca(cs).map((r) => document.querySelector(r.target[0]));
      return nodos.length > 0 && nodos.every((e) => e && flota(e, objetivo));
    };
    return !!objetivo && (noAsoma(objetivo) || flotan(any.filter((c) => c.id === 'target-size')) || flotan([...any, ...all, ...none]));
  };
  return violations
    .map((v) => v.id === 'label-content-name-mismatch' ? { ...v, nodes: v.nodes.filter((n) => !conSuNota(n)) }
      : v.id === 'target-size' && sinLoQueFlota ? { ...v, nodes: v.nodes.filter((n) => !bajoLoQueFlota(n)) } : v)
    .filter((v) => v.nodes.length)
    .map((v) => ({ id: v.id, impacto: v.impact, nodos: v.nodes.map((n) => ({
      donde: n.target.join(' '),
      resumen: (n.failureSummary || '').split('\n').slice(1, 2).join(' ').trim(),
      cerca: v.id === 'target-size' ? cerca([...n.any, ...n.all, ...n.none])[0]?.target.join(' ') ?? null : null })) }));
}

// Se ejecuta en la página: lo que no ve ningún auditor, el anillo del foco,
// entero. De lo enfocado con el teclado se mide su anillo, donde se pinta
// (el del radio escondido de `app-opciones`, en su rótulo), frente a cada
// contenedor que recorta, también en las esquinas: lo que se desplaza, la
// tarjeta que redondea sus filas y lo que recorta con `clip-path: inset(…)`. Y
// frente a la ventana, en lo fijo o clavado, que no se mueve, y en lo que pasa
// del principio o del final de la página. Nada enfocable se queda sin anillo.
//
// Con `todo` (`accesible`, tras un tabulador, que da el foco de teclado) se
// enfoca y se mide cada cosa enfocable de la página; sin él (`ajustes`,
// `dialogo` y la sonda), lo que tiene el foco, si lo tiene con anillo.
export const anillosRecortados = conEnfocable((ENFOCABLE, { todo = true } = {}) => {
  const px = (v) => parseFloat(v) || 0;
  const ESQUINAS = [['TopLeft', -1, -1], ['TopRight', 1, -1], ['BottomRight', 1, 1], ['BottomLeft', -1, 1]];
  const medir = (e) => {
    const pinta = e.getBoundingClientRect().width > 1 ? e : e.nextElementSibling;
    if (!pinta) return null;
    // La transición del contorno lo hace crecer: se mira donde acaba.
    pinta.getAnimations().forEach(an => an.finish());
    const s = getComputedStyle(pinta), q = pinta.getBoundingClientRect();
    const nombre = (e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40) || e.tagName.toLowerCase();
    if (s.outlineStyle === 'none' || !px(s.outlineWidth)) return `«${nombre}», sin anillo`;
    const fuera = px(s.outlineOffset) + px(s.outlineWidth);
    const anillo = { l: q.left - fuera, t: q.top - fuera, r: q.right + fuera, b: q.bottom + fuera };
    let pegado = false;
    for (let a = pinta; a && !pegado; a = a.parentElement) pegado = /^(fixed|sticky)$/.test(getComputedStyle(a).position);
    const raiz = document.documentElement;
    const ventana = [
      ['izquierda', anillo.l < -0.5, scrollX <= 0], ['derecha', anillo.r > raiz.clientWidth + 0.5, scrollX + raiz.clientWidth >= raiz.scrollWidth - 1],
      ['arriba', anillo.t < -0.5, scrollY <= 0], ['abajo', anillo.b > raiz.clientHeight + 0.5, scrollY + raiz.clientHeight >= raiz.scrollHeight - 1]
    ].filter(([, sale, tope]) => sale && (pegado || tope)).map(([lado]) => lado);
    if (ventana.length) return `«${nombre}», por la ventana (${ventana.join(', ')})`;
    // De cada esquina, su punto más metido: el anillo sigue la curva de lo
    // que rodea, abierta o cerrada según su separación; sin curva, un ángulo.
    const puntas = ESQUINAS.map(([k, dx, dy]) => {
      const curva = Math.min(px(s[`border${k}Radius`]), q.width / 2, q.height / 2);
      const r = (curva ? Math.max(0, curva + fuera) : 0) * (1 - Math.SQRT1_2);
      return [dx < 0 ? anillo.l + r : anillo.r - r, dy < 0 ? anillo.t + r : anillo.b - r];
    });
    // Lo que sale del recuadro [l, t, r, b], de esquinas redondeadas con los
    // radios `curvas` (arriba a la izquierda, arriba a la derecha, abajo a la
    // derecha, abajo a la izquierda).
    const salidas = (l, t, r, b, curvas) => {
      const lados = [];
      if (anillo.l < l - 0.5) lados.push('izquierda');
      if (anillo.r > r + 0.5) lados.push('derecha');
      if (anillo.t < t - 0.5) lados.push('arriba');
      if (anillo.b > b + 0.5) lados.push('abajo');
      if (!lados.length) ESQUINAS.forEach(([, dx, dy], n) => {
        const rc = Math.max(0, Math.min(curvas[n], (r - l) / 2, (b - t) / 2));
        if (!rc) return;
        const cx = dx < 0 ? l + rc : r - rc, cy = dy < 0 ? t + rc : b - rc;
        const [x, y] = puntas[n];
        if ((x - cx) * dx > 0 && (y - cy) * dy > 0 && Math.hypot(x - cx, y - cy) > rc + 0.5) lados.push('esquina');
      });
      return lados;
    };
    const quien = (a) => `${a.tagName.toLowerCase()}${[...a.classList].slice(0, 2).map(c => '.' + c).join('')}`;
    // `clip-path: inset(…)` recorta a todo lo de dentro, también a lo fijo, y
    // al propio anillo: respecto de la caja con su borde, cada lado en píxeles
    // o en tanto por ciento de su alto o su ancho, y sus esquinas, con `round`.
    // Salvo lo que sube a la capa de arriba (un diálogo modal, un popover
    // abierto), que ya no está dentro de nada.
    for (let a = pinta, arriba = false; a && a !== raiz && !arriba; a = a.parentElement) {
      arriba = a.matches('dialog:modal, [popover]:popover-open');
      const m = getComputedStyle(a).clipPath.match(/^inset\((.*)\)$/);
      if (!m) continue;
      const c = a.getBoundingClientRect();
      const [cortes, redondeo = ''] = m[1].split(/\s+round\s+/);
      const cuatro = (v) => [v[0], v[1] ?? v[0], v[2] ?? v[0], v[3] ?? v[1] ?? v[0]];
      const [ct, cr, cb, cl] = cuatro(cortes.trim().split(/\s+/))
        .map((v, i) => v.endsWith('%') ? parseFloat(v) / 100 * (i % 2 ? c.width : c.height) : px(v));
      const curvas = redondeo ? cuatro(redondeo.split('/')[0].trim().split(/\s+/))
        .map((v) => v.endsWith('%') ? parseFloat(v) / 100 * Math.min(c.width, c.height) : px(v)) : [0, 0, 0, 0];
      const lados = salidas(c.left + cl, c.top + ct, c.right - cr, c.bottom - cb, curvas);
      if (lados.length) return `«${nombre}», por ${quien(a)}, que recorta su contorno (${[...new Set(lados)].join(', ')})`;
    }
    // Lo fijo no lo recorta nada más; lo de posición absoluta, solo desde el
    // contenedor con posición que lo sitúa.
    if (s.position === 'fixed') return null;
    let absoluto = s.position === 'absolute';
    for (let a = pinta.parentElement; a && a !== raiz; a = a.parentElement) {
      const sa = getComputedStyle(a);
      if (absoluto) {
        if (sa.position === 'static' && sa.transform === 'none') continue;
        absoluto = sa.position === 'absolute';
      }
      if (sa.overflowX !== 'visible' || sa.overflowY !== 'visible') {
        // Por dentro del borde y sin la barra de desplazamiento; de lado, solo
        // si recorta de lado, y de alto, si de alto. Y en la curva de cada
        // esquina de la caja, por dentro de su borde.
        const c = a.getBoundingClientRect();
        const l = c.left + px(sa.borderLeftWidth), t = c.top + px(sa.borderTopWidth);
        const x = sa.overflowX !== 'visible', y = sa.overflowY !== 'visible';
        const lados = salidas(x ? l : -Infinity, y ? t : -Infinity, x ? l + a.clientWidth : Infinity, y ? t + a.clientHeight : Infinity,
          ESQUINAS.map(([k, dx]) => px(sa[`border${k}Radius`]) - px(dx < 0 ? sa.borderLeftWidth : sa.borderRightWidth)));
        if (lados.length) return `«${nombre}», por ${quien(a)} (${[...new Set(lados)].join(', ')})`;
      }
      if (sa.position === 'fixed') break;
    }
    return null;
  };
  if (!todo) {
    // Lo enfocado, también lo que enfoca el navegador por su cuenta, como lo
    // que se desplaza (Chrome y Firefox lo ponen en el tabulador); no lo que
    // la aplicación enfoca para anunciarlo (`tabindex="-1"`, sin anillo).
    const e = document.activeElement;
    if (!e || e === document.body || e === document.documentElement || e.matches('[tabindex="-1"]')
      || !e.matches(':focus-visible') || !e.checkVisibility({ visibilityProperty: true })) return [];
    const malo = medir(e);
    return malo ? [malo] : [];
  }
  const malos = [];
  for (const e of document.querySelectorAll(ENFOCABLE)) {
    if (!e.checkVisibility({ visibilityProperty: true })) continue;
    e.focus();
    if (document.activeElement !== e) continue;
    const malo = medir(e);
    if (malo) malos.push(malo);
  }
  document.activeElement?.blur?.();
  return malos;
});

// El anillo de lo enfocado, a 3:1 de lo que tiene debajo (WCAG 1.4.11) por
// algún lado. En el centro de su trazo, arriba, a la derecha, abajo y a la
// izquierda, se compone el fondo de lo que hay en ese punto, de abajo arriba:
//   - primero el lienzo, que pinta el fondo de `html` o, si no lo tiene, el
//     del cuerpo, y el del cuerpo por su caja. Van aparte porque, con una
//     ventana modal abierta, son inertes y `elementsFromPoint` no los da (en
//     el hueco del carril que guarda la página no da nada, y el lienzo es lo
//     que se ve);
//   - luego lo demás que cubre el punto con su caja; de una ventana modal,
//     también su telón (`::backdrop`), debajo de ella y fuera de su caja.
// Los colores se leen con un lienzo de un píxel: la hoja da `oklch()`. Lo que
// pinta un degradado no se sabe medir, y se deja; y con los colores forzados,
// los elige quien lee.
// El anillo de lo que se enfoca sin verse lo pinta lo de al lado, como en
// `anillosRecortados`.
//
// Sin `todo`, mide lo enfocado y da `[quién, cuánto]`, o nada si se ve: la
// sonda, tras cada tecla, y `dialogo`. Con `todo`, enfoca una a una las cosas
// enfocables que se ven y da la lista de las que no (`accesible`); quien la
// llama ha tabulado antes, para que el anillo sea el del teclado.
export const anilloSinContraste = conEnfocable(conColores(({ rgba, sobre, razon }, ENFOCABLE, { todo = false } = {}) => {
  if (matchMedia('(forced-colors: active)').matches) return todo ? [] : null;
  // Un color, o nada si es del todo transparente.
  const color = (c) => { const x = rgba(c); return x[3] ? x : null; };
  const raiz = document.documentElement, cuerpo = document.body;
  const cubre = (el, x, y) => { const c = el.getBoundingClientRect(); return x >= c.left && x < c.right && y >= c.top && y < c.bottom; };
  const deRaiz = color(getComputedStyle(raiz).backgroundColor), deCuerpo = cuerpo && color(getComputedStyle(cuerpo).backgroundColor);
  const medir = (e) => {
    const pinta = e.getBoundingClientRect().width > 1 ? e : e.nextElementSibling;
    if (!pinta) return null;
    pinta.getAnimations().forEach((an) => an.finish());
    const s = getComputedStyle(pinta);
    if (s.outlineStyle === 'none' || !parseFloat(s.outlineWidth)) return null;
    const anillo = color(s.outlineColor);
    if (!anillo) return null;
    const r = pinta.getBoundingClientRect(), d = (parseFloat(s.outlineOffset) || 0) + parseFloat(s.outlineWidth) / 2;
    let mejor = null;
    for (const [x, y] of [[r.left + r.width / 2, r.top - d], [r.right + d, r.top + r.height / 2], [r.left + r.width / 2, r.bottom + d], [r.left - d, r.top + r.height / 2]]) {
      if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) continue;
      let fondo = sobre(deRaiz ?? deCuerpo ?? [255, 255, 255, 1], [255, 255, 255, 1]);
      if (deRaiz && deCuerpo && cubre(cuerpo, x, y)) fondo = sobre(deCuerpo, fondo);
      for (const el of document.elementsFromPoint(x, y).reverse()) {
        if (el === raiz || el === cuerpo) continue;
        for (const [es, vale] of [[el.matches('dialog:modal') && getComputedStyle(el, '::backdrop'), true], [getComputedStyle(el), cubre(el, x, y)]]) {
          if (!es || !vale) continue;
          if (/gradient/.test(es.backgroundImage)) return null;
          const c = color(es.backgroundColor);
          if (c) fondo = sobre(c, fondo);
        }
      }
      const contraste = razon(sobre(anillo, fondo), fondo);
      if (!mejor || contraste > mejor.razon) mejor = { razon: contraste, fondo };
    }
    if (!mejor || mejor.razon >= 3) return null;
    const nombre = `<${e.tagName.toLowerCase()}> «${(e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40)}»`;
    return [nombre, `a ${mejor.razon.toFixed(2).replace('.', ',')}:1 de rgb(${mejor.fondo.slice(0, 3).map(Math.round).join(', ')}) por su mejor lado`];
  };
  if (!todo) {
    const e = document.activeElement;
    return !e || e === cuerpo ? null : medir(e);
  }
  const malos = [];
  for (const e of document.querySelectorAll(ENFOCABLE)) {
    if (!e.checkVisibility({ visibilityProperty: true })) continue;
    e.focus();
    if (document.activeElement !== e) continue;
    const malo = medir(e);
    if (malo) malos.push(malo.join(', '));
  }
  document.activeElement?.blur?.();
  return malos;
}));

// El texto que pisa a otro de su misma capa (para `page.evaluate`): el que se
// sale de una caja de alto fijo sin que nada lo recorte cae sobre lo de debajo,
// y ni la página se ensancha ni nada se corta. Lo que flota, va fijo o se pega
// (un menú, una barra, la columna clavada de una tabla, una ventana) tapa a
// propósito lo que cubre, y se compara solo con lo suyo. Cuenta lo que se ve
// de cada renglón dentro de lo que lo recorta, y solo si se pisan de verdad, en
// un tercio del menor: dos renglones muy juntos de un título se rozan sin
// taparse. Con `vista` (la sonda, tras cada paso), solo lo que está en la
// ventana. Da cada pareja, con el que está más abajo primero.
export function textoQuePisa({ vista = false } = {}) {
  const estilos = new Map();
  const estilo = (e) => { let s = estilos.get(e); if (!s) estilos.set(e, s = getComputedStyle(e)); return s; };
  const capaDe = (e) => {
    for (let a = e; a && a !== document.body; a = a.parentElement) {
      if (/^(absolute|fixed|sticky)$/.test(estilo(a).position) || a.matches('dialog[open], :popover-open')) return a;
    }
    return document.body;
  };
  const vistoDe = (e) => {
    const v = { l: -Infinity, t: vista ? 0 : -Infinity, r: Infinity, b: vista ? innerHeight : Infinity };
    for (let a = e; a && a !== document.body; a = a.parentElement) {
      const s = estilo(a), recorta = s.clipPath !== 'none';
      const enX = recorta || s.overflowX !== 'visible', enY = recorta || s.overflowY !== 'visible';
      if (enX || enY) {
        const q = a.getBoundingClientRect();
        if (enX) { v.l = Math.max(v.l, q.left); v.r = Math.min(v.r, q.right); }
        if (enY) { v.t = Math.max(v.t, q.top); v.b = Math.min(v.b, q.bottom); }
      }
      if (s.position === 'fixed') break;
    }
    return v;
  };
  const renglones = [];
  const textos = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let t = textos.nextNode(); t; t = textos.nextNode()) {
    const e = t.parentElement;
    if (!t.data.trim() || !e || e.closest('[aria-hidden="true"], .sr-only, input, textarea, select, script, style, template')) continue;
    const caja = e.getBoundingClientRect();
    if (vista && (caja.bottom < 0 || caja.top > innerHeight)) continue;
    if (!e.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
    const v = vistoDe(e), capa = capaDe(e);
    const rango = document.createRange();
    rango.selectNodeContents(t);
    for (const q of rango.getClientRects()) {
      const l = Math.max(q.left, v.l), r = Math.min(q.right, v.r), arr = Math.max(q.top, v.t), aba = Math.min(q.bottom, v.b);
      if (r - l >= 2 && aba - arr >= 2) renglones.push({ t, e, capa, l, r, arr, aba });
    }
  }
  renglones.sort((x, y) => x.arr - y.arr);
  const nombre = (e) => e.tagName.toLowerCase() + [...e.classList].slice(0, 3).map((c) => '.' + c).join('');
  const texto = (t) => t.data.trim().replace(/\s+/g, ' ').slice(0, 30);
  const pisan = new Set();
  for (let i = 0; i < renglones.length && pisan.size < 10; i++) {
    const a = renglones[i];
    for (let j = i + 1; j < renglones.length && renglones[j].arr < a.aba; j++) {
      const z = renglones[j];
      if (z.t === a.t || z.capa !== a.capa) continue;
      const ancho = Math.min(a.r, z.r) - Math.max(a.l, z.l), alto = Math.min(a.aba, z.aba) - z.arr;
      const menor = Math.min((a.r - a.l) * (a.aba - a.arr), (z.r - z.l) * (z.aba - z.arr));
      if (ancho >= 3 && alto >= 3 && ancho * alto >= menor / 3) {
        pisan.add(`«${texto(z.t)}» <${nombre(z.e)}> sobre «${texto(a.t)}» <${nombre(a.e)}>, en ${Math.round(ancho)}px por ${Math.round(alto)}px`);
      }
    }
  }
  return [...pisan];
}

// El control o la chapa que asoma de su recuadro (para `page.evaluate`): el
// que pasa el borde del antepasado que lo enmarca, el primero con borde a los
// dos lados o con fondo, sin que nada entre medias lo recorte o se desplace.
// Así se saldrían los botones de la calculadora de la metodología a 390 px con
// la letra del navegador a 28 px, sin ensanchar la página ni cortar nada; y la
// chapa, que no encoge, con un texto que no quepa. Lo que flota o va fijo se
// mira con su capa, si la enmarca. Con `vista` (la sonda, tras cada paso), solo
// lo que está en la ventana; con `dentro`, solo lo de ahí (`main`, en
// `ajustes`).
export function fueraDeSuRecuadro({ vista = false, dentro = 'body' } = {}) {
  const estilos = new Map();
  const estilo = (e) => { let s = estilos.get(e); if (!s) estilos.set(e, s = getComputedStyle(e)); return s; };
  const transparente = (c) => /^(transparent|rgba\(\d+, \d+, \d+, 0\))$/.test(c);
  const raya = (s, lado) => parseFloat(s[`border${lado}Width`]) >= 1 && !/^(none|hidden)$/.test(s[`border${lado}Style`]) && !transparente(s[`border${lado}Color`]);
  const nombre = (e) => e.tagName.toLowerCase() + [...e.classList].slice(0, 3).map((c) => '.' + c).join('');
  const malos = [];
  for (const el of document.querySelectorAll(`${dentro} :is(button, a[href], input:not([type="hidden"]), select, textarea, span[data-contador], [role="button"], [role="tab"], [tabindex="0"], .chapa)`)) {
    if (el.closest('[aria-hidden="true"], .sr-only')) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1 || (vista && (r.bottom < 0 || r.top > innerHeight))) continue;
    if (!el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || /^(absolute|fixed)$/.test(estilo(el).position)) continue;
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      const s = estilo(a);
      if (s.overflowX !== 'visible' || s.overflowY !== 'visible' || s.clipPath !== 'none') break;
      const fondo = !transparente(s.backgroundColor) || s.backgroundImage !== 'none';
      const ancho = fondo || (raya(s, 'Left') && raya(s, 'Right')), alto = fondo || (raya(s, 'Top') && raya(s, 'Bottom'));
      if (ancho || alto) {
        const b = a.getBoundingClientRect();
        const lados = [
          ancho && r.left < b.left - 1 && `por la izquierda, ${Math.round(b.left - r.left)}px`,
          ancho && r.right > b.right + 1 && `por la derecha, ${Math.round(r.right - b.right)}px`,
          alto && r.top < b.top - 1 && `por arriba, ${Math.round(b.top - r.top)}px`,
          alto && r.bottom > b.bottom + 1 && `por abajo, ${Math.round(r.bottom - b.bottom)}px`
        ].filter(Boolean);
        const texto = (el.getAttribute('aria-label') || el.textContent || el.value || '').trim().replace(/\s+/g, ' ').slice(0, 30);
        if (lados.length) malos.push(`«${texto}» <${nombre(el)}> se sale de <${nombre(a)}> ${lados.join(' y ')}`);
        break;
      }
      if (/^(absolute|fixed)$/.test(s.position) || a.matches('dialog[open], :popover-open')) break;
    }
  }
  return malos;
}

// El punto medio que separa (para `page.evaluate`), como una coma: puede
// cerrar un renglón, pero no abrirlo (parecería una viñeta). Separa si va solo
// en su elemento o con un espacio al lado; el de un producto, «0,05·60», no.
//
// De cada uno, con el texto del bloque que lo lleva:
//
//   · si delante lleva un espacio que parta (`sinPegar`);
//   · si se pinta en otro renglón que lo de delante (`abren`) o cierra el
//     suyo (`cierran`);
//   · si queda fuera de la caja en línea de lo que lo precede, un dato que va
//     de una pieza o un botón (`fuera`; si no, `dentro`): entre una caja y lo
//     que la sigue se parte, y cuando la caja llena su renglón el punto abre
//     el siguiente (a 390 px, en un sello partido en cajas, o tras el botón
//     de copiar el enlace de un manual);
//   · si le falta aire a un lado en su renglón (`sinAire`, de `lados`
//     medidos): el espacio que va solo entre dos elementos, Angular lo quita,
//     y el punto se pegaría a la cifra siguiente.
//
// Lo que no se ve, el código y lo editable no cuentan.
//
// El que abre renglón pegado a lo de delante, en su mismo bloque y sin nada
// entre ellos por donde partir, no abre por cómo se escribe: la palabra no
// cabe en un renglón con él, y el navegador la parte por fuerza
// (`overflow-wrap`) donde llena el renglón, que es justo delante del punto.
// Ese va aparte (`forzados`).
export function puntosQueSeparan() {
  const res = { puntos: 0, sinPegar: [], abren: [], forzados: 0, cierran: 0, fuera: [], dentro: 0, sinAire: [], lados: 0 };
  const INTACTO = 'textarea, pre, code, script, style, .sr-only, [contenteditable]:not([contenteditable="false"])';
  const UNION = String.fromCharCode(0x2060);
  const seVe = (n) => n.parentElement && !n.parentElement.closest(INTACTO) && n.parentElement.checkVisibility({ visibilityProperty: true });
  const caja = (n, j) => {
    const r = document.createRange(); r.setStart(n, j); r.setEnd(n, j + 1);
    const cs = [...r.getClientRects()].filter((c) => c.width > 0 || c.height > 0);
    return cs[cs.length - 1];
  };
  // El carácter que se pinta a un lado, saltando espacios y la unión, en este
  // texto o en los de al lado que se ven.
  const lado = (n, i, d) => {
    const paso = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    paso.currentNode = n;
    for (let x = n, j = i + d; x; x = d < 0 ? paso.previousNode() : paso.nextNode(), j = d < 0 ? (x?.data.length ?? 0) - 1 : 0) {
      if (x !== n && !seVe(x)) continue;
      for (; j >= 0 && j < x.data.length; j += d) if (x.data[j].trim() && x.data[j] !== UNION) return [x, j];
    }
    return null;
  };
  // La caja en línea más cercana que lleva un texto, o ninguna.
  const suCaja = (t) => {
    for (let x = t.parentElement; x; x = x.parentElement) if (/^inline-(block|flex|grid|table)$/.test(getComputedStyle(x).display)) return x;
    return null;
  };
  // Lo más cercano que no va en línea: el bloque o la caja cuyos renglones
  // reparte el navegador.
  const suBloque = (t) => {
    for (let x = t.parentElement; x; x = x.parentElement) if (getComputedStyle(x).display !== 'inline') return x;
    return null;
  };
  // El texto que se ve entre el carácter `a` y el punto.
  const entre = ([x, j], n, i) => {
    if (x === n) return n.data.slice(j + 1, i);
    const paso = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    paso.currentNode = x;
    let t = x.data.slice(j + 1);
    for (let y = paso.nextNode(); y && y !== n; y = paso.nextNode()) if (seVe(y)) t += y.data;
    return t + n.data.slice(0, i);
  };
  const paso = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = paso.nextNode(); n; n = paso.nextNode()) {
    if (!n.data.includes('·') || !seVe(n)) continue;
    for (let i = n.data.indexOf('·'); i >= 0; i = n.data.indexOf('·', i + 1)) {
      const solo = n.data.trim() === '·', delante = i > 0 ? n.data[i - 1] : '', detras = n.data[i + 1] ?? '';
      if (!solo && !/\s/.test(delante) && !/\s/.test(detras)) continue;
      res.puntos++;
      const contexto = `«${(n.parentElement.closest('p, li, td, dd, dt, h1, h2, h3, div, [role=status]') ?? n.parentElement).textContent.replace(/\s+/g, ' ').trim().slice(0, 70)}»`;
      // Lo que lleva el texto: delante, nada que parta.
      if (/[ \t\n\r]/.test(delante)) res.sinPegar.push(contexto);
      // Y lo que se pinta: lo de delante, en el mismo renglón.
      const a = lado(n, i, -1), d = lado(n, i, 1), c = caja(n, i);
      if (!c) continue;
      const deDelante = a && suCaja(a[0]), trasUnaCaja = !!deDelante && !deDelante.contains(n);
      if (trasUnaCaja) res.fuera.push(contexto);
      else if (deDelante) res.dentro++;
      const lh = parseFloat(getComputedStyle(n.parentElement).lineHeight) || 20;
      const ca = a && caja(...a), cd = d && caja(...d);
      if (ca && c.top - ca.top > lh / 2) {
        // Sin espacio que parta ni guion o barra tras los que partir, en el
        // mismo bloque y no tras una caja: partido por fuerza.
        const forzado = !trasUnaCaja && suBloque(a[0]) === suBloque(n)
          && !/[ \t\n\r]/.test(entre(a, n, i)) && !/[-\u2010-\u2014/]/.test(a[0].data[a[1]]);
        if (forzado) res.forzados++; else res.abren.push(contexto);
      } else if (cd && cd.top - c.top > lh / 2) res.cierran++;
      // Aire: lo que hay entre el punto y lo de su lado, si van en el mismo
      // renglón. Un espacio da un cuarto de la letra, y con menos de un quinto
      // el punto se lee pegado a ese lado. Si sale muy negativo, van en otro
      // orden a la vista: no cuenta.
      const em = parseFloat(getComputedStyle(n.parentElement).fontSize) || 16;
      const huecos = [[ca, ca && c.left - ca.right], [cd, cd && cd.left - c.right]]
        .filter(([o, h]) => o && Math.abs(o.top - c.top) <= lh / 2 && h > -em / 2).map(([, h]) => h);
      res.lados += huecos.length;
      if (huecos.some((h) => h < em / 5)) res.sinAire.push(contexto);
    }
  }
  return res;
}
