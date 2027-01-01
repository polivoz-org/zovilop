// El teléfono no rompe ninguna pantalla, de pie o tumbado. Hay quien no tiene
// otro aparato, y ha de poder firmar y votar con él.
//
// Comprueba que:
//   - nada se salga de la vista ni de su zona segura;
//   - una tabla en fichas no gaste renglones en lo que no dice nada;
//   - lo que se toca responda bajo el dedo y no se quede iluminado;
//   - los controles del día no se corran al pulsarlos;
//   - enfocar un campo no amplíe la página;
//   - la portada diga en su primera pantalla qué es y cómo se entra, y lo
//     mismo en el teléfono que en el ordenador, dentro de sus topes.
//
// Se abre a 320 px (el teléfono más estrecho), también con la letra del
// navegador al doble, y a 640, el primer ancho con disposición de escritorio.
// Tumbado o muy ampliado, se mide cuánto de la vista ocupa lo clavado.
//
// Tarda varios minutos, repartidos entre sus secciones, cada una con sus
// pantallas a sus anchos. La más larga aprieta y suelta, pantalla a pantalla,
// una pieza de cada clase que se pulsa.
import { URL, conColores, entrar, nuevaPagina, abrirNavegador, quieto, asentado, transicionesAcabadas, aLaVista, hasta, svc, comp, atrasarDuelo, atrasarFirma, activarCuenta, enLaSalaDeVotar, letraDelNavegador, ventana, dosFotogramas, alAncho, letraDeLaCasa, conLetra, llegaUnMensaje, pausaEntreToques, MUY_GRANDE, CONTRIBUCION_LARGA, ESPACIADO, COMO_SAFARI, salvo } from './comun.mjs';
import { invitacionAlModo } from '../src/components/ui/avisos.ts';
import { CLAVE_ESTADO } from '../src/services/sesion.ts';

const { b, fallos, ok, nuevaSesion, ir, fin } = await abrirNavegador();

// Las salas de la casa las recorre el Participante y las del servicio, su rol.
// Transparencia va por secciones y con resultados (hay globos que solo salen en
// Clasificación); de los manuales, el índice, el de más tablas y el que lleva
// un bloque de código, que se desplaza. El Inicio de quien espera a que se
// abran sus salas, a finales de diciembre, cuando sus chapas llevan el año.
const RECORRIDOS = [
  ['Participante', 'Votación', ['/#/panel', '/#/votar', '/#/publicar', '/#/auditoria', '/#/comunicacion',
    '/#/ayuda', '/#/mi-perfil', '/#/metodologia', '/#/manual', '/#/manual/anfitrion', '/#/manual/propietario']],
  ['Participante', 'Clasificación', ['/#/auditoria#contribuciones', '/#/auditoria#comparaciones',
    '/#/auditoria#referentes', '/#/auditoria#administracion']],
  ['Participante', 'Verificación', ['/#/panel'], '2026-12-26T10:00:00Z'],
  // El Inicio de cada rol por su dirección: a un Gestor o un Anfitrión,
  // `/#/panel` le monta el de participación, que ya recorre el Participante.
  ['Gestor', 'Registro', ['/#/panel-gestor', '/#/verificacion']],
  ['Anfitrión', 'Verificación', ['/#/panel-anfitrion', '/#/espacio', '/#/permisos']],
  ['Técnico', null, ['/#/panel-tecnico', '/#/espacios']],
  ['Propietario', null, ['/#/panel-propietario', '/#/servicio', '/#/permisos', '/#/comunicacion']]
];

// Cuánto mide la página y quién la ensancha: lo que se sale de su padre sin que
// este lo recorte (una tabla en un contenedor desplazable no cuenta).
const medir = (page) => page.evaluate(() => {
  const ancho = document.documentElement.clientWidth;
  const total = document.documentElement.scrollWidth;
  const culpables = [];
  if (total > ancho) {
    for (const e of document.querySelectorAll('body *')) {
      const caja = e.getBoundingClientRect();
      if (!(caja.right > ancho + 1) || !caja.width || !e.parentElement) continue;
      const estilo = getComputedStyle(e.parentElement);
      const padre = e.parentElement.getBoundingClientRect();
      const fin = padre.right - parseFloat(estilo.paddingRight) - parseFloat(estilo.borderRightWidth);
      if (caja.right > fin + 1 && !/(auto|scroll|hidden|clip)/.test(estilo.overflowX)) {
        culpables.push(`<${e.tagName.toLowerCase()}> «${(e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40)}» hasta ${Math.round(caja.right)}`);
      }
    }
  }
  return { ancho, total, culpables: culpables.slice(0, 3) };
});

// Lo que se desplaza de lado, también con el teclado: las flechas mueven un
// carril con el foco en él o dentro. Safari no enfoca por su cuenta un carril
// sin controles, así que se exige alguno dentro o el carril enfocable y con
// nombre.
const ENFOCABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
const carrilesSordos = (page) => page.evaluate((enfocable) => [...document.querySelectorAll('body *')]
  .filter((e) => /(auto|scroll)/.test(getComputedStyle(e).overflowX) && e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0)
  .filter((e) => !e.querySelector(enfocable) && !(e.tabIndex >= 0 && e.getAttribute('aria-label')))
  .map((e) => `<${e.tagName.toLowerCase()}> «${e.textContent.trim().replace(/\s+/g, ' ').slice(0, 40)}»`), ENFOCABLE);

console.log('\n— A 320 px, también con la letra al doble, y a 640, ninguna pantalla se desplaza de lado —');
const TAMANOS = [{ ancho: 320, letra: 16 }, { ancho: 320, letra: 32 }, { ancho: 640, letra: 16 }];
// La puerta primero, sin sesión. Cada pantalla se abre a 320 px, y en ella
// cambian la letra y el ancho.
for (const [rol, fase, rutas, fecha] of [[null, null, ['/#/login']], ...RECORRIDOS]) {
  const quien = rol ? `${rol}${fase ? ' en ' + fase : ''}` : 'Sin sesión';
  const opciones = { viewport: { width: 320, height: 800 }, fecha, etiqueta: quien };
  const page = rol ? await ir(rol, fase, null, opciones) : await nuevaSesion(opciones);
  const vistas = TAMANOS.map((t) => ({ ...t, anchas: [], sordos: [] }));
  for (const ruta of rutas) {
    for (const [i, { ancho, letra, anchas, sordos }] of vistas.entries()) {
      await letraDelNavegador(page, letra); await alAncho(page, ancho, 800);
      if (i === 0) { await page.goto(URL + ruta); await quieto(page); }
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      const r = await medir(page);
      if (r.total > r.ancho) anchas.push(`${ruta} mide ${r.total}${r.culpables.length ? ' (' + r.culpables.join(' · ') + ')' : ''}`);
      for (const c of await carrilesSordos(page)) sordos.push(`${ruta}: ${c}`);
    }
  }
  for (const { ancho, letra, anchas, sordos } of vistas) {
    ok(anchas.length === 0,
       `${quien}: ${rutas.length === 1 ? 'su pantalla cabe' : `sus ${rutas.length} pantallas caben`} en ${ancho} px${letra > 16 ? ', con la letra al doble' : ''}${anchas.length ? ', menos ' + anchas.join('; ') : ''}`);
    ok(sordos.length === 0,
       `  y lo que se desplaza de lado se alcanza con el teclado${sordos.length ? ', menos ' + sordos.join('; ') : ''}`);
  }
  await page.close();
}

console.log('\n— Y un carril que cabe no se pone en el camino del tabulador —');
{
  // El carril es enfocable solo mientras desborda. Se mira el directorio de los
  // Gestores, sin botones que lo alcancen, al cambiar el ancho sin recargar: con
  // la letra del navegador grande y el espaciado de WCAG 1.4.12, cabe en el
  // escritorio y desborda a 320 px.
  const page = await ir('Gestor', 'Verificación', null, { viewport: { width: 1280, height: 800 }, etiqueta: 'carril' });
  await letraDelNavegador(page, 32);
  await page.goto(URL + '/#/comunicacion#gestores'); await quieto(page);
  await page.addStyleTag({ content: ESPACIADO }); await dosFotogramas(page);
  const CARRIL = 'main .marco-tabla[carrilsinbotones]';
  const carril = page.locator(CARRIL).first();
  const estado = () => carril.evaluate((e) => ({ tabindex: e.getAttribute('tabindex'), rol: e.getAttribute('role'),
    nombre: e.getAttribute('aria-label'), desborda: e.scrollWidth > e.clientWidth + 1 }));
  const ancho = await estado();
  ok(!ancho.desborda && ancho.tabindex === null && ancho.rol === null,
     `a 1280 px el directorio cabe, y su carril no se deja enfocar (tabindex ${ancho.tabindex})`);
  await page.setViewportSize({ width: 320, height: 640 });
  await page.waitForFunction((m) => document.querySelector(m)?.getAttribute('tabindex') === '0', CARRIL, { timeout: 5000 }).catch(() => {});
  const estrecho = await estado();
  ok(estrecho.desborda && estrecho.tabindex === '0' && estrecho.rol === 'region' && estrecho.nombre === 'Tabla del directorio',
     `a 320 px desborda, y se deja enfocar como la región «${estrecho.nombre}»`);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForFunction((m) => document.querySelector(m)?.getAttribute('tabindex') === null, CARRIL, { timeout: 5000 }).catch(() => {});
  ok((await estado()).tabindex === null, 'y al volver a caber, se retira');
  await page.close();
}

console.log('\n— Y la pestaña en curso se ve entera, y se dice cuál es —');
{
  // En un teléfono, las pestañas de Transparencia se desplazan de lado: la
  // última, en curso, se ve entera, y la primera no se mueve. Entera y nítida:
  // tampoco entra en el borde que se desvanece por el lado en que la fila
  // esconde pestañas, que le apagaría las últimas letras. Las casillas de los
  // grupos del directorio, en Comunicación, no se desplazan: parten renglón, y
  // se ven todas.
  const page = await ir('Participante', 'Clasificación', null, { viewport: { width: 360, height: 800 }, etiqueta: 'pestañas' });
  const enCurso = () => page.evaluate(() => {
    // Las de la página (la navegación de abajo también marca su destino), en la
    // fila más honda: en Comunicación, el grupo del directorio va debajo.
    const filas = [...document.querySelectorAll('main [appbarrapestanas]')].filter((e) => e.getClientRects().length);
    const visibles = [...(filas.at(-1)?.querySelectorAll('[aria-current="page"]') ?? [])].filter((e) => e.getClientRects().length);
    const a = visibles[0];
    if (!a) return { cuantas: 0 };
    let barra = a.parentElement;
    while (barra && !/(auto|scroll)/.test(getComputedStyle(barra).overflowX)) barra = barra.parentElement;
    const p = a.getBoundingClientRect(), c = (barra ?? document.documentElement).getBoundingClientRect();
    const lado = barra?.getAttribute('data-desborda') ?? '';
    const borde = barra ? parseFloat(getComputedStyle(barra).scrollPaddingLeft) || 0 : 0;
    const izq = /izq|ambos/.test(lado) ? borde : 0, der = /der|ambos/.test(lado) ? borde : 0;
    return { cuantas: visibles.length, texto: a.textContent.trim(), entera: p.left >= c.left - 1 && p.right <= c.right + 1,
      borde, apagada: Math.round(Math.max(c.left + izq - p.left, p.right - (c.right - der), 0)) };
  });
  // Tras Referentes va el registro: centrada Referentes, el registro se ve
  // entero.
  for (const [ruta, pestana, lado] of [['/#/auditoria#administracion', 'Registro administrativo', 'izq'],
                                 ['/#/auditoria#referentes', 'Referentes', 'izq'], ['/#/auditoria#participantes', 'Participantes', 'der']]) {
    await page.goto(URL + ruta); await quieto(page);
    await page.waitForFunction(() => {
      const a = [...document.querySelectorAll('main [aria-current="page"]')].find((e) => e.getClientRects().length);
      const barra = a?.closest('[appbarrapestanas]');
      if (!a || !barra) return false;
      const p = a.getBoundingClientRect(), c = barra.getBoundingClientRect();
      return p.left >= c.left - 1 && p.right <= c.right + 1;
    }, null, { timeout: 3000 }).catch(() => {});
    const r = await enCurso();
    ok(r.cuantas === 1 && r.texto === pestana && r.entera && r.borde > 0 && r.apagada <= 1,
       `en ${ruta}, «${r.texto}» es la pestaña en curso, se dice y se ve entera` + (r.entera === false ? ' (no: está cortada)' : '')
       + `, fuera del borde de ${r.borde} px que se desvanece` + (r.apagada > 1 ? ` (no: entra ${r.apagada} px en él)` : ''));
    // Solo se desvanece el lado que esconde pestañas, en la fila de la pestaña
    // en curso.
    const desborda = await page.evaluate(() =>
      [...document.querySelectorAll('main [appbarrapestanas]')].filter((e) => e.getClientRects().length).at(-1)?.getAttribute('data-desborda'));
    ok(desborda === lado, `  y la barra se desvanece por donde hay más pestañas: ${desborda} (se esperaba ${lado})`);
  }
  // Aquí las barras van ocultas: se lee la que se vería con ratón, que de lado
  // mide de alto lo que la de la página de ancho. Sin su alto, el navegador le
  // da 15 px, un trazo grueso entre las pestañas y su documento.
  const barra = await page.evaluate(() => { const s = getComputedStyle(document.querySelector('main [appbarrapestanas]'), '::-webkit-scrollbar'); return [s.width, s.height]; });
  ok(barra[0] === '6px' && barra[1] === '6px', `y la barra que la corre de lado, tan fina como la de la página (${barra[1]} y ${barra[0]})`);
  // En el directorio, la última y la primera: con la fila desplazada, la una
  // escondería la Dirección y la otra cortaría «Técnicos».
  for (const pestana of ['Participantes', 'Dirección']) {
    const ruta = pestana === 'Participantes' ? '/#/comunicacion#participantes' : '/#/comunicacion#propietario';
    await page.goto(URL + ruta); await quieto(page);
    const r = await enCurso();
    ok(r.cuantas === 1 && r.texto === pestana && r.entera && r.borde === 0 && r.apagada === 0,
       `en ${ruta}, «${r.texto}» es el grupo en curso, se dice y se ve entero` + (r.entera === false ? ' (no: está cortado)' : '')
       + (r.borde ? `, pero la fila tiene un borde de ${r.borde} px que se desvanece` : ''));
    // Las cinco, enteras dentro de la fila y de la pantalla, sin desplazarla
    // ni desvanecerla.
    const fila = await page.evaluate(() => {
      const barra = [...document.querySelectorAll('main [appbarrapestanas]')].filter((e) => e.getClientRects().length).at(-1);
      const c = barra.getBoundingClientRect();
      const grupos = [...barra.querySelectorAll('nav a')].filter((e) => e.getClientRects().length);
      const cortados = grupos.filter((e) => {
        const p = e.getBoundingClientRect();
        return p.left < Math.max(c.left, 0) - 1 || p.right > Math.min(c.right, innerWidth) + 1 || p.top < c.top - 1 || p.bottom > c.bottom + 1;
      }).map((e) => e.textContent.trim());
      return { grupos: grupos.map((e) => e.textContent.trim()), cortados, renglones: new Set(grupos.map((e) => Math.round(e.getBoundingClientRect().top))).size,
        desplaza: barra.scrollWidth > barra.clientWidth + 1 || barra.scrollLeft !== 0, desborda: barra.getAttribute('data-desborda') };
    });
    ok(fila.grupos.length === 5 && fila.cortados.length === 0 && !fila.desplaza && fila.desborda === null,
       `  y los ${fila.grupos.length} grupos (${fila.grupos.join(', ')}) se ven enteros, en ${fila.renglones} ${fila.renglones === 1 ? 'renglón' : 'renglones'}, sin desplazar ni desvanecer la fila`
       + (fila.cortados.length ? ` (no: cortados ${fila.cortados.join(', ')})` : '') + (fila.desplaza ? ' (no: se desplaza)' : '')
       + (fila.desborda ? ` (no: se desvanece por ${fila.desborda})` : ''));
  }
  await page.close();
}

console.log('\n— Y con otro ancho, la fila de pestañas no depende del camino —');
{
  // Una pestaña centrada en un ancho estrecho vuelve a su sitio en uno donde
  // cabe sin moverse: la misma pantalla no sale de dos maneras según de qué
  // ancho se venga.
  const page = await ir('Participante', 'Clasificación', '/#/auditoria#comparaciones', { viewport: { width: 390, height: 800 }, etiqueta: 'pestañas y ancho' });
  const fila = () => page.evaluate(() => Math.round(document.querySelector('main [appbarrapestanas]').scrollLeft));
  await hasta(page, () => document.querySelector('main [appbarrapestanas]').scrollLeft > 0);
  const centrada = await fila();
  await page.setViewportSize({ width: 430, height: 800 });
  await hasta(page, () => document.querySelector('main [appbarrapestanas]').scrollLeft === 0, undefined, 2000);
  const ensanchada = await fila();
  ok(centrada > 0 && ensanchada === 0,
     `a 390 px la fila se desplaza para centrar «Comparaciones» (${centrada} px), y a 430, donde cabe, vuelve al principio (${ensanchada} px)`);
  await page.close();
}

// El título dice dónde se está, y si no cabe, parte renglón. Con puntos
// suspensivos no desbordaría, y a 360 px, lo más común en Android,
// «Configuración del servicio» se quedaría sin final. Y el margen de lo que se
// lee es el de la barra en todas las salas, también en la metodología y el
// manifiesto, con su propia barra.
console.log('\n— A 360 px, cada título dice entero dónde se está, y el contenido arranca donde arranca la barra —');
{
  const SALAS = [
    ['Participante', 'Votación', ['panel', 'votar', 'publicar', 'auditoria', 'comunicacion', 'ayuda', 'mi-perfil', 'manual/participante', 'manifiesto', 'metodologia']],
    ['Anfitrión', 'Verificación', ['panel', 'panel-anfitrion', 'espacio', 'permisos', 'verificacion']],
    ['Gestor', 'Registro', ['panel', 'verificacion']],
    ['Técnico', null, ['panel', 'espacios']],
    ['Propietario', null, ['panel', 'servicio']]
  ];
  // El título de estas es el del documento, sin el encabezado de las salas.
  const SIN_TITULO = ['manual/participante', 'manifiesto', 'metodologia'];
  const recortados = [], torcidas = [];
  let vistos = 0;
  for (const [rol, fase, rutas] of SALAS) {
    const page = await ir(rol, fase, null, { viewport: { width: 360, height: 800 }, etiqueta: `${rol}, 360 px` });
    for (const ruta of rutas) {
      await page.goto(URL + '/#/' + ruta); await quieto(page);
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      // El `h1` con `data-titulo`: el del encabezado de la sala o el de la
      // cabecera del Inicio.
      const { t, barra, main } = await page.evaluate(() => {
        const e = [...document.querySelectorAll('[data-titulo]')].find((x) => x.offsetParent !== null);
        const margen = (sel) => getComputedStyle(document.querySelector(sel)).paddingLeft;
        return { barra: margen('[data-barra]'), main: margen('main'), t: e && { texto: e.textContent.trim(), ancho: e.clientWidth, mide: e.scrollWidth,
          cabe: e.scrollWidth <= e.clientWidth + 1 && e.scrollHeight <= e.clientHeight + 1 } };
      });
      if (barra !== main) torcidas.push(`${ruta}, del ${rol}: barra ${barra}, contenido ${main}`);
      if (SIN_TITULO.includes(ruta)) continue;
      if (!t) { recortados.push(`${ruta} sin título`); continue; }
      vistos++;
      if (!t.cabe) recortados.push(`«${t.texto}» en ${ruta} (${t.ancho} de ${t.mide})`);
    }
    await page.close();
  }
  ok(vistos === 18 && recortados.length === 0,
     `los ${vistos} títulos caben enteros${recortados.length ? ', menos ' + recortados.join('; ') : ''}`);
  ok(torcidas.length === 0, `y en las ${vistos + SIN_TITULO.length} pantallas lo que se lee arranca a la altura de la barra${torcidas.length ? `, menos en ${torcidas.join('; ')}` : ''}`);
}

