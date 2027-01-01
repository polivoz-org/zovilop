// Las capturas de la DEMO, para ver lo que cambia un PR que toca la interfaz.
//
// No afirma nada, así que está fuera de `pruebas/`, donde el ejecutor la
// rechazaría. Fotografía cada escenario en los dos temas y a tres anchos, y
// mide el contraste de cada texto, la frontera de cada control y lo que se
// recorta. Opciones:
//
//   --salida       la carpeta de la tanda, dentro de `capturas/` (por defecto, `capturas/actual`)
//   --base         compara con una tanda anterior
//   --solo         solo estos escenarios, separados por comas
//   --temas        claro, oscuro o los dos (por defecto)
//   --anchos       los anchos, separados por comas (por defecto, 320, 390 y 1400)
//   --letra        la letra grande (112,5 %) o muy grande (125 %) del perfil
//   --preferencia  la que pide el sistema: más contraste o colores forzados
//   --tactil       con el dedo en vez del ratón (`pointer: coarse`, sin `hover`)
//   --ventana      solo lo que cabe en la ventana, no la página entera
//   --alto         con --ventana y un solo ancho, el alto de la ventana, si no vale el de su ancho
//   --foto         con --ventana y un solo ancho, el ancho de la foto: la ventana, reducida o ampliada a él
//   --jobs         cuántas pestañas capturan a la vez (por defecto, hasta cuatro)
//
// Una opción desconocida o repetida, o un argumento suelto, la detienen antes
// de empezar: si no, se capturaría otra cosa.
//
//   node herramientas/capturas.mjs                          todas, en capturas/actual
//   node herramientas/capturas.mjs --salida capturas/antes  en otra carpeta
//   node herramientas/capturas.mjs --base capturas/antes    y compara con aquella
//   node herramientas/capturas.mjs --solo portada,votar-espera --temas claro --anchos 390
//   node herramientas/capturas.mjs --letra muy-grande --anchos 320 --salida capturas/letra
//   node herramientas/capturas.mjs --preferencia colores-forzados --salida capturas/forzados
//   node herramientas/capturas.mjs --tactil --anchos 320,390 --salida capturas/dedo
//   node herramientas/capturas.mjs --solo votar-elegida --anchos 1400 --ventana --salida capturas/ventana
//   node herramientas/capturas.mjs --solo portada --temas claro --anchos 1640 \
//     --ventana --alto 861 --foto 1200 --salida capturas/tarjeta
//
// Las imágenes que se versionan (las del README de la raíz y la tarjeta de un
// enlace compartido) salen de aquí, con `--ventana`: las rehace
// `herramientas/imagenes.mjs`.
//
// Necesita la aplicación servida (`npm run dev`).
//
// Para que dos capturas iguales lo sean byte a byte, se fijan el reloj, el huso
// y la lengua; el azar se siembra antes de arrancar, el movimiento se reduce, el
// ratón se aparta y la vista vuelve arriba. Chromium pinta sin trama parcial
// (`--disable-partial-raster`), que mueve píxeles de borde entre pasadas.
import { availableParallelism } from 'node:os';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { URL, svc, entrar, activarCuenta, quieto, asentado, atrasarDuelo, atrasarFirma, esperarAngular, chromiumDeLaMaquina, exigirLaAplicacion, MEDIDOR, SIN_AVISO, vigilar, visitarConMotivo } from '../pruebas/comun.mjs';
import { cuenta, enteroDe, leerArgumentos, parar, unoDe, variosDe } from './argumentos.mjs';
import { enParalelo } from './paralelo.mjs';
// Las letras del perfil, y dónde guarda el tema y la letra.
import { CLAVES_DEL_APARATO, LETRAS, temaGuardado } from '../src/components/ui/aparato.ts';
// El azar sembrado del núcleo viaja al navegador como texto, dentro del
// guion de arranque y sin `eval`, que una CSP podría negar. Ese texto es
// JavaScript porque Node borra los tipos al cargar el módulo.
import { azarSembrado } from '../src/services/nucleo.ts';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');

// ---------------------------------------------------------------------------
// Los argumentos.
const { tiene, opcion, entero } = leerArgumentos({
  conValor: ['--salida', '--base', '--solo', '--temas', '--anchos', '--alto', '--foto', '--letra', '--preferencia', '--jobs'],
  sinValor: ['--tactil', '--ventana']
});
const lista = (v) => String(v).split(',').map((x) => x.trim()).filter(Boolean);

