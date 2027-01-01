// El paquete de producción arranca y se recorre, servido tal cual se publicaría.
//
// Las demás conducen la aplicación en desarrollo y `compila` lee el paquete sin
// arrancarlo; ninguna vería lo que solo falla en producción (código optimizado,
// un trozo, manual o tipografía que no llega). Se compila como `npm run build`,
// se sirve como estático y se recorre sin errores en consola ni peticiones
// fallidas, hasta cada sala diferida, con un rol que la abre. Y también:
//   - el pie lleva al diseño y al código, y no dice versión;
//   - con la red lenta, ningún trozo del arranque se pide tarde;
//   - las dos políticas de seguridad bloquean código colado en un atributo y
//     una imagen de fuera, y las huellas del índice, el guion principal y el
//     trozo de una sala cambiados;
//   - sus cabeceras impiden enmarcarla y guardan lo que lleva su huella;
//   - una dirección que no existe es un 404, y su página lo dice y lleva a la
//     portada;
//   - mientras llega, se ve la cabecera de la portada, sin destello en oscuro;
//   - sin JavaScript, o sin el trozo principal, sale su aviso;
//   - nada de lo que piden sus pestañas sale del servidor.
//
// Sin `svc` ni las esperas de `comun.mjs`: usan `window.ng`, que en producción
// no existe (se comprueba).
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { abrirNavegador, compilarProduccion, fueraDe, trozosDelArranque, vigilar, CLAVES, SIN_AVISO } from './comun.mjs';
import { servirEstatico } from '../herramientas/estatico.mjs';
import { CODIGO_DE_LA_DEMO, DISENO_DE_POLIVOZ } from '../src/components/ui/direcciones.ts';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');

// Se compila antes de abrir el navegador; si falla, se muestra el final de la
// salida de la compilación.
console.log('\n— El paquete de producción se compila aparte —');
// La de `compila` (`compilarProduccion`), en otra carpeta que se borra al
// salir.
const desde = Date.now();
const { compilado, metafile, raiz } = compilarProduccion('zovilop-paquete-');
if (compilado.status !== 0 || !raiz || !metafile) {
  const dijo = ((compilado.stdout || '') + (compilado.stderr || '') + (compilado.error?.message || '')).trim().split('\n').slice(-30).join('\n');
  throw new Error(`\`ng build\` terminó con ${compilado.status} ${raiz ? 'aunque' : 'sin'} dejar su \`index.html\`${metafile ? '' : ' (ni su metafile)'}:\n${dijo}`);
}
console.log(`  (compilado en ${Math.round((Date.now() - desde) / 1000)} s)`);
// Los trozos que el arranque importa al cargarse, del metafile (como `compila`).
const delArranque = trozosDelArranque(metafile);

const { b, ok, fin } = await abrirNavegador({ width: 1280, height: 900 });
// Lo que la consola y la red apuntan por el camino, que se cuenta al final de
// una vez. Va aparte de lo que suspende `ok`, que llega a `fin`.
const errores = [];

// Servido como estático, tal cual (`herramientas/estatico.mjs`, el mismo de
// `npm run preview`).
const servidor = await servirEstatico(raiz);
const BASE = `http://127.0.0.1:${servidor.address().port}`;

// Todo lo que piden sus pestañas, desde antes de su primera carga, para ver al
// final que nada sale de este servidor.
const pedidas = [];
const oir = (p) => p.on('request', (r) => pedidas.push(r.url()));

const page = await b.newPage({ viewport: { width: 1280, height: 900 } });
page.setDefaultNavigationTimeout(90_000);
oir(page);
await vigilar(page, errores, 'paquete');
const trozos = [];
page.on('request', r => { if (/\/chunk-[^/]+\.js$/.test(r.url())) trozos.push(r.url()); });
// El aviso de la DEMO tapa la portada tres segundos; se aparta como en las demás.
await page.addInitScript(SIN_AVISO);

console.log('\n— La portada —');
await page.goto(BASE + '/#/');
await page.locator('app-portada h1').first().waitFor();
ok(/Zovilop|diálogo/i.test(await page.locator('app-portada').innerText()), 'la portada se pinta');
// El sello de dominio público dice a la vista lo mismo que al oído.
const sello = await page.evaluate(() => {
  const s = document.querySelector('app-portada [role="img"]');
  return s && { oido: s.getAttribute('aria-label'), visto: s.innerText.replace(/\s+/g, ' ').trim() };
});
ok(!!sello && sello.visto.toLocaleLowerCase('es') === sello.oido.toLocaleLowerCase('es'),
   `y su sello dice a la vista lo que se oye («${sello?.visto}», «${sello?.oido}»)`);
