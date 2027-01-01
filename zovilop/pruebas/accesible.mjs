// Un auditor automático de accesibilidad no encuentra infracciones en ninguna
// pantalla.
//
// `legible` mira lo que ningún auditor ve (lo que se anuncia, lo quieto, los
// colores forzados); axe-core mira en todas las pantallas nombres accesibles,
// rótulos, papeles ARIA con sus hijos, identificadores repetidos, encabezados y
// puntos de referencia. Cero infracciones con sus reglas por defecto (WCAG A y AA
// y buenas prácticas) y con las que trae apagadas y miden un criterio A o AA; el
// fallo dice qué regla, cuántos elementos y el primero.
//
// De las apagadas quedan fuera las de AAA (el 7:1 lo pide `legible`), las
// retiradas y dos experimentales que marcan lo que no es falta:
// «p-as-heading» (el subtítulo de la portada es un párrafo) y
// «focus-order-semantics» (lo que se enfoca solo para enseñar su globo). La
// del rótulo en el nombre (2.5.3), que ya se aplica de fábrica, va con la
// excepción que escribe `nombres`: el botón que lleva dentro su nota se nombra
// con su rótulo, y la nota es su descripción, como las fases del acceso.
//
// El contraste lo mide también `legible`, de otra manera, en los dos temas.
// Aquí axe lo mide en claro: dos medidores que no comparten nada.
//
// Y al final, el filtro con que la sonda pasa las mismas reglas a mitad de
// paseo: no cuenta como pequeño lo que asoma bajo lo que flota, salvo si queda
// tapado siempre.
//
// Tarda varios minutos porque axe-core analiza entera cada pantalla de cada
// rol. Y dos secciones recorren muchas más a mano: Intro en cada formulario y el
// foco tras cada botón.
import { URL, AXE, infraccionesDeAxe, anillosRecortados, anilloSinContraste, conColores, abrirNavegador, entrar, quieto, asentado, desplegarCasa, transicionesAcabadas, hasta, svc, atrasarFirma, confirmarCalendario, activarCuenta, elegirOpcion, dosFotogramas, desplazamientoAcabado, ventana, ESPACIADO, tabularDesdeAntes, letraDeLaCasa, conLetra, alAncho, MUY_GRANDE, apagado, descripcionDe } from './comun.mjs';

const { ok, nuevaSesion, ir, fin } = await abrirNavegador({ width: 1280, height: 900 });

// Cada rol con sus pantallas, en una fase en que tengan algo que enseñar:
// Transparencia en Clasificación, con sus cinco documentos publicados; la sala
// de publicación, también en Publicación, con formulario. El editor y la barra
// de firma van más abajo, con lo que se abre al pulsar.
const CASOS = [
  [null, null, ['', 'login', 'manifiesto', 'metodologia']],
  ['Participante', 'Votación', ['panel', 'votar', 'mi-perfil', 'comunicacion', 'comunicacion#gestores', 'ayuda', 'manual/participante?buscar=olvido', 'manual/indice', 'manual/gestor', 'manual/anfitrion', 'manual/tecnico', 'manual/propietario', 'manual/participante']],
  ['Participante', 'Publicación', ['publicar']],
  ['Participante', 'Clasificación', ['publicar', 'auditoria#participantes', 'auditoria#contribuciones',
    'auditoria#comparaciones', 'auditoria#referentes', 'auditoria#administracion']],
  ['Gestor', 'Registro', ['panel-gestor', 'verificacion']],
  ['Anfitrión', 'Registro', ['panel-anfitrion', 'espacio', 'permisos']],
  ['Técnico', null, ['panel-tecnico', 'espacios']],
  ['Propietario', null, ['panel-propietario', 'servicio', 'permisos']]
];