// La salida se vacía antes de capturar, salvo con `--solo`, así que ha de
// estar dentro de `capturas/`, que no se versiona: con `--salida .` se
// borraría el proyecto entero. La base solo se lee, y puede estar en cualquier
// sitio. Las dos se toman desde el proyecto, salvo que sean absolutas.
const CAPTURAS = join(RAIZ, 'capturas');
const salidaDada = opcion('salida', 'capturas/actual');
const SALIDA = resolve(RAIZ, salidaDada);
// Si `hija` es `madre` o está dentro de ella.
const dentroDe = (madre, hija) => {
  const camino = relative(madre, hija);
  return camino !== '..' && !camino.startsWith('..' + sep) && !isAbsolute(camino);
};
if (SALIDA === CAPTURAS || !dentroDe(CAPTURAS, SALIDA)) {
  parar(`--salida ha de ser una carpeta dentro de capturas/, como capturas/antes, y ha recibido «${salidaDada}»:\n`
    + 'se vacía antes de capturar, y fuera de ahí borraría lo que no es suyo.');
}
const BASE = tiene('base') ? resolve(RAIZ, opcion('base', '')) : null;
// La salida no puede ser la base ni contenerla: la borraría al vaciarse.
if (BASE !== null && dentroDe(SALIDA, BASE)) {
  parar(BASE === SALIDA
    ? '--base y --salida son la misma carpeta: la base se borraría y cada captura se compararía consigo misma.'
    : '--base está dentro de --salida: se borraría al vaciarla.');
}
// La base ha de existir: si falta, cada foto se daría por nueva.
if (BASE !== null && !existsSync(BASE)) parar(`--base no encuentra ${relative(RAIZ, BASE)}/: saca antes esa tanda con --salida.`);
const TEMAS = variosDe('temas', opcion('temas', 'claro,oscuro'), ['claro', 'oscuro']);
const ANCHOS = lista(opcion('anchos', '320,390,1400')).map((a) => enteroDe('anchos', a));
if (!ANCHOS.length) parar('--anchos pide al menos un ancho.');
const TRABAJOS = entero('jobs', Math.max(1, Math.min(4, availableParallelism())));
const LETRA = unoDe('letra', opcion('letra', 'normal'), LETRAS.map((l) => l.valor));
const PREFERENCIA = unoDe('preferencia', opcion('preferencia', 'ninguna'), ['ninguna', 'mas-contraste', 'colores-forzados']);
const TACTIL = tiene('tactil');
const VENTANA = tiene('ventana');

// El alto de la ventana a cada ancho. La captura es de página entera: el alto
// solo decide dónde queda lo que se pinta fijo. Con `--ventana`, decide además
// dónde se corta la foto.
const ALTO = { 320: 568, 360: 740, 375: 667, 390: 844, 1400: 900 };

// `--alto` y `--foto` dicen cuánto mide una foto, y piden un solo ancho.
// `--foto` la escala con la densidad de la pestaña, que se fija al abrirla.
const ALTO_PEDIDO = tiene('alto') ? entero('alto', 0) : null;
const FOTO = tiene('foto') ? entero('foto', 0) : null;
if ((ALTO_PEDIDO !== null || FOTO !== null) && (!VENTANA || ANCHOS.length !== 1)) {
  parar('--alto y --foto van con --ventana y un solo ancho: dicen cuánto mide esa foto.');
}
const altoDe = (ancho) => ALTO_PEDIDO ?? ALTO[ancho] ?? 900;
const DENSIDAD = FOTO === null ? 1 : FOTO / ANCHOS[0];

// Reloj fijo: la DEMO ancla su calendario al día en que se abre, y así fases y
// fechas salen siempre iguales.
const INSTANTE = new Date('2026-10-12T12:59:00Z');
const SEMILLA = 20261012;

// ---------------------------------------------------------------------------
// Los escenarios. `ve` es lo que ha de verse para hacer la foto y distingue ese
// estado de los demás de la pantalla: si no, uno que no se alcanza daría la
// foto de otro con el nombre de este. Puede llevar también:
//   - `rol` y `fase`, cómo se entra (sin rol, sin sesión);
//   - `activar`, que activa la cuenta del Participante;
//   - `previo`, lo que se hace ya dentro, antes de ir a la ruta;
//   - `antes`, lo que se hace ya en ella, hasta que la pantalla se asienta;
//   - `conTeclado`, lo que `--tactil` se salta.
const PARTICIPANTE = (fase, extra = {}) => ({ rol: 'Participante', fase, activar: true, ...extra });
// El Inicio de un rol en una fase, por el calendario, que marca la que está en
// curso (`aria-current`).
const enCurso = (inicio, fase) => `${inicio} app-fases li[aria-current="step"]:has([data-hito]:text-is("${fase}"))`;

// Lo que se escribe en la sala de publicación.
const CONTRIBUCION = 'Que las asambleas se convoquen con dos semanas de antelación y con el orden del día cerrado, para que quien no pueda venir mande su voto razonado.';