// El rótulo de la barra de confirmar va en el centro de la barra, como la pista
// a la que sustituye y la cuenta de encima. Si no cabe entre el pulgar y un
// hueco igual al otro lado, se corre hacia ese hueco lo justo y, si ni así,
// parte renglón. Mide 56 px de alto, y crece si la letra o el espaciado de
// quien lee (WCAG 1.4.12) piden más: con ese alto fijo, el rótulo se saldría.
// Se mide también armada, que es cuando más dice, y entre los dos toques no
// cambia de alto. La copia que se recorta al deslizar sigue exactamente encima.
console.log('\n— Y lo que la barra confirma cabe en ella, en su centro, sin que lo tape el pulgar —');
{
  const medirBarra = (page) => page.evaluate(() => {
    const barra = document.querySelector('[role="slider"]');
    const caja = barra.getBoundingClientRect();
    const pulgar = barra.querySelector('.barra-pulgar').getBoundingClientRect();
    const rotulo = barra.querySelector('span:not(.barra-copia)');
    const r = rotulo.getBoundingClientRect();
    const c = barra.querySelector('.barra-copia').getBoundingClientRect();
    // Lo que se pinta, que con una palabra larga puede salirse de su caja.
    const rango = document.createRange(); rango.selectNodeContents(rotulo);
    const pintado = rango.getBoundingClientRect();
    const aUnLado = (r.left + r.right - caja.left - caja.right) / 2;
    return {
      texto: rotulo.textContent.trim(), alto: Math.round(caja.height),
      tapado: Math.max(0, Math.round(pulgar.right - 1 - pintado.left)),
      fuera: Math.max(0, Math.round(Math.max(pintado.right - caja.right, caja.top - r.top, r.bottom - caja.bottom))),
      // Corrido lo justo es pegado al pulgar, a los 2 px que los separan.
      centrado: Math.abs(aUnLado) <= 1 || (aUnLado > 0 && r.left - pulgar.right <= 3),
      aUnLado: Math.round(aUnLado),
      encima: Math.abs(c.left - r.left) < 1 && Math.abs(c.top - r.top) < 1 && Math.abs(c.width - r.width) < 1
    };
  });
  // Un toque la arma y empuja el pulgar, que vuelve solo; Escape la desarma.
  const armada = (page, si) => hasta(page, (si) => {
    const barra = document.querySelector('[role="slider"]');
    return (barra.getAttribute('aria-valuetext') === 'Pulsa otra vez para confirmar') === si && barra.getAttribute('aria-valuenow') === '0';
  }, si);
  const FIRMAS = [
    ['Participante', 'Votación', null, async (page) => {
      await activarCuenta(page);
      await page.goto(URL + '/#/votar'); await quieto(page);
      await page.getByRole('button', { name: /^Votar públicamente/ }).first().click();
      await atrasarDuelo(page);
    }],
    ['Anfitrión', 'Publicación', '/#/publicar', async (page) => {
      await page.locator('app-publicacion textarea').fill('Propongo que cada sesión termine con diez minutos de ruegos y preguntas.');
      await page.getByRole('button', { name: 'Firmar públicamente los cambios', exact: true }).click();
      await atrasarFirma(page);
    }],
    ['Participante', 'Votación', '/#/mi-perfil', (page) => page.getByRole('button', { name: /Eliminar mi rastro/i }).click()]
  ];
  const VISTAS = [
    [320, 'a 320 px'], [360, 'a 360 px'], [1280, 'a 1280 px'],
    [320, 'a 320 px con la letra muy grande', MUY_GRANDE],
    [320, 'a 320 px con la letra muy grande y el texto espaciado', MUY_GRANDE, true],
    [320, 'a 320 px con la letra al doble y el texto espaciado', '200%', true]
  ];
  for (const [rol, fase, ruta, abrir] of FIRMAS) {
    const page = await ir(rol, fase, ruta, { viewport: { width: 320, height: 800 }, etiqueta: 'pulgar' });
    await abrir(page);
    await hasta(page, () => !!document.querySelector('[role="slider"]:not([aria-disabled="true"])'));
    const dichos = new Set(), altos = [], noCaben = [], ladeados = [], sinCopia = [], saltan = [];
    let acto, sinArmar = 0;
    for (const [ancho, donde, letra = '', espaciado = false] of VISTAS) {
      await alAncho(page, ancho, 800); await conLetra(page, letra);
      const hoja = espaciado ? await page.addStyleTag({ content: ESPACIADO }) : null;
      await dosFotogramas(page);
      const suelta = await medirBarra(page);
      acto ??= suelta.texto;
      await page.getByRole('slider').click();
      if (!await armada(page, true)) sinArmar++;
      await transicionesAcabadas(page);
      const conToque = await medirBarra(page);
      for (const v of [suelta, conToque]) {
        dichos.add(v.texto);
        const cual = `«${v.texto}» ${donde}`;
        if (v.tapado || v.fuera) noCaben.push(`${cual} (${[v.tapado && `tapa ${v.tapado} px`, v.fuera && `se sale ${v.fuera} px`].filter(Boolean).join(' y ')})`);
        if (!v.centrado) ladeados.push(`${cual} (a ${v.aUnLado} px)`);
        if (!v.encima) sinCopia.push(cual);
      }
      if (conToque.alto !== suelta.alto) saltan.push(`${donde}, de ${suelta.alto} a ${conToque.alto} px`);
      altos.push(suelta.alto);
      await page.keyboard.press('Escape'); await armada(page, false);
      await hoja?.evaluate((h) => h.remove());
    }
    ok(!sinArmar && dichos.size === 2 && dichos.has(`Pulsa otra vez: ${acto}`), `en ${VISTAS.length} vistas, un toque arma la barra: «${[...dichos].join('» y «')}»`);
    ok(!noCaben.length, `  y los dos rótulos se leen enteros, dentro de la barra y fuera del pulgar${salvo(noCaben, ', menos ', '; ')}`);
    ok(!ladeados.length, `  en el centro de la barra o, si no caben, corridos lo justo${salvo(ladeados, ', menos ', '; ')}`);
    ok(!sinCopia.length, `  con su copia recortada exactamente encima${salvo(sinCopia, ', menos ', '; ')}`);
    ok(altos.slice(0, 3).every((a) => a === 56) && !saltan.length,
       `  y la barra mide 56 px, o lo que pida la letra, sin cambiar de alto entre los dos toques (${altos.join(', ')})${salvo(saltan, ', menos ', '; ')}`);
    await page.close();
  }
}

// El aviso de tabla vacía va a lo ancho del carril (`ancho-del-carril`,
// styles.css) y se centra en él: en fichas, su celda mide lo que su texto, y se
// quedaría a la izquierda.
console.log('\n— Y lo que dice una tabla vacía se lee sin desplazarla —');
{
  const page = await ir('Participante', 'Clasificación', null, { viewport: { width: 390, height: 800 }, etiqueta: 'vacía' });
  for (const seccion of ['participantes', 'contribuciones', 'administracion']) {
    await page.goto(URL + '/#/auditoria#' + seccion); await quieto(page);
    await page.getByRole('searchbox').first().fill('zzzz'); await quieto(page);
    const d = await page.locator('tbody td[colspan]').last().evaluate((td) => {
      const r = document.createRange(); r.selectNodeContents(td);
      const caja = r.getBoundingClientRect();
      let carril = td.parentElement;
      while (carril && !/(auto|scroll)/.test(getComputedStyle(carril).overflowX)) carril = carril.parentElement;
      const c = carril.getBoundingClientRect();
      return { texto: td.textContent.trim().replace(/\s+/g, ' '), dentro: caja.left >= c.left - 1 && caja.right <= c.right + 1,
               aUnLado: Math.round((caja.left + caja.right - c.left - c.right) / 2) };
    });
    ok(d.dentro && Math.abs(d.aUnLado) <= 1, `#${seccion}: «${d.texto}» se lee entero y centrado en su carril${d.aUnLado ? ` (a ${d.aUnLado} px de su centro)` : ''}`);
  }
  await page.close();
}

// El día de la DEMO como lo dice su chapa, «sáb, 17/10», en el formato del
// navegador.
const diaDeLaChapa = async (page) => page.evaluate((iso) => new Intl.DateTimeFormat('es-ES',
  { weekday: 'short', day: '2-digit', month: '2-digit', timeZone: 'UTC' }).format(Date.parse(iso + 'T12:00:00Z')),
  await svc(page, (s) => s.hoy()));
const textoDe = async (e) => (await e.innerText()).replace(/\s+/g, ' ').trim();
// Lo que se ve de la chapa y lo que se oye de ella: el día de la semana,
// abreviado a la vista y entero al oído («mié», «miércoles»).
const vistoDe = (e) => e.evaluate((el) => {
  const copia = el.cloneNode(true);
  copia.querySelectorAll('.sr-only').forEach((nodo) => nodo.remove());
  return copia.textContent.replace(/\s+/g, ' ').trim();
});
const oidoDe = async (e) => (await e.ariaSnapshot()).replace(/\s+/g, ' ');
const diaEnteroDe = async (page) => page.evaluate((iso) => new Intl.DateTimeFormat('es-ES', { weekday: 'long', timeZone: 'UTC' })
  .format(Date.parse(iso + 'T12:00:00Z')), await svc(page, (s) => s.hoy()));

console.log('\n— En el teléfono, la chapa de la DEMO abre una hoja —');
{
  // La chapa de la barra dice que es la DEMO y qué día es (la fase la dicen la
  // hoja y el calendario) y abre una hoja con los controles sobre la página.
  // Escape la cierra y devuelve el foco; cambiar de pantalla también la cierra.
  const page = await ir('Participante', 'Votación', null, { viewport: { width: 375, height: 700 }, etiqueta: 'chapa' });
  await quieto(page);
  const chapa = page.locator('[data-desplegar-dia]');
  const hoja = page.locator('#dia-demo');
  ok(await chapa.count() === 1 && await hoja.count() === 0, 'la chapa está en la barra, y la hoja cerrada');
  ok(/DEMO/.test(await vistoDe(chapa)) && (await vistoDe(chapa)).includes(await diaDeLaChapa(page)) && !/Votación/.test(await textoDe(chapa)),
     `y dice que es la DEMO y qué día es, no la fase: «${await vistoDe(chapa)}»`);
  const oido = await oidoDe(chapa), entero = await diaEnteroDe(page);
  ok(oido.includes(`${entero}, ${(await diaDeLaChapa(page)).split(', ')[1]}`) && !oido.includes((await diaDeLaChapa(page)).split(',')[0] + ','),
     `  y al oído, el día de la semana entero: «${oido}»`);
  ok(await chapa.getAttribute('aria-expanded') === 'false', 'y se anuncia cerrada');

  const arriba = () => page.evaluate(() => document.querySelector('main').getBoundingClientRect().top);
  const antes = await arriba();
  await chapa.click(); await quieto(page);
  ok(await hoja.count() === 1 && await chapa.getAttribute('aria-expanded') === 'true', 'pulsarla abre la hoja, y lo dice');
  ok(await page.evaluate(() => !!document.activeElement?.closest('#dia-demo')), 'con el foco ya dentro, en su primer control');
  ok(Math.abs(await arriba() - antes) < 1, `y la página no se mueve: cae encima (${Math.round(antes)} → ${Math.round(await arriba())} px)`);

  await page.getByRole('button', { name: 'Avanzar un día' }).click(); await quieto(page);
  ok(await hoja.count() === 1, 'mover el día la deja abierta');
  ok(await chapa.evaluate(e => e.hasAttribute('data-dia-movido')) && (await vistoDe(chapa)).includes(await diaDeLaChapa(page)),
     `y la chapa lleva la marca del día movido y dice adónde: «${await vistoDe(chapa)}»`);

  await page.keyboard.press('Escape'); await quieto(page);
  ok(await hoja.count() === 0, 'Escape la cierra');
  ok(await page.evaluate(() => document.activeElement?.hasAttribute('data-desplegar-dia')), 'y el foco vuelve a la chapa');

  await chapa.click(); await quieto(page);
  await page.evaluate(() => { location.hash = '#/ayuda'; }); await quieto(page);
  ok(await hoja.count() === 0, 'y cambiar de pantalla la cierra también');

  // Y un clic en la página, fuera de ella, en algo que no es un control.
  await chapa.click(); await quieto(page);
  const punto = await page.evaluate(() => {
    const abajo = document.querySelector('#dia-demo').getBoundingClientRect().bottom;
    for (let y = Math.ceil(abajo) + 20; y < innerHeight - 90; y += 10) {
      for (const x of [24, innerWidth / 2, innerWidth - 24]) {
        const e = document.elementFromPoint(x, y);
        if (e && e.closest('main') && !e.closest('a, button, input, select, textarea, label, summary, [tabindex], [role="slider"]')) return { x, y };
      }
    }
    return null;
  });
  ok(await hoja.count() === 1 && !!punto, 'abierta otra vez,');
  if (punto) { await page.mouse.click(punto.x, punto.y); await quieto(page); }
  ok(await hoja.count() === 0, `un clic en la página, fuera de la hoja, la cierra (en ${punto && Math.round(punto.y)} px)`);
  // En el iPhone, tocar un texto que no se pulsa no manda `click`: al documento
  // solo le llega que el dedo se levanta.
  await chapa.click(); await quieto(page);
  const otraVez = await hoja.count();
  if (punto) await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)
    .dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'touch' })), punto);
  await quieto(page);
  ok(otraVez === 1 && await hoja.count() === 0, 'y el toque del que Safari no hace un clic, también');

  // Y el tabulador que sale de ella: lo enfocado después, al principio de la
  // página, quedaría debajo de la hoja (WCAG 2.4.11), con la página bajada o
  // sin bajar, y su Escape ya no la alcanzaría. Hacia atrás, igual. La chapa,
  // pulsada con el foco dentro, la cierra y no la vuelve a abrir.
  const enLaHoja = () => page.evaluate(() => !!document.activeElement?.closest('#dia-demo'));
  const tapado = () => page.evaluate(() => {
    const e = document.activeElement, r = e.getBoundingClientRect();
    const encima = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !encima || !(e === encima || e.contains(encima)) ? (encima?.closest('[id]')?.id || encima?.tagName || 'nada') : null;
  });
  for (const bajada of [false, true]) {
    await page.evaluate((b) => window.scrollTo(0, b ? 400 : 0), bajada);
    await chapa.click(); await quieto(page);
    let pasos = 0;
    while (await enLaHoja() && pasos++ < 20) await page.keyboard.press('Tab');
    await quieto(page);
    const fuera = await page.evaluate(() => {
      const e = document.activeElement;
      return e && e !== document.body && !e.closest('app-barra-aplicacion')
        ? (e.labels?.[0]?.textContent || e.getAttribute('aria-label') || e.textContent).trim().replace(/\s+/g, ' ').slice(0, 40) : null;
    });
    const debajo = await tapado();
    ok(pasos > 1 && await hoja.count() === 0 && fuera !== null && !debajo,
       `${bajada ? 'con la página bajada, ' : ''}el tabulador sale de la hoja tras ${pasos} controles, la cierra y lo enfocado se ve: «${fuera}»${debajo ? `, bajo ${debajo}` : ''}`);
  }
  await chapa.click(); await quieto(page);
  await page.keyboard.press('Shift+Tab'); await quieto(page);
  ok(await hoja.count() === 0 && !await enLaHoja(), 'y hacia atrás, desde su primer control, también');
  await chapa.click(); await quieto(page);
  ok(await enLaHoja(), 'abierta con la chapa, el foco entra;');
  await chapa.click(); await quieto(page);
  ok(await hoja.count() === 0 && await chapa.getAttribute('aria-expanded') === 'false',
     'y la chapa, pulsada con el foco dentro, la cierra: salir del foco no la vuelve a abrir');

  // En Safari, la chapa pulsada no toma el foco, y el que la hoja pone en «−7»
  // pasa por uno del teclado: su globo taparía «Siguiente fase». Y mover el día
  // no lleva el foco a «Siguiente fase»: saldría su globo, que cubre la hoja, y
  // el comicio quedaría a una tecla de concluir.
  await page.reload(); await quieto(page); await page.evaluate(COMO_SAFARI);
  await chapa.click(); await quieto(page);
  await ventana(page, 400, 'que no salga el globo, que tarda 150 ms');
  const abierta = await page.evaluate(() => ({ foco: document.activeElement.dataset.mover, globo: getComputedStyle(document.activeElement, '::after').display }));
  await page.locator('#dia-demo [data-mover="1"]').click(); await quieto(page);
  const enOtro = await page.evaluate(() => document.activeElement !== document.body);
  ok(abierta.foco === '-7' && abierta.globo === 'none' && !enOtro && await hoja.count() === 1,
     `como en Safari, donde lo pulsado no toma el foco, la hoja se abre sin el globo de «−7» (${abierta.globo}), y mover el día no lleva el foco a otro botón`);
  await page.close();
}

// Con la ventana que cambia de ancho (el teléfono que se gira, la ventana que
// se estrecha), al volver al teléfono la hoja se abre solo si el foco ya está
// en la banda. Abierta en el teléfono, ensanchada la ventana y estrechada otra
// vez con el foco en la página, caería encima de lo enfocado, y salir de ella
// no la cerraría: el foco no ha estado dentro. Y con el foco en la banda,
// cerrarse lo dejaría en el cuerpo.
console.log('\n— Y al volver al ancho del teléfono, ni la hoja ni «Más» caen solos encima de lo enfocado —');
{
  const page = await ir('Anfitrión', 'Publicación', null, { viewport: { width: 375, height: 700 }, etiqueta: 'hoja al girar' });
  await quieto(page);
  const chapa = page.locator('[data-desplegar-dia]');
  const hoja = page.locator('#dia-demo');
  // Lo enfocado, arrimado a donde caería lo que se abre: la hoja, bajo la
  // barra; «Más», sobre la de abajo.
  const foco = (borde) => page.evaluate((b) => {
    const e = document.activeElement;
    if (b) e.scrollIntoView({ block: b, behavior: 'instant' });
    const r = e.getBoundingClientRect();
    const encima = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return { nombre: (e.getAttribute('aria-label') || e.textContent).trim().replace(/\s+/g, ' ').slice(0, 40),
      enLaHoja: !!e.closest('#dia-demo'), cuerpo: e === document.body,
      tapa: encima && !(e === encima || e.contains(encima)) ? (encima.closest('[id]')?.id || encima.tagName) : null };
  }, borde);
  await chapa.click(); await quieto(page);
  const abierta = await hoja.count() === 1;
  await alAncho(page, 1024, 700);
  await page.locator('main a[href]').first().focus();
  await alAncho(page, 375, 700);
  const fuera = await foco('start');
  ok(abierta && await hoja.count() === 0 && await chapa.getAttribute('aria-expanded') === 'false' && !fuera.tapa,
     `abierta en el teléfono y con el foco en la página a 1024 px, al estrecharse no vuelve a abrirse encima de «${fuera.nombre}»${fuera.tapa ? `: la tapa ${fuera.tapa}` : ''}`);
  await alAncho(page, 1024, 700);
  await page.locator('#dia-demo [data-mover="1"]').focus();
  await alAncho(page, 375, 700);
  const dentro = await foco();
  ok(await hoja.count() === 1 && dentro.enLaHoja && !dentro.cuerpo && await chapa.getAttribute('aria-expanded') === 'true',
     `y con el foco en la banda, al estrecharse se abre con él dentro, en «${dentro.nombre}»`);
  // Y «Más», abierto en el teléfono, se cierra cuando los destinos suben a la
  // barra: si no, volvería abierto con ellos abajo, igual de encima.
  const mas = page.getByRole('navigation', { name: 'Principal' }).getByRole('button', { name: 'Más', exact: true });
  await mas.click(); await quieto(page);
  const masAbierto = await page.locator('#destinos-mas').count() === 1;
  await alAncho(page, 1400, 700);
  await page.locator('main a[href]').first().focus();
  await alAncho(page, 375, 700);
  const tras = await foco('end');
  ok(masAbierto && await page.locator('#destinos-mas').count() === 0 && await mas.getAttribute('aria-expanded') === 'false' && !tras.tapa,
     `y «Más», abierto en el teléfono, no vuelve abierto al estrecharse la ventana, encima de «${tras.nombre}»${tras.tapa ? `: la tapa ${tras.tapa}` : ''}`);
  await page.close();
}