// La pantalla alcanzada, sin consulta ni fragmento: la ruta de otro rol lleva al
// Inicio propio, y axe lo auditaría bajo el rótulo pedido. Y lo que una pantalla
// con formulario tiene que enseñar para auditar el formulario.
const destino = (u) => new globalThis.URL(u).hash.replace(/^#\/?/, '').split(/[?#]/)[0];
const FORMULARIO = {
  servicio: '#umbral-minimo',
  espacio: '#nombre-del-comicio',
  espacios: '#nombre-de-la-organizacion'
};
const enSuPantalla = async (page, ruta) => {
  const pedida = ruta.split(/[?#]/)[0];
  const llegada = destino(page.url());
  if (llegada !== pedida) return `la guardia lleva a /${llegada}`;
  if (FORMULARIO[pedida] && !(await page.locator(FORMULARIO[pedida]).count())) return `falta su formulario (${FORMULARIO[pedida]})`;
  return '';
};

// Lo que no ve ningún auditor: el anillo del foco, entero (`anillosRecortados`,
// en comun.mjs, que la sonda pasa con `--teclado`). Tras un tabulador (foco de
// teclado) se enfoca cada cosa y se mide su anillo.
const anillosTrasTabular = async (page) => {
  await page.keyboard.press('Tab');
  return page.evaluate(anillosRecortados);
};
// Y que se distinga de lo que tiene debajo, a 3:1 por algún lado (WCAG
// 1.4.11, `anilloSinContraste`).
const anillosSinContraste = async (page) => {
  await page.keyboard.press('Tab');
  return page.evaluate(anilloSinContraste, { todo: true });
};

// Lo que se pulsa con la letra menuda (12 px), que no se lee para actuar: la
// pintada, que llega también por una utilidad o por herencia; la del rótulo, la
// mayor de su texto, para que no cuente la nota que un botón lleve dentro. Se
// salvan las fichas de un número, que se leen por su cifra y su sitio; en el
// teléfono, el rótulo bajo el icono de la navegación y el rol junto a las
// iniciales, que la barra pone solo si cabe (`barra-aplicacion.component.ts`);
// el pie, que la portada cuenta entre sus rótulos (`diseno/portada.md`); y lo
// de la DEMO, en su color, que no es del servicio.
const mandosMenudos = (page) => page.evaluate(() => [...document.querySelectorAll('button, a[href], select, textarea, input:not([type="checkbox"], [type="radio"], [type="range"])')]
  .filter((e) => e.checkVisibility({ visibilityProperty: true }) && !e.closest('.ficha, .destino-inferior, button:has([data-rol-en-la-barra]), app-pie, .text-demo'))
  .flatMap((e) => {
    let letra = e.matches('select, textarea, input') ? parseFloat(getComputedStyle(e).fontSize) : 0;
    const paso = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
    for (let n = paso.nextNode(); n; n = paso.nextNode()) {
      if (n.data.trim() && !n.parentElement.closest('.sr-only') && n.parentElement.checkVisibility()) letra = Math.max(letra, parseFloat(getComputedStyle(n.parentElement).fontSize));
    }
    return letra && letra < 13 ? [`«${(e.textContent.trim() || e.getAttribute('aria-label') || e.tagName).replace(/\s+/g, ' ').slice(0, 40)}», ${letra} px`] : [];
  }));

// Lo que nombra «aria-controls» y no está en la página: el lector de pantalla
// que salta del botón a su panel no encuentra nada.
const referenciasRotas = (page) => page.evaluate(() => [...document.querySelectorAll('[aria-controls]')]
  .flatMap((e) => e.getAttribute('aria-controls').split(/\s+/).filter((id) => id && !document.getElementById(id))
    .map((id) => `«${(e.getAttribute('aria-label') || e.textContent).replace(/\s+/g, ' ').trim()}» → #${id}`)));

// Las tablas que no dicen cuál son, o lo dicen como otra: el lector de pantalla
// salta de una a otra por su nombre. A la de una figura la nombra su pie.
const tablasSinNombre = (page) => page.evaluate(() => {
  const vistos = new Set();
  return [...document.querySelectorAll('table')].filter((t) => !t.closest('figure:has(figcaption)')).flatMap((t) => {
    const nombre = (t.getAttribute('aria-label') ?? document.getElementById(t.getAttribute('aria-labelledby'))?.textContent ?? '').trim();
    const bien = nombre && !vistos.has(nombre);
    vistos.add(nombre);
    return bien ? [] : [`«${nombre}», con «${t.querySelector('tbody').textContent.replace(/\s+/g, ' ').trim().slice(0, 40)}»`];
  });
});

// Y las filas que no dicen de quién son: sin una celda que las encabece, al
// bajar por una columna se oye la cifra o el estado, y no de qué. Las de una
// sola celda, a lo ancho de la tabla, no son de nadie.
const filasSinCabecera = (page) => page.evaluate(() => [...document.querySelectorAll('tbody tr:not(:has(> td[colspan]), :has(> [role="rowheader"]))')]
  .map((f) => `«${f.textContent.replace(/\s+/g, ' ').trim().slice(0, 40)}»`));

const auditar = async (page, que, ruta) => {
  // Antes de auditar, que se esté donde dice el rótulo.
  const fuera = ruta === undefined ? '' : await enSuPantalla(page, ruta);
  if (fuera) { ok(false, `${que}: ${fuera}, y se auditaría otra cosa`); return; }
  // Un fundido de entrada a medias se mediría con poco contraste.
  await transicionesAcabadas(page);
  await page.addScriptTag({ content: AXE });
  // Las reglas y la excepción del rótulo con su nota, las de la sonda:
  // `infraccionesDeAxe`, en comun.mjs.
  const infracciones = (await page.evaluate(infraccionesDeAxe))
    .map(v => `${v.id} (${v.impacto}, ${v.nodos.length}): ${v.nodos[0].donde}`);
  // Y una que axe no tiene: ningún globo de pista vacío.
  const mudas = await page.evaluate(() => [...document.querySelectorAll('.pista')]
    .filter(e => !e.getAttribute('data-pista')?.trim()).map(e => e.textContent.trim() || e.tagName.toLowerCase()));
  if (mudas.length) infracciones.push(`pista-sin-texto (${mudas.length}): «${mudas[0]}»`);
  // Ni una que axe deja pasar: el botón que nombra con «aria-controls» un panel
  // que no está en la página, si se dice cerrado.
  const rotas = await referenciasRotas(page);
  if (rotas.length) infracciones.push(`aria-controls-roto (${rotas.length}): ${rotas[0]}`);
  const sinNombre = await tablasSinNombre(page);
  if (sinNombre.length) infracciones.push(`tabla-sin-nombre (${sinNombre.length}): ${sinNombre[0]}`);
  const sinCabecera = await filasSinCabecera(page);
  if (sinCabecera.length) infracciones.push(`fila-sin-cabecera (${sinCabecera.length}): ${sinCabecera[0]}`);
  const menudos = await mandosMenudos(page);
  if (menudos.length) infracciones.push(`mando-menudo (${menudos.length}): ${menudos[0]}`);
  const recortados = await anillosTrasTabular(page);
  if (recortados.length) infracciones.push(`anillo-recortado (${recortados.length}): ${recortados[0]}`);
  const apagados = await anillosSinContraste(page);
  if (apagados.length) infracciones.push(`anillo-sin-contraste (${apagados.length}): ${apagados[0]}`);
  ok(infracciones.length === 0, `${que}: sin infracciones` + (infracciones.length ? ' — ' + infracciones.join('; ') : ''));
};

// Cada pantalla, en el escritorio y a 390 px, el ancho de un teléfono
// corriente: lo que solo se pinta ahí (las tablas en fichas, lo plegado tras su
// botón, la barra de abajo) pasa lo mismo. En el escritorio se mira además el
// anillo con otro tema y más contraste, que cambian su acento y los fondos: uno
// que se lee en claro puede perderse sobre una caja del oscuro.
const MEDIOS = [['en el oscuro', { colorScheme: 'dark' }], ['con más contraste', { contrast: 'more' }],
  ['en el oscuro con más contraste', { colorScheme: 'dark', contrast: 'more' }]];
const DE_FABRICA = { colorScheme: 'light', contrast: 'no-preference' };
const apagadosEn = new Map(MEDIOS.map(([como]) => [como, []]));
let vistas = 0;
for (const cuando of ['', ' a 390 px']) for (const [rol, fase, rutas] of CASOS) {
  console.log(`\n— ${rol ?? 'Sin sesión'}${fase ? ' en ' + fase : ''}${cuando && ',' + cuando} —`);
  const page = await nuevaSesion(cuando ? { viewport: { width: 390, height: 844 } } : {});
  if (rol) await entrar(page, rol, fase);
  for (const ruta of rutas) {
    await page.goto(URL + '/#/' + ruta); await quieto(page);
    await auditar(page, '/' + ruta + cuando, ruta);
    if (cuando) continue;
    vistas++;
    for (const [como, medios] of MEDIOS) {
      await page.emulateMedia({ ...DE_FABRICA, ...medios });
      const puesto = await hasta(page, (oscuro) => document.documentElement.classList.contains('dark') === oscuro, medios.colorScheme === 'dark');
      await transicionesAcabadas(page);
      apagadosEn.get(como).push(...(puesto ? await anillosSinContraste(page) : ['no se pone']).map((m) => `/${ruta}: ${m}`));
    }
    await page.emulateMedia(DE_FABRICA);
  }
  await page.close();
}
console.log('\n— El anillo del foco se distingue de lo que tiene debajo también en el oscuro y con más contraste —');
for (const [como, malos] of apagadosEn) {
  ok(vistas > 30 && malos.length === 0, `${como}, en las ${vistas} pantallas, el anillo de cada cosa enfocable se distingue de lo que tiene debajo`
     + (malos.length ? ` — ${malos.length}: ${malos.slice(0, 3).join('; ')}` : ''));
}
// Y que la letra menuda se caza también heredada, y no en el pie.
{
  const page = await nuevaSesion();
  await page.goto(URL + '/#/'); await quieto(page);
  await page.evaluate(() => document.querySelector('main').append(Object.assign(document.createElement('div'),
    { className: 'text-micro', innerHTML: '<button type="button">Cebo</button>' })));
  const cazados = await mandosMenudos(page);
  ok(cazados.length === 1 && cazados[0].startsWith('«Cebo»'),
     `lo pulsable en la letra menuda se caza también heredada, y no en el pie: ${cazados.join('; ') || 'nada'}`);
  await page.close();
}

// El parte del Técnico con una casa que pide atención y tiene Anfitrión, como
// la que acaba de desplegar (nace con el suyo sin activar): su enlace para
// escribirle, que no sale en la siembra, se nombra empezando por lo que se lee
// (WCAG 2.5.3), y la pantalla pasa axe con él.
console.log('\n— El parte del Técnico, con una casa recién desplegada —');
{
  const page = await ir('Técnico', null, '/#/espacios');
  await desplegarCasa(page, 'Cooperativa La Espiga', 'Nuria Cabo');
  await page.goto(URL + '/#/panel-tecnico'); await quieto(page);
  const enlaces = await page.locator('app-inicio-tecnico [data-escribir-al-anfitrion]').evaluateAll((es) =>
    es.map((e) => ({ dice: e.textContent.replace(/\s+/g, ' ').trim(), nombre: e.getAttribute('aria-label') ?? '' })));
  const mal = enlaces.filter((e) => !e.nombre.startsWith(e.dice));
  ok(enlaces.length > 0 && mal.length === 0,
     `${enlaces.length === 1 ? 'el enlace «Escribir al Anfitrión» empieza' : `los ${enlaces.length} enlaces «Escribir al Anfitrión» empiezan`} su nombre por lo que se lee${mal.length ? `; no: «${mal[0].nombre}»` : `: «${enlaces[0]?.nombre}»`}`);
  await auditar(page, '/panel-tecnico, con una casa que pide atención', 'panel-tecnico');
  await page.close();
}

// Referentes de un comicio que concluye sin clasificación: el de la Coral que
// está en la Verificación, llevado hasta su cierre, llega sin contribuciones.
// Sin Referentes, el método sigue ahí, con su título: tras el de la pantalla,
// el h2 de «Cómo se hace», y después el h3 del verificador, que cuelga de él.
console.log('\n— Referentes sin clasificación, con los títulos en su orden —');
{
  const page = await ir('Participante', 'Verificación');
  await svc(page, (s) => s.viajarDias(s.diasHastaQueConcluyan().find((c) => c.id === s.comicioActivo())?.dias ?? 0));
  await page.goto(URL + '/#/auditoria#referentes'); await quieto(page);
  const d = await page.evaluate(() => ({
    titulos: [...document.querySelectorAll('main h1, main h2, main h3')].filter((h) => h.checkVisibility()).map((h) => `${h.tagName} ${h.textContent.replace(/\s+/g, ' ').trim()}`),
    sinClasificacion: !!document.querySelector('app-referentes [data-metodo-sin-clasificacion]')
  }));
  const niveles = d.titulos.map((t) => Number(t[1]));
  ok(d.sinClasificacion && niveles.every((n, i) => i === 0 || n <= niveles[i - 1] + 1),
     `concluye sin clasificación, y ningún título salta un nivel: ${d.titulos.join(' · ')}`);
  await auditar(page, '/auditoria#referentes, sin clasificación', 'auditoria');
  await page.close();
}

// El acceso con un rol elegido: sus cinco fases, cada una con su nota.
console.log('\n— El acceso, con un rol elegido —');
{
  const page = await nuevaSesion();
  await page.getByRole('button', { name: /^Participante/ }).click();
  await page.getByRole('button', { name: /^Registro$/ }).waitFor(); await asentado(page, 300);
  await auditar(page, '/login con un rol elegido');
  await page.close();
}

// La portada cambia al jugar su duelo: el botón pulsado, el reloj que se
// anuncia, y destapadas las firmas, «Repetir el duelo» y el renglón del voto
// bajo el par. Se audita también así, no solo al llegar.
console.log('\n— La portada, con su duelo jugado —');
{
  const page = await nuevaSesion({ reloj: true });
  await page.goto(URL + '/#/'); await quieto(page);
  await page.locator('main [data-texto-del-voto]').first().click(); await asentado(page, 300);
  await auditar(page, '/ con una elegida', '');
  await page.clock.runFor(5000); await asentado(page, 300);
  await auditar(page, '/ con las firmas destapadas', '');
  await page.close();
}

// Un <label> sin «for» ni campo dentro no nombra nada: pulsarlo no enfoca. axe
// no lo cuenta si el campo tiene otro nombre. Los rótulos de dos campos (mínimo
// y máximo) nombran su grupo.
console.log('\n— Cada rótulo señala su campo, y pulsarlo lo enfoca —');
{
  const sueltos = (page) => page.evaluate(() => [...document.querySelectorAll('label')]
    .filter(l => !l.control).map(l => l.textContent.trim()));
  // Pulsar un rótulo enfoca su campo sin tocar el DOM: `asentado` agotaría su
  // techo, y basta con dejar pasar el fotograma.
  const alPulsar = async (page, rotulo) => {
    await page.locator('label').filter({ hasText: rotulo }).first().click(); await dosFotogramas(page);
    return page.evaluate(() => document.activeElement?.id || document.activeElement?.tagName);
  };
  const page = await nuevaSesion();
  await page.getByRole('button', { name: /^Participante/ }).click();
  await page.getByRole('button', { name: /^Registro$/ }).click(); await asentado(page, 300);
  ok(await alPulsar(page, /^Clave de alta$/) === 'clave-de-alta', 'en el alta, «Clave de alta» enfoca su campo');
  await page.locator('[data-escribir-clave]').click(); await asentado(page, 300);
  ok(await alPulsar(page, /^Vínculo$/) === 'vinculo-de-alta', 'y «Vínculo», el suyo');
  ok(await page.getByRole('textbox', { name: 'Vínculo', exact: true }).count() === 1 && await page.getByRole('textbox', { name: 'Clave de alta' }).count() === 1,
     'que se llaman como su rótulo, no como su ejemplo');
  ok((await sueltos(page)).length === 0, `ningún rótulo del alta queda suelto ${JSON.stringify(await sueltos(page))}`);
  await page.close();

  const anfitrion = await ir('Anfitrión', 'Registro', '/#/espacio');
  ok(await alPulsar(anfitrion, /^Nombre del comicio$/) === 'nombre-del-comicio', 'el nombre del comicio tiene rótulo a la vista, y lo enfoca');
  ok(await alPulsar(anfitrion, /^Extensión$/) === 'maximo-de-caracteres', 'y «Extensión», el de los caracteres de cada contribución');
  ok((await sueltos(anfitrion)).length === 0, `en la configuración, ninguno suelto ${JSON.stringify(await sueltos(anfitrion))}`);
  await anfitrion.getByRole('button', { name: /^Preparar una convocatoria$/ }).click(); await asentado(anfitrion, 300);
  ok(await alPulsar(anfitrion, /^Nombre del nuevo comicio$/) === 'nombre-del-nuevo-comicio'
     && await anfitrion.getByRole('textbox', { name: 'Nombre del nuevo comicio', exact: true }).count() === 1,
     'y al convocar otro, el nombre del nuevo tiene rótulo a la vista, y lo enfoca');
  ok((await sueltos(anfitrion)).length === 0, `ninguno suelto en la convocatoria ${JSON.stringify(await sueltos(anfitrion))}`);
  await anfitrion.close();

  const tecnico = await ir('Técnico', null, '/#/espacios');
  ok(await alPulsar(tecnico, /^Organización$/) === 'nombre-de-la-organizacion', 'al desplegar, «Organización» enfoca su campo');
  ok((await sueltos(tecnico)).length === 0, `ninguno suelto al desplegar ${JSON.stringify(await sueltos(tecnico))}`);
  await tecnico.close();

  const direccion = await ir('Propietario', null, '/#/servicio');
  ok(await alPulsar(direccion, /^Umbral de participación$/) === 'umbral-minimo', 'en el marco, «Umbral de participación» enfoca el suyo');
  ok(await direccion.getByRole('group', { name: 'Ratio de votos', exact: true }).getByRole('spinbutton').count() === 2
     && await direccion.getByRole('group', { name: 'Extensión', exact: true }).getByRole('spinbutton').count() === 2,
     'y los de mínimo y máximo nombran el grupo de sus dos campos');
  ok((await sueltos(direccion)).length === 0, `ninguno suelto en el marco ${JSON.stringify(await sueltos(direccion))}`);
  await direccion.close();
}

// Intro en un campo de una línea envía su formulario: pulsa el botón que envía,
// y si está apagado, nada. Vale también en el alta, al renombrar la casa,
// convocar, desplegar o pedir la firma. En el alta, la clave lleva al vínculo,
// que aparece con ella. En el texto de una contribución, Intro no hace nada:
// ni parte el renglón ni envía.
// En el teléfono, la tecla de buscar baja el teclado.
console.log('\n— Intro hace lo que el botón de su formulario, y nada si está apagado —');
{
  const enfocado = (page) => page.evaluate(() => {
    const e = document.activeElement;
    if (e?.hasAttribute('data-preparar-convocatoria')) return 'preparar';
    if (e?.hasAttribute('data-acceder')) return 'acceder';
    return e?.id || e?.getAttribute('role') || e?.tagName;
  });
  const alta = await nuevaSesion();
  await alta.getByRole('button', { name: /^Participante/ }).click();
  await alta.getByRole('button', { name: /^Registro$/ }).click(); await asentado(alta, 300);
  const clave = alta.locator('#clave-de-alta');
  ok(await clave.evaluate(e => [e.getAttribute('autocapitalize'), e.getAttribute('autocorrect'), e.getAttribute('enterkeyhint')].join()) === 'characters,off,next',
     'la clave de alta se teclea en mayúsculas y sin corrector, y la tecla Intro del teléfono dice que sigue');
  const puerta = alta.url();
  const esperada = (await alta.locator('main').innerText()).match(/En esta DEMO, es\s+(\S+)\./)?.[1] ?? '';
  await clave.fill(esperada.slice(0, 3));
  await clave.press('Enter'); await ventana(alta, 300, 'con la clave a medias, Intro no hace nada');
  ok(esperada.length > 3 && alta.url() === puerta && await enfocado(alta) === 'clave-de-alta' && !(await alta.getByText(/No se ha podido crear/).count()),
     '  con la clave a medias, Intro no hace nada: ni cuenta ni aviso');
  await clave.fill(esperada); await asentado(alta, 300);
  await clave.press('Enter'); await ventana(alta, 300, 'con la clave buena, Intro lleva al vínculo sin dar de alta');
  ok(alta.url() === puerta && await enfocado(alta) === 'vinculo-de-alta', '  con la buena, lleva al vínculo, sin dar de alta aún');
  await alta.locator('#vinculo-de-alta').fill('Coro');
  await alta.locator('#vinculo-de-alta').press('Enter');
  ok(await hasta(alta, () => location.hash.startsWith('#/panel'))
     && await svc(alta, (s) => s.censoDeLaCasa().find(u => u.nombre === s.miNombre())?.vinculoDeclarado) === 'Coro',
     '  y en el vínculo, da de alta, con el vínculo escrito');
  await alta.close();

  const casa = await ir('Anfitrión', 'Registro', '/#/espacio');
  const nombre = casa.locator('#nombre-de-la-casa');
  const llamada = await svc(casa, (s) => s.nombreDeLaCasa());
  const deLaCasa = async () => (await casa.locator('[data-resultado="casa"]').innerText()).trim();
  const actas = () => svc(casa, (s) => s.registro().length), partida = await actas();
  await nombre.press('Enter'); await asentado(casa, 300);
  ok(await deLaCasa() === 'Nada que renombrar: la organización ya se llama así, y no se firma ninguna acta.' && await actas() === partida,
     `en la casa, Intro en su nombre sin cambiarlo lo dice, y no firma nada: «${await deLaCasa()}»`);
  await nombre.fill(llamada + ' Renovado');
  await nombre.press('Enter'); await asentado(casa, 300);
  ok(await svc(casa, (s) => s.nombreDeLaCasa()) === llamada + ' Renovado' && await enfocado(casa) === 'nombre-de-la-casa',
     '  y con otro, la renombra, y el foco sigue en el campo');
  // «Renombrar» solo se apaga sin nombre o con uno que no vale, y dice debajo
  // qué revisar.
  const renombrar = casa.locator('form:has(#nombre-de-la-casa) button[type="submit"]');
  await nombre.fill(''); await asentado(casa, 300);
  const sinNombre = await descripcionDe(renombrar);
  ok(await apagado(renombrar) && sinNombre === 'Para renombrar, falta el nombre.', `  sin nombre, «Renombrar» se apaga y dice por qué: «${sinNombre}»`);
  await nombre.fill(llamada + ' Otra vez');
  const encendido = !(await apagado(renombrar));
  await renombrar.focus(); await casa.keyboard.press('Enter'); await asentado(casa, 300);
  ok(encendido && await svc(casa, (s) => s.nombreDeLaCasa()) === llamada + ' Otra vez'
     && await renombrar.evaluate((b) => b === document.activeElement),
     '  y con «Renombrar», que se enciende al escribir, la renombra, y el botón conserva el foco');
  await renombrar.press('Enter'); await asentado(casa, 300);
  ok(await svc(casa, (s) => s.nombreDeLaCasa()) === llamada + ' Otra vez' && await renombrar.evaluate((b) => b === document.activeElement)
     && /^Nada que renombrar/.test(await deLaCasa()),
     `  y pulsado otra vez, dice que no hay nada que renombrar: «${await deLaCasa()}»`);
  // Repetido, rehace su párrafo: con el mismo, el lector de pantalla callaría.
  await casa.locator('[data-resultado="casa"] p').evaluate((p) => { p.dataset.visto = ''; });
  await renombrar.press('Enter'); await asentado(casa, 300);
  ok(await casa.locator('[data-resultado="casa"] p:not([data-visto])').count() === 1 && /^Nada que renombrar/.test(await deLaCasa()),
     `  y cada vez que se pulsa, se vuelve a decir: «${await deLaCasa()}»`);
  const comicios = () => svc(casa, (s) => s.comiciosDeLaCasa().length);
  const antes = await comicios();
  await casa.getByRole('button', { name: /^Preparar una convocatoria$/ }).click(); await asentado(casa, 300);
  await casa.locator('#nombre-del-nuevo-comicio').fill('Comisión de material');
  await casa.locator('#nombre-del-nuevo-comicio').press('Enter'); await asentado(casa, 300);
  ok(await comicios() === antes && await enfocado(casa) === 'nombre-del-nuevo-comicio', '  Intro en el nombre del comicio que se convoca no convoca sin el calendario confirmado');
  await confirmarCalendario(casa);
  await casa.locator('#nombre-del-nuevo-comicio').press('Enter'); await asentado(casa, 400);
  ok(await comicios() === antes + 1 && await enfocado(casa) === 'preparar', '  y con él, convoca, y el foco vuelve a «Preparar una convocatoria»');
  await casa.close();

  const tecnico = await ir('Técnico', null, '/#/espacios');
  const espacios = () => svc(tecnico, (s) => s.comiciosDelServicio().length);
  const habia = await espacios();
  const anfitrion = tecnico.locator('#anfitrion-de-la-casa');
  ok(await anfitrion.getAttribute('autocomplete') === 'off', 'al desplegar, el Anfitrión no se autocompleta con el nombre de quien despliega');
  ok(await tecnico.getByLabel('Zona horaria', { exact: true }).getAttribute('autocorrect') === 'off', '  ni el corrector del teléfono toca la zona horaria');
  await tecnico.locator('#nombre-de-la-organizacion').fill('Orfeón del Ensayo');
  await anfitrion.fill('Ana Pérez Ruiz');
  await anfitrion.press('Enter'); await asentado(tecnico, 300);
  ok(await espacios() === habia, '  Intro no crea el espacio sin el calendario confirmado');
  await confirmarCalendario(tecnico);
  await anfitrion.press('Enter'); await asentado(tecnico, 400);
  ok(await espacios() === habia + 1 && await enfocado(tecnico) === 'acceder', '  y con él, lo crea, y el foco pasa a su «Visitar»');
  await tecnico.close();

  const sala = await ir('Participante', 'Publicación', '/#/publicar');
  await svc(sala, (s) => s.activarConCodigo('123456') === 'ok');
  await quieto(sala);
  const texto = sala.locator('#contenido-contribucion'), firma = sala.locator('#firma-contribucion');
  const barra = () => sala.locator('[role="slider"]').getAttribute('aria-label').catch(() => '');
  await texto.fill('Propongo ensayar a capela una vez al mes: afina el oído del grupo entero.');
  await firma.press('Enter'); await asentado(sala, 300);
  ok(!(await barra()) && await enfocado(sala) === 'firma-contribucion', 'en la sala de publicación, Intro en la firma vacía no abre nada');
  await firma.fill(await svc(sala, (s) => s.miNombre()));
  await atrasarFirma(sala);
  await firma.press('Enter'); await asentado(sala, 300);
  ok((await barra())?.startsWith('Firmar públicamente') && await enfocado(sala) === 'slider', '  con la firma buena, abre la barra de firmar, como el botón, y el foco pasa a ella');
  await sala.keyboard.press('Escape'); await asentado(sala, 300);
  await texto.focus(); await sala.keyboard.press('End');
  const largo = (await texto.inputValue()).length;
  await sala.keyboard.press('Enter'); await ventana(sala, 300, 'Intro en el texto no parte el renglón ni abre la barra');
  ok((await texto.inputValue()).length === largo && !(await barra()), '  en el texto, Intro no parte el renglón ni abre la barra');
  await firma.press('Enter'); await asentado(sala, 300);
  await sala.keyboard.press('End');
  ok(await hasta(sala, () => !!document.querySelector('[data-acuse]')), '  firmada con la barra');
  await sala.locator('[data-acto="retirar"]').focus(); await sala.keyboard.press('Enter'); await asentado(sala, 300);
  // Con la barra puesta no está el botón de firmar, e Intro en la firma no
  // envía nada.
  await firma.focus(); await firma.press('Enter'); await ventana(sala, 300, 'con la barra de retirar abierta, Intro en la firma la deja estar');
  ok((await barra())?.startsWith('Retirar'), '  y con la barra de retirar abierta y nada que firmar, Intro en la firma la deja estar');
  await sala.close();

  for (const tactil of [false, true]) {
    const page = await ir('Gestor', 'Registro', '/#/verificacion', tactil ? { viewport: { width: 390, height: 844 }, tactil } : {});
    const campo = page.locator('app-buscador input[type="search"]').first();
    await campo.fill('a');
    await campo.press('Enter'); await asentado(page, 200);
    const sigue = await campo.evaluate(e => e === document.activeElement);
    ok(tactil ? !sigue : sigue, tactil
      ? '  en el teléfono, la tecla de buscar baja el teclado: el buscador suelta el foco'
      : 'Intro en un buscador deja el foco en él, a seguir escribiendo');
    await page.close();
  }
}

// El campo que no vale se ve, no solo se oye: su borde va en el rojo del
// peligro, el doble de grueso por dentro, a 3:1 de su fondo (WCAG 1.4.11), en
// todos los temas y estados. Arreglado vuelve a su gris, y nunca cambia de
// medida.
console.log('\n— El campo que no vale se ve, no solo se oye —');
{
  // Lo que se ve de cada campo, con los colores del juego común: cada lado del
  // borde, grosor, sombra interior, contorno, medida y contraste con el fondo.
  // Y los colores del peligro, del gris y del mensaje, sin el alfa.
  const VISTA = conColores(({ rgba, razon }, [ids, mensaje]) => {
    const rgb = (color) => rgba(color).slice(0, 3).join();
    const raiz = getComputedStyle(document.documentElement);
    return {
      peligro: rgb(raiz.getPropertyValue('--color-peligro').trim()),
      gris: rgb(raiz.getPropertyValue('--color-borde-control').trim()),
      mensaje: mensaje ? rgb(getComputedStyle(document.getElementById(mensaje)).color) : null,
      campos: Object.fromEntries(ids.map((id) => {
        const e = document.getElementById(id), s = getComputedStyle(e), r = e.getBoundingClientRect();
        const lados = ['Top', 'Right', 'Bottom', 'Left'];
        const colores = [...new Set(lados.map((l) => rgb(s[`border${l}Color`])))];
        const sombra = s.boxShadow.match(/^(.+\))\s+(\S.*)$/);
        return [id, {
          invalido: e.getAttribute('aria-invalid') === 'true',
          borde: colores.join(' | '),
          grosor: [...new Set(lados.map((l) => s[`border${l}Width`]))].join(' | '),
          sombra: sombra ? `${sombra[2]} ${rgb(sombra[1])}` : s.boxShadow,
          contorno: s.outlineStyle === 'none' ? 'none' : `${s.outlineStyle} ${s.outlineWidth} ${s.outlineOffset}`,
          medida: [r.width, r.height].map((v) => v.toFixed(2)).join(' × '),
          contraste: +razon(rgba(s.borderTopColor), rgba(s.backgroundColor)).toFixed(2)
        }];
      }))
    };
  });
  // El fondo de la flecha de una cifra con el ratón encima, recortado por
  // `background-clip`, y su distancia al canto por arriba, abajo y derecha.
  const HUNDIDA = ([id, cual]) => {
    const campo = document.getElementById(id), paso = campo.closest('app-cifra').querySelector(`[data-paso="${cual}"]`);
    const s = getComputedStyle(paso), r = paso.getBoundingClientRect(), c = campo.getBoundingClientRect();
    const hasta = ['border-box', 'padding-box', 'content-box'].indexOf(s.backgroundClip);
    const dentro = (l) => (hasta >= 1 ? parseFloat(s[`border${l}Width`]) : 0) + (hasta >= 2 ? parseFloat(s[`padding${l}`]) : 0);
    return {
      fondo: s.backgroundColor,
      arriba: r.top + dentro('Top') - c.top, abajo: c.bottom - (r.bottom - dentro('Bottom')), derecha: c.right - (r.right - dentro('Right'))
    };
  };
  // Ya pintado: `entrada` lleva transición, y a mitad el borde no es gris ni
  // rojo. Sin el foco, que se mira aparte, ni el puntero, que entinta el borde
  // del campo que tiene debajo (lo mira `encima`): tras entrar se queda donde
  // estaba el último botón pulsado.
  const ver = async (page, ids, mensaje) => {
    await page.mouse.move(0, 0);
    await page.evaluate(() => document.activeElement?.blur());
    await hasta(page, (ids) => ids.every((id) => !document.getElementById(id).getAnimations().length), ids);
    return page.evaluate(VISTA, [ids, mensaje]);
  };
  const rojo = (v, id) => v.campos[id].borde === v.peligro && v.campos[id].grosor === '1px'
    && v.campos[id].sombra === `0px 0px 0px 1px inset ${v.peligro}`;
  const gris = (v, id) => v.campos[id].borde === v.gris && v.campos[id].sombra === 'none' && v.campos[id].contorno === 'none';
  const como = (v, ids) => ids.map((id) => `${id}: ${v.campos[id].borde}, ${v.campos[id].grosor}, ${v.campos[id].sombra}, ${v.campos[id].contorno}`).join('; ');
  const crecidos = (a, z, ids) => ids.filter((id) => a.campos[id].medida !== z.campos[id].medida);

  const MARCO = ['votos-minimo', 'votos-maximo', 'caracteres-minimo', 'caracteres-maximo', 'umbral-minimo', 'precio-maximo'];
  for (const tema of ['light', 'dark']) {
    const page = await nuevaSesion();
    await page.emulateMedia({ colorScheme: tema });
    await entrar(page, 'Propietario');
    await page.goto(URL + '/#/servicio'); await quieto(page);
    const umbral = await page.locator('#umbral-minimo').inputValue(), votos = await page.locator('#votos-minimo').inputValue();
    const antes = await ver(page, MARCO);
    ok(MARCO.every((id) => !antes.campos[id].invalido && gris(antes, id)),
       `${tema === 'dark' ? 'en la tinta' : 'en claro'}, en el marco del servicio, los seis campos valen y van en el gris de los campos${MARCO.every((id) => gris(antes, id)) ? '' : ' — ' + como(antes, MARCO)}`);
    await page.locator('#umbral-minimo').fill('150');
    await page.locator('#votos-minimo').fill('40');
    // El rojo de una cifra espera a que se salga de ella: a medio escribir
    // aún no está escrita.
    await page.locator('#votos-minimo').blur();
    await hasta(page, () => document.querySelectorAll('[aria-invalid="true"]').length === 3);
    const mal = await ver(page, MARCO, 'error-votos');
    const malos = MARCO.filter((id) => mal.campos[id].invalido), buenos = MARCO.filter((id) => !mal.campos[id].invalido);
    ok(malos.join() === 'votos-minimo,votos-maximo,umbral-minimo' && malos.every((id) => rojo(mal, id)) && mal.mensaje === mal.peligro,
       `  con el umbral en 150 y el mínimo de votos por encima del máximo, los tres que no valen llevan el borde en el rojo de su mensaje, y el doble de grueso por dentro${malos.every((id) => rojo(mal, id)) ? '' : ' — ' + como(mal, malos)}`);
    const flojos = malos.filter((id) => mal.campos[id].contraste < 3);
    ok(flojos.length === 0, `  que se distingue de su fondo a ${Math.min(...malos.map((id) => mal.campos[id].contraste))}:1, y pide 3:1${flojos.length ? ' — no llegan: ' + flojos.join(', ') : ''}`);
    ok(buenos.length === 3 && buenos.every((id) => gris(mal, id)), `  los que valen, a su lado, siguen en su gris${buenos.every((id) => gris(mal, id)) ? '' : ' — ' + como(mal, buenos)}`);
    ok(crecidos(antes, mal, MARCO).length === 0, `  y ninguno cambia de medida, ni el que no vale ni los de al lado: nada se mueve${crecidos(antes, mal, MARCO).length ? ' — cambian ' + crecidos(antes, mal, MARCO).join(', ') : ''}`);

    // Con el foco dentro: el anillo por fuera y el rojo por dentro.
    await page.locator('#votos-maximo').focus();
    await hasta(page, () => !document.getElementById('votos-maximo').getAnimations().length);
    const foco = await page.evaluate(VISTA, [['votos-maximo']]);
    const conAnillo = rojo(foco, 'votos-maximo') && foco.campos['votos-maximo'].contorno === 'solid 2px 2px';
    ok(conAnillo, `  con el foco dentro, el anillo va por fuera y el rojo se queda${conAnillo ? '' : ' — ' + como(foco, ['votos-maximo'])}`);

    // Con la flecha de la cifra hundida, el segundo píxel del rojo sigue a la
    // vista: lo hundido se queda a dos del canto.
    for (const cual of ['subir', 'bajar']) {
      await page.locator(`app-cifra:has(#umbral-minimo) [data-paso="${cual}"]`).hover();
      await hasta(page, (id) => ![...document.getElementById(id).closest('app-cifra').querySelectorAll('[data-paso]')].some((p) => p.getAnimations().length), 'umbral-minimo');
      const h = await page.evaluate(HUNDIDA, ['umbral-minimo', cual]);
      const canto = cual === 'subir' ? h.arriba : h.abajo;
      ok(h.fondo !== 'rgba(0, 0, 0, 0)' && canto >= 2 - 0.01 && h.derecha >= 2 - 0.01,
         `  y con el ratón encima de la flecha de ${cual}, lo hundido no tapa el rojo: queda a ${+canto.toFixed(2)} px del canto de ${cual === 'subir' ? 'arriba' : 'abajo'} y a ${+h.derecha.toFixed(2)} del de la derecha`);
    }
    await page.mouse.move(0, 0);

    // En colores forzados, sin sombras: el contorno por dentro en el color del
    // sistema y, con el foco, el anillo sin tapar. Las flechas de la cifra se
    // separan del canto con relleno: un borde, aun transparente, se pintaría.
    if (tema === 'light') {
      await page.emulateMedia({ forcedColors: 'active' });
      const forzado = await ver(page, MARCO);
      ok(malos.every((id) => forzado.campos[id].contorno === 'solid 1px -2px') && buenos.every((id) => forzado.campos[id].contorno === 'none'),
         `  en colores forzados, el que no vale lleva el contorno por dentro, y el que vale no — ${MARCO.map((id) => `${id}: ${forzado.campos[id].contorno}`).join('; ')}`);
      await page.locator('#votos-maximo').focus();
      const anillo = (await page.evaluate(VISTA, [['votos-maximo']])).campos['votos-maximo'].contorno;
      ok(anillo === 'solid 2px 2px', `  y con el foco, el contorno es el anillo, por fuera: lo que no vale no lo tapa (${anillo})`);
      const enmarcadas = await page.evaluate(() => [...document.querySelectorAll('[data-paso]')]
        .filter((p) => ['Top', 'Right', 'Bottom', 'Left'].some((l) => getComputedStyle(p)[`border${l}Width`] !== '0px')).length);
      ok(enmarcadas === 0, `  ni las flechas de las cifras se enmarcan${enmarcadas ? `: ${enmarcadas} llevan borde` : ''}`);
      await page.emulateMedia({ forcedColors: 'none' });
    }

    await page.locator('#umbral-minimo').fill(umbral);
    await page.locator('#votos-minimo').fill(votos);
    await hasta(page, () => !document.querySelector('[aria-invalid="true"]'));
    const bien = await ver(page, MARCO);
    ok(MARCO.every((id) => !bien.campos[id].invalido && gris(bien, id)) && crecidos(antes, bien, MARCO).length === 0,
       `  y arreglados, vuelven a su gris, a su medida${MARCO.every((id) => gris(bien, id)) ? '' : ' — ' + como(bien, MARCO)}`);
    await page.close();
  }

  // En la configuración del comicio, los caracteres fuera del marco, y no el
  // nombre vacío, que solo falta; y la zona horaria que no existe, al convocar
  // otro.
  const casa = await ir('Anfitrión', 'Registro', '/#/espacio');
  const COMICIO = ['nombre-del-comicio', 'votos-por-participante', 'maximo-de-caracteres', 'umbral-de-participacion'];
  const antes = await ver(casa, COMICIO);
  await casa.locator('#nombre-del-comicio').fill('');
  await casa.locator('#maximo-de-caracteres').fill('10');
  await casa.locator('#maximo-de-caracteres').blur();
  await hasta(casa, () => document.querySelectorAll('[aria-invalid="true"]').length === 1);
  const mal = await ver(casa, COMICIO, 'rango-caracteres');
  const malos = COMICIO.filter((id) => mal.campos[id].invalido);
  const comicio = malos.join() === 'maximo-de-caracteres' && malos.every((id) => rojo(mal, id)) && mal.mensaje === mal.peligro
    && COMICIO.filter((id) => !malos.includes(id)).every((id) => gris(mal, id)) && crecidos(antes, mal, COMICIO).length === 0;
  ok(comicio, `en la configuración del comicio, los caracteres fuera del marco, en rojo y a su medida, y los que valen y el nombre vacío, en su gris${comicio ? '' : ' — ' + como(mal, COMICIO)}`);
  await casa.getByRole('button', { name: /^Preparar una convocatoria$/ }).click(); await asentado(casa, 300);
  const huso = casa.getByLabel('Zona horaria', { exact: true });
  const idHuso = await huso.getAttribute('id');
  const enHora = await ver(casa, [idHuso]);
  await huso.fill('Marte/Olimpo');
  await hasta(casa, (id) => document.getElementById(id).getAttribute('aria-invalid') === 'true', idHuso);
  // Su descripción acaba en el error; antes va la nota de la propuesta.
  const fuera = await ver(casa, [idHuso], (await huso.getAttribute('aria-describedby')).split(' ').at(-1));
  const zona = rojo(fuera, idHuso) && fuera.mensaje === fuera.peligro && crecidos(enHora, fuera, [idHuso]).length === 0;
  ok(zona, `  y al convocar otro, la zona horaria que no existe, en el rojo de su mensaje y a su medida${zona ? '' : ' — ' + como(fuera, [idHuso])}`);
  await casa.close();

  // En la sala de publicación, en la tinta, la firma que no es la de quien
  // publica, junto al texto, que vale.
  const sala = await nuevaSesion();
  await sala.emulateMedia({ colorScheme: 'dark' });
  await entrar(sala, 'Participante', 'Publicación');
  await sala.goto(URL + '/#/publicar'); await quieto(sala);
  await svc(sala, (s) => s.activarConCodigo('123456') === 'ok');
  await quieto(sala);
  await sala.locator('#firma-contribucion').fill('Nadie Conocido');
  await hasta(sala, () => document.getElementById('firma-contribucion').getAttribute('aria-invalid') === 'true');
  const firma = await ver(sala, ['firma-contribucion', 'contenido-contribucion'], 'firma-erronea');
  const ajena = rojo(firma, 'firma-contribucion') && firma.mensaje === firma.peligro && firma.campos['firma-contribucion'].contraste >= 3
    && gris(firma, 'contenido-contribucion');
  ok(ajena, `en la sala de publicación, en la tinta, la firma que no es la suya va en rojo, a ${firma.campos['firma-contribucion'].contraste}:1 de su fondo, y el texto, en su gris${ajena ? '' : ' — ' + como(firma, ['firma-contribucion', 'contenido-contribucion'])}`);
  await sala.close();
}

// Lo que se abre al pulsar: un diálogo, una barra que sustituye a un botón o un
// desplegable son marcado nuevo, donde se cuelan botones sin nombre.
console.log('\n— Lo que se abre al pulsar —');
{
  const page = await nuevaSesion({ conAviso: true });
  await page.goto(URL + '/#/'); await asentado(page, 1200);
  await auditar(page, 'el aviso de la DEMO, abierto sobre la portada');
  await page.close();
}
{
  const page = await ir('Participante', 'Votación', '/#/comunicacion#gestores');
  await page.getByRole('button', { name: /^Escribir a / }).first().click(); await asentado(page, 500);
  await auditar(page, 'el diálogo de escribir un mensaje');
  await page.close();
}
{
  // El motivo de una visita, al preguntarlo y sin escribirlo, con lo que falta
  // dicho bajo el campo.
  const page = await ir('Técnico', null, '/#/espacios');
  await page.locator('[data-acceder]').first().click(); await asentado(page, 500);
  await auditar(page, 'la pregunta del motivo de una visita');
  await page.locator('[data-iniciar-la-visita]').click(); await asentado(page, 300);
  await auditar(page, 'la pregunta del motivo de una visita, sin motivo');
  await page.close();
}
{
  // La sala de publicación en su fase: activada la cuenta (la activación la
  // audita la lista de arriba), el editor y, al pedir la firma, su barra. Sin la
  // espera de cinco minutos, que es del reglamento.
  const page = await ir('Participante', 'Publicación', '/#/publicar');
  ok(await page.locator('app-activar-cuenta').count() === 1,
     'en Publicación, quien aún no ha activado su cuenta ve en la sala cómo activarla');
  await svc(page, (s) => s.activarConCodigo('123456') === 'ok');
  await quieto(page);
  const editor = page.locator('#contenido-contribucion');
  ok(await editor.count() === 1 && await page.locator('app-activar-cuenta').count() === 0,
     'activada, la sala enseña el editor');
  await auditar(page, 'la sala de publicación con el editor', 'publicar');
  await editor.fill('Propongo ensayar a capela una vez al mes: afina el oído del grupo entero.');
  await page.getByRole('textbox', { name: 'Tu firma' }).fill(await svc(page, (s) => s.miNombre()));
  await atrasarFirma(page);
  await page.getByRole('button', { name: 'Firmar públicamente', exact: true }).click();
  await page.locator('app-deslizador').waitFor(); await asentado(page, 300);
  await auditar(page, 'la sala de publicación con la barra de firma desplegada', 'publicar');
  await page.close();
}
{
  const page = await ir('Gestor', 'Votación', '/#/votar');
  await page.getByRole('button', { name: /Votar públicamente/ }).first().click(); await asentado(page, 400);
  await page.getByRole('button', { name: /Por qué esta pareja/ }).click(); await asentado(page, 300);
  await auditar(page, 'la sala de votación con un lado elegido y el sorteo desplegado');
  await page.close();
}
{
  const page = await ir('Participante', 'Clasificación', '/#/auditoria#comparaciones');
  await page.locator('button[aria-label$=": ver sus duelos"]').first().click(); await asentado(page, 300);
  // Al filtrar, la página encoge y puede quedar desplazada hasta su final, con
  // lo de arriba a medias bajo la barra clavada: una pestaña que asoma 17 px no
  // es pequeña, pasa por ahí. Aquí se audita la pantalla quieta, desde arriba;
  // lo que pasa bajo lo que flota a mitad de paseo lo mira la sonda
  // (`sinLoQueFlota`, al final).
  await page.evaluate(() => scrollTo(0, 0)); await dosFotogramas(page);
  await auditar(page, 'el libro filtrado por una contribución');
  await page.goto(URL + '/#/mi-perfil'); await quieto(page);
  await page.getByRole('button', { name: /Eliminar mi rastro/ }).click(); await asentado(page, 300);
  await auditar(page, 'el perfil confirmando el olvido');
  await page.close();
}
{
  // Los dos formularios largos cuando no se pueden guardar: lo que lo impide, en
  // la barra, con un botón por campo, señalado desde el botón apagado.
  const page = await ir('Anfitrión', 'Registro', '/#/espacio');
  await page.locator('#nombre-del-comicio').fill('');
  await elegirOpcion(page, 'Ámbito', 'Solo estos vínculos'); await asentado(page, 300);
  // Se audita el formulario, no dónde dejó la página el botón pulsado: un campo
  // a medias bajo la barra de arriba axe lo daría por tapado.
  await page.evaluate(() => scrollTo(0, 0)); await dosFotogramas(page);
  await auditar(page, 'la configuración del comicio, sin poder guardarse', 'espacio');
  await page.getByRole('button', { name: /^Preparar una convocatoria$/ }).click(); await asentado(page, 300);
  await page.evaluate(() => scrollTo(0, 0)); await dosFotogramas(page);
  await auditar(page, 'y la convocatoria de otro comicio, abierta y sin poder convocarse', 'espacio');
  await page.close();
}
{
  const page = await ir('Propietario', null, '/#/servicio');
  await page.locator('#umbral-minimo').fill('120');
  await page.locator('#votos-minimo').fill('40'); await asentado(page, 300);
  await auditar(page, 'el marco del servicio, sin poder guardarse', 'servicio');
  await page.close();
}
{
  // El despliegue de un espacio, con algo mal y algo que falta.
  const page = await ir('Técnico', null, '/#/espacios');
  await page.locator('#nombre-de-la-organizacion').fill(await svc(page, (s) => Object.values(s._casas())[0].nombre)); await asentado(page, 300);
  // Se audita el formulario, no dónde dejó la página el campo rellenado: lo que
  // quede a medias bajo la barra axe lo daría por tapado.
  await page.evaluate(() => scrollTo(0, 0)); await dosFotogramas(page);
  await auditar(page, 'el despliegue de un espacio, sin poder crearse', 'espacios');
  await page.close();
}
{
  const page = await nuevaSesion();
  await page.goto(URL + '/#/metodologia'); await quieto(page);
  await page.locator('h1').first().click();
  await page.keyboard.press('?'); await asentado(page, 300);
  ok(await page.locator('dialog[data-atajos]').evaluate(d => d.open), 'la lista de atajos se abre con «?»');
  await auditar(page, 'la lista de atajos de teclado, abierta');
  await page.close();
}

// Lo que se despliega nombra su panel con «aria-controls» mientras está en la
// página, y plegado no nombra nada: los menús, «Más» y la hoja de la DEMO solo
// existen abiertos. Las auditorías de arriba los ven cerrados; aquí se abren.
console.log('\n— Lo que se despliega nombra su panel solo mientras está en la página —');
{
  const nombra = async (boton) => {
    const id = await boton.getAttribute('aria-controls');
    return !!id && await boton.evaluate((_, id) => !!document.getElementById(id), id);
  };
  const desplegar = async (page, que, boton, cerrar = () => page.keyboard.press('Escape')) => {
    const plegado = await referenciasRotas(page);
    ok(await boton.getAttribute('aria-expanded') === 'false' && plegado.length === 0,
       `${que}, sin abrir: ninguna referencia rota${plegado.length ? ' — ' + plegado.join('; ') : ''}`);
    await boton.click(); await asentado(page, 250);
    const abierto = await referenciasRotas(page);
    ok(await boton.getAttribute('aria-expanded') === 'true' && await nombra(boton) && abierto.length === 0,
       `  al abrirse, nombra su panel, que está en la página (${await boton.getAttribute('aria-controls')})${abierto.length ? ' — ' + abierto.join('; ') : ''}`);
    await cerrar(); await asentado(page, 250);
    ok(await boton.getAttribute('aria-expanded') === 'false' && (await referenciasRotas(page)).length === 0,
       '  y al plegarse, deja de nombrarlo');
  };
  const page = await ir('Anfitrión', 'Registro', '/#/panel-anfitrion');
  await desplegar(page, 'El menú de la cuenta', page.locator('app-menu > button'));
  // La banda de la DEMO nace abierta en el escritorio: se pliega primero.
  const chapa = page.locator('[data-desplegar-dia]');
  await chapa.click(); await asentado(page, 250);
  await desplegar(page, 'La banda de la DEMO', chapa, () => chapa.click());
  await page.setViewportSize({ width: 390, height: 844 }); await asentado(page, 300);
  await desplegar(page, 'En el teléfono, «Más»', page.getByRole('navigation', { name: 'Principal' }).getByRole('button', { name: 'Más', exact: true }));
  await desplegar(page, '  y la hoja de la DEMO', chapa);
  await page.close();

  const otra = await ir('Participante', 'Publicación', '/#/panel');
  await desplegar(otra, '«Comicios de la casa»', otra.locator('app-menu > button', { hasText: 'Comicios de la casa' }));
  await otra.close();
}

// Dónde queda el foco después de pulsar. Un botón que se sustituye a sí mismo
// (pedir y confirmar, abrir y desistir) se lleva el foco y el teclado vuelve al
// principio. Se pulsa con Intro cada botón y el foco tiene que quedar en algún
// sitio, salvo si cambia de pantalla o abre un diálogo.
console.log('\n— Ningún botón deja el foco en el aire —');
const FOCO = [
  [null, null, ['login', 'metodologia']],
  // El perfil, el último de su sesión: su pie la cierra.
  ['Participante', 'Votación', ['comunicacion', 'comunicacion#gestores', 'mi-perfil']],
  ['Participante', 'Clasificación', ['auditoria#participantes', 'auditoria#contribuciones', 'auditoria#referentes']],
  ['Gestor', 'Registro', ['verificacion']],
  ['Anfitrión', 'Registro', ['espacio', 'permisos']],
  ['Técnico', null, ['espacios', 'panel-tecnico']],
  ['Propietario', null, ['permisos']],
  // La banda del día va aparte y la última: mover el día cambia la fase de lo
  // que viene detrás.
  ['Participante', 'Votación', ['votar'], 'app-dia-demo button']
];
for (const [rol, fase, rutas, botones = 'main button'] of FOCO) {
  const page = await nuevaSesion();
  // El estado de partida se repone antes de cada botón: la DEMO lo guarda en
  // `sessionStorage` y lo recupera al recargar, y lo que cambió el anterior (el
  // paso de la fase, un código emitido, el día movido) seguiría cambiado para
  // el siguiente, que ya no sería el mismo botón y se saltaría. Se repone al
  // cargar el documento, antes que la aplicación, con lo apuntado en la marca.
  await page.addInitScript(() => {
    const marca = sessionStorage.getItem('__zovReponer');
    if (!marca) return;
    const { sesion, local } = JSON.parse(marca);
    sessionStorage.clear();
    for (const [k, v] of sesion) sessionStorage.setItem(k, v);
    localStorage.clear();
    for (const [k, v] of local) localStorage.setItem(k, v);
  });
  if (rol) await entrar(page, rol, fase);
  // Alguien en la cola de cotejo, para que la sala tenga actos que pulsar.
  if (rol === 'Gestor') await svc(page, (s) => {
    const otro = s.censoDeLaCasa().map(u => u.nombre).find(n => n !== s.miNombre());
    s.enMiembro(s.casaActiva(), otro, m => ({ ...m, alta: { estado: 'PENDIENTE' } }));
    return null;
  });
  for (const ruta of rutas) {
    const url = URL + '/#/' + ruta;
    const sel = botones + ':not([disabled])';
    const nombre = (b) => (b.getAttribute('aria-label') || b.textContent).trim().replace(/\s+/g, ' ');
    await page.goto(url); await quieto(page);
    const fuera = await enSuPantalla(page, ruta);
    if (fuera) { ok(false, `/${ruta} (${rol ?? 'sin sesión'}): ${fuera}, y se pulsarían los botones de otra pantalla`); continue; }
    const nombres = await page.locator(sel).evaluateAll((bs, f) => bs.map(b => new Function('b', 'return ' + f)(b)), nombre.toString().replace(/^\(b\) => /, ''));
    const partida = JSON.stringify(await page.evaluate(() => ({ sesion: Object.entries(sessionStorage), local: Object.entries(localStorage) })));
    const perdidos = [], cambiados = [];
    let pulsados = 0;
    for (let i = 0; i < nombres.length; i++) {
      // Recargar: volver a la misma ruta no rehace la pantalla, y lo que abrió
      // el botón anterior seguiría abierto y movería los índices. Y con el
      // estado de partida, repuesto al cargar.
      await page.evaluate((p) => sessionStorage.setItem('__zovReponer', p), partida);
      if (page.url() === url) await page.reload(); else await page.goto(url);
      await quieto(page);
      const boton = page.locator(sel).nth(i);
      if (!(await boton.isVisible().catch(() => false))) continue;
      // Con el estado repuesto, el botón de cada índice es el de la llegada: si
      // no, se dice, en vez de saltarlo en silencio.
      const ahora = await boton.evaluate((b, f) => new Function('b', 'return ' + f)(b), nombre.toString().replace(/^\(b\) => /, ''));
      if (ahora !== nombres[i]) { cambiados.push(`${nombres[i]} → ${ahora}`); continue; }
      await boton.focus(); await page.keyboard.press('Enter'); await asentado(page, 250);
      pulsados++;
      const r = await page.evaluate(() => ({ body: document.activeElement === document.body, dialogo: !!document.querySelector('dialog[open]') }));
      if (r.body && !r.dialogo && page.url() === url) perdidos.push(nombres[i]);
      if (r.dialogo) await page.keyboard.press('Escape');
    }
    ok(perdidos.length === 0 && cambiados.length === 0,
       `/${ruta} (${rol ?? 'sin sesión'}): ${pulsados} ${pulsados === 1 ? 'botón pulsado' : 'botones pulsados'}, ninguno deja el foco en el aire${botones === 'main button' ? '' : ' (' + botones.split(' ')[0] + ')'}`
       + (perdidos.length ? ' — lo pierden: ' + perdidos.join(', ') : '') + (cambiados.length ? ' — sin pulsar, porque ya no eran el mismo: ' + cambiados.join(', ') : ''));
  }
  await page.close();
}

// Cambiar de modo es cambiar de Inicio, y el del otro modo llega en su trozo,
// que con mala cobertura tarda. El modo cambia al pulsar: si el botón cambiara
// con él, se iría con el foco dentro, y el foco esperaría en el cuerpo a la
// pantalla nueva. Se retiene el trozo hasta mirar dónde está el foco; en el
// sentido contrario, tras recargar, para que tampoco esté.
console.log('\n— Cambiar de modo deja el foco en su botón mientras llega el otro Inicio —');
{
  const page = await ir('Anfitrión', 'Verificación');
  const trozo = /\.js(\?|$)/;
  // Retiene los trozos que se pidan hasta soltarlos.
  const retener = async () => {
    let soltar;
    const suelta = new Promise((r) => { soltar = r; });
    const retenidas = [];
    await page.route(trozo, (ruta) => { const r = suelta.then(() => ruta.continue()); retenidas.push(r); return r; });
    return async () => { soltar(); await Promise.all(retenidas); await page.unroute(trozo); };
  };
  const pedido = () => page.waitForRequest(trozo, { timeout: 15_000 }).then(() => true, () => false);
  const pulsar = async (nombre) => { await page.getByRole('button', { name: nombre }).focus(); await page.keyboard.press('Space'); };
  const donde = () => page.evaluate(() => {
    const a = document.activeElement;
    return { hash: location.hash, foco: a === document.body ? 'el cuerpo' : `${a.tagName.toLowerCase()} «${a.textContent.trim().replace(/\s+/g, ' ')}»` };
  });
  const enElTitulo = () => page.evaluate(() => document.activeElement === document.querySelector('main h1'));
  const cambiar = async (nombre, desde, destino, participando) => {
    const soltar = await retener();
    const esperando = pedido();
    await pulsar(nombre);
    const pedidoElTrozo = await esperando;
    // Dos fotogramas: lo que el cambio de modo repinta ya está pintado.
    await dosFotogramas(page);
    const durante = await donde();
    const modo = await svc(page, (s) => s.enModoParticipacion());
    await soltar();
    await hasta(page, (h) => location.hash === h, destino, 20_000);
    await quieto(page);
    ok(pedidoElTrozo && durante.hash === desde && modo === participando && durante.foco.startsWith(`button «${nombre}`),
       `«${nombre}»: mientras el Inicio de ${destino} se descarga, con el modo ya cambiado, el foco sigue en el botón pulsado (está en ${durante.foco}${pedidoElTrozo ? '' : ', y no se pidió ningún trozo'})`);
    ok(await enElTitulo(), `y al llegar ${destino}, pasa a su título`);
  };
  await cambiar('Cambiar al modo participación', '#/panel-anfitrion', '#/panel', true);
  await page.reload(); await quieto(page);
  await cambiar('Volver al modo Anfitrión', '#/panel', '#/panel-anfitrion', false);

  // Si se pulsa otra vez mientras llega, el rótulo sigue siendo el del pulsado:
  // la primera navegación, que la segunda cancela, no se lo cambia.
  await page.reload(); await quieto(page);
  {
    const soltar = await retener();
    const esperando = pedido();
    await pulsar('Cambiar al modo participación');
    const pedidoElTrozo = await esperando;
    await page.keyboard.press('Space');
    await dosFotogramas(page);
    const durante = await donde();
    await soltar();
    await hasta(page, (h) => location.hash === h, '#/panel', 20_000);
    await quieto(page);
    ok(pedidoElTrozo && durante.hash === '#/panel-anfitrion' && durante.foco.startsWith('button «Cambiar al modo participación'),
       `pulsado dos veces mientras #/panel se descarga, el botón sigue diciendo lo pulsado, con el foco dentro (está en ${durante.foco})`);
    ok(await enElTitulo(), '  y al llegar #/panel, el foco pasa a su título');
  }

  // Y si otra navegación se cruza (el logotipo, que lleva al Inicio del modo ya
  // cambiado) y se vuelve antes de que llegue, la pantalla se queda y el botón
  // cambia de rótulo donde está: es el mismo, con el foco dentro.
  await pulsar('Volver al modo Anfitrión');
  await hasta(page, (h) => location.hash === h, '#/panel-anfitrion', 20_000);
  await page.reload(); await quieto(page);
  {
    const soltar = await retener();
    const esperando = pedido();
    await pulsar('Cambiar al modo participación');
    const pedidoElTrozo = await esperando;
    await page.locator('a[data-logotipo]').focus();
    await page.keyboard.press('Enter');
    await dosFotogramas(page);
    const cruzado = await page.getByRole('button', { name: 'Volver al modo Anfitrión' }).count();
    await pulsar('Volver al modo Anfitrión');
    await dosFotogramas(page);
    const durante = await donde();
    const modo = await svc(page, (s) => s.enModoParticipacion());
    await soltar();
    await quieto(page);
    const despues = await donde();
    ok(pedidoElTrozo && cruzado === 1 && !modo && durante.hash === '#/panel-anfitrion' && durante.foco.startsWith('button «Cambiar al modo participación')
       && despues.hash === '#/panel-anfitrion' && despues.foco === durante.foco,
       `cambiar, ir al logotipo y volver mientras #/panel se descarga deja #/panel-anfitrion con el foco en el mismo botón, ya con su rótulo (está en ${durante.foco}; luego, en ${despues.hash}, en ${despues.foco})`);
  }
  await page.close();
}

// El primer tabulador ofrece saltarse las barras (hasta quince paradas en el
// escritorio). Solo se ve al llegar a él, y lleva al título.
console.log('\n— El primer tabulador ofrece saltar al contenido —');
for (const [rol, fase, ruta] of [[null, null, ''], ['Participante', 'Votación', 'panel'], ['Anfitrión', 'Votación', 'panel-anfitrion']]) {
  const page = await nuevaSesion();
  if (rol) await entrar(page, rol, fase);
  await page.goto(URL + '/#/' + ruta); await quieto(page);
  const donde = `/${ruta} (${rol ?? 'sin sesión'})`;
  // Como al llegar de la barra de direcciones: el foco, delante de todo.
  await tabularDesdeAntes(page, null, { pulsar: false });
  const antes = await page.evaluate(() => document.querySelector('[data-saltar]').getBoundingClientRect().width);
  await page.keyboard.press('Tab');
  const alLlegar = await page.evaluate(() => {
    const e = document.activeElement, r = e.getBoundingClientRect();
    return { texto: e.textContent.trim(), ancho: Math.round(r.width), arriba: Math.round(r.top) };
  });
  ok(antes <= 1 && alLlegar.texto === 'Saltar al contenido' && alLlegar.ancho > 100 && alLlegar.arriba >= 0,
     `${donde}: el primer tabulador llega a «${alLlegar.texto}», que hasta entonces no se veía y ahora sí (${alLlegar.ancho} px de ancho)`);
  await page.keyboard.press('Enter'); await asentado(page, 200);
  const titulo = await page.evaluate(() => {
    const e = document.activeElement;
    return { h1: e.tagName === 'H1', enMain: !!e.closest('main'), texto: e.textContent.trim().slice(0, 40) };
  });
  ok(titulo.h1 && titulo.enMain, `  y lleva al título de la pantalla, «${titulo.texto}»`);
  await page.keyboard.press('Tab');
  const siguiente = await page.evaluate(() => {
    const e = document.activeElement;
    return { enLasBarras: !!e.closest('app-barra-aplicacion, app-navegacion-inferior'), texto: (e.getAttribute('aria-label') || e.textContent).trim().replace(/\s+/g, ' ').slice(0, 40) };
  });
  ok(!siguiente.enLasBarras, `  desde el que el tabulador sigue por la pantalla: «${siguiente.texto}»`);
  await page.close();
}

// Con la página bajada, saltar al contenido también la desplaza: el foco no se
// queda en un título miles de píxeles por encima de la ventana.
console.log('\n— Saltar al contenido con la página bajada lleva el título a la vista —');
{
  const page = await ir('Participante', 'Votación', '/#/manual/participante');
  await page.mouse.move(700, 600);
  await page.mouse.wheel(0, 3000); await desplazamientoAcabado(page);
  await tabularDesdeAntes(page, null, { desplazar: false });
  const llegada = await page.evaluate(() => ({ saltar: document.activeElement?.hasAttribute('data-saltar') ?? false, bajada: Math.round(scrollY) }));
  await page.keyboard.press('Enter'); await asentado(page, 500);
  const t = await page.evaluate(() => {
    const e = document.activeElement, r = e.getBoundingClientRect();
    return { h1: e.tagName === 'H1', arriba: Math.round(r.top), abajo: Math.round(r.bottom), alto: innerHeight };
  });
  ok(llegada.saltar && llegada.bajada > 2000 && t.h1 && t.arriba >= 0 && t.abajo <= t.alto,
     `bajada la página ${llegada.bajada} px, «Saltar al contenido» deja el foco en el título y a la vista (a ${t.arriba} px)`);
  await page.evaluate(() => document.body.querySelector(':scope > span[tabindex="-1"]')?.remove());
  await page.close();
}

// Lo que se pregunta del globo de una pista y de su rótulo, en la página: si
// está del todo a la vista (se funde, y a medias no dice nada), con lo que dice
// si se da; si no tiene caja; y si el rótulo lleva el foco o el ratón encima.
const conGlobo = ([sel, texto]) => {
  const s = getComputedStyle(document.querySelector(sel), '::after');
  return s.display === 'block' && s.opacity === '1' && (!texto || s.content === `"${texto}"`);
};
const sinGlobo = (sel) => getComputedStyle(document.querySelector(sel), '::after').display === 'none';
const conFoco = (sel) => document.activeElement === document.querySelector(sel);
const conRaton = (sel) => document.querySelector(sel).matches(':hover');

// Los globos de las pistas (WCAG 1.4.13): salen también con el teclado, Escape
// los calla sin mover nada y el del ratón se deja sobrevolar. Pulsarlo no pulsa
// su botón: el globo de «−7» cae sobre lo de debajo.
console.log('\n— Los globos de las pistas: con el teclado, con Escape y con el ratón encima —');
{
  const page = await ir('Participante', 'Votación', '/#/panel');
  const SEL = '[data-mover="-7"]';
  const visto = () => hasta(page, conGlobo, [SEL]), oculto = () => hasta(page, sinGlobo, SEL);
  // El centro del botón y el de su globo pintado, sin el hueco (un borde
  // transparente); solo tiene caja mientras se ve.
  const medir = () => page.evaluate((sel) => {
    const b = document.querySelector(sel), r = b.getBoundingClientRect(), s = getComputedStyle(b, '::after');
    const x = r.left + r.width / 2, hueco = parseFloat(s.borderTopWidth);
    const arriba = r.top + parseFloat(getComputedStyle(b).borderTopWidth) + parseFloat(s.top);
    return { boton: { x, y: r.top + r.height / 2 }, texto: s.content.replace(/^"|"$/g, ''), hueco,
             globo: { x, y: arriba + hueco + (parseFloat(s.height) - hueco) / 2 } };
  }, SEL);
  const enfocado = () => page.evaluate(conFoco, SEL);
  const queHay = (p) => page.evaluate(([sel, x, y]) => document.elementFromPoint(x, y) === document.querySelector(sel), [SEL, p.x, p.y]);
  const dia = () => svc(page, (s) => s.hoy());
  await page.mouse.move(2, 450);

  // Con el teclado: el tabulador llega a «−7», y el globo sale.
  await tabularDesdeAntes(page, page.locator(SEL).first());
  ok(await enfocado() && await visto(), 'con el teclado, el globo de «−7» sale al llegar a él');
  const g = await medir();
  ok(g.texto === 'Retroceder una semana' && !(await queHay(g.globo)),
     `  dice «${g.texto}», y no se queda con el ratón: lo que tapa se puede pulsar`);
  await page.keyboard.press('Escape');
  ok(await oculto() && await enfocado(), '  Escape lo calla, y el foco sigue en el botón');
  await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Tab');
  ok(await enfocado() && await visto(), '  y vuelve al volver con el tabulador');
  await page.evaluate(() => document.activeElement.blur());
  await oculto();

  await page.mouse.move(g.boton.x, g.boton.y, { steps: 3 });
  ok(await visto(), 'con el ratón encima de «−7», sale');
  await page.mouse.move(g.globo.x, g.globo.y, { steps: 4 });
  ok(await hasta(page, conRaton, SEL) && await visto(),
     '  y bajar hasta él no lo apaga: para el navegador, el ratón sigue encima del botón');
  await page.keyboard.press('Escape');
  ok(await oculto(), '  Escape lo calla también con el ratón sobre el globo');
  await page.mouse.move(2, 450, { steps: 3 });
  await page.mouse.move(g.boton.x, g.boton.y, { steps: 3 });
  ok(await visto(), '  y vuelve al llegar otra vez');

  // Pulsarlo no pulsa «−7»: lo calla y el día no cambia. Con el ratón de
  // verdad sobre él, o el clic iría a lo de debajo.
  await page.mouse.move(g.globo.x, g.globo.y, { steps: 4 });
  const sobre = await hasta(page, conRaton, SEL) && await visto();
  const antes = await dia();
  await page.mouse.click(g.globo.x, g.globo.y);
  const despues = await dia();
  ok(sobre && despues === antes && await oculto(), `pulsar el globo no retrocede el día (${antes} → ${despues}): solo lo calla`);
  await page.mouse.click(g.boton.x, g.boton.y);
  const pulsado = await dia();
  ok(Date.parse(antes) - Date.parse(pulsado) === 7 * 86400000, `  y pulsar el botón, sí: retrocede una semana (${antes} → ${pulsado})`);
  await page.close();
}

// Lo que solo lleva un icono (el sobre, la cruz) dice qué es en su globo, con
// el ratón y con el teclado. Con el dedo no: el globo se quedaría encima del
// destino ya abierto. Se toca en una tableta tumbada, con «−7» como control de
// que el toque llega.
console.log('\n— Lo que solo lleva un icono dice qué es al pasar, y no se queda tras tocarlo —');
const SEL = 'a.buzon', ID = 'app-tabla-participantes th.pista';
{
  const page = await ir('Participante', 'Votación', '/#/panel');
  await page.mouse.move(2, 450);
  await page.locator(SEL).hover();
  ok(await hasta(page, conGlobo, [SEL, 'Comunicación']), 'con el ratón encima del sobre de la barra, su globo dice «Comunicación»');
  await page.mouse.move(2, 450);
  const apagado = await hasta(page, sinGlobo, SEL);
  await tabularDesdeAntes(page, page.locator(SEL).first());
  ok(apagado && await page.evaluate(conFoco, SEL) && await hasta(page, conGlobo, [SEL, 'Comunicación']), '  y con el teclado, al llegar a él');
  await page.evaluate(() => document.activeElement.blur());
  await svc(page, (s) => {
    s.enCasa(s.casaActiva(), _c => ({ ..._c, correo: (l => [...l, { id: 'prueba-globo', de: { miembro: 'Juan Pérez' }, para: { miembro: s.miNombre() }, grupo: 'gestores',
      cuerpo: 'Una duda con la votación.', enviado: Date.now(), escrita: Date.now() }])(_c.correo) }));
    return null;
  });
  await quieto(page);
  await page.mouse.move(2, 450);
  await page.locator(SEL).hover();
  ok(await hasta(page, conGlobo, [SEL, 'Comunicación: un mensaje nuevo']), '  y con algo llegado, lo cuenta como su nombre: «Comunicación: un mensaje nuevo»');
  await page.close();
}
{
  const page = await ir('Participante', 'Votación', '/#/panel', { viewport: { width: 1180, height: 820 }, tactil: true });
  const sobre = page.locator(SEL);
  ok(await sobre.count() === 1, 'en una tableta tumbada, el sobre está en la barra');
  await sobre.tap();
  // Tras el toque, el globo de un rótulo abreviado se queda hasta el siguiente
  // (`pistas.ts`); el del sobre no, que el toque ya abrió su destino.
  ok(await hasta(page, (sel) => location.hash.startsWith('#/comunicacion')
       && !document.querySelector(sel).hasAttribute('data-pista-tocada'), SEL) && await page.evaluate(sinGlobo, SEL),
     'tocarlo abre Comunicación, y su globo no sale');
  // Ni pasado el rato en que saldría. Con el ratón quieto encima: el `:hover`
  // que deja el toque va y viene según la carga.
  const caja = await sobre.boundingBox();
  await page.mouse.move(caja.x + caja.width / 2, caja.y + caja.height / 2);
  await hasta(page, conRaton, SEL);
  await ventana(page, 400, 'con el dedo posado, el globo del icono no sale pasado el rato');
  const posado = await page.evaluate(conRaton, SEL) && await page.evaluate(sinGlobo, SEL);
  ok(posado, '  ni dado por pasado: con el dedo, el globo de un icono no sale');
  // Con un teclado en la tableta, llegar a él con el tabulador sí lo saca,
  // aunque siga en `:hover`.
  await tabularDesdeAntes(page, page.locator(SEL).first());
  ok(posado && await hasta(page, conGlobo, [SEL]) && await page.evaluate(conFoco, SEL) && await page.evaluate(conRaton, SEL),
     '  y con un teclado en la tableta, llegar a él con el tabulador sí lo saca, aunque siga pasado');
  await page.evaluate(() => document.activeElement.blur());
  await page.mouse.move(2, 450);
  // Ni el de lo que se pulsa con letra: tocar «−7» mueve el día, y su globo
  // taparía la fecha.
  const M7 = '#dia-demo [data-mover="-7"]';
  await page.locator(M7).tap();
  const movido = await hasta(page, () => document.querySelector('#dia-demo').hasAttribute('data-dia-movido'));
  await ventana(page, 400, 'movido el día con el dedo, el globo de «−7» no sale');
  ok(movido && await page.locator(M7).getAttribute('data-pista-tocada') === null && await page.evaluate(sinGlobo, M7),
     '  ni el de «−7», que el toque ya movió el día: su globo taparía la fecha recién movida');
  // El de un rótulo abreviado que solo se lee, sí: «ID», en el censo de
  // Votación (en Publicación se recoge). No se apaga aunque el navegador suelte
  // lo tocado al salir el globo.
  await svc(page, (s) => s.volverAHoy());
  await page.goto(URL + '/#/auditoria#participantes'); await quieto(page);
  await page.locator(ID).first().tap();
  const dijo = await hasta(page, conGlobo, [ID, 'Identificador']);
  await ventana(page, 400, 'la cabecera «ID», tocada, deja dicho su globo');
  ok(dijo && await page.evaluate(conGlobo, [ID, 'Identificador']),
     '  y la cabecera «ID» del censo, tocada, dice «Identificador» y lo deja dicho: es la única manera de leerla con el dedo');
  await page.locator('main h1').first().tap();
  ok(await hasta(page, sinGlobo, ID), '  hasta que se toca otra cosa');
  await page.close();
}

// Con el ratón, el globo sigue al puntero: un clic en «ID» no lo deja puesto
// al apartarlo. Solo el dedo, que no puede «pasar» por encima, lo marca.
console.log('\n— Un rótulo abreviado: un clic del ratón no deja su globo puesto, y el tabulador lo alcanza —');
{
  const page = await ir('Participante', 'Votación', '/#/auditoria#participantes');
  await page.locator(ID).first().click();
  const marcada = await page.locator(ID).first().getAttribute('data-pista-tocada') !== null;
  await page.mouse.move(2, 450);
  ok(!marcada && await hasta(page, sinGlobo, ID), 'un clic con el ratón en «ID» no lo marca como tocado, y apartado el ratón, su globo se va');

  // Los rótulos abreviados que no se pulsan también se alcanzan con el tabulador.
  await tabularDesdeAntes(page, page.locator(ID).first().locator('xpath=ancestor::table[1]'));
  ok(await page.evaluate(conFoco, ID) && await hasta(page, conGlobo, [ID, 'Identificador']),
     'con el tabulador se llega a la cabecera «ID» del censo, y su globo dice «Identificador»');
  await page.keyboard.press('Escape');
  ok(await hasta(page, sinGlobo, ID), '  y Escape lo calla, como el de un botón');
  // En un teléfono la tabla va en fichas y su cabecera se aparta de la vista:
  // el tabulador no cae en ella. De vuelta al escritorio, vuelve a caer.
  await page.evaluate(() => document.activeElement?.blur());
  await page.setViewportSize({ width: 390, height: 844 });
  ok(await hasta(page, (sel) => !document.querySelector(sel).hasAttribute('tabindex'), ID),
     '  en un teléfono, con la cabecera fuera de la vista, sale del tabulador');
  await page.setViewportSize({ width: 1280, height: 1000 });
  ok(await hasta(page, (sel) => document.querySelector(sel).getAttribute('tabindex') === '0', ID),
     '  y vuelve al ensanchar la ventana');
  await page.close();
}

// Las pantallas de arriba ya pasaron `anillosRecortados` a 1280 px. Aquí, lo
// que solo sale en un teléfono o en otro estado: la fila de pestañas con borde
// desvanecido, el ejemplo plegado de un documento sin publicar y la lista de
// comicios de una casa con más de uno.
console.log('\n— El anillo del foco se ve entero: ningún contenedor lo recorta —');
{
  const page = await ir('Participante', 'Votación', '/#/auditoria#contribuciones', { viewport: { width: 390, height: 844 } });
  ok(await page.evaluate(() => {
    const fila = document.querySelector('app-pestanas'), nav = fila.querySelector('nav');
    return Math.abs(fila.getBoundingClientRect().height - nav.getBoundingClientRect().height) < 0.5;
  }), 'en un teléfono, la fila de pestañas mide lo que sus pestañas: el aire de su anillo no la mueve');
  // Con el tabulador, de la primera pestaña a la última: la enfocada, entera,
  // con su anillo dentro de la fila y lejos del desvanecido (lo da la máscara).
  const tabularLaFila = async (pagina) => {
    const pestanas = await pagina.locator('[appBarraPestanas] a').count();
    await tabularDesdeAntes(pagina, pagina.locator('[appBarraPestanas] a').first().locator('xpath=ancestor::app-pestanas[1]'), { pulsar: false });
    const vistas = [];
    for (let i = 0; i < pestanas; i++) {
      await pagina.keyboard.press('Tab');
      const entera = await hasta(pagina, () => {
        const e = document.activeElement, fila = e.closest('[appBarraPestanas]');
        if (!fila) return false;
        const s = getComputedStyle(e), f = getComputedStyle(fila);
        const fuera = parseFloat(s.outlineOffset) + parseFloat(s.outlineWidth);
        const fundido = parseFloat(((f.maskImage || f.webkitMaskImage || '').match(/([\d.]+)px/) || [0, '0'])[1]);
        const lado = fila.getAttribute('data-desborda') || '';
        const q = e.getBoundingClientRect(), c = fila.getBoundingClientRect();
        return q.left - fuera >= c.left + (/izq|ambos/.test(lado) ? fundido : 0) - 0.5
          && q.right + fuera <= c.right - (/der|ambos/.test(lado) ? fundido : 0) + 0.5
          && q.top - fuera >= c.top - 0.5 && q.bottom + fuera <= c.bottom + 0.5;
      }, undefined, 2_000);
      vistas.push(`${(await pagina.evaluate(() => document.activeElement.textContent.trim()))}${entera ? '' : ' (cortada)'}`);
    }
    return vistas;
  };
  const vistas = await tabularLaFila(page);
  ok(vistas.length === 5 && vistas.every(v => !v.endsWith('(cortada)')),
     `  y con el tabulador, cada pestaña sale entera, con su anillo, fuera del borde que se desvanece: ${vistas.join(', ')}`);
  // La que no cabe entre los dos bordes desvanecidos, a 320 px con la letra muy
  // grande y el espaciado de quien lee (WCAG 1.4.12): apartada del izquierdo,
  // «Registro administrativo» se saldría por el derecho. Sale entera con su
  // anillo, y sin desvanecer, que la taparía a medias.
  {
    const estrecha = await ir('Participante', 'Votación', '/#/auditoria#contribuciones', { viewport: { width: 320, height: 640 } });
    await letraDeLaCasa(estrecha, 'muy-grande');
    await estrecha.addStyleTag({ content: ESPACIADO });
    await dosFotogramas(estrecha);
    const anchas = await estrecha.evaluate(() => {
      const fila = document.querySelector('[appBarraPestanas]');
      const borde = parseFloat(getComputedStyle(fila).scrollPaddingLeft) || 0;
      return [...fila.querySelectorAll('a')].filter(a => a.getBoundingClientRect().width + 2 * (borde + 4) > fila.getBoundingClientRect().width)
        .map(a => a.textContent.trim());
    });
    const enLaEstrecha = await tabularLaFila(estrecha);
    ok(anchas.length > 0 && enLaEstrecha.length === 5 && enLaEstrecha.every(v => !v.endsWith('(cortada)')),
       `  y a 320 px, con la letra muy grande y el espaciado de quien lee, también la que no cabe entre los bordes (${anchas.join(', ') || 'ninguna'}): ${enLaEstrecha.join(', ')}`);
    await estrecha.close();
  }
  ok((await anillosTrasTabular(page)).length === 0, '  y el anillo del ejemplo plegado de la lista cabe en su tarjeta');
  await page.locator('details summary').first().click(); await asentado(page, 200);
  const abierto = await anillosTrasTabular(page);
  ok(abierto.length === 0, '    y desplegado, el suyo y el de todo lo que enseña' + (abierto.length ? ': ' + abierto.join('; ') : ''));
  // Con el ratón, la pestaña que asoma se pulsa a la primera: la fila no se
  // mueve al enfocarla, o la sacaría de debajo antes de soltar.
  await page.goto(URL + '/#/auditoria#participantes'); await quieto(page);
  const referentes = page.locator('[appBarraPestanas] a', { hasText: 'Referentes' });
  await referentes.evaluate(a => {
    const fila = a.closest('[appBarraPestanas]');
    fila.scrollLeft += a.getBoundingClientRect().left - (fila.getBoundingClientRect().right - 36);
  });
  await dosFotogramas(page);
  const donde = await referentes.evaluate(a => {
    const q = a.getBoundingClientRect(), c = a.closest('[appBarraPestanas]').getBoundingClientRect();
    return q.left < c.right - 30 && q.right > c.right ? { x: c.right - 18, y: q.top + q.height / 2 } : null;
  });
  if (donde) await page.mouse.click(donde.x, donde.y);
  ok(donde && await hasta(page, () => location.hash.endsWith('#referentes')),
     '  y con el ratón, «Referentes», asomada por el borde, se pulsa a la primera');
  await page.close();
}
{
  const page = await ir('Anfitrión', 'Registro');
  await svc(page, (s) => s.convocarComicio('Coro de cámara', s.iniciosConvocables('UTC', 0, 1)[0]) === 'ok');
  await page.goto(URL + '/#/panel-anfitrion'); await quieto(page);
  const filas = await page.locator('[data-comicio]').count();
  const recortados = await anillosTrasTabular(page);
  ok(filas === 2 && recortados.length === 0,
     `con dos comicios en la casa, el anillo de cada una de sus ${filas} filas cabe en la lista` + (recortados.length ? ': ' + recortados.join('; ') : ''));
  await page.close();
}

{
  // En el teléfono, las tablas de los manuales van en fichas, a ras de su
  // carril, que si cabe no recorta.
  const page = await ir('Participante', 'Votación', '/#/manual/indice', { viewport: { width: 390, height: 844 } });
  const fichas = await page.evaluate(() => getComputedStyle(document.querySelector('.carril-manual thead')).position === 'absolute');
  const enElIndice = await anillosTrasTabular(page);
  ok(fichas && enElIndice.length === 0,
     `en el índice de los manuales, en fichas, el anillo de cada enlace cabe en su carril` + (enElIndice.length ? ': ' + enElIndice.join('; ') : ''));
  await page.close();
}
{
  // Y lo que asoma a medias por el borde de un carril corrido: el navegador no
  // desplaza al enfocarlo lo que ya asoma, y el carril lo trae entero, con su
  // anillo. Con el espaciado de quien lee (WCAG 1.4.12), a 800 px la tabla de
  // Espacios desborda un poco: corrida hasta el final, su cabecera «ID» asoma a
  // medias por la izquierda. Con el de fábrica, cabe.
  const page = await ir('Técnico', null, '/#/espacios', { viewport: { width: 800, height: 1024 } });
  await page.addStyleTag({ content: ESPACIADO });
  await dosFotogramas(page);
  await page.locator('.marco-tabla th.pista').first().focus();
  await page.keyboard.press('Tab');
  const corrido = await page.locator('.marco-tabla').evaluate((m) => { m.scrollLeft = m.scrollWidth; return m.scrollLeft; });
  // Lo que asoma de «ID» antes de volver a él: ni entero ni escondido.
  const asoma = await page.locator('.marco-tabla th.pista').first().evaluate((e) => {
    const r = e.getBoundingClientRect(), m = e.closest('.marco-tabla'), borde = m.getBoundingClientRect().left + m.clientLeft;
    return { asoma: Math.round(r.right - borde), ancho: Math.round(r.width) };
  });
  await page.keyboard.press('Shift+Tab'); await dosFotogramas(page);
  const id = await page.evaluate(() => {
    const e = document.activeElement, m = e.closest('.marco-tabla');
    return { nombre: e.getAttribute('aria-label'), desde: Math.round(e.getBoundingClientRect().left - m.getBoundingClientRect().left - m.clientLeft) };
  });
  const recortado = await page.evaluate(anillosRecortados, { todo: false });
  ok(corrido > 0 && asoma.asoma > 0 && asoma.asoma < asoma.ancho && id.nombre === 'Identificador' && id.desde >= 0 && recortado.length === 0,
     `con la tabla corrida ${corrido} px, que deja asomar ${asoma.asoma} de los ${asoma.ancho} px de «ID», Mayúsculas+Tab lleva a «${id.nombre}» entera, a ${id.desde} px del borde de su carril, con su anillo` + (recortado.length ? ': ' + recortado.join('; ') : ''));
  await page.close();
}

{
  // Con más contraste, el anillo es de 3 px y sale 5 de su caja: el aire que
  // se le deja ha de bastar también entonces. Y el marco de una tabla que cabe
  // no se come el de sus cabeceras con globo, que va por dentro: ni recorta ni
  // se desplaza.
  const page = await ir('Participante', 'Votación');
  await page.emulateMedia({ contrast: 'more' });
  for (const ruta of ['comunicacion', 'manual/participante', 'auditoria#participantes']) {
    await page.goto(URL + '/#/' + ruta); await quieto(page);
    const recortados = await anillosTrasTabular(page);
    const cabe = ruta.startsWith('auditoria') ? await page.locator('.marco-tabla').first().evaluate((m) => m.hasAttribute('data-cabe') && getComputedStyle(m).overflowX === 'visible') : true;
    ok(cabe && recortados.length === 0,
       `con más contraste, en #/${ruta}, el anillo de 3 px de cada cosa enfocable cabe` + (cabe ? '' : ' (la tabla no cabe: no se mira su marco)') + (recortados.length ? ': ' + recortados.join('; ') : ''));
  }
  // Y con la letra muy grande, que agranda la esquina de las tarjetas: en el
  // ejemplo plegado de la lista, la esquina del resumen recortaría la del
  // anillo, que va por dentro.
  await page.goto(URL + '/#/auditoria#contribuciones'); await quieto(page);
  await conLetra(page, MUY_GRANDE);
  const plegado = await page.locator('details summary').count();
  const conLaLetra = await anillosTrasTabular(page);
  ok(plegado > 0 && conLaLetra.length === 0,
     'y con la letra muy grande, el del resumen del ejemplo plegado de la lista, y el de lo demás' + (plegado ? '' : ' (no hay ejemplo plegado)') + (conLaLetra.length ? ': ' + conLaLetra.join('; ') : ''));
  await page.close();
}

// Lo que recorta el borde de la ventana: los destinos de la navegación de abajo
// llegan a él, y su anillo va por dentro, sin pisar el icono ni el rótulo. Con
// los cinco roles, de pie y tumbado, y a 320 px con la letra muy grande.
console.log('\n— Y lo que llega al borde de la ventana lo lleva por dentro —');
{
  const anillo = (page) => page.evaluate(() => {
    const e = document.activeElement, s = getComputedStyle(e), q = e.getBoundingClientRect();
    const fuera = parseFloat(s.outlineOffset) + parseFloat(s.outlineWidth);
    const anillo = { l: q.left - fuera, t: q.top - fuera, r: q.right + fuera, b: q.bottom + fuera };
    const dentroDe = Math.max(0, -parseFloat(s.outlineOffset));
    // Lo que el anillo, por dentro, no puede pisar: el icono y el rótulo visible.
    const pisa = [...e.querySelectorAll('.destino-icono, .destino-rotulo')]
      .filter((x) => x.checkVisibility() && x.getBoundingClientRect().width > 1)
      .some((x) => {
        const r = x.getBoundingClientRect();
        return r.left < q.left + dentroDe - 0.5 || r.right > q.right - dentroDe + 0.5 || r.top < q.top + dentroDe - 0.5 || r.bottom > q.bottom - dentroDe + 0.5;
      });
    return { nombre: (e.getAttribute('aria-label') || e.textContent).trim().replace(/\s+/g, ' '), pisa,
      entero: anillo.l >= -0.5 && anillo.t >= -0.5 && anillo.r <= innerWidth + 0.5 && anillo.b <= innerHeight + 0.5 };
  });
  const malos = [];
  let vistos = 0;
  for (const [rol, fase, ancho, alto, letra] of [['Participante', 'Votación', 390, 844, ''], ['Gestor', 'Votación', 390, 844, ''],
    ['Anfitrión', 'Votación', 390, 844, ''], ['Técnico', null, 390, 844, ''], ['Propietario', null, 390, 844, ''],
    ['Anfitrión', 'Votación', 844, 390, ''], ['Participante', 'Votación', 667, 375, ''], ['Anfitrión', 'Votación', 320, 640, MUY_GRANDE]]) {
    const page = await ir(rol, fase, null, { viewport: { width: ancho, height: alto } });
    if (letra) await conLetra(page, letra);
    const destinos = page.locator('app-navegacion-inferior .destino-inferior');
    const n = await destinos.count();
    for (let i = 0; i < n; i++) {
      // Como con el teclado: el foco, delante, y un tabulador.
      await tabularDesdeAntes(page, destinos.nth(i));
      const a = await anillo(page);
      vistos++;
      if (!a.entero || a.pisa) malos.push(`${rol} a ${ancho} × ${alto}${letra ? ' con la letra muy grande' : ''}: «${a.nombre}»${a.entero ? '' : ' sale de la ventana'}${a.pisa ? ' pisa su icono o su rótulo' : ''}`);
    }
    await page.close();
  }
  ok(vistos >= 30 && malos.length === 0,
     `en la navegación de abajo, el anillo de los ${vistos} destinos enfocados queda entero dentro de la ventana, sin pisar icono ni rótulo` + (malos.length ? ': ' + malos.join('; ') : ''));

  // «Saltar al contenido» aparece encima de lo que haya (en el acceso, el
  // escenario, oscuro): su anillo va por dentro, del color de su letra.
  for (const esquema of ['light', 'dark']) {
    const page = await nuevaSesion({ viewport: { width: 1280, height: 800 } });
    await page.emulateMedia({ colorScheme: esquema });
    await page.goto(URL + '/#/login'); await quieto(page);
    await tabularDesdeAntes(page);
    const s = await page.evaluate(() => {
      const e = document.activeElement, cs = getComputedStyle(e);
      return { saltar: e.hasAttribute('data-saltar'), color: cs.color, anillo: cs.outlineColor, dentro: parseFloat(cs.outlineOffset) + parseFloat(cs.outlineWidth) <= 0 };
    });
    ok(s.saltar && s.anillo === s.color && s.dentro,
       `en ${esquema === 'light' ? 'claro' : 'la tinta'}, «Saltar al contenido» lleva el anillo por dentro y del color de su letra (${s.anillo}; su letra, ${s.color})`);
    await page.close();
  }
}

// Lo que se despliega va al alto del dedo: el desplegable y el título que se
// despliega, a 44 px. La nota, «Por qué», a 24 como poco y no a 44, que
// alargaría los ajustes. Se miden donde están: las salas de publicación (a
// 768 px) y de votación, «Cómo se hace» en Permisos a 390 px y las notas de la
// Configuración del servicio, a 390 y a 1024.
console.log('\n— Lo que se despliega, al alto del dedo; y las notas, a 24 —');
{
  const altos = (page) => page.evaluate(() => Object.fromEntries(['desplegable', 'desplegable-titulo', 'desplegable-nota'].map((c) => [c,
    [...document.querySelectorAll(`main button.${c}`)].filter((e) => e.checkVisibility())
      .map((e) => ({ texto: e.textContent.replace(/\s+/g, ' ').trim(), alto: Math.round(e.getBoundingClientRect().height * 10) / 10 }))])));
  const decir = (l) => l.map((x) => `«${x.texto}», ${x.alto} px`).join(', ');
  const casos = [
    ['Participante', 'Publicación', '/#/publicar', 768, 'desplegable', /^Las reglas de la sala/],
    ['Participante', 'Votación', '/#/votar', 1280, 'desplegable', /^¿Por qué esta pareja\?/],
    ['Anfitrión', 'Votación', '/#/permisos', 390, 'desplegable-titulo', /^Cómo se hace/]
  ];
  for (const [rol, fase, ruta, ancho, clase, nombre] of casos) {
    const page = await ir(rol, fase, null, { viewport: { width: ancho, height: 900 }, etiqueta: 'desplegables' });
    if (rol === 'Participante') await activarCuenta(page);
    await page.goto(URL + ruta); await quieto(page);
    const m = await altos(page);
    const buscado = m[clase].find((x) => nombre.test(x.texto));
    const bajos = [...m.desplegable, ...m['desplegable-titulo']].filter((x) => x.alto < 44);
    ok(buscado && buscado.alto >= 44 && bajos.length === 0,
       `${ruta}, a ${ancho} px: «${buscado?.texto ?? nombre.source}» mide ${buscado?.alto ?? 'nada'} px` + (bajos.length ? `; bajos: ${decir(bajos)}` : ''));
    await page.close();
  }
  const page = await ir('Propietario', null, '/#/servicio', { etiqueta: 'notas' });
  for (const ancho of [390, 1024]) {
    await alAncho(page, ancho, 900);
    const notas = (await altos(page))['desplegable-nota'];
    ok(notas.length >= 3 && notas.every((x) => x.alto >= 24 && x.alto < 44),
       `en la Configuración del servicio, a ${ancho} px, los ${notas.length} «Por qué» miden entre 24 y 44 px: ${[...new Set(notas.map((x) => x.alto))].join(', ')}`);
  }
  await page.close();
}

// La sonda pasa axe a mitad de paseo, con la página desplazada. Lo que asoma
// bajo lo que flota no lo cuenta como pequeño (`sinLoQueFlota`, en comun.mjs):
// está ahí de paso, al desplazar. Se pone a prueba en páginas hechas a mano,
// que no dependen de dónde caen los botones de la aplicación: una barra de
// 56 px pegada arriba, con un botón a lo ancho, y en cada escena un botón a
// 21 px de arriba, al que el de la barra tapa 27 px y deja asomar 9.
console.log('\n— Para la sonda, lo que pasa bajo lo que flota no es pequeño —');
{
  const page = await nuevaSesion({ viewport: { width: 800, height: 600 }, etiqueta: 'flota' });
  const escena = async (cuerpo, colocar) => {
    await page.setContent(`<!doctype html><html lang="es"><head><title>Lo que flota</title><style>
      body { margin: 0; font: 16px sans-serif; }
      button { box-sizing: border-box; height: 36px; padding: 0; border: 1px solid; }
      header { position: sticky; top: 0; height: 56px; background: #fff; z-index: 2; }
      header button { position: absolute; left: 0; top: 8px; width: 800px; height: 40px; }
      .carril { overflow-x: auto; margin-top: 400px; }
      table { border-collapse: collapse; table-layout: fixed; }
      td { padding: 0; height: 36px; }
      td:last-child { position: sticky; right: 0; background: #fff; }
      td button { width: 84px; }
    </style></head><body><header><button>Tu cuenta</button></header>
      <main><h1>Lo que flota</h1>${cuerpo}<div style="height: 2000px"></div></main></body></html>`);
    await page.addScriptTag({ content: AXE });
    await page.evaluate(colocar);
    const pequeno = async (sinLoQueFlota) => (await page.evaluate(infraccionesDeAxe, { sinLoQueFlota }))
      .filter((v) => v.id === 'target-size').flatMap((v) => v.nodos).find((n) => n.donde === '#objetivo')?.resumen ?? '';
    return { axe: await pequeno(false), sonda: await pequeno(true) };
  };
  const arriba = () => window.scrollBy(0, document.querySelector('#objetivo').getBoundingClientRect().top - 21);
  // La acción de una tabla que cabe, en su columna pegada a la derecha, como en
  // #/espacios: pegada a lo ancho, sube con la página y pasa bajo la barra.
  const pegadaALaDerecha = await escena(`<div class="carril" style="width: 800px"><table style="width: 800px">
    <tr><td>Una casa</td><td style="width: 100px"><button id="objetivo">Acceder</button></td></tr></table></div>`, arriba);
  ok(pegadaALaDerecha.axe && !pegadaALaDerecha.sonda,
     `el botón de la columna pegada a la derecha que sube bajo la barra es pequeño para axe (${pegadaALaDerecha.axe || 'no lo es'}) y no para la sonda`);
  // Lo mismo a lo ancho, bajo la columna pegada: el de en medio, a 10 px de
  // pasar entero bajo ella.
  const aLoAncho = await escena(`<div class="carril" style="width: 400px"><table style="width: 800px">
    <colgroup><col style="width: 600px"><col style="width: 100px"><col style="width: 100px"></colgroup>
    <tr><td>Una casa</td><td><button id="objetivo">Medio</button></td><td><button>Acceder</button></td></tr></table></div>`,
    () => { document.querySelector('.carril').scrollLeft = 310; });
  ok(aLoAncho.axe && !aLoAncho.sonda,
     `ni el que pasa a lo ancho bajo la columna pegada (${aLoAncho.axe || 'no lo es'})`);
  // Pero lo pegado arriba como la barra no pasa bajo ella al desplazar: si lo
  // tapa, lo tapa siempre, y cuenta.
  const pegadoArriba = await escena(`<div style="position: sticky; top: 21px; z-index: 1; width: 84px; margin: 400px 0 0 600px">
    <button id="objetivo">Pegado</button></div>`, () => window.scrollBy(0, 600));
  ok(pegadoArriba.axe && pegadoArriba.sonda,
     `y lo pegado arriba que la barra tapa siempre sí es pequeño para la sonda (${pegadoArriba.sonda || 'no lo es'})`);
  // Lo pegado abajo, en cambio, como la barra de guardar de #/espacio, solo se
  // queda quieto en su borde: antes de llegar a él sube con su formulario, y
  // pasa bajo la barra como lo demás.
  const pegadoAbajo = await escena(`<div style="position: sticky; bottom: 0; width: 84px; margin: 400px 0 0 600px">
    <button id="objetivo">Volver</button></div>`, arriba);
  ok(pegadoAbajo.axe && !pegadoAbajo.sonda,
     `ni lo pegado abajo que, lejos de su borde, sube bajo la barra (${pegadoAbajo.axe || 'no lo es'})`);
  // Dos filtros de 22 px, uno sobre otro, con la página desplazada: el de
  // arriba, por encima de la ventana, y el otro, bajo la barra. axe mide su
  // aire con lo que ve de ellos, como en #/verificacion; ahí nadie los ve ni
  // los pulsa.
  const filtros = (hueco) => `<div style="display: flex; flex-direction: column; align-items: flex-start; gap: ${hueco}px; margin-top: 400px">
    <button id="objetivo" style="height: 22px; width: 95px">Pendientes</button><button style="height: 22px; width: 104px">Verificadas</button></div>`;
  const fuera = await escena(filtros(8), () => window.scrollBy(0, document.querySelector('#objetivo').getBoundingClientRect().top + 31));
  ok(fuera.axe && !fuera.sonda,
     `el filtro por encima de la ventana, con su vecino bajo la barra, es pequeño para axe (${fuera.axe || 'no lo es'}) y no para la sonda`);
  // A la vista, sin aire entre ellos, sí lo es.
  const juntos = await escena(filtros(1), () => window.scrollBy(0, document.querySelector('#objetivo').getBoundingClientRect().top - 200));
  ok(juntos.axe && juntos.sonda, `y a la vista, a 1 px de su vecino, también para la sonda (${juntos.sonda || 'no lo es'})`);
  await page.close();
}

await fin();