const ESCENARIOS = [
  { nombre: 'portada', ruta: '/', ve: 'main [data-definicion]' },
  {
    // El duelo jugado, con la primera elegida y las firmas destapadas. La
    // portada mide su espera con el reloj, que aquí está fijo: se adelanta lo
    // que dura, como la dejaría pasar quien mira.
    nombre: 'portada-jugada', ruta: '/', ve: 'text=El reloj ha destapado',
    antes: async (page) => {
      await page.locator('main [data-duelo] button').first().click();
      await page.clock.setFixedTime(INSTANTE.getTime() + 6_000);
      await page.getByText('El reloj ha destapado').waitFor();
    }
  },
  { nombre: 'acceso', ruta: '/login', ve: 'ol[aria-label="Pasos del acceso"]' },
  {
    // El segundo paso de la puerta: las fases, en las filas del primero.
    nombre: 'acceso-fase', ruta: '/login', ve: 'main app-fases ol > li > button',
    antes: async (page) => {
      await page.getByRole('button', { name: /^Participante/ }).click();
      await page.locator('main app-fases ol > li > button').first().waitFor();
    }
  },
  { nombre: 'manifiesto', ruta: '/manifiesto', ve: 'main [data-fuente-de-la-conclusion]' },
  { nombre: 'metodologia', ruta: '/metodologia', ve: 'main figure[data-suavizado]' },
  { nombre: 'ayuda', ruta: '/ayuda', ...PARTICIPANTE('Votación'), ve: 'main [data-lo-que-le-falta]' },
  { nombre: 'manual-indice', ruta: '/manual/indice', ...PARTICIPANTE('Votación'), ve: 'article.manual h2:text-is("Vocabulario")' },
  { nombre: 'manual-participante', ruta: '/manual/participante', ...PARTICIPANTE('Votación'), ve: 'article.manual h1:has-text("Manual del Participante")' },
  // El del Propietario, por su fórmula preformateada y su tabla de ajustes.
  { nombre: 'manual-propietario', ruta: '/manual/propietario', ...PARTICIPANTE('Votación'), ve: 'article.manual h1:has-text("Manual del Propietario")' },
  { nombre: 'inicio-registro-sin-activar', ruta: '/panel', ...PARTICIPANTE('Registro', { activar: false }), ve: enCurso('app-inicio-participacion:has(app-activar-cuenta)', 'Registro') },
  { nombre: 'inicio-publicacion', ruta: '/panel', ...PARTICIPANTE('Publicación'), ve: enCurso('app-inicio-participacion', 'Publicación') },
  { nombre: 'inicio-votacion', ruta: '/panel', ...PARTICIPANTE('Votación'), ve: enCurso('app-inicio-participacion', 'Votación') },
  { nombre: 'inicio-clasificacion', ruta: '/panel', ...PARTICIPANTE('Clasificación'), ve: enCurso('app-inicio-participacion', 'Clasificación') },
  { nombre: 'votar-espera', ruta: '/votar', ...PARTICIPANTE('Votación'), ve: 'app-votacion [data-tapada]' },
  {
    nombre: 'votar-elegida', ruta: '/votar', ...PARTICIPANTE('Votación'), ve: 'app-votacion [role="slider"]',
    antes: async (page) => {
      await atrasarDuelo(page);
      await asentado(page, 600);
      await page.getByRole('button', { name: /Votar públicamente/i }).first().click();
      await asentado(page, 600);
    }
  },
  { nombre: 'votar-sin-votacion', ruta: '/votar', ...PARTICIPANTE('Publicación'), ve: 'app-votacion app-cartel:has-text("La votación aún no se ha abierto")' },
  // La sala abierta para quien aún no activó su cuenta: la puerta pide el código.
  { nombre: 'votar-sin-activar', ruta: '/votar', ...PARTICIPANTE('Votación', { activar: false }), ve: 'app-votacion app-activar-cuenta' },
  { nombre: 'publicar-vacia', ruta: '/publicar', ...PARTICIPANTE('Publicación'), ve: '#contenido-contribucion:placeholder-shown' },
  {
    nombre: 'publicar-escrita', ruta: '/publicar', ...PARTICIPANTE('Publicación'), ve: '#contenido-contribucion:not(:placeholder-shown)',
    antes: async (page) => {
      await page.locator('#contenido-contribucion').fill(CONTRIBUCION);
    }
  },
  {
    // Firmada por pantalla, con la espera de la sala ya cumplida: la sección
    // lleva su chapa y, al pie, el acuse.
    nombre: 'publicar-firmada', ruta: '/publicar', ...PARTICIPANTE('Publicación'), ve: '[data-acuse]',
    antes: async (page) => {
      await page.locator('#contenido-contribucion').fill(CONTRIBUCION);
      await page.locator('#firma-contribucion').fill(await svc(page, (s) => s.miNombre()));
      await atrasarFirma(page);
      await asentado(page, 400);
      await page.locator('button[data-acto="firmar"]').click();
      await page.getByRole('slider').focus();
      await page.keyboard.press('End');
      await page.locator('[data-acuse]').waitFor();
      await asentado(page, 900);
    }
  },
  // La sala cerrada, para quien firmó: su contribución y su resultado.
  { nombre: 'publicar-clasificada', ruta: '/publicar', ...PARTICIPANTE('Clasificación'), ve: 'app-publicacion section[aria-labelledby="tu-contribucion"] p:has-text("La votación se cerró")' },
  ...['referentes', 'comparaciones', 'contribuciones', 'participantes', 'administracion'].map((d) =>
    ({ nombre: 'auditoria-' + d, ruta: '/auditoria#' + d, ...PARTICIPANTE('Clasificación'), ve: `app-${d} app-huella` })),
  // Antes de la votación, con los documentos aún sellados: el umbral sin cifra,
  // el cartel con su fecha y la muestra plegada. En la Verificación: en el
  // Registro, Transparencia aún no se le abre a quien participa.
  { nombre: 'auditoria-referentes-sellada', ruta: '/auditoria#referentes', ...PARTICIPANTE('Verificación'), ve: 'app-referentes :text("La clasificación aún no se ha publicado")' },
  { nombre: 'comunicacion-buzon', ruta: '/comunicacion', ...PARTICIPANTE('Votación'), ve: '[data-vista="buzon"][aria-current="page"]' },
  {
    // El libro de los mensajes, con tres escritos a los Gestores de la casa.
    nombre: 'comunicacion-enviados', ruta: '/comunicacion', ...PARTICIPANTE('Votación'), ve: 'text=Se ven 3 de 3 mensajes enviados.',
    antes: async (page) => {
      await svc(page, (s) => ['¿La clave de alta vale también para mi hermana, que es socia desde marzo?',
        'Ya está, gracias. En la sala me salen dos contribuciones casi iguales; ¿es normal?',
        'He firmado la mía con el nombre completo, como dice el manual.'].every((texto) => s.enviar('María González', texto, 'gestores') === 'ok'));
      await page.getByRole('button', { name: /^Enviados/ }).click();
      await page.getByText('Se ven 3 de 3 mensajes enviados.').waitFor();
    }
  },
  { nombre: 'comunicacion-directorio', ruta: '/comunicacion#directorio', ...PARTICIPANTE('Votación'), ve: '[data-directorio]' },
  {
    // El redactor se abre desde el directorio; sin fragmento se abre el buzón.
    nombre: 'comunicacion-redactor', ruta: '/comunicacion#gestores', ...PARTICIPANTE('Votación'), ve: 'app-redaccion dialog[open]',
    antes: async (page) => {
      await page.getByRole('button', { name: /^Escribir a /i }).first().click();
      await page.locator('dialog[open]').waitFor();
    }
  },
  { nombre: 'perfil', ruta: '/mi-perfil', ...PARTICIPANTE('Votación'), ve: 'app-perfil' },
  // Con un rol de confianza, el olvido sin acto: el renglón del candado.
  { nombre: 'perfil-gestor', ruta: '/mi-perfil', rol: 'Gestor', fase: 'Votación', ve: 'app-perfil [data-sin-olvido]' },
  {
    // Con el dedo no se ofrecen (`hover: none`): `--tactil` lo salta.
    nombre: 'atajos', ruta: '/panel', ...PARTICIPANTE('Votación'), conTeclado: true, ve: 'dialog[open]',
    antes: async (page) => {
      await page.getByRole('button', { name: 'Atajos de teclado' }).first().click();
      await page.locator('dialog[open]').waitFor();
    }
  },
  { nombre: 'gestor-inicio-registro', ruta: '/panel-gestor', rol: 'Gestor', fase: 'Registro', ve: enCurso('app-inicio-gestor', 'Registro') },
  { nombre: 'gestor-inicio-verificacion', ruta: '/panel-gestor', rol: 'Gestor', fase: 'Verificación', ve: enCurso('app-inicio-gestor', 'Verificación') },
  { nombre: 'gestor-verificacion', ruta: '/verificacion', rol: 'Gestor', fase: 'Verificación', ve: 'app-verificacion table' },
  {
    // «Cómo se hace» va plegado en el teléfono: se abre a 390 px y sigue
    // abierto a los otros anchos.
    nombre: 'gestor-verificacion-pasos', ruta: '/verificacion', rol: 'Gestor', fase: 'Verificación',
    ve: 'button[aria-expanded="true"]:has-text("Cómo se hace")',
    antes: async (page) => {
      await page.setViewportSize({ width: 390, height: ALTO[390] });
      await page.getByRole('button', { name: 'Cómo se hace' }).click();
    }
  },
  { nombre: 'anfitrion-inicio-registro', ruta: '/panel-anfitrion', rol: 'Anfitrión', fase: 'Registro', ve: enCurso('app-inicio-anfitrion', 'Registro') },
  { nombre: 'anfitrion-inicio-votacion', ruta: '/panel-anfitrion', rol: 'Anfitrión', fase: 'Votación', ve: enCurso('app-inicio-anfitrion', 'Votación') },
  { nombre: 'anfitrion-configuracion', ruta: '/espacio', rol: 'Anfitrión', fase: 'Registro', ve: 'app-configuracion [data-ambito]' },
  // Pasada la Publicación, con el ámbito ya congelado.
  { nombre: 'anfitrion-configuracion-votacion', ruta: '/espacio', rol: 'Anfitrión', fase: 'Votación', ve: 'app-configuracion [data-ambito-congelado]' },
  { nombre: 'anfitrion-permisos', ruta: '/permisos', rol: 'Anfitrión', fase: 'Votación', ve: 'app-permisos' },
  { nombre: 'tecnico-inicio', ruta: '/panel-tecnico', rol: 'Técnico', ve: 'app-inicio-tecnico' },
  { nombre: 'tecnico-espacios', ruta: '/espacios', rol: 'Técnico', ve: 'app-espacios [data-acceder]' },
  {
    // El botón de cada casa se pulsa por su atributo, como en `ajustes`, y no
    // por su rótulo, que puede cambiar; y la visita empieza al contestar el
    // motivo que pregunta (`visitarConMotivo`). Sin ella, la foto sería la
    // del Inicio de siempre.
    nombre: 'tecnico-visita', ruta: '/panel-tecnico', rol: 'Técnico', ve: '[data-visita] [data-desde-la-visita]',
    previo: async (page) => {
      await page.goto(URL + '/#/espacios');
      await quieto(page);
      await visitarConMotivo(page, page.locator('[data-acceder]').first());
      await asentado(page, 1200);
    }
  },
  { nombre: 'propietario-inicio', ruta: '/panel-propietario', rol: 'Propietario', ve: 'app-inicio-propietario' },
  { nombre: 'propietario-servicio', ruta: '/servicio', rol: 'Propietario', ve: 'app-servicio' },
  { nombre: 'propietario-permisos', ruta: '/permisos', rol: 'Propietario', ve: 'app-permisos' }
];
const SOLO = tiene('solo') ? variosDe('solo', opcion('solo', ''), ESCENARIOS.map((e) => e.nombre)) : null;