console.log('\n— Del teléfono a 1024 px, las tablas de Permisos se miden sin bucle —');
{
  // Al pasar de fichas a tabla, cada carril decide si su tabla cabe, y la
  // recorta o la deja desplazarse. Hacerlo mientras el navegador reparte las
  // medidas dejaría «ResizeObserver loop completed with undelivered
  // notifications» en la consola, y con el movimiento reducido, siempre.
  const propios = [];
  const page = await nuevaPagina(b, propios, { viewport: { width: 320, height: 640 }, tactil: true, etiqueta: 'carril' });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await entrar(page, 'Propietario');
  await page.goto(URL + '/#/permisos'); await quieto(page);
  await alAncho(page, 1024, 700);
  await ventana(page, 600, 'que, pasada a tabla, ningún carril deje el bucle de ResizeObserver en la consola');
  const bucles = propios.filter((f) => /ResizeObserver/.test(f));
  ok(bucles.length === 0, `sin bucle de medidas en la consola${bucles.length ? `: ${bucles[0]}` : ''}`);
  // Y lo decidido al fotograma siguiente es lo que mide la tabla ya colocada.
  const carriles = await page.evaluate(() => [...document.querySelectorAll('.marco-tabla')].map((e) =>
    ({ cabe: e.hasAttribute('data-cabe'), mide: e.scrollWidth <= e.clientWidth + 1 })));
  ok(carriles.length > 0 && carriles.every((c) => c.cabe === c.mide),
     `y cada uno de los ${carriles.length} carriles dice si cabe como lo mide: ${JSON.stringify(carriles)}`);
  fallos.push(...propios.filter((f) => !/ResizeObserver/.test(f)));
  await page.close();
}

console.log('\n— En la sala de votación, el Escape de la hoja del día es de la hoja —');
{
  // Con una tarjeta elegida con el teclado, la hoja abierta desde la chapa, el
  // día movido y el foco en «Volver a hoy», que no lleva globo: Escape cierra
  // la hoja y no llega a la sala, que desharía la elección.
  const page = await nuevaSesion({ viewport: { width: 390, height: 844 }, etiqueta: 'hoja en la sala' });
  await enLaSalaDeVotar(page);
  const elegido = () => comp(page, (c) => c.elegida(), 'app-votacion');
  await page.locator('[data-duelo]').first().getByRole('button', { name: /^Votar/ }).focus();
  await page.keyboard.press('Enter'); await asentado(page, 300);
  await page.locator('[data-desplegar-dia]').focus(); await page.keyboard.press('Enter'); await quieto(page);
  await page.locator('[data-mover="1"]').focus(); await page.keyboard.press('Enter'); await quieto(page);
  await page.locator('[data-volver-a-hoy]').focus();
  const antes = { elegido: await elegido(), hoja: await page.locator('#dia-demo').count() };
  await page.keyboard.press('Escape'); await quieto(page);
  ok(antes.elegido === 'A' && antes.hoja === 1 && await page.locator('#dia-demo').count() === 0 && await elegido() === 'A',
     `elegida la primera y movido el día, Escape en «Volver a hoy» cierra la hoja sin deshacer la elección (${antes.elegido} → ${await elegido()})`);
  await page.close();
}

console.log('\n— Y deslizar la página con el dedo no deshace la elección; tocar fuera, sí; y el toque que vota no elige en la pareja siguiente —');
{
  // A 664 px de alto, con las barras del navegador del teléfono, el duelo no
  // cabe entero. Se desliza desde el enunciado, fuera de las tarjetas.
  const page = await nuevaSesion({ viewport: { width: 390, height: 664 }, tactil: true, etiqueta: 'dedo en la sala' });
  await enLaSalaDeVotar(page);
  const elegidas = () => page.locator('[data-elegida]').count();
  await page.locator('[data-duelo] button').first().tap(); await asentado(page, 300);
  const enunciado = page.locator('[data-pregunta-del-duelo]');
  const { x, y, desde } = await enunciado.evaluate((e) => {
    const r = e.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, desde: scrollY };
  });
  const cdp = await page.context().newCDPSession(page);
  const dedo = (type, dy) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: y + dy }] });
  await dedo('touchStart', 0);
  for (let dy = -15; dy >= -90; dy -= 15) await dedo('touchMove', dy);
  await dedo('touchEnd'); await asentado(page, 300);
  const bajada = await page.evaluate((y0) => Math.round(scrollY - y0), desde);
  ok(bajada > 0 && await elegidas() === 1, `la página baja ${bajada} px y la tarjeta sigue elegida`);
  await page.evaluate(() => scrollTo(0, 0));
  // Tocar otro botón es lo suyo, y no desistir: mientras corre la espera se
  // leen los porqués, o se abre el menú o la hoja del día. Estos dos se cierran
  // también tocando fuera, casi siempre la otra tarjeta, y el toque es suyo.
  const borran = [], otra = page.locator('[data-duelo] [data-texto-del-voto]').last();
  for (const [que, boton, fuera] of [['«Por qué»', page.locator('main [data-voto-publico] button')],
                                     ['«¿Por qué esta pareja?»', page.getByRole('button', { name: '¿Por qué esta pareja?' })],
                                     ['el menú de la cuenta', page.locator('app-menu > button'), otra],
                                     ['la hoja del día', page.locator('[data-desplegar-dia]'), otra]]) {
    if (!await elegidas()) { await page.locator('[data-duelo] button').first().tap(); await asentado(page, 300); }
    await boton.tap(); await asentado(page, 300);
    if (await boton.getAttribute('aria-expanded') !== 'true' || await elegidas() !== 1) borran.push(`abrir ${que}`);
    await (fuera ?? boton).tap(); await asentado(page, 300);
    if (await boton.getAttribute('aria-expanded') !== 'false' || !await page.locator('[data-duelo]').first().evaluate((e) => e.matches('[data-elegida]'))) borran.push(`cerrar ${que}`);
  }
  ok(borran.length === 0, `y abrir con el dedo un porqué, el menú o la hoja del día no la deshace, ni cerrarlos la cambia, aunque se toque la otra${borran.length ? `; sí ${borran.join(', ')}` : ''}`);
  await page.evaluate(() => scrollTo(0, 0));
  await enunciado.tap(); await asentado(page, 300);
  ok(await elegidas() === 0, 'y tocar el enunciado la deja sin elegir');

  // Con la letra grande y la página al final, la barra va al pie del duelo, y
  // al votar la página sube: bajo el dedo queda una tarjeta de la pareja nueva,
  // que el clic del mismo toque elegiría.
  await conLetra(page, MUY_GRANDE);
  await page.locator('[data-duelo] button').nth(1).tap();
  await atrasarDuelo(page); await asentado(page, 400);
  await page.evaluate(() => {
    scrollTo(0, document.documentElement.scrollHeight);
    window.__zovClics = 0; addEventListener('click', () => { window.__zovClics++; }, true);
  });
  await dosFotogramas(page);
  const pulgar = await page.locator('.barra-pulgar').boundingBox(), punto = [pulgar.x + 28, pulgar.y + 28];
  const dados = () => svc(page, (s) => s.actividadPropia().votosDados), antes = await dados();
  await page.touchscreen.tap(...punto); await pausaEntreToques(page);
  await page.touchscreen.tap(...punto); await asentado(page, 600);
  const debajo = await page.evaluate((p) => ({ tarjeta: !!document.elementFromPoint(...p)?.closest('[data-duelo]'), clics: window.__zovClics }), punto);
  ok(await dados() === antes + 1 && debajo.tarjeta && debajo.clics === 0 && await elegidas() === 0,
     `votado con dos toques en el pulgar, ${debajo.tarjeta ? 'bajo el dedo queda' : 'bajo el dedo no queda'} una tarjeta de la pareja siguiente, que sale sin elegir (${debajo.clics} clics tras los toques)`);
  await cdp.detach();
  await page.close();
}

// El «Por qué» que despliega lo que va delante de él, en su mismo párrafo,
// baja con lo desplegado: el del aviso del viaje, en la hoja del día, y el del
// voto público. En una pantalla baja se iría de la vista con el foco dentro: a
// 320 × 256, con la página arriba, el de la hoja pasa de 201 a 491 px. Se le
// sigue lo justo, por encima de la navegación de abajo; donde ya se ve, la
// página no se mueve.
console.log('\n— Y el «Por qué» que se despliega delante de sí no se lleva el foco fuera de la vista —');
{
  const visto = (boton) => boton.evaluate((e) => {
    const r = e.getBoundingClientRect();
    const abajo = innerHeight - (parseFloat(getComputedStyle(document.documentElement).scrollPaddingBottom) || 0);
    return { arriba: Math.round(r.top), abajo: Math.round(r.bottom), y: Math.round(scrollY), dentro: r.top >= 0 && r.bottom <= abajo + 1,
      foco: document.activeElement === e, abierto: e.getAttribute('aria-expanded') === 'true' && e.textContent.trim() === 'Menos' };
  });
  // Con el foco en el botón y el botón al pie de lo que se ve, si la página
  // llega: lo que lo empuje lo saca. Si no, donde quede con la página arriba.
  const desplegar = async (page, boton) => {
    await boton.evaluate((e) => {
      e.focus({ preventScroll: true });
      const abajo = innerHeight - (parseFloat(getComputedStyle(document.documentElement).scrollPaddingBottom) || 0);
      scrollBy(0, e.getBoundingClientRect().bottom + 5 - abajo);
    });
    const antes = await visto(boton);
    await page.keyboard.press('Space'); await asentado(page, 300);
    return { antes, tras: await visto(boton) };
  };
  const dicho = ({ antes, tras }) => `de ${antes.arriba}–${antes.abajo} a ${tras.arriba}–${tras.abajo} px, y la página de ${antes.y} a ${tras.y}`;
  const bien = ({ antes, tras }, sigue) => antes.dentro && tras.abierto && tras.foco && tras.dentro && (sigue ? tras.y > antes.y : tras.y === antes.y);

  // A 320 × 256 la barra no se clava y la hoja baja con la página; en el
  // teléfono de pie, la hoja va con la barra clavada, y cabe.
  for (const [ancho, alto, sigue] of [[320, 256, true], [390, 844, false]]) {
    const page = await ir('Participante', 'Votación', null, { viewport: { width: ancho, height: alto }, etiqueta: `por qué de la hoja a ${ancho} × ${alto}` });
    await page.locator('[data-desplegar-dia]').click(); await quieto(page);
    await page.locator('[data-mover="1"]').click(); await quieto(page);
    const m = await desplegar(page, page.locator('#dia-demo [data-por-que]'));
    ok(bien(m, sigue), `a ${ancho} × ${alto}, el «Por qué» del día movido se despliega con el foco en él, a la vista`
       + `${sigue ? ' por encima de la navegación' : ', sin mover la página'} (${dicho(m)})`);
    await page.close();
  }

  // El del voto público, en la sala: con la letra normal, arriba del todo, baja
  // sin salirse; con la del navegador a 24 px, se sale si no se le sigue.
  const page = await nuevaSesion({ viewport: { width: 320, height: 256 }, etiqueta: 'por qué del voto público' });
  await enLaSalaDeVotar(page);
  const boton = page.locator('main [data-voto-publico] button');
  const normal = await desplegar(page, boton);
  ok(bien(normal, false), `en la sala, a 320 × 256, el del voto público se despliega a la vista, sin mover la página (${dicho(normal)})`);
  await page.keyboard.press('Space'); await quieto(page);
  await letraDelNavegador(page, 24); await quieto(page);
  const grande = await desplegar(page, boton);
  ok(bien(grande, true), `  y con la letra del navegador a 24 px, se le sigue (${dicho(grande)})`);
  await page.close();
}

console.log('\n— Desde 640 px, la chapa abre y pliega la banda, que cuelga de la barra y se queda como se dejó —');
{
  const page = await ir('Participante', 'Votación', null, { viewport: { width: 800, height: 700 }, etiqueta: 'banda' });
  await quieto(page);
  const banda = page.locator('#dia-demo');
  const chapa = page.locator('[data-desplegar-dia]');
  const enLaChapa = () => page.evaluate(() => document.activeElement?.hasAttribute('data-desplegar-dia'));
  ok(await banda.count() === 1 && await chapa.count() === 1 && await chapa.getAttribute('aria-expanded') === 'true',
     'al entrar, la banda está desplegada, y la chapa sigue en la barra diciéndolo');
  // Debajo de la barra, y detrás en el documento: se oye después de la barra
  // que se ve encima. Clavada con ella y en el flujo: no tapa la página.
  const d = await page.evaluate(() => {
    const barra = document.querySelector('app-barra-aplicacion header'), banda = document.querySelector('#dia-demo');
    return { barra: barra.getBoundingClientRect().bottom, arriba: banda.getBoundingClientRect().top, abajo: banda.getBoundingClientRect().bottom,
      detras: !!(barra.compareDocumentPosition(banda) & Node.DOCUMENT_POSITION_FOLLOWING),
      main: document.querySelector('main').getBoundingClientRect().top };
  });
  ok(d.detras && Math.abs(d.arriba - d.barra) < 1, `cuelga de la barra: debajo (a ${Math.round(d.arriba)} px, donde acaba la barra) y detrás en el documento`);
  ok(d.abajo <= d.main, `y la página empieza debajo de ella (${Math.round(d.abajo)} ≤ ${Math.round(d.main)} px)`);

  await page.getByRole('button', { name: 'Avanzar un día' }).click(); await quieto(page);
  ok((await vistoDe(chapa)).includes(await diaDeLaChapa(page)) && await chapa.evaluate(e => e.hasAttribute('data-dia-movido')),
     `mover el día lo cambia en la chapa, con su marca: «${await vistoDe(chapa)}»`);
  await page.getByRole('button', { name: 'Plegar el día de la DEMO' }).click(); await quieto(page);
  ok(await banda.count() === 0 && await chapa.count() === 1 && await chapa.getAttribute('aria-expanded') === 'false',
     'plegada, queda la chapa, que la dice plegada');
  ok(await enLaChapa(), 'y el foco pasa a la chapa');

  await page.reload(); await quieto(page);
  ok(await banda.count() === 0 && await chapa.getAttribute('aria-expanded') === 'false', 'recargar la deja plegada');

  await chapa.click(); await quieto(page);
  ok(await page.getByRole('button', { name: 'Avanzar un día' }).count() === 1, 'y la chapa la despliega con sus controles');
  ok(await enLaChapa() && await chapa.getAttribute('aria-expanded') === 'true',
     'con el foco aún en la chapa, que ya la dice desplegada, como cualquier revelación');
  // Entra animada, y la animación se apaga al acabar: si no, el armazón la
  // repetiría al volver a montarse. Se espera a que se apague.
  await hasta(page, () => !document.querySelector('#dia-demo')?.classList.contains('animate-despliegue'));
  const animada = () => banda.evaluate((e) => e.classList.contains('animate-despliegue'));
  ok(!(await animada()), 'acabada su entrada, la banda deja de llevar la animación');
  await page.goto(URL + '/#/manifiesto'); await quieto(page);
  await page.goBack(); await quieto(page);
  ok(await banda.count() === 1 && !(await animada()), 'y al volver de una pantalla sin barra, no entra otra vez animada');
  await chapa.click(); await quieto(page);
  ok(await banda.count() === 0 && await chapa.getAttribute('aria-expanded') === 'false' && await enLaChapa(),
     'y la vuelve a plegar');
  await page.close();
}

console.log('\n— Y con el día movido, la banda sigue en un renglón, con su porqué a un clic —');
{
  // Con el día movido, la banda clavada no crece: es una frase y el resto se
  // abre con «Por qué». El botón de plegarla queda a la derecha del primer
  // renglón.
  const page = await ir('Participante', 'Votación', null, { viewport: { width: 1280, height: 800 }, etiqueta: 'renglon' });
  await quieto(page);
  const banda = page.locator('#dia-demo');
  const porQue = banda.locator('[data-por-que]');
  // Alto de la banda y distancia al renglón de «DEMO» del botón de plegarla y
  // del aviso, y de su borde derecho al de la banda.
  const medida = () => page.evaluate(() => {
    const r = (e) => e?.getBoundingClientRect();
    const centro = (e) => r(e) && r(e).top + r(e).height / 2;
    const banda = document.querySelector('#dia-demo');
    const demo = centro([...banda.querySelectorAll('span')].find((s) => s.textContent.trim() === 'DEMO'));
    const plegar = banda.querySelector('[aria-label="Plegar el día de la DEMO"]');
    const aviso = banda.querySelector('[data-aviso-del-viaje]');
    return { alto: r(banda).height, plegar: Math.abs(centro(plegar) - demo),
      derecha: r(plegar.parentElement).right - r(plegar).right - parseFloat(getComputedStyle(plegar.parentElement).paddingRight),
      aviso: aviso ? Math.abs(centro(aviso) - demo) : null };
  });
  const hoy = await medida();
  ok(hoy.aviso === null && await porQue.count() === 0, 'en la fecha real no hay nada que avisar');

  await page.getByRole('button', { name: /^Siguiente fase/ }).click(); await quieto(page);
  const movido = await medida();
  ok(Math.abs(movido.alto - hoy.alto) < 1, `con el día movido, la banda mide lo mismo que en la fecha real (${Math.round(hoy.alto)} → ${Math.round(movido.alto)} px)`);
  ok(movido.aviso !== null && movido.aviso < 2, 'y el aviso va en el mismo renglón que lo demás');
  // Solo el porqué dice que nadie decreta las fases (las 12:00 no sirven de
  // marca: la banda lleva la hora).
  ok(/deja rastro/.test(await banda.innerText()) && !/nadie las decreta/.test(await banda.innerText()),
     'diciendo en una frase que avanzar deja rastro, sin el porqué');
  ok(await porQue.getAttribute('aria-expanded') === 'false', '  y su «Por qué», que se anuncia recogido');

  await porQue.click(); await quieto(page);
  const entero = await banda.innerText();
  ok(await porQue.getAttribute('aria-expanded') === 'true' && /Menos/.test(await porQue.innerText()),
     'pulsarlo lo abre, y lo dice');
  ok([/nadie las decreta/, /los días pasan solos/, /no firman ni votan/, /reinicia la DEMO/].every((re) => re.test(entero)),
     'y se lee entero: que las fases no las decreta nadie, qué pasa en uso real, que los demás miembros no actúan y cómo se borra el rastro');
  ok(await page.evaluate(() => document.activeElement?.hasAttribute('data-por-que')), 'con el foco aún en el botón');

  // De vuelta, el aviso es otro y se lee recogido aunque el anterior se abriera.
  await page.getByRole('button', { name: 'Volver a hoy' }).click(); await quieto(page);
  const vuelta = await medida();
  ok(/dejó rastro/.test(await banda.innerText()) && !/no se recalcula/.test(await banda.innerText())
     && await porQue.getAttribute('aria-expanded') === 'false',
     'al volver a hoy, el aviso del rastro sale recogido, aunque el del viaje se hubiera abierto');
  ok(Math.abs(vuelta.alto - hoy.alto) < 1 && vuelta.aviso < 2, `  y en el mismo renglón (${Math.round(vuelta.alto)} px)`);

  for (const ancho of [1280, 1024, 768, 640]) {
    await alAncho(page, ancho, 800);
    const m = await medida();
    ok(m.plegar < 2 && Math.abs(m.derecha) < 1,
       `a ${ancho} px, el botón de plegarla va a la derecha del primer renglón (a ${m.plegar.toFixed(1)} px de su centro y ${m.derecha.toFixed(1)} del borde)`);
  }
  await page.close();
}

