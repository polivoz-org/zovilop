// Nada sale de la aplicación, y la letra que se pinta es la que se diseñó.
//
// La DEMO solo pide a su propio servidor: un tercero recibiría la IP de
// cada visitante, y la letra cambiaría según la máquina (`styles.css`). Ninguno
// de los dos fallos se ve: una tipografía que no carga se suple con un respaldo
// legible y de la misma medida. Por eso se mide cada familia por su nombre, sin
// respaldo detrás: un `@font-face` a un fichero inexistente no pediría nada
// fuera y se pintaría con el respaldo.
import { URL, abrirNavegador, entrar, fueraDe, quieto, TIPOGRAFIAS } from './comun.mjs';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
// Solo datos, que Node carga con su borrado de tipos.
import { PESTANAS_DE_TRANSPARENCIA, REGISTRO_ADMINISTRATIVO } from '../src/components/transparencia/pestanas.ts';
import { MANUALES } from '../src/components/manuales.ts';

const AQUI = dirname(fileURLToPath(import.meta.url));

const { ok, nuevaSesion, ir, fin } = await abrirNavegador({ width: 1400, height: 1100 });

// `URL` es la dirección de la DEMO que exporta `comun.mjs`; el constructor del
// lenguaje queda en `globalThis`. `paquete` mira lo mismo en lo que se
// publicaría, con el mismo criterio.
const CASA = new globalThis.URL(URL).host;
const deFuera = fueraDe(CASA);