// ---------------------------------------------------------------------------
// Va antes que la aplicación: siembra el azar y pone tema y letra como los
// guarda el perfil (`claves`, las suyas). Se siembran `crypto.getRandomValues`
// (semillas, sales, identificadores y claves) y `Math.random` (el historial),
// para que dos tandas enseñen lo mismo. El aviso de la DEMO tapa la portada: se
// aparta como en las comprobaciones (`SIN_AVISO`), en el mismo guion.
const SEMBRAR = ({ semilla, tema, letra, claves }, azarSembrado) => {
  const siguiente = azarSembrado(semilla);
  Math.random = siguiente;
  crypto.getRandomValues = (vista) => {
    const bytes = new Uint8Array(vista.buffer, vista.byteOffset, vista.byteLength);
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(siguiente() * 256);
    return vista;
  };
  try {
    localStorage.setItem(claves.tema, tema);
    if (letra === 'normal') localStorage.removeItem(claves.letra); else localStorage.setItem(claves.letra, letra);
  } catch { /* sin almacenamiento, sigue al sistema */ }
};

// ---------------------------------------------------------------------------
// El medidor de textos y fronteras es el de `legible` (`MEDIDOR`, en
// `comun.mjs`): el mismo criterio, escrito una vez. Del informe se guardan los
// textos que no llegan a su contraste y los controles sin frontera.