console.log('\n— Y sus controles no se mueven al pulsarlos: el segundo toque cae donde el primero —');
{
  // El primer toque no ha de correr los controles, o el segundo caería en otra
  // cosa. Se pulsa cada uno dos veces en el mismo punto: el día se mueve las
  // dos, y donde estaba lo que se va no queda nada pulsable.
  const dias = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
  for (const [ancho, alto, letra] of [[1280, 800, ''], [1024, 800, ''], [768, 900, ''], [640, 800, ''], [640, 800, MUY_GRANDE], [390, 844, ''], [360, 740, MUY_GRANDE]]) {
    const telefono = ancho < 640;
    const page = await ir('Participante', 'Votación', null, { viewport: { width: ancho, height: alto }, tactil: telefono, etiqueta: 'dedo' });
    await quieto(page);
    if (letra) await conLetra(page, letra);
    // La hoja entra con el gesto de lo que se despliega, subiendo un poco: se
    // apunta a sus controles cuando ha llegado.
    if (telefono) {
      await page.locator('[data-desplegar-dia]').tap(); await quieto(page);
      await hasta(page, () => !document.getElementById('dia-demo')?.getAnimations().length);
    }
    const donde = `${telefono ? 'en la hoja del teléfono, ' : ''}a ${ancho} px${letra ? ' y con la letra muy grande' : ''}`;
    const centro = (sel) => page.evaluate((s) => {
      const r = document.querySelector('#dia-demo ' + s)?.getBoundingClientRect();
      return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
    }, sel);
    // El control que se pulsaría en ese punto, o nada.
    const debajo = (p) => page.evaluate(({ x, y }) => {
      const e = document.elementFromPoint(x, y)?.closest('button, a, input, select');
      return e ? (e.getAttribute('aria-label') || e.textContent.trim()) : null;
    }, p);
    const tocar = async (p) => {
      if (telefono) await page.touchscreen.tap(p.x, p.y); else await page.mouse.click(p.x, p.y);
      await quieto(page);
    };
    const hoy = () => svc(page, (s) => s.hoy());
    // La hoja del teléfono va sin el rótulo de la DEMO (lo dice la chapa). Con
    // el dedo, los días, de 44 px, van en el primer renglón, junto al de
    // cerrar, y «Siguiente fase», a ras de ellos en el de debajo: a 390 px no
    // caben los cinco en uno.
    if (ancho === 390) {
      const caja = (sel) => page.evaluate((s) => {
        const r = document.querySelector('#dia-demo ' + s)?.getBoundingClientRect();
        return r ? { izquierda: r.left, arriba: r.top, abajo: r.bottom, y: r.top + r.height / 2 } : null;
      }, sel);
      const [menos7, mas7, siguiente, cerrar] = await Promise.all(
        ['[data-mover="-7"]', '[data-mover="7"]', '[data-siguiente-fase]', '[aria-label="Cerrar el día de la DEMO"]'].map(caja));
      const entre = siguiente && menos7 ? siguiente.arriba - menos7.abajo : NaN;
      ok(menos7 && mas7 && cerrar && Math.abs(mas7.y - menos7.y) < 1 && Math.abs(menos7.y - cerrar.y) < 1
         && Math.abs(siguiente?.izquierda - menos7.izquierda) < 1 && entre >= 4 && entre <= 12,
         `en la hoja del teléfono, los días van en el primer renglón, el del botón de cerrarla (a ${Math.round(menos7?.y)}, ${Math.round(mas7?.y)} y ${Math.round(cerrar?.y)} px), y «Siguiente fase», a ras de ellos en el de debajo (a ${Math.round(siguiente?.izquierda - menos7?.izquierda)} px de su borde y ${Math.round(entre)} por debajo)`);
    }

    const malos = [];
    for (const [mover, n] of [['-7', -7], ['7', 7], ['-1', -1], ['1', 1]]) {
      const p = await centro(`[data-mover="${mover}"]`);
      const antes = await hoy();
      await tocar(p);
      await tocar(p);
      const movido = dias(antes, await hoy()), ahora = await centro(`[data-mover="${mover}"]`);
      const mal = [movido !== 2 * n && `movió el día ${movido} en vez de ${2 * n}`,
        Math.hypot(ahora.x - p.x, ahora.y - p.y) > 0.5 && `se corrió ${Math.round(ahora.x - p.x)}, ${Math.round(ahora.y - p.y)} px`];
      if (mal.some(Boolean)) malos.push(`«${n > 0 ? '+' : '−'}${Math.abs(n)}» ${mal.filter(Boolean).join(' y ')}`);
    }
    // Con el ratón, el globo del salto recién pulsado sigue abierto bajo su
    // botón, y se queda con el clic que cae en él: «Volver a hoy», que nace al
    // mover el día, va donde no llega.
    if (!telefono) {
      await tocar(await centro('[data-mover="-7"]'));
      await hasta(page, () => getComputedStyle(document.querySelector('[data-mover="-7"]'), '::after').opacity === '1');
      await tocar(await centro('[data-volver-a-hoy]'));
      if (await svc(page, (s) => s.diaFijado())) malos.push('el globo de «−7» se queda con el primer clic en «Volver a hoy»');
    }
    // «Siguiente fase»: desde Votación, un salto.
    const s = await centro('[data-siguiente-fase]');
    let saltos = 0;
    while (s && saltos < 4 && /^Siguiente fase/.test(await debajo(s) ?? '')) { await tocar(s); saltos++; }
    const fase = await svc(page, (s) => s.fase());
    const queda = s && await debajo(s);
    if (!s) malos.push(`no estaba «Siguiente fase», en ${fase}`);
    else if (fase !== 'Clasificación' || queda !== null) malos.push(`tras ${saltos} saltos, en ${fase}, bajo el dedo queda «${queda}»`);
    // «Volver a hoy», que se va al pulsarlo.
    const v = await centro('[data-volver-a-hoy]');
    if (v) await tocar(v);
    const tras = v && await debajo(v);
    if (!v) malos.push('no estaba «Volver a hoy»');
    else if (await svc(page, (s) => s.diaFijado()) || tras !== null) malos.push(`al volver a hoy, bajo el dedo queda «${tras}»`);
    ok(malos.length === 0,
       `${donde}, cada control del día se pulsa dos veces en el mismo punto y mueve el día las dos; y lo que se va no deja otro control debajo` +
       (malos.length ? ' — ' + malos.join('; ') : ''));
    await page.close();
  }

  // Con el dedo llevan al lado el aviso de lo que concluye cada salto, que
  // cambia con la fase: en una tableta tampoco los corre, ni de pie, ni
  // tumbada, ni con la ventana a dos tercios, donde ese aviso pasa de dos a
  // tres renglones.
  for (const [ancho, alto] of [[820, 1106], [768, 954], [1180, 746], [694, 1106]]) {
    const page = await ir('Participante', 'Publicación', null, { viewport: { width: ancho, height: alto }, tactil: true, etiqueta: 'tableta' });
    const sitios = () => page.evaluate(() => [...document.querySelectorAll('#dia-demo [data-mover]')].map((b) => {
      const r = b.getBoundingClientRect();
      return `«${b.textContent.trim()}» a ${Math.round(r.left)}, ${Math.round(r.top)}`;
    }).join('; '));
    const antes = await sitios(), corridos = [], fases = [];
    const { x, y, width, height } = await page.locator('[data-siguiente-fase]').boundingBox();
    for (let k = 0; k < 2; k++) {
      // Dos toques, y no uno doble, cuyo segundo no concluye nada.
      await page.touchscreen.tap(x + width / 2, y + height / 2); await pausaEntreToques(page); await quieto(page);
      fases.push(await svc(page, (s) => s.fase()));
      const ahora = await sitios();
      if (ahora !== antes) corridos.push(ahora);
    }
    ok(fases.join() === 'Votación,Clasificación' && !corridos.length,
       `en una tableta, a ${ancho} × ${alto}, dos toques en el mismo punto de «Siguiente fase» pasan de la Publicación a la ${fases.join(' y a la ')}, sin mover los de los días (${antes})`
       + (corridos.length ? ` — se corren: ${corridos.join(' | ')}` : ''));
    await page.close();
  }
}

console.log('\n— Y el final de cada pantalla queda a la vista, por encima de la navegación de abajo —');
{
  // El pie reserva, bajo su margen, el alto de la navegación clavada: el hueco
  // lleva el fondo de la pantalla y lo último se lee entero.
  const page = await ir('Participante', 'Votación', null, { viewport: { width: 375, height: 700 }, etiqueta: 'final' });
  for (const ruta of ['/#/panel', '/#/ayuda', '/#/comunicacion']) {
    await page.goto(URL + ruta); await quieto(page);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await quieto(page);
    const d = await page.evaluate(() => {
      const nav = document.querySelector('app-navegacion-inferior nav');
      const ultimo = document.querySelector('app-pie footer .marco');
      const pantalla = document.querySelector('[data-pantalla] > :not(router-outlet)');
      return { nav: nav?.getBoundingClientRect().top ?? null, ultimo: ultimo.getBoundingClientRect().bottom,
               franja: document.documentElement.scrollHeight - (pantalla.getBoundingClientRect().bottom + scrollY) };
    });
    ok(d.nav !== null && d.ultimo <= d.nav, `${ruta}: lo último del pie acaba en ${Math.round(d.ultimo)} px, y la navegación empieza en ${Math.round(d.nav)}`);
    // Menos de un píxel: `scrollHeight` es entero y el final de la pantalla no.
    ok(d.franja < 1, `  y bajo la pantalla no queda ninguna franja del fondo del documento (${d.franja.toFixed(1)} px)`);
  }
  await page.close();
}

// Celdas de ficha visibles que no dicen nada (sin texto, rótulo ni nada que
// pulsar) y aun así ocupan renglón.
const SUELTAS = () => [...document.querySelectorAll('.tabla-en-fichas tbody tr > td:not([colspan])')]
  .filter((td) => getComputedStyle(td).display !== 'none' && !td.hasAttribute('data-rotulo')
    && !td.innerText.trim() && !td.querySelector('button, select, input, a'))
  .map((td) => `«${td.closest('tr').innerText.trim().split('\n')[0]}»`);
const menos = (lista) => lista.length ? `; no: ${lista.slice(0, 5).join(', ')}` : '';

console.log('\n— En un teléfono, la cola de cotejo se lee en fichas, con su acción a la vista —');
{
  const medir = (page) => page.evaluate(() => {
    const carril = document.querySelector('.tabla-en-fichas');
    const fila = [...carril.querySelectorAll('tbody tr')].find(tr => tr.textContent.includes('Emitir código'));
    const boton = [...fila.querySelectorAll('button')].find(b => /Emitir código/.test(b.textContent));
    const c = carril.getBoundingClientRect(), b = boton.getBoundingClientRect();
    return { desborda: carril.scrollWidth > carril.clientWidth + 1, dentro: b.left >= c.left && b.right <= c.right,
             display: getComputedStyle(fila).display, rol: carril.querySelector('table').getAttribute('role'),
             cabeceras: [...carril.querySelectorAll('th')].map(th => th.getAttribute('role')).every(r => r === 'columnheader') };
  });
  const page = await ir('Gestor', 'Verificación', '/#/verificacion', { viewport: { width: 390, height: 800 }, etiqueta: 'fichas' });
  const m = await medir(page);
  ok(!m.desborda && m.dentro && m.display === 'flex', `a 390 px no se desplaza, y «Emitir código» cae dentro (${m.display})`);
  ok(m.rol === 'table' && m.cabeceras, 'y sigue declarándose tabla, con sus cabeceras de columna');
  ok(await aLaVista(page.getByRole('button', { name: 'Emitir código' }).first()), 'con el botón alcanzable sin desplazar nada de lado');
  // Una cuenta activada no tiene acción (la chapa dice «Activada»): en la
  // fila guarda su columna vacía, y en la ficha no ocupa renglón.
  const visto = () => page.evaluate(() => [...document.querySelectorAll('.tabla-en-fichas tbody tr')]
    .filter((tr) => tr.querySelector('[data-chapa="verificada"]'))
    .map((tr) => getComputedStyle(tr.lastElementChild).display));
  const enFicha = await visto();
  ok(enFicha.length >= 3 && enFicha.every((d) => d === 'none'), `en ficha, las ${enFicha.length} cuentas activadas no dan un renglón a la acción que no tienen`);
  const sueltas = await page.evaluate(SUELTAS);
  ok(!sueltas.length, `  ni ninguna ficha tiene un renglón que sea solo una marca${menos(sueltas)}`);
  // A 320 px, lo que no cabe junto al campo del vínculo (su marca y su cruz)
  // baja, los dos botones a la vez, sin pasar del borde.
  await alAncho(page, 320, 800);
  const corregir = /^(Cotejar|Corregir) el vínculo de /;
  // Por su nombre: al abrir el campo, la fila pierde el botón.
  const quien = await page.locator('.tabla-en-fichas tbody tr').filter({ has: page.getByRole('button', { name: corregir }) }).first().getAttribute('data-fila');
  const conVinculo = page.locator(`.tabla-en-fichas tbody tr[data-fila="${quien}"]`);
  await conVinculo.getByRole('button', { name: corregir }).click(); await quieto(page);
  const v = await conVinculo.evaluate((tr) => {
    const campo = tr.querySelector('[data-paso="vinculo"]'), celda = campo.closest('td').getBoundingClientRect();
    const [c, si, no] = [campo, tr.querySelector('[aria-label="Cotejar vínculo"]'), tr.querySelector('button[aria-label="Cancelar"]')].map((e) => e.getBoundingClientRect());
    return { dentro: [c, si, no].every((r) => r.left >= celda.left - 0.5 && r.right <= celda.right + 0.5),
             juntos: Math.abs(si.top - no.top) < 1, bajan: si.top >= c.bottom, holgura: Math.round(celda.right - Math.max(c.right, si.right, no.right)) };
  });
  ok(v.dentro && v.juntos && v.bajan, `a 320 px, el campo del vínculo y sus dos botones caben en la ficha: los botones bajan juntos (${v.holgura} px de holgura)`);
  await conVinculo.locator('[data-paso="vinculo"]').press('Escape'); await quieto(page);
  // Lo que se pulsa sin caja va a ras de su columna: «Reemitir código», que a
  // 320 px abre renglón bajo «Esperando», lleva su texto donde empieza lo de
  // encima, y no 13 px adentro (su borde, que no se ve, y su relleno). Cuando
  // caben en un renglón, los separa lo mismo que en la fila de la tabla.
  const SUTIL = (boton) => {
    const rango = document.createRange(); rango.selectNodeContents(boton);
    const texto = [...rango.getClientRects()].find((q) => q.width > 0), espera = boton.previousElementSibling.getBoundingClientRect();
    return { abre: boton.getBoundingClientRect().top >= espera.bottom - 0.5,
             aRas: Math.round((texto.left - boton.parentElement.getBoundingClientRect().left) * 10) / 10,
             aire: Math.round((texto.left - espera.right) * 10) / 10 };
  };
  const reemitir = page.locator('.tabla-en-fichas [data-paso="reemitir"]').first();
  // Y la cruz que desiste va con el acto del que desiste: en su renglón, a
  // 6 px y cuadrada. Suelta, a 390 px bajaría sola bajo «Declinar».
  const PAR = (acto) => {
    const cruz = acto.nextElementSibling, a = acto.getBoundingClientRect(), c = cruz?.getBoundingClientRect();
    return !c || cruz.getAttribute('aria-label') !== 'Cancelar' ? null
      : { mismo: Math.abs((a.top + a.height / 2) - (c.top + c.height / 2)) <= 1, hueco: Math.round((c.left - a.right) * 10) / 10,
          cruz: `${Math.round(c.width)}×${Math.round(c.height)}` };
  };
  const dicePar = (p) => p ? `${p.mismo ? 'en su renglón' : 'en otro renglón'}, a ${p.hueco} px y de ${p.cruz}` : 'sin su cruz al lado';
  const buenPar = (p) => !!p && p.mismo && Math.abs(p.hueco - 6) <= 0.5 && p.cruz === '36×36';
  const sinCaja = {};
  for (const ancho of [320, 390]) {
    await alAncho(page, ancho, 800);
    sinCaja[ancho] = await reemitir.evaluate(SUTIL);
    await page.locator('.tabla-en-fichas [data-paso="declinar"]').first().click(); await asentado(page, 250);
    const declinar = await page.locator('.tabla-en-fichas td:has([data-paso="motivo"]) button[aria-label^="Declinar el alta de "]').evaluate(PAR);
    await page.locator('.tabla-en-fichas td:has([data-paso="motivo"]) button[aria-label="Cancelar"]').click(); await asentado(page, 250);
    ok(buenPar(declinar),
       `a ${ancho} px, la cruz va con el acto del que desiste: tras «Declinar», ${dicePar(declinar)}`);
  }
  ok(sinCaja[320].abre && Math.abs(sinCaja[320].aRas) <= 0.5,
     `a 320 px, «Reemitir código» ${sinCaja[320].abre ? 'abre' : 'no abre'} renglón bajo «Esperando», con su texto a ras de la columna (a ${sinCaja[320].aRas} px)`);
  await alAncho(page, 1024, 800);
  const enFila = await reemitir.evaluate(SUTIL);
  ok(!sinCaja[390].abre && !enFila.abre && Math.abs(sinCaja[390].aire - enFila.aire) <= 0.5,
     `  y a 390 px, en un renglón con «Esperando», a ${sinCaja[390].aire} px de él, como en la fila de la tabla (${enFila.aire} px)`);
  ok((await medir(page)).display === 'table-row', 'y en una pantalla ancha vuelve a ser una fila de tabla');
  ok((await visto()).every((d) => d === 'table-cell'), '  con el visto de cada activada en su columna');
  await page.close();
}