// El pie lleva al diseño y al código, que se abren aparte, y no dice versión:
// la DEMO publicada es la de su dirección.
const pie = await page.evaluate(() => ({
  enlaces: [...document.querySelectorAll('app-pie a')].map(a => ({ texto: a.innerText.replace(/\s+/g, ' ').trim(), href: a.getAttribute('href'), aparte: a.target === '_blank' })),
  texto: document.querySelector('app-pie footer')?.innerText ?? ''
}));
ok(pie.enlaces.map(e => e.href).join() === [DISENO_DE_POLIVOZ, CODIGO_DE_LA_DEMO].join() && pie.enlaces.every(e => e.aparte)
   && !/versi[oó]n|\d{2}\/\d{2}\/\d{4}/i.test(pie.texto),
   `y su pie lleva al diseño y al código, sin decir versión (${pie.enlaces.map(e => `«${e.texto}»`).join(', ')})`);
ok(await page.evaluate(() => typeof window.ng === 'undefined'),
   'y sin la interfaz de depuración, que es lo que impide conducirlo como a las demás');
ok(await page.locator('[data-sin-arranque]').count() === 0,
   'y arrancada, sin el aviso de un arranque fallido, que se quita al arrancar');
ok(await page.evaluate(() => document.fonts.ready.then(() => [...document.fonts].some(f => f.status === 'loaded'))),
   'y con sus tipografías cargadas');
// La hoja entera llega aparte de lo imprescindible, que va dentro del índice, y
// la pone en su sitio un guion que la política admite por su huella. Si no se
// ejecutara, la página se quedaría con lo imprescindible, sin un error.
const hojas = await page.evaluate(() => [...document.querySelectorAll('link[rel="stylesheet"]')]
  .map(l => ({ medio: l.media, pendiente: l.hasAttribute('ngcspmedia') })));
ok(hojas.length > 0 && hojas.every(h => !h.pendiente && h.medio !== 'print'),
   `y con su hoja de estilos entera puesta (${JSON.stringify(hojas)})`);

console.log('\n— Con la red lenta, los trozos del arranque se piden con él —');
// Con 150 ms por ida y vuelta, los de una 4G lenta. Si el arranque se parte, el
// índice anuncia sus trozos y el navegador los pide mientras lee la página: uno
// sin anunciar se pediría después de que llegue el arranque.
const lenta = await b.newPage({ viewport: { width: 390, height: 844 } });
oir(lenta);
await vigilar(lenta, errores, 'red lenta');
await lenta.addInitScript(SIN_AVISO);
const red = await lenta.context().newCDPSession(lenta);
await red.send('Network.enable');
await red.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: -1, uploadThroughput: -1 });
await lenta.goto(BASE + '/#/', { waitUntil: 'load' });
await lenta.locator('app-portada h1').first().waitFor();
const pedidos = await lenta.evaluate(() => performance.getEntriesByType('resource')
  .map(r => ({ fichero: r.name.split('/').pop(), pide: r.startTime, llega: r.responseEnd })));
const arranque = pedidos.find(p => /^main-[A-Z0-9]+\.js$/.test(p.fichero));
const tarde = delArranque.filter(t => !(pedidos.find(p => p.fichero === t)?.pide < arranque?.llega));
ok(!!arranque && tarde.length === 0,
   (delArranque.length
     ? `los ${delArranque.length} trozos que importa el arranque se piden antes de que llegue, a los ${Math.round(arranque?.llega ?? 0)} ms`
     : `el arranque llega a los ${Math.round(arranque?.llega ?? 0)} ms sin importar ningún trozo que pedir aparte`)
   + (tarde.length ? `; esperan a que llegue ${tarde.join(', ')}` : ''));
await lenta.close();