// Lo que se recorta a cada ancho. Fuera: lo que asoma por la derecha sin un
// antecesor que lo desplace o recorte (una tabla ancha en su marco no cuenta),
// y de cada grupo solo el más externo. Cortado: el texto que su caja no deja
// ver entero. Lo oculto o solo para el lector de pantalla no se mide.
const RECORTES = () => {
  const ancho = document.documentElement.clientWidth;
  const ve = (el, r) => {
    const s = getComputedStyle(el);
    return s.visibility !== 'hidden' && s.display !== 'none' && r.width > 1 && r.height > 1
      && !el.closest('[aria-hidden="true"], .sr-only, [hidden]');
  };
  const contenido = (el) => {
    for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) {
      if (getComputedStyle(n).overflowX !== 'visible') return n.getBoundingClientRect().right <= ancho + 0.5;
    }
    return false;
  };
  const nombre = (el) => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '')
    + ` «${(el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40)}»`;
  const asoman = new Set(), cortados = [];
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect();
    if (!ve(el, r)) continue;
    if (r.right > ancho + 0.5 && !contenido(el)) asoman.add(el);
    const s = getComputedStyle(el);
    const corta = (['hidden', 'clip'].includes(s.overflowX) && el.scrollWidth > el.clientWidth + 1)
      || (['hidden', 'clip'].includes(s.overflowY) && el.scrollHeight > el.clientHeight + 1);
    if (corta && (el.textContent || '').trim()) cortados.push(`${nombre(el)} — ${el.scrollWidth}×${el.scrollHeight} en ${el.clientWidth}×${el.clientHeight}`);
  }
  const fuera = [...asoman].filter((el) => !asoman.has(el.parentElement))
    .map((el) => `${nombre(el)} — llega a ${Math.round(el.getBoundingClientRect().right)} px`);
  return { pagina: document.documentElement.scrollWidth - ancho, fuera, cortados };
};

// ---------------------------------------------------------------------------
// Una pestaña por escenario y tema, con el tema puesto al abrirla.
async function abrir(navegador, tema) {
  const contexto = await navegador.newContext({
    viewport: { width: 1400, height: ALTO[1400] },
    deviceScaleFactor: DENSIDAD,
    locale: 'es-ES',
    timezoneId: 'Europe/Madrid',
    reducedMotion: 'reduce',
    colorScheme: tema === 'oscuro' ? 'dark' : 'light',
    // Con los colores forzados, la paleta del sistema sigue al tema: tinta
    // clara sobre negro en el oscuro.
    contrast: PREFERENCIA === 'mas-contraste' ? 'more' : 'no-preference',
    forcedColors: PREFERENCIA === 'colores-forzados' ? 'active' : 'none',
    ...(TACTIL ? { hasTouch: true, isMobile: true } : {})
  });
  const page = await contexto.newPage();
  // Lo que falla en la página, con el criterio de las comprobaciones.
  const fallos = [];
  await vigilar(page, fallos, `capturas ${tema}`);
  page.setDefaultNavigationTimeout(90_000);
  await page.clock.setFixedTime(INSTANTE);
  const ajustes = { semilla: SEMILLA, tema: temaGuardado(tema), letra: LETRA, claves: CLAVES_DEL_APARATO };
  await page.addInitScript(`(${SIN_AVISO})(); (${SEMBRAR})(${JSON.stringify(ajustes)}, ${azarSembrado});`);
  await page.goto(URL + '/#/login', { waitUntil: 'networkidle' });
  // Todas las fuentes antes de la primera foto: una que solo pide un
  // control oculto a 1400 px llegaría a mitad de foto al cambiar de ancho.
  await page.evaluate(() => Promise.all([...document.fonts].map((f) => f.load().catch(() => null))).then(() => undefined));
  await esperarAngular(page);
  await page.getByRole('button', { name: /^Participante/ }).waitFor();
  return { page, contexto, fallos };
}