console.log('\n— Y las demás tablas, también en fichas: con todo dentro, el estado junto a su acción y el rótulo delante de lo suyo —');
{
  // Nada se desplaza de lado, y las celdas caen dentro con lo que se pulsa en
  // ellas. El estado y lo que se hace con él van en un renglón, el último de la
  // ficha: si se apilaran, una casa grande sumaría decenas de renglones.
  const DENTRO = () => {
    const marcos = [...document.querySelectorAll(':is(.tabla-en-fichas, .precios-en-fichas)')].filter((m) => m.offsetParent);
    const piezas = marcos.flatMap((m) => [...m.querySelectorAll('tbody td:not([colspan]), tbody :is(button, select, a)')].filter((e) => e.checkVisibility())
      .map((e) => ({ e, r: e.getBoundingClientRect(), c: m.getBoundingClientRect() })));
    const conActo = marcos.flatMap((m) => [...m.querySelectorAll('tbody tr:has(> td[data-en-linea="accion"])')]).map((tr) => {
      const [estado, accion] = ['estado', 'accion'].map((que) => tr.querySelector(`:scope > td[data-en-linea="${que}"]`));
      const e = estado?.getBoundingClientRect(), a = accion.getBoundingClientRect();
      const encima = [...tr.children].filter((td) => td !== estado && td !== accion && getComputedStyle(td).position !== 'absolute' && td.checkVisibility());
      return !!e && Math.abs((e.top + e.bottom) / 2 - (a.top + a.bottom) / 2) <= 2 && encima.every((td) => td.getBoundingClientRect().bottom <= Math.min(e.top, a.top) + 1);
    });
    return { cabe: marcos.length > 0 && marcos.every((m) => m.scrollWidth <= m.clientWidth + 1 && m.querySelector('table').getAttribute('role') === 'table'),
             piezas: piezas.length, conActo: conActo.length, separados: conActo.filter((bien) => !bien).length,
             fuera: piezas.filter(({ r, c }) => r.left < c.left - 1 || r.right > c.right + 1).map(({ e }) => `«${e.textContent.trim().replace(/\s+/g, ' ').slice(0, 30)}»`) };
  };
  // El rótulo va delante («Votante 11»), para no gastar un renglón; lo que
  // empieza en un bloque lo lleva encima, y las cifras de cada referente
  // también, para compararlas entre fichas.
  //
  // El rótulo es un `::before` y no se mide: se mide dónde empieza lo suyo en la
  // celda (arriba del todo si va delante; un renglón más abajo si va encima).
  const RENGLONES = () => {
    // Todas las tablas a la vista: Permisos lleva dos, la de los responsables y
    // la de los participantes.
    const marcos = [...document.querySelectorAll('.tabla-en-fichas')].filter((m) => m.offsetParent && m.querySelector('tbody tr'));
    const filas = marcos.flatMap((m) => [...m.querySelectorAll('tbody tr')]);
    const baja = (td) => { const r = document.createRange(); r.selectNodeContents(td); return r.getBoundingClientRect().top - td.getBoundingClientRect().top; };
    const primero = (td) => [...td.childNodes].find((n) => n.nodeType === 1 ? n.checkVisibility() : n.nodeType === 3 && n.textContent.trim());
    const enBloque = (td) => { const p = primero(td); return p?.nodeType === 1 && !getComputedStyle(p).display.startsWith('inline'); };
    const quien = (td) => `«${td.dataset.rotulo}» de «${td.closest('tr').innerText.trim().split('\n')[0]}» (${baja(td).toFixed(1)} px)`;
    const celdas = filas.flatMap((tr) => [...tr.querySelectorAll(':scope > td[data-rotulo]')]).filter((td) => td.checkVisibility());
    const delante = celdas.filter((td) => !td.hasAttribute('data-cifra') && !enBloque(td));
    const cifras = filas.map((tr) => [...tr.querySelectorAll(':scope > td[data-cifra]')]).filter((c) => c.length);
    // En cada comparación, quien la votó va al lado si cabe; si no, baja entero
    // al renglón siguiente.
    const votos = filas.filter((tr) => tr.querySelector(':scope > td[data-rotulo="Votante"]')).map((tr) => {
      const [c, v] = [[...tr.children].find((td) => td.textContent.includes('vs.')), tr.querySelector(':scope > td[data-rotulo="Votante"]')].map((td) => td.getBoundingClientRect());
      const s = getComputedStyle(tr);
      const cabe = c.width + parseFloat(s.columnGap) + v.width <= tr.getBoundingClientRect().width - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) + 0.01;
      const juntos = Math.abs((c.top + c.bottom) / 2 - (v.top + v.bottom) / 2) <= 2;
      return { cabe, bien: cabe ? juntos : v.top >= c.bottom };
    });
    // En el renglón de las cifras no entra nada con el rótulo delante.
    const mezclas = cifras.flatMap((c) => {
      const otras = [...c[0].closest('tr').querySelectorAll(':scope > td[data-rotulo]:not([data-cifra])')].filter((td) => td.checkVisibility());
      return otras.filter((o) => { const r = o.getBoundingClientRect();
        return c.some((td) => { const a = td.getBoundingClientRect(); return r.top < a.bottom - 1 && a.top < r.bottom - 1; }); }).map(quien);
    });
    // Nada se sale de su ficha, tampoco con la letra muy grande a 320 px: si no
    // cabe junto al rótulo, se parte tras él, no dentro de su primera palabra.
    const salidas = celdas.filter((td) => {
      const r = td.getBoundingClientRect(), f = td.closest('tr').getBoundingClientRect();
      return td.scrollWidth > td.clientWidth + 1 || r.right > f.right + 0.5;
    }).map(quien);
    const partidas = celdas.flatMap((td) => {
      const textos = document.createTreeWalker(td, NodeFilter.SHOW_TEXT), malas = [];
      for (let t = textos.nextNode(); t; t = textos.nextNode()) {
        for (const p of t.textContent.matchAll(/[^\s-]+/g)) {
          const r = document.createRange(); r.setStart(t, p.index); r.setEnd(t, p.index + p[0].length);
          const trozos = [...r.getClientRects()].filter((x) => x.width > 0);
          if (trozos.length > 1 && trozos.reduce((s, x) => s + x.width, 0) <= td.clientWidth) malas.push(`«${p[0]}» en ${quien(td)}`);
        }
      }
      return malas;
    });
    return {
      ficha: marcos.length > 0 && marcos.every((m) => getComputedStyle(m.querySelector('tbody tr')).display !== 'table-row'),
      delante: delante.length, encima: delante.filter((td) => baja(td) > 6).map(quien),
      cifras: cifras.length, cifrasMal: cifras.filter((c) => !c.every((td) => baja(td) >= 10)
        || new Set(c.map((td) => Math.round(td.getBoundingClientRect().top))).size !== 1).length, mezclas,
      votos: votos.length, votosJuntos: votos.filter((v) => v.cabe).length, votosMal: votos.filter((v) => !v.bien).length, celdas: celdas.length, salidas, partidas
    };
  };
  // Un vínculo de palabra larga: a 320 px con letra muy grande no cabe junto a
  // «Vínculo» y baja entera.
  const LARGO = (s) => s.enCasa(s.casaActiva(), _c => ({ ..._c, miembros: _c.miembros.map((m, i) => i < 3 ? { ...m, vinculo: 'Telecomunicaciones y redes' } : m) }));
  const recorrido = [
    ['Participante', 'Clasificación', ['/#/auditoria#participantes', '/#/auditoria#contribuciones', '/#/auditoria#comparaciones', '/#/auditoria#referentes', '/#/auditoria#administracion']],
    ['Gestor', 'Verificación', ['/#/verificacion']],
    ['Anfitrión', 'Votación', ['/#/permisos'], LARGO],
    ['Técnico', null, ['/#/espacios']],
    ['Propietario', null, ['/#/permisos', '/#/servicio']]
  ];
  let delante = 0, cifras = 0, votos = 0, largas = 0;
  for (const [rol, fase, rutas, preparar] of recorrido) {
    const page = await ir(rol, fase, null, { viewport: { width: 390, height: 800 }, etiqueta: `rótulos ${rol}` });
    for (const ruta of rutas) {
      await page.setViewportSize({ width: 390, height: 800 });
      await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
      await page.goto(URL + ruta); await quieto(page);
      if (preparar) { await svc(page, preparar); await quieto(page); }
      const d = await page.evaluate(DENTRO), sueltas = await page.evaluate(SUELTAS), acto = /permisos|espacios/.test(ruta);
      ok(d.cabe && d.piezas > 0 && !d.fuera.length && !sueltas.length && (!acto || (d.conActo > 0 && !d.separados)),
         `${ruta}, del ${rol}: a 390 px no se desplaza, y sus ${d.piezas} celdas y mandos caen dentro, sin ningún renglón que sea solo una marca${menos([...d.fuera, ...sueltas])}`
         + (acto ? `; en sus ${d.conActo} fichas, el estado y lo que se hace con él van en un renglón, el último${d.separados ? ` (no, en ${d.separados})` : ''}` : ''));
      // El registro y los precios no llevan rótulos que medir.
      if (/administracion|servicio/.test(ruta)) continue;
      const m = await page.evaluate(RENGLONES);
      delante += m.delante; cifras += m.cifras; votos += m.votos;
      if (m.delante || !m.cifras) ok(m.ficha && m.delante > 0 && !m.encima.length,
         `  los ${m.delante} rótulos van delante de lo suyo, en su renglón${menos(m.encima)}`);
      if (m.cifras) ok(m.ficha && !m.cifrasMal && !m.mezclas.length,
         `  las cifras de sus ${m.cifras} fichas van en fila, con el rótulo encima y sin nada más en su renglón${menos(m.mezclas)}`);
      if (m.votos) ok(!m.votosMal && m.votosJuntos >= m.votos * 0.9,
         `  y en las ${m.votosJuntos} de sus ${m.votos} fichas en que le cabe, quien votó va en el renglón de la comparación; en las demás, en el siguiente`);
      await page.setViewportSize({ width: 320, height: 800 });
      await page.evaluate((l) => { document.documentElement.style.fontSize = l; }, MUY_GRANDE);
      await quieto(page);
      const g = await page.evaluate(RENGLONES);
      if (preparar) largas += await page.evaluate(() => [...document.querySelectorAll('td[data-rotulo="Vínculo"]')].filter((td) => {
        if (!td.checkVisibility() || !td.textContent.includes('Telecomunicaciones')) return false;
        const r = document.createRange(); r.selectNodeContents(td);
        return r.getBoundingClientRect().top - td.getBoundingClientRect().top > 6;
      }).length);
      ok(!g.salidas.length && !g.partidas.length,
         `  y a 320 px con la letra muy grande, nada con rótulo se sale de su ficha ni parte una palabra que le cabe entera (${g.celdas} celdas)${menos([...g.salidas, ...g.partidas])}`);
    }
    await page.close();
  }
  ok(largas >= 3, `el vínculo largo del Anfitrión no cabe al lado de su rótulo en ${largas} fichas, y baja entero`);
  ok(delante >= 300 && cifras >= 5 && votos >= 60,
     `en total, ${delante} rótulos delante de lo suyo, ${cifras} fichas de cifras y ${votos} comparaciones`);
}

console.log('\n— El aviso flotante sale por encima de la navegación de abajo, no debajo —');
{
  const page = await ir('Gestor', 'Votación', '/#/verificacion', { viewport: { width: 390, height: 844 }, etiqueta: 'aviso y barra' });
  await comp(page, (c) => c.aviso.di('Código emitido'), 'app-verificacion');
  await quieto(page);
  const d = await page.evaluate(() => ({
    aviso: document.querySelector('app-aviso div[aria-hidden]').getBoundingClientRect().bottom,
    barra: document.querySelector('app-navegacion-inferior nav').getBoundingClientRect().top }));
  ok(d.aviso <= d.barra, `la burbuja acaba en ${Math.round(d.aviso)} px y la navegación empieza en ${Math.round(d.barra)}`);
  await page.close();
}

console.log('\n— Y recién activada la cuenta, no tapa el botón de lo que toca —');
{
  // El foco pasa al botón que nace en el sitio de la tarjeta. Con el alto que
  // dejan las barras del navegador del teléfono, «Cuenta activada» flotaría
  // justo ahí, del mismo color, y se leería un rótulo dentro del otro.
  for (const [ancho, alto] of [[390, 664], [360, 640]]) {
    const page = await ir('Participante', 'Votación', null, { viewport: { width: ancho, height: alto }, tactil: true, etiqueta: 'recién activada' });
    await page.locator('[data-escribir-codigo]').tap(); await quieto(page);
    await page.getByRole('button', { name: 'Activar cuenta' }).tap(); await quieto(page);
    const d = await page.evaluate(() => {
      const boton = document.querySelector('[data-siguiente-paso]'), burbuja = document.querySelector('app-activar-cuenta [data-burbuja]');
      if (!boton || !burbuja) return null;
      const b = boton.getBoundingClientRect(), z = burbuja.getBoundingClientRect();
      return { dice: boton.textContent.trim(), foco: document.activeElement === boton, arriba: b.top, abajo: b.bottom, burbuja: z.top,
        barra: document.querySelector('app-barra-aplicacion').getBoundingClientRect().bottom };
    });
    ok(d?.foco && d.arriba >= d.barra && d.abajo <= d.burbuja,
       `a ${ancho} × ${alto}, ${d ? `«${d.dice}» acaba en ${Math.round(d.abajo)} px, y «Cuenta activada» empieza en ${Math.round(d.burbuja)}` : 'no están a la vez el aviso y el botón'}`);
    await page.close();
  }
}

console.log('\n— El directorio de mensajería cabe en un teléfono sin desplazarse de lado, con sus sobres a la vista —');
{
  // El vínculo va bajo el nombre: en su columna, a 390 px la tabla
  // pediría desplazarse. La pestaña de Participantes de la Dirección no lista a
  // nadie, porque el personal no abre conversación con quien solo participa:
  // la suya se mide en las de los responsables.
  for (const [rol, fase, pestanas] of [['Participante', 'Votación', ['participantes', 'gestores', 'anfitrion']],
                                       ['Propietario', null, ['gestores', 'anfitrion']]]) {
    const page = await ir(rol, fase, null, { viewport: { width: 390, height: 800 }, etiqueta: `directorio ${rol}` });
    for (const pestana of pestanas) {
      await page.goto(URL + '/#/comunicacion#' + pestana); await quieto(page);
      const m = await page.locator('.marco-tabla').first().evaluate(t => ({
        desborda: t.scrollWidth > t.clientWidth + 1,
        info: [...t.querySelectorAll('[data-info-movil]')].filter(e => e.offsetParent).length,
        filas: t.querySelectorAll('tbody tr:not(:has([colspan]))').length
      }));
      ok(!m.desborda && m.info > 0, `${rol}, #${pestana}: sin desplazarse de lado, y la información bajo el nombre (${m.info} de ${m.filas})`);
      if (pestana !== 'participantes') continue;
      // Y la columna del sobre se ve sin desplazar, y cada sobre dice a quién
      // escribe.
      const sobres = page.locator('tbody button[aria-label^="Escribir a "]');
      const nombres = await sobres.evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
      ok(nombres.length > 1 && new Set(nombres).size === nombres.length,
         `  los ${nombres.length} sobres dicen a quién escriben, y ninguno lo dice igual que otro`);
      ok(await aLaVista(sobres.first()) && await aLaVista(sobres.last()), '  y el primero y el último se ven sin desplazar la tabla');
    }
    await page.close();
  }
}

// Lo clavado: lo fijo, y lo pegajoso pegado a un borde, sin contar dos veces
// lo que va dentro de otro clavado. No cuenta lo que no se ve ni lo pegajoso
// que va en su sitio de la página, que no tapa nada (como la barra de guardar
// al pie de su formulario).
const clavado = (page) => page.evaluate(() => {
  const pegado = (e) => {
    const s = getComputedStyle(e);
    if (s.visibility === 'hidden') return false;
    if (s.position === 'fixed') return true;
    if (s.position !== 'sticky') return false;
    const r = e.getBoundingClientRect();
    return (s.top !== 'auto' && Math.abs(r.top - parseFloat(s.top)) < 1)
      || (s.bottom !== 'auto' && Math.abs(r.bottom - (innerHeight - parseFloat(s.bottom))) < 1);
  };
  const piezas = [...document.querySelectorAll('body *')].filter((e) => pegado(e)
    && ![...document.querySelectorAll('body *')].some((o) => o !== e && o.contains(e) && pegado(o)));
  let alto = 0;
  const cuales = [];
  for (const e of piezas) {
    const r = e.getBoundingClientRect();
    const tapa = Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0));
    if (tapa < 1) continue;
    alto += tapa;
    cuales.push(`${e.tagName.toLowerCase()} ${Math.round(tapa)}`);
  }
  return { vista: innerHeight, alto: Math.round(alto), cuales, arriba: getComputedStyle(document.documentElement).scrollPaddingTop };
});

// Lo más que se clava al recorrer la página a pasos de un sexto de vista, y los
// pasos, con lo que dé `mirar` en cada uno.
const recorrer = async (page, mirar = () => ({}), dato) => {
  const pasos = [];
  await page.evaluate(() => scrollTo(0, 0));
  for (let i = 0; i < 300; i++) {
    // La barra se mide al fotograma siguiente del desplazamiento.
    await dosFotogramas(page);
    pasos.push({ ...(await clavado(page)), ...(await page.evaluate(mirar, dato)) });
    if (await page.evaluate(() => { const antes = scrollY; scrollBy(0, innerHeight / 6); return scrollY === antes; })) break;
  }
  return { pasos, peor: pasos.reduce((a, p) => (p.alto > a.alto ? p : a)) };
};
// Los textos del duelo que se ve, cambiados por estos dos.
const conTextos = async (page, ...textos) => {
  await comp(page, (c, ts) => c.pareja.set(c.pareja().map((x, i) => ({ ...x, texto: ts[i] }))), 'app-votacion', textos);
  await quieto(page);
};
// Cómo queda la sala de votación con la página arriba.
const duelo = async (page) => {
  await page.evaluate(() => scrollTo(0, 0)); await dosFotogramas(page);
  return page.evaluate(() => {
    const [a, b] = [...document.querySelectorAll('[data-duelo]')].map((t) => t.getBoundingClientRect()), fondo = Math.max(a.bottom, b.bottom);
    const barra = document.querySelector('app-barra-confirmar'), r = barra.getBoundingClientRect(), aviso = document.querySelector('[data-voto-publico]');
    const letra = (e) => parseFloat(getComputedStyle(e).fontSize);
    return { aLaPar: Math.abs(a.top - b.top) < 1 && b.left >= a.right, alto: Math.round(r.bottom - Math.min(a.top, b.top)), vista: innerHeight,
             renglones: Math.round(aviso.getBoundingClientRect().height / parseFloat(getComputedStyle(aviso).lineHeight)),
             letras: [...document.querySelectorAll('[data-texto-del-voto]')].map(letra), titulo: letra(document.querySelector('[data-titulo]')),
             banda: !!document.querySelector('#dia-demo'), sobra: Math.round(fondo - innerHeight),
             pegada: barra.hasAttribute('data-pegada'), abajo: Math.abs(r.bottom - innerHeight) < 1, alPie: r.top >= fondo,
             espera: /Espera \d+\ssegundos? para votar/.test(barra.textContent) && r.top < innerHeight,
             franja: getComputedStyle(barra).borderTopColor !== 'rgba(0, 0, 0, 0)' };
  });
};

// Pantallas bajas: por debajo de 30rem de alto.
const TUMBADOS = [[667, 375, 'un teléfono pequeño, tumbado'], [844, 390, 'uno mediano, tumbado'],
  [640, 360, 'un portátil de 1280 × 720 con la página al 200 %']];

console.log('\n— Con el teléfono tumbado, lo clavado no se come la vista —');
{
  // Por debajo de 30rem de alto la barra de arriba se va con la página y la
  // navegación de abajo encoge. Clavadas, dejarían poco para leer y el menú de
  // la cuenta no llegaría a «Cerrar sesión».
  const navegacion = (page) => page.evaluate(() => {
    const nav = document.querySelector('app-navegacion-inferior nav');
    const ul = nav.querySelector('.navegacion-inferior');
    const casillas = [...ul.querySelectorAll('.destino-inferior')].map((d) => {
      const i = d.querySelector('.destino-icono').getBoundingClientRect(), r = d.querySelector('.destino-rotulo').getBoundingClientRect();
      return { alLado: r.left >= i.right, centrados: Math.abs((r.top + r.bottom) / 2 - (i.top + i.bottom) / 2) <= 2, visto: r.width > 1 };
    });
    return { alto: Math.round(nav.getBoundingClientRect().height), reparto: ul.dataset.reparto,
             alLado: casillas.every((c) => c.alLado && c.centrados), debajo: casillas.every((c) => !c.alLado),
             vistos: casillas.filter((c) => c.visto).length, todos: casillas.length };
  });
  const barra = (page) => page.evaluate(() => {
    const host = document.querySelector('app-barra-aplicacion');
    return { posicion: getComputedStyle(host).position, alto: host.getBoundingClientRect().height,
             publicado: parseFloat(document.documentElement.style.getPropertyValue('--alto-barra-aplicacion')) };
  });

  const page = await ir('Participante', 'Votación', null, { viewport: { width: 667, height: 375 }, etiqueta: 'tumbado' });
  for (const [ancho, alto, que] of TUMBADOS) {
    await page.setViewportSize({ width: ancho, height: alto });
    // Inicio, con navegación de abajo; la sala de votación, sin ella, y la
    // metodología, con su propia barra.
    for (const ruta of ['/#/panel', '/#/votar', '/#/metodologia']) {
      await page.goto(URL + ruta); await quieto(page);
      await page.evaluate(() => window.scrollTo(0, 400));
      const m = await clavado(page);
      ok(m.alto <= m.vista / 7 && m.arriba === '0px',
         `${que} (${ancho} × ${alto}), ${ruta.slice(3)}: lo clavado tapa ${m.alto} de sus ${m.vista} px, no más de la séptima parte (${Math.round(m.alto / m.vista * 100)} %)`
         + `${m.cuales.length ? ': ' + m.cuales.join(', ') : ''}, y arriba no se descuenta nada (${m.arriba})`);
    }
    await page.goto(URL + '/#/panel'); await quieto(page);
    const n = await navegacion(page);
    ok(n.alto <= 49 && n.alLado && n.vistos === n.todos,
       `  la navegación de abajo mide ${n.alto} px, con cada rótulo al lado de su icono, y los ${n.todos} a la vista (${n.vistos}, reparto ${n.reparto})`);
    // El pie reserva lo que mide ahora la navegación.
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const pie = await page.evaluate(() => ({ ultimo: document.querySelector('app-pie footer .marco').getBoundingClientRect().bottom,
      nav: document.querySelector('app-navegacion-inferior nav').getBoundingClientRect().top,
      aire: parseFloat(getComputedStyle(document.documentElement).fontSize) * 1.25 }));
    const hueco = Math.round(pie.nav - pie.ultimo);
    ok(hueco >= 0 && hueco <= pie.aire + 1, `  y lo último del pie queda a ${hueco} px de la navegación, su aire y nada más`);
  }

  // El menú de la cuenta no cabe entre la barra y la navegación: con la barra
  // clavada, lo de abajo sería inalcanzable.
  await alAncho(page, 667, 375);
  await page.getByRole('button', { name: /: tu cuenta$/ }).click();
  const salir = page.getByRole('button', { name: 'Cerrar sesión' });
  // Como lo llevaría a la vista la página, que descuenta lo clavado abajo
  // (`scroll-padding-bottom`): la comprobación de Playwright da por visto lo
  // que queda dentro de la ventana aunque la navegación lo tape.
  await salir.evaluate((e) => e.scrollIntoView({ block: 'end' })); await quieto(page);
  const caja = await salir.boundingBox();
  const techo = await page.evaluate(() => document.querySelector('app-navegacion-inferior nav').getBoundingClientRect().top);
  // El desplazamiento va a píxel entero y la caja no: se admite el medio
  // píxel del redondeo.
  ok(caja && caja.y >= 0 && caja.y + caja.height <= techo + 1,
     `a 667 × 375, el menú de la cuenta se recorre hasta «Cerrar sesión» (${caja ? Math.round(caja.y) + '–' + Math.round(caja.y + caja.height) : 'sin caja'}, la navegación empieza en ${Math.round(techo)})`);
  await page.keyboard.press('Escape');

  // Lo decide el alto: crecer solo de alto vuelve a clavar la barra, y el
  // documento vuelve a descontar su alto al llevar el foco.
  await page.setViewportSize({ width: 667, height: 700 });
  const alta = await hasta(page, () => document.documentElement.style.getPropertyValue('--alto-barra-aplicacion') !== '0px');
  const b1 = await barra(page);
  const n1 = await navegacion(page);
  ok(alta && b1.posicion === 'sticky' && Math.abs(b1.publicado - b1.alto) < 0.5 && n1.alto === 65 && n1.debajo,
     `a 667 × 700, la barra vuelve a clavarse y publica su alto (${b1.posicion}, ${b1.publicado} px de ${Math.round(b1.alto)}), y la navegación mide ${n1.alto}, con los rótulos debajo`);
  await page.setViewportSize({ width: 667, height: 375 });
  ok(await hasta(page, () => document.documentElement.style.getPropertyValue('--alto-barra-aplicacion') === '0px'),
     '  y al bajar otra vez de alto se suelta, y no publica nada');
  await page.close();

  // La cuenta del buzón va en la esquina del icono también con el rótulo al
  // lado: centrada, caería sobre el rótulo.
  const gestora = await ir('Gestor', 'Votación', null, { viewport: { width: 667, height: 375 }, etiqueta: 'tumbado, buzón' });
  await llegaUnMensaje(gestora);
  await quieto(gestora);
  const ins = await gestora.evaluate(() => {
    const enlace = document.querySelector('app-navegacion-inferior a[mensajeria]');
    const i = document.querySelector('app-navegacion-inferior [data-insignia-nuevos]').getBoundingClientRect();
    const icono = enlace.querySelector('.destino-icono svg').getBoundingClientRect();
    const rotulo = enlace.querySelector('.destino-rotulo').getBoundingClientRect();
    // El aro que la separa del sobre, de 2 px, cuenta.
    return { libre: i.right + 2 <= rotulo.left, esquina: i.left < icono.right && i.bottom > icono.top && i.top < icono.top };
  });
  ok(ins.libre && ins.esquina, `a 667 × 375, la cuenta del buzón va en la esquina del sobre${ins.esquina ? '' : ' (no la toca)'} y deja libre «Comunicación»${ins.libre ? '' : ' (lo pisa)'}`);
  await gestora.close();
}