console.log('\n— Ninguna pantalla pide nada a otro servidor —');
{
  // Cada ruta de `app.routes.ts`, cada documento de Transparencia, cada vista
  // de Comunicación y cada manual, con un rol que la abre; una pestaña
  // por sesión, que cada rol carga sus trozos. Una ruta nueva sin su sitio en
  // esta lista hace fallar la comprobación: lo que no se pinta no pide nada.
  const DOCUMENTOS = [...PESTANAS_DE_TRANSPARENCIA, REGISTRO_ADMINISTRATIVO].map(d => 'auditoria#' + d.fragmento);
  const sesiones = [
    [null, null, ['', 'login', 'manifiesto', 'metodologia', 'manual/indice', 'manual/gestor']],
    ['Participante', 'Votación', ['panel', 'votar', 'comunicacion', 'comunicacion#directorio', 'comunicacion#avisos', 'ayuda', 'mi-perfil',
                                  ...Object.keys(MANUALES).map(m => 'manual/' + m)]],
    ['Participante', 'Clasificación', DOCUMENTOS],
    ['Gestor', 'Verificación', ['panel-gestor', 'verificacion']],
    ['Anfitrión', 'Publicación', ['panel-anfitrion', 'publicar', 'espacio', 'permisos']],
    ['Técnico', null, ['panel-tecnico', 'espacios']],
    ['Propietario', null, ['panel-propietario', 'servicio']],
  ];
  // Las que solo redirigen no pintan nada suyo.
  const REDIRIGEN = ['manual', 'inicio', '**'];
  const declaradas = [...readFileSync(join(AQUI, '../src/app.routes.ts'), 'utf8').matchAll(/^\s*\{?\s*path: '([^']*)'/gm)].map(m => m[1]);
  const abiertas = new Set(sesiones.flatMap(([, , rutas]) => rutas)
    .map(r => r.split('#')[0].replace(/^manual\/.+$/, 'manual/:fichero')));
  const sinAbrir = declaradas.filter(r => !abiertas.has(r) && !REDIRIGEN.includes(r));
  ok(declaradas.length > 20 && sinAbrir.length === 0,
     sinAbrir.length ? `rutas que ninguna pestaña abre: ${sinAbrir.join(', ')}`
                     : `se abren las ${declaradas.length - REDIRIGEN.length} rutas que pintan algo, de las ${declaradas.length} de app.routes.ts`);
  ok(DOCUMENTOS.length === 5, `y los ${DOCUMENTOS.length} documentos de Transparencia`);

  const peticiones = [];
  const perdidas = [];
  // Y lo que sale sin hacer una petición que se oiga: una pista (preconnect,
  // dns-prefetch, preload, prefetch, modulepreload) puede abrir una conexión
  // con un tercero y darle la IP de quien mira, y el Chromium sin interfaz ni
  // la hace. Se mira en el documento, en cada pantalla: ningún `link[href]` ni
  // ningún `[src]` apunta fuera.
  const apuntan = [];
  for (const [rol, fase, rutas] of sesiones) {
    const page = await nuevaSesion({ peticiones });
    if (rol) await entrar(page, rol, fase);
    for (const ruta of rutas) {
      await page.goto(URL + '/#/' + ruta); await quieto(page);
      // Se llegó a ella, no a la puerta ni al Inicio de otro.
      if ((await page.evaluate(() => location.hash)) !== '#/' + ruta) perdidas.push(`${rol ?? 'sin sesión'}: ${ruta}`);
      apuntan.push(...await page.evaluate(() => [...document.querySelectorAll('link[href], [src]')]
        .map((e) => e.href || e.src).filter(Boolean)));
    }
    await page.close();
  }
  const pistasDeFuera = [...new Set(apuntan.filter(deFuera))];
  ok(apuntan.length > 0 && pistasDeFuera.length === 0,
     pistasDeFuera.length ? `${pistasDeFuera.length} enlaces del documento apuntan fuera de ${CASA}: ${pistasDeFuera.slice(0, 5).join(', ')}`
       : `y ninguno de los ${apuntan.length} enlaces y fuentes del documento apunta fuera de ${CASA}, ni siquiera como pista`);
  ok(deFuera('https://fonts.gstatic.com/') && !deFuera(URL + '/main.js'),
     `  y el criterio ve fuera una pista a otro servidor, y no lo de ${CASA}`);
  ok(perdidas.length === 0, perdidas.length ? `no se llegó a: ${perdidas.join(', ')}`
                                            : 'y cada una se abre de verdad, con su rol, sin desvío a la puerta ni a otro Inicio');
  // Primero, que se haya oído algo: una lista vacía también estaría «limpia».
  const propias = peticiones.filter(u => !deFuera(u));
  ok(propias.some(u => /\.css(\?|$)/.test(u)) && propias.some(u => /\.js(\?|$)/.test(u)),
     `se oyen las peticiones a ${CASA} (${propias.length}, con su estilo y su código)`);
  ok(propias.some(u => /\.woff2(\?|$)/.test(u)), `las tipografías se piden a ${CASA}`);
  const fuera = [...new Set(peticiones.filter(deFuera))];
  ok(fuera.length === 0, fuera.length
    ? `${fuera.length} peticiones salen de ${CASA}: ${fuera.slice(0, 5).join(', ')}`
    : `ninguna de las ${peticiones.length} peticiones sale de ${CASA}`);
}

console.log('\n— Las tipografías cargan, y son las del diseño —');
{
  const peticiones = [];
  const page = await nuevaSesion({ peticiones });
  await page.goto(URL + '/#/manual/participante'); await quieto(page);
  // Se piden siete variantes, con las que llegan las seis fuentes latinas.
  // `load` las trae aunque no se enseñen, y se rechaza si un fichero no llega.
  const r = await page.evaluate(async () => {
    const variantes = ['300 16px Inter', '600 16px Inter', '400 16px "Newsreader"',
                       '600 16px "Newsreader"', 'italic 400 16px "Newsreader"',
                       '400 16px "IBM Plex Mono"', '600 16px "IBM Plex Mono"'];
    const error = await Promise.all(variantes.map(v => document.fonts.load(v, 'a')))
      .then(() => null, e => String(e));
    await document.fonts.ready;
    const c = document.createElement('canvas').getContext('2d');
    const ancho = (f, t = 'Manual del Participante') => { c.font = f; return c.measureText(t).width; };
    return {
      error,
      latinas: [...document.fonts].filter(f => f.unicodeRange.startsWith('U+0-FF'))
        .map(f => `${f.family.replace(/["']/g, '')} ${f.style} ${f.weight}: ${f.status}`),
      // Solo las propias: las de respaldo son de la máquina (`styles.css`), y
      // la que falta queda en error sin pedir nada.
      fallidas: [...document.fonts].filter(f => f.status === 'error' && /^(Inter|Newsreader|IBM Plex Mono)$/.test(f.family.replace(/["']/g, ''))).length,
      serif: Object.fromEntries([400, 500, 600, 700].map(p => [p, ancho(`${p} 16px "Newsreader"`)])),
      sans: Object.fromEntries([300, 400, 600, 700, 800].map(p => [p, ancho(`${p} 16px Inter`)])),
      dejavu: ancho('700 16px "DejaVu Serif"'),
    };
  });
  ok(r.error === null, r.error ? `una tipografía no carga: ${r.error}` : 'las siete variantes cargan');
  ok(r.fallidas === 0, `ninguna fuente propia en error (${r.fallidas})`);
  ok(r.latinas.length === 6 && r.latinas.every(l => l.endsWith(': loaded')),
     `las seis fuentes latinas cargadas: ${r.latinas.join(' · ')}`);
  // La cifra que `styles.css` apunta junto a los respaldos: «Manual del
  // Participante» a 16 px mide 198 px en la seminegra de Newsreader, con el
  // 15 % que la hoja le añade. El respaldo a la medida también, así que se
  // compara sin respaldo.
  ok(Math.abs(r.serif[600] - 198) < 1,
     `el rótulo mide lo que mide en Newsreader: ${r.serif[600].toFixed(1)} px (198 apuntados)`);
  ok(Math.abs(r.dejavu - r.serif[600]) > 10, `y no lo que mide la letra del sistema, DejaVu Serif sin ajustar (${r.dejavu.toFixed(1)} px)`);
  // Los pesos, como se declaran. Inter no pasa del 600 (`font-bold` se pinta
  // en 600); la serif tiene dos pesos: el 500 se pinta con el 400 y el 700 con
  // el 600, su seminegra.
  ok(r.sans[300] < r.sans[400] && r.sans[400] < r.sans[600],
     `Inter varía de verdad entre el 300 y el 600 (${[300, 400, 600].map(p => r.sans[p].toFixed(1)).join(' < ')} px)`);
  ok(r.sans[700] === r.sans[600] && r.sans[800] === r.sans[600],
     `en Inter, la negrita es el 600 (${r.sans[600].toFixed(1)} px el 600, ${r.sans[700].toFixed(1)} el 700)`);
  ok(r.serif[500] === r.serif[400] && r.serif[700] === r.serif[600] && r.serif[400] < r.serif[600],
     `Newsreader tiene dos pesos: 500 = 400 (${r.serif[400].toFixed(1)} px) y 700 = 600 (${r.serif[600].toFixed(1)} px)`);
  // Un fichero por fuente: la de Inter, variable, lleva todos sus pesos; las de
  // la serif y las del sello, estáticas, uno cada una. Los trozos latinos
  // básicos son seis; si la página trae letras de otros, se piden una vez cada
  // uno.
  const ficheros = peticiones.filter(u => /\.woff2(\?|$)/.test(u)).map(u => u.split('/').pop());
  const latinos = ['inter-latin-wght-normal', 'newsreader-latin-400-normal', 'newsreader-latin-600-normal', 'newsreader-latin-400-italic',
                   'ibm-plex-mono-latin-400-normal', 'ibm-plex-mono-latin-600-normal'];
  ok(latinos.every(l => ficheros.filter(f => f.startsWith(l + '.') || f.startsWith(l + '-')).length === 1),
     `los seis ficheros latinos, una vez cada uno: ${ficheros.join(', ')}`);
  ok(ficheros.length === new Set(ficheros).size, `ningún fichero se pide dos veces (${ficheros.length})`);
  await page.close();
}

console.log('\n— Y la del sello solo se pide donde hay un sello —');
{
  // La monoespaciada es la letra de lo que se copia tal cual (`sello`, en
  // styles.css), de las teclas y de nada más: si la llevara algo de cada
  // pantalla, se descargaría en todas. La portada no la pide; Comparaciones,
  // sí.
  const sinSello = [];
  const page = await nuevaSesion({ peticiones: sinSello });
  for (const ruta of ['/#/', '/#/manifiesto']) {
    await page.goto(URL + ruta); await quieto(page);
  }
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const delSello = (lista) => lista.filter(u => /ibm-plex-mono-[^/]*\.woff2(\?|$)/.test(u));
  ok(sinSello.some(u => /\.woff2(\?|$)/.test(u)) && delSello(sinSello).length === 0,
     `la portada y el manifiesto piden sus tipografías y ninguna del sello${delSello(sinSello).length ? ': ' + delSello(sinSello).join(', ') : ''}`);
  await page.close();
  const conSello = [];
  const otra = await ir('Participante', 'Clasificación', '/#/auditoria#comparaciones', { peticiones: conSello });
  await otra.evaluate(() => document.fonts.ready.then(() => undefined));
  ok(delSello(conSello).length > 0, `y Comparaciones, con su huella, la pide (${delSello(conSello).map(u => u.split('/').pop()).join(', ')})`);
  await otra.close();
}

console.log('\n— La licencia de las tipografías viaja con ellas —');
{
  // La SIL Open Font License exige que su texto acompañe a las fuentes. Lo copia
  // `angular.json` en cada compilación; si falta, también falla `compila`.
  for (const familia of TIPOGRAFIAS) {
    const r = await fetch(`${URL}/licencias/${familia}/LICENSE`);
    const texto = r.ok ? await r.text() : '';
    ok(r.ok && texto.includes('SIL Open Font License'),
       `licencias/${familia}/LICENSE se sirve con el texto de la OFL (${r.status})`);
  }
}

await fin();