// Al cambiar de ancho, las barras de pestañas centran la suya
// (`appBarraPestanas`): se espera a que nada se mueva en cinco fotogramas.
async function preparar(page, ancho) {
  await page.setViewportSize({ width: ancho, height: altoDe(ancho) });
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.mouse.move(1, Math.round(altoDe(ancho) / 2));
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.evaluate(() => new Promise((listo) => {
    // Lo que se desplaza y lo que se coloca con estilos en línea (el pulgar de
    // la barra de confirmar).
    const firma = () => [...document.querySelectorAll('*')]
      .filter((e) => e.scrollWidth > e.clientWidth + 1 || e.scrollLeft)
      .map((e) => Math.round(e.scrollLeft)).join(',') + '|' + scrollY + '|' + document.body.scrollHeight
      + '|' + [...document.querySelectorAll('[style]')].map((e) => e.getAttribute('style')).join(';');
    let antes = null, quietos = 0;
    const t0 = performance.now();
    const mirar = () => {
      const ahora = firma();
      quietos = ahora === antes ? quietos + 1 : 0;
      antes = ahora;
      if (quietos >= 5 || performance.now() - t0 > 3000) listo(); else requestAnimationFrame(mirar);
    };
    requestAnimationFrame(mirar);
  }));
}

// La foto de página entera agranda la ventana y la barra de pestañas se
// recoloca: se repite hasta que dos fotos seguidas salen iguales.
//
// Y al medir la página, Chromium estrecha un instante lo que se desplaza
// de lado (la tira de pestañas de Transparencia en el teléfono) y lo recorta.
// La tira se recoloca al cambiar de tamaño, y saldría en la foto unas veces
// donde la puso la página y otras donde la dejó el recorte. Por eso, mientras
// dura cada foto, lo que se desplaza de lado guarda su ancho, y antes de cada
// una todo lo que se desplaza por dentro vuelve adonde estaba antes de la
// primera.
async function fotoQuieta(page) {
  await page.evaluate(() => {
    window.__sitiosDeLaFoto = [...document.querySelectorAll('*')]
      .filter((e) => e !== document.scrollingElement && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1))
      .map((e) => ({ e, x: e.scrollLeft, y: e.scrollTop, deLado: e.scrollWidth > e.clientWidth + 1,
                     ancho: e.getBoundingClientRect().width, suyo: e.style.minWidth }));
  });
  const foto = async () => {
    await page.evaluate(() => new Promise((listo) => {
      for (const s of window.__sitiosDeLaFoto) {
        if (s.deLado) s.e.style.minWidth = `${s.ancho}px`;
        s.e.scrollLeft = s.x; s.e.scrollTop = s.y;
      }
      requestAnimationFrame(() => requestAnimationFrame(() => listo()));
    }));
    try {
      // Con `--ventana`, lo que se ve sin desplazarse, y nada más.
      if (VENTANA) return await page.screenshot({ animations: 'disabled', caret: 'hide' });
      // Con el dedo no vale la foto de página entera: Chromium la
      // pinta como si hubiera ratón, y saldría con sus medidas. Se
      // alarga la ventana hasta el pie y se fotografía dentro de ella (lo fijo
      // abajo, como la navegación, sale al pie de la foto).
      if (TACTIL) {
        const { width } = page.viewportSize();
        const alto = await page.evaluate(() => document.documentElement.scrollHeight);
        await page.setViewportSize({ width, height: alto });
        try {
          return await page.screenshot({ animations: 'disabled', caret: 'hide' });
        } finally {
          await page.setViewportSize({ width, height: altoDe(width) });
        }
      }
      return await page.screenshot({ fullPage: true, animations: 'disabled', caret: 'hide' });
    } finally {
      await page.evaluate(() => { for (const s of window.__sitiosDeLaFoto) if (s.deLado) s.e.style.minWidth = s.suyo; });
    }
  };
  let antes = await foto();
  for (let i = 0; i < 3; i++) {
    const ahora = await foto();
    if (ahora.equals(antes)) return ahora;
    antes = ahora;
  }
  return antes;
}

// Cada escenario dice qué ha de verse en él (`ve`). Sin eso, una ruta que
// redirige o un estado que no se alcanza darían la foto de otra pantalla con el
// nombre de esta, y la comparación con `--base` la daría por buena.
async function comprobarQueLlega(page, esc) {
  const llega = await page.evaluate(() => location.hash.slice(1).split('#')[0] || '/');
  const pedida = esc.ruta.split('#')[0] || '/';
  if (llega !== pedida) throw new Error(`pedía ${pedida} y ha llegado a ${llega}`);
  await page.locator(esc.ve).first().waitFor({ state: 'visible', timeout: 5000 })
    .catch(() => { throw new Error(`en ${llega} no se ve ${esc.ve}`); });
}