console.log('\n— Y tumbado, el duelo se lee entero: las dos tarjetas a la par, con su barra al pie y la banda del día plegada —');
{
  // Votar pide ver los dos textos a la vez. Tumbado, desde 640 px, las
  // tarjetas van lado a lado y lo de alrededor se recoge. Apiladas, la segunda
  // empezaría al final de la vista.
  //
  // La banda del día desplegada ocupa un centenar de píxeles y sacaría de la
  // vista el duelo que la sala encoge para que se lea sin desplazar. En
  // pantalla baja (el teléfono tumbado, la ventana ampliada al 200 %) nace
  // plegada, como la hoja del teléfono de pie; con alto, desplegada, para que
  // se vea que el día se mueve. Lo elegido a mano se respeta.
  //
  // La barra de confirmar, clavada, taparía parte de una vista baja: va al pie
  // del duelo. Con alto, y de pie aunque la letra grande la haga baja, se clava
  // cuando el duelo no cabe, en cualquier ancho, y dice la espera: al pie,
  // quedaría fuera de la vista con lo que falta para votar. Si cabe, va al pie
  // del duelo, sin franja.
  for (const [ancho, alto] of [[667, 375], [844, 390], [640, 360], [563, 260], [1024, 768], [768, 1024], [1400, 900]]) {
    const page = await nuevaSesion({ viewport: { width: ancho, height: alto }, etiqueta: 'sala de votación' });
    await enLaSalaDeVotar(page);
    const d = await duelo(page), aqui = `a ${ancho} × ${alto}`;
    const baja = alto < 480, seLee = ancho >= 640, cabe = ancho === 1400;
    if (baja && seLee) {
      ok(d.aLaPar && d.alto <= d.vista && d.renglones === 1 && d.letras[0] === 18 && d.titulo === 18,
         `${aqui}, las dos tarjetas van a la par${d.aLaPar ? '' : ' (no lo van)'} y, con la barra, ocupan ${d.alto} de sus ${d.vista} px;`
         + ` el aviso, ${d.renglones} ${d.renglones === 1 ? 'renglón' : 'renglones'}; el texto, a ${d.letras[0]} px, y el título, a ${d.titulo}`);
    }
    // Donde el duelo sembrado se ve entero: a 640 × 360 acaba bajo el borde.
    const acaba = [667, 844, 1400].includes(ancho);
    ok(d.banda === !baja && (!acaba || d.sobra <= 0),
       `${aqui}, la banda del día nace ${d.banda ? 'desplegada' : 'plegada'}${acaba ? `, y el duelo acaba ${-d.sobra} px por encima del borde` : ''}`);
    if (ancho === 1024) {
      // Con alto de sobra, como siempre: el texto a 24 px y el aviso entero.
      ok(d.aLaPar && d.renglones > 1 && d.letras[0] === 24 && d.titulo > 18,
         `y ${aqui}, que no es baja, como siempre: a la par, el aviso entero (${d.renglones} renglones), el texto a ${d.letras[0]} px y el título a ${d.titulo}`);
    }
    if (cabe) {
      ok(!d.pegada && d.alPie && !d.franja, `  y la barra va a su pie${d.alPie ? '' : ' (no lo va)'}, sin clavar${d.pegada ? ' (va clavada)' : ''} ni franja${d.franja ? ' (con ella)' : ''}`);
    } else if (seLee) await conTextos(page, CONTRIBUCION_LARGA, CONTRIBUCION_LARGA);
    if (baja) {
      const { peor: m } = await recorrer(page);
      ok(m.alto === 0, `${aqui}${seLee ? ', con dos textos de 500 caracteres' : ''}, no se clava nada en ningún punto: la barra de confirmar va al pie del duelo`
         + (m.alto ? ` (se clavan ${m.alto} px: ${m.cuales.join(', ')})` : ''));
    } else if (!cabe) {
      const v = await duelo(page);
      ok(v.pegada && v.abajo && v.espera && v.franja,
         `${aqui}, con dos textos de 500 caracteres, la barra de confirmar va clavada abajo${v.abajo ? '' : ' (no lo va)'}, en su franja${v.franja ? '' : ' (sin ella)'}, y dice la espera en la primera vista${v.espera ? '' : ' (no la dice)'}`);
    }
    if (ancho === 844) {
      await page.locator('[data-desplegar-dia]').click(); await quieto(page);
      await page.reload(); await quieto(page);
      ok(await page.locator('#dia-demo').count() === 1, '  y la banda, desplegada a mano, sigue así al recargar: la elección es de quien la hizo');
    }
    await page.close();
  }

  // De pie, con la letra del navegador a 24 px, una ventana de menos de 720 px
  // es baja. Con la barra al pie de las dos tarjetas, elegir la primera
  // llevaría hasta ella, con la otra a la vista y la elegida fuera.
  const page = await nuevaSesion({ viewport: { width: 360, height: 640 }, tactil: true, etiqueta: 'sala de votación, de pie y con la letra a 24 px' });
  await letraDelNavegador(page, 24);
  await enLaSalaDeVotar(page);
  const d = await duelo(page);
  await page.locator('[data-duelo] button').first().tap(); await asentado(page, 400);
  const elegida = await page.evaluate(() => {
    const t = document.querySelector('[data-duelo]'), r = t.getBoundingClientRect();
    return { es: t.hasAttribute('data-elegida'), baja: matchMedia('(height < 30rem)').matches, vista: r.top >= 0 && r.bottom <= document.querySelector('app-barra-confirmar').getBoundingClientRect().top + 1 };
  });
  ok(elegida.baja && d.pegada && d.abajo && d.espera && elegida.es && elegida.vista,
     `y de pie, a 360 × 640 con la letra del navegador a 24 px, ${elegida.baja ? 'baja' : 'que no es baja'}, la barra va clavada abajo${d.pegada && d.abajo ? '' : ' (no lo va)'}, dice la espera en la primera vista${d.espera ? '' : ' (no la dice)'}, y la primera, elegida, se ve entera encima${elegida.vista ? '' : ' (no se ve)'}`);
  await page.close();
}

console.log('\n— Y tumbado, la caja de escribir entra en la primera vista, con «Antes de firmar» a su izquierda —');
{
  // En una columna, tumbado, la caja de escribir quedaría bajo las reglas.
  // Desde 640 px, «Antes de firmar» va a su lado, plegado, y a la izquierda,
  // que es su sitio en el documento: a la derecha, el tabulador saltaría atrás.
  // Se mide la primera vista.
  const sala = (page) => page.evaluate(() => {
    scrollTo(0, 0);
    const caja = document.querySelector('#contenido-contribucion');
    const r = caja.getBoundingClientRect();
    const a = document.querySelector('aside[aria-labelledby="antes-de-firmar"]').getBoundingClientRect();
    const s = getComputedStyle(caja);
    const dentro = parseFloat(s.paddingTop) + parseFloat(s.borderTopWidth);
    return { vista: innerHeight, arriba: Math.round(r.top), renglones: Math.floor((innerHeight - r.top - dentro) / parseFloat(s.lineHeight)),
             alMargen: a.right <= r.left && a.top < r.top, encima: a.bottom <= r.top,
             reglas: document.querySelector('#reglas-de-la-sala').getBoundingClientRect().height };
  });
  // Del botón de las reglas, un tabulador: la caja, y no a su izquierda ni encima.
  const delanteDeLasReglas = async (page) => {
    await page.locator('[aria-controls="reglas-de-la-sala"]').focus();
    await page.keyboard.press('Tab');
    return page.evaluate(() => {
      const b = document.querySelector('[aria-controls="reglas-de-la-sala"]').getBoundingClientRect();
      const f = document.activeElement.getBoundingClientRect();
      return { caja: document.activeElement.id === 'contenido-contribucion', adelante: f.left >= b.right || f.top >= b.bottom };
    });
  };
  for (const [ancho, alto] of [...TUMBADOS, [768, 1024]]) {
    const baja = alto < 480;
    const page = await ir('Participante', 'Publicación', '/#/publicar', { viewport: { width: ancho, height: alto }, etiqueta: 'sala tumbada' });
    await activarCuenta(page);
    await page.locator('#contenido-contribucion').waitFor();
    const d = await sala(page);
    if (baja) {
      ok(d.alMargen && d.reglas === 0 && d.renglones >= 4,
         `a ${ancho} × ${alto}, «Antes de firmar» va a la izquierda de la caja${d.alMargen ? '' : ' (no lo va)'}, con las reglas plegadas${d.reglas ? ' (no lo están)' : ''},`
         + ` y la caja de escribir empieza a ${d.arriba} de sus ${d.vista} px, con ${Math.max(d.renglones, 0)} renglones a la vista sin desplazarse`);
      const t = await delanteDeLasReglas(page);
      ok(t.caja && t.adelante, `  y el tabulador va de «Las reglas de la sala» a la caja hacia delante${t.caja ? (t.adelante ? '' : ' (salta atrás, a su izquierda)') : ' (va a otra cosa)'}`);
    } else {
      ok(d.encima, `y a ${ancho} × ${alto}, que no es baja, como siempre: «Antes de firmar» encima de la caja`);
    }
    await page.close();
  }
}

console.log('\n— En el escritorio, la letra del duelo va con el largo de la pareja —');
{
  // A 24 px, dos textos largos no caben a 1280 × 800 y la barra de votar
  // taparía su pie. La pareja larga baja a 20 px, y la muy larga a 18; las dos
  // tarjetas, iguales.
  const TEXTO = ('Que cada concierto de la temporada abra con una obra escrita por alguien del coro, '
    + 'ensayada en las mismas semanas que el resto del programa y presentada por quien la compuso. ').repeat(6);
  const page = await nuevaSesion({ viewport: { width: 1280, height: 800 }, etiqueta: 'duelo largo' });
  await enLaSalaDeVotar(page);
  const { letras: demo, banda, sobra } = await duelo(page);
  ok(demo.length === 2 && demo.every((x) => x === 24) && banda && sobra <= 0,
     `con los textos de la DEMO, las dos tarjetas a 24 px (${demo.join(' y ')}) y a la vista, con la banda del día desplegada (acaban ${-sobra} px por encima del borde)`);
  // Los caracteres, como los cuenta el tope de la contribución, y no en
  // unidades UTF-16: 210 letras y 40 emojis son 250, aunque JavaScript mida 290.
  const conEmojis = TEXTO.slice(0, 210) + '🎉'.repeat(40);
  for (const [texto, letra] of [[TEXTO.slice(0, 500), 20], [TEXTO.slice(0, 1000), 18], [conEmojis, 24]]) {
    await conTextos(page, texto, TEXTO.slice(0, 120));
    const { letras } = await duelo(page), emojis = texto === conEmojis;
    ok(letras.length === 2 && letras.every((x) => x === letra) && (!emojis || texto.length === 290),
       `con uno de ${[...texto].length} caracteres${emojis ? `, 40 de ellos emojis (${texto.length} unidades UTF-16),` : ''} y otro de 120, las dos a ${letra} px (${letras.join(' y ')})`);
  }
  await page.close();
}

console.log('\n— Tumbado, con un cambio sin guardar, abajo se clava una sola cosa, del alto de la navegación —');
{
  // La barra de guardar va en el sitio de la navegación, que se aparta mientras
  // está clavada sobre su formulario; no se apilan, y lo clavado sigue sin
  // pasar de la séptima parte de la vista. En la Configuración del comicio y en
  // la del servicio, las dos con barra.
  for (const [que, rol, fase, ruta, campo] of [['Configuración', 'Anfitrión', 'Registro', '/#/espacio', '#nombre-del-comicio'],
                                              ['Servicio', 'Propietario', null, '/#/servicio', '#umbral-minimo']]) {
    const page = await ir(rol, fase, ruta, { viewport: { width: 667, height: 375 }, etiqueta: `tumbado, ${que}` });
    const c = page.locator(campo);
    await c.fill(campo === '#umbral-minimo' ? String(Number(await c.inputValue()) + 1) : (await c.inputValue()) + ' de otoño');
    for (const [ancho, alto] of TUMBADOS) {
      await alAncho(page, ancho, alto);
      // Apartada, la navegación conserva su caja, invisible e inerte.
      const { pasos, peor: m } = await recorrer(page, (campo) => {
        const c = document.querySelector(campo).getBoundingClientRect(), g = document.querySelector('.barra-guardar .boton-primario').getBoundingClientRect();
        const nav = document.querySelector('app-navegacion-inferior nav');
        return { campo: c.bottom > 0 && c.top < innerHeight, guardar: g.top >= 0 && g.bottom <= innerHeight, altoDeLaNavegacion: Math.round(nav.getBoundingClientRect().height),
                 navegacion: getComputedStyle(nav).visibility === 'visible' && !nav.hasAttribute('inert') };
      }, campo);
      const navegacion = pasos[0].altoDeLaNavegacion;
      ok(m.alto <= Math.min(navegacion + 1, m.vista / 7),
         `a ${ancho} × ${alto}, en ${que}, lo clavado no pasa del alto de la navegación ni de la séptima parte de la vista en ningún punto (${m.alto} de ${navegacion} y ${Math.round(m.vista / 7)} px${m.cuales.length ? ': ' + m.cuales.join(', ') : ''})`);
      const sinGuardar = pasos.filter((p) => p.campo && !p.guardar).length;
      ok(sinGuardar === 0, `  «Guardar» se ve con el campo cambiado${sinGuardar ? ` (no, en ${sinGuardar} de ${pasos.filter((p) => p.campo).length} puntos)` : ''}`);
      const apartada = pasos.some((p) => !p.navegacion), vuelve = pasos.at(-1).navegacion;
      ok(apartada && vuelve, `  la barra aparta la navegación mientras va clavada${apartada ? '' : ' (no la aparta)'} y, pasado el formulario, la navegación vuelve${vuelve ? '' : ' (no vuelve)'}`);
      if (que !== 'Configuración' || ancho !== 844) continue;
      // Abajo del todo «Más» se abre; al subir, la barra aparta la navegación y
      // «Más» se cierra, en vez de seguir abierto y oculto, y no reaparece
      // abierto al volver a bajar.
      const mas = page.getByRole('navigation', { name: 'Principal' }).getByRole('button', { name: 'Más', exact: true }), destinos = page.locator('#destinos-mas');
      const alPie = async () => { await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await quieto(page); };
      await alPie();
      await mas.click(); await quieto(page);
      const abierto = await destinos.count() === 1;
      let apartadaYa = false;
      for (let i = 0; i < 30 && !apartadaYa; i++) {
        await page.evaluate(() => scrollBy(0, -innerHeight / 6)); await quieto(page);
        apartadaYa = await page.evaluate(() => {
          const nav = document.querySelector('app-navegacion-inferior nav');
          return getComputedStyle(nav).visibility !== 'visible' || nav.hasAttribute('inert');
        });
      }
      const cerrado = await destinos.count() === 0;
      await alPie();
      ok(abierto && apartadaYa && cerrado && await destinos.count() === 0,
         '  y «Más», abierto abajo del todo, se cierra cuando la barra aparta la navegación, y sigue cerrado al volver a bajar');
    }
    await page.close();
  }
}