console.log('\n— El acceso —');
await page.goto(BASE + '/#/login');
await page.getByRole('button', { name: /^Participante/ }).click();
await page.getByRole('button', { name: /^Votación$/ }).click();
// Espera a que la pantalla pida clave, ofrezca alta o abra sesión, por el DOM.
const decidida = (p = page) => p.waitForFunction(() => {
  const visible = (el) => !!(el && el.offsetParent !== null);
  return visible(document.querySelector('#clave-de-alta'))
    || [...document.querySelectorAll('button')].some(x => visible(x) && /Crear cuenta|Retomar mi cuenta|Entrar en mi cuenta/.test(x.textContent || ''))
    || !location.hash.startsWith('#/login');
});
await decidida();
const clave = page.locator('#clave-de-alta');
if (await clave.isVisible()) { await clave.fill(CLAVES['Votación']); await decidida(); }
const alta = page.getByRole('button', { name: /Crear cuenta|Retomar mi cuenta|Entrar en mi cuenta/ });
if (await alta.count()) await alta.click();
await page.waitForURL(/#\/panel$/);
await page.locator('app-inicio-participacion').waitFor();
ok(/Asamblea general/.test(await page.locator('main').innerText()),
   'la cuenta DEMO entra en la asamblea del Ateneo y llega a su Inicio');

console.log('\n— Una sala diferida —');
const antes = trozos.length;
await page.locator('a[href^="#/auditoria"]').first().click();
await page.locator('app-transparencia').waitFor();
await page.waitForURL(/#\/auditoria/);
ok(trozos.length > antes, `la sala de Transparencia llega en su trozo (${trozos.length - antes} pedidos al entrar)`);
ok(/Transparencia/.test(await page.locator('app-transparencia').innerText()), 'y se pinta');

console.log('\n— Un manual —');
await page.goto(BASE + '/#/manual/participante');
await page.locator('article.manual h1').waitFor();
ok(/Manual del Participante/.test(await page.locator('article.manual h1').innerText()),
   'el manual del Participante se descarga del paquete y se lee');

console.log('\n— Una dirección cortada a media letra —');
// La compilación quita una llamada cuyo valor nadie usa, también la que solo se
// hace por si falla (`seLee`, en `errata.ts`): en desarrollo no se vería.
await page.goto(BASE + '/#/votaci%C3%B');
await page.waitForURL(/#\/(?:panel)?$/);
const cortada = await page.locator('[data-aviso-navegacion]').innerText({ timeout: 5000 }).catch(() => '');
ok(cortada === 'Esa dirección no existe: estás en Inicio.', `lleva al Inicio y lo dice, como en desarrollo («${cortada}»)`);

console.log('\n— Cada sala diferida, compilada —');
// Al juntar trozos, el empaquetador reescribe también las salas, y las demás
// comprobaciones las recorren en desarrollo, sin él. Aquí se entra en cada una
// con un rol que la abre y se espera a que se pinte. Cuáles son lo dice
// `app.routes.ts`, y la etiqueta de cada una, su componente.
const rutas = readFileSync(join(RAIZ, 'src/app.routes.ts'), 'utf8');
const salas = rutas.split(/\bpath:/).slice(1).flatMap((ruta) => {
  const camino = ruta.match(/^\s*'([^']*)'/)?.[1];
  const de = ruta.match(/loadComponent:\s*\(\)\s*=>\s*import\('\.\/([^']+)'\)/)?.[1];
  if (camino === undefined || !de) return [];
  return [{ camino, etiqueta: readFileSync(join(RAIZ, 'src', de + '.ts'), 'utf8').match(/selector:\s*'([^']+)'/)?.[1] }];
});
const difiere = (rutas.match(/loadComponent:/g) || []).length;
// Quién entra en cuáles: los de una casa, por una fase; la Dirección y el
// Técnico, sin ella; las públicas, sin sesión.
const QUIEN = [
  ['Participante', 'Votación', ['panel', 'votar', 'publicar', 'auditoria', 'comunicacion', 'ayuda', 'manual/:fichero', 'mi-perfil']],
  ['Gestor', 'Votación', ['panel-gestor', 'verificacion']],
  ['Anfitrión', 'Registro', ['panel-anfitrion', 'espacio', 'permisos']],
  ['Técnico', null, ['panel-tecnico', 'espacios']],
  ['Propietario', null, ['panel-propietario', 'servicio']],
  [null, null, ['manifiesto', 'metodologia']]
];
const repartidas = QUIEN.flatMap(([, , caminos]) => caminos);
const sinQuien = salas.filter(s => !repartidas.includes(s.camino)).map(s => s.camino);
const sinSala = repartidas.filter(c => !salas.some(s => s.camino === c));
ok(salas.length === difiere && salas.every(s => s.etiqueta) && !sinQuien.length && !sinSala.length,
   `las ${salas.length} salas que difiere \`app.routes.ts\` (${difiere}) tienen quien entre en ellas`
   + (sinQuien.length ? `; nadie entra en ${sinQuien.join(', ')}` : '') + (sinSala.length ? `; ya no son salas ${sinSala.join(', ')}` : ''));
// Por el ancla, como un enlace, que deja la sesión en la pestaña. Devuelve qué
// salió torcido, o nada.
const abrir = async (visita, camino) => {
  const destino = camino.replace(':fichero', 'participante');
  const etiqueta = salas.find(s => s.camino === camino)?.etiqueta;
  await visita.evaluate((d) => { location.hash = '#/' + d; }, destino);
  // Hasta que se pinte o el acceso la desvíe.
  await visita.waitForFunction(([e, d]) => !location.hash.startsWith('#/' + d) || !!document.querySelector(e),
    [etiqueta ?? 'sin-etiqueta', destino], { timeout: 30_000 }).catch(() => {});
  const { llegada, pintada } = await visita.evaluate((e) => ({ llegada: location.hash, pintada: !!document.querySelector(e) }), etiqueta ?? 'sin-etiqueta');
  if (!llegada.startsWith('#/' + destino)) return `${destino}: acaba en ${llegada}`;
  return pintada ? '' : `${destino}: sin ${etiqueta}`;
};
const torcidas = [];
let cebo = '';
for (const [rol, fase, caminos] of QUIEN) {
  const visita = await b.newPage({ viewport: { width: 1280, height: 900 } });
  oir(visita);
  await vigilar(visita, errores, `salas de ${rol ?? 'nadie'}`);
  await visita.addInitScript(SIN_AVISO);
  await visita.goto(BASE + '/#/' + (rol ? 'login' : ''));
  if (rol) {
    await visita.getByRole('button', { name: new RegExp('^' + rol) }).click();
    if (fase) {
      await visita.getByRole('button', { name: new RegExp('^' + fase + '$') }).click();
      await decidida(visita);
      const suClave = visita.locator('#clave-de-alta');
      if (await suClave.isVisible()) { await suClave.fill(CLAVES[fase]); await decidida(visita); }
      const suAlta = visita.getByRole('button', { name: /Crear cuenta|Retomar mi cuenta|Entrar en mi cuenta/ });
      if (await suAlta.count()) await suAlta.click();
    }
    await visita.waitForFunction(() => !location.hash.startsWith('#/login'));
  }
  for (const camino of caminos) {
    const torcida = await abrir(visita, camino);
    if (torcida) torcidas.push(`${torcida} (${rol ?? 'sin sesión'})`);
  }
  // El detector, con una que no le toca: la del Propietario, desde un
  // Participante, la desvía el acceso.
  if (rol === 'Participante') cebo = await abrir(visita, 'servicio');
  await visita.close();
}
ok(torcidas.length === 0,
   `y todas se abren con el paquete compilado y se pintan, sin que el acceso las desvíe${torcidas.length ? ': ' + torcidas.join(', ') : ''}`);
ok(/^servicio: acaba en #\/(?!servicio)/.test(cebo),
   `  y el detector ve la desviada: la del Propietario, pedida por un Participante (${cebo || 'no la vio'})`);

console.log('\n— Su política de seguridad actúa —');
// Que el índice la lleva lo mira `compila`; que no estorba, la consola del
// recorrido. Aquí, que actúa: el código colado en un atributo, como el de un
// texto pintado sin escapar, no se ejecuta. En otra pestaña, porque la consola
// apunta el veto, que aquí es lo esperado.
const aparte = await b.newPage({ viewport: { width: 1280, height: 900 } });
const deAparte = [];
oir(aparte);
await vigilar(aparte, deAparte, 'colado');
await aparte.addInitScript(SIN_AVISO);
await aparte.goto(BASE + '/#/');
await aparte.locator('app-portada h1').first().waitFor();
const colado = await aparte.evaluate(() => new Promise((listo) => {
  window.__zovColado = false;
  const visto = (veto) => listo({ ejecutado: window.__zovColado, veto });
  document.addEventListener('securitypolicyviolation', (e) => visto(e.effectiveDirective), { once: true });
  document.body.insertAdjacentHTML('beforeend', '<img alt="" src="data:," onerror="window.__zovColado = true">');
  setTimeout(() => visto(null), 3000);
}));
ok(!colado.ejecutado && colado.veto === 'script-src-attr',
   `el código colado en un atributo no se ejecuta: el navegador lo para por \`script-src-attr\` (${JSON.stringify(colado)})`);
await aparte.close();
// El veto se apunta con las palabras de cada versión de Chromium; cualquier
// otro aviso sigue contando.
const VETO = /^console \(colado\): (?:Refused to execute inline event handler|Executing inline event handler violates)\b/;
errores.push(...deAparte.filter((f) => !VETO.test(f)));

// Y la de `index.html`, la de lo que no es un guion: una imagen de fuera,
// colada igual, no llega a pedirse. Sin ella, una imagen con una dirección de
// fuera sacaría datos de la pestaña; `terceros` y este recorrido solo lo
// verían al probar. En otra pestaña, que no se oye: lo que pide fuera es aquí
// lo esperado.
const conImagen = await b.newPage({ viewport: { width: 1280, height: 900 } });
const deFueraVisto = [];
await vigilar(conImagen, deFueraVisto, 'de fuera');
await conImagen.addInitScript(SIN_AVISO);
await conImagen.goto(BASE + '/#/');
await conImagen.locator('app-portada h1').first().waitFor();
const imagen = await conImagen.evaluate(() => new Promise((listo) => {
  document.addEventListener('securitypolicyviolation', (e) => listo({ veto: e.effectiveDirective, de: e.blockedURI }), { once: true });
  document.body.insertAdjacentHTML('beforeend', '<img alt="" src="https://example.org/zovilop.png">');
  setTimeout(() => listo(null), 3000);
}));
ok(imagen?.veto === 'img-src' && imagen.de.startsWith('https://example.org/'),
   `y una imagen de fuera colada no se pide: la para la de \`index.html\` por \`img-src\` (${JSON.stringify(imagen)})`);
await conImagen.close();
errores.push(...deFueraVisto.filter((f) => !/example\.org/.test(f)));

// Y la huella de cada guion, que lleva el índice
// (`"subresourceIntegrity": true`, en angular.json): el principal, cambiado
// por el camino con un renglón de más, ya no la da, y el navegador no lo
// ejecuta; la página dice que no ha podido arrancar. En otra pestaña, que no
// se oye: el veto es aquí lo esperado.
const cambiado = await b.newPage({ viewport: { width: 390, height: 844 } });
const deCambiado = [];
await vigilar(cambiado, deCambiado, 'cambiado');
await cambiado.addInitScript(SIN_AVISO);
await cambiado.route(/\/main-[A-Z0-9]+\.js$/, async (r) => {
  const servido = await r.fetch();
  await r.fulfill({ response: servido, body: (await servido.text()) + '\n;\n' });
});
await cambiado.goto(BASE + '/#/', { waitUntil: 'domcontentloaded' });
const noArranca = await cambiado.locator('[data-sin-arranque]').getByRole('heading', { name: 'Zovilop no ha podido arrancar' })
  .waitFor({ state: 'visible', timeout: 20_000 }).then(() => true, () => false);
const vetoDeLaHuella = deCambiado.some((f) => /integrity/.test(f) && /main-[A-Z0-9]+\.js/.test(f));
ok(noArranca && vetoDeLaHuella && await cambiado.locator('app-portada').count() === 0,
   'y el guion principal, cambiado por el camino, no se ejecuta: ya no da la huella que lleva el índice, y la página dice que no ha podido arrancar'
   + (vetoDeLaHuella ? '' : ` (la consola no apunta el veto: ${JSON.stringify(deCambiado)})`));
await cambiado.close();
errores.push(...deCambiado.filter((f) => !/integrity|main-[A-Z0-9]+\.js/.test(f)));

// Ni el trozo de una sala, que llega después y lleva su huella en el mapa de
// importación: cambiado igual, no se ejecuta, y la pantalla lo dice y ofrece
// repetir, como cuando no llega.
const otroTrozo = await b.newPage({ viewport: { width: 1280, height: 900 } });
const deOtroTrozo = [];
await vigilar(otroTrozo, deOtroTrozo, 'trozo cambiado');
await otroTrozo.addInitScript(SIN_AVISO);
await otroTrozo.route(/\/chunk-[^/]+\.js$/, async (r) => {
  const servido = await r.fetch();
  await r.fulfill({ response: servido, body: (await servido.text()) + '\n;window.__zovTrozo = true;\n' });
});
await otroTrozo.goto(BASE + '/#/metodologia');
const loDice = await otroTrozo.locator('[data-sala-fallida]').waitFor({ timeout: 20_000 }).then(() => true, () => false);
const vetoDelTrozo = deOtroTrozo.some((f) => /integrity/.test(f) && /chunk-/.test(f));
ok(vetoDelTrozo && loDice && await otroTrozo.evaluate(() => !window.__zovTrozo && !document.querySelector('app-metodologia')),
   `y el trozo de una sala, cambiado por el camino, tampoco, y la pantalla ${loDice ? 'lo dice' : 'no lo dice'}${vetoDelTrozo ? '' : ` (la consola no apunta el veto: ${JSON.stringify(deOtroTrozo.slice(0, 2))})`}`);
await otroTrozo.close();
errores.push(...deOtroTrozo.filter((f) => !/integrity|chunk-|dynamically imported module/.test(f)));

// Y sus cabeceras (`public/_headers`): otra página no puede enmarcarla, lo que
// lleva su huella en el nombre se guarda y el índice, no, y las demás van en
// todo. En otra pestaña, que no se oye: el veto es aquí lo esperado.
const ajena = await b.newPage();
await vigilar(ajena, [], 'ajena');
await ajena.setContent(`<iframe src="${BASE}/"></iframe>`);
const enmarcada = await (await ajena.locator('iframe').contentFrame()).locator('app-root').count();
await ajena.close();
const conHuella = new Set(pedidas.map((u) => new globalThis.URL(u).pathname).filter((r) => /\.(js|css|woff2)$/.test(r)));
const cabeceras = await Promise.all(['/', ...conHuella].map(async (r) => [r, (await fetch(BASE + r)).headers]));
const malGuardado = cabeceras.filter(([r, c]) => (r !== '/') !== /immutable/.test(c.get('cache-control') ?? '')).map(([r]) => r);
ok(enmarcada === 0 && conHuella.size > 0 && malGuardado.length === 0,
   `otra página no puede enmarcarla, y se guarda lo que lleva su huella en el nombre (${conHuella.size} ficheros), no el índice${malGuardado.length ? `; mal: ${malGuardado.join(', ')}` : ''}`);
const EN_TODO = { 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff' };
const sinPoner = cabeceras.flatMap(([r, c]) => Object.keys(EN_TODO).filter((n) => c.get(n) !== EN_TODO[n]).map((n) => `${n} en ${r}`));
ok(sinPoner.length === 0, `y todo lleva las demás: ${Object.keys(EN_TODO).join(', ')}${sinPoner.length ? `; falta ${sinPoner.slice(0, 3).join(', ')}` : ''}`);

// Quien olvida la almohadilla de una ruta pide un fichero que no está
// (`public/404.html`), y la página que lo dice le da por dónde seguir.
const perdida = await fetch(BASE + '/manifiesto'), loQueLee = await perdida.text();
ok(perdida.status === 404 && /Página no encontrada/.test(loQueLee) && /<a href="\/">/.test(loQueLee) && loQueLee.includes('/#/manifiesto'),
   `una dirección que no existe es un ${perdida.status}, y su página lo dice, enseña la forma de una dirección y lleva a la portada`);

console.log('\n— Si no arranca, lo dice —');
// El trozo principal que no llega (la red, un navegador que no lo entiende):
// la página no se queda en blanco. El aviso espera cinco segundos desde la
// carga, por si el arranque solo tarda, y entonces se ve. En otra pestaña, que
// no se oye: lo que falla es aquí lo esperado.
const sinArrancar = await b.newPage({ viewport: { width: 390, height: 844 } });
const deSinArrancar = [];
await vigilar(sinArrancar, deSinArrancar, 'sin arrancar');
await sinArrancar.addInitScript(SIN_AVISO);
await sinArrancar.route(/\/main-[A-Z0-9]+\.js$/, (r) => r.abort());
await sinArrancar.goto(BASE + '/#/login', { waitUntil: 'domcontentloaded' });
const avisoSinArranque = sinArrancar.locator('[data-sin-arranque]');
// Ni sale la cabecera de la portada, que en otra dirección no le toca.
const antesDelPlazo = await avisoSinArranque.isVisible() || await sinArrancar.locator('[data-primera-vista]').isVisible();
const llega = await avisoSinArranque.getByRole('heading', { name: 'Zovilop no ha podido arrancar' }).waitFor({ state: 'visible', timeout: 20_000 }).then(() => true, () => false);
const sinDesborde = await sinArrancar.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
ok(!antesDelPlazo && llega && sinDesborde && /Vuelve a cargar la página/.test(await avisoSinArranque.innerText())
   && await avisoSinArranque.locator('a').count() === 1,
   'sin el trozo principal, la página dice que no ha podido arrancar, qué hacer y dónde leer de qué trata, pasado su plazo y sin salirse de lado');
await sinArrancar.close();
errores.push(...deSinArrancar.filter((f) => !/main-[A-Z0-9]+\.js/.test(f)));

// Y una red lenta no es un fallo: con el trozo principal a doce segundos, más
// de lo que el aviso esperaría contado desde que se pinta la página, no sale,
// porque su plazo empieza con la carga, y la aplicación arranca. La página
// mira el aviso en cada fotograma desde que empieza a pintarse, y apunta si
// llega a verse; y de qué color es el fondo, que en oscuro lo es desde el
// primero, aunque la hoja entera tarde.
const principalLento = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, colorScheme: 'dark' });
const dePrincipalLento = [];
await vigilar(principalLento, dePrincipalLento, 'trozo principal lento');
await principalLento.addInitScript(SIN_AVISO);
await principalLento.addInitScript(() => {
  const mirar = () => {
    const aviso = document.querySelector('[data-sin-arranque]');
    if (aviso && getComputedStyle(aviso).visibility === 'visible') window.__avisoVisto = true;
    if (aviso) window.__plazoDeLaHoja ??= parseFloat(getComputedStyle(aviso).animationDelay);
    if (document.body) (window.__fondos ??= new Set()).add(getComputedStyle(document.body).backgroundColor);
    requestAnimationFrame(mirar);
  };
  requestAnimationFrame(mirar);
});
await principalLento.route(/\/main-[A-Z0-9]+\.js$/, async (r) => {
  // Espera fija: la red lenta es esto, el trozo principal retenido doce
  // segundos antes de dejarlo llegar.
  await new Promise((listo) => setTimeout(listo, 12_000));
  await r.continue();
});
await principalLento.route(/\/styles-[A-Z0-9]+\.css$/, async (r) => {
  // Espera fija: un segundo de fotogramas sin la hoja entera.
  await new Promise((listo) => setTimeout(listo, 1000));
  await r.continue();
});
const desdeLaLlegada = Date.now();
await principalLento.goto(BASE + '/#/', { waitUntil: 'commit' });
// Mientras tanto se ve la cabecera de la portada que lleva escrita el índice:
// qué dice y dónde, con su hoja y su letra, para compararla con la de verdad.
const cabecera = async (raiz) => {
  await principalLento.waitForFunction((r) => document.querySelector(r) && document.querySelector('link[rel="stylesheet"]').sheet, raiz);
  return principalLento.evaluate(async (r) => {
    // La letra se pide al medir: hasta entonces, nada la espera.
    document.body.getBoundingClientRect();
    await document.fonts.ready;
    return ['[data-logotipo]', '.destino', '[data-salida]', '.epigrafe', '.text-portada', '[data-definicion]', '.boton-52', '.boton-52 + span'].map((s) => {
      const e = document.querySelector(`${r} ${s}`), c = e?.getBoundingClientRect();
      return e?.checkVisibility() ? `«${e.textContent.trim()}» en ${[c.x, c.y, c.width, c.height].map(Math.round)}` : `${s} no se ve`;
    });
  }, raiz);
};
const escrita = await cabecera('[data-primera-vista]');
await principalLento.locator('[data-primera-vista] .boton-52').click();
const yaLleva = principalLento.url().endsWith('/#/login');
await principalLento.goBack({ waitUntil: 'commit' });
const arrancadaSinPrisa = await principalLento.waitForFunction(() => !document.querySelector('[data-sin-arranque]')
  && !!document.querySelector('app-root')?.children.length, null, { timeout: 30_000 }).then(() => true, () => false);
const tardo = Date.now() - desdeLaLlegada;
const avisoVisto = await principalLento.evaluate(() => window.__avisoVisto === true);
const plazoDeLaHoja = await principalLento.evaluate(() => window.__plazoDeLaHoja);
ok(arrancadaSinPrisa && !avisoVisto && tardo >= 11_000,
   `con el trozo principal a doce segundos, la aplicación arranca a los ${(tardo / 1000).toFixed(1).replace('.', ',')} s sin que salga el aviso de un arranque fallido`);
// Ni a 50 kbit/s, con los que la aplicación tarda 52 segundos: el plazo de la
// hoja cuenta desde que se pinta la página, y no desde la carga.
ok(plazoDeLaHoja >= 60, `y la hoja, que lo enseña si no se ejecuta ningún guion, espera ${plazoDeLaHoja} s, más de lo que tarda a 50 kbit/s`);
await principalLento.locator('[data-primera-vista]').waitFor({ state: 'detached' });
const suya = await cabecera('app-portada');
ok(escrita.join() === suya.join() && !/no se ve/.test(suya.join()) && yaLleva,
   `y entretanto se ve la cabecera de la portada, con las palabras y en el sitio de la suya, y su botón ya lleva al acceso (${escrita.find((e, i) => e !== suya[i]) ?? `${suya.length} partes`})`);
const fondos = await principalLento.evaluate(() => [...window.__fondos]);
ok(fondos.length === 1, `en oscuro, sin un destello en claro antes de que llegue la hoja (${fondos.join(', ')})`);
await principalLento.close();
errores.push(...dePrincipalLento);

console.log('\n— Sin JavaScript —');
// No arranca nada, y la página lo dice en vez de quedarse en blanco. En el
// teléfono más estrecho, con su letra y sin salirse de lado.
const sinScript = await (await b.newContext({ javaScriptEnabled: false, viewport: { width: 320, height: 640 } })).newPage();
const delSinScript = [];
oir(sinScript);
await vigilar(sinScript, delSinScript, 'sin JavaScript');
await sinScript.goto(BASE + '/');
const titulo = sinScript.getByRole('heading', { level: 1 });
ok(await titulo.isVisible() && (await titulo.innerText()) === 'Zovilop necesita JavaScript'
   && /Actívalo para esta página y vuelve a cargarla\.$/.test(await sinScript.locator('main p').first().innerText())
   && await sinScript.locator('main p a').count() === 1,
   'la página dice que necesita JavaScript y qué hacer, y enlaza dónde leer de qué trata');
const aviso = await sinScript.locator('main').evaluate((m) => {
  const h1 = m.querySelector('h1'), p = m.querySelector('p');
  return {
    letra: getComputedStyle(h1).fontFamily,
    tinta: getComputedStyle(p).color,
    cuerpo: getComputedStyle(document.body).color,
    deLado: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    margen: m.getBoundingClientRect().left + parseFloat(getComputedStyle(m).paddingLeft)
  };
});
ok(/^["']?Newsreader["']?,/.test(aviso.letra) && aviso.tinta !== aviso.cuerpo && aviso.deLado <= 0 && aviso.margen >= 16,
   `con su letra y sus colores, y a 320 px cabe con su margen (${JSON.stringify(aviso)})`);
ok(!(await page.locator('body').innerText()).includes('necesita JavaScript'),
   'y con JavaScript no se ve');
ok(await sinScript.locator('[data-sin-arranque], [data-primera-vista]').evaluateAll((ee) => ee.map((e) => getComputedStyle(e).display).join()) === 'none,none',
   'y sin JavaScript tampoco salen el aviso de un arranque fallido, que no lo es, ni la cabecera de la portada');
await sinScript.context().close();
// Los guiones no se piden: el navegador los da por bloqueados («csp»). Lo demás,
// como la hoja de estilos y la letra, cuenta como en el resto del recorrido.
errores.push(...delSinScript.filter((f) => !/^recurso \(sin JavaScript\): csp \S+\.js$/.test(f)));

console.log('\n— Y nada falla por el camino, ni sale del servidor —');
ok(errores.length === 0, errores.length
  ? `${errores.length} errores o peticiones fallidas: ${errores.slice(0, 3).join(' · ')}`
  : 'ni un error en la consola ni una petición fallida en todo el recorrido');
// Primero, que se haya oído algo: una lista vacía también estaría «limpia».
const CASA = new globalThis.URL(BASE).host;
const deFuera = fueraDe(CASA);
const propias = pedidas.filter((u) => !deFuera(u));
ok(['.js', '.css', '.woff2', '.md'].every((ext) => propias.some((u) => new globalThis.URL(u).pathname.endsWith(ext))),
   `se oyen las peticiones de sus pestañas (${propias.length}, con su código, su estilo, su letra y un manual)`);
const fuera = [...new Set(pedidas.filter(deFuera))];
ok(fuera.length === 0, fuera.length
  ? `${fuera.length} peticiones salen de ${CASA}: ${fuera.slice(0, 5).join(', ')}`
  : `y ninguna de las ${pedidas.length} sale de ${CASA}`);
// Ni lo que sale sin una petición que se oiga: una pista del documento
// (preconnect, dns-prefetch, modulepreload…) a otro servidor. Las del
// paquete las escribe la compilación.
const apuntan = await page.evaluate(() => [...document.querySelectorAll('link[href], [src]')].map((e) => e.href || e.src).filter(Boolean));
const pistasDeFuera = [...new Set(apuntan.filter(deFuera))];
ok(apuntan.some((u) => /\.js$/.test(u)) && pistasDeFuera.length === 0,
   pistasDeFuera.length ? `${pistasDeFuera.length} enlaces del documento apuntan fuera de ${CASA}: ${pistasDeFuera.slice(0, 5).join(', ')}`
     : `ni ninguno de los ${apuntan.length} enlaces y fuentes del documento, pistas incluidas`);
ok(deFuera('https://fonts.googleapis.com/css2?family=Inter') && deFuera(`http://localhost:${new globalThis.URL(BASE).port}/x.js`)
   && !deFuera(BASE + '/main.js') && !deFuera('data:image/png;base64,AAAA'),
   '  y el criterio distingue otro servidor, también el mismo puerto con otro nombre, del propio y de lo que no viaja');

await page.close();
await new Promise(cerrado => servidor.close(cerrado));
await fin();