async function escenario(navegador, esc, tema) {
  const { page, contexto, fallos } = await abrir(navegador, tema);
  try {
    if (esc.rol) {
      await entrar(page, esc.rol, esc.fase);
      if (esc.activar) await activarCuenta(page);
      if (esc.previo) await esc.previo(page);
    }
    await page.goto(URL + '/#' + esc.ruta);
    await quieto(page);
    if (esc.antes) {
      await esc.antes(page);
      await asentado(page, 400);
    }
    await comprobarQueLlega(page, esc);
    const fotos = [];
    const recortes = {};
    let medida = null;
    for (const ancho of ANCHOS) {
      await preparar(page, ancho);
      const fichero = `${esc.nombre}--${tema}--${ancho}.png`;
      writeFileSync(join(SALIDA, fichero), await fotoQuieta(page));
      fotos.push(fichero);
      const r = await page.evaluate(RECORTES);
      if (r.pagina > 0 || r.fuera.length || r.cortados.length) recortes[ancho] = r;
      if (ancho === 1400) {
        const m = await page.evaluate(MEDIDOR);
        medida = { medidos: m.medidos, textos: m.fallan, controles: m.controles, fronteras: m.fronteras };
      }
    }
    return { fotos, medida, recortes, fallos };
  } finally {
    await contexto.close();
  }
}

// ---------------------------------------------------------------------------
// Compara dos fotos en un lienzo de Chromium, sin dependencias: cuenta los
// píxeles que cambian más de 8/255 y los pinta en rojo sobre la foto nueva
// apagada.
async function comparar(pagina, a, b, destino) {
  const datos = (f) => 'data:image/png;base64,' + readFileSync(f).toString('base64');
  const r = await pagina.evaluate(async ([uno, dos]) => {
    const cargar = (src) => new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = mal; i.src = src; });
    const [x, y] = await Promise.all([cargar(uno), cargar(dos)]);
    const w = Math.max(x.width, y.width), h = Math.max(x.height, y.height);
    const lienzo = (img) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(img, 0, 0); return g.getImageData(0, 0, w, h); };
    const px = lienzo(x), py = lienzo(y);
    const salida = new ImageData(w, h);
    let cambian = 0;
    for (let i = 0; i < px.data.length; i += 4) {
      const d = Math.max(Math.abs(px.data[i] - py.data[i]), Math.abs(px.data[i + 1] - py.data[i + 1]),
                         Math.abs(px.data[i + 2] - py.data[i + 2]), Math.abs(px.data[i + 3] - py.data[i + 3]));
      if (d > 8) { cambian++; salida.data.set([220, 38, 38, 255], i); }
      else { const g = (py.data[i] + py.data[i + 1] + py.data[i + 2]) / 3; salida.data.set([g, g, g, 60], i); }
    }
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    c.getContext('2d').putImageData(salida, 0, 0);
    return { cambian, total: w * h, tamano: x.width === y.width && x.height === y.height ? null : `${x.width}×${x.height} → ${y.width}×${y.height}`,
             png: cambian ? c.toDataURL('image/png') : null };
  }, [datos(a), datos(b)]);
  if (r.png) writeFileSync(destino, Buffer.from(r.png.split(',')[1], 'base64'));
  return r;
}

// ---------------------------------------------------------------------------
// La tanda: cada escenario en cada tema, el informe y, con `--base`, la
// comparación.
const { chromium } = await import('playwright');
await exigirLaAplicacion();

const sinSenal = ESCENARIOS.filter((e) => !e.ve).map((e) => e.nombre);
if (sinSenal.length) parar(`Escenarios sin lo que ha de verse en ellos (\`ve\`): ${sinSenal.join(', ')}.`);

const elegidos = SOLO ? ESCENARIOS.filter((e) => SOLO.includes(e.nombre)) : ESCENARIOS;

const sinDedo = TACTIL ? elegidos.filter((e) => e.conTeclado) : [];
if (sinDedo.length) {
  console.log(`Con el dedo no hay atajos de teclado: se salta ${sinDedo.map((e) => `«${e.nombre}»`).join(', ')}.`);
  elegidos.splice(0, elegidos.length, ...elegidos.filter((e) => !sinDedo.includes(e)));
  if (!elegidos.length) parar('No queda ningún escenario que capturar.');
}

if (!SOLO) rmSync(SALIDA, { recursive: true, force: true });
mkdirSync(SALIDA, { recursive: true });