console.log('\n— De borde a borde, con lo que se lee y se toca dentro de la zona segura —');
{
  // Con muesca o esquinas redondas, la página llega a los bordes
  // (`viewport-fit=cover`): lo que se lee y se toca va dentro de la zona
  // segura; fuera, el fondo. Se finge un teléfono de pie, tumbado, y tumbado al
  // 150 %.
  const ZONAS = [
    [390, 844, { top: 0, bottom: 34, left: 0, right: 0 }, 'de pie'],
    [844, 390, { top: 0, bottom: 21, left: 47, right: 47 }, 'tumbado'],
    [563, 260, { top: 0, bottom: 14, left: 31, right: 31 }, 'tumbado, con la página al 150 %']
  ];
  const conZona = async (ancho, alto, zona) => {
    const page = await nuevaSesion({ viewport: { width: ancho, height: alto }, etiqueta: 'zona segura', tactil: true });
    await (await page.context().newCDPSession(page)).send('Emulation.setSafeAreaInsetsOverride', { insets: zona });
    return page;
  };
  // Lo que se sale: de lado, lo que se lee o se toca; de alto, lo clavado. No
  // cuenta lo que va en un carril desplazable ni lo que solo se oye.
  const fuera = (page, z) => page.evaluate((z) => {
    // Por `clientWidth`: con el dedo, `innerWidth` crece con lo que desborda.
    const { clientWidth: W, clientHeight: H } = document.documentElement;
    const clavado = (e) => {
      for (let q = e; q && q !== document.body; q = q.parentElement) if (/fixed|sticky/.test(getComputedStyle(q).position)) return true;
      return false;
    };
    const enCarril = (e) => {
      for (let q = e.parentElement; q && q !== document.body; q = q.parentElement) {
        if (/auto|scroll/.test(getComputedStyle(q).overflowX) && q.scrollWidth > q.clientWidth + 1) return true;
      }
      return false;
    };
    const res = [];
    for (const e of document.querySelectorAll('a, button, input, textarea, select, [role=slider], [role=tab], [role=alert], [data-burbuja], h1, h2, h3, p, label, li > span')) {
      const s = getComputedStyle(e);
      if (s.visibility === 'hidden' || s.display === 'none' || e.closest('.sr-only') || s.clipPath === 'inset(50%)') continue;
      const r = e.getBoundingClientRect();
      if (!r.width || !r.height || r.bottom <= 0 || r.top >= H || r.right <= 0 || r.left >= W || enCarril(e)) continue;
      const fijo = clavado(e);
      if (r.left < z.left - 0.5 || r.right > W - z.right + 0.5 || (fijo && (r.top < z.top - 0.5 || r.bottom > H - z.bottom + 0.5))) {
        res.push(`${e.tagName.toLowerCase()} «${(e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 24)}»`
          + ` [${Math.round(r.left)}–${Math.round(r.right)}] × [${Math.round(r.top)}–${Math.round(r.bottom)}]${fijo ? ', clavado' : ''}`);
      }
    }
    return res;
  }, z);
  // Al final de la página, lo último del pie queda encima de la navegación, o
  // de la raya de abajo.
  const alFinal = (page, z) => page.evaluate((z) => {
    const nav = document.querySelector('app-navegacion-inferior nav');
    return { ultimo: document.querySelector('app-pie footer .marco').getBoundingClientRect().bottom,
             techo: nav ? nav.getBoundingClientRect().top : innerHeight - z.bottom, nav: !!nav };
  }, z);

  for (const [ancho, alto, z, que] of ZONAS) {
    const page = await conZona(ancho, alto, z);
    if (z === ZONAS[0][2]) {
      ok(/viewport-fit=cover/.test(await page.evaluate(() => document.querySelector('meta[name=viewport]')?.content ?? '')),
         'la página pide llegar a los bordes (viewport-fit=cover): sin eso, el navegador la encoge a la zona segura y deja franjas a los lados');
    }
    const recorrer = async (rutas) => {
      for (const ruta of rutas) {
        await page.goto(URL + ruta); await quieto(page);
        const arriba = await fuera(page, z);
        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await quieto(page);
        const abajo = await fuera(page, z);
        const final = await alFinal(page, z);
        const sueltos = [...new Set([...arriba, ...abajo])];
        ok(sueltos.length === 0 && final.ultimo <= final.techo + 0.5,
           `${que} (${ancho} × ${alto}), ${ruta.slice(3) || 'portada'}: nada se sale de la zona segura${sueltos.length ? ': ' + sueltos.slice(0, 4).join(' · ') : ''},`
           + ` y lo último del pie acaba en ${Math.round(final.ultimo)} px, encima de ${final.nav ? 'la navegación' : 'la raya de abajo'} (${Math.round(final.techo)})`);
      }
    };
    await recorrer(['/#/', '/#/manifiesto', '/#/login']);

    // Arriba: el aviso de la sesión que no se pudo recuperar y «Saltar al
    // contenido» al tabular.
    await page.evaluate((clave) => sessionStorage.setItem(clave, '{rota'), CLAVE_ESTADO);
    await page.reload(); await quieto(page);
    await page.locator('section.aviso-de-sesion').waitFor();
    await page.evaluate(() => window.scrollTo(0, 0)); await quieto(page);
    const sesion = await fuera(page, z);
    await page.getByRole('button', { name: 'Entendido' }).click();
    await page.locator('[data-saltar]').focus();
    const saltar = await fuera(page, z);
    ok(sesion.length === 0 && saltar.length === 0,
       `  el aviso de la sesión y «Saltar al contenido» quedan dentro${[...sesion, ...saltar].length ? ': ' + [...sesion, ...saltar].join(' · ') : ''}`);

    await entrar(page, 'Participante', 'Votación');
    await recorrer(['/#/panel', '/#/votar', '/#/auditoria', '/#/comunicacion', '/#/ayuda', '/#/mi-perfil']);

    // La navegación de abajo: fondo hasta los tres bordes, destinos dentro.
    await page.goto(URL + '/#/panel'); await quieto(page);
    const n = await page.evaluate((z) => {
      const nav = document.querySelector('app-navegacion-inferior nav').getBoundingClientRect();
      const destinos = [...document.querySelectorAll('app-navegacion-inferior .destino-inferior')].map((d) => d.getBoundingClientRect());
      return { aLosBordes: nav.left <= 0.5 && nav.right >= innerWidth - 0.5 && nav.bottom >= innerHeight - 0.5,
               dentro: destinos.length > 0 && destinos.every((d) => d.left >= z.left - 0.5 && d.right <= innerWidth - z.right + 0.5 && d.bottom <= innerHeight - z.bottom + 0.5),
               izquierda: Math.round(destinos[0]?.left), abajo: Math.round(Math.max(...destinos.map((d) => d.bottom))) };
    }, z);
    ok(n.aLosBordes && n.dentro,
       `  la navegación de abajo llega con su fondo a los bordes${n.aLosBordes ? '' : ' (no llega)'}, y sus destinos quedan dentro: el primero empieza en ${n.izquierda} px y acaban en ${n.abajo}`);

    // Lo que flota a todo su ancho: el aviso de dirección mal escrita y la
    // burbuja de cada pantalla.
    await page.goto(URL + '/#/votr'); await quieto(page);
    await page.locator('[data-aviso-navegacion]').waitFor();
    const columna = await fuera(page, z);
    ok(columna.length === 0, `  el aviso de la columna de abajo queda dentro${columna.length ? ': ' + columna.join(' · ') : ''}`);
    await comp(page, (c) => c.aviso
      .di('Voto registrado: 1 de 20. Sale otra pareja, y este voto se publicará con tu nombre el día en que se cierre la votación.'), 'app-votacion');
    await page.locator('[data-burbuja]').waitFor();
    const burbuja = await fuera(page, z);
    ok(burbuja.length === 0, `  y la burbuja de la pantalla, también${burbuja.length ? ': ' + burbuja.join(' · ') : ''}`);

    // La tarjeta del diálogo, entera dentro también al final del desplazamiento.
    // Se mide quieta: entra con un difuminado que la mueve.
    await page.goto(URL + '/#/comunicacion#gestores'); await quieto(page);
    await page.getByRole('button', { name: /^Escribir a / }).first().click();
    await page.getByRole('dialog').waitFor();
    await hasta(page, () => document.querySelector('dialog[open]').getAnimations({ subtree: true }).every((a) => a.playState === 'finished'));
    const d = await page.evaluate((z) => {
      const dialogo = document.querySelector('dialog[open]');
      dialogo.scrollTop = dialogo.scrollHeight;
      const t = dialogo.querySelector('.dialogo-tarjeta').getBoundingClientRect();
      return { dentro: t.left >= z.left - 0.5 && t.right <= innerWidth - z.right + 0.5 && t.bottom <= innerHeight - z.bottom + 0.5,
               caja: `[${Math.round(t.left)}–${Math.round(t.right)}] × […${Math.round(t.bottom)}]` };
    }, z);
    ok(d.dentro, `  la tarjeta del diálogo, desplazada hasta el final, queda dentro: ${d.caja}`);
    await page.keyboard.press('Escape');

    // La barra de confirmar, clavada abajo mientras el duelo no cabe: a sangre
    // hasta los bordes, y la deslizante dentro. Elegir lleva el foco a la
    // deslizante y no la despega. En pantalla baja va al pie del duelo.
    if (ancho < 640) {
      if (alto > 560) await page.setViewportSize({ width: ancho, height: 560 });
      await page.goto(URL + '/#/votar'); await quieto(page);
      await activarCuenta(page);
      await hasta(page, () => document.querySelectorAll('[data-duelo]').length === 2);
      await page.getByRole('button', { name: /^Votar/ }).first().click();
      await page.getByRole('slider').waitFor();
      const v = await page.evaluate((z) => {
        const h = document.querySelector('app-barra-confirmar'), host = h.getBoundingClientRect();
        const barra = document.querySelector('[role=slider]').getBoundingClientRect();
        return { baja: matchMedia('(height < 30rem)').matches, pegada: h.hasAttribute('data-pegada'),
                 aSangre: host.left <= 0.5 && host.right >= innerWidth - 0.5 && host.bottom >= innerHeight - 0.5,
                 dentro: barra.left >= z.left - 0.5 && barra.right <= innerWidth - z.right + 0.5,
                 aire: Math.round(innerHeight - z.bottom - barra.bottom) };
      }, z);
      if (v.baja) ok(!v.pegada && v.dentro,
        `  y la barra del voto va al pie del duelo, sin clavar${v.pegada ? ' (va clavada)' : ''}, con la deslizante dentro${v.dentro ? '' : ' (no lo queda)'}`);
      else ok(v.pegada && v.aSangre && v.dentro && v.aire === 12,
        `  y la barra del voto, clavada abajo${v.pegada ? '' : ' (se ha despegado)'}, llega a los bordes${v.aSangre ? '' : ' (no llega)'}, y la deslizante queda dentro${v.dentro ? '' : ' (no lo queda)'}, a ${v.aire} px de la raya`);
      // Su relleno de abajo ya lleva la zona segura: el foco de fuera de ella
      // reserva su alto, no su alto más la zona.
      if (!v.baja) {
        await page.evaluate(() => document.activeElement?.blur());
        const r = await page.evaluate(conColores(({ px }) => ({
          alto: Math.round(document.querySelector('app-barra-confirmar').getBoundingClientRect().height),
          avisos: Math.round(px('var(--reserva-avisos, 0px)')), zona: Math.round(px('env(safe-area-inset-bottom, 0px)')),
          relleno: Math.round(parseFloat(getComputedStyle(document.documentElement).scrollPaddingBottom)) })));
        ok(r.zona === z.bottom && Math.abs(r.relleno - r.avisos - r.alto) <= 1,
           `  y lo que se enfoca fuera de ella reserva su alto, ${r.alto} px, que ya lleva dentro la zona segura (${r.zona}): ${r.relleno} px`);
      }
    }
    await page.close();
  }
}

console.log('\n— Y en el teléfono, lo que se toca no se queda iluminado —');
{
  // En pantalla táctil, lo último tocado queda en `:hover` hasta el toque
  // siguiente, y una regla suelta lo dejaría realzado. Con ratón, el paso sí
  // se ve (control).
  //
  // Lo tocado no se mueve: un «Mostrar más» empuja su botón y bajo el dedo queda
  // otra fila.
  const fila = (p) => p.locator('app-tabla-participantes tbody tr.fila-cuerpo').nth(2);
  const CASOS = [
    { nombre: 'el «Descargar .csv» del censo', seccion: 'participantes', medido: (p) => p.getByRole('button', { name: /^Descargar/ }).first() },
    { nombre: 'una fila del censo', seccion: 'participantes', medido: fila, tocado: (p) => fila(p).locator('td').nth(1) },
    { nombre: 'un filtro del registro, puesto y quitado', seccion: 'administracion', medido: (p) => p.locator('button.filtro').first(), toques: 2 }
  ];
  const estilo = (loc) => loc.evaluate((e) => {
    const s = getComputedStyle(e);
    return [s.backgroundColor, s.borderTopColor, s.color, s.boxShadow].join(' | ');
  });
  // En `:hover` y ya soltado: el dedo fingido lo da por pulsado más de cien
  // milisegundos, y se leería la pulsación en vez de lo que queda.
  const pasado = async (page, loc, si) => page.waitForFunction(([e, si]) => e.matches(':hover') === si && !e.matches(':active'),
    [await loc.elementHandle(), si], { timeout: 5_000 }).then(() => true, () => false);

  const tactil = await ir('Participante', 'Clasificación', null, { viewport: { width: 390, height: 844 }, tactil: true, etiqueta: 'táctil' });
  const raton = await ir('Participante', 'Clasificación', null, { viewport: { width: 1280, height: 900 }, etiqueta: 'ratón' });
  for (const { nombre, seccion, medido, tocado = medido, toques = 1 } of CASOS) {
    await tactil.goto(URL + '/#/auditoria#' + seccion); await quieto(tactil);
    const el = medido(tactil);
    for (let i = 0; i < toques; i++) await tocado(tactil).tap();
    const loDaPorPasado = await pasado(tactil, el, true);
    await transicionesAcabadas(tactil);
    const tras = await estilo(el);
    await tactil.locator('main h1').first().tap();
    await pasado(tactil, el, false); await transicionesAcabadas(tactil);
    const lejos = await estilo(el);
    ok(loDaPorPasado && tras === lejos,
       `${nombre}, tocado, se ve igual que cuando se toca otra cosa${tras === lejos ? '' : `: ${tras} frente a ${lejos}`}`
       + (loDaPorPasado ? '' : ' — pero el navegador no lo dio por pasado, y así no se prueba nada'));

    await raton.goto(URL + '/#/auditoria#' + seccion); await quieto(raton);
    const suyo = medido(raton);
    await raton.mouse.move(1, 1); await transicionesAcabadas(raton);
    const sinPasar = await estilo(suyo);
    await suyo.hover(); await pasado(raton, suyo, true); await transicionesAcabadas(raton);
    const encima = await estilo(suyo);
    ok(encima !== sinPasar, `  y con ratón, al pasar por encima, sí cambia: ${sinPasar} → ${encima}`);
  }
  await tactil.close();
  await raton.close();
}

// La chapa que se pulsa (un filtro) crece por fuera con su `::after` hasta un
// objetivo de 44 px de alto, sin ensanchar su fila (styles.css): un toque 8 px
// por encima o por debajo aún cae en ella. axe no lo ve: la chapa, de 26 px, ya
// pasa de los 24 que pide, crezca o no. A 390 px, las de la fila de abajo tapan
// lo que crecen por debajo las de arriba: se mira por encima.
console.log('\n— Y la chapa que se pulsa crece por fuera hasta el objetivo táctil —');
{
  const medidas = [];
  const page = await ir('Gestor', 'Votación', '/#/verificacion', { viewport: { width: 1280, height: 900 }, etiqueta: 'chapas' });
  await page.mouse.move(1, 1);
  for (const ancho of [1280, 390]) {
    await alAncho(page, ancho, 900);
    medidas.push(...await page.locator('a.chapa, button.chapa').evaluateAll((es, a) => es.filter((e) => e.checkVisibility()).map((e) => {
      e.scrollIntoView({ block: 'center' });
      const r = e.getBoundingClientRect(), x = r.left + r.width / 2;
      const cae = (y) => e.contains(document.elementFromPoint(x, y));
      let arriba = 0, abajo = 0;
      while (arriba < 14 && cae(r.top - arriba - 1)) arriba++;
      while (abajo < 14 && cae(r.bottom + abajo + 1)) abajo++;
      return { ancho: a, texto: e.textContent.trim().replace(/\s+/g, ' '), alto: Math.round(r.height), arriba, abajo };
    }), ancho));
  }
  await page.close();
  const cortas = medidas.filter((m) => m.arriba < 8 || (m.ancho === 1280 && m.abajo < 8));
  ok(medidas.length >= 6 && cortas.length === 0,
     `en la Verificación del Gestor, cada chapa que se pulsa, de ${medidas[0]?.alto} px de alto, recoge el toque 8 px por encima, y a 1280 también por debajo: ${medidas.map((m) => `«${m.texto}» a ${m.ancho}, ${m.arriba} y ${m.abajo} px`).join('; ')}`);
}