const navegador = await chromium.launch({ executablePath: chromiumDeLaMaquina(chromium), args: ['--disable-partial-raster', '--font-render-hinting=none'] });
const inicio = Date.now();
const tareas = elegidos.flatMap((esc) => TEMAS.map((tema) => ({ esc, tema })));
const informe = existsSync(join(SALIDA, 'informe.json')) && SOLO ? JSON.parse(readFileSync(join(SALIDA, 'informe.json'), 'utf8')) : {};
const errores = [];
await enParalelo(tareas, TRABAJOS, async ({ esc, tema }) => {
  const clave = `${esc.nombre}--${tema}`;
  let ultimo;
  // Un segundo intento si la sesión se cae a medias por carga de la máquina.
  for (let intento = 1; intento <= 2; intento++) {
    try {
      const r = await escenario(navegador, esc, tema);
      informe[clave] = { medida: r.medida, recortes: r.recortes, fallos: r.fallos };
      const recortadas = Object.entries(r.recortes).map(([a, x]) => `${a}: ${x.fuera.length} fuera, ${cuenta(x.cortados.length, 'cortado', 'cortados')}`);
      const m = r.medida;
      const medidos = m ? `  ${cuenta(m.medidos, 'texto', 'textos')}, ${cuenta(m.textos.length, 'corto', 'cortos')}; ${cuenta(m.controles, 'control', 'controles')}, ${m.fronteras.length} sin frontera` : '';
      console.log(`  ${clave}${medidos}${recortadas.length ? `  · recortes a ${recortadas.join('; ')}` : ''}${r.fallos.length ? `  · ${cuenta(r.fallos.length, 'error', 'errores')} en la página` : ''}`);
      ultimo = null;
      break;
    } catch (e) {
      ultimo = e;
    }
  }
  if (ultimo) { errores.push(`${clave}: ${String(ultimo.message).split('\n')[0]}`); console.log(`  ${clave}  NO SE PUDO: ${String(ultimo.message).split('\n')[0]}`); }
});

writeFileSync(join(SALIDA, 'informe.json'), JSON.stringify(informe, null, 2).normalize('NFC') + '\n');

const fotos = readdirSync(SALIDA).filter((f) => f.endsWith('.png'));
const suma = (de) => Object.values(informe).reduce((n, v) => n + (v.medida ? de(v.medida) : 0), 0);
console.log(`\n${cuenta(fotos.length, 'captura', 'capturas')} en ${relative(RAIZ, SALIDA)}/, ${Math.round((Date.now() - inicio) / 1000)} s.`);
console.log(`Contraste a 1400 px: ${suma((m) => m.textos.length)} de ${suma((m) => m.medidos)} textos bajo el mínimo; `
  + `${suma((m) => m.fronteras.length)} de ${suma((m) => m.controles)} controles sin 3:1 frente a su fondo.`);
const recortes = Object.entries(informe).flatMap(([clave, v]) => Object.entries(v.recortes ?? {}).map(([ancho, x]) => [`${clave}--${ancho}`, x]));
console.log(`Recortes${LETRA === 'normal' ? '' : `, con la letra ${LETRA}`}: ${recortes.length ? `en ${cuenta(recortes.length, 'captura', 'capturas')}` : 'ninguno'}.`);
for (const [captura, x] of recortes) {
  console.log(`  ${captura}${x.pagina > 0 ? `: la página se desplaza ${x.pagina} px a lo ancho` : ''}`);
  for (const f of x.fuera) console.log(`    fuera    ${f}`);
  for (const c of x.cortados) console.log(`    cortado  ${c}`);
}
// Una tanda incompleta, usada de base, compararía con huecos: se informa
// entera y se sale con error.
if (errores.length) {
  console.log(`\n${cuenta(errores.length, 'escenario no se pudo', 'escenarios no se pudieron')} capturar:\n - ${errores.join('\n - ')}`);
  process.exitCode = 1;
}

if (BASE) {
  const pagina = await navegador.newPage();
  const DIFERENCIAS = join(SALIDA, 'diferencias');
  rmSync(DIFERENCIAS, { recursive: true, force: true });
  mkdirSync(DIFERENCIAS, { recursive: true });
  let iguales = 0;
  const cambiadas = [];
  for (const f of fotos.sort()) {
    const antes = join(BASE, f);
    if (!existsSync(antes)) { cambiadas.push(`${f}: nueva`); continue; }
    if (readFileSync(antes).equals(readFileSync(join(SALIDA, f)))) { iguales++; continue; }
    const r = await comparar(pagina, antes, join(SALIDA, f), join(DIFERENCIAS, f));
    cambiadas.push(`${f}: ${cuenta(r.cambian, 'píxel', 'píxeles')} (${(100 * r.cambian / r.total).toFixed(2).replace('.', ',')} %)${r.tamano ? `, tamaño ${r.tamano}` : ''}`);
  }
  console.log(`\nFrente a ${relative(RAIZ, BASE)}/: ${cuenta(iguales, 'igual', 'iguales')} byte a byte, ${cuenta(cambiadas.length, 'distinta', 'distintas')}.`);
  for (const l of cambiadas) console.log('  ' + l);

  const previo = existsSync(join(BASE, 'informe.json')) ? JSON.parse(readFileSync(join(BASE, 'informe.json'), 'utf8')) : {};
  for (const [clave, v] of Object.entries(informe)) {
    const p = previo[clave]?.medida;
    if (!p || !v.medida) continue;
    const nuevos = v.medida.textos.filter((t) => !p.textos.includes(t));
    const nuevasF = v.medida.fronteras.filter((t) => !p.fronteras.includes(t));
    if (nuevos.length || nuevasF.length) {
      console.log(`  ${clave}: ${cuenta(nuevos.length, 'texto', 'textos')} y ${cuenta(nuevasF.length, 'control', 'controles')} nuevos bajo el mínimo`);
      for (const t of [...nuevos, ...nuevasF].slice(0, 6)) console.log('      ' + t);
    }
  }
}

await navegador.close();