console.log('\n— Y lo que se pulsa responde bajo el dedo, y al soltarlo vuelve —');
{
  // Con el `:hover` tras `(hover: hover)` y el destello apagado por Tailwind,
  // un botón no respondería al dedo hasta soltarlo: lo pulsado se ve como al
  // pasar el ratón (`encima`, en styles.css).
  //
  // Se aprieta en su centro una pieza visible de cada clase: apretada, se ve
  // distinta; suelta, como antes. El Chromium de las pruebas no marca como
  // pulsado lo que un dedo fingido mantiene apretado (solo, un momento, lo que
  // toca y suelta), así que se aprieta con el ratón en una pantalla táctil.
  // Safari solo lo marca si la página escucha los toques.
  //
  // De cada variante de botón, y del enlace que se subraya al pasar, se mira que
  // cambien ellos mismos: a «Volver a los roles» se le movería la flecha aunque
  // el botón se quedara como estaba.
  const ELLOS_MISMOS = ['.boton-primario', '.boton-secundario', '.boton-sutil', '.boton-peligro', '.enlace-limpio'];
  const PULSABLES = [...ELLOS_MISMOS, '.boton', '.acceso', '.destino', '.destino-inferior', '.buzon', '.pestana', '.pestana-raya',
    '.filtro', '.entrada-menu', '.fila-pulsable', '.fila-de-paso', 'a.fila-documento', '.eleccion', '.fila-comicio', '.indice-local',
    '.opcion', '.ficha-enlazada', '.ficha-propia:is(a, button)', '.chapa:is(a, button)', '.enlace',
    '.enlace-suave', '.desplegable', '.desplegable-nota', '.desplegable-titulo', ':is(a, button)[class*="encima:"]', '.interruptor',
    '.manual a[href]', '.manual .indice-manual button', '.manual .al-indice button', '.manual .busqueda-manual button'];
  // Las de la barra del escritorio; en el teléfono, en la navegación de abajo.
  const DE_ESCRITORIO = ['.destino', '.buzon'];
  const NO_SE_PULSA = ':disabled, [aria-disabled="true"], [aria-current], [aria-pressed="true"], [aria-expanded="true"], input:checked + .opcion';
  const PANTALLAS = [
    [null, null, '/#/'],
    [null, null, '/#/login'],
    [null, null, '/#/login', 'Participante'],
    ['Participante', 'Votación', '/#/panel'],
    ['Participante', 'Votación', '/#/panel', /: tu cuenta$/, '.entrada-menu'],
    ['Participante', 'Votación', '/#/mi-perfil'],
    ['Participante', 'Votación', '/#/ayuda'],
    // Con lo que se busca: lo encontrado también se pulsa.
    ['Participante', 'Votación', '/#/manual/participante?buscar=olvido'],
    ['Participante', 'Votación', '/#/comunicacion'],
    ['Participante', 'Votación', '/#/comunicacion#participantes'],
    ['Participante', 'Clasificación', '/#/auditoria#contribuciones'],
    [null, null, '/#/metodologia'],
    ['Gestor', 'Verificación', '/#/verificacion'],
    ['Gestor', 'Votación', '/#/panel-gestor', 'Comicios de la casa', '.eleccion'],
    ['Anfitrión', 'Votación', '/#/panel-anfitrion'],
    ['Anfitrión', 'Votación', '/#/permisos', 'Cómo se hace'],
    ['Anfitrión', 'Votación', '/#/espacio']
  ];
  // Cómo se ve una pieza: ella y, tras una barra, lo que lleva dentro.
  const firma = (h) => h.evaluate((e) => [e, ...[...e.querySelectorAll('*')].slice(0, 40)].map((n) => {
    const s = getComputedStyle(n);
    return [s.backgroundColor, s.color, s.borderTopColor, s.borderBottomColor, s.boxShadow, s.textDecorationLine,
      s.textDecorationThickness, s.textDecorationColor, s.opacity, s.translate, s.scale, s.transform].join(' ');
  }).join(' / '));
  const muda = (v) => ELLOS_MISMOS.includes(v.clase) ? v.pulsada.split(' / ')[0] === v.antes.split(' / ')[0] : v.pulsada === v.antes;
  // Una pieza visible de cada clase, apretada en su centro y soltada.
  const pulsar = async (page, clases) => {
    const vistas = [];
    for (const clase of clases) {
      const cuantas = await page.locator(clase).count();
      for (let i = 0; i < cuantas; i++) {
        const h = await page.locator(clase).nth(i).elementHandle();
        const util = await h.evaluate((e, no) => {
          if (e.matches(no)) return false;
          const r = e.getBoundingClientRect();
          return r.width >= 4 && r.height >= 4 && getComputedStyle(e).visibility !== 'hidden';
        }, NO_SE_PULSA);
        if (!util) continue;
        await h.evaluate((e) => e.scrollIntoView({ block: 'center', inline: 'nearest' }));
        await transicionesAcabadas(page);
        const p = await h.evaluate((e) => { const r = e.getClientRects()[0]; return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
        // Que se apriete ella y no lo que la tapa.
        if (!await h.evaluate((e, p) => { const t = document.elementFromPoint(p.x, p.y); return !!t && (t === e || e.contains(t)); }, p)) continue;
        // Desde fuera: el desplazamiento pudo dejarla bajo el puntero.
        await page.mouse.move(1, 1); await transicionesAcabadas(page);
        const antes = await firma(h);
        await page.mouse.move(p.x, p.y); await transicionesAcabadas(page);
        const pasada = await firma(h);
        await page.mouse.down(); await transicionesAcabadas(page);
        const pulsada = await firma(h);
        await page.evaluate(() => {
          window.__tragarClic = (ev) => { ev.preventDefault(); ev.stopImmediatePropagation(); };
          addEventListener('click', window.__tragarClic, { capture: true });
        });
        await page.mouse.up(); await transicionesAcabadas(page);
        await page.evaluate(() => { removeEventListener('click', window.__tragarClic, { capture: true }); document.activeElement?.blur?.(); });
        await transicionesAcabadas(page);
        const suelta = await firma(h);
        const nombre = await h.evaluate((e) => (e.getAttribute('aria-label') || e.textContent).trim().replace(/\s+/g, ' ').slice(0, 40));
        vistas.push({ clase, nombre, antes, pasada, pulsada, suelta });
        break;
      }
    }
    return vistas;
  };
  const abrirPantalla = async (opciones, [rol, fase, ruta, abrir]) => {
    const page = await nuevaSesion({ etiqueta: 'pulsar', ...opciones });
    if (rol) await entrar(page, rol, fase);
    await page.goto(URL + ruta); await quieto(page);
    if (abrir) { await page.getByRole('button', { name: abrir }).first().click(); await quieto(page); }
    return page;
  };

  const probadas = new Set();
  for (const pantalla of PANTALLAS) {
    const [, , ruta, abrir, solo] = pantalla;
    const page = await abrirPantalla({ viewport: { width: 390, height: 844 }, tactil: true }, pantalla);
    const vistas = await pulsar(page, solo ? [solo] : PULSABLES.filter((c) => !DE_ESCRITORIO.includes(c)));
    for (const v of vistas) probadas.add(v.clase);
    const mudas = vistas.filter(muda).map((v) => `«${v.nombre}» (${v.clase})`);
    const puestas = vistas.filter((v) => v.suelta !== v.antes).map((v) => `«${v.nombre}» (${v.clase})`);
    const conPaso = vistas.filter((v) => v.pasada !== v.antes).map((v) => `«${v.nombre}» (${v.clase})`);
    const donde = ruta.slice(2) + (abrir ? `, con «${String(abrir).replace(/[/^]/g, '')}» abierto` : '');
    ok(vistas.length > 0 && mudas.length === 0 && puestas.length === 0 && conPaso.length === 0,
       `${donde}: ` + (vistas.length === 1 ? 'su pieza responde mientras se pulsa y vuelve al soltarla'
         : `sus ${vistas.length} piezas responden mientras se pulsan y vuelven al soltarlas`)
       + (mudas.length ? `; no responden: ${mudas.join(', ')}` : '')
       + (puestas.length ? `; se quedan puestas: ${puestas.join(', ')}` : '')
       + (conPaso.length ? `; cambian con el paso, sin pulsarlas: ${conPaso.join(', ')}` : ''));
    await page.close();
  }
  const sinProbar = PULSABLES.filter((c) => !DE_ESCRITORIO.includes(c) && !probadas.has(c));
  ok(sinProbar.length === 0, `  y ninguna clase de pieza se queda sin apretar (${probadas.size})${sinProbar.length ? ': faltan ' + sinProbar.join(', ') : ''}`);

  // Con ratón, apretar se ve como pasar, también en la barra del escritorio.
  const conRaton = [];
  for (const pantalla of [['Participante', 'Votación', '/#/panel'], ['Gestor', 'Verificación', '/#/verificacion']]) {
    const page = await abrirPantalla({ viewport: { width: 1280, height: 900 } }, pantalla);
    conRaton.push(...await pulsar(page, PULSABLES.filter((c) => !c.includes('manual'))));
    await page.close();
  }
  const distintas = conRaton.filter((v) => v.pasada === v.antes || v.pulsada !== v.pasada).map((v) => `«${v.nombre}» (${v.clase})`);
  ok(conRaton.length > 10 && DE_ESCRITORIO.every((c) => conRaton.some((v) => v.clase === c)) && distintas.length === 0,
     `Con ratón, las ${conRaton.length} piezas cambian al pasar, y apretadas se ven como al pasar, también las de la barra`
     + (distintas.length ? `; no: ${distintas.join(', ')}` : ''));

  // Safari: el documento escucha los toques sin frenar el desplazamiento.
  const page = await nuevaSesion({ viewport: { width: 390, height: 844 }, tactil: true, etiqueta: 'pulsar' });
  const cdp = await page.context().newCDPSession(page);
  const { result } = await cdp.send('Runtime.evaluate', { expression: 'document' });
  const { listeners } = await cdp.send('DOMDebugger.getEventListeners', { objectId: result.objectId });
  const toques = listeners.filter((l) => l.type === 'touchstart');
  ok(toques.length > 0 && toques.every((l) => l.passive),
     `Y el documento escucha los toques (${toques.length}), y pasivo, para que Safari dé por pulsado lo que hay bajo el dedo`);
  await cdp.detach();
  await page.close();
}

console.log('\n— Y al enfocar un campo, el teléfono no amplía la página —');
{
  // El iPhone y el iPad amplían la página al enfocar un campo de letra menor que
  // 16 px. Con el dedo, cada campo visible lleva al menos la letra del cuerpo;
  // con ratón, cada uno conserva la suya.
  const CAMPOS = 'input:not([type=checkbox], [type=radio], [type=file], [type=range], [type=color], [type=hidden]), select, textarea';
  const letras = (page) => page.evaluate((sel) => ({
    cuerpo: parseFloat(getComputedStyle(document.documentElement).fontSize),
    campos: [...document.querySelectorAll(sel)].filter((e) => e.getClientRects().length).map((e) => ({
      nombre: (e.labels?.[0]?.innerText || e.getAttribute('aria-label') || e.placeholder || e.id).trim(),
      letra: parseFloat(getComputedStyle(e).fontSize)
    }))
  }), CAMPOS);
  const PANTALLAS = [
    [null, null, '/#/login'],
    ['Participante', 'Registro', '/#/panel'],
    ['Participante', 'Publicación', '/#/publicar'],
    ['Participante', 'Clasificación', '/#/auditoria#participantes'],
    ['Participante', 'Votación', '/#/manual/participante'],
    ['Gestor', 'Verificación', '/#/verificacion'],
    ['Anfitrión', 'Registro', '/#/espacio', 'Preparar una convocatoria'],
    ['Anfitrión', 'Votación', '/#/permisos'],
    ['Técnico', null, '/#/espacios', 'Desplegar una casa'],
    ['Propietario', null, '/#/servicio']
  ];
  const LETRAS = [{ como: 'A 320 px', vistas: [] }, { como: 'Con la letra muy grande', letra: 'muy-grande', vistas: [] }];
  for (const [rol, fase, ruta, abrir] of PANTALLAS) {
    const page = await nuevaSesion({ viewport: { width: 320, height: 640 }, tactil: true, etiqueta: 'campos' });
    if (rol) await entrar(page, rol, fase);
    await page.goto(URL + ruta); await quieto(page);
    for (const { letra, vistas } of LETRAS) {
      if (letra) await letraDeLaCasa(page, letra);
      if (abrir) { await page.getByRole('button', { name: abrir }).click(); await quieto(page); }
      vistas.push({ ruta: ruta.slice(3), ...await letras(page), sobra: await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth) });
    }
    await page.close();
  }
  for (const { como, vistas } of LETRAS) {
    const campos = vistas.flatMap((v) => v.campos.map((c) => ({ ...c, ruta: v.ruta, cuerpo: v.cuerpo })));
    const menudos = campos.filter((c) => c.letra < c.cuerpo - 0.01).map((c) => `${c.ruta}: «${c.nombre}», a ${c.letra} px`), codigo = campos.find((c) => c.nombre === 'Código personal');
    ok(campos.length >= 40 && menudos.length === 0,
       `${como} y con el dedo, los ${campos.length} campos a la vista de ${vistas.length} pantallas llevan por lo menos la letra del cuerpo` + (menudos.length ? `: ${menudos.join('; ')}` : ''));
    ok(codigo?.letra > codigo?.cuerpo, `  y el código personal, la suya, mayor: ${codigo ? `${Math.round(codigo.letra / codigo.cuerpo * 100)} % de la del cuerpo` : 'no estaba'}`);
    const anchas = vistas.filter((v) => v.sobra > 0).map((v) => `${v.ruta}, ${v.sobra} px`);
    ok(anchas.length === 0, `  y con ellos ninguna pantalla se sale de lado` + (anchas.length ? `: ${anchas.join('; ')}` : ''));
  }

  const raton = await ir('Anfitrión', 'Votación', '/#/permisos', { viewport: { width: 1280, height: 900 }, etiqueta: 'campos' });
  const { cuerpo, campos } = await letras(raton);
  const menuda = (nombre) => campos.find((c) => nombre.test(c.nombre))?.letra < cuerpo;
  ok(menuda(/^Rol de /), `Y con el ratón, el papel de cada persona sigue en su letra menuda`);
  await raton.close();
}

console.log('\n— La primera pantalla de la portada dice qué es y cómo se entra, y la portada respeta sus topes —');
{
  // El título, la definición y «Entrar en la DEMO», enteros sin desplazar, en
  // todas las ventanas, también en las más bajas. Con la letra muy grande, en
  // el teléfono más estrecho bastan el título y la definición: entender qué es
  // va antes que entrar, y la barra ya ofrece «Acceder». A 568 × 320, con esa
  // letra no cabe ni la definición entera, y no se mira.
  const NOMBRE = { titulo: 'el título', definicion: 'la definición', boton: 'el botón' };
  const TODO = ['titulo', 'definicion', 'boton'], LO_JUSTO = ['titulo', 'definicion'];
  const VENTANAS = [[320, 568, TODO, LO_JUSTO], [390, 844, TODO, TODO], [1024, 768, TODO, TODO], [1400, 900, TODO, TODO],
                    [844, 390, TODO, TODO], [568, 320, TODO, null]];
  const malas = [], finales = [];
  for (const [ancho, alto, normal, grande] of VENTANAS) {
    const page = await nuevaSesion({ viewport: { width: ancho, height: alto }, etiqueta: 'primera pantalla' });
    await page.goto(URL + '/#/'); await quieto(page);
    for (const [letra, piezas] of [['', normal], [MUY_GRANDE, grande]]) {
      if (!piezas) continue;
      await page.evaluate((l) => { document.documentElement.style.fontSize = l; window.scrollTo(0, 0); }, letra);
      const m = await page.evaluate(() => document.fonts.ready.then(() => {
        const abajo = (e) => e ? Math.round(e.getBoundingClientRect().bottom + scrollY) : NaN;
        const boton = [...document.querySelectorAll('main a')].find((a) => /Entrar en la DEMO/.test(a.textContent));
        return { titulo: abajo(document.querySelector('main h1')), definicion: abajo(document.querySelector('main [data-definicion]')),
                 boton: abajo(boton), vista: innerHeight,
                 // La definición, antes que el botón: es lo que se conserva
                 // cuando no cabe todo.
                 enOrden: abajo(document.querySelector('main h1')) <= abajo(document.querySelector('main [data-definicion]')) && abajo(document.querySelector('main [data-definicion]')) <= abajo(boton) };
      }));
      const donde = `${ancho} × ${alto}${letra ? ' con la letra muy grande' : ''}`;
      const fuera = piezas.filter((p) => !(m[p] <= m.vista));
      finales.push(`${donde}, ${piezas.map((p) => m[p]).join(', ')}`);
      if (fuera.length) malas.push(`${donde}, ${fuera.map((p) => `${NOMBRE[p]} hasta ${m[p]}`).join(' y ')} de ${m.vista}`);
      if (!m.enOrden) malas.push(`${donde}, la definición no va entre el título y el botón`);
    }
    await page.close();
  }
  ok(malas.length === 0, `en la portada, el título, la definición y «Entrar en la DEMO» se ven sin desplazar y en ese orden, también tumbada`
     + (malas.length ? `, menos a ${malas.join('; ')}` : '') + ` (acaban a ${finales.join('; ')})`);

  // Y sus topes (`diseno/portada.md`), recién abierta. Lo que se lee de
  // ella, sin lo que solo se oye, lo que guarda su sitio sin verse ni lo
  // apartado de la vista hasta que recibe el foco («Saltar al contenido»): lo
  // que va en una caja de un píxel, propia o de quien lo contiene.
  const LEER = () => document.fonts.ready.then(() => {
    const conCaja = (r) => r.width > 1 && r.height > 1;
    // Un componente que no genera caja (`contents`) no mide nada, y no por eso
    // aparta lo que lleva dentro.
    const apartado = (e) => {
      for (let x = e; x && x !== document.body; x = x.parentElement) if (getComputedStyle(x).display !== 'contents' && !conCaja(x.getBoundingClientRect())) return true;
      return false;
    };
    const seVe = (e) => e.checkVisibility({ visibilityProperty: true }) && !apartado(e);
    // Las palabras que se ven de `raiz`, en su orden, con la altura a que
    // empiezan; `salvo`, lo que se deja fuera.
    const palabras = (raiz, salvo) => {
      const vistas = [];
      const paso = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
      for (let n = paso.nextNode(); n; n = paso.nextNode()) {
        const e = n.parentElement;
        if (!seVe(e) || (salvo && e.closest(salvo))) continue;
        const r = document.createRange(); r.selectNodeContents(n);
        if (!r.getClientRects().length) continue;
        const y = r.getBoundingClientRect().top + scrollY;
        vistas.push(...n.data.split(/\s+/).filter((p) => /[\p{L}\p{N}]/u.test(p)).map((p) => [p, y]));
      }
      return vistas;
    };
    const main = document.querySelector('main');
    return {
      todas: palabras(main).length,
      // Sin la fila del libro, que en el teléfono va en ficha, con otros
      // rótulos: la pieza es la del libro, y su forma, la de allí.
      prosa: palabras(main, 'app-tabla-comparaciones').map(([p]) => p).join(' '),
      cabecera: palabras(main.querySelector(':scope > section')).length,
      enLaVista: palabras(document.body).filter(([, y]) => y < innerHeight).length,
      mandos: [...document.querySelectorAll('a[href], button')].filter((m) => seVe(m) && m.getBoundingClientRect().top < innerHeight)
        .map((m) => m.textContent.replace(/\s+/g, ' ').trim()),
      alto: document.documentElement.scrollHeight, vista: innerHeight
    };
  });
  const leida = {};
  for (const [ancho, alto] of [[390, 844], [1400, 900]]) {
    const page = await nuevaSesion({ viewport: { width: ancho, height: alto }, etiqueta: 'topes de la portada' });
    await page.goto(URL + '/#/'); await quieto(page);
    leida[ancho] = await page.evaluate(LEER);
    await page.close();
  }
  const telefono = leida[390], ordenador = leida[1400];
  // Dice lo mismo a cualquier ancho: cambia la disposición, no lo que se dice.
  const desde = telefono.prosa.split(' ').findIndex((p, i) => p !== ordenador.prosa.split(' ')[i]);
  ok(telefono.prosa.length > 2000 && telefono.prosa === ordenador.prosa,
     `la portada dice lo mismo en el teléfono que en el ordenador, palabra por palabra` + (telefono.prosa === ordenador.prosa ? ''
       : `: difieren desde «${telefono.prosa.split(' ').slice(Math.max(0, desde - 2), desde + 4).join(' ')}» y «${ordenador.prosa.split(' ').slice(Math.max(0, desde - 2), desde + 4).join(' ')}»`));
  ok(telefono.todas <= 750 && ordenador.todas <= 750 && telefono.cabecera <= 60,
     `  con ${telefono.todas} palabras a la vista, de 750 como mucho, y ${telefono.cabecera} en la cabecera, de 60`);
  // La primera vista del ordenador, que es donde más cabe: pocas palabras y
  // pocas decisiones, con un solo botón principal.
  const principales = ordenador.mandos.filter((m) => /^Entrar en la DEMO/.test(m));
  ok(ordenador.enLaVista <= 130 && ordenador.mandos.length <= 7 && principales.length === 1,
     `  y a 1400 × 900, la primera vista lleva ${ordenador.enLaVista} palabras, de 130 como mucho, y ${ordenador.mandos.length} mandos, de siete, con un solo botón principal (${ordenador.mandos.join(' · ')})`);
  // Y entera, no pasa de seis pantallas de teléfono ni de cinco de ordenador.
  // El teléfono lleva la portada entera, con su letra de lectura: en cinco
  // pantallas no cabría sin perder una banda.
  ok(telefono.alto <= 6 * telefono.vista && ordenador.alto <= 5 * ordenador.vista,
     `  a 390 × 844 mide ${telefono.alto} px, no más de seis pantallas (${6 * telefono.vista}), y a 1400 × 900, ${ordenador.alto}, no más de cinco (${5 * ordenador.vista})`);
}

console.log('\n— El cambio de modo va en la cabecera del Inicio, con su nombre entero también en el teléfono —');
{
  // Desde 640 px, en las acciones; en el teléfono, en el renglón de la miga, y
  // bajo la casa si no caben los dos. Su descripción dice lo que el modo ofrece
  // hoy.
  for (const [ancho, letra, donde] of [[1400, '', 'acciones'], [640, '', 'acciones'], [560, '', 'al lado'], [390, '', 'debajo'], [320, '', 'debajo'], [390, MUY_GRANDE, 'debajo']]) {
    const page = await ir('Gestor', 'Votación', '/#/panel-gestor', { viewport: { width: ancho, height: 800 }, etiqueta: 'modo' });
    if (letra) await conLetra(page, letra);
    const m = await page.evaluate(() => {
      const visibles = [...document.querySelectorAll('app-cambio-de-modo button')].filter((b) => b.checkVisibility());
      const boton = visibles[0], miga = document.querySelector('main [data-miga]'), h1 = document.querySelector('main h1');
      if (!boton) return { n: 0 };
      const r = boton.getBoundingClientRect(), rm = miga.getBoundingClientRect(), rh = h1.getBoundingClientRect();
      const describe = boton.getAttribute('aria-describedby');
      return {
        n: visibles.length,
        visto: boton.innerText.trim(),
        sitio: r.top >= rh.bottom - 1 || r.bottom > rh.top + 1 ? 'acciones'
          : Math.abs((r.top + r.bottom) / 2 - (rm.top + rm.bottom) / 2) < 12 && r.left >= rm.right ? 'al lado'
          : r.top >= rm.bottom - 1 && r.bottom <= rh.top + 1 ? 'debajo' : 'en otro sitio',
        describe: describe ? document.getElementById(describe)?.textContent.trim() : '',
        sobra: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        aire: Math.round((rh.top - r.bottom) * 10) / 10
      };
    });
    const invitacion = invitacionAlModo(...await svc(page, (s) => [s.queOfreceElModo(), s.contribucionesVivas()]));
    const nombrado = await page.getByRole('button', { name: 'Cambiar al modo participación', exact: true }).count();
    const telefono = ancho < 640;
    // En el renglón de la miga, con aire para no rozar el título: los 4 px del
    // título y los 4 del suyo.
    ok(m.n === 1 && nombrado === 1 && m.visto === 'Cambiar al modo participación' && m.sitio === donde && m.sobra <= 0
       && (!telefono || m.aire >= 7.5),
       `a ${ancho} px${letra ? ' con la letra muy grande' : ''}, un solo botón, que se ve y se llama «${m.visto}» y va ${m.sitio === 'acciones' ? 'en las acciones de la cabecera' : m.sitio === 'al lado' ? 'en el renglón de la miga, a la derecha de la casa' : m.sitio === 'debajo' ? 'bajo la casa' : m.sitio}`
       + (telefono ? `, a ${m.aire} px del título` : '') + (m.sobra > 0 ? `; la página sobra ${m.sobra} px de lado` : ''));
    if (ancho === 1400) ok(m.describe && m.describe === invitacion, `  y lo describe lo que el modo ofrece hoy: «${m.describe}»`);
    if (ancho === 390 && !letra) {
      await page.getByRole('button', { name: 'Cambiar al modo participación' }).click(); await quieto(page);
      const vuelta = await page.getByRole('button', { name: 'Volver al modo Gestor', exact: true }).allInnerTexts();
      ok(await page.evaluate(() => location.hash) === '#/panel' && vuelta.map((t) => t.trim()).join() === 'Volver al modo Gestor',
         `  pulsado, lleva al Inicio de quien participa, que ofrece la vuelta, también entera: «${vuelta.join('», «') || '—'}»`);
    }
    await page.close();
  }
  // Con el mismo aire en el Inicio del Anfitrión, que comparte la cabecera.
  const page = await ir('Anfitrión', 'Votación', '/#/panel-anfitrion', { viewport: { width: 390, height: 800 }, etiqueta: 'modo' });
  const aire = await page.evaluate(() => {
    const boton = [...document.querySelectorAll('app-cambio-de-modo button')].find((x) => x.checkVisibility());
    return boton ? Math.round((document.querySelector('main h1').getBoundingClientRect().top - boton.getBoundingClientRect().bottom) * 10) / 10 : null;
  });
  ok(aire >= 7.5, `y en el Inicio del Anfitrión, a 390 px, el botón queda a ${aire} px del título`);
  await page.close();
}

console.log('\n— En el teléfono y tumbado, en las salas en que se firma, la miga y el título bajan —');
{
  // `compacto` (encabezado.component.ts): en pantallas pequeñas o bajas, el
  // título baja a `titulo-4` y la miga, a `micro`, pero se ve: es el comicio
  // en que se firma o se vota, y una casa puede celebrar varios a la vez. Se
  // compara con el escritorio, donde los dos van a su medida.
  for (const [fase, ruta, sala] of [['Votación', '/#/votar', 'de votación'], ['Publicación', '/#/publicar', 'de publicación']]) {
    const page = await ir('Participante', fase, null, { viewport: { width: 390, height: 844 }, etiqueta: 'miga compacta' });
    await activarCuenta(page);
    await page.goto(URL + ruta); await quieto(page);
    const medidas = [];
    for (const [ancho, alto] of [[390, 844], [844, 390], [1280, 900]]) {
      await alAncho(page, ancho, alto);
      medidas.push(await page.evaluate(() => {
        const miga = document.querySelector('main [data-miga]'), h1 = document.querySelector('main h1');
        const r = miga.getBoundingClientRect();
        return { vista: miga.checkVisibility() && r.width > 1 && r.height > 1, texto: miga.textContent.trim(),
                 miga: parseFloat(getComputedStyle(miga).fontSize), letra: parseFloat(getComputedStyle(h1).fontSize) };
      }));
    }
    await page.close();
    const [telefono, tumbado, escritorio] = medidas;
    ok([telefono, tumbado, escritorio].every((m) => m.vista && m.texto && m.texto === escritorio.texto)
       && telefono.miga < escritorio.miga && tumbado.miga < escritorio.miga && tumbado.letra < escritorio.letra && telefono.letra < escritorio.letra,
       `en la sala ${sala}, la miga «${escritorio.texto}» se ve a 390 × 844 y a 844 × 390, a ${tumbado.miga} px, con el título a ${tumbado.letra}; a 1280 × 900, a ${escritorio.miga} px, con el título a ${escritorio.letra}`);
  }
}

await fin();
