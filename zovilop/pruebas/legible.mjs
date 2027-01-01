// Lo que la aplicación enseña se puede leer.
//
// Cada texto se mide con el fondo que tiene debajo de verdad (la página,
// una tarjeta, una chapa), porque un tono que cumple sobre uno puede no llegar
// sobre otro, y solo se ve midiendo. Mínimos de la norma: 4,5:1 texto
// corriente, 3:1 grande, controles desactivados exentos; con más contraste
// pedido, 7:1 y 4,5:1. Cada borde se mide frente a sus dos lados.
//
// También:
//   - el pie sobre su fondo oscuro, el aviso que se oye, la quietud pedida y
//     los colores forzados;
//   - la fórmula con la letra grande, dónde arranca cada pantalla y el largo
//     del renglón;
//   - las cuentas con barra («3/20»), que se oyen con «de»;
//   - los signos pegados a su palabra, y las cifras, a lo que cuentan;
//   - las frases, ninguna en la letra más pequeña;
//   - los campos, su texto de ejemplo y lo que dicen debajo;
//   - lo que cada chapa dice además del color;
//   - cómo se ven los controles propios.
//
// Es la que más tarda de la batería, varios minutos: mide cada texto de las
// pantallas de los cinco roles sobre su fondo, en los dos temas, con más
// contraste pedido y con colores forzados, y vuelve a muchas de ellas a otros
// anchos y con la letra grande. No se parte: la batería reparte entre las CPU
// lo que suman todas, y lo que tarda una sola no la alarga mientras no pase de
// esa suma repartida.
import { URL, entrar, abrirNavegador, quieto, asentado, transicionesAcabadas, hasta, atrasarDuelo, activarCuenta, svc, provocarFallo, letraDelNavegador, letraDeLaCasa, temaDeLaCasa, puntosQueSeparan, elegirOpcion, volverAEntrar, alAncho, ventana, dosFotogramas, desplazamientoAcabado, ESPACIADO, MEDIDOR, conColores, enLaCaptura, abrirLoPlegado, comp, conLetra, MUY_GRANDE, visitarConMotivo, llegaUnMensaje } from './comun.mjs';

const { ok, nuevaSesion, ir, fin } = await abrirNavegador({ width: 1280, height: 900 });

// Signos que se quedarían solos en una línea: tras una caja (una ficha, un
// botón como enlace) el navegador puede cortar antes de un punto. Depende del
// ancho, así que se mira la frase. Caja y signo van en un `whitespace-nowrap`.
const SUELTAS = () => {
  const DETRAS = /^[.,;:!?)\]»”…]/, DELANTE = /[(\[«“¿¡]$/;
  const REEMPLAZADO = /^(img|svg|input|select|textarea|video|canvas|iframe)$/i;
  const caja = (el) => {
    const d = getComputedStyle(el).display;
    return /^inline-(block|flex|grid|table)$/.test(d) || (d === 'inline' && REEMPLAZADO.test(el.tagName));
  };
  const corta = (el) => {
    const s = getComputedStyle(el);
    return s.textWrapMode ? s.textWrapMode !== 'nowrap' : !/^(nowrap|pre)$/.test(s.whiteSpace);
  };
  // El texto que toca la caja por ese lado, subiendo por envoltorios en línea
  // (`<strong>`, `<a>`), y el antepasado común, que decide el corte.
  const vecino = (el, lado) => {
    for (let n = el; n.parentElement; n = n.parentElement) {
      let v = n[lado];
      while (v && v.nodeType === Node.COMMENT_NODE) v = v[lado];
      if (v) return v.nodeType === Node.TEXT_NODE ? { texto: v.data, comun: n.parentElement } : null;
      if (getComputedStyle(n.parentElement).display !== 'inline') return null;
    }
    return null;
  };
  const sueltas = [];
  for (const el of document.querySelectorAll('body *')) {
    if (!caja(el) || !el.getClientRects().length) continue;
    const nombre = (el.textContent || el.getAttribute('aria-label') || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 30);
    const tras = vecino(el, 'nextSibling'), ante = vecino(el, 'previousSibling');
    if (tras && DETRAS.test(tras.texto) && corta(tras.comun)) sueltas.push(`«${nombre}» y el «${tras.texto[0]}» de detrás`);
    if (ante && DELANTE.test(ante.texto) && corta(ante.comun)) sueltas.push(`el «${ante.texto.at(-1)}» de delante y «${nombre}»`);
  }
  return sueltas;
};

// Las frases que van a 12 px. En esa letra va lo que no hace falta leer para
// actuar, rótulos y datos: una frase, con su punto y más de ocho palabras, se
// lee, y pide 14 como poco. Se mira cada bloque de la pantalla, sin lo de la
// DEMO, en su color, lo citado ni lo que se copia tal cual.
const MENUDAS = () => {
  const bloques = new Map();
  const paso = document.createTreeWalker(document.querySelector('main') ?? document.body, NodeFilter.SHOW_TEXT);
  for (let n = paso.nextNode(); n; n = paso.nextNode()) {
    let e = n.parentElement;
    if (parseFloat(getComputedStyle(e).fontSize) >= 13 || e.closest('.sr-only, .text-demo, .sello, blockquote')
      || !e.checkVisibility({ visibilityProperty: true })) continue;
    while (/^(inline|contents)/.test(getComputedStyle(e).display)) e = e.parentElement;
    bloques.set(e, (bloques.get(e) ?? '') + n.data);
  }
  return [...bloques.values()].map((t) => t.replace(/\s+/g, ' ').trim())
    .filter((t) => /\p{L}\.(\s|$)/u.test(t) && t.split(' ').length > 8).map((t) => `«${t.slice(0, 60)}»`);
};

// Lo que da `mirar` con un cebo puesto al final de `donde`, y quitado después.
// `FONDO`, en el cebo, es el color de la página.
const conCebo = async (page, donde, html, mirar) => {
  await page.evaluate(([donde, html]) => {
    const caja = Object.assign(document.createElement('div'), { id: 'cebo' });
    caja.innerHTML = html.replace('FONDO', getComputedStyle(document.body).backgroundColor);
    document.querySelector(donde).append(caja);
  }, [donde, html]);
  const visto = await mirar();
  await page.evaluate(() => document.getElementById('cebo').remove());
  return visto;
};

// El recorte de la pantalla que lleva una caja, a píxel entero; la luz de unos
// puntos suyos, en píxeles, y el contraste entre dos luces.
const recorte = ({ x, y, width, height }) => ({ x: Math.floor(x), y: Math.floor(y), width: Math.ceil(x + width) - Math.floor(x), height: Math.ceil(y + height) - Math.floor(y) });
const lucesDePantalla = (page, caja, puntos) => {
  const clip = recorte(caja);
  return enLaCaptura(page, clip, ({ luz }, { data, width, height }, ps) => ps.map(([px, py]) => {
    const dentro = (v, n) => Math.min(n - 1, Math.max(0, Math.round(v)));
    const i = (dentro(py, height) * width + dentro(px, width)) * 4;
    return luz([data[i], data[i + 1], data[i + 2]]);
  }), puntos.map(([px, py]) => [px - clip.x, py - clip.y]));
};
const contrasteEntre = (a, c) => +((Math.max(a, c) + 0.05) / (Math.min(a, c) + 0.05)).toFixed(2);

// La fórmula de la portada, desplegada: va plegada tras «Cómo se calcula», con
// la pieza de las notas, y plegada no se pinta.
const desplegarLaFormula = async (page) => {
  const boton = page.getByRole('button', { name: 'Cómo se calcula' });
  if (await boton.getAttribute('aria-expanded') === 'false') await boton.click();
  await hasta(page, () => !!document.querySelector('main [data-formula]')?.checkVisibility());
  await transicionesAcabadas(page);
};

// Espera a la pantalla montada: a que esté su pie, y no a que haya textos, que
// es lo que se afirma después. Y a que esté quieta, con el fundido de entrada y
// las transiciones de color acabados: con cientos de filas y la máquina
// cargada, se mediría a media opacidad.
const montada = async (page) => {
  await page.locator('footer').waitFor({ timeout: 60_000 });
  await quieto(page);
  await transicionesAcabadas(page);
};

// Agrupado por par de colores: muchas filas de una tabla son un solo problema.
// Los colores llegan como los escribe Tailwind, casi siempre en `oklch()`.
const agrupar = (fallan) => {
  if (!fallan.length) return;
  const grupos = new Map();
  for (const l of fallan) {
    const clave = (l.match(/(?:rgba?|oklch|oklab)\([^)]*\)(?: al \d+ %)? sobre [^\s—]*/) || [l])[0];
    grupos.set(clave, (grupos.get(clave) || 0) + 1);
  }
  [...grupos].sort((a, z) => z[1] - a[1]).slice(0, 8)
    .forEach(([clave, n]) => console.log(`        ×${n}  ${clave}`));
  console.log('        por ejemplo, ' + fallan[0]);
};

// Textos mínimos por pantalla, para que un medidor roto no apruebe en vacío. El
// suelo queda muy por debajo de lo medido.
const PANTALLAS = [
  { nombre: 'acceso', ruta: '/#/login', suelo: 12 },
  { nombre: 'bienvenida', ruta: '/#/', suelo: 30 },
  { nombre: 'Inicio', ruta: '/#/panel', suelo: 25, dentro: true },
  { nombre: 'votar', ruta: '/#/votar', suelo: 12, dentro: true },
  // La sala con la cuenta activada, durante la espera: única pantalla con texto
  // atenuado a propósito.
  { nombre: 'votar, durante la espera', ruta: '/#/votar', suelo: 20, como: ['Participante', 'Votación'], activar: true },
  // El manual, con su propia hoja de estilos.
  { nombre: 'manual del Participante', ruta: '/#/manual/participante', suelo: 300, dentro: true },
  { nombre: 'auditoría', ruta: '/#/auditoria#participantes', suelo: 30, dentro: true },
  // Las otras cuatro pestañas de la sala, cada una con sus distintivos de color.
  { nombre: 'auditoría · contribuciones', ruta: '/#/auditoria#contribuciones', suelo: 20, dentro: true },
  { nombre: 'auditoría · comparaciones', ruta: '/#/auditoria#comparaciones', suelo: 15, dentro: true },
  { nombre: 'auditoría · referentes', ruta: '/#/auditoria#referentes', suelo: 10, dentro: true },
  { nombre: 'auditoría · administración', ruta: '/#/auditoria#administracion', suelo: 20, dentro: true },
  // La metodología y el manifiesto.
  { nombre: 'metodología', ruta: '/#/metodologia', suelo: 25 },
  { nombre: 'manifiesto', ruta: '/#/manifiesto', suelo: 15 },
  // Las de administración, cada rol con su sesión.
  { nombre: 'Inicio del Gestor', ruta: '/#/panel-gestor', suelo: 22, como: ['Gestor', 'Registro'] },
  { nombre: 'verificación', ruta: '/#/verificacion', suelo: 30, como: ['Gestor', 'Registro'] },
  { nombre: 'Inicio del Anfitrión', ruta: '/#/panel-anfitrion', suelo: 26, como: ['Anfitrión', 'Verificación'] },
  { nombre: 'configuración del espacio', ruta: '/#/espacio', suelo: 45, como: ['Anfitrión', 'Verificación'] },
  // Sin poder guardarse: el motivo en cada campo y junto al botón apagado.
  { nombre: 'configuración del espacio, sin poder guardar', ruta: '/#/espacio', suelo: 50, como: ['Anfitrión', 'Verificación'],
    preparar: async (page) => {
      await page.locator('#nombre-del-comicio').fill('');
      await page.locator('#votos-por-participante').fill('999');
      await elegirOpcion(page, 'Ámbito', 'Solo estos vínculos');
    } },
  // La convocatoria de otro comicio, abierta, con lo que falta junto al botón.
  { nombre: 'configuración del espacio, convocando otro', ruta: '/#/espacio', suelo: 50, como: ['Anfitrión', 'Verificación'],
    preparar: async (page) => {
      await page.getByRole('button', { name: /^Preparar una convocatoria$/ }).click();
    } },
  { nombre: 'permisos de la casa', ruta: '/#/permisos', suelo: 30, como: ['Anfitrión', 'Verificación'] },
  { nombre: 'Inicio del Técnico', ruta: '/#/panel-tecnico', suelo: 13, como: ['Técnico', null] },
  { nombre: 'acceso a distancia', ruta: '/#/espacios', suelo: 55, como: ['Técnico', null] },
  // Un despliegue inválido: lo que está mal, en rojo sobre el fondo hundido.
  { nombre: 'acceso a distancia, sin poder crear el espacio', ruta: '/#/espacios', suelo: 55, como: ['Técnico', null],
    preparar: async (page) => {
      await page.locator('#nombre-de-la-organizacion').fill(await svc(page, (s) => Object.values(s._casas())[0].nombre));
      await page.locator('#anfitrion-de-la-casa').fill('Identidad olvidada');
      await page.getByLabel('Zona horaria', { exact: true }).fill('Marte/Olimpo');
    } },
  // De visita en una casa: su Inicio, con las cifras en fila.
  { nombre: 'Inicio del Técnico, de visita', ruta: '/#/espacios', suelo: 35, como: ['Técnico', null],
    preparar: async (page) => {
      await visitarConMotivo(page, page.getByRole('button', { name: /^Visitar/ }).first());
      await page.goto(URL + '/#/panel-tecnico'); await montada(page);
    } },
  { nombre: 'Inicio del Propietario', ruta: '/#/panel-propietario', suelo: 20, como: ['Propietario', null] },
  { nombre: 'configuración del servicio', ruta: '/#/servicio', suelo: 80, como: ['Propietario', null] },
  { nombre: 'configuración del servicio, sin poder guardar', ruta: '/#/servicio', suelo: 80, como: ['Propietario', null],
    preparar: async (page) => {
      await page.locator('#umbral-minimo').fill('120');
      await page.locator('#votos-minimo').fill('40');
      await page.locator('#precio-maximo').fill('-1');
    } },
  { nombre: 'permisos del servicio', ruta: '/#/permisos', suelo: 250, como: ['Propietario', null] },
  { nombre: 'comunicación · directorio', ruta: '/#/comunicacion#gestores', suelo: 20, como: ['Propietario', null] },
  { nombre: 'comunicación · buzón', ruta: '/#/comunicacion', suelo: 8, como: ['Participante', 'Votación'] },
  // Con el comicio concluido: el Inicio con el resultado y la transparencia
  // publicada, con lo propio señalado.
  { nombre: 'Inicio, con la clasificación', ruta: '/#/panel', suelo: 45, como: ['Participante', 'Clasificación'] },
  { nombre: 'auditoría · contribuciones, publicadas', ruta: '/#/auditoria#contribuciones', suelo: 90, como: ['Participante', 'Clasificación'] },
  { nombre: 'auditoría · comparaciones, publicadas', ruta: '/#/auditoria#comparaciones', suelo: 450, como: ['Participante', 'Clasificación'] },
  { nombre: 'auditoría · referentes, publicados', ruta: '/#/auditoria#referentes', suelo: 65, como: ['Participante', 'Clasificación'] },
];

// Una pestaña con el tema puesto como el perfil (`temaDeLaCasa`).
const abrir = async (tema) => {
  const page = await nuevaSesion({ viewport: { width: 1400, height: 1100 }, etiqueta: tema });
  if (tema === 'oscuro') await temaDeLaCasa(page, 'oscuro');
  return page;
};

// La de un recorrido, con la sesión de un rol en una fase, si la lleva, y la
// cuenta del Participante activada: sin ella, las salas enseñan otra pantalla.
// Con `visita`, el soporte está de visita en la casa: antes la abre el Técnico,
// en la misma pestaña, porque la DEMO se guarda en su almacén.
const sesionDe = async (rol, fase, opciones, visita) => {
  const page = await nuevaSesion(opciones);
  if (visita) {
    await entrar(page, 'Técnico', null);
    await svc(page, (s) => s.visitarComicio('1', 'Revisión de soporte') === 'ok');
    await page.goto(URL + '/#/login'); await quieto(page);
  }
  if (rol) await entrar(page, rol, fase);
  if (rol === 'Participante') { await page.goto(URL + '/#/panel'); await quieto(page); await activarCuenta(page); }
  return page;
};

let cazaSueltas = false;
for (const tema of ['claro', 'oscuro']) {
  console.log(`\n— Tema ${tema}: el texto se distingue de su fondo —`);
  let page = await abrir(tema);
  if (tema === 'oscuro') {
    ok(await page.evaluate(() => document.documentElement.classList.contains('dark')),
       'el tema oscuro del perfil queda puesto al arrancar');
  }
  // El tema se declara al navegador con `color-scheme` (desplegables,
  // calendarios, barras), en los dos sentidos: sin él, una pantalla oscura
  // tendría listas claras.
  const declarado = await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme);
  ok(declarado === (tema === 'oscuro' ? 'dark' : 'light'),
     `el tema ${tema} se le declara al navegador con color-scheme (${declarado})`);

  let control = null, sesion = null;
  for (const p of PANTALLAS) {
    // Un rol por sesión; otro rol, pestaña nueva con su tema.
    const como = p.como ?? (p.dentro ? ['Participante', 'Votación'] : null);
    const clave = como && como.join('/') + (p.activar ? '/activada' : '');
    if (como && clave !== sesion) {
      if (sesion) { await page.close(); page = await abrir(tema); }
      await page.goto(URL + '/#/login'); await quieto(page);
      await entrar(page, ...como);
      if (p.activar) ok(await activarCuenta(page), `  la cuenta queda activada para ver ${p.nombre}`);
      sesion = clave;
    }
    await page.goto(URL + p.ruta);
    await montada(page);
    // Lo que solo aparece tras una acción (un formulario que no se guarda).
    if (p.preparar) { await p.preparar(page); await transicionesAcabadas(page); }
    // Y cada «Por qué», abierto: plegada, su nota se quedaría sin medir.
    if (await page.evaluate(() => {
      const plegados = document.querySelectorAll('main button.desplegable-nota[aria-expanded="false"]');
      for (const boton of plegados) boton.click();
      return plegados.length;
    })) await transicionesAcabadas(page);

    // Cebos para el medidor: cada uno ha de sumar lo que dice a los textos
    // medidos, a los que fallan en el mínimo y en el reforzado, a los campos
    // que no se distinguen de su fondo y a los bordes perdidos. Si no los caza,
    // lo demás no vale.
    if (!control) {
      const contar = async () => {
        const m = await page.evaluate(MEDIDOR), mas = await page.evaluate(MEDIDOR, true);
        return { medidos: m.medidos, fallan: m.fallan.length, reforzado: mas.fallan.length, fronteras: m.fronteras.length, perdidos: m.perdidos.length };
      };
      const antes = await contar();
      for (const [que, cebo, suma] of [
        ['el medidor caza un texto del color de su fondo', '<p style="color: FONDO; font-size: 14px">imposible de leer</p>', { fallan: 1 }],
        // #707070 sobre blanco da 4,95:1.
        ['y el reforzado, un gris de 4,95:1 que el mínimo deja pasar',
          '<p style="color: #707070; background-color: #fff; font-size: 14px">un gris</p>', { fallan: 0, reforzado: 1 }],
        ['y un borde del tono de lo que separa', '<div style="height: 8px; border-top: 1px solid FONDO"></div>', { perdidos: 1 }],
        ['y un campo del color de lo que tiene detrás', '<input aria-label="cebo" style="background: FONDO; border: 0">', { fronteras: 1 }],
        // Un negro al 40 % sobre blanco da 2,85:1, lo diga su color, su
        // opacidad o la de su padre.
        ['y mide lo translúcido, que se ve, y no lo que no se ve', '<div style="background-color: #fff; font-size: 14px">'
          + '<p style="color: rgba(0, 0, 0, .4)">por su color</p><p style="color: #000; opacity: .4">por su opacidad</p>'
          + '<div style="opacity: .4"><p style="color: #000">por la de su padre</p></div>'
          + '<p style="color: #000; opacity: 0">sin verse</p></div>', { medidos: 3, fallan: 3 }]
      ]) {
        const con = await conCebo(page, 'body', cebo, contar);
        ok(Object.entries(suma).every(([k, n]) => con[k] === antes[k] + n),
           `${que} (${Object.keys(suma).map((k) => `${k}, de ${antes[k]} a ${con[k]}`).join('; ')})`);
      }
      control = true;
    }

    const { fallan, medidos, fronteras, controles, perdidos, bordes } = await page.evaluate(MEDIDOR);
    ok(medidos >= p.suelo, `en ${p.nombre} hay ${medidos} textos que medir (${p.suelo} como poco)`);
    agrupar(fallan);
    ok(fallan.length === 0, `y ninguno de los ${medidos} baja del mínimo en ${p.nombre}` + (fallan.length ? ` — ${fallan.length} lo hacen` : ''));
    if (controles) {
      if (fronteras.length) console.log('        por ejemplo, ' + fronteras.slice(0, 3).join(' | '));
      ok(fronteras.length === 0, `  y sus ${controles} controles se distinguen de su fondo, a 3:1 como poco` + (fronteras.length ? ` — ${fronteras.length} no` : ''));
    }
    ok(bordes > 0 && perdidos.length === 0, `  y sus ${bordes} bordes se ven: ninguno del tono de lo que separa` + (perdidos.length ? ` — ${perdidos.join('; ')}` : ''));

    // Sobre el fondo común, con las tablas sobre él, sin caja ni fondo propio,
    // como los libros de un registro: el lienzo no cambia entre destinos. Su
    // cabecera, que ha de ser opaca porque se clava, toma el tono de lo que la
    // tabla tiene debajo.
    const lienzo = await page.evaluate(conColores(({ rgb, token }) => {
      const fondo = (e) => rgb(getComputedStyle(e).backgroundColor), vacio = (e) => fondo(e).endsWith(',0');
      const debajo = (e) => { let a = e.parentElement; while (a && vacio(a)) a = a.parentElement; return a ? fondo(a) : ''; };
      const raiz = document.querySelector('router-outlet')?.nextElementSibling?.firstElementChild;
      const tablas = [...document.querySelectorAll('.marco-tabla')].filter((t) => t.getClientRects().length);
      return {
        raiz: raiz ? fondo(raiz) : '(ninguna)',
        debido: token(location.hash.startsWith('#/login') ? '--color-escenario' : '--color-fondo'),
        tablas: tablas.length, otras: tablas.filter((t) => !vacio(t)).length,
        cabeceras: tablas.filter((t) => { const c = t.querySelector('thead tr'); return c && fondo(c) !== debajo(t); }).length
      };
    }));
    const dondeSePosa = p.ruta === '/#/login' ? 'su escenario' : 'el fondo';
    const susTablas = lienzo.tablas === 1 ? 'su tabla' : `sus ${lienzo.tablas} tablas`;
    ok(lienzo.raiz === lienzo.debido && lienzo.otras === 0 && lienzo.cabeceras === 0,
       `  y se posa en ${dondeSePosa}` + (lienzo.tablas ? `, con ${susTablas} sobre él, sin caja, y su cabecera del mismo tono` : '')
       + (lienzo.raiz !== lienzo.debido ? ` — pinta ${lienzo.raiz}` : '') + (lienzo.otras ? ` — ${lienzo.otras} con fondo propio` : '')
       + (lienzo.cabeceras ? ` — ${lienzo.cabeceras} con la cabecera de otro tono` : ''));

    // Los títulos bajan de nivel en nivel, sin saltos (lector de pantalla). No
    // depende del tema: se mira una vez.
    if (tema === 'claro') {
      const saltos = await page.evaluate(() => {
        const niveles = [...document.querySelectorAll('h1, h2, h3, h4, h5, h6')]
          .filter((h) => h.getClientRects().length)
          .map((h) => ({ n: Number(h.tagName[1]), texto: h.textContent.trim().replace(/\s+/g, ' ').slice(0, 30) }));
        return niveles.filter((h, i) => i > 0 && h.n > niveles[i - 1].n + 1).map((h, i) => `h${h.n} «${h.texto}»`);
      });
      ok(saltos.length === 0, `  y sus títulos bajan de uno en uno${saltos.length ? ', menos ' + saltos.join(', ') : ''}`);

      // Ningún signo solo en su línea. La primera vez, con cebo: una ficha con
      // su punto detrás.
      if (!cazaSueltas) {
        const frase = await conCebo(page, 'main', '<div style="font-size: 12px"><p>Lee esta frase antes de pulsar, porque dice lo que pasará después.</p>'
          + '<p>Un dato, del 12/10 al 19/10, y otro más que lo acompaña</p></div>', () => page.evaluate(MENUDAS));
        ok(frase.length === 1 && /^«Lee esta frase/.test(frase[0]), `el buscador de frases menudas caza una a 12 px, y no un dato (${frase.join(', ') || 'ninguna'})`);
        const antes = (await page.evaluate(SUELTAS)).length;
        const con = (await conCebo(page, 'main', '<p>Tu número, <span style="display: inline-flex">8</span>.</p>', () => page.evaluate(SUELTAS))).length;
        ok(con === antes + 1, `el buscador caza un punto que puede quedarse solo tras una ficha (${antes} → ${con})`);
        cazaSueltas = true;
      }
      const sueltas = await page.evaluate(SUELTAS);
      ok(sueltas.length === 0, `  y ningún signo se queda solo en su línea${sueltas.length ? ': ' + sueltas.join(', ') + ' — van juntos en un whitespace-nowrap' : ''}`);
      const plegado = page.getByRole('button', { name: '¿Quién nombra a quién?' });
      if (await plegado.count()) { await plegado.click(); await transicionesAcabadas(page); }
      const menudas = await page.evaluate(MENUDAS);
      ok(menudas.length === 0, `  ni ninguna frase va a 12 px${menudas.length ? ': ' + menudas.join(', ') : ''}`);
    }

    // Con más contraste pedido, el mínimo reforzado. La preferencia cambia los
    // tokens en el acto, y los colores, con su transición: se mide al llegar.
    await page.emulateMedia({ contrast: 'more' });
    await transicionesAcabadas(page);
    const mas = await page.evaluate(MEDIDOR, true);
    agrupar(mas.fallan);
    ok(mas.medidos >= p.suelo && mas.fallan.length === 0,
       `  y con más contraste, ninguno de los ${mas.medidos} baja de 7:1, ni de 4,5:1 el grande` + (mas.fallan.length ? ` — ${mas.fallan.length} lo hacen` : ''));
    if (mas.controles) {
      if (mas.fronteras.length) console.log('        por ejemplo, ' + mas.fronteras.slice(0, 3).join(' | '));
      ok(mas.fronteras.length === 0, `  ni sus ${mas.controles} controles de 4,5:1` + (mas.fronteras.length ? ` — ${mas.fronteras.length} lo hacen` : ''));
    }
    ok(mas.perdidos.length === 0, `  y sus bordes se siguen viendo` + (mas.perdidos.length ? ` — ${mas.perdidos.join('; ')}` : ''));
    await page.emulateMedia({ contrast: null });
  }
  await page.close();
}

// Lo que el medidor no mide, con la preferencia y sin ella: los bordes, los
// enlaces que sin ella se distinguen solo por el color y el anillo del foco.
console.log('\n— Y con más contraste, los bordes se ven, los enlaces se subrayan y el foco engorda —');
{
  // Razón entre dos tokens, resueltos en un píxel como en el medidor.
  const RAZONES = conColores(({ rgba, razon }, pares) => {
    const raiz = getComputedStyle(document.documentElement);
    const color = (token) => rgba(raiz.getPropertyValue(token).trim());
    return pares.map(([a, z]) => +razon(color(a), color(z)).toFixed(2));
  });
  // Los bordes, y el texto seleccionado, que el `<body>` pinta en `texto` sobre
  // `seleccion` (index.html): la selección se aclara para distinguirse del
  // fondo, y aun así ha de dar el 7:1 en la tinta con más contraste.
  const PARES = [['--color-texto', '--color-seleccion'], ['--color-borde', '--color-superficie'], ['--color-borde', '--color-fondo'],
    ...['exito', 'aviso', 'peligro', 'info', 'demo'].map((e) => [`--color-${e}-borde`, '--color-superficie'])];
  for (const tema of ['claro', 'oscuro']) {
    const page = await abrir(tema);
    // En el Centro de ayuda, que tiene los dos tipos de enlace.
    await entrar(page, 'Participante', 'Votación');
    await page.goto(URL + '/#/ayuda'); await montada(page);
    const [seleccionAntes, ...antes] = await page.evaluate(RAZONES, PARES);
    await page.emulateMedia({ contrast: 'more' });
    const [seleccionDespues, ...despues] = await page.evaluate(RAZONES, PARES);
    const cortos = PARES.slice(1).map(([a], i) => [a, despues[i]]).filter(([, r]) => r < 3);
    ok(cortos.length === 0 && antes[0] < 3,
       `en ${tema}, con más contraste los bordes de tarjetas, tablas y avisos pasan de 3:1: el de las tarjetas, de ${antes[0]}:1 a ${despues[0]}:1` +
       (cortos.length ? ` — no llegan ${cortos.map(([t, r]) => `${t} (${r}:1)`).join(', ')}` : ''));
    ok(seleccionAntes >= 4.5 && seleccionDespues >= 7,
       `  y el texto seleccionado se lee: a ${seleccionAntes}:1, y a ${seleccionDespues}:1 con más contraste, que pide 7:1`);

    // Los enlaces y el foco no dependen del tema: se miran una vez.
    if (tema === 'claro') {
      const decorado = () => page.evaluate(() => ['.enlace-limpio', '.enlace-suave'].map((c) => {
        const a = [...document.querySelectorAll('main ' + c)].find((e) => e.getClientRects().length);
        return a ? getComputedStyle(a).textDecorationLine : null;
      }));
      const anillo = () => page.evaluate(() => getComputedStyle(document.activeElement).outlineWidth);
      await page.emulateMedia({ contrast: null }); await transicionesAcabadas(page);
      const [limpioAntes, suaveAntes] = await decorado();
      await page.keyboard.press('Tab');
      const foco = await page.evaluate(() => { const e = document.activeElement;
        return (e?.getAttribute('aria-label') || e?.textContent.trim() || e?.getAttribute('placeholder') || e?.tagName || '').slice(0, 30); });
      const anilloAntes = await anillo();
      await page.emulateMedia({ contrast: 'more' }); await transicionesAcabadas(page);
      const [limpio, suave] = await decorado();
      ok(limpioAntes === 'none' && suaveAntes === 'none' && limpio === 'underline' && suave === 'underline',
         `y los enlaces que se distinguían por el color se subrayan: el de una lista, de ${limpioAntes} a ${limpio}, y el que acompaña, de ${suaveAntes} a ${suave}`);
      const anilloDespues = await anillo();
      ok(anilloAntes === '2px' && anilloDespues === '3px', `y el anillo del foco, en «${foco}», pasa de ${anilloAntes} a ${anilloDespues}`);
    }
    await page.close();
  }
}

// El indicador del pie se comprueba por el color resultante en cada sitio.
console.log('\n— Y el pie sale claro donde el fondo es oscuro por decisión, no por tema —');
{
  const page = await nuevaSesion({ viewport: { width: 1400, height: 1100 }, etiqueta: 'pie' });
  // La pantalla de dentro, de contraste: sin indicador, las otras dos saldrían
  // con su tinta, que solo vale allí.
  for (const [ruta, clara, donde] of [['login', true, 'en el acceso, sobre su fondo oscuro fijo'], ['', true, 'y en la bienvenida'],
    ['auditoria', false, 'y en una pantalla de tema claro']]) {
    if (!clara) await volverAEntrar(page, 'Participante', 'Votación');
    await page.goto(URL + '/#/' + ruta); await montada(page);
    const claridad = await page.evaluate(conColores(({ rgba }) => {
      const [r, g, b] = rgba(getComputedStyle(document.querySelector('footer')).color);
      return +((0.2126 * r + 0.7152 * g + 0.0722 * b) / 255).toFixed(3);
    }));
    ok(clara ? claridad > 0.4 : claridad < 0.4, `${donde}, el pie va en tinta ${clara ? 'clara' : 'oscura'} (${claridad})`);
  }
  await page.close();
}

// ---------------------------------------------------------------------------
// El aviso flotante confirma un acto que no cambia de página, también a quien
// no ve la pantalla: debe oírse.
console.log('\n— El aviso de los actos administrativos se anuncia, y una sola vez —');
{
  const page = await ir('Propietario', null, '/#/permisos', { viewport: { width: 1500, height: 1200 }, etiqueta: 'aviso' });

  const leer = () => page.evaluate(() => {
    const regiones = [...document.querySelectorAll('app-aviso [aria-live]')], [r] = regiones, b = document.querySelector('app-aviso [data-burbuja]');
    return { regiones: regiones.length, es: `${r?.getAttribute('role')}/${r?.getAttribute('aria-live')}`, marca: r?.dataset.marca, dice: r?.textContent.trim(),
             burbuja: b && { dice: b.textContent.trim(), oculta: b.getAttribute('aria-hidden') } };
  });
  const antes = await leer();
  ok(antes.regiones === 1 && antes.es === 'status/polite' && antes.dice === '' && !antes.burbuja,
     `la sala monta una sola región de anuncios (${antes.regiones}), ${antes.es}, vacía («${antes.dice}») y sin burbuja mientras no hay nada que decir`);

  // La región debe existir antes del mensaje: una que nace con él no se
  // anuncia. La marca permite reconocerla. El mensaje, por el método que llaman
  // las salas: los actos los comprueban `permisos`, `cotejo`, `vinculo` y
  // `correo`.
  await page.evaluate(() => {
    document.querySelector('app-aviso [aria-live]').dataset.marca = 'antes';
    window.ng.getComponent(document.querySelector('app-permisos')).aviso.di('Prueba de anuncio');
  });
  await asentado(page, 400);
  const despues = await leer();
  ok(despues.marca === 'antes' && despues.dice === 'Prueba de anuncio', `el mensaje llega a la región que ya estaba, no a una recién creada: «${despues.dice}»`);
  ok(despues.burbuja?.dice === 'Prueba de anuncio' && despues.burbuja.oculta === 'true',
     `y la burbuja lo enseña a la vez, con aria-hidden, para que no se lea dos veces (${JSON.stringify(despues.burbuja)})`);
  await page.close();
}

// ---------------------------------------------------------------------------
// Movimiento reducido. Se mide con la preferencia y sin ella: borrar la
// animación también daría cero.
console.log('\n— Y quien pide que la pantalla se esté quieta la pide entera —');
for (const [preferencia, anima] of [['no-preference', true], ['reduce', false]]) {
  const page = await nuevaSesion({ viewport: { width: 1400, height: 1100 }, etiqueta: 'quietud/' + preferencia });
  await page.emulateMedia({ reducedMotion: preferencia });
  await entrar(page, 'Propietario');
  await page.goto(URL + '/#/permisos'); await quieto(page);
  // La entrada del aviso (animación) y el cambio de tema (transición).
  await page.evaluate(() => {
    window.ng.getComponent(document.querySelector('app-permisos')).aviso.di('Prueba de quietud');
    document.documentElement.classList.add('theme-transition');
  });
  await hasta(page, () => !!document.querySelector('app-aviso [data-burbuja]'));
  // En milisegundos: la duración apagada llega como «1e-05s».
  const { entrada, tema } = await page.evaluate(() => {
    const ms = (e, k) => { const t = e ? getComputedStyle(e)[k].split(',')[0].trim() : ''; return parseFloat(t) * (/ms$/.test(t) ? 1 : 1000); };
    return { entrada: ms(document.querySelector('app-aviso [data-burbuja]'), 'animationDuration'), tema: ms(document.body, 'transitionDuration') };
  });
  const bien = (ms) => anima ? ms > 100 : ms < 10;
  ok(bien(entrada), `${anima ? 'sin la preferencia, el aviso entra animado' : 'con la preferencia puesta, el aviso ya no se anima'} (${entrada} ms)`);
  ok(bien(tema), `y el cambio de tema ${anima ? 'lleva transición' : 'es sin transición'} (${tema} ms)`);
  await page.close();
}

// Lo que se despliega a mano entra como los menús, subiendo mientras aparece.
// Lo que ya está a la vista al llegar no se mueve, y quien pide quietud lo ve
// quieto. Se apuntan las entradas que empiezan desde antes de entrar: leídas
// después, ya habrían acabado.
console.log('\n— Lo que se despliega entra al abrirlo, y solo entonces —');
{
  const DESPLIEGUES = /^(dia-demo|desplegable-\d+|metodo-del-documento|reglas-de-la-sala|respuesta)$/;
  const sesion = async (ancho, alto, preferencia) => {
    const page = await nuevaSesion({ viewport: { width: ancho, height: alto }, etiqueta: `despliegue/${ancho}/${preferencia}` });
    await page.emulateMedia({ reducedMotion: preferencia });
    await page.evaluate(() => {
      window.__entradas = [];
      document.addEventListener('animationstart', (e) => {
        const t = e.target;
        window.__entradas.push({ que: t.id || (t.matches('[data-respuesta]') ? 'respuesta' : t.tagName.toLowerCase()),
                                 ms: parseFloat(getComputedStyle(t).animationDuration) * 1000 });
      });
    });
    return page;
  };
  // Lo que entró desde la lectura anterior, de lo que se despliega.
  const entradas = async (page) => (await page.evaluate(() => window.__entradas.splice(0))).filter((e) => DESPLIEGUES.test(e.que));
  // Lo que entra al pulsar: el elemento que se espera, con su duración.
  const alPulsar = async (page, boton, que) => {
    await boton.click();
    await hasta(page, (q) => window.__entradas.some((e) => new RegExp(q).test(e.que)), que.source);
    await dosFotogramas(page);
    return (await entradas(page)).filter((e) => que.test(e.que));
  };
  const dice = (lista) => lista.length ? lista.map((e) => `${e.que}, ${Math.round(e.ms * 100) / 100} ms`).join('; ') : 'ninguna';

  for (const preferencia of ['no-preference', 'reduce']) {
    const anima = preferencia === 'no-preference';
    const entra = (lista) => lista.length === 1 && (anima ? lista[0].ms >= 100 : lista[0].ms < 10);
    const como = anima ? 'entra con su gesto' : 'aparece quieto';

    // En el escritorio, el Propietario: la banda, abierta, y las notas al
    // margen de Servicio llegan quietas, como el método de Permisos.
    if (anima) {
      const page = await sesion(1400, 1000, preferencia);
      await entrar(page, 'Propietario');
      await page.goto(URL + '/#/servicio'); await quieto(page);
      await ventana(page, 400, 'que nada de lo desplegado en Servicio entre al llegar');
      const servicio = await entradas(page);
      await page.goto(URL + '/#/permisos'); await quieto(page);
      await ventana(page, 400, 'que nada de lo desplegado en Permisos entre al llegar');
      const permisos = await entradas(page);
      ok(!servicio.length && !permisos.length,
         `al llegar, la banda de la DEMO, las notas al margen de Servicio y el método de Permisos ya están, quietos (entradas: ${dice([...servicio, ...permisos])})`);
      await page.locator('[data-desplegar-dia]').click(); await asentado(page, 300);
      const banda = await alPulsar(page, page.locator('[data-desplegar-dia]'), /^dia-demo$/);
      ok(entra(banda), `plegada y desplegada a mano, la banda ${como} (${dice(banda)})`);
      const cadena = await alPulsar(page, page.getByRole('button', { name: '¿Quién nombra a quién?' }), /^desplegable-\d+$/);
      ok(entra(cadena), `y «¿Quién nombra a quién?», al abrirla, ${como} (${dice(cadena)})`);
      await page.close();
    }

    // En el teléfono, el Participante en la Votación: la hoja del día, una
    // nota del Inicio, el método de un documento y una respuesta de la ayuda.
    const tel = await sesion(390, 844, preferencia);
    await entrar(tel, 'Participante', 'Votación'); await activarCuenta(tel);
    // Lo que entre al llegar se descarta: se espera a que acabe y se vacía.
    await quieto(tel); await transicionesAcabadas(tel); await entradas(tel);
    const hoja = await alPulsar(tel, tel.locator('[data-desplegar-dia]'), /^dia-demo$/);
    await tel.keyboard.press('Escape'); await asentado(tel, 300);
    const nota = await alPulsar(tel, tel.locator('main button.desplegable-nota').first(), /^desplegable-\d+$/);
    await tel.goto(URL + '/#/auditoria#participantes'); await quieto(tel); await transicionesAcabadas(tel); await entradas(tel);
    const metodo = await alPulsar(tel, tel.locator('#como-se-hace button'), /^metodo-del-documento$/);
    await tel.goto(URL + '/#/ayuda'); await quieto(tel); await transicionesAcabadas(tel); await entradas(tel);
    const respuesta = await alPulsar(tel, tel.locator('main button[aria-expanded]').first(), /^respuesta$/);
    ok(entra(hoja) && entra(nota) && entra(metodo) && entra(respuesta),
       `${anima ? 'sin' : 'con'} la preferencia, a 390 px, lo que se abre ${como}: la hoja del día (${dice(hoja)}), la nota del Inicio (${dice(nota)}), «Cómo se hace» (${dice(metodo)}) y la respuesta de la ayuda (${dice(respuesta)})`);
    await tel.close();

    // Y en la Publicación, las reglas de la sala, plegadas en el teléfono.
    if (anima) {
      const sala = await sesion(390, 844, preferencia);
      await entrar(sala, 'Participante', 'Publicación'); await activarCuenta(sala);
      await sala.goto(URL + '/#/publicar'); await quieto(sala); await transicionesAcabadas(sala); await entradas(sala);
      const reglas = await alPulsar(sala, sala.locator('button[aria-controls="reglas-de-la-sala"]'), /^reglas-de-la-sala$/);
      ok(entra(reglas), `y las reglas de la sala de publicación, al abrirlas, entran con su gesto (${dice(reglas)})`);
      await sala.close();
    }
  }
}

// Los interruptores del perfil y el de la lista de atajos, que sigue al del
// perfil y se mide con la lista abierta: cerrada, no tiene caja. Encendidos y
// apagados, en los dos temas:
//   - lo que prometen (styles.css): 48 × 28, con la bola de 20 px a 4 de arriba
//     y del extremo en que está. La clase no basta: sin «shrink-0», la fila
//     «flex» los aplasta si el texto es largo, y la bola se sale;
//   - a la altura de su título: «items-center» los centraría en la fila;
//   - el carril, en el acento encendido y en el gris de los controles apagado;
//   - y a 3:1 de lo que tienen detrás, y la bola, de su carril (WCAG 1.4.11).
console.log('\n— Los interruptores, encendidos y apagados: su medida, su sitio, su color y su contraste —');
for (const tema of ['claro', 'oscuro']) {
  const page = await abrir(tema);
  await entrar(page, 'Participante', 'Votación');
  await page.goto(URL + '/#/mi-perfil'); await quieto(page);
  const MEDIR = conColores(({ rgb, token }, sw) => {
    const [r, q, h] = [sw, sw.querySelector('span'), sw.parentElement.querySelector('h3')].map((e) => e.getBoundingClientRect());
    const encendido = sw.getAttribute('aria-checked') === 'true', red = (x) => Math.round(x * 10) / 10;
    return { nombre: `«${sw.getAttribute('aria-label')}», ${encendido ? 'encendido' : 'apagado'}`, encendido,
      medida: `${red(r.width)} × ${red(r.height)}, bola de ${red(q.width)} × ${red(q.height)} a ${red(q.top - r.top)} de arriba y ${red(encendido ? r.right - q.right : q.left - r.left)} del extremo`,
      // Cuánto cae su centro por debajo del de su título.
      desfase: Math.round((r.top + r.height / 2) - (h.top + h.height / 2)),
      color: rgb(getComputedStyle(sw).backgroundColor), debido: token(encendido ? '--color-acento' : '--color-borde-control') };
  });
  const medidas = [], flojos = [];
  for (const estado of ['true', 'false']) {
    for (const sw of await page.getByRole('switch').all()) if (await sw.getAttribute('aria-checked') !== estado) await sw.click();
    for (const donde of ['main', 'dialog[data-atajos]']) {
      if (donde !== 'main') await page.locator('footer [data-ver-atajos]').click();
      await asentado(page, 400);
      // Sin foco en el último pulsado: el medidor salta el enfocado.
      await page.evaluate(() => document.activeElement?.blur());
      await page.mouse.move(1, 1); await dosFotogramas(page); await transicionesAcabadas(page);
      for (const sw of await page.locator(donde).getByRole('switch').all()) medidas.push(await sw.evaluate(MEDIR));
      flojos.push(...(await page.evaluate(MEDIDOR)).fronteras.filter((x) => /Corrector|Atajos|Notificaciones/.test(x)));
    }
    await page.keyboard.press('Escape'); await asentado(page, 300);
  }
  const MEDIDA = '48 × 28, bola de 20 × 20 a 4 de arriba y 4 del extremo';
  const mal = medidas.filter((m) => m.medida !== MEDIDA), torcidos = medidas.filter((m) => Math.abs(m.desfase) > 6 || m.desfase !== medidas[0].desfase);
  const colores = medidas.filter((m) => m.color !== m.debido);
  ok(medidas.length === 8 && medidas.filter((m) => m.encendido).length === 4 && mal.length === 0,
     `en ${tema}, los tres del perfil y el de la lista de atajos, encendidos y apagados, miden ${MEDIDA}`
     + (mal.length ? `; no: ${mal.map((m) => `${m.nombre}, ${m.medida}`).join('; ')}` : ''));
  ok(torcidos.length === 0, `  a la altura de su título, y todos a la misma (${[...new Set(medidas.map((m) => `${m.desfase} px`))].join(', ')})`);
  ok(colores.length === 0, `  con el carril en el acento encendido y en el gris de los controles apagado (${[...new Set(medidas.map((m) => m.debido))].join(' y ')})`
     + (colores.length ? `; no: ${colores.map((m) => `${m.nombre}, en ${m.color}`).join('; ')}` : ''));
  ok(flojos.length === 0, '  y pasan de 3:1 frente a su tarjeta, y su bola frente al carril' + (flojos.length ? `; no: ${flojos.join(' | ')}` : ''));
  await page.close();
}

// El recuadro de la DEMO va a trazos, como su marca; el desplegable, en el
// acento y con el panel hundido; y la nota, abierta, en gris y donde empieza
// su rótulo (styles.css). El contraste de su texto, que pasa igual en gris,
// se mide arriba; que cambien al apretarlos, en `movil`.
console.log('\n— El recuadro de la DEMO, el desplegable y la nota, como dicen —');
{
  const acceso = await nuevaSesion({ etiqueta: 'recuadros' });
  const trazos = await acceso.evaluate(() => [...document.querySelectorAll('.recuadro-demo, .recuadro-demo .recuadro-marca')]
    .filter((e) => e.checkVisibility()).map((e) => ({ marca: e.classList.contains('recuadro-marca'),
      lados: ['Top', 'Right', 'Bottom', 'Left'].map((l) => getComputedStyle(e)[`border${l}Style`]) })));
  ok(trazos.some((x) => !x.marca) && trazos.some((x) => x.marca) && trazos.every((x) => x.lados.every((l) => l === 'dashed')),
     `en la pantalla de acceso, el recuadro de la DEMO va a trazos, como su marca (${trazos.map((x) => `${x.marca ? 'marca' : 'recuadro'}: ${[...new Set(x.lados)].join(', ')}`).join('; ')})`);
  await acceso.close();

  const permisos = await ir('Anfitrión', 'Votación', '/#/permisos', { etiqueta: 'desplegables' });
  const cadena = permisos.locator('.desplegable', { hasText: '¿Quién nombra a quién?' }).first();
  await cadena.click(); await transicionesAcabadas(permisos);
  const d = await cadena.evaluate(conColores(({ rgb, token }, e) => {
    const panel = document.getElementById(e.getAttribute('aria-controls'));
    return { boton: rgb(getComputedStyle(e).color), acento: token('--color-acento'),
             panel: panel && rgb(getComputedStyle(panel).backgroundColor), hundida: token('--color-superficie-hundida') };
  }));
  ok(d.boton === d.acento && d.panel === d.hundida,
     `«¿Quién nombra a quién?», en Permisos: el botón en el acento (${d.boton}) y, abierto, el panel hundido (${d.panel})`);
  await permisos.close();

  // La nota: el primer «Por qué» del Inicio de quien participa, en
  // Clasificación, y el del Gestor.
  for (const [rol, fase, ruta] of [['Participante', 'Clasificación', '/#/panel'], ['Gestor', 'Verificación', '/#/panel-gestor']]) {
    const page = await ir(rol, fase, ruta, { etiqueta: 'notas' });
    const nota = page.locator('.desplegable-nota').first();
    await nota.click();
    // Abierta ya: el panel se pinta en la vuelta siguiente al clic, y con la
    // máquina cargada se mediría aún plegado, sin renglones que medir.
    const abierta = await hasta(page, () => {
      const e = document.querySelector('.desplegable-nota');
      return e.getAttribute('aria-expanded') === 'true' && document.getElementById(e.getAttribute('aria-controls')).checkVisibility();
    });
    await transicionesAcabadas(page);
    const n = await nota.evaluate(conColores(({ rgb, token }, e) => {
      const panel = document.getElementById(e.getAttribute('aria-controls'));
      const rotulo = [...e.querySelectorAll('span')].find((s) => /^Por qué/.test(s.textContent.trim())) ?? e;
      const texto = [...panel.querySelectorAll('*'), panel].flatMap((x) => [...x.childNodes]).find((c) => c.nodeType === 3 && c.textContent.trim());
      const r = document.createRange(); r.selectNodeContents(texto);
      const izquierda = r.getClientRects()[0]?.left;
      return { desdeElBoton: Math.round(izquierda - e.getBoundingClientRect().left), desdeElRotulo: Math.round(izquierda - rotulo.getBoundingClientRect().left),
               color: rgb(getComputedStyle(panel).color), suave: token('--color-texto-suave') };
    }));
    ok(abierta && n.desdeElBoton === 20 && n.desdeElRotulo === 0 && n.color === n.suave,
       `la primera nota del Inicio ${rol === 'Gestor' ? 'del Gestor' : 'de quien participa'}, abierta, empieza bajo su rótulo, a ${n.desdeElBoton} px del botón, y en gris (${n.color})`);
    await page.close();
  }
}

console.log('\n— Y en colores forzados, lo que era fondo o sombra se sigue viendo —');
{
  // El contraste alto de Windows impone colores del sistema, quita fondos y
  // sombras. Con el modo puesto: botones con contorno y el lado elegido con el
  // suyo.
  const page = await nuevaSesion({ viewport: { width: 1024, height: 900 } });
  await page.emulateMedia({ forcedColors: 'active', colorScheme: 'dark' });
  // El contraste más alto entre un píxel de cada caja y su centro, que en este
  // modo es el color de la página: lo que se ve de su borde, con lo que lo
  // difumine o lo atenúe.
  const filos = async (sel) => {
    const razones = [];
    for (const e of await page.locator(sel).all()) {
      razones.push(await enLaCaptura(page, recorte(await e.boundingBox()), ({ razon }, { data: px, width: w, height: h }) => {
        const en = (i) => [px[i], px[i + 1], px[i + 2]];
        const centro = en((Math.floor(h / 2) * w + Math.floor(w / 2)) * 4);
        let mayor = 1;
        for (let i = 0; i < px.length; i += 4) mayor = Math.max(mayor, razon(en(i), centro));
        return +mayor.toFixed(2);
      }));
    }
    return razones;
  };
  await entrar(page, 'Participante', 'Votación');
  await page.goto(URL + '/#/mi-perfil'); await quieto(page);
  // Las opciones de tema y letra marcan la elegida con un fondo, que en este
  // modo toma el color de la página: se compara con la caja que las contiene.
  const opciones = await page.locator('[role="radiogroup"]').evaluateAll((gs) => gs.map((g) => {
    const i = g.querySelector('input:checked');
    return { caja: getComputedStyle(g).backgroundColor, elegida: i && getComputedStyle(i.nextElementSibling).backgroundColor };
  }));
  // Por el tono, sin opacidad: el color de la página al 80 % sobre sí misma es
  // otra cadena pero el mismo color.
  const tono = (c) => (String(c).match(/\d+(\.\d+)?/g) || []).slice(0, 3).join(',');
  ok(opciones.length === 2 && opciones.every((o) => o.elegida && tono(o.elegida) !== tono(o.caja)),
     `en colores forzados, en los ${opciones.length} grupos de opciones se ve cuál es la elegida: ${opciones.map((o) => `${o.elegida} sobre ${o.caja}`).join('; ')}`);

  await page.goto(URL + '/#/panel'); await quieto(page);
  const contornos = await page.locator('main button').evaluateAll((els) => els
    .filter((e) => e.getClientRects().length)
    .map((e) => { const s = getComputedStyle(e); return { texto: e.textContent.trim().slice(0, 30),
      contorno: s.outlineStyle !== 'none' ? parseFloat(s.outlineWidth) : 0, borde: parseFloat(s.borderTopWidth) }; }));
  const sinContorno = contornos.filter((c) => c.contorno < 1 && c.borde < 1);
  ok(contornos.length > 0 && sinContorno.length === 0,
     `los ${contornos.length} botones del Inicio se distinguen como botones${sinContorno.length ? ', menos ' + sinContorno.map((c) => `«${c.texto}»`).join(', ') : ''}`);

  // Lo que calendario y chapas dicen con un fondo: el punto de la fase en curso,
  // lo andado (el relleno de su tramo: cada tramo lleva el suyo) y el trazo
  // hecho frente a la página; el punto de la chapa, frente a su chapa. La de la
  // fase se mira en el selector de los comicios de la casa, que la lleva en
  // cada uno.
  await page.getByRole('button', { name: 'Comicios de la casa' }).click(); await asentado(page, 300);
  const calendario = await page.evaluate(() => {
    const fondo = (sel, pseudo) => { const e = document.querySelector(sel); return e && getComputedStyle(e, pseudo).backgroundColor; };
    return { pagina: getComputedStyle(document.body).backgroundColor, punto: fondo('[data-punto]'), relleno: fondo('[data-tramo="en-curso"] [data-relleno]'),
             hecho: fondo('[data-tramo="hecha"]'), chapa: fondo('[data-chapa="en-curso"]'), puntoDeLaChapa: fondo('[data-chapa="en-curso"]', '::before') };
  });
  ok([calendario.punto, calendario.relleno, calendario.hecho].every((c) => c && tono(c) !== tono(calendario.pagina))
       && calendario.puntoDeLaChapa && tono(calendario.puntoDeLaChapa) !== tono(calendario.chapa),
     `el calendario y la chapa de la fase dicen dónde se está: punto ${calendario.punto}, andado ${calendario.relleno} y trazo hecho ${calendario.hecho} sobre ${calendario.pagina}; punto de la chapa ${calendario.puntoDeLaChapa} sobre ${calendario.chapa}`);
  await page.keyboard.press('Escape'); await asentado(page, 200);

  // El globo de una pista, sin fondo ni sombra en este modo: lo cierra un filo
  // por dentro, y el hueco hasta su botón (borde transparente) no se pinta.
  const menos7 = page.locator('[data-mover="-7"]');
  const caja = await menos7.boundingBox();
  await page.mouse.move(caja.x + caja.width / 2, caja.y + caja.height / 2, { steps: 2 });
  await hasta(page, (sel) => getComputedStyle(document.querySelector(sel), '::after').opacity === '1', '[data-mover="-7"]');
  const globo = await menos7.evaluate((e) => {
    const s = getComputedStyle(e, '::after');
    return { filo: s.boxShadow, hueco: s.borderTopColor, ancho: parseFloat(s.borderTopWidth) };
  });
  ok(/inset/.test(globo.filo) && globo.ancho > 0 && /^rgba\(\d+, \d+, \d+, 0\)$/.test(globo.hueco),
     `el globo de una pista se cierra con un filo (${globo.filo}), y el hueco hasta su botón sigue sin pintar (${globo.hueco})`);
  await page.mouse.move(2, 600);

  await activarCuenta(page);
  // El contorno de cada lado: el del elegido, y cero en el otro.
  const contornoDeLosLados = async () => {
    await transicionesAcabadas(page);
    return page.locator('[data-duelo]').evaluateAll((ds) => ds.map((d) => { const s = getComputedStyle(d); return s.outlineStyle !== 'none' ? parseFloat(s.outlineWidth) : 0; }));
  };
  await page.goto(URL + '/#/votar'); await quieto(page);
  // La firma tapada, que es un fondo, se ve por su borde. El estilo calculado
  // diría que lo tiene aunque un difuminado lo borrara: se mira en píxeles, con
  // el contraste que se pide a un control.
  await transicionesAcabadas(page);
  const enLaSala = await filos('main [data-tapada]');
  ok(enLaSala.length === 2 && enLaSala.every((r) => r >= 3),
     `en la sala, las dos firmas tapadas se ven: su filo, frente a lo de dentro, a ${enLaSala.map((r) => `${r}:1`).join(' y ')}, de 3:1`);
  // Durante la espera del duelo, la barra está bloqueada: su pulgar, en el
  // gris del sistema, y no en el color que toma pasada la espera.
  await page.getByRole('button', { name: /Votar públicamente/i }).first().click();
  await asentado(page, 600);
  const bloqueado = await page.evaluate(() => {
    const p = document.querySelector('[role="slider"][aria-disabled="true"] .barra-pulgar');
    return p && getComputedStyle(p).backgroundColor;
  });
  await atrasarDuelo(page);
  await hasta(page, () => !!document.querySelector('[role="slider"]:not([aria-disabled="true"])'));
  // Con las transiciones acabadas: `transition-all` también anima el contorno.
  const lados = await contornoDeLosLados();
  const sala = await page.evaluate(() => {
    const barra = document.querySelector('[role="slider"]'), s = getComputedStyle(barra);
    return { carril: s.backgroundColor, pulgar: getComputedStyle(barra.querySelector('.barra-pulgar')).backgroundColor, contorno: parseFloat(s.outlineWidth) };
  });
  ok(sala.pulgar !== sala.carril && sala.contorno >= 1,
     `la barra de confirmación tiene carril y pulgar: ${sala.pulgar} sobre ${sala.carril}, con un contorno de ${sala.contorno} px`);
  ok(bloqueado && bloqueado !== sala.pulgar,
     `  y durante la espera, bloqueada, su pulgar va en otro color: ${bloqueado}, y pasada la espera, ${sala.pulgar}`);
  ok(lados.length === 2 && lados[0] >= 2 && lados[1] === 0,
     `y el lado elegido se distingue del otro: contornos de ${lados.join(' y ')} px`);

  // El duelo de la portada, con las marcas de la sala.
  await page.goto(URL + '/#/'); await quieto(page);
  await transicionesAcabadas(page);
  const enLaPortada = await filos('main [data-tapada]');
  ok(enLaPortada.length === 2 && enLaPortada.every((r) => r >= 3),
     `en la portada, las dos firmas tapadas también se ven: su filo, a ${enLaPortada.map((r) => `${r}:1`).join(' y ')}`);
  await page.locator('main [data-texto-del-voto]').first().click(); await asentado(page, 400);
  const portada = await contornoDeLosLados();
  ok(portada.length === 2 && portada[0] >= 2 && portada[1] === 0,
     `y la elegida se distingue de la otra, como en la sala: contornos de ${portada.join(' y ')} px`);
  await page.close();
}

// Lo que se pinta junto a lo actual y junto a otro igual que no lo es: una
// tira de 16 × 4 px sobre el filete que los dos comparten. Con la raya,
// distintas; sin ella, el mismo filete. El color de su seudoelemento no
// basta: una regla puede dárselo aunque no se pinte.
//
// Bajo una pestaña en raya, a ras de su borde de abajo; sobre un destino de la
// navegación del teléfono, a ras del de arriba y en su centro, lejos del icono
// y de la cuenta del buzón.
const juntoALoEnCurso = async (page, sel, lado) => {
  await page.mouse.move(1, 1);
  await transicionesAcabadas(page);
  const cajas = await page.locator(sel).evaluateAll((es, lado) => es.filter((e) => e.checkVisibility()).map((e) => {
    const r = e.getBoundingClientRect();
    return { actual: e.matches('[aria-current="page"], [data-actual]'),
             ...(lado === 'abajo' ? { x: Math.round(r.left) + 4, y: Math.round(r.bottom) - 2 } : { x: Math.round(r.left + r.width / 2) - 8, y: Math.round(r.top) - 1 }) };
  }), lado);
  const tira = async (c) => (await page.screenshot({ clip: { x: c.x, y: c.y, width: 16, height: 4 } })).toString('base64');
  const actual = cajas.find((c) => c.actual), otra = cajas.find((c) => !c.actual);
  return actual && otra ? { distinta: await tira(actual) !== await tira(otra) } : null;
};
const bajoLaPestana = (page) => juntoALoEnCurso(page, '.pestana-raya', 'abajo');
const sobreElDestino = (page) => juntoALoEnCurso(page, '.destino-inferior', 'arriba');

console.log('\n— Con los colores propios, lo puesto, lo actual y lo elegido se distinguen de lo de al lado —');
{
  // Cada marca frente a la de al lado, en los dos temas:
  //   - el destino en curso de la barra y el buzón;
  //   - la pestaña y la raya de la pestaña en raya;
  //   - lo que se ve del buzón, el filtro y la entrada de un menú;
  //   - el comicio que se elige y el del Inicio del Anfitrión;
  //   - la opción elegida;
  //   - la papeleta elegida de un duelo, con la barra que la firma;
  //   - el destino en curso de la navegación del teléfono.
  // Lo que se ve de cada uno de los que casan: los colores, en píxeles, como los
  // de los tokens; y si la sombra es un filo por dentro, su ancho y su color.
  const estilos = (page, sel) => page.evaluate(conColores(({ rgb }, sel) => [...document.querySelectorAll(sel)].filter((e) => e.checkVisibility()).map((e) => {
    const s = getComputedStyle(e), filo = s.boxShadow.match(/^(.*?)\s+0px 0px 0px (\d+(?:\.\d+)?)px inset$/);
    return { nombre: e.textContent.trim().replace(/\s+/g, ' '), fondo: rgb(s.backgroundColor), texto: rgb(s.color), borde: `${parseFloat(s.borderTopWidth)} px de ${rgb(s.borderTopColor)}`,
             peso: s.fontWeight, sombra: s.boxShadow, filo: filo ? `${filo[2]} px de ${rgb(filo[1])}` : s.boxShadow };
  })), sel);
  const estilo = async (page, sel) => (await estilos(page, sel))[0];
  const pixel = (page, x, y) => enLaCaptura(page, { x: Math.floor(x), y: Math.floor(y), width: 1, height: 1 }, (k, { data }) => [...data.slice(0, 4)].join(','));
  // Con el ratón fuera y todo quieto. El navegador mueve el ratón con el
  // fotograma siguiente, y solo entonces echa a andar lo que se destiñe al
  // dejar de estar encima: se esperan dos fotogramas, y luego a que acabe todo.
  // Sin ellos, la medida podría llegar con la transición a medias.
  const quietas = async (page) => {
    await page.mouse.move(1, 1);
    await dosFotogramas(page);
    await transicionesAcabadas(page);
  };

  for (const esquema of ['light', 'dark']) {
    const tema = esquema === 'dark' ? 'la tinta' : 'el papel';
    const page = await nuevaSesion({ etiqueta: 'marcas' });
    await page.emulateMedia({ colorScheme: esquema });
    await entrar(page, 'Participante', 'Votación'); await quietas(page);
    const t = await page.evaluate(conColores(({ token }) => ({ tinta: token('--color-texto'), suave: token('--color-texto-suave'), primario: token('--color-primario'),
      acento: token('--color-acento'), control: token('--color-borde-control'), fondo: token('--color-fondo'),
      elegida: token(document.documentElement.classList.contains('dark') ? '--color-seleccion' : '--color-superficie') })));
    // Lo elegido va recuadrado en tinta, y no macizo, que es como va el acto de
    // la pantalla: su texto, en la tinta de la página, y alrededor, por dentro,
    // un filo de 1 px de la misma.
    const recuadrada = (m) => !!m && m.texto === t.tinta && m.filo === `1 px de ${t.tinta}`;

    const destino = await page.evaluate(() => {
      const e = document.querySelector('.destino[aria-current="page"]'), r = e.getBoundingClientRect();
      return { nombre: e.textContent.trim(), pintada: getComputedStyle(e, '::after').content !== 'none', x: r.left + r.width / 2, y: r.bottom - 0.5 };
    });
    const enSuRaya = await pixel(page, destino.x, destino.y);
    ok(destino.pintada && enSuRaya === t.primario, `en ${tema}, «${destino.nombre}», el destino en curso de la barra, lleva su raya pintada en el primario (${enSuRaya})`);

    await page.goto(URL + '/#/auditoria#participantes'); await quieto(page); await quietas(page);
    const documento = await bajoLaPestana(page);
    const suRotulo = await estilo(page, '.pestana-raya[aria-current="page"]'), losDemas = await estilos(page, '.pestana-raya:not([aria-current])');
    ok(documento?.distinta && suRotulo?.texto === t.tinta && losDemas.length >= 3 && losDemas.every((x) => x.texto === t.suave),
       `  bajo el documento de Transparencia en que se está se pinta su raya, y bajo otro no; y su rótulo va en la tinta (${suRotulo?.texto}), y los de ${losDemas.map((x) => `«${x.nombre}»`).join(', ')}, en gris (${[...new Set(losDemas.map((x) => x.texto))].join(' y ')})`);

    const buzonFuera = await estilo(page, '.buzon');
    await page.goto(URL + '/#/comunicacion'); await quieto(page); await quietas(page);
    const raya = await bajoLaPestana(page);
    // De dónde a dónde va, y el filete de su fila.
    const r = await page.evaluate(() => {
      const e = document.querySelector('.pestana-raya[aria-current="page"]'), a = getComputedStyle(e, '::after');
      let fila = e.parentElement;
      while (fila && parseFloat(getComputedStyle(fila).borderBottomWidth) === 0) fila = fila.parentElement;
      const abajo = e.getBoundingClientRect().bottom - parseFloat(a.bottom), delFilete = fila.getBoundingClientRect().bottom;
      return { raya: [abajo - parseFloat(a.height), abajo], filete: [delFilete - parseFloat(getComputedStyle(fila).borderBottomWidth), delFilete] };
    });
    ok(raya?.distinta && r.raya[0] <= r.filete[0] && r.raya[1] >= r.filete[1],
       `  en Comunicación, bajo la pestaña en curso se pinta su raya, y bajo otra no: de ${r.raya.join(' a ')} px, sobre el filete de su fila (de ${r.filete.join(' a ')})`);
    // Lo recibido o lo enviado, uno de dos: en casillas, como los grupos del
    // directorio, y no en filtros, que se ponen y se quitan.
    const QUE = '[aria-label="Qué mensajes ver"]';
    const visto = await estilo(page, `${QUE} .pestana[aria-pressed="true"]`), elOtro = await estilo(page, `${QUE} .pestana[aria-pressed="false"]`);
    const filtros = await page.locator('main .filtro').count();
    ok(visto && elOtro && filtros === 0 && visto.fondo !== elOtro.fondo && visto.texto !== elOtro.texto && recuadrada(visto) && elOtro.filo === 'none',
       `  en el buzón, lo que se ve va recuadrado en tinta: ${visto?.texto} sobre ${visto?.fondo}, y lo otro, ${elOtro?.texto} sobre ${elOtro?.fondo}, sin recuadro`
       + (filtros ? ` (no: en Comunicación hay ${filtros} filtros)` : ''));
    const buzon = await estilo(page, '.buzon[aria-current="page"]');
    ok(buzon && buzonFuera && buzon.fondo !== buzonFuera.fondo && buzon.texto !== buzonFuera.texto,
       `  y el buzón de la barra, mientras se está en él, hundido: ${buzon?.texto} sobre ${buzon?.fondo}, y fuera, ${buzonFuera?.texto} sobre ${buzonFuera?.fondo}`);
    // La casilla, que es de los grupos que se eligen dentro de una vista: los
    // del directorio, y lo que se ve del buzón, igual.
    await page.goto(URL + '/#/comunicacion#participantes'); await quieto(page); await quietas(page);
    const viva = await estilo(page, '.pestana[aria-current="page"]'), otra = await estilo(page, '.pestana:not([aria-current])');
    const como = (m) => m && [m.fondo, m.texto, m.borde, m.peso, m.filo].join(' / ');
    ok(viva && otra && como(viva) === como(visto) && como(otra) === como(elOtro),
       `  y en su directorio, el grupo en que se está va como lo que se ve del buzón, y los demás, como lo otro (${como(viva)} y ${como(otra)}; en el buzón, ${como(visto)} y ${como(elOtro)})`);
    // El filtro, que se pone y se quita: los de las materias del registro
    // administrativo, con uno puesto.
    await page.goto(URL + '/#/auditoria#administracion'); await quieto(page);
    await page.locator('main .filtro').first().click(); await quieto(page); await quietas(page);
    const puesto = await estilo(page, '.filtro[aria-pressed="true"]'), sueltos = await estilos(page, '.filtro[aria-pressed="false"]');
    ok(recuadrada(puesto) && puesto.borde === `1 px de ${t.tinta}` && sueltos.length >= 2
       && sueltos.every((x) => x.fondo !== puesto.fondo && x.texto !== puesto.texto && x.filo === 'none' && x.borde === `1 px de ${t.control}`),
       `  en el registro administrativo, el filtro puesto va hundido y recuadrado en tinta, con su borde y un filo por dentro: ${puesto?.texto} sobre ${puesto?.fondo}, y los ${sueltos.length} sueltos, con 1 px del gris de los controles y sin filo: ${[...new Set(sueltos.map(como))].join('; ')}`);

    // La opción elegida sobresale de su carril: más clara que él, también en
    // la tinta, donde la superficie sería un hueco, y va en el gris de la
    // selección. Y recuadrada, como lo demás que se elige; las otras, sin fondo
    // ni recuadro.
    await page.goto(URL + '/#/mi-perfil'); await quieto(page); await quietas(page);
    const elegidas = await estilos(page, 'app-opciones input:checked + .opcion'), noElegidas = await estilos(page, 'app-opciones input:not(:checked) + .opcion');
    const [luzElegida, luzDelCarril] = await page.evaluate(conColores(({ rgba, luz }) => ['input:checked + .opcion', '[role="radiogroup"]']
      .map((sel) => +luz(rgba(getComputedStyle(document.querySelector('app-opciones ' + sel)).backgroundColor)).toFixed(4))));
    ok(elegidas.length === 2 && elegidas.every((o) => o.fondo === t.elegida && recuadrada(o)) && luzElegida > luzDelCarril
       && noElegidas.length >= 2 && noElegidas.every((o) => o.fondo.endsWith(',0') && o.filo === 'none'),
       `  en el perfil, ${elegidas.map((o) => `«${o.nombre}»`).join(' y ')}, elegidas, en ${elegidas[0]?.fondo}, más claro que su carril (luz ${luzElegida} frente a ${luzDelCarril}), y recuadradas en tinta; las demás, sin fondo ni recuadro`);

    // La papeleta elegida, como lo demás que se elige: recuadrada en tinta, con
    // su borde y un filo por dentro, y su marca, «Elegida», en la misma tinta;
    // la otra, con su borde de pelo, sin filo y sin atenuar. El acento es de lo
    // que firma: el pulgar y el recorrido de la barra, pasada la espera.
    await page.goto(URL + '/#/votar'); await quieto(page);
    await activarCuenta(page);
    await atrasarDuelo(page);
    await page.getByRole('button', { name: /Votar públicamente/i }).first().click();
    await hasta(page, () => !!document.querySelector('[role="slider"]:not([aria-disabled="true"])')); await quietas(page);
    const elegida = await estilo(page, '[data-duelo][data-elegida]'), rival = await estilo(page, '[data-duelo]:not([data-elegida])');
    const marca = await estilo(page, '[data-duelo][data-elegida] [data-numero] + span');
    ok(recuadrada(elegida) && elegida.borde === `1 px de ${t.tinta}` && !!rival && rival.filo === 'none' && rival.borde !== elegida.borde
       && rival.fondo === elegida.fondo && rival.texto === elegida.texto && marca?.texto === t.tinta,
       `  en la sala, la papeleta elegida va recuadrada en tinta, con su borde y un filo por dentro, y su marca, «Elegida», en la misma tinta (${marca?.texto}); la otra, con el borde de pelo (${rival?.borde}), sin filo y sin atenuar`);
    const [carril, pulgar, recorrido] = [await estilo(page, '[role="slider"]'), await estilo(page, '[role="slider"] .barra-pulgar'), await estilo(page, '[role="slider"] .barra-relleno')].map((x) => x?.fondo);
    ok(pulgar === t.acento && recorrido === t.acento && carril !== t.acento,
       `  y la barra que firma lleva el pulgar y el recorrido en el acento, el azul de la firma (${pulgar}), sobre su carril (${carril})`);

    // Y en el teléfono, sobre el destino en curso engorda en el primario el
    // filete de la navegación, y sobre los demás no: el tercer píxel desde
    // arriba, en su centro, es de la raya, y en los demás, del fondo.
    await alAncho(page, 390, 844);
    await page.goto(URL + '/#/panel'); await quieto(page); await quietas(page);
    const destinos = await page.evaluate(() => [...document.querySelectorAll('.destino-inferior')].map((e) => {
      const q = e.getBoundingClientRect();
      return { actual: e.matches('[aria-current="page"], [data-actual]'), x: q.left + q.width / 2, y: q.top + 1.5 };
    }));
    const abajo = await estilos(page, '.destino-inferior');
    for (const [i, d] of destinos.entries()) Object.assign(d, abajo[i], { pixel: await pixel(page, d.x, d.y) });
    const enCurso = destinos.filter((d) => d.actual), otros = destinos.filter((d) => !d.actual);
    ok(enCurso.length === 1 && enCurso[0].pixel === t.primario && enCurso[0].texto === t.tinta
       && otros.length >= 2 && otros.every((d) => d.pixel === t.fondo && d.texto !== t.tinta),
       `  y abajo, en el teléfono, sobre «${enCurso[0]?.nombre}», el destino en curso, engorda en el primario el filete de la navegación (${enCurso[0]?.pixel}), y su rótulo va en la tinta; sobre los otros ${otros.length}, el fondo (${[...new Set(otros.map((d) => d.pixel))].join(' y ')})`);
    await page.close();

    // El comicio vigente entre los de la casa, al elegir: recuadrado en tinta,
    // como todo lo elegido, sobre la misma hoja que los demás, que van con su
    // borde de pelo y sin filo.
    const gestor = await nuevaSesion({ etiqueta: 'marcas' });
    await gestor.emulateMedia({ colorScheme: esquema });
    await entrar(gestor, 'Gestor', 'Votación');
    await gestor.goto(URL + '/#/panel-gestor'); await quieto(gestor);
    await gestor.getByRole('button', { name: 'Comicios de la casa' }).click(); await quieto(gestor); await quietas(gestor);
    const vigente = await estilo(gestor, '.eleccion[aria-current]'), elegible = await estilo(gestor, '.eleccion:not([aria-current]):enabled');
    ok(recuadrada(vigente) && !!elegible && vigente.borde === `1 px de ${t.tinta}` && vigente.fondo === elegible.fondo && elegible.borde !== vigente.borde && elegible.filo === 'none',
       `  al elegir comicio, el vigente va recuadrado en tinta (borde, ${vigente?.borde}; filo, ${vigente?.filo}) sobre la hoja de los demás (${vigente?.fondo}), que llevan su borde de pelo (${elegible?.borde}) y ningún filo (${elegible?.filo})`);
    await gestor.close();

    // El comicio actual en el Inicio del Anfitrión, con su raya; y en «Más»,
    // en el teléfono, el destino en curso en seminegra.
    const anfitrion = await nuevaSesion({ etiqueta: 'marcas' });
    await anfitrion.emulateMedia({ colorScheme: esquema });
    await entrar(anfitrion, 'Anfitrión', 'Verificación');
    await anfitrion.goto(URL + '/#/panel-anfitrion'); await quieto(anfitrion); await quietas(anfitrion);
    const actual = await estilo(anfitrion, '.fila-comicio[aria-current]'), demas = await estilo(anfitrion, '.fila-comicio:not([aria-current])');
    ok(actual && demas && /inset/.test(actual.sombra) && /\b3px 0px 0px/.test(actual.sombra) && demas.sombra === 'none',
       `  en el Inicio del Anfitrión, el comicio actual lleva su raya (${actual?.sombra}), y los demás, ninguna (${demas?.sombra})`);
    await anfitrion.setViewportSize({ width: 390, height: 844 });
    await anfitrion.goto(URL + '/#/permisos'); await quieto(anfitrion);
    await anfitrion.getByRole('navigation', { name: 'Principal' }).getByRole('button', { name: 'Más', exact: true }).click();
    await quieto(anfitrion); await quietas(anfitrion);
    const aqui = await estilo(anfitrion, '#destinos-mas .entrada-menu[aria-current="page"]'), resto = await estilos(anfitrion, '#destinos-mas .entrada-menu:not([aria-current="page"])');
    ok(aqui?.nombre === 'Permisos' && Number(aqui.peso) >= 600 && resto.length > 0 && resto.every((e) => Number(e.peso) < Number(aqui.peso)),
       `  y en «Más», a 390 px, «${aqui?.nombre}», donde se está, con peso ${aqui?.peso}, y ${resto.map((e) => `«${e.nombre}» con ${e.peso}`).join(', ')}`);
    await anfitrion.close();
  }
}

console.log('\n— Y en colores forzados, se ve dónde se está y lo que está puesto —');
{
  // Lo vigente (destino de las navegaciones, buzón, pestaña, filtro, chapa,
  // comicio y sección) no puede marcarse solo con fondo, raya de fondo o
  // sombra, que el modo quita. Se lee lo pintado con el modo puesto, en los dos
  // esquemas, por el tono: la marca frente a la página o a las demás, con las
  // transiciones acabadas.
  const tono = (c) => (String(c).match(/\d+(\.\d+)?/g) || []).slice(0, 3).join(',');
  // Relleno, contorno y color del texto del elemento (o su seudoelemento), y si
  // todo lo escrito dentro hereda el color de la marca.
  const marca = async (page, sel, pseudo = null) => {
    await transicionesAcabadas(page);
    return page.evaluate(([sel, pseudo]) => {
      const e = document.querySelector(sel);
      if (!e) return null;
      const s = getComputedStyle(e, pseudo);
      const escritos = [e, ...e.querySelectorAll('*')].filter((x) => [...x.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()));
      return { fondo: s.backgroundColor, texto: s.color, contorno: s.outlineStyle === 'none' ? 'ninguno' : s.outlineColor,
               ancho: s.outlineStyle === 'none' ? 0 : parseFloat(s.outlineWidth), pagina: getComputedStyle(document.body).backgroundColor,
               dentro: escritos.every((x) => getComputedStyle(x).color === s.color) };
    }, [sel, pseudo]);
  };
  const distinto = (a, b) => a && b && tono(a) !== tono(b);
  // Lo actual de `sel`: un contorno interior más grueso y de otro color que el
  // de los demás.
  const conContorno = async (page, que, sel) => {
    const este = await marca(page, sel + '[aria-current]'), aquel = await marca(page, sel + ':not([aria-current])');
    ok(este && aquel && este.ancho > aquel.ancho && distinto(este.contorno, aquel.contorno),
       `  ${que}, con su contorno: ${este?.ancho} px en ${este?.contorno}, y los demás, ${aquel?.ancho} px en ${aquel?.contorno}`);
  };
  // Los interruptores de `donde`: su carril y, en píxeles, el contraste de la
  // bola con él, que el color calculado de los dos diría distinto aunque no se
  // distinguieran.
  const interruptores = async (page, donde) => {
    const medidas = [];
    for (const sw of await page.locator(donde).getByRole('switch').all()) {
      // A la vista: la foto solo saca lo que cabe en la ventana.
      await sw.evaluate((e) => e.scrollIntoView({ block: 'center' }));
      await page.mouse.move(1, 1); await dosFotogramas(page); await transicionesAcabadas(page);
      const m = await sw.evaluate((e) => {
        const r = e.getBoundingClientRect(), q = e.querySelector('span').getBoundingClientRect(), s = getComputedStyle(e);
        const bola = [q.left + q.width / 2, q.top + q.height / 2];
        return { nombre: e.getAttribute('aria-label'), color: s.backgroundColor, borde: parseFloat(s.borderTopWidth), bola, carril: [2 * (r.left + r.width / 2) - bola[0], bola[1]] };
      });
      medidas.push({ ...m, razon: contrasteEntre(...await lucesDePantalla(page, await sw.boundingBox(), [m.bola, m.carril])) });
    }
    return medidas;
  };
  // «Ahora» en el Inicio al que se llega: con acto, su caja es la marca que el
  // modo respeta, con el filete que la abre, que es un borde; sin acto, un
  // renglón sin caja que no se confunda con él.
  const ahoras = (page) => page.evaluate(() => [...document.querySelectorAll('main [data-ahora]')].filter((e) => e.checkVisibility())
    .map((e) => { const s = getComputedStyle(e);
      return { acto: e.hasAttribute('data-acto'), borde: s.borderTopStyle !== 'none' && parseFloat(s.borderTopWidth) >= 1 ? s.borderTopColor : null,
               pagina: getComputedStyle(document.body).backgroundColor }; }));
  const vistos = [];

  for (const esquema of ['dark', 'light']) {
    const nombre = esquema === 'dark' ? 'oscuro' : 'claro';
    const page = await nuevaSesion();
    await page.emulateMedia({ forcedColors: 'active', colorScheme: esquema });
    // El trazo que une las fases del acceso, quitado: cortaría el contorno de
    // cada botón.
    await page.getByRole('button', { name: /^Participante/ }).click(); await quieto(page);
    const trazos = await page.locator('[data-trazo]').evaluateAll((ts) => ts.map((t) => getComputedStyle(t).display));
    ok(trazos.length >= 3 && trazos.every((d) => d === 'none'), `en ${nombre}, al elegir fase, los ${trazos.length} trazos entre los botones no salen`);
    await page.getByRole('button', { name: /^Volver a los roles/ }).click(); await quieto(page);

    await entrar(page, 'Participante', 'Votación');
    vistos.push(...(await ahoras(page)).map((a) => ({ ...a, esquema: nombre, quien: 'Participante' })));
    const raya = await marca(page, '.destino[aria-current="page"]', '::after');
    ok(distinto(raya?.fondo, raya?.pagina), `  el destino en curso de la barra lleva su raya: ${raya?.fondo} sobre ${raya?.pagina}`);
    // Lo que solo existe en la DEMO va a trazos: sin su violeta, el trazo es lo
    // que la distingue, en la chapa de la barra y en el filete de su banda.
    const demo = await page.evaluate(() => {
      const c = getComputedStyle(document.querySelector('[data-desplegar-dia]'));
      const f = getComputedStyle(document.querySelector('#dia-demo > div'));
      return { chapa: c.borderTopStyle, color: c.borderTopColor, ancho: parseFloat(c.borderTopWidth), banda: f.borderBottomStyle,
               pagina: getComputedStyle(document.body).backgroundColor };
    });
    ok(demo.chapa === 'dashed' && demo.ancho >= 1 && distinto(demo.color, demo.pagina) && demo.banda === 'dashed',
       `  la chapa de la DEMO y el filete de su banda van a trazos (${demo.chapa} y ${demo.banda}, en ${demo.color})`);

    await page.goto(URL + '/#/comunicacion'); await quieto(page);
    const buzon = await marca(page, '.buzon[aria-current="page"]');
    ok(distinto(buzon?.fondo, buzon?.pagina) && distinto(buzon.texto, buzon.fondo),
       `  el buzón en que se está, su relleno: ${buzon?.fondo}, con el sobre en ${buzon?.texto}`);
    // La raya, por lo que se pinta: el color de su `::after` lo da también la
    // regla de este modo, aunque no se pinte.
    const pestana = await marca(page, '.pestana-raya[aria-current="page"]', '::after');
    const rayada = await bajoLaPestana(page);
    ok(distinto(pestana?.fondo, pestana?.pagina) && rayada?.distinta, `  la pestaña en curso, su raya, que se pinta bajo ella y no bajo otra: ${pestana?.fondo}`);
    const QUE = '[aria-label="Qué mensajes ver"]';
    const visto = await marca(page, `${QUE} .pestana[aria-pressed="true"]`), elOtro = await marca(page, `${QUE} .pestana[aria-pressed="false"]`);
    ok(distinto(visto?.fondo, elOtro?.fondo) && distinto(visto.texto, visto.fondo) && visto.dentro,
       `  lo que se ve del buzón, relleno (${visto?.fondo} frente a ${elOtro?.fondo}), y con su cuenta en el color de su texto`);

    await page.goto(URL + '/#/auditoria'); await quieto(page);
    const documento = await marca(page, '.pestana-raya[aria-current="page"]', '::after');
    const suRaya = await bajoLaPestana(page);
    ok(distinto(documento?.fondo, documento?.pagina) && suRaya?.distinta,
       `  el documento de Transparencia en que se está, su raya, que se pinta bajo él y no bajo otro: ${documento?.fondo}`);
    await page.goto(URL + '/#/auditoria#administracion'); await quieto(page);
    await page.locator('main .filtro').first().click(); await quieto(page); await page.mouse.move(1, 1);
    const puesto = await marca(page, '.filtro[aria-pressed="true"]'), suelto = await marca(page, '.filtro[aria-pressed="false"]');
    ok(distinto(puesto?.fondo, suelto?.fondo) && distinto(puesto.texto, puesto.fondo) && puesto.dentro,
       `  el filtro puesto del registro administrativo, relleno (${puesto?.fondo} frente a ${suelto?.fondo}), y con su cuenta en el color de su texto`);
    await page.goto(URL + '/#/comunicacion#participantes'); await quieto(page);
    const viva = await marca(page, '.pestana[aria-current="page"]'), otra = await marca(page, '.pestana:not([aria-current])');
    ok(distinto(viva?.fondo, otra?.fondo) && distinto(viva.texto, viva.fondo) && viva.dentro,
       `  el grupo del directorio en que se está, relleno: ${viva?.fondo} frente a ${otra?.fondo}`);

    // Para que el sobre lleve cuenta.
    await llegaUnMensaje(page);
    await page.goto(URL + '/#/panel'); await quieto(page);
    const cuenta = await marca(page, '[data-insignia-nuevos]');
    ok(distinto(cuenta?.fondo, cuenta?.pagina) && distinto(cuenta.texto, cuenta.fondo),
       `  la cuenta del buzón, en su círculo: ${cuenta?.texto} sobre ${cuenta?.fondo}`);

    // Lo que flota con fondo de color y sombra, que el modo quita, lleva su
    // filo para no quedar como un renglón más sobre lo que tapa: el aviso de
    // la raíz y la burbuja de cada pantalla (esta, puesta a mano: sale tras un
    // acto).
    await page.goto(URL + '/#/no-existe'); await quieto(page);
    const flotantes = await page.evaluate(() => {
      const burbuja = document.createElement('div');
      burbuja.textContent = 'Prueba'; burbuja.className = 'burbuja'; document.body.append(burbuja);
      const filo = (e) => { const s = e && getComputedStyle(e); return s && s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 1 ? s.outlineColor : null; };
      const r = { aviso: filo(document.querySelector('[data-aviso-navegacion]')), burbuja: filo(burbuja),
                  pagina: getComputedStyle(document.body).backgroundColor };
      burbuja.remove();
      return r;
    });
    ok(distinto(flotantes.aviso, flotantes.pagina) && distinto(flotantes.burbuja, flotantes.pagina),
       `  lo que flota (aviso y burbuja) lleva su filo: ${flotantes.aviso} y ${flotantes.burbuja}, sobre ${flotantes.pagina}`);

    // Los interruptores del perfil y el de la lista de atajos, que se mide
    // abierta; y uno, ya movido.
    await page.goto(URL + '/#/mi-perfil'); await quieto(page);
    const suyos = await interruptores(page, 'main');
    await page.locator('footer [data-ver-atajos]').click(); await asentado(page, 400);
    suyos.push(...await interruptores(page, 'dialog[data-atajos]'));
    await page.keyboard.press('Escape'); await asentado(page, 300);
    const CORREO = 'Notificaciones por correo', previo = suyos.find((m) => m.nombre === CORREO);
    await page.getByRole('switch', { name: CORREO }).click();
    const movido = (await interruptores(page, 'main')).find((m) => m.nombre === CORREO);
    ok(suyos.length === 4 && [...suyos, movido].every((m) => m.razon >= 3 && m.borde >= 1),
       `  los interruptores del perfil y el de la lista de atajos llevan borde, y su bola, en píxeles, pasa de 3:1 frente a su carril: ${suyos.map((m) => `«${m.nombre}», a ${m.razon}:1`).join('; ')}; y «${CORREO}», movido, a ${movido?.razon}:1`);
    ok(movido.color !== previo.color, `  y se ve en qué posición está: el carril pasa de ${previo.color} a ${movido.color}`);

    // El manual, en «5. Votar»: la sección en lectura.
    await page.goto(URL + '/#/manual/participante'); await page.locator('article.manual h1').waitFor(); await quieto(page);
    await page.locator('nav.indice-manual [data-seccion]').filter({ hasText: /^\s*5\./ }).first().click(); await desplazamientoAcabado(page);
    await conContorno(page, 'y en el índice del manual, la sección que se lee', '.manual .lateral-manual .indice-manual button');
    await page.goto(URL + '/#/panel'); await quieto(page);

    await alAncho(page, 390, 844);
    const abajo = await marca(page, '.destino-inferior[aria-current="page"]', '::before');
    const engorda = await sobreElDestino(page);
    ok(distinto(abajo?.fondo, abajo?.pagina) && engorda?.distinta,
       `  y abajo, en el teléfono, el destino en curso lleva su raya, que se pinta sobre él y no sobre otro: ${abajo?.fondo}`);
    await page.close();

    // El comicio y la sección de configuración actuales, del Anfitrión.
    const anfitrion = await nuevaSesion();
    await anfitrion.emulateMedia({ forcedColors: 'active', colorScheme: esquema });
    await entrar(anfitrion, 'Anfitrión', 'Verificación');
    vistos.push(...(await ahoras(anfitrion)).map((a) => ({ ...a, esquema: nombre, quien: 'Anfitrión' })));
    for (const [que, ruta, sel] of [['el comicio en que se está', '/#/panel-anfitrion', '.fila-comicio'],
                                    ['la sección de la configuración que se lee', '/#/espacio', '.indice-local']]) {
      await anfitrion.goto(URL + ruta); await quieto(anfitrion);
      await conContorno(anfitrion, que, sel);
    }
    await anfitrion.close();

    // La chapa que filtra el censo del cotejo, del Gestor.
    const gestor = await nuevaSesion();
    await gestor.emulateMedia({ forcedColors: 'active', colorScheme: esquema });
    await entrar(gestor, 'Gestor', 'Registro');
    vistos.push(...(await ahoras(gestor)).map((a) => ({ ...a, esquema: nombre, quien: 'Gestor' })));
    await gestor.goto(URL + '/#/verificacion'); await quieto(gestor);
    const libre = await marca(gestor, '[data-solo]');
    await gestor.locator('[data-solo]').first().click(); await quieto(gestor);
    const chapa = await marca(gestor, '[data-solo][aria-pressed="true"]');
    ok(distinto(chapa?.fondo, libre?.fondo) && distinto(chapa.texto, chapa.fondo) && chapa.dentro,
       `  y la chapa que filtra el censo, puesta, rellena: ${chapa?.fondo} frente a ${libre?.fondo}`);
    await gestor.close();
  }
  const malos = vistos.filter((a) => a.acto ? !distinto(a.borde, a.pagina) : a.borde);
  ok(vistos.some((a) => a.acto) && vistos.some((a) => !a.acto) && malos.length === 0,
     `y «Ahora», en ${vistos.length} Inicios, lleva caja solo con acto: ${vistos.map((a) => `${a.quien} en ${a.esquema}, ${a.acto ? 'con acto' : 'sin acto'}, ${a.borde ? 'borde ' + a.borde : 'sin borde'}`).join('; ')}`);
}

console.log('\n— Y en colores forzados, las barras que miden se leen: dónde acaban y lo medido —');
{
  // Las barras que miden una proporción se pintan con fondos, que el modo
  // quita. Se miran en píxeles, frente a la página: el extremo de la barra,
  // donde acaba la escala, y el centro de lo medido, si mide algo.
  //
  // Se buscan como en papel (`documentos`), por su forma y no por
  // `data-proporcion`, que es lo que las arregla: una barra nueva sin la marca
  // se mediría igual.
  const lugares = [
    ['en la metodología', null, null, '/#/metodologia', { barras: 2 }],
    // La de los votos y los cuatro tramos del calendario.
    ['en el Inicio de la Votación', 'Participante', 'Votación', '/#/panel', { barras: 5, activar: true }],
    ['en la sala de votación', 'Participante', 'Votación', '/#/votar', { barras: 1, activar: true }]
  ];
  // El extremo es el mayor contraste de las tres columnas de la derecha, a media
  // altura: el contorno del carril, o lo medido si llega al final.
  const leer = async (page, barra) => {
    await barra.scrollIntoViewIfNeeded(); await transicionesAcabadas(page);
    const c = await barra.evaluate((e) => {
      const m = (e.firstElementChild ?? e).getBoundingClientRect();
      return { centro: m.left + m.width / 2, medido: m.width, pagina: getComputedStyle(document.body).backgroundColor };
    });
    const clip = recorte(await barra.boundingBox());
    return enLaCaptura(page, clip, ({ rgba, razon: entre }, { data: px, width: w, height: h }, [c, x]) => {
      const fondo = rgba(c.pagina);
      const razon = (i) => entre([px[i], px[i + 1], px[i + 2]], fondo);
      const medio = Math.floor(h / 2);
      let extremo = 1;
      for (let fy = Math.max(0, medio - 1); fy <= Math.min(h - 1, medio + 1); fy++)
        for (let fx = Math.max(0, w - 3); fx < w; fx++) extremo = Math.max(extremo, razon((fy * w + fx) * 4));
      const medido = c.medido >= 1.5 ? razon((medio * w + Math.min(w - 1, Math.floor(c.centro - x))) * 4) : null;
      return { extremo: +extremo.toFixed(2), medido: medido && +medido.toFixed(2) };
    }, [c, clip.x]);
  };
  const cuantas = (k, una, varias) => `${k} ${k === 1 ? una : varias}`;
  for (const esquema of ['dark', 'light']) {
    const nombre = esquema === 'dark' ? 'oscuro' : 'claro';
    for (const [donde, rol, fase, ruta, { barras: minimo, activar }] of lugares) {
      const page = await nuevaSesion({ etiqueta: 'barras en colores forzados' });
      await page.emulateMedia({ forcedColors: 'active', colorScheme: esquema });
      if (rol) await entrar(page, rol, fase);
      if (activar) await activarCuenta(page);
      await page.goto(URL + ruta); await quieto(page);
      await page.evaluate(() => {
        const pinta = (e) => !!e && !/^(transparent|rgba\(.*, 0\))$/.test(getComputedStyle(e).backgroundColor);
        const barras = new Set([...document.querySelectorAll('main [style*="width"], main [style*="--"]')]
          .filter((e) => e.checkVisibility() && pinta(e)).map((e) => (pinta(e.parentElement) ? e.parentElement : e)));
        for (const e of barras) e.setAttribute('data-barra-medida', '');
      });
      const visibles = page.locator('main [data-barra-medida]');
      const medidas = [];
      for (let i = 0, n = await visibles.count(); i < n; i++) medidas.push(await leer(page, visibles.nth(i)));
      const conMedida = medidas.filter((m) => m.medido !== null);
      const peor = (ms, k) => Math.min(...ms.map((m) => m[k]));
      ok(medidas.length >= minimo && medidas.every((m) => m.extremo >= 3 && (m.medido === null || m.medido >= 3)),
         `en ${nombre}, ${donde}, ${cuantas(medidas.length, 'barra', 'barras')}: acaban a ${medidas.length ? peor(medidas, 'extremo') : '—'}:1 de la página como poco`
         + (conMedida.length ? `, y lo medido, a ${peor(conMedida, 'medido')}:1` : ', con lo medido a cero'));
      await page.close();
    }
  }
}

console.log('\n— Y el rótulo de la barra de confirmar se lee entero a medio deslizar, también en colores forzados —');
{
  // En colores forzados, el recorrido va en el resaltado del sistema, y en él
  // releva al rótulo su copia, en el color de lo resaltado. El navegador pone
  // entonces detrás de cada texto una placa del color de la página, que taparía
  // el recorrido y dejaría la copia sobre su mismo color. No está en ningún
  // estilo: se mira en píxeles, a los dos lados del pulgar, con la barra a la
  // mitad, donde la dejan las flechas. El fondo es el color que más se repite, y
  // las letras, lo que se lee sobre él.
  const leerLado = async (page, lado) => {
    const caja = await page.evaluate((lado) => {
      const rango = document.createRange(); rango.selectNodeContents(document.querySelector('.barra-copia'));
      const r = rango.getBoundingClientRect(), p = document.querySelector('.barra-pulgar').getBoundingClientRect();
      // A la derecha del pulgar asoman 2 px del recorrido.
      const [x, hasta] = lado === 'recorrido' ? [r.left, p.left] : [p.right + 3, r.right];
      return { x, y: r.top, width: hasta - x, height: r.height };
    }, lado);
    return enLaCaptura(page, recorte(caja), ({ razon }, { data }) => {
      const cuantos = new Map();
      for (let i = 0; i < data.length; i += 4) { const c = [data[i], data[i + 1], data[i + 2]].join(); cuantos.set(c, (cuantos.get(c) ?? 0) + 1); }
      const [[fondo], ...otros] = [...cuantos].sort((a, b) => b[1] - a[1]).map(([c, n]) => [c.split(',').map(Number), n]);
      const legibles = otros.map(([c, n]) => [razon(c, fondo), n]).filter(([r]) => r >= 4.5);
      return { fondo: fondo.join(), letras: legibles.reduce((s, [, n]) => s + n, 0) / (data.length / 4), razon: +Math.max(1, ...legibles.map(([r]) => r)).toFixed(1) };
    });
  };
  const page = await ir('Participante', 'Votación', '/#/mi-perfil', { etiqueta: 'rótulo a medio deslizar' });
  await page.getByRole('button', { name: /Eliminar mi rastro/i }).click();
  const barra = page.getByRole('slider');
  for (let i = 0; i < 5; i++) await barra.press('ArrowRight');
  await hasta(page, () => document.querySelector('[role="slider"]').getAttribute('aria-valuenow') === '50');
  await barra.scrollIntoViewIfNeeded();
  for (const [colorScheme, forcedColors, donde] of [['light', 'none', 'en claro'], ['dark', 'none', 'en oscuro'],
    ['light', 'active', 'en colores forzados, en claro'], ['dark', 'active', 'en colores forzados, en oscuro']]) {
    await page.emulateMedia({ colorScheme, forcedColors }); await dosFotogramas(page); await transicionesAcabadas(page);
    const recorrido = await leerLado(page, 'recorrido'), libre = await leerLado(page, 'libre');
    ok(recorrido.fondo !== libre.fondo && [recorrido, libre].every((l) => l.letras >= 0.08),
       `${donde}, sus letras se distinguen a los dos lados del pulgar: a ${recorrido.razon}:1 del recorrido (${recorrido.fondo}) y a ${libre.razon}:1 del carril (${libre.fondo})`);
  }
  await page.close();
}

console.log('\n— En la portada, lo que hace falta leer va en letra de lectura —');
{
  // La portada es lo primero que lee quien llega sin contexto, y a veces con
  // dificultad: lo que hace falta leer para entenderla va a 16 px o más. A
  // 12 px van solo rótulos, de seis palabras como mucho (los epígrafes, las
  // fichas, las cabeceras de la fila del libro). Y a 14, solo lo que
  // acompaña: lo de dentro de las figuras (sus frases, sus cifras, las notas
  // de las fases), lo plegado, la nota de la DEMO junto al botón, las
  // lecturas del cierre y la dedicatoria del sello. Se mira en el teléfono y
  // en el ordenador, con la fórmula desplegada, por bloques: cada texto, en
  // la caja que lo guarda.
  const LEER = () => {
    const main = document.querySelector('main');
    const bloqueDe = (e) => {
      for (let x = e; x && x !== main; x = x.parentElement) { const d = getComputedStyle(x).display; if (!/^inline/.test(d) && d !== 'contents') return x; }
      return main;
    };
    const bloques = new Map();
    const paso = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
    for (let n = paso.nextNode(); n; n = paso.nextNode()) {
      const e = n.parentElement;
      if (!n.data.trim() || e.closest('.sr-only') || !e.checkVisibility({ visibilityProperty: true })) continue;
      const bloque = bloqueDe(e), d = bloques.get(bloque) ?? { letra: Infinity, palabras: 0, texto: '' };
      d.letra = Math.min(d.letra, parseFloat(getComputedStyle(e).fontSize));
      d.palabras += n.data.split(/\s+/).filter((x) => /[\p{L}\p{N}]/u.test(x)).length; d.texto += n.data;
      bloques.set(bloque, d);
    }
    // Lo que acompaña, y puede ir a 14 px.
    const ACOMPANA = 'figure, app-desplegable, nav, main > section:first-of-type [data-no-imprimir], [data-cierre] [role="img"] + p';
    const cita = (d) => `«${d.texto.replace(/\s+/g, ' ').trim().slice(0, 40)}» (${d.palabras} palabras, a ${d.letra} px)`;
    const todos = [...bloques].map(([e, d]) => ({ ...d, acompana: !!e.closest(ACOMPANA), parrafo: e.matches('p, li') && !e.matches('.epigrafe') && !e.closest(ACOMPANA) }));
    return {
      a12: todos.filter((d) => d.letra < 13).length, rotulosLargos: todos.filter((d) => d.letra < 13 && d.palabras > 6).map(cita),
      a14: todos.filter((d) => d.letra >= 13 && d.letra < 16).length, notasFuera: todos.filter((d) => d.letra < 16 && d.palabras > 6 && !d.acompana).map(cita),
      parrafos: todos.filter((d) => d.parrafo).length, menudos: todos.filter((d) => d.parrafo && d.letra < 16).map(cita)
    };
  };
  for (const [ancho, alto] of [[390, 844], [1400, 900]]) {
    const page = await nuevaSesion({ viewport: { width: ancho, height: alto }, etiqueta: `letra de la portada a ${ancho}` });
    await page.goto(URL + '/#/'); await quieto(page);
    await desplegarLaFormula(page);
    const m = await page.evaluate(LEER);
    ok(m.parrafos >= 15 && m.menudos.length === 0,
       `a ${ancho} px, los ${m.parrafos} párrafos de la portada (las frases, los porqués, las reglas, las garantías, la advertencia) van a 16 px o más`
       + (m.menudos.length ? `; no: ${m.menudos.join('; ')}` : ''));
    ok(m.a12 >= 20 && m.rotulosLargos.length === 0,
       `  a 12 px van solo rótulos: ninguno de sus ${m.a12} textos pasa de seis palabras` + (m.rotulosLargos.length ? `; sí: ${m.rotulosLargos.join('; ')}` : ''));
    ok(m.a14 >= 10 && m.notasFuera.length === 0,
       `  y a 14, solo lo que acompaña: sus ${m.a14} textos van en las figuras, en lo plegado, en la nota de la DEMO, en las lecturas o en la dedicatoria`
       + (m.notasFuera.length ? `; no: ${m.notasFuera.join('; ')}` : ''));
    await page.close();
  }
}

console.log('\n— Y la fórmula se lee como fracción: con su raya en colores forzados y en papel, y dividida al oído —');
{
  // La puntuación se escribe como fracción, y la raya es lo que la hace
  // división: dibujada con un fondo, se perdería en colores forzados y en papel.
  // Con el modo puesto, la raya se mira en píxeles frente a la página. En papel,
  // que se dibuje con algo que se imprime: un borde, o un fondo con
  // `print-color-adjust: exact`.
  for (const [donde, ruta] of [['en la portada', '/#/'], ['en la metodología', '/#/metodologia']]) {
    const page = await nuevaSesion({ etiqueta: 'fórmula' });
    await page.goto(URL + ruta); await quieto(page);
    const formula = page.locator('main [data-formula]');
    // En la portada va plegada tras «Cómo se calcula», y sin desplegar no se
    // ve ni se oye: es detalle de la regla, que ya se dice con palabras.
    if (ruta === '/#/') {
      const plegada = !(await formula.isVisible());
      await desplegarLaFormula(page);
      ok(plegada && await formula.isVisible(), 'en la portada, la fórmula va plegada tras «Cómo se calcula», y al pulsarlo se despliega');
    }
    await formula.scrollIntoViewIfNeeded(); await transicionesAcabadas(page);
    // Playwright aparta con un espacio el texto que solo se oye, porque no va
    // en línea; el lector no lo dice.
    const oye = (await formula.ariaSnapshot()).replace(/\s+/g, ' ').replace(/ (?=,)/g, '');
    ok(/Votos a favor \+ (\d+), dividido entre Votos en contra \+ \1\b/.test(oye), `${donde}, el lector oye la división: «${oye.replace(/^- (text: )?/, '')}»`);
    // Y la abreviatura, por su nombre entero, como en las cabeceras del libro:
    // «Pts», una voz lo deletrea o lo lee «pesetas».
    ok(/^- (text: )?Puntuación = /.test(oye) && !/\bPts\b/.test(oye), '  y oye «Puntuación», no «Pts»');
    // Y quien la ve la lee entera: «Pts» lleva su pista, que sale al enfocarla
    // con el teclado, como las cabeceras abreviadas del libro. En la
    // metodología, también la de su tabla y la de la calculadora.
    const pistas = page.locator('main .pista[data-pista="Puntuación"]'), globos = [];
    for (const pista of await pistas.all()) {
      await pista.focus(); await page.keyboard.press('Tab'); await page.keyboard.press('Shift+Tab'); await transicionesAcabadas(page);
      globos.push(await pista.evaluate((e) => {
        const g = getComputedStyle(e, '::after');
        return document.activeElement === e && g.content === '"Puntuación"' && g.display !== 'none' && g.opacity === '1';
      }));
    }
    ok(globos.length === (ruta === '/#/' ? 1 : 3) && globos.every(Boolean),
       `  y quien la ve lee «Puntuación» en la pista de cada «Pts», al enfocarla (${globos.filter(Boolean).length} de ${globos.length})`);
    if (ruta === '/#/metodologia') {
      const cabecera = await page.locator('main figure[data-suavizado] table thead').ariaSnapshot();
      const calculadora = await page.locator('main [data-resultado]').ariaSnapshot();
      ok(/columnheader "Puntuación"/.test(cabecera) && !/columnheader "Pts"/.test(cabecera)
         && /Puntuación : 3 más 1, dividido entre 1 más 1, da 2,00\./.test(calculadora.replace(/\s+/g, ' ')) && !/\bPts\b|\//.test(calculadora),
         `  y lo mismo oye en la cabecera de su tabla y en la calculadora: «${calculadora.replace(/\s+/g, ' ')}»`);
      ok(await page.locator('main [data-calculadora] :is(output, [role=status], [aria-live])').count() === 1,
         '  que anuncia cada cambio una vez, en su resultado, y no también en la cifra que se mueve');
    }
    // La raya, lo único de la fórmula que no lleva texto, a la vista: enfocar las
    // pistas baja la página.
    const raya = () => formula.evaluate((f) => {
      const e = [...f.querySelectorAll('*')].find((x) => !x.textContent.trim());
      e.scrollIntoView({ block: 'center' });
      const s = getComputedStyle(e), r = e.getBoundingClientRect();
      const pinta = (c) => !/^rgba\(.*, 0\)$/.test(c);
      const linea = (lado) => parseFloat(s[`border${lado}Width`]) >= 1 && s[`border${lado}Style`] !== 'none' && pinta(s[`border${lado}Color`]);
      return { x: r.left, y: r.top, ancho: r.width, alto: r.height, pagina: getComputedStyle(document.body).backgroundColor,
               imprime: linea('Top') || linea('Bottom') || (pinta(s.backgroundColor) && s.printColorAdjust === 'exact') };
    });
    await page.emulateMedia({ media: 'print' });
    const enPapel = (await raya()).imprime;
    await page.emulateMedia({ media: 'screen' });
    ok(enPapel, `y en papel la raya sale: es un borde, o un fondo que se imprime`);
    const contraste = [];
    for (const esquema of ['dark', 'light']) {
      await page.emulateMedia({ forcedColors: 'active', colorScheme: esquema }); await transicionesAcabadas(page);
      const r = await raya();
      const x = Math.floor(r.x + r.ancho / 3), y = Math.floor(r.y) - 1;
      const clip = { x, y, width: Math.max(1, Math.floor(r.ancho / 3)), height: Math.ceil(r.y + r.alto) + 1 - y };
      contraste.push(await enLaCaptura(page, clip, ({ rgba, razon }, { data: px }, pagina) => {
        const fondo = rgba(pagina);
        let mayor = 1;
        for (let i = 0; i < px.length; i += 4) mayor = Math.max(mayor, razon([px[i], px[i + 1], px[i + 2]], fondo));
        return +mayor.toFixed(2);
      }, r.pagina));
    }
    ok(contraste.every((c) => c >= 3), `y en colores forzados la raya se ve: a ${contraste.map((c) => `${c}:1`).join(' en oscuro y ')} en claro, de la página`);
    await page.close();
  }
}

console.log('\n— Y las cuentas con barra se oyen con «de» —');
{
  // «3/20» va a la vista, y al oído, «3 de 20»: cada lector de pantalla dice
  // la barra a su manera («barra», «entre» o nada), y el resto de la
  // aplicación ya lo dice con palabras («Puesto 2 de 21»). Se mira lo que
  // expone el árbol de accesibilidad en las tres cuentas: la de la sala de
  // votación, que dice con palabras lo que queda («Quedan 17 de 20
  // comparaciones»), las de «Tu actividad» en el perfil y la chapa de «Tus
  // votos» en el Inicio.
  const page = await ir('Participante', 'Votación');
  await activarCuenta(page);
  const { votos, techo } = await svc(page, (s) => ({ votos: s.actividadPropia().votosDados, techo: s.limiteEfectivo() }));
  const oido = async (donde) => (await donde.ariaSnapshot()).replace(/\s+/g, ' ');
  const cuenta = `${votos} de ${techo}`, barra = new RegExp(`\\b${votos} ?/ ?${techo}\\b`);
  await page.goto(URL + '/#/votar'); await quieto(page);
  const enLaSala = await oido(page.locator('main [data-contador]'));
  const quedan = techo - votos, loQueQueda = `${quedan === 1 ? 'Queda' : 'Quedan'} ${quedan} de ${techo} ${techo === 1 ? 'comparación' : 'comparaciones'}`;
  ok(techo > 0 && enLaSala.includes(loQueQueda) && !barra.test(enLaSala),
     `en la sala de votación, el contador dice lo que queda, «${enLaSala.replace(/^- (?:paragraph: )?/, '')}», sin la barra`);
  await page.goto(URL + '/#/panel'); await quieto(page);
  const enElInicio = await oido(page.locator('li[app-entrada]').filter({ has: page.locator('h3', { hasText: /^Tus votos$/ }) }).locator('[cifra]'));
  ok(enElInicio.includes(cuenta) && !barra.test(enElInicio), `en el Inicio, la chapa de «Tus votos» se oye «${cuenta}», sin la barra`);
  await page.goto(URL + '/#/mi-perfil'); await quieto(page);
  const enElPerfil = await oido(page.locator('main [data-dato]').first().locator('..'));
  ok(/\b\d de 1\b/.test(enElPerfil) && enElPerfil.includes(cuenta) && !/\d ?\/ ?\d/.test(enElPerfil),
     `y en el perfil, las cifras de «Tu actividad» se oyen con «de»: ${(enElPerfil.match(/\d+ de \d+ \p{L}+/gu) ?? []).join(', ')}`);
  await page.close();
}

console.log('\n— Y entera, en un renglón, también con la letra grande en el teléfono —');
{
  // La portada dice que la regla «cabe en una línea», y debajo, tras «Cómo se
  // calcula», lo enseña. Con la letra grande en el teléfono, la columna la
  // encoge (un contenedor y `text-fraccion`) en vez de partirla. Se mira a 320
  // y 390 px con la letra muy grande de la aplicación, la del navegador, las
  // dos, y con la de respaldo, más ancha.
  const mirar = () => {
    const f = document.querySelector('main [data-formula]');
    const [igual, fraccion] = f.children, [arriba, , abajo] = fraccion.children;
    // Los renglones de lo que se ve, sin lo que solo se oye.
    const renglones = (el) => {
      const cimas = [];
      const paso = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let t = paso.nextNode(); t; t = paso.nextNode()) {
        if (!t.data.trim() || t.parentElement.closest('.sr-only')) continue;
        const r = document.createRange(); r.selectNodeContents(t);
        for (const x of r.getClientRects()) if (x.width && !cimas.some((c) => Math.abs(c - x.top) < x.height / 2)) cimas.push(x.top);
      }
      return cimas.length;
    };
    const i = igual.getBoundingClientRect(), fr = fraccion.getBoundingClientRect(), caja = f.getBoundingClientRect();
    return {
      raiz: parseFloat(getComputedStyle(document.documentElement).fontSize),
      letra: parseFloat(getComputedStyle(f).fontSize),
      // Las fuentes de Newsreader para la redonda, una por tramo de caracteres.
      casa: [...document.fonts].filter((x) => x.family === 'Newsreader' && x.weight === '400' && x.style === 'normal').map((x) => x.status),
      partida: [igual, arriba, abajo].some((e) => renglones(e) > 1),
      // «Pts =» al lado de la fracción, no encima ni debajo.
      apilada: i.bottom <= fr.top + 1 || i.top >= fr.bottom - 1,
      sale: i.left < caja.left - 0.5 || fr.right > caja.right + 0.5
    };
  };
  const ESCALA = { normal: 1, 'muy-grande': 1.25 };
  const CASOS = [
    ['la de fábrica', 16, 'normal'],
    ['la de la aplicación muy grande', 16, 'muy-grande'],
    ['la del navegador a 24 px', 24, 'normal'],
    ['las dos', 24, 'muy-grande'],
    ['la de la aplicación muy grande y la de respaldo', 16, 'muy-grande', true]
  ];
  const coma = (n) => String(+n.toFixed(1)).replace('.', ',');
  for (const [donde, ruta] of [['en la portada', '/#/'], ['en la metodología', '/#/metodologia']]) {
    const malas = [], letras = [], encoge = [];
    for (const [nombre, navegador, letra, respaldo] of CASOS) {
      const page = await nuevaSesion({ viewport: { width: 320, height: 800 }, etiqueta: `fórmula, ${nombre}` });
      // La del navegador se vuelve a poner tras cada cambio de ventana.
      const ponerLetra = await letraDelNavegador(page, navegador);
      if (respaldo) await provocarFallo(page, /\/newsreader-[^/]*\.woff2(\?|$)/);
      await page.goto(URL + ruta); await letraDeLaCasa(page, letra);
      if (ruta === '/#/') await desplegarLaFormula(page);
      for (const ancho of [320, 390]) {
        await page.setViewportSize({ width: ancho, height: 800 }); await ponerLetra(); await dosFotogramas(page); await quieto(page);
        const m = await page.evaluate(mirar);
        const caso = `${nombre}, a ${ancho} px`;
        // Que la letra pedida esté puesta y, con la de respaldo, que Newsreader
        // no haya cargado.
        if (m.raiz !== navegador * ESCALA[letra] || (respaldo && (m.casa.includes('loaded') || !m.casa.includes('error'))))
          malas.push(`${caso}: no se puso (raíz de ${m.raiz} px, Newsreader ${m.casa.join(', ')})`);
        else if (m.partida || m.apilada || m.sale) malas.push(`${caso}: ${[m.partida && 'partida', m.apilada && '«Pts =» aparte', m.sale && 'sale de su columna'].filter(Boolean).join(', ')}`);
        letras.push(m.letra);
        if (navegador === 16 && letra === 'normal' && m.letra !== 1.125 * m.raiz) encoge.push(`a ${ancho} px, ${m.letra} px`);
      }
      await page.close();
    }
    ok(malas.length === 0, `${donde}, la fórmula va entera, en un renglón, a 320 y 390 px con ${CASOS.map(([n]) => n).join(', ')}`
       + ` (de ${coma(Math.min(...letras))} a ${coma(Math.max(...letras))} px de letra)${malas.length ? ': ' + malas.join('; ') : ''}`);
    ok(encoge.length === 0, `  y con la de fábrica no encoge: va a la de un título pequeño${encoge.length ? ', y no ' + encoge.join(', ') : ''}`);
  }
  // Que el detector la ve partida: con la letra muy grande a 320 px y sin el
  // límite de la columna.
  const page = await nuevaSesion({ viewport: { width: 320, height: 800 }, etiqueta: 'fórmula sin límite' });
  await page.goto(URL + '/#/'); await letraDeLaCasa(page, 'muy-grande');
  await desplegarLaFormula(page);
  await page.locator('main [data-formula]').evaluate((f) => f.classList.replace('text-fraccion', 'text-titulo-4')); await dosFotogramas(page);
  const sinLimite = await page.evaluate(mirar);
  ok(sinLimite.partida, '  y el detector la ve partida con la letra muy grande a 320 px sin el límite de su columna');
  await page.close();
}

console.log('\n— Y lo que se escribe con signos se oye con palabras: el precio, su cuenta y el «vs.» del libro —');
{
  // Lo que el lector calla o dice a su manera («·», «√», «≈», «=», «vs.») va
  // para el ojo, apartado del oído (`aria-hidden`), y al oído con palabras:
  // ningún signo, y las mismas cifras que se ven, en su orden.
  const SIGNOS = /[·√≈=/()]|\bvs\./;
  const cifras = (t) => (t.match(/\d[\d.,]*\d|\d/g) ?? []).join(' ');
  const page = await nuevaSesion({ etiqueta: 'signos' });
  await entrar(page, 'Propietario');
  await page.goto(URL + '/#/servicio'); await quieto(page);
  const leer = (selector) => page.locator(selector).evaluate((oida) => {
    const vista = oida.previousElementSibling;
    return { oculta: vista?.getAttribute('aria-hidden'), vista: vista?.textContent.replace(/\s+/g, ' ').trim() ?? '',
             oida: oida.textContent.replace(/\s+/g, ' ').trim() };
  });
  const formula = await leer('main [data-formula-oida]');
  ok(formula.oculta === 'true' && /√/.test(formula.vista) && !SIGNOS.test(formula.oida) && /la raíz cuadrada del producto de la expresión por el juicio/.test(formula.oida),
     `la fórmula del precio, con sus signos para el ojo, se oye: «${formula.oida}»`);
  const cuenta = await leer('main [data-cuenta-oida]');
  ok(cuenta.oculta === 'true' && /√/.test(cuenta.vista) && !SIGNOS.test(cuenta.oida) && /la raíz cuadrada del producto de /.test(cuenta.oida) && cifras(cuenta.vista) === cifras(cuenta.oida),
     `y su cuenta, con las mismas cifras: «${cuenta.oida}»` + (cifras(cuenta.vista) === cifras(cuenta.oida) ? '' : ` (se ven ${cifras(cuenta.vista)})`));
  // Y lo que oye el árbol de accesibilidad de las dos: ni un signo.
  const arbol = (await page.locator('main [data-figura-del-precio]').ariaSnapshot()).replace(/«[^»]*» · /g, '');
  ok(!/[·√≈=]/.test(arbol), '  y el árbol de accesibilidad de las dos no lleva ningún signo');

  // El libro, con sus emparejamientos: «21 vs. 6» se oye «21 contra 6».
  await volverAEntrar(page, 'Participante', 'Clasificación');
  await page.goto(URL + '/#/auditoria#comparaciones'); await quieto(page);
  const fila = page.locator('app-tabla-comparaciones tbody tr:has(button[aria-label$=": ver sus duelos"])').first();
  const oye = (await fila.ariaSnapshot()).replace(/\s+/g, ' ');
  const ve = (await fila.innerText()).replace(/\s+/g, ' ');
  ok(/\bvs\./.test(ve) && /\bcontra\b/.test(oye) && !/\bvs\./.test(oye),
     `y cada emparejamiento del libro, que se ve «vs.», se oye «contra»: ${oye.slice(0, 160)}`);
  await page.close();
}

console.log('\n— En el escritorio, cada pantalla arranca donde la marca, y lo que se lee no pasa de su medida ni se centra —');
{
  // Las pantallas internas llevan el marco de la barra: el título arranca donde
  // «Zovilop» y no salta entre destinos. Lo que pide una medida menor la lleva
  // dentro, a la izquierda: ningún párrafo de varios renglones pasa de la de
  // leer. Uno de un renglón (la fase, una huella) puede ir de lado a lado.
  //
  // Y no se centra: se alejaría del título. Lo centrado se reconoce por su
  // margen igual a los dos lados. Solo el duelo es simétrico, con la barra que
  // confirma y el porqué de la pareja en su eje.
  //
  // La nota al margen acompaña a su sección y puede bajar algo más que ella,
  // pero no dejar un hueco en la columna de lo que se hace: a lo sumo seis
  // renglones suyos.
  const casos = [
    ['Participante', 'Clasificación', ['panel', 'auditoria#participantes', 'auditoria#contribuciones', 'auditoria#comparaciones',
      'auditoria#referentes', 'auditoria#administracion', 'comunicacion', 'mi-perfil', 'ayuda', 'publicar', 'votar']],
    ['Participante', 'Publicación', ['publicar']],
    // Con el soporte de visita, que anuncia el Inicio, y los documentos aún no
    // publicados, con su cartel y su ejemplo.
    ['Participante', 'Votación', ['votar', 'panel', 'auditoria#contribuciones', 'auditoria#comparaciones', 'auditoria#referentes'],
      'con visita'],
    // La cuenta pendiente de cotejo, con su tarjeta en las salas y en su
    // Inicio: Transparencia no se le abre.
    ['Participante', 'Registro', ['votar', 'publicar', 'panel']],
    ['Gestor', 'Verificación', ['panel-gestor', 'verificacion']],
    ['Anfitrión', 'Registro', ['panel-anfitrion', 'espacio', 'permisos']],
    ['Técnico', null, ['panel-tecnico', 'espacios']],
    ['Propietario', null, ['panel-propietario', 'servicio']]
  ];
  const notas = [];
  for (const [rol, fase, rutas, visita] of casos) {
    const page = await sesionDe(rol, fase, { viewport: { width: 1440, height: 900 } }, visita);
    const torcidas = [], anchos = [], centrados = [];
    let anunciada = false;
    for (const r of rutas) {
      await page.goto(URL + '/#/' + r); await quieto(page);
      // Con lo plegado abierto, que tiene la misma medida.
      await abrirLoPlegado(page); await transicionesAcabadas(page);
      const m = await page.evaluate(() => {
        const barra = document.querySelector('app-barra-aplicacion [data-barra]');
        const marca = barra.getBoundingClientRect().left + parseFloat(getComputedStyle(barra).paddingLeft);
        const titulo = document.querySelector('main h1')?.getBoundingClientRect().left;
        const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
        const largos = [];
        for (const p of document.querySelectorAll('main p')) {
          if (p.closest('table') || !p.offsetWidth) continue;
          const cs = getComputedStyle(p);
          const alto = p.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
          const renglones = alto / (parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.5);
          // Lo que ocupa lo escrito, no la caja: la nota de la DEMO es una fila
          // con su marca y su texto, que va a la medida de su propia letra
          // (`nota-demo`, styles.css), y la fila llega al ancho de la columna.
          const escrito = document.createRange(); escrito.selectNodeContents(p);
          const ancho = Math.min(p.offsetWidth, escrito.getBoundingClientRect().width);
          if (renglones >= 1.8 && ancho > 42 * rem + 1)
            largos.push(`${Math.round(ancho / rem)} rem, «${p.innerText.trim().slice(0, 40)}…»`);
        }
        const centrados = [...document.querySelectorAll('main *')].filter((el) => {
          if (!(el instanceof HTMLElement) || el.offsetWidth < 16 * rem || el.closest('app-barra-confirmar, app-desplegable[centrado]')) return false;
          const cs = getComputedStyle(el);
          const izquierdo = parseFloat(cs.marginLeft), derecho = parseFloat(cs.marginRight);
          return izquierdo > 1 && Math.abs(izquierdo - derecho) < 1;
        }).map((el) => `«${el.innerText.trim().replace(/\s+/g, ' ').slice(0, 30)}…», ${Math.round(el.getBoundingClientRect().left - marca)} px a la derecha`);
        const notas = [...document.querySelectorAll('main section.con-nota')].flatMap((s) => {
          const nota = s.querySelector(':scope > [data-nota="margen"]'), cont = s.querySelector(':scope > div');
          if (!nota?.checkVisibility() || !cont || nota.getBoundingClientRect().left < cont.getBoundingClientRect().right) return [];
          return [{ id: s.id, renglones: (nota.getBoundingClientRect().bottom - cont.getBoundingClientRect().bottom) / parseFloat(getComputedStyle(nota).lineHeight) }];
        });
        return { marca: Math.round(marca), titulo: titulo == null ? null : Math.round(titulo), largos, centrados, notas,
                 visita: !!document.querySelector('app-soporte-activo app-recuadro') };
      });
      for (const n of m.notas) notas.push({ ...n, donde: `${r}#${n.id}` });
      if (m.titulo !== m.marca) torcidas.push(`${r}: la marca en ${m.marca}, el título en ${m.titulo}`);
      for (const l of m.largos) anchos.push(`${r}: ${l}`);
      for (const c of m.centrados) centrados.push(`${r}: ${c}`);
      anunciada ||= m.visita;
    }
    const quien = `del ${rol}` + (fase ? ` en ${fase}` : '');
    if (visita) ok(anunciada, `con el soporte de visita, que el Inicio ${quien} anuncia`);
    ok(torcidas.length === 0, `las pantallas ${quien} arrancan donde la marca` + (torcidas.length ? `: ${torcidas.join('; ')}` : ''));
    ok(anchos.length === 0, `  y ningún párrafo suyo de varios renglones pasa de la medida de leer` + (anchos.length ? `: ${anchos.join('; ')}` : ''));
    ok(centrados.length === 0, `  y nada de lo que pide menos ancho se centra: arranca donde el título` + (centrados.length ? ` — ${centrados.join('; ')}` : ''));
    await page.close();
  }
  const coma = (n) => String(+n.toFixed(1)).replace('.', ',');
  const colgadas = notas.filter((n) => n.renglones > 6);
  const mas = notas.reduce((a, n) => (n.renglones > (a?.renglones ?? -Infinity) ? n : a), null);
  ok(notas.length >= 8 && colgadas.length === 0,
     `y de las ${notas.length} notas al margen, ninguna cuelga más de seis renglones bajo su sección`
       + (colgadas.length ? `: ${colgadas.map((n) => `${n.donde}, ${coma(n.renglones)}`).join('; ')}` : ` (la que más, ${mas?.donde}, ${coma(Math.max(0, mas?.renglones ?? 0))})`));
}

console.log('\n— Ni títulos cojos ni palabras solas al final del párrafo —');
{
  // En el teléfono, ni un título deja un resto en su último renglón ni un
  // párrafo acaba en una palabra corta sola. Se lee la declaración y lo que
  // pinta el navegador, palabra a palabra por su caja. Una palabra larga sola
  // («Valdebruma.») o una huella pueden quedarse.
  const casos = [
    [null, null, ['manifiesto', 'metodologia']],
    ['Participante', 'Votación', ['panel', 'votar', 'publicar', 'comunicacion', 'mi-perfil', 'ayuda', 'manual/participante',
      'auditoria#participantes', 'auditoria#referentes']],
    ['Anfitrión', 'Registro', ['panel-anfitrion', 'espacio', 'permisos']],
    ['Propietario', null, ['panel-propietario', 'servicio']]
  ];
  const sueltas = [], cojos = [], sinDeclarar = new Set();
  let parrafos = 0, titulos = 0;
  for (const [rol, fase, rutas] of casos) {
    const page = await sesionDe(rol, fase, { viewport: { width: 390, height: 844 } });
    for (const r of rutas) {
      await page.goto(URL + '/#/' + r); await quieto(page);
      const m = await page.evaluate(() => {
        // Los renglones de un bloque, por la caja de cada palabra.
        const renglones = (el) => {
          const lh = parseFloat(getComputedStyle(el).lineHeight) || 20;
          const lineas = [];
          const paso = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
          for (let n = paso.nextNode(); n; n = paso.nextNode()) {
            for (const m of n.data.matchAll(/\S+/g)) {
              const rango = document.createRange();
              rango.setStart(n, m.index); rango.setEnd(n, m.index + m[0].length);
              const cajas = [...rango.getClientRects()].filter((c) => c.width > 0);
              if (!cajas.length) continue;
              const c = cajas[cajas.length - 1];
              const l = lineas.find((l) => Math.abs(l.arriba - c.top) < lh / 2);
              if (l) { l.palabras.push(m[0]); l.izq = Math.min(l.izq, c.left); l.der = Math.max(l.der, c.right); }
              else lineas.push({ arriba: c.top, palabras: [m[0]], izq: c.left, der: c.right });
            }
          }
          return lineas.sort((a, b) => a.arriba - b.arriba);
        };
        const res = { sueltas: [], cojos: [], parrafos: 0, titulos: 0, sinDeclarar: [] };
        // Los campos no se reparten: saltarían palabras al teclear.
        const caja = document.body.appendChild(document.createElement('textarea'));
        if (getComputedStyle(caja).textWrapStyle !== 'auto') res.sinDeclarar.push('textarea');
        caja.remove();
        for (const el of document.querySelectorAll('main h1, main h2, main h3, main h4, main p')) {
          if (!el.offsetWidth || el.closest('table, [aria-hidden="true"]')) continue;
          const titulo = el.tagName !== 'P';
          const estilo = getComputedStyle(el).textWrapStyle;
          if (estilo !== (titulo ? 'balance' : 'pretty')) res.sinDeclarar.push(el.tagName.toLowerCase());
          const lineas = renglones(el);
          if (lineas.length < 2) continue;
          const ultima = lineas[lineas.length - 1];
          const texto = el.innerText.trim().replace(/\s+/g, ' ');
          if (titulo) {
            res.titulos++;
            const ancho = Math.max(...lineas.map((l) => l.der - l.izq));
            if ((ultima.der - ultima.izq) < 0.35 * ancho) res.cojos.push(`«${texto.slice(0, 50)}»`);
          } else if (lineas.reduce((n, l) => n + l.palabras.length, 0) >= 6) {
            res.parrafos++;
            if (ultima.palabras.length === 1 && ultima.palabras[0].length < 10) res.sueltas.push(`«…${texto.slice(-40)}»`);
          }
        }
        return res;
      });
      parrafos += m.parrafos; titulos += m.titulos;
      for (const s of m.sueltas) sueltas.push(`${r}: ${s}`);
      for (const c of m.cojos) cojos.push(`${r}: ${c}`);
      for (const t of m.sinDeclarar) sinDeclarar.add(`${r} (${t})`);
    }
    await page.close();
  }
  ok(sinDeclarar.size === 0, 'los títulos se reparten, el resto del texto evita la palabra sola y lo que se escribe parte como siempre' + (sinDeclarar.size ? `; no: ${[...sinDeclarar].join(', ')}` : ''));
  ok(titulos > 5 && cojos.length === 0, `  y a 390 px, ninguno de los ${titulos} títulos de dos renglones o más deja un resto en el último` + (cojos.length ? `: ${cojos.join('; ')}` : ''));
  ok(parrafos > 100 && sueltas.length === 0, `  ni ninguno de los ${parrafos} párrafos acaba en una palabra corta sola` + (sueltas.length ? `: ${sueltas.length}, como ${sueltas.slice(0, 4).join('; ')}` : ''));
}

// En el teléfono y en la tableta:
//   - la raya de un inciso. La que abre va con la palabra siguiente y la que
//     cierra, con la anterior. Se mira en cada una la unión junto a la raya y lo
//     pintado: raya y palabra en el mismo renglón. Se cuentan las que caen en el
//     borde, que se habrían quedado solas;
//   - el punto medio que separa. Como una coma: puede cerrar un renglón, pero
//     no abrirlo (parecería una viñeta). Que vaya pegado a lo que lo precede,
//     sin abrir renglón a ningún ancho, dentro de la caja de lo de delante y
//     con aire a cada lado (`puntosQueSeparan`, que también mira la sonda).
console.log('\n— Las rayas de un inciso, pegadas a su texto, y el punto medio que separa, a lo que lo precede: nunca abre renglón —');
{
  const casos = [
    [null, null, ['', 'login', 'manifiesto', 'metodologia']],
    ['Participante', 'Votación', ['panel', 'votar', 'publicar', 'comunicacion', 'mi-perfil', 'ayuda', 'manual/participante', 'manual/gestor',
      'manual/anfitrion', 'manual/tecnico', 'manual/propietario', 'manual/indice', 'auditoria#participantes', 'auditoria#referentes', 'auditoria#comparaciones']],
    ['Participante', 'Clasificación', ['auditoria#contribuciones', 'auditoria#comparaciones', 'publicar']],
    ['Gestor', 'Verificación', ['panel', 'panel-gestor', 'verificacion']],
    ['Anfitrión', 'Registro', ['panel', 'panel-anfitrion', 'espacio', 'permisos']],
    ['Técnico', null, ['panel-tecnico', 'espacios']],
    ['Propietario', null, ['panel-propietario', 'servicio', 'permisos', 'mi-perfil']]
  ];
  const ANCHOS = [320, 360, 390, 414, 768];
  const RAYAS = (raiz) => {
    const UNION = String.fromCharCode(0x2060);
    const ABRE_DELANTE = /^$|[\s(«“‘¿¡[]/, CIERRA_DETRAS = /^$|[\s,.;:)»”’?!…\]]/;
    const res = { incisos: 0, sinPegar: [], sueltas: [], enBorde: 0 };
    const INTACTO = 'textarea, pre, code, script, style, [contenteditable]:not([contenteditable="false"])';
    const paso = document.createTreeWalker(raiz ? document.querySelector(raiz) : document.body, NodeFilter.SHOW_TEXT);
    // El carácter que se pinta a un lado de la posición `i`, saltando la unión;
    // en el borde del nodo, el de su vecino.
    const lado = (n, i, d) => {
      for (let j = i + d; j >= 0 && j < n.data.length; j += d) if (n.data[j] !== UNION) return { n, j };
      let o = d < 0 ? n.previousSibling : n.nextSibling;
      while (o && o.nodeType === Node.COMMENT_NODE) o = d < 0 ? o.previousSibling : o.nextSibling;
      if (!o) return null;
      const t = document.createTreeWalker(o, NodeFilter.SHOW_TEXT);
      let ultimo = null;
      for (let x = o.nodeType === Node.TEXT_NODE ? o : t.nextNode(); x; x = t.nextNode()) {
        if (!x.data.length) continue;
        if (d > 0) return { n: x, j: 0 };
        ultimo = x;
      }
      return ultimo ? { n: ultimo, j: ultimo.data.length - 1 } : null;
    };
    const caja = (n, j) => {
      const r = document.createRange(); r.setStart(n, j); r.setEnd(n, j + 1);
      const cs = [...r.getClientRects()].filter((c) => c.width > 0 || c.height > 0);
      return cs[cs.length - 1];
    };
    for (let n = paso.nextNode(); n; n = paso.nextNode()) {
      if (!n.data.includes('—') || n.parentElement?.closest(INTACTO)) continue;
      for (let i = n.data.indexOf('—'); i >= 0; i = n.data.indexOf('—', i + 1)) {
        const a = lado(n, i, -1), d = lado(n, i, 1);
        const ca = a ? a.n.data[a.j] : '', cd = d ? d.n.data[d.j] : '';
        const abre = ABRE_DELANTE.test(ca) && !CIERRA_DETRAS.test(cd) && cd !== '—';
        const cierra = !ABRE_DELANTE.test(ca) && ca !== '—' && CIERRA_DETRAS.test(cd);
        if (!abre && !cierra) continue;
        res.incisos++;
        const contexto = `«${n.data.slice(Math.max(0, i - 25), i + 25).replaceAll(UNION, '^').replace(/\s+/g, ' ').trim()}»`;
        // Lo que lleva el texto: la unión, del lado de la palabra.
        const junto = abre ? (i + 1 < n.data.length ? n.data[i + 1] : d?.n.data[0]) : (i > 0 ? n.data[i - 1] : a?.n.data.at(-1));
        if (junto !== UNION && !(abre && i + 1 === n.data.length && n.data.endsWith(UNION))) res.sinPegar.push(contexto);
        // Y lo que se pinta: la raya y su palabra, en el mismo renglón.
        const otra = abre ? d : a;
        const elemento = n.parentElement;
        if (!otra || !elemento || elemento.getBoundingClientRect().width < 2) continue;
        const cr = caja(n, i), co = caja(otra.n, otra.j);
        if (!cr || !co) continue;
        const lh = parseFloat(getComputedStyle(elemento).lineHeight) || 20;
        if (Math.abs(cr.top - co.top) > lh / 2) { res.sueltas.push(contexto); continue; }
        // En el borde: la que abre empieza su renglón, o la que cierra lo acaba.
        const fuera = abre ? a : d;
        const cf = fuera && fuera.n.data[fuera.j].trim() ? caja(fuera.n, fuera.j) : null;
        const vecina = fuera ? lado(fuera.n, fuera.j, abre ? -1 : 1) : null;
        const cv = vecina ? caja(vecina.n, vecina.j) : null;
        if ((cf && Math.abs(cf.top - cr.top) > lh / 2) || (!cf && cv && Math.abs(cv.top - cr.top) > lh / 2)) res.enBorde++;
      }
    }
    return res;
  };
  const rayas = { incisos: 0, enBorde: 0, sinPegar: new Set(), sueltas: new Set() };
  const sinPegar = new Set(), abren = new Set(), fuera = new Set(), sinAire = new Set();
  let puntos = 0, cierran = 0, pantallas = 0, dentro = 0, lados = 0;
  const contar = (m, donde, ancho, primero) => {
    if (primero) { puntos += m.puntos; dentro += m.dentro; lados += m.lados; }
    cierran += m.cierran;
    for (const s of m.sinPegar) sinPegar.add(`${donde}: ${s}`);
    for (const s of m.fuera) fuera.add(`${donde}: ${s}`);
    for (const s of m.sinAire) sinAire.add(`${donde}: ${s}`);
    for (const s of m.abren) abren.add(`${donde} a ${ancho} px: ${s}`);
  };
  const mirar = async (page, donde) => {
    pantallas++;
    for (const ancho of ANCHOS) {
      await alAncho(page, ancho, 800);
      const m = await page.evaluate(RAYAS);
      if (ancho === ANCHOS[0]) rayas.incisos += m.incisos;
      rayas.enBorde += m.enBorde;
      for (const s of m.sinPegar) rayas.sinPegar.add(`${donde}: ${s}`);
      for (const s of m.sueltas) rayas.sueltas.add(`${donde} a ${ancho} px: ${s}`);
      contar(await page.evaluate(puntosQueSeparan), donde, ancho, ancho === ANCHOS[0]);
    }
    await page.setViewportSize({ width: ANCHOS[0], height: 800 });
  };
  for (const [rol, fase, rutas] of casos) {
    const page = await nuevaSesion({ viewport: { width: ANCHOS[0], height: 800 }, etiqueta: 'pegados', tactil: true });
    if (rol) await entrar(page, rol, fase);
    for (const r of rutas) { await page.goto(URL + '/#/' + r); await quieto(page); await mirar(page, r || 'portada'); }
    // El registro de actos con la barra de una persona, que parte su fila en
    // el teléfono.
    if (rol === 'Participante' && fase === 'Votación') {
      await page.goto(URL + '/#/auditoria#administracion'); await quieto(page);
      await comp(page, (c) => {
        c.filtrarPorActor(c.registro().find((a) => a.actor)?.actor);
      }, 'app-administracion');
      await asentado(page, 300);
      await mirar(page, 'actos de una persona');
    }
    await page.close();
  }
  // La hoja del día en el teléfono, con el día movido: estado en dos renglones
  // y cada punto, un elemento suelto.
  const hoja = await ir('Participante', 'Votación', null, { viewport: { width: 320, height: 800 }, etiqueta: 'pegados', tactil: true });
  await hoja.locator('[data-desplegar-dia]').tap(); await quieto(hoja);
  await hoja.locator('#dia-demo [data-mover="1"]').tap(); await asentado(hoja, 300);
  let hojas = 0;
  for (const [ancho, letra] of [[320, ''], [360, ''], [390, ''], [390, MUY_GRANDE]]) {
    await alAncho(hoja, ancho, 800); await conLetra(hoja, letra);
    hojas += await hoja.locator('#dia-demo').count();
    contar(await hoja.evaluate(puntosQueSeparan), `la hoja del día${letra ? ', con la letra muy grande,' : ''}`, ancho, false);
  }
  await hoja.close();
  // La redacción no lleva incisos entre rayas (`diseno/estilo.md`), así que el
  // borde de un renglón se juzga en un párrafo de prueba con veintidós rayas,
  // puesto en una pantalla de lectura y medido a los mismos anchos. El mínimo
  // es suyo.
  const PARRAFO = 'Un comicio —el de cada casa— dura cuatro semanas. En la sala de votación —abierta la última— cada duelo '
    + 'enfrenta dos textos sin firma, y el reloj —treinta segundos— los destapa a la vez. Quien vota —con el ratón, el teclado '
    + 'o el dedo— elige un lado, y el libro —público al cerrar— apunta la hora. El sorteo —ponderado por el mérito— no repite '
    + 'pareja, y la propia —la de quien firma— nunca entra en su bombo. Nada —tampoco la clasificación— se publica antes del '
    + 'cierre; después, los documentos —censo, libro y lista— siguen a la vista ciento ochenta días. Quien se va —por su '
    + 'derecho al olvido— sale del censo, y sus votos —anulados, no borrados— dejan una constancia anónima.';
  const prueba = await nuevaSesion({ viewport: { width: ANCHOS[0], height: 800 }, etiqueta: 'pegados', tactil: true });
  await prueba.goto(URL + '/#/manifiesto'); await quieto(prueba);
  await prueba.evaluate((t) => {
    const p = document.createElement('p'); p.id = 'r-parrafo'; p.textContent = t;
    document.querySelector('main').append(p);
  }, PARRAFO);
  await hasta(prueba, () => document.getElementById('r-parrafo').textContent.includes(String.fromCharCode(0x2060)));
  const deLaPrueba = { incisos: 0, enBorde: 0, sinPegar: 0, sueltas: 0 };
  for (const ancho of ANCHOS) {
    await alAncho(prueba, ancho, 800);
    const m = await prueba.evaluate(RAYAS, '#r-parrafo');
    if (ancho === ANCHOS[0]) deLaPrueba.incisos = m.incisos;
    deLaPrueba.enBorde += m.enBorde; deLaPrueba.sinPegar += m.sinPegar.length; deLaPrueba.sueltas += m.sueltas.length;
  }
  await prueba.close();
  ok(rayas.sinPegar.size === 0,
     `en ${pantallas} pantallas, las ${rayas.incisos} rayas de inciso van pegadas a su palabra` + (rayas.sinPegar.size ? `; ${rayas.sinPegar.size} no: ${[...rayas.sinPegar].slice(0, 5).join('; ')}` : ''));
  ok(rayas.sueltas.size === 0,
     `  y de ${ANCHOS.join(', ')} px, ninguna se queda sola en el borde de un renglón: ${rayas.enBorde} veces cae en él, y con su palabra` + (rayas.sueltas.size ? `; sola, ${rayas.sueltas.size}: ${[...rayas.sueltas].slice(0, 5).join('; ')}` : ''));
  ok(deLaPrueba.incisos >= 20 && deLaPrueba.enBorde >= 8 && deLaPrueba.sinPegar === 0 && deLaPrueba.sueltas === 0,
     `  y en el párrafo de prueba, con ${deLaPrueba.incisos} rayas, ${deLaPrueba.enBorde} veces cae una en el borde de un renglón, `
     + `siempre con su palabra` + (deLaPrueba.sinPegar || deLaPrueba.sueltas ? `: ${deLaPrueba.sinPegar} sin pegar, ${deLaPrueba.sueltas} solas` : ''));

  ok(puntos >= 40 && sinPegar.size === 0,
     `en ${pantallas} pantallas, los ${puntos} puntos que separan van pegados a lo que los precede` + (sinPegar.size ? `; ${sinPegar.size} no: ${[...sinPegar].slice(0, 5).join('; ')}` : ''));
  ok(cierran >= 5 && hojas === 4 && abren.size === 0,
     `  y de ${ANCHOS.join(', ')} px, y en la hoja del día (abierta ${hojas} veces), ninguno abre renglón: ${cierran} veces cierra uno` + (abren.size ? `; abriéndolo, ${abren.size}: ${[...abren].slice(0, 5).join('; ')}` : ''));
  ok(dentro >= 3 && fuera.size === 0,
     `  ni queda fuera de la caja de lo que lo precede (un dato de una pieza, un botón), con lo que podría abrirlo a otro ancho: ${dentro} van dentro de la suya` + (fuera.size ? `; fuera, ${fuera.size}: ${[...fuera].slice(0, 5).join('; ')}` : ''));
  ok(lados >= 80 && sinAire.size === 0,
     `  y lleva aire a cada lado en su renglón: ${lados} lados medidos` + (sinAire.size ? `; pegado a lo de al lado, ${sinAire.size}: ${[...sinAire].slice(0, 5).join('; ')}` : ''));

  // Con la letra del navegador a 28 px y el espaciado de quien lee, a 320 px.
  // La ficha del perfil pone el nombre y el puesto bajo las iniciales, y su
  // punto no abre renglón: a su lado les quedarían 138 px, y «Anfitrión ·» no
  // cabría. El que va pegado a una palabra que no cabe en un renglón con él lo
  // parte el navegador por fuerza, justo delante: no abre por cómo se escribe
  // y cuenta aparte (`forzados`). El que va en su elemento tras un espacio que
  // parte, sí abre.
  {
    const abrir = async (rol, fase, ruta) => {
      const page = await ir(rol, fase, null, { viewport: { width: 320, height: 640 }, etiqueta: 'puntos' });
      await letraDelNavegador(page, 28);
      await page.goto(URL + ruta); await quieto(page);
      await page.addStyleTag({ content: ESPACIADO });
      await dosFotogramas(page);
      return page;
    };
    const perfil = await abrir('Anfitrión', 'Verificación', '/#/mi-perfil');
    const ficha = await perfil.evaluate(() => {
      const [iniciales, texto] = document.querySelector('[data-ficha] > div').children;
      return { debajo: texto.getBoundingClientRect().top >= iniciales.getBoundingClientRect().bottom,
               ancho: Math.round(texto.getBoundingClientRect().width), puesto: texto.querySelector('p').textContent.replace(/\s+/g, ' ').trim() };
    });
    const enElPerfil = await perfil.evaluate(puntosQueSeparan);
    ok(ficha.debajo && enElPerfil.abren.length === 0,
       `en el perfil, el nombre y el puesto bajan bajo las iniciales (${ficha.ancho} px de ancho) y el punto de «${ficha.puesto}» no abre renglón` + (enElPerfil.abren.length ? `: ${enElPerfil.abren.join('; ')}` : ''));
    await perfil.close();
    const huella = await abrir('Participante', 'Clasificación', '/#/auditoria?contribucion=11#contribuciones');
    const enLaHuella = await huella.evaluate(puntosQueSeparan);
    // Un párrafo tan ancho como «palabra», con el punto en su elemento: pegado a
    // ella, se parte por fuerza; tras un espacio, en otro texto, parte el espacio.
    const con = async (html) => {
      await huella.evaluate((html) => {
        const p = document.createElement('p');
        p.dataset.prueba = '';
        p.innerHTML = html;
        document.querySelector('main').append(p);
        const r = document.createRange(); r.setStart(p.firstChild, 0); r.setEnd(p.firstChild, 7);
        p.style.width = `${Math.ceil(r.getBoundingClientRect().width) + 1}px`;
      }, html);
      await asentado(huella, 100);
      const m = await huella.evaluate(puntosQueSeparan);
      await huella.evaluate(() => document.querySelector('[data-prueba]').remove());
      return { forzados: m.forzados - enLaHuella.forzados, abren: m.abren.length - enLaHuella.abren.length };
    };
    const pegado = await con('palabra<span>·</span> otra'), conEspacio = await con('palabra <span>·</span> otra');
    ok(enLaHuella.abren.length === 0, `  en la huella, ninguno abre renglón` + (enLaHuella.abren.length ? `: ${enLaHuella.abren.join('; ')}` : ''));
    ok(pegado.forzados === 1 && pegado.abren === 0 && conEspacio.abren === 1,
       `  y el pegado a una palabra que no cabe con él, que se parte por fuerza, no cuenta como el que lo abre (${pegado.abren}); tras un espacio que parte, sí (${conEspacio.abren})`);
    await huella.close();
  }

  // También lo que llega después (texto nuevo o cambiado); los campos y el
  // código, no. Y lo que se copia va como se escribió, en texto y en marcado.
  const page = await nuevaSesion({ viewport: { width: 390, height: 800 }, etiqueta: 'pegados' });
  await page.goto(URL + '/#/manifiesto'); await quieto(page);
  const v = await page.evaluate(async () => {
    const ver = (x) => x.replaceAll(String.fromCharCode(0x2060), '^').replaceAll(String.fromCharCode(0xa0), '_');
    const caja = document.createElement('div'), de = (id) => caja.querySelector('#r-' + id);
    caja.innerHTML = '<p id="r-nuevo">al azar —nunca la tuya—, con</p><p id="r-cambia">sin raya</p>'
      + '<p id="r-vecino">recuentos de encima —</p><p id="r-comentario">recuentos de encima —<!----><strong>«por cotejar»</strong></p>'
      + '<p id="r-punto">cotejo de Tomás Vela · hace 3 días</p><p id="r-otro">sin punto</p><p id="r-cifra">cada <strong>8</strong><!----> votos</p>'
      + '<textarea id="r-area">al azar —nunca—</textarea><pre id="r-pre">al azar —nunca—</pre><code id="r-code">al azar —nunca—</code>'
      + '<div id="r-editable" contenteditable="true">al azar —nunca—</div>';
    document.querySelector('main').append(caja);
    await new Promise((r) => setTimeout(r));
    de('cambia').firstChild.data = 'ahora —sí— cambia';
    de('otro').firstChild.data = 'ahora · con punto';
    de('vecino').append(Object.assign(document.createElement('strong'), { textContent: '«por cotejar»' }));
    await new Promise((r) => setTimeout(r));
    const copiar = (e) => {
      getSelection().selectAllChildren(e);
      const copia = new ClipboardEvent('copy', { clipboardData: new DataTransfer(), bubbles: true, cancelable: true });
      e.dispatchEvent(copia);
      getSelection().removeAllRanges();
      return ['text/plain', 'text/html'].map((tipo) => ver(copia.clipboardData.getData(tipo)));
    };
    const res = {
      ...Object.fromEntries(['nuevo', 'cambia', 'punto', 'otro', 'cifra'].map((id) => [id, ver(de(id).textContent)])),
      ...Object.fromEntries(['vecino', 'comentario'].map((id) => [id, ver(de(id).firstChild.data)])),
      copiado: ['nuevo', 'punto', 'cifra'].map((id) => copiar(de(id))),
      intactos: ['area', 'pre', 'code', 'editable'].map((id) => `${id}:${ver(de(id).value ?? de(id).textContent)}`)
    };
    caja.remove();
    return res;
  });
  for (const [id, debido, que] of [
    ['nuevo', 'al azar —^nunca la tuya^—, con', 'la raya de un texto que llega después se pega'],
    ['cambia', 'ahora —^sí^— cambia', '  y la de uno que cambia'],
    ['vecino', 'recuentos de encima —^', '  y la que gana a su palabra en el elemento de al lado'],
    ['comentario', 'recuentos de encima —^', '  también con la marca de un bloque de Angular por medio'],
    ['punto', 'cotejo de Tomás Vela_· hace 3_días', 'el punto de un texto que llega después se pega, y la cifra, a lo que cuenta'],
    ['otro', 'ahora_· con punto', '  y el de uno que cambia'],
    ['cifra', 'cada 8_votos', '  y la cifra que va en su negrita, al texto de al lado']
  ]) ok(v[id] === debido, `${que}: «${v[id]}»`);
  for (const [i, escrito] of ['al azar —nunca la tuya—, con', 'cotejo de Tomás Vela · hace 3 días', 'cada 8 votos'].entries()) {
    ok(v.copiado[i][0] === escrito && v.copiado[i][1].replace(/<[^>]*>/g, '').includes(escrito), `  lo que se copia va sin la unión y con sus espacios de siempre, en texto y en marcado: «${v.copiado[i][0]}»`);
  }
  ok(v.intactos.every((t) => t.endsWith(':al azar —nunca—')),
     `  pero un área de texto, lo editable y el código se quedan como se escribieron: ${v.intactos.join(', ')}`);
  await page.close();
}

// Lo escrito en las pantallas de los cinco roles, la del Participante con la
// cuenta por activar y activada. De cada una:
//   - las palabras de al lado. Angular quita el espacio que va solo entre dos
//     etiquetas («General· a la espera de cotejo»): en textos vecinos con
//     etiqueta distinta, si uno acaba en letra o cifra y el otro empieza por
//     otra o por el punto que separa, debe haber espacio o margen;
//   - la miga, que dice dónde se está: la casa, el comicio, el documento o el
//     servicio, y no el rol, que ya va en el menú de la cuenta. La del manual
//     lleva a la ayuda;
//   - los epígrafes, en palo seco aunque sean títulos (`h2`), que van en la
//     suya, como la cita que cierra el Manifiesto;
//   - y, con lo plegado abierto, los signos. Son erratas «Nº» o «N.º» en vez de
//     «#» en la columna del número de fila y de la palabra entera en la prosa;
//     «9 / 15» con espacios (va «146/500»); una raya o una semirraya en un
//     intervalo de fechas, que se lee de maneras distintas o se calla (va «del
//     12/10 al 19/10»), y una raya entre espacios en medio de una frase: para
//     eso, dos puntos. Se cuentan las formas buenas para no aprobar en vacío.
console.log('\n— Lo escrito: los signos, en su forma; ninguna palabra pegada a la de al lado; la miga y los epígrafes —');
{
  const ACTIVAR = Symbol('activar');
  const casos = [
    [null, null, ['', 'login', 'manifiesto', 'metodologia']],
    ['Participante', 'Registro', ['panel', 'mi-perfil']],
    ['Participante', 'Votación', ['mi-perfil', 'panel', ACTIVAR, 'panel', 'votar', 'publicar', 'comunicacion', 'comunicacion#gestores',
      'mi-perfil', 'ayuda', 'manual/participante',
      'auditoria#participantes', 'auditoria#referentes', 'auditoria#comparaciones', 'auditoria#contribuciones', 'auditoria#administracion']],
    ['Participante', 'Clasificación', ['panel', 'auditoria#referentes', 'mi-perfil']],
    ['Gestor', 'Verificación', ['panel-gestor', 'verificacion', 'manual/gestor', 'comunicacion', 'mi-perfil', 'ayuda']],
    ['Anfitrión', 'Registro', ['panel-anfitrion', 'espacio', 'permisos', 'manual/anfitrion', 'verificacion', 'comunicacion']],
    ['Técnico', null, ['panel-tecnico', 'espacios', 'manual/tecnico', 'comunicacion', 'mi-perfil']],
    ['Propietario', null, ['panel-propietario', 'servicio', 'manual/propietario', 'permisos', 'comunicacion']]
  ];
  const PEGADAS = () => {
    const cajas = (n) => { const r = document.createRange(); r.selectNodeContents(n); return [...r.getClientRects()]; };
    const textos = [];
    const paso = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = paso.nextNode(); n; n = paso.nextNode()) {
      if (!n.data.trim() || n.parentElement.closest('script, style, textarea, svg, .sr-only, [aria-hidden="true"]')) continue;
      if (cajas(n)[0]?.width > 1) textos.push(n);
    }
    const res = { pares: 0, mal: [] };
    for (let i = 1; i < textos.length; i++) {
      const a = textos[i - 1], b = textos[i];
      // En el mismo renglón, también una caja en línea (un botón en una frase).
      if (a.parentElement === b.parentElement) continue;
      const ca = cajas(a).pop(), cb = cajas(b)[0], hueco = cb.left - ca.right;
      if (Math.abs(ca.top - cb.top) > 4 || hueco < -3) continue;
      res.pares++;
      if (/[\s\u2060]$/.test(a.data) || /^[\s\u2060]/.test(b.data)) continue;
      if (/[\p{L}\p{N}·»)]$/u.test(a.data) && /^[\p{L}\p{N}·«(¿¡]/u.test(b.data) && hueco < 2)
        res.mal.push(`«${a.data.slice(-20)}» y «${b.data.slice(0, 20)}»`);
    }
    return res;
  };
  const LETRAS = () => {
    const de = (e) => e && getComputedStyle(e).fontFamily.split(',')[0].replace(/["']/g, '').trim();
    return { miga: document.querySelector('main [data-miga]')?.textContent.replace(/\s+/g, ' ').trim(),
             cita: ['blockquote', 'article > h2', 'article > h2 + p'].map((sel) => de(document.querySelector('main ' + sel))),
             epigrafes: [...document.querySelectorAll('main .epigrafe')].filter((e) => e.checkVisibility())
               .map((e) => ({ texto: e.textContent.replace(/\s+/g, ' ').trim(), titulo: /^H\d$/.test(e.tagName), letra: de(e) })) };
  };
  const SIGNOS = () => {
    const INTACTO = 'textarea, pre, code, script, style, [contenteditable]:not([contenteditable="false"])';
    const res = { mal: [], numero: 0, cuentas: 0, intervalos: 0 };
    const textos = [];
    const paso = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = paso.nextNode(); n; n = paso.nextNode()) {
      if (!n.parentElement?.closest(INTACTO) && n.data.trim()) textos.push(n.data.replace(/\s+/g, ' '));
      // La columna del número de fila: «#» sola en su cabecera.
      if (n.data.trim() === '#' && n.parentElement?.closest('th')) res.numero++;
    }
    textos.forEach((t, i) => {
      // Con algo de contexto: pueden quedar en el borde de su texto, junto a un
      // bloque de Angular.
      const junto = ((textos[i - 1] ?? '').slice(-2) + t + (textos[i + 1] ?? '').slice(0, 2)).replace(/\s+/g, ' ');
      const cita = `«${t.trim().slice(0, 70)}»`;
      if (/\bN\.?º/i.test(t)) res.mal.push('número abreviado: ' + cita);
      if (t.includes('/') && /\d \/ \d/.test(junto)) res.mal.push('barra entre espacios: ' + cita);
      if (t.includes('—') && /\S — \S/.test(junto)) res.mal.push('raya entre espacios: ' + cita);
      // Una cuenta va sola en su texto: «9/15», «146/500»; no el trozo de una
      // fecha.
      if (/^\d+\/\d+$/.test(t.trim())) res.cuentas++;
      // Un intervalo, con año o sin él: «del 12/10 al 19/10», el de una fase
      // hecha en el calendario de un Inicio. Con un signo entre las dos
      // fechas, no.
      if (/\d{2}\/\d{2}(?:\/\d{4})? ?[–—-] ?\d{2}\/\d{2}/.test(junto)) res.mal.push('intervalo de fechas con un signo: ' + cita);
      res.intervalos += (t.match(/\bdel \d{2}\/\d{2}(?:\/\d{4})? al \d{2}\/\d{2}/g) || []).length;
    });
    return res;
  };
  const mal = new Set(), pegadas = new Set(), epigrafes = [], fuera = [];
  let numero = 0, cuentas = 0, intervalos = 0, pantallas = 0, pares = 0, migas = 0, cita = [];
  for (const [rol, fase, rutas] of casos) {
    const page = await nuevaSesion({ etiqueta: 'escrito' });
    if (rol) await entrar(page, rol, fase);
    for (const r of rutas) {
      if (r === ACTIVAR) { ok(await activarCuenta(page), '  la cuenta del Participante, activada para ver su sala con la cuenta'); continue; }
      await page.goto(URL + '/#/' + r); await quieto(page);
      const donde = `${rol ?? 'sin sesión'}, ${r || 'portada'}`, juntas = await page.evaluate(PEGADAS), l = await page.evaluate(LETRAS);
      pantallas++; pares += juntas.pares;
      for (const x of juntas.mal) pegadas.add(`${donde}: ${x}`);
      epigrafes.push(...l.epigrafes.map((e) => ({ ...e, donde })));
      if (r === 'manifiesto') cita = l.cita;
      if (l.miga && !r.startsWith('manual/')) {
        migas++;
        const sitios = await svc(page, (s) => [s.nombreDeLaCasa(), s.nombreDelComicio()]);
        if (!sitios.some((x) => x && l.miga.includes(x)) && !/servicio/i.test(l.miga)) fuera.push(`${donde}: «${l.miga}»`);
      }
      await abrirLoPlegado(page);
      const m = await page.evaluate(SIGNOS);
      numero += m.numero; cuentas += m.cuentas; intervalos += m.intervalos;
      for (const x of m.mal) mal.add(`${donde}: ${x}`);
    }
    await page.close();
  }
  ok(mal.size === 0, `en ${pantallas} pantallas, ningún número abreviado, ninguna barra entre espacios, ninguna raya entre espacios en una frase y ningún intervalo de fechas con un signo`
     + (mal.size ? `: ${mal.size}, como ${[...mal].slice(0, 5).join('; ')}` : ''));
  ok(numero >= 3 && cuentas >= 6 && intervalos >= 4,
     `  y las formas buenas están: ${numero} columnas «#», ${cuentas} cuentas como «9/15» y ${intervalos} intervalos de fechas con palabras`);
  ok(pares >= 1500 && pegadas.size === 0, `  en ${pares} pares de textos vecinos de estilo distinto, ninguna palabra pegada a la de al lado`
     + (pegadas.size ? `: ${[...pegadas].slice(0, 5).join('; ')}` : ''));
  ok(migas >= 20 && fuera.length === 0, `  las ${migas} migas nombran la casa, el comicio o el servicio`
     + (fuera.length ? `, y no ${fuera.join('; ')}` : ''));
  const titulos = epigrafes.filter((e) => e.titulo), otras = epigrafes.filter((e) => e.letra !== 'Inter');
  ok(titulos.length >= 3 && otras.length === 0,
     `  los ${epigrafes.length} epígrafes, ${titulos.length} de ellos títulos («${titulos.slice(0, 3).map((e) => e.texto).join('», «')}»…), van en Inter`
     + (otras.length ? `; no ${otras.map((e) => `«${e.texto}», en ${e.letra} (${e.donde})`).join(', ')}` : ''));
  ok(cita[0] === 'Newsreader' && cita[1] === cita[0] && cita[2] !== cita[0],
     `  y la cita que cierra el Manifiesto va en ${cita[0]}, la letra de los títulos, y no en ${cita[2]}, la de los párrafos`);
}

// ---------------------------------------------------------------------------
// El tamaño de un icono, en rem, por la letra (en rem) con que va en su
// renglón: 12 o 14 px junto a la menuda, 16 junto a la pequeña, 20 junto a la
// de leer y a la de entradilla, y 24 junto a un título mayor
// (`icono.component.ts`).
const aSuMedida = (letra) => letra < 0.8125 ? [0.75, 0.875] : letra < 0.9375 ? [1] : letra < 1.25 ? [1.25] : [1.5];

// ---------------------------------------------------------------------------
// Una sola flecha, dibujada: el carácter varía con la letra y el lector de
// pantalla lo lee («Manifiesto, flecha derecha»). De un solo tamaño junto a
// cada letra, el mayor de los de un icono: 14 junto a la menuda, 16 junto a la
// pequeña y 20 junto a la de leer; un cuarto de rem hacia donde apunta al
// pasar y con el foco, quieta si se pide quietud. Fuera quedan el ángulo de
// abierto/cerrado y los iconos de un menú. La que lleva más abajo en la misma
// pantalla apunta abajo, no con el ángulo de los desplegables, que promete
// abrir algo allí.
console.log('\n— Una sola flecha: dibujada, a la medida de su letra y con el mismo gesto —');
{
  // Cada flecha por su dibujo y su dirección.
  const DIBUJOS = { 'M13.5 4.5 21 12': 'adelante', 'm8.25 4.5 7.5 7.5': 'adelante',
    'M10.5 19.5 3 12': 'atras', 'M15.75 19.5 8.25 12': 'atras', 'M19.5 13.5 12 21': 'abajo', 'm4.5 19.5 15-15': 'fuera' };
  const PASO = { adelante: [1, 0], atras: [-1, 0], abajo: [0, 1], fuera: [0.75, -0.75] };
  const vistas = { adelante: 0, atras: 0, abajo: 0, fuera: 0 };

  // Las de la pantalla: las escritas, en lo que se lee y se oye; de las
  // dibujadas, tamaño y movimiento al pasar y con el foco (tras una tecla, para
  // `:focus-visible`).
  const medir = async (page, donde, faltas, { quietud = false } = {}) => {
    const m = await page.evaluate((DIBUJOS) => {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
      const nombre = (e) => e.innerText.trim().replace(/\s+/g, ' ').slice(0, 40);
      const escritas = [...document.querySelectorAll('a, button')]
        .filter((c) => c.getClientRects().length && /[←→↑↓↗↖↘↙⇐⇒⟵⟶➔➜]/.test(c.innerText + (c.getAttribute('aria-label') ?? ''))).map((c) => `«${nombre(c)}»`);
      for (const s of document.querySelectorAll('svg[data-flecha]')) delete s.dataset.flecha;
      const flechas = [];
      for (const svg of document.querySelectorAll('svg')) {
        const d = svg.querySelector('path')?.getAttribute('d') ?? '';
        const tipo = Object.entries(DIBUJOS).find(([inicio]) => d.startsWith(inicio))?.[1];
        const control = svg.closest('a, button');
        if (!tipo || !control || !svg.getBoundingClientRect().width
            || control.hasAttribute('aria-expanded') || control.matches('.entrada-menu')) continue;
        // La letra mayor del control: la del rótulo, no la de la nota.
        let letra = 0;
        const textos = document.createTreeWalker(control, NodeFilter.SHOW_TEXT);
        while (textos.nextNode()) {
          if (textos.currentNode.nodeValue.trim()) letra = Math.max(letra, parseFloat(getComputedStyle(textos.currentNode.parentElement).fontSize));
        }
        svg.dataset.flecha = String(flechas.length);
        flechas.push({ tipo, ancho: svg.getBoundingClientRect().width / rem, letra: letra / rem,
          sale: control.matches('a[target="_blank"]'), nombre: nombre(control) });
      }
      // Lo que abre otra pestaña lleva diagonal (un globo no se ve en teléfono),
      // lo dice también al oído y no deja a la nueva un asa sobre esta
      // (`noopener`). Y lo que sale de la aplicación abre otra: en esta se
      // perdería la DEMO (el enlace a Polivoz de los manuales).
      const enOtra = [...document.querySelectorAll('a[target="_blank"]')].filter((a) => a.getClientRects().length);
      const fuera = [...document.querySelectorAll('a[href]')].filter((a) => /^https?:$/.test(a.protocol) && a.origin !== location.origin);
      const enlaces = [[enOtra, (a) => a.querySelector('svg path[d^="m4.5 19.5 15-15"]'), 'sale a otra pestaña y no lo dice a la vista'],
        [enOtra, (a) => [...a.querySelectorAll('svg.inline')].every((s) => s.nextSibling?.data === '\u2060'), 'no pega a su flecha el signo que la sigue'],
        [enOtra, (a) => a.textContent.includes('(se abre en otra pestaña)'), 'no lo dice al lector'], [enOtra, (a) => a.relList.contains('noopener'), 'va sin noopener'],
        [fuera, (a) => a.target === '_blank', 'sale de la aplicación en esta misma pestaña']]
        .flatMap(([as, bien, que]) => as.filter((a) => !bien(a)).map((a) => `«${nombre(a)}» ${que}`));
      return { escritas, flechas, rem, enlaces };
    }, DIBUJOS);
    faltas.escritas.push(...m.escritas.map((e) => `${donde}: ${e}`));
    faltas.tamanos.push(...m.enlaces.map((e) => `${donde}: ${e}`));
    for (const [k, f] of m.flechas.entries()) {
      faltas.n++; vistas[f.tipo]++;
      const debido = aSuMedida(f.letra).at(-1);
      if (Math.abs(f.ancho - debido) > 0.01)
        faltas.tamanos.push(`${donde}: «${f.nombre}», a ${Math.round(f.ancho * m.rem)} px con la letra a ${Math.round(f.letra * m.rem)}`);
      // La diagonal, solo en lo que se abre en otra pestaña, y ahí siempre.
      if ((f.tipo === 'fuera') !== f.sale)
        faltas.tamanos.push(`${donde}: «${f.nombre}» ${f.sale ? 'sale de la aplicación y no lo dice' : 'dice que sale y no sale'}`);
      // Lo que dice «Volver» lleva la flecha que vuelve: la palabra y el dibujo
      // dicen lo mismo.
      if (f.tipo === 'adelante' && /^Volver\b/.test(f.nombre))
        faltas.tamanos.push(`${donde}: «${f.nombre}» dice que vuelve y su flecha va hacia delante`);
      const sel = `svg[data-flecha="${k}"]`;
      const tras = async (mover) => {
        await mover();
        await hasta(page, (s) => document.querySelector(s).getAnimations().every((a) => a.playState === 'finished'), sel);
        return page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left, r.top]; }, sel);
      };
      // Se pasa por el trozo del control que lleva la flecha: un enlace que
      // parte renglón no llena su rectángulo, y el centro de este puede caer
      // en el texto de al lado.
      const centro = await page.evaluate((s) => {
        document.activeElement?.blur();
        const flecha = document.querySelector(s), control = flecha.closest('a, button');
        control.scrollIntoView({ block: 'center' });
        const f = flecha.getBoundingClientRect(), y = f.top + f.height / 2;
        const r = [...control.getClientRects()].find((t) => t.top <= y && y <= t.bottom) ?? control.getBoundingClientRect();
        return [r.left + r.width / 2, r.top + r.height / 2];
      }, sel);
      const reposo = await tras(() => page.mouse.move(0, 0)), alPasar = await tras(() => page.mouse.move(...centro));
      await tras(() => page.mouse.move(0, 0));
      await page.keyboard.press('Shift');
      const conFoco = await tras(() => page.evaluate((s) => document.querySelector(s).closest('a, button').focus(), sel));
      await page.evaluate(() => document.activeElement?.blur());
      const paso = PASO[f.tipo].map((v) => quietud ? 0 : v * 0.25 * m.rem);
      const bien = ([x, y]) => Math.abs(x - reposo[0] - paso[0]) < 0.5 && Math.abs(y - reposo[1] - paso[1]) < 0.5;
      const cuanto = ([x, y]) => `${(x - reposo[0]).toFixed(1)}, ${(y - reposo[1]).toFixed(1)}`;
      if (!bien(alPasar) || !bien(conFoco))
        faltas.gestos.push(`${donde}: «${f.nombre}» va a (${cuanto(alPasar)}) al pasar y a (${cuanto(conFoco)}) con el foco`);
    }
  };

  // El Participante recibe primero un mensaje (su buzón ofrece «Responder»);
  // el Gestor pasa al modo participación, que ofrece la vuelta; a 390 px, en la
  // sala de votación, la flecha ocupa el sitio de la marca. Un manual, por el
  // enlace a Polivoz de su pie, que no pinta Angular.
  const casos = [
    [null, null, ['', 'login', 'manifiesto', 'metodologia']],
    ['Participante', 'Votación', ['panel', 'ayuda', 'comunicacion', 'manual/participante'], { escrito: true }],
    ['Participante', 'Votación', ['votar'], { ancho: 390 }],
    ['Gestor', 'Verificación', ['panel-gestor', 'ayuda'], { participa: true }],
    ['Anfitrión', 'Votación', ['panel-anfitrion']],
    ['Técnico', null, ['panel-tecnico', 'espacios']],
    ['Propietario', null, ['panel-propietario']],
    ['Participante', 'Votación', ['ayuda'], { quietud: true }]
  ];
  for (const [rol, fase, rutas, { escrito, ancho, participa, quietud } = {}] of casos) {
    const page = await nuevaSesion({ viewport: { width: ancho ?? 1280, height: 900 }, etiqueta: 'flechas' });
    if (quietud) await page.emulateMedia({ reducedMotion: 'reduce' });
    if (rol) await entrar(page, rol, fase);
    if (escrito) await llegaUnMensaje(page);
    const faltas = { escritas: [], tamanos: [], gestos: [], n: 0 };
    for (const r of rutas) {
      await page.goto(URL + '/#/' + r); await quieto(page); await transicionesAcabadas(page);
      await medir(page, r || 'portada', faltas, { quietud });
    }
    // El acceso, con sus otros dos pasos: la fase y la cuenta, que vuelven atrás.
    if (!rol) {
      await page.goto(URL + '/#/login'); await quieto(page);
      await page.getByRole('button', { name: /^Participante/ }).click(); await asentado(page, 300);
      await medir(page, 'login, la fase', faltas);
      await page.getByRole('button', { name: 'Votación', exact: true }).click(); await asentado(page, 300);
      await medir(page, 'login, la cuenta', faltas);
    }
    if (participa) {
      await page.goto(URL + '/#/panel-gestor'); await quieto(page);
      await page.getByRole('button', { name: 'Cambiar al modo participación' }).click(); await asentado(page, 300);
      await medir(page, 'en el modo participación', faltas);
    }
    const quien = (rol ? `del ${rol}${fase ? ' en ' + fase : ''}` : 'sin sesión') + (ancho ? `, a ${ancho} px` : '');
    if (quietud) {
      ok(faltas.n > 5 && faltas.gestos.length === 0, `con la quietud pedida, las ${faltas.n} flechas de la ayuda no se mueven` + (faltas.gestos.length ? `: ${faltas.gestos.join('; ')}` : ''));
    } else {
      ok(faltas.escritas.length === 0, `en las pantallas ${quien}, ningún enlace ni botón escribe su flecha` + (faltas.escritas.length ? `: ${faltas.escritas.join('; ')}` : ''));
      ok(faltas.n > 0 && faltas.tamanos.length === 0, `  y ${faltas.n === 1 ? 'su flecha dibujada' : `sus ${faltas.n} flechas dibujadas`}, a la medida de su letra, en diagonal solo la que sale, que sale en otra pestaña y se lo dice al lector, y hacia atrás la que vuelve` + (faltas.tamanos.length ? `: ${faltas.tamanos.join('; ')}` : ''));
      ok(faltas.gestos.length === 0, '  y con el mismo gesto, al pasar por ellas y con el foco' + (faltas.gestos.length ? `: ${faltas.gestos.join('; ')}` : ''));
    }
    await page.close();
  }
  ok(vistas.adelante > 30 && vistas.atras >= 5 && vistas.abajo >= 1 && vistas.fuera >= 10,
     `entre todas, las que van, las que vuelven, las que bajan por su pantalla y las que salen de la aplicación (${vistas.adelante}, ${vistas.atras}, ${vistas.abajo} y ${vistas.fuera})`);
}

// ---------------------------------------------------------------------------
// Un recorrido por las pantallas de los cinco roles, con lo plegado abierto y
// con el soporte de visita, a 1280 y a 390 px.
//
// Cada icono que va en un renglón con su texto, a la medida de la letra mayor de
// su control o, si no va en uno, de la caja que los lleva a los dos. Uno de 16
// junto a la letra menuda pesaría más que su palabra. Van a la medida de lo
// suyo, y no de su letra, el ángulo de lo que se despliega, la señal de una
// entrada de menú o de un aviso (`app-recuadro`) y el sello de «Dominio
// público»; lo que va solo, sin texto en su renglón, no entra.
//
// Las cifras de una columna, a la derecha, y cada rótulo, como su columna. En
// una columna de cifras que se comparan, cada una acaba donde la de encima:
// las unidades bajo las unidades y la coma bajo la coma. Centradas, «5» y
// «112» no acabarían en la misma vertical. Van con cifras tabulares, y el
// rótulo de toda columna lleva la alineación de lo que va debajo. Lo que
// identifica (el número de una contribución, de una persona o de una fila) va
// en su ficha, centrado, y no cuenta como cifra; tampoco la parte del bombo,
// una barra con su cifra detrás. Las filas de un grupo y la de una tabla vacía
// ocupan la fila entera. En las tablas que se ven como tablas.
console.log('\n— Cada icono en el renglón de su texto, a la medida de su letra; y las cifras de una columna, a la derecha, y cada rótulo, como su columna —');
{
  const iconos = () => {
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const aLaVista = (e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true });
    const medidos = [], fuera = { despliega: 0, menu: 0, aviso: 0, sello: 0 };
    for (const svg of document.querySelectorAll('svg')) {
      const r = svg.getBoundingClientRect();
      if (!r.width || !aLaVista(svg) || svg.closest('.sr-only')) continue;
      const control = svg.closest('a, button, summary, label');
      let dueno = control ?? svg.parentElement;
      if (dueno.localName === 'app-icono') dueno = dueno.parentElement;
      // Su letra, la mayor de lo que se ve de su dueño; y algo de ello, en el
      // renglón del icono.
      let letra = 0, enSuRenglon = false;
      const textos = document.createTreeWalker(dueno, NodeFilter.SHOW_TEXT);
      for (let n = textos.nextNode(); n; n = textos.nextNode()) {
        const p = n.parentElement;
        if (!/\S/.test(n.data) || p.closest('.sr-only, svg') || !aLaVista(p)) continue;
        letra = Math.max(letra, parseFloat(getComputedStyle(p).fontSize));
        const rango = document.createRange(); rango.selectNodeContents(n);
        enSuRenglon ||= [...rango.getClientRects()].some((q) => q.width > 0 && q.bottom > r.top + 1 && q.top < r.bottom - 1);
      }
      if (!enSuRenglon) continue;
      const suyo = control?.hasAttribute('aria-expanded') || svg.closest('app-lista') ? 'despliega'
        : control?.matches('.entrada-menu') ? 'menu' : !control && dueno.parentElement?.localName === 'app-recuadro' ? 'aviso'
        : svg.closest('[role="img"]') ? 'sello' : null;
      if (suyo) { fuera[suyo]++; continue; }
      medidos.push({ icono: r.width / rem, letra: letra / rem, nombre: (control ?? dueno).innerText.trim().replace(/\s+/g, ' ').slice(0, 40) });
    }
    return { medidos, fuera, rem };
  };
  const columnas = () => {
    // Una cifra, con el punto de los millares, la coma de los decimales y su
    // unidad detrás («12.345», «0,25», «34,27 €», «12,0 %»).
    const CIFRA = /^[−+-]?\d[\d.\s]*(,\d+)?\s?(%|€|\$|£|US\$)?$/;
    const lado = (e) => { const a = getComputedStyle(e).textAlign; return /center/.test(a) ? 'centrado' : /^(right|end)$/.test(a) ? 'a la derecha' : 'a la izquierda'; };
    // Lo que se ve escrito en una celda, y dónde acaba: el borde derecho de su
    // último texto.
    const escrito = (c) => {
      const textos = [];
      const w = document.createTreeWalker(c, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        if (/\S/.test(n.data) && !n.parentElement.closest('.sr-only') && n.parentElement.checkVisibility()) textos.push(n);
      }
      const u = textos.at(-1);
      if (!u) return null;
      const r = document.createRange(); r.selectNodeContents(u);
      const q = [...r.getClientRects()].filter((x) => x.width > 0).at(-1);
      return { texto: textos.map((n) => n.data).join('').trim().replace(/\s+/g, ' '), acaba: q?.right ?? null,
        tabular: textos.every((n) => getComputedStyle(n.parentElement).fontVariantNumeric.includes('tabular-nums')) };
    };
    const out = [];
    for (const t of document.querySelectorAll('table')) {
      if (!t.checkVisibility() || getComputedStyle(t).display !== 'table') continue;
      const cabecera = t.querySelector(':scope > thead > tr:last-child');
      if (!cabecera) continue;
      const rotulos = [...cabecera.children];
      const filas = [...t.querySelectorAll(':scope > tbody > tr')]
        .filter((f) => f.checkVisibility() && f.children.length === rotulos.length && ![...f.children].some((c) => c.colSpan > 1));
      rotulos.forEach((th, i) => {
        if (!th.checkVisibility()) return;
        const rotulo = escrito(th);
        const celdas = filas.map((f) => f.children[i]).filter((c) => c.checkVisibility()).map((c) => ({ c, e: escrito(c) })).filter((x) => x.e);
        if (rotulo?.acaba == null || !celdas.length || celdas.some(({ e }) => e.acaba == null)) return;
        const cifras = celdas.length >= 2 && celdas.every(({ c, e }) => CIFRA.test(e.texto) && !c.querySelector('[zvficha], [data-proporcion]'));
        const finales = celdas.map(({ e }) => e.acaba);
        out.push({
          rotulo: rotulo.texto, ladoRotulo: lado(th), lados: [...new Set(celdas.map(({ c }) => lado(c)))], n: celdas.length, cifras,
          desvio: Math.max(...finales) - Math.min(...finales), rotuloFuera: Math.max(...finales.map((x) => Math.abs(x - rotulo.acaba))),
          tabulares: celdas.every(({ e }) => e.tabular)
        });
      });
    }
    return out;
  };
  const casos = [
    [null, null, ['', 'login', 'manifiesto', 'metodologia']],
    ['Participante', 'Votación', ['panel', 'votar', 'auditoria#participantes', 'auditoria#contribuciones', 'auditoria#referentes', 'auditoria#comparaciones',
      'comunicacion', 'mi-perfil', 'ayuda', 'manual/participante', 'manual/indice'], 'con visita'],
    ['Participante', 'Publicación', ['panel', 'publicar']],
    ['Participante', 'Clasificación', ['panel', 'auditoria#participantes', 'auditoria#contribuciones', 'auditoria#referentes', 'auditoria#administracion',
      'auditoria#comparaciones', 'comunicacion']],
    ['Gestor', 'Verificación', ['panel-gestor', 'verificacion', 'mi-perfil']],
    ['Anfitrión', 'Registro', ['panel-anfitrion', 'espacio', 'permisos']],
    ['Técnico', null, ['panel-tecnico', 'espacios']],
    ['Propietario', null, ['panel-propietario', 'servicio', 'permisos']]
  ];
  const junto = { menuda: 0, pequena: 0, leer: 0, titulo: 0 }, fuera = { despliega: 0, menu: 0, aviso: 0, sello: 0 };
  const vistas = { cifras: new Set(), en: new Set(), columnas: 0 };
  const lista = (xs) => xs.length ? `: ${xs.slice(0, 4).join('; ')}${xs.length > 4 ? ` y ${xs.length - 4} más` : ''}` : '';
  for (const [rol, fase, rutas, visita] of casos) {
    const page = await sesionDe(rol, fase, { etiqueta: 'iconos y columnas' }, visita);
    const malos = new Map(), malas = [], torcidas = [];
    let n = 0, cifras = 0, todas = 0;
    for (const r of rutas) {
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto(URL + '/#/' + r); await quieto(page);
      for (const ancho of [1280, 390]) {
        if (ancho !== 1280) await alAncho(page, ancho, 900);
        // También en el teléfono, donde «Cómo se hace» va plegado.
        await abrirLoPlegado(page); await transicionesAcabadas(page);
        const m = await page.evaluate(iconos);
        for (const k of Object.keys(fuera)) fuera[k] += m.fuera[k];
        for (const f of m.medidos) {
          n++;
          junto[f.letra < 0.8125 ? 'menuda' : f.letra < 0.9375 ? 'pequena' : f.letra < 1.25 ? 'leer' : 'titulo']++;
          if (aSuMedida(f.letra).some((t) => Math.abs(f.icono - t) < 0.01)) continue;
          const k = `«${f.nombre}», a ${Math.round(f.icono * m.rem)} px con la letra a ${Math.round(f.letra * m.rem)}`;
          malos.set(k, [...(malos.get(k) ?? []), `${r || 'portada'} a ${ancho}`]);
        }
        for (const col of await page.evaluate(columnas)) {
          todas++; vistas.en.add(r);
          const donde = `«${col.rotulo}» en ${r} a ${ancho}`;
          if (col.lados.length !== 1 || col.lados[0] !== col.ladoRotulo) torcidas.push(`${donde}: el rótulo, ${col.ladoRotulo}, y la columna, ${col.lados.join(' y ')}`);
          if (!col.cifras) continue;
          cifras++; vistas.cifras.add(col.rotulo);
          const faltas = [];
          if (col.lados.join() !== 'a la derecha') faltas.push(col.lados.join(' y '));
          if (col.desvio > 0.5) faltas.push(`acaban con ${col.desvio.toFixed(1)} px de diferencia`);
          if (col.rotuloFuera > 0.5) faltas.push(`el rótulo acaba a ${col.rotuloFuera.toFixed(1)} px de ellas`);
          if (!col.tabulares) faltas.push('sin cifras tabulares');
          if (faltas.length) malas.push(`${donde} (${col.n} cifras): ${faltas.join(', ')}`);
        }
      }
    }
    vistas.columnas += todas;
    const quien = rol ? `del ${rol}${fase ? ' en ' + fase : ''}${visita ? ', con su visita' : ''}` : 'sin sesión';
    ok(n > 0 && malos.size === 0, `en las pantallas ${quien}, sus ${n} iconos en el renglón de su texto, a la medida de su letra`
      + lista([...malos].map(([k, v]) => `${k} (${v.slice(0, 2).join(', ')}${v.length > 2 ? ` y ${v.length - 2} más` : ''})`)));
    // La cola de cotejo y Permisos no llevan cifras: solo cuenta lo segundo.
    if (cifras) ok(malas.length === 0, `  ${cifras === 1 ? 'su columna' : `sus ${cifras} columnas`} de cifras, a la derecha: cada cifra acaba donde la de encima, y su rótulo con ellas${lista(malas)}`);
    if (todas) ok(torcidas.length === 0, `  y en sus ${todas} columnas, cada rótulo como su columna${lista(torcidas)}`);
    await page.close();
  }
  ok(junto.menuda > 30 && junto.pequena > 30 && junto.leer > 20 && fuera.despliega > 50 && fuera.aviso > 0 && fuera.sello > 0,
     `entre todos, ${junto.menuda} junto a la letra menuda, ${junto.pequena} junto a la pequeña y ${junto.leer} junto a la de leer o de entradilla`
       + `${junto.titulo ? `, y ${junto.titulo} junto a un título` : ''}; a la medida de lo suyo, ${fuera.despliega} ángulos de lo que se despliega,`
       + ` ${fuera.aviso} señales de un aviso${fuera.menu ? `, ${fuera.menu} de una entrada de menú` : ''} y ${fuera.sello} sellos`);
  ok(['A favor', 'En contra', 'Pts', 'Votos', 'Vis', 'Censo', 'Usuarios', 'Expresión', 'Juicio', 'Actividad', 'Precio'].every((x) => vistas.cifras.has(x))
     && ['metodologia', 'verificacion', 'permisos', 'espacios', 'servicio', 'auditoria#administracion'].every((x) => vistas.en.has(x)),
     `y ${vistas.columnas} columnas, y las de cifras: ${[...vistas.cifras].join(', ')}`);

  // Que cada detector ve lo suyo: la flecha del pie, a 20 px junto a su letra
  // menuda, y las cifras del suavizado, centradas a mano.
  const page = await nuevaSesion({ etiqueta: 'iconos y columnas, los detectores' });
  await page.goto(URL + '/#/metodologia'); await quieto(page);
  await page.locator('footer svg').first().evaluate((s) => { s.style.width = s.style.height = '1.25rem'; });
  await page.locator('.suavizado-en-fichas table').evaluate((t) => { for (const c of t.querySelectorAll('th, td')) c.style.textAlign = 'center'; });
  const pie = (await page.evaluate(iconos)).medidos.filter((f) => /^Diseño: Polivoz/.test(f.nombre) && !aSuMedida(f.letra).some((t) => Math.abs(f.icono - t) < 0.01));
  const centradas = (await page.evaluate(columnas)).filter((c) => c.cifras && (c.lados.join() !== 'a la derecha' || c.desvio > 0.5));
  ok(pie.length === 1 && centradas.length === 3, `  y los detectores ven la flecha del pie a 20 px y centradas las ${centradas.length} columnas de cifras del suavizado`);
  await page.close();
}

// ---------------------------------------------------------------------------
// Cada campo, del ancho de lo que se escribe. Cada cifra cabe en su tope con
// los decimales de su paso (o en lo que lleva, sin tope), sin sobrarle más de
// tres cifras, y con la unidad fuera y al lado. Cada desplegable, del ancho de su
// opción más larga si su sitio lo permite. Lo mide el navegador con una copia
// del campo al lado: la cifra con `field-sizing`; el desplegable, sin ancho.
console.log('\n— Cada campo, del ancho de lo que se escribe en él —');
{
  const medir = (page, donde) => page.evaluate((donde) => {
    const faltas = { cifras: [], tabulares: [], unidades: [], desplegables: [] };
    const n = { cifras: 0, unidades: 0, desplegables: 0 };
    const visibles = (sel) => [...document.querySelectorAll(sel)].filter((e) => e.getClientRects().length);
    const nombre = (e) => (e.labels?.[0]?.innerText || e.getAttribute('aria-label') || e.id).trim();
    const natural = (campo, estilo, valor) => {
      const copia = campo.cloneNode(true);
      copia.removeAttribute('id');
      copia.style.cssText = `position: absolute; visibility: hidden; min-width: 0; max-width: none; ${estilo}`;
      if (valor !== undefined) copia.value = valor;
      campo.after(copia);
      const ancho = copia.getBoundingClientRect().width;
      copia.remove();
      return ancho;
    };
    for (const campo of visibles('input[type=number]')) {
      n.cifras++;
      const paso = campo.step && campo.step !== 'any' ? campo.step : '1';
      const decimales = (paso.split('.')[1] ?? '').length;
      const posibles = [campo.value];
      if (campo.max !== '') posibles.push(campo.max, (Number(campo.max) - Number(paso)).toFixed(decimales));
      const largo = posibles.reduce((a, b) => (b.length > a.length ? b : a));
      const ancho = campo.getBoundingClientRect().width;
      const cabe = natural(campo, 'field-sizing: content; width: auto', largo);
      const sobra = natural(campo, 'field-sizing: content; width: auto', largo + '000');
      if (ancho < cabe - 0.5) faltas.cifras.push(`${donde}: «${nombre(campo)}», a ${Math.round(ancho)} px, y «${largo}» pide ${Math.round(cabe)}`);
      else if (ancho > sobra + 0.5) faltas.cifras.push(`${donde}: «${nombre(campo)}», a ${Math.round(ancho)} px para «${largo}», que pide ${Math.round(cabe)}`);
      // Cifras tabulares (`cifras-N`): las de un mismo largo miden lo mismo, y
      // la cifra no cambia de ancho al subirla con su flecha. La copia lleva
      // la letra del campo, así que una cifra proporcional también la mide.
      const unos = '1'.repeat(largo.length), ochos = '8'.repeat(largo.length);
      const conUnos = natural(campo, 'field-sizing: content; width: auto', unos);
      const conOchos = natural(campo, 'field-sizing: content; width: auto', ochos);
      if (Math.abs(conUnos - conOchos) > 0.01) faltas.tabulares.push(`${donde}: «${nombre(campo)}», con «${unos}» a ${conUnos.toFixed(2)} px y con «${ochos}» a ${conOchos.toFixed(2)}`);
      // La unidad, al lado del campo, que va con sus flechas (`app-cifra`).
      const pieza = campo.closest('app-cifra') ?? campo;
      const caja = pieza.getBoundingClientRect();
      for (const unidad of [...pieza.parentElement.children].filter((e) => e !== pieza && /^[%€$]$/.test(e.textContent.trim()))) {
        n.unidades++;
        const u = unidad.getBoundingClientRect();
        if (u.left < caja.right - 0.5) faltas.unidades.push(`${donde}: el «${unidad.textContent.trim()}» de «${nombre(campo)}», dentro de su campo`);
        else if (u.left - caja.right > 16) faltas.unidades.push(`${donde}: el «${unidad.textContent.trim()}» de «${nombre(campo)}», a ${Math.round(u.left - caja.right)} px de su campo`);
      }
    }
    for (const lista of visibles('select')) {
      n.desplegables++;
      const ancho = lista.getBoundingClientRect().width;
      const larga = natural(lista, 'width: auto; flex: none');
      // Más estrecho que su opción más larga solo si llega al borde de su sitio
      // (el de `app-lista`).
      const sitio = lista.parentElement.closest(':not(app-lista)');
      const borde = sitio.getBoundingClientRect().right - parseFloat(getComputedStyle(sitio).paddingRight);
      if (ancho > larga + 0.5) faltas.desplegables.push(`${donde}: «${nombre(lista)}», a ${Math.round(ancho)} px, y su opción más larga pide ${Math.round(larga)}`);
      else if (ancho < larga - 0.5 && borde - lista.getBoundingClientRect().right > 1) faltas.desplegables.push(`${donde}: «${nombre(lista)}», recortado a ${Math.round(ancho)} px con sitio para ${Math.round(larga)}`);
    }
    return { faltas, n };
  }, donde);

  // Los formularios con cifras y desplegables: servicio, comicio con
  // convocatoria abierta, roles y despliegue. En escritorio, teléfono y con la
  // letra muy grande.
  const casos = [
    ['Propietario', null, 'servicio'],
    ['Anfitrión', 'Registro', 'espacio', 'Preparar una convocatoria'],
    ['Anfitrión', 'Registro', 'permisos'],
    ['Técnico', null, 'espacios', 'Desplegar una casa']
  ];
  for (const [ancho, letra] of [[1280], [390], [1280, 'muy-grande']]) {
    const faltas = { cifras: [], tabulares: [], unidades: [], desplegables: [] };
    const n = { cifras: 0, unidades: 0, desplegables: 0 };
    for (const [rol, fase, ruta, abrir] of casos) {
      const page = await nuevaSesion({ viewport: { width: ancho, height: 900 }, etiqueta: 'campos', tactil: ancho < 1024 });
      if (letra) await letraDeLaCasa(page, letra);
      await entrar(page, rol, fase);
      await page.goto(URL + '/#/' + ruta); await quieto(page);
      if (abrir) { await page.getByRole('button', { name: abrir }).click(); await asentado(page, 300); }
      const m = await medir(page, ruta);
      for (const k of Object.keys(n)) n[k] += m.n[k];
      for (const k of Object.keys(faltas)) faltas[k].push(...m.faltas[k]);
      await page.close();
    }
    const como = letra ? `con la letra ${letra.replace('-', ' ')}` : `a ${ancho} px`;
    ok(n.cifras >= 9 && faltas.cifras.length === 0, `${como}, las ${n.cifras} cifras de los ajustes caben enteras en su campo, y no les sobran más de tres` + (faltas.cifras.length ? `: ${faltas.cifras.join('; ')}` : ''));
    ok(faltas.tabulares.length === 0, `  y sus cifras son tabulares: con unos, miden lo que con ochos` + (faltas.tabulares.length ? `; no: ${faltas.tabulares.join('; ')}` : ''));
    ok(n.unidades >= 2 && faltas.unidades.length === 0, `  y su unidad va fuera, a su lado` + (faltas.unidades.length ? `: ${faltas.unidades.join('; ')}` : ''));
    ok(n.desplegables >= 7 && faltas.desplegables.length === 0, `  y los ${n.desplegables} desplegables miden su opción más larga, o lo que les deja su sitio` + (faltas.desplegables.length ? `: ${faltas.desplegables.join('; ')}` : ''));
  }
}

// El marcador de un campo vacío es texto, y ha de leerse como tal: `entrada`
// le da el gris del texto suave (styles.css). Sin él, el navegador lo pinta
// del texto al 50 %, que en claro no llega a 4,5:1. El medidor de arriba no lo
// ve: mira el texto de los nodos, y el marcador no es uno.
//
// Y ha de leerse vacío: `entrada` lo pone también en la letra de la
// interfaz, derecha y de peso normal, aunque lo escrito vaya en otra. Con la
// de lo escrito, parecería ya escrito. Lo lleva un solo campo, el texto de la
// contribución (`compila` lo vigila en el código).
console.log('\n— Y el marcador de la contribución se lee, en los dos temas, y se lee vacío —');
{
  const page = await sesionDe('Participante', 'Publicación', { etiqueta: 'marcador' });
  await page.goto(URL + '/#/publicar'); await quieto(page);
  for (const tema of ['claro', 'oscuro']) {
    await page.evaluate((t) => document.documentElement.classList.toggle('dark', t === 'oscuro'), tema);
    await transicionesAcabadas(page);
    const m = await page.locator('textarea[placeholder]').evaluate(conColores(({ rgba, razon, sobre, fondoDe }, e) => {
      // La letra: la primera familia, el peso y si va derecha o en cursiva.
      const letra = (s) => `${s.fontFamily.split(',')[0].replace(/["']/g, '').trim()}, ${s.fontWeight}, ${s.fontStyle}`;
      const f = fondoDe(e), marcador = getComputedStyle(e, '::placeholder');
      return { razon: Math.round(razon(sobre(rgba(marcador.color), f), f) * 100) / 100, letra: letra(marcador), escrito: letra(getComputedStyle(e)), interfaz: letra(getComputedStyle(document.body)) };
    }));
    ok(m.razon >= 4.5 && m.letra === m.interfaz && m.escrito !== m.interfaz,
       `en tema ${tema}, llega a 4,5:1 sobre su fondo (${m.razon}:1), y va en la letra de la interfaz (${m.letra}), y no en la de lo escrito (${m.escrito})`);
  }
  await page.close();
}

// Lo que dice un campo debajo (su pista, lo que admite, cuándo se compromete,
// por qué está cerrado o qué falla) es su descripción (`aria-describedby`): el
// lector la dice al entrar en él. Suelta, solo la oye quien lee la página
// entera; quien salta de campo en campo oiría «Vínculo, editar» y nada más.
//
// Salvo la cuenta de lo que queda, que cambia con cada letra: NVDA vuelve a
// decir entera la descripción del control con el foco cada vez que cambia. En su
// lugar, la descripción dice lo que el campo admite.
//
// Lo de debajo es lo que sigue a la fila del campo (con su envoltorio o el
// renglón de su botón), a 12 px o menos y en su columna, hasta un rótulo, un
// encabezado, otro campo, un botón o una raya. También cuenta lo que describe
// al campo aunque se haya alejado hasta 24 px: así se ve que se alejó. No
// cuentan el recuadro de la DEMO ni el resultado de un acto o de una búsqueda,
// que se anuncian solos. Lo de debajo de una fila de varios campos es de todos,
// salvo un error, que es de los que marca inválidos.
//
// Y va en una letra y a una distancia: la pequeña (14/20), la de su rótulo,
// porque es lo que se lee para rellenar o corregir el campo, a 6 px del campo
// o de lo anterior; el error, en el rojo y en seminegra. Se mira cada bloque
// con renglones propios. Las notas con su icono, que hablan de lo que pasará y
// no del campo, van en la misma letra.
//
// Lo que describe a un campo, si va debajo, va pegado a él, sin nada en medio:
// en el teléfono, un error bajo el botón «Activar cuenta» quedaría a 70 px de
// su campo. Todo, a 1280 y a 390 px.
console.log('\n— Y lo que dice cada campo debajo, el lector lo dice al entrar en él —');
{
  const DEBAJO = () => {
    const visible = (e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true });
    const texto = (e) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim();
    const CAMPO = 'input:not([type=checkbox], [type=radio], [type=hidden]), select, textarea';
    const esCampo = (c) => visible(c) && c.getBoundingClientRect().width > 0 && !c.closest('[aria-hidden="true"]');
    const nombre = (c) => c.getAttribute('aria-label') || texto(c.labels?.[0]) || c.id;
    const describe = (c) => (c.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
    const descripcion = (c) => describe(c).map((i) => texto(document.getElementById(i))).join(' ');
    const muestra = document.createElement('span');
    muestra.style.color = 'var(--color-peligro)'; document.body.append(muestra);
    const peligro = getComputedStyle(muestra).color; muestra.remove();
    const esError = (m) => [m, ...m.querySelectorAll('*')].some((e) => getComputedStyle(e).color === peligro && texto(e));
    const piezas = (h, arriba) => {
      const hijos = [...h.children].filter((e) => visible(e) && texto(e));
      const apila = hijos.length > 1 && ![...h.childNodes].some((n) => n.nodeType === 3 && n.data.trim())
        && hijos.every((e, i) => !i || e.getBoundingClientRect().top >= hijos[i - 1].getBoundingClientRect().bottom - 1);
      if (!apila) return [{ e: h, distancia: Math.round((h.getBoundingClientRect().top - arriba) * 10) / 10 }];
      const suyas = [];
      for (const e of hijos) { suyas.push(...piezas(e, arriba)); arriba = e.getBoundingClientRect().bottom; }
      return suyas;
    };
    const letras = (p) => {
      const suyas = [], paso = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
      for (let n; (n = paso.nextNode());) {
        if (!n.data.trim() || !visible(n.parentElement)) continue;
        const s = getComputedStyle(n.parentElement);
        suyas.push({ letra: `${s.fontSize}/${s.lineHeight}`, rojo: s.color === peligro, peso: Number(s.fontWeight) });
      }
      return suyas;
    };
    const filaDe = (c) => {
      let fila = c;
      while (fila.parentElement && !fila.parentElement.matches('main, dialog, section, fieldset, form:not(.flex)')) {
        const madre = fila.parentElement;
        if (Math.abs(madre.getBoundingClientRect().bottom - fila.getBoundingClientRect().bottom) > 1) break;
        fila = madre;
      }
      return fila;
    };
    const filas = new Set(), mensajes = [], cuentas = [], conCuenta = [], debajo = [], citan = new Map();
    for (const c of document.querySelectorAll(`:is(main, dialog[open]) :is(${CAMPO})`)) {
      if (!esCampo(c)) continue;
      for (const i of describe(c)) {
        const m = document.getElementById(i);
        if (m && visible(m) && texto(m)) citan.set(m, [...(citan.get(m) ?? []), c]);
      }
      const fila = filaDe(c);
      if (filas.has(fila)) continue;
      filas.add(fila);
      const suyos = fila.matches(CAMPO) ? [fila] : [...fila.querySelectorAll(CAMPO)].filter(esCampo);
      const invalidos = suyos.filter((x) => x.getAttribute('aria-invalid') === 'true');
      const caja = fila.getBoundingClientRect();
      let fondo = caja.bottom;
      for (let h = fila.nextElementSibling; h; h = h.nextElementSibling) {
        if (!visible(h) || !texto(h)) continue;
        if (h.matches('label, legend, h1, h2, h3, h4, h5, h6, hr, fieldset, details, button, a, app-desplegable')
          || h.querySelector(`${CAMPO}, label, h2, h3, h4, details, [role=radiogroup], .boton`)) break;
        const q = h.getBoundingClientRect();
        const descrito = suyos.some((x) => describe(x).some((i) => h.id === i || h.querySelector(`[id="${i}"]`)));
        if (q.top < fondo - 1 || q.top - fondo > (descrito ? 24.5 : 12.5) || q.left >= caja.right || q.right <= caja.left) break;
        if (parseFloat(getComputedStyle(h).borderTopWidth) > 0) break;
        const arriba = fondo;
        fondo = q.bottom;
        if (h.matches('app-recuadro[tono="demo"], .nota-demo, [data-resultado], [id$="-resultado"]')) continue;
        const t = texto(h), error = esError(h);
        const lo = suyos.filter((x) => descripcion(x).includes(t));
        if (h.querySelector('[data-cuenta]') && !error) {
          conCuenta.push([h, suyos]);
          cuentas.push({ campo: suyos.map(nombre).join(), laDice: lo.length > 0, admite: suyos.every((x) => /(Hasta|Entre \d+ y) [\d.]+ caracteres\./.test(descripcion(x))) });
        } else {
          const deben = error ? invalidos : suyos;
          const falta = error && !invalidos.length ? (lo.length ? [] : suyos) : deben.filter((x) => !lo.includes(x));
          mensajes.push({ mensaje: t.slice(0, 64), error, campos: suyos.map(nombre), falta: falta.map(nombre) });
        }
        for (const { e, distancia } of piezas(h, arriba)) {
          const ls = letras(e);
          debajo.push({ pieza: texto(e).slice(0, 64), campos: suyos.map(nombre), distancia, nota: e.matches(':has(> app-icono)'),
            letras: [...new Set(ls.map((l) => l.letra))], rojo: ls.some((l) => l.rojo), flojo: ls.some((l) => l.rojo && l.peso < 600) });
        }
      }
    }
    // Cada descripción que va debajo, con su distancia a lo más cercano que
    // tiene encima entre lo de sus campos (las filas de los que la citan, su
    // cuenta y sus otras descripciones). Un recuadro, no.
    const descritos = [];
    for (const [m, cs] of citan) {
      if (m.matches('app-recuadro') || parseFloat(getComputedStyle(m).borderTopWidth) > 0) continue;
      const q = m.getBoundingClientRect();
      const otras = [...citan.keys()].filter((o) => o !== m && !o.contains(m) && !m.contains(o) && citan.get(o).some((x) => cs.includes(x)));
      const susCuentas = conCuenta.flatMap(([h, suyos]) => suyos.some((x) => cs.includes(x)) && !h.contains(m) ? [h] : []);
      const encima = [...cs.map(filaDe), ...susCuentas, ...otras].map((a) => q.top - a.getBoundingClientRect().bottom).filter((d) => d >= -1);
      if (encima.length) descritos.push({ mensaje: texto(m).slice(0, 64), campos: cs.map(nombre), distancia: Math.round(Math.min(...encima) * 10) / 10 });
    }
    return { mensajes, cuentas, debajo, descritos };
  };
  // Cada formulario con lo que dice debajo, y con sus errores a la vista:
  //   · el alta (la clave, vacía y equivocada; el nombre y el vínculo);
  //   · la entrada de quien ya tiene cuenta y el código al activarla;
  //   · la sala de publicación (el texto, la firma y la firma ajena);
  //   · la configuración del Anfitrión: con un nombre vacío y una cifra fuera
  //     del marco, al convocar; con las cifras ya comprometidas, y con el
  //     nombre de la casa a medias;
  //   · el despliegue de una casa (con un nombre repetido y un Anfitrión
  //     reservado);
  //   · el marco del servicio (con sus tres errores y un precio negativo);
  //   · la cola de cotejo y el redactor.
  // Y se sale del último campo, como al pulsar otra cosa: la cifra que aún se
  // escribe no dice su error hasta que se sale de ella.
  const escribir = (pares) => async (page) => {
    for (const [campo, valor] of pares) await page.locator(campo).fill(valor);
    await page.evaluate(() => document.activeElement?.blur()); await dosFotogramas(page);
  };
  const casos = [
    { rol: 'Participante', fase: 'Registro', pasos: [async () => {}, escribir([['#clave-de-alta', 'ZZZZZZ']]),
      async (page) => page.locator('[data-escribir-clave]').click()] },
    { rol: 'Participante', fase: 'Votación', pasos: [async () => {}] },
    { rol: 'Participante', fase: 'Publicación', ruta: '/#/panel', pasos: [async () => {},
      async (page) => { await page.getByLabel('Código personal').fill('000000'); await page.getByRole('button', { name: /Activar cuenta/ }).click(); }] },
    { rol: 'Participante', fase: 'Publicación', ruta: '/#/publicar', activar: true, pasos: [async () => {}, escribir([['#firma-contribucion', 'Nadie Conocido']])] },
    { rol: 'Anfitrión', fase: 'Registro', ruta: '/#/espacio', pasos: [escribir([['#nombre-del-comicio', ''], ['#maximo-de-caracteres', '10']]),
      async (page) => page.getByRole('button', { name: /^Preparar una convocatoria$/ }).click()] },
    { rol: 'Anfitrión', fase: 'Votación', ruta: '/#/espacio', pasos: [async () => {},
      async (page) => {
        await page.locator('#nombre-de-la-casa').fill('Ateneo de Brezalta');
        await page.goto(URL + '/#/panel-anfitrion'); await quieto(page);
        await page.goto(URL + '/#/espacio'); await quieto(page);
        await page.locator('[data-borrador="casa"]').waitFor();
      }] },
    { rol: 'Técnico', ruta: '/#/espacios', pasos: [async () => {}, escribir([['#nombre-de-la-organizacion', 'Ateneo de Valdebruma'], ['#anfitrion-de-la-casa', 'Servicio Zovilop']])] },
    { rol: 'Propietario', ruta: '/#/servicio', pasos: [async () => {}, escribir([['#votos-minimo', '40'], ['#caracteres-minimo', '2000'], ['#umbral-minimo', '150'], ['#precio-maximo', '-3']])] },
    { rol: 'Gestor', fase: 'Verificación', ruta: '/#/verificacion', pasos: [async () => {},
      async (page) => page.getByRole('button', { name: /^Declinar el alta de / }).first().click()] },
    { rol: 'Participante', fase: 'Votación', ruta: '/#/comunicacion#participantes', pasos: [
      async (page) => page.getByRole('button', { name: /^Escribir a / }).first().click()] },
    { rol: 'Anfitrión', fase: 'Votación', ruta: '/#/comunicacion#avisos', pasos: [async () => {}] }
  ];
  const contados = [], porMensaje = new Map(), porPieza = new Map(), porDescrito = new Map();
  // Lo visto en varios pasos cuenta una vez, y mal si en alguno lo está.
  const apuntar = (mapa, m, texto, mal) => {
    const clave = `${m.campos.join('|')}: ${texto}`;
    if (!mapa.has(clave) || mal) mapa.set(clave, { ...m, mal });
  };
  let pantallas = 0;
  for (const { rol, fase, ruta, activar, pasos } of casos) {
    const page = await nuevaSesion({ etiqueta: 'descripciones' });
    if (ruta) {
      await entrar(page, rol, fase);
      if (activar) await activarCuenta(page);
      await page.goto(URL + ruta); await quieto(page);
    } else {
      await page.getByRole('button', { name: new RegExp('^' + rol) }).click();
      await page.getByRole('button', { name: new RegExp('^' + fase + '$') }).click(); await quieto(page);
    }
    for (const paso of pasos) {
      await paso(page); await asentado(page, 300);
      for (const ancho of [1280, 390]) {
        await alAncho(page, ancho, 900);
        pantallas++;
        const { mensajes, cuentas, debajo, descritos } = await page.evaluate(DEBAJO);
        const donde = `${rol}${fase ? ' en ' + fase : ''}, ${ruta ?? 'la puerta'}, a ${ancho} px`;
        contados.push(...cuentas);
        for (const m of mensajes) apuntar(porMensaje, { ...m, donde }, m.mensaje, m.falta.length > 0);
        for (const m of debajo) apuntar(porPieza, { ...m, donde }, m.pieza, Math.abs(m.distancia - 6) > 0.5 || m.flojo || m.letras.some((l) => l !== '14px/20px'));
        for (const m of descritos) apuntar(porDescrito, { ...m, donde }, m.mensaje, Math.abs(m.distancia - 6) > 0.5);
      }
    }
    await page.close();
  }
  const todos = [...porMensaje.values()];
  const sueltos = todos.filter((m) => m.falta.length);
  const errores = todos.filter((m) => m.error).length;
  const campos = new Set(todos.flatMap((m) => m.campos)).size;
  ok(todos.length >= 32 && errores >= 10 && sueltos.length === 0,
     `los ${todos.length} mensajes que van debajo de ${campos} campos, en ${pantallas} estados de ${casos.length} pantallas a 1280 y a 390 px, están en la descripción de su campo; los ${errores} errores, en la de los que marcan inválidos`
     + (sueltos.length ? `; no: ${sueltos.map((m) => `«${m.mensaje}» (${m.donde}), en la de ${m.falta.map((f) => `«${f}»`).join(' y ')}`).join('; ')}` : ''));
  const conCuenta = [...new Set(contados.map((c) => c.campo))], conRuido = contados.filter((c) => c.laDice || !c.admite);
  ok(conCuenta.length === 3 && conRuido.length === 0,
     `los ${conCuenta.length} campos con cuenta (${conCuenta.join(', ')}) no la describen, que el lector la diría con cada letra, y dicen lo que admiten`
     + (conRuido.length ? `; no: ${[...new Set(conRuido.map((c) => c.campo))].join(', ')}` : ''));
  const lista = [...porPieza.values()], malas = lista.filter((m) => m.mal);
  const notas = lista.filter((m) => m.nota), rojas = lista.filter((m) => m.rojo);
  ok(lista.length >= 32 && rojas.length >= 10 && notas.length >= 2 && malas.length === 0,
     `y sus ${lista.length} piezas, con las ${notas.length} notas con su icono, van en la letra pequeña (14/20), la de su rótulo, y a 6 px del campo o de la anterior; las ${rojas.length} en rojo, en seminegra`
     + (malas.length ? `; no: ${malas.map((m) => `«${m.pieza}» (${m.donde}), en ${m.letras.join(' y ')} a ${m.distancia} px${m.flojo ? ', en rojo sin seminegra' : ''}`).join('; ')}` : ''));
  const descritos = [...porDescrito.values()], lejos = descritos.filter((m) => m.mal);
  ok(descritos.length >= 30 && lejos.length === 0,
     `y los ${descritos.length} que un campo describe y van debajo, pegados: a 6 px del más cercano de los campos que los citan, de su cuenta o de otra de sus descripciones`
     + (lejos.length ? `; no: ${lejos.map((m) => `«${m.mensaje}» (${m.donde}), a ${m.distancia} px de ${m.campos.map((c) => `«${c}»`).join(' y ')}`).join('; ')}` : ''));
}

// El botón y el enlace (styles.css):
//   - lo apagado y lo ocupado se ven igual, y el acto apagado no se rellena;
//   - el acto de una pantalla mide 52 px;
//   - su rótulo se parte en renglones parejos, sin una última palabra sola;
//   - `enlace` va subrayado y engorda al pasar, y `enlace-limpio` se subraya al
//     pasar. Que con el dedo apretar sea pasar lo mira `movil`.
console.log('\n— Los botones y los enlaces, como dicen sus reglas —');
{
  // Alguien en la cola del Gestor, para que su Inicio tenga acto.
  const conAlguienEnLaCola = (page) => svc(page, (s) => {
    const otro = s.censoDeLaCasa().map((u) => u.nombre).find((n) => n !== s.miNombre());
    s.enMiembro(s.casaActiva(), otro, m => ({ ...m, alta: { estado: 'PENDIENTE' } }));
    return null;
  });
  // Lo que se ve de cada clase: el alto del acto, el subrayado de `enlace` y
  // el de `enlace-limpio`.
  const MIRAR = () => {
    const vistos = (sel) => [...document.querySelectorAll(sel)].filter((e) => e.checkVisibility() && e.getClientRects().length);
    const nombre = (e) => (e.getAttribute('aria-label') || e.textContent).trim().replace(/\s+/g, ' ').replace(/ \(se abre .*\)$/, '');
    return {
      actos: vistos('.boton-52').map((e) => ({ nombre: nombre(e), alto: e.getBoundingClientRect().height })),
      enlaces: vistos('.enlace:not(:disabled)').map((e) => { const s = getComputedStyle(e); return { nombre: nombre(e), raya: s.textDecorationLine, grueso: s.textDecorationThickness }; }),
      limpios: vistos('.enlace-limpio').map((e) => ({ nombre: nombre(e), raya: getComputedStyle(e).textDecorationLine }))
    };
  };
  const SESIONES = [
    [null, null, ['/#/', '/#/login', '/#/metodologia', '/#/manifiesto']],
    ['Participante', 'Votación', ['/#/panel', '/#/mi-perfil', '/#/ayuda']],
    ['Gestor', 'Verificación', ['/#/panel-gestor']],
    ['Técnico', 'Votación', ['/#/espacios']]
  ];
  const ABRIR = { '/#/espacios': /^Desplegar una casa$/ };
  const visto = { actos: [], enlaces: [], limpios: [] };
  let apagado = null, encendido = null, ocupado = null;
  const pasados = [];
  for (const [rol, fase, rutas] of SESIONES) {
    const page = await nuevaSesion({ etiqueta: 'botones' });
    if (rol) await entrar(page, rol, fase);
    if (rol === 'Gestor') await conAlguienEnLaCola(page);
    for (const ruta of rutas) {
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto(URL + ruta); await quieto(page);
      if (ABRIR[ruta]) { await page.getByRole('button', { name: ABRIR[ruta] }).click(); await quieto(page); }
      for (const ancho of [1280, 390]) {
        await alAncho(page, ancho, 900);
        const m = await page.evaluate(MIRAR);
        for (const k of Object.keys(visto)) visto[k].push(...m[k].map((x) => ({ ...x, donde: `${ruta.replace('/#/', '') || 'portada'} a ${ancho}` })));
      }
      await page.setViewportSize({ width: 1280, height: 900 }); await asentado(page, 300);
      await page.mouse.move(1, 1);
      // Al pasar, `enlace` engorda y `enlace-limpio` se subraya. Los de la
      // barra de fuera no son `enlace-limpio`: los destinos y la salida, un
      // botón, tienen sus reglas, como los de dentro.
      const PASAR = { '/#/': [['.enlace', 'Las simulaciones'], ['.enlace-limpio', 'Metodología algorítmica'], ['.enlace-limpio', 'Lo que queda de ti']],
        '/#/ayuda': [['.enlace-limpio', 'Escribir a los Gestores']] };
      for (const [clase, texto] of PASAR[ruta] ?? []) {
        const el = page.locator(clase, { hasText: texto }).first();
        const raya = async () => { await transicionesAcabadas(page); return el.evaluate((e) => { const s = getComputedStyle(e); return `${s.textDecorationLine} ${s.textDecorationThickness}`; }); };
        await el.scrollIntoViewIfNeeded(); await page.mouse.move(1, 1);
        const antes = await raya();
        await el.hover();
        pasados.push({ clase, texto, donde: ruta.replace('/#/', '') || 'la portada', antes, encima: await raya() });
      }
      // Apagado y ocupado: «Activar cuenta» sin código, y el «−» de «En
      // contra» en cero. El acto apagado, además, no se rellena: va en su
      // contorno, como el secundario, y se rellena de tinta con el código.
      if (ruta === '/#/panel') {
        const activar = page.getByRole('button', { name: 'Activar cuenta' });
        const pinta = conColores(({ rgb, token }, e) => {
          const s = getComputedStyle(e);
          return { si: e.disabled || e.getAttribute('aria-disabled') === 'true', opacidad: s.opacity, fondo: rgb(s.backgroundColor), borde: rgb(s.borderTopColor), letra: rgb(s.color),
                   superficie: token('--color-superficie'), control: token('--color-borde-control'), texto: token('--color-texto'),
                   primario: token('--color-primario'), sobre: token('--color-sobre-primario') };
        });
        apagado = await activar.evaluate(pinta);
        const codigo = ((await page.locator('main').innerText()).match(/código personal:\s*(\d+)/) || [])[1] ?? '';
        await page.getByLabel('Código personal').fill(codigo); await transicionesAcabadas(page);
        encendido = await activar.evaluate(pinta);
        await page.getByLabel('Código personal').fill(''); await transicionesAcabadas(page);
      }
      if (ruta === '/#/metodologia') {
        const menos = page.getByRole('button', { name: 'Un voto menos en contra' });
        await menos.click(); await transicionesAcabadas(page);
        ocupado = await menos.evaluate((e) => ({ si: e.getAttribute('aria-disabled') === 'true', opacidad: getComputedStyle(e).opacity }));
      }
    }
    await page.close();
  }
  ok(apagado?.si && ocupado?.si && apagado.opacidad === ocupado.opacidad && Number(apagado.opacidad) < 1,
     `lo apagado y lo ocupado se ven igual: «Activar cuenta» sin código, al ${Math.round(apagado?.opacidad * 100)} %, y el «−» de «En contra» en cero, al ${Math.round(ocupado?.opacidad * 100)} %`);
  // Con su positivo: el mismo botón, encendido, sí va relleno; si no, un
  // primario que nunca se rellenara pasaría.
  ok(apagado?.fondo === apagado?.superficie && apagado?.borde === apagado?.control && apagado?.letra === apagado?.texto
     && encendido && !encendido.si && encendido.fondo === encendido.primario && encendido.letra === encendido.sobre && encendido.opacidad === '1',
     `  y el acto apagado no se rellena: «Activar cuenta» sin código va en su contorno, en la superficie (${apagado?.fondo}) con el borde de los controles; con el código, en la tinta del acto (${encendido?.fondo})`);

  const ACTOS = ['Entrar en la DEMO', 'Activar cuenta', 'Eliminar mi rastro', 'Cotejar las altas', 'Desplegar la casa'];
  const bajos = visto.actos.filter((a) => a.alto < 51.5);
  const faltan = ACTOS.filter((n) => !['1280', '390'].every((a) => visto.actos.some((x) => x.nombre === n && x.donde.endsWith(' ' + a))));
  ok(faltan.length === 0 && bajos.length === 0,
     `el acto de cada pantalla mide 52 px, a 1280 y a 390: ${ACTOS.map((n) => `«${n}»`).join(', ')} (${visto.actos.length} medidos)`
     + (faltan.length ? `; no está: ${faltan.join(', ')}` : '') + (bajos.length ? `; bajos: ${bajos.map((a) => `«${a.nombre}», en ${a.donde}, de ${Math.round(a.alto)}`).join('; ')}` : ''));

  const sinRaya = visto.enlaces.filter((e) => !e.raya.includes('underline') || e.grueso !== '1px');
  ok(visto.enlaces.length >= 20 && sinRaya.length === 0,
     `los ${visto.enlaces.length} \`enlace\` a la vista en nueve pantallas, a 1280 y a 390, van subrayados, con 1 px`
     + (sinRaya.length ? `; no: ${sinRaya.map((e) => `«${e.nombre}», en ${e.donde} (${e.raya}, ${e.grueso})`).join('; ')}` : ''));
  const conRaya = visto.limpios.filter((e) => e.raya.includes('underline'));
  ok(visto.limpios.length >= 8 && conRaya.length === 0,
     `  y los ${visto.limpios.length} \`enlace-limpio\`, sin subrayar hasta que se pasa por ellos`
     + (conRaya.length ? `; subrayados: ${conRaya.map((e) => `«${e.nombre}», en ${e.donde}`).join('; ')}` : ''));
  const engorda = pasados.find((p) => p.clase === '.enlace');
  ok(engorda && engorda.antes === 'underline 1px' && engorda.encima === 'underline 2px',
     `  «${engorda?.texto}», en la portada, engorda al pasar: ${engorda?.antes} → ${engorda?.encima}`);
  const limpios = pasados.filter((p) => p.clase === '.enlace-limpio');
  const quietos = limpios.filter((p) => !p.antes.startsWith('none') || !p.encima.startsWith('underline'));
  ok(limpios.length === 3 && quietos.length === 0,
     `  y se subrayan al pasar: ${limpios.map((p) => `«${p.texto}», en ${p.donde}`).join(', ')}`
     + (quietos.length ? `; no: ${quietos.map((p) => `«${p.texto}», en ${p.donde} (${p.antes} → ${p.encima})`).join('; ')}` : ''));

  // El rótulo de un botón se parte en renglones parejos: a 320 px con la letra
  // muy grande, la última palabra no se queda sola.
  const RENGLONES = (e) => {
    const palabras = [];
    const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      for (const m of n.textContent.matchAll(/\S+/g)) {
        const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
        palabras.push([m[0], r.getClientRects()[0].top]);
      }
    }
    const lineas = [];
    for (const [p, y] of palabras) { const l = lineas.find((x) => Math.abs(x.y - y) < 4); if (l) l.p.push(p); else lineas.push({ y, p: [p] }); }
    return lineas.map((l) => l.p.join(' '));
  };
  for (const [rol, fase, ruta, rotulo] of [['Gestor', 'Verificación', '/#/panel-gestor', 'Cotejar las altas'], ['Propietario', null, '/#/servicio', 'Guardar el marco del servicio']]) {
    const page = await nuevaSesion({ viewport: { width: 320, height: 800 }, etiqueta: 'rótulos' });
    await letraDeLaCasa(page, 'muy-grande');
    await entrar(page, rol, fase);
    if (rol === 'Gestor') await conAlguienEnLaCola(page);
    await page.goto(URL + ruta); await quieto(page);
    // La barra de guardar sale con un cambio sin guardar.
    if (rol === 'Propietario') {
      const cifra = page.locator('main input[type="number"]').first();
      await cifra.fill(String(Number(await cifra.inputValue()) + 1)); await asentado(page, 400);
    }
    const lineas = await page.locator('.boton', { hasText: rotulo }).first().evaluate(RENGLONES);
    ok(lineas.length >= 2 && lineas.at(-1).split(' ').length >= 2,
       `a 320 px con la letra muy grande, «${rotulo}» parte en renglones parejos, sin dejar sola su última palabra: ${lineas.map((l) => `«${l}»`).join(' y ')}`);
    await page.close();
  }
}

// El marco, centrado por encima de 1280 px; lo fijo a lo ancho, a 1 rem de cada
// lado sin zona segura; y la navegación de abajo, que sin sitio para sus
// rótulos solo enseña el del destino en curso, o ninguno, se sigue oyendo con
// ellos.
console.log('\n— El marco, centrado, y la navegación de abajo, que se oye entera aunque no quepan sus rótulos —');
{
  const page = await ir('Participante', 'Votación', null, { etiqueta: 'marco' });
  // A 1400 y a 1600 px, la barra, la pantalla y el pie dejan el mismo aire a
  // cada lado.
  for (const ancho of [1400, 1600]) {
    await alAncho(page, ancho, 900);
    const marcos = await page.evaluate(() => [...document.querySelectorAll('.marco')].filter((e) => e.getClientRects().length)
      .map((e) => { const q = e.getBoundingClientRect(); return { que: e.tagName.toLowerCase(), izquierda: Math.round(q.left), derecha: Math.round(innerWidth - q.right) }; }));
    const torcidos = marcos.filter((m) => Math.abs(m.izquierda - m.derecha) > 1 || m.izquierda <= 0);
    ok(marcos.length >= 3 && torcidos.length === 0,
       `a ${ancho} px, los ${marcos.length} marcos de la página van centrados, con ${marcos[0]?.izquierda} px a cada lado`
       + (torcidos.length ? `; no: ${torcidos.map((m) => `${m.que}, ${m.izquierda} y ${m.derecha}`).join('; ')}` : ''));
  }
  await alAncho(page, 390, 844);
  const fijo = await page.evaluate(() => { const q = document.querySelector('[data-avisos-abajo]').getBoundingClientRect(); return [q.left, innerWidth - q.right]; });
  ok(fijo[0] === 16 && fijo[1] === 16, `a 390 px, sin zona segura, los avisos de abajo van a ${fijo[0]} y ${fijo[1]} px de los bordes`);

  for (const [ancho, alto] of [[360, 640], [320, 568]]) for (const letra of ['grande', 'muy-grande']) {
    await page.setViewportSize({ width: ancho, height: alto });
    await letraDeLaCasa(page, letra);
    const navegacion = page.locator('.navegacion-inferior');
    const reparto = await navegacion.getAttribute('data-reparto'), destinos = await navegacion.locator('.destino-inferior').count();
    const nombres = [...(await navegacion.ariaSnapshot()).matchAll(/- '?(?:link|button) "([^"]+)"/g)].map((m) => m[1]);
    ok(reparto !== 'entero' && destinos === 5 && nombres.length === destinos,
       `a ${ancho} × ${alto} con la letra ${letra.replace('-', ' ')}, la navegación de abajo va ${reparto === 'sin-rotulos' ? 'sin rótulos a la vista' : 'con un solo rótulo a la vista'}, y sus ${destinos} destinos se oyen con su nombre: ${nombres.join(', ')}`);
  }
  await page.close();
}

// Fuera de los colores forzados, el pulgar libre de la barra de confirmar
// lleva un aro de 2 px (styles.css) para llegar al 3:1 de WCAG 1.4.11 en los
// dos temas: el acento, sobre el primario del carril, no llega solo. Se mide en
// píxeles: el aro frente al carril y frente al pulgar. Y la fila del rol que
// nadie ejerce, en el acceso, que no da paso: sin hundirse ni velarse, con su
// candado y su motivo.
console.log('\n— El pulgar de la barra de confirmar, con su aro, y la fila que no da paso, con su candado —');
{
  const vistos = [];
  for (const [esquema, tema] of [['light', 'claro'], ['dark', 'oscuro']]) {
    const page = await nuevaSesion({ etiqueta: 'pulgar' });
    await page.emulateMedia({ colorScheme: esquema });
    await entrar(page, 'Participante', 'Votación');
    await activarCuenta(page);
    await page.goto(URL + '/#/votar'); await quieto(page);
    await page.getByRole('button', { name: /Votar públicamente/i }).first().click(); await asentado(page, 600);
    await atrasarDuelo(page);
    await hasta(page, () => !!document.querySelector('[role="slider"]:not([aria-disabled="true"])'));
    const barra = page.locator('[role="slider"]').first();
    for (const ancho of [1280, 390]) {
      await alAncho(page, ancho, 900);
      await barra.evaluate((e) => e.scrollIntoView({ block: 'center' }));
      await page.mouse.move(1, 1); await dosFotogramas(page); await transicionesAcabadas(page);
      const p = await barra.locator('.barra-pulgar').boundingBox();
      // El aro, arriba en el centro del pulgar, en su primer renglón entero de
      // píxeles; el pulgar, a 8 px de su borde, antes del icono; y el carril,
      // 12 px a su derecha y 4 bajo su borde de arriba, por encima del rótulo.
      const [aro, pulgar, carril] = await lucesDePantalla(page, { ...p, width: p.width + 16 }, [
        [Math.round(p.x + p.width / 2), Math.ceil(p.y)], [Math.round(p.x + 8), Math.round(p.y + p.height / 2)],
        [Math.round(p.x + p.width + 12), Math.ceil(p.y) + 4]]);
      vistos.push({ donde: `en ${tema} a ${ancho} px`, carril: contrasteEntre(aro, carril), pulgar: contrasteEntre(aro, pulgar) });
    }
    await page.close();
  }
  ok(vistos.length === 4 && vistos.every((v) => v.carril >= 3 && v.pulgar >= 3),
     `en la sala, el aro del pulgar libre llega a 3:1 frente al carril y frente al pulgar: ${vistos.map((v) => `${v.donde}, ${v.carril}:1 y ${v.pulgar}:1`).join('; ')}`);

  // El rol que nadie ejerce, en la puerta: su fila no da paso, y con el ratón
  // encima no lo promete. No va hundida ni velada, que apagaría también el
  // motivo: lo dicen su nombre, en el gris de lo secundario, y su candado,
  // donde las demás llevan la flecha.
  for (const [esquema, tema] of [['light', 'claro'], ['dark', 'oscuro']]) {
    const page = await nuevaSesion({ etiqueta: 'cerrada' });
    await page.emulateMedia({ colorScheme: esquema });
    await entrar(page, 'Propietario');
    const sinTecnicos = await svc(page, (s) => s.censoDelServicio().filter((u) => u.cuenta.rol === 'Técnico')
      .every((u) => s.nombrar(u.casa, u.nombre, 'Participante') === 'ok') && !s.hayRolDelServicio('Técnico'));
    await page.goto(URL + '/#/login'); await quieto(page);
    await page.locator('main button.fila-de-paso', { hasText: 'Técnico' }).hover({ force: true }); await dosFotogramas(page); await transicionesAcabadas(page);
    const r = await page.evaluate(conColores(({ rgb, token }) => {
      const suave = token('--color-texto-suave'), texto = token('--color-texto');
      const filas = [...document.querySelectorAll('main button.fila-de-paso')].filter((e) => e.checkVisibility());
      const ver = (e) => {
        const nombre = e.querySelector('[data-nombre]'), s = getComputedStyle(e), n = getComputedStyle(nombre), tinta = rgb(n.color);
        return [nombre.textContent.trim(), `en ${tinta === suave ? 'gris' : tinta === texto ? 'la tinta' : tinta}`, n.textDecorationLine === 'underline' && 'subrayado',
          e.querySelector('app-icono[nombre="candado"]') && 'con candado', e.querySelector('app-icono[nombre="angulo-derecha"]') && 'con flecha', /Nadie lo ejerce hoy en el servicio/.test(e.textContent) && 'con su motivo',
          rgb(s.backgroundColor).endsWith(',0') ? 'sin fondo' : 'con fondo', `al ${Number(s.opacity) * 100} %`, `cursor ${s.cursor}`].filter(Boolean).join(', ');
      };
      return { cuantas: filas.length, distintas: suave !== texto, cerradas: filas.filter((e) => e.ariaDisabled).map(ver), abiertas: filas.filter((e) => !e.ariaDisabled).map(ver) };
    }));
    ok(sinTecnicos && r.cuantas === 5 && r.distintas && r.cerradas.join('; ') === 'Técnico, en gris, con candado, con su motivo, sin fondo, al 100 %, cursor not-allowed'
       && r.abiertas.length === 4 && r.abiertas.every((x) => x.endsWith(', en la tinta, con flecha, sin fondo, al 100 %, cursor pointer')),
       `en el acceso, en ${tema} y sin Técnicos, la fila que no da paso, con el ratón encima: ${r.cerradas.join('; ')}; y las demás: ${r.abiertas.join('; ')}`);
    await page.close();
  }
}

// Cada ficha, como dice su regla (styles.css):
//   - de 24 × 24 como poco, sin contar el hueco de alrededor que da por bueno
//     axe;
//   - con cifras tabulares;
//   - en círculo la de una persona, y en cuadrado redondeado lo demás;
//   - neutra, hundida, si solo se lee; con contorno y la cifra en el acento, si
//     se pulsa; maciza, en el acento, la de quien mira.
// Se miran las de los cinco documentos de Transparencia.
console.log('\n— Cada ficha, con su forma y su estado —');
{
  const page = await ir('Participante', 'Clasificación', null, { etiqueta: 'fichas' });
  const fichas = [];
  for (const documento of ['participantes', 'contribuciones', 'comparaciones', 'referentes', 'administracion']) {
    await page.goto(URL + '/#/auditoria#' + documento); await quieto(page);
    await page.mouse.move(1, 1); await transicionesAcabadas(page);
    fichas.push(...await page.evaluate(conColores(({ rgb, token }, d) => {
      // El radio de un control, en píxeles.
      const muestra = document.createElement('div'); muestra.style.borderRadius = 'var(--radius-control)'; document.body.append(muestra);
      const radioDeControl = getComputedStyle(muestra).borderTopLeftRadius; muestra.remove();
      const t = { hundida: token('--color-superficie-hundida'), superficie: token('--color-superficie'), texto: token('--color-texto'),
                  acento: token('--color-acento'), sobreAcento: token('--color-sobre-acento'), bordeControl: token('--color-borde-control') };
      return [...document.querySelectorAll('[data-ficha]')].filter((e) => e.checkVisibility()).map((e) => {
        const s = getComputedStyle(e), r = e.getBoundingClientRect(), rango = document.createRange();
        rango.selectNodeContents(e);
        const m = s.boxShadow.match(/^(.*?)\s+0px 0px 0px (\d+(?:\.\d+)?)px inset$/);
        const modo = e.classList.contains('ficha-propia') ? 'propia' : e.matches('a, button') ? 'enlazada' : 'neutra';
        const fondo = rgb(s.backgroundColor), color = rgb(s.color), contorno = m ? { color: rgb(m[1]), ancho: Number(m[2]) } : null;
        const estado = modo === 'neutra' ? fondo === t.hundida && color === t.texto && !contorno
          : modo === 'enlazada' ? fondo === t.superficie && color === t.acento && contorno?.ancho === 1 && contorno.color === t.bordeControl
          : fondo === t.acento && color === t.sobreAcento;
        return { documento: d, clase: e.dataset.ficha, modo, texto: e.textContent.trim(), ancho: r.width, alto: r.height,
                 cifras: rango.getBoundingClientRect().width, forma: s.borderTopLeftRadius === (e.dataset.ficha === 'persona' ? '9999px' : radioDeControl), estado };
      });
    }), documento));
  }
  await page.close();
  const pequenas = fichas.filter((f) => f.ancho < 24 || f.alto < 24);
  ok(fichas.length >= 100 && pequenas.length === 0,
     `en la Auditoría, las ${fichas.length} fichas de sus cinco documentos miden 24 × 24 como poco`
     + (pequenas.length ? `; no: ${[...new Set(pequenas.map((f) => `«${f.texto}» de ${f.documento}, de ${Math.round(f.ancho)} × ${Math.round(f.alto)}`))].slice(0, 6).join(', ')}` : ''));
  const dos = fichas.filter((f) => /^\d{2}$/.test(f.texto)).map((f) => f.cifras);
  const holgura = dos.length ? Math.max(...dos) - Math.min(...dos) : Infinity;
  ok(dos.length >= 20 && holgura < 0.2,
     `  y sus cifras son tabulares: lo escrito en las ${dos.length} de dos cifras mide lo mismo (de ${Math.min(...dos).toFixed(1)} a ${Math.max(...dos).toFixed(1)} px)`);
  const torcidas = fichas.filter((f) => !f.forma);
  const clases = [...new Set(fichas.map((f) => f.clase))];
  ok(clases.length === 4 && torcidas.length === 0,
     `  la de una persona, en círculo, y las de ${clases.filter((c) => c !== 'persona').map((c) => c === 'contribucion' ? 'contribución' : c).join(', ')}, en cuadrado redondeado`
     + (torcidas.length ? `; no: ${[...new Set(torcidas.map((f) => `«${f.texto}» (${f.clase}) de ${f.documento}`))].slice(0, 6).join(', ')}` : ''));
  const modos = Object.groupBy(fichas, (f) => f.modo);
  const fuera = fichas.filter((f) => !f.estado);
  ok(['neutra', 'enlazada', 'propia'].every((m) => modos[m]?.length) && fuera.length === 0,
     `  y cada una, con su estado: ${modos.neutra?.length ?? 0} neutras, hundidas; ${modos.enlazada?.length ?? 0} que se pulsan, con contorno y la cifra en el acento; y ${modos.propia?.length ?? 0} de quien mira, macizas en el acento`
     + (fuera.length ? `; no: ${[...new Set(fuera.map((f) => `«${f.texto}» (${f.modo}) de ${f.documento}`))].slice(0, 6).join(', ')}` : ''));
}

// Lo neutro, un paso más hondo que lo que tiene detrás. La ficha de un número
// que solo se lee, la chapa de un dato y la pista de una barra no llevan borde:
// su caja es su fondo, hundido sobre la página o la superficie. Sobre lo
// hundido se fundirían con él y perderían la caja, y con ella su forma, que es
// su clase (círculo la persona, cuadrado lo demás) o, en la barra, hasta dónde
// llega. Pasaría con:
//   - «Lo asignas tú» en la cadena de confianza de Permisos;
//   - el marcador de la sala de la portada, en el oscuro;
//   - en el claro, cada ficha neutra de una fila mientras el puntero la realza,
//     que es del gris de lo hundido.
// Allí van un paso más hondas (`fondo-neutro`, styles.css). Se mide la
// diferencia de color en OKLab entre su fondo y el de detrás, compuestos: en lo
// más tenue que hay, una ficha hundida sobre la página, es de 0,027; a partir
// de 0,02 se distingue. Y se mide su letra sobre su propio fondo, a 4,5:1, y a
// 7:1 con más contraste: sobre lo hondo, que en el oscuro es slate-700, la letra
// suave daría 3,9:1. Se mira en los dos temas, con lo plegado abierto y con el
// puntero sobre la fila.
console.log('\n— Lo neutro se distingue de lo que tiene detrás, y su letra se lee —');
{
  const neutras = conColores(({ rgba, razon, sobre, fondoDe, lineal }, marcadas) => {
    // De sRGB a OKLab (Björn Ottosson).
    const oklab = ([r, v, a]) => {
      const [R, G, B] = [lineal(r), lineal(v), lineal(a)];
      const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
      const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
      const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
      return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
        0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
    };
    const cajas = [...document.querySelectorAll(marcadas ? '[data-bajo-el-puntero]' : '.ficha-neutra, .chapa-neutra, .fondo-neutro')]
      .filter((e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && e.getClientRects().length);
    return cajas.map((e) => {
      const s = getComputedStyle(e), fondo = fondoDe(e.parentElement), propio = sobre(rgba(s.backgroundColor), fondo);
      const [p, f] = [oklab(propio), oklab(fondo)];
      return { letra: e.matches('.fondo-neutro') ? Infinity : razon(rgba(s.color), propio), clase: e.matches('.chapa-neutra') ? 'chapa' : e.matches('.ficha-neutra') ? 'ficha' : 'pista',
        texto: e.matches('.fondo-neutro') ? `la pista de ${e.previousElementSibling?.innerText.trim() || 'una barra'}` : e.innerText.trim().replace(/\s+/g, ' ').slice(0, 24),
        diferencia: Math.hypot(p[0] - f[0], p[1] - f[1], p[2] - f[2]), hundida: Math.abs(oklab(fondo)[0] - oklab(rgba(getComputedStyle(document.documentElement).getPropertyValue('--color-superficie-hundida')))[0]) < 0.002 };
    });
  });
  const casos = [
    [null, null, ['']],
    ['Participante', 'Votación', ['votar', 'auditoria#comparaciones']],
    ['Participante', 'Clasificación', ['panel', 'auditoria#participantes', 'auditoria#comparaciones', 'auditoria#referentes', 'auditoria#administracion']],
    ['Gestor', 'Verificación', ['verificacion']],
    ['Anfitrión', 'Registro', ['panel-anfitrion', 'permisos']],
    ['Técnico', null, ['espacios']],
    ['Propietario', null, ['servicio', 'permisos']]
  ];
  const lista = (malas) => malas.length ? `; no: ${malas.slice(0, 4).join('; ')}${malas.length > 4 ? ` y ${malas.length - 4} más` : ''}` : '';
  let detector = null;
  for (const tema of ['claro', 'oscuro']) {
    // Lo visto en reposo y bajo el puntero, con su letra también con más
    // contraste.
    const enReposo = [], bajoElPuntero = [];
    const mirar = async (page, donde, marcadas) => {
      const vistas = await page.evaluate(neutras, marcadas);
      await page.emulateMedia({ contrast: 'more' }); await transicionesAcabadas(page);
      const conMas = await page.evaluate(neutras, marcadas);
      await page.emulateMedia({ contrast: null }); await transicionesAcabadas(page);
      (marcadas ? bajoElPuntero : enReposo).push(...vistas.map((v, i) => ({ ...v, conMas: conMas[i].letra, quien: `«${v.texto}» (${v.clase}) en ${donde}${marcadas ? ', bajo el puntero' : ''}` })));
    };
    for (const [rol, fase, rutas] of casos) {
      const page = await sesionDe(rol, fase, { etiqueta: `neutras, ${tema}` });
      if (tema === 'oscuro') await temaDeLaCasa(page, 'oscuro');
      for (const r of rutas) {
        await page.goto(URL + '/#/' + r); await quieto(page);
        await abrirLoPlegado(page);
        await page.mouse.move(1, 1); await dosFotogramas(page); await transicionesAcabadas(page);
        await mirar(page, r || 'portada', false);
        // Bajo el puntero, con su fila realzada: la primera ficha y la primera
        // chapa neutras de cada tabla.
        const enFilas = await page.evaluate(() => [...document.querySelectorAll('table')].flatMap((t) => ['.ficha-neutra', '.chapa-neutra'].map((c) => t.querySelector('tr.fila-cuerpo ' + c)))
          .filter((e) => e?.checkVisibility()).map((e, i) => { e.dataset.neutraBajoPuntero = String(i); return i; }));
        for (const i of enFilas) {
          const caja = page.locator(`[data-neutra-bajo-puntero="${i}"]`);
          await caja.scrollIntoViewIfNeeded(); await caja.hover();
          await caja.evaluate((e) => e.setAttribute('data-bajo-el-puntero', '')); await dosFotogramas(page); await transicionesAcabadas(page);
          await mirar(page, r || 'portada', true);
          await caja.evaluate((e) => e.removeAttribute('data-bajo-el-puntero'));
        }
      }
      // Que el detector ve una caja fundida: las fichas del libro, sin su fondo.
      if (tema === 'claro' && rol === 'Participante' && fase === 'Clasificación') {
        await page.goto(URL + '/#/auditoria#comparaciones'); await quieto(page);
        await page.evaluate(() => { for (const f of document.querySelectorAll('main .ficha-neutra')) f.style.setProperty('background-color', 'transparent', 'important'); });
        await transicionesAcabadas(page);
        detector = (await page.evaluate(neutras, false)).filter((c) => c.diferencia < 0.02).length;
      }
      await page.close();
    }
    const [fichas, chapas, pistas] = ['ficha', 'chapa', 'pista'].map((c) => enReposo.filter((v) => v.clase === c).length), hundidas = enReposo.filter((v) => v.hundida).length;
    const fundidas = (vs) => vs.filter((v) => v.diferencia < 0.02).map((v) => `${v.quien}, a ${v.diferencia.toFixed(3)}${v.hundida ? ' sobre lo hundido' : ''}`);
    const menor = (vs, k) => Math.min(...vs.map((v) => v[k]));
    ok(fichas >= 300 && chapas >= 10 && pistas >= 6 && hundidas >= 5 && fundidas(enReposo).length === 0,
       `en el tema ${tema}, las ${fichas} fichas, las ${chapas} chapas y las ${pistas} pistas de barra neutras se distinguen de lo que tienen detrás, ${hundidas} sobre lo hundido (la que menos, a ${menor(enReposo, 'diferencia').toFixed(3)})${lista(fundidas(enReposo))}`);
    ok(bajoElPuntero.length >= 8 && fundidas(bajoElPuntero).length === 0,
       `  y ${bajoElPuntero.length} que van en una fila, también bajo el puntero, con la fila realzada (la que menos, a ${menor(bajoElPuntero, 'diferencia').toFixed(3)})${lista(fundidas(bajoElPuntero))}`);
    const todas = [...enReposo, ...bajoElPuntero], cortas = todas.filter((v) => v.letra < 4.5 || v.conMas < 7);
    ok(bajoElPuntero.some((v) => v.clase === 'chapa') && cortas.length === 0,
       `  y su letra se lee, a ${menor(todas, 'letra').toFixed(2)}:1 como poco, de 4,5, y a ${menor(todas, 'conMas').toFixed(2)}:1 con más contraste, de 7`
       + lista(cortas.map((v) => `${v.quien}, a ${v.letra.toFixed(2)}:1 y ${v.conMas.toFixed(2)}:1`)));
  }
  ok(detector >= 20, `y el detector ve fundidas las ${detector} fichas del libro si pierden su fondo`);
}

// La chapa de un estado (styles.css): el color es el estado, también el del
// peligro, que se provoca con un comicio inviable; puesta, se rellena de su
// color. Y además del color (WCAG 1.4.1), la que está en curso lleva un punto,
// la cerrada su marca de hecho y la de por venir va hueca (chapa.directive.ts):
// la cerrada y un dato son del mismo gris, y solo la marca las separa. Las
// marcas, sin contenido, no se oyen. El número de un paso lleva 1 px de borde,
// que es todo lo que tiene el de contorno.
console.log('\n— Cada chapa, del color de su estado y con su marca, y rellena si está puesta; el número de un paso, con su borde —');
{
  // Fondo, letra y borde de cada estado, suelta y puesta; `null`, sin pintar.
  // La neutra suelta, sobre lo hundido, un paso más honda (`--neutra`).
  const ESTADOS = {
    acento: [['--color-info-fondo', '--color-acento', '--color-info-borde'], ['--color-acento', '--color-sobre-acento', '--color-acento']],
    exito: [['--color-exito-fondo', '--color-exito', '--color-exito-borde'], ['--color-exito', '--color-sobre-primario', '--color-exito']],
    aviso: [['--color-aviso-fondo', '--color-aviso', '--color-aviso-borde'], ['--color-aviso', '--color-sobre-primario', '--color-aviso']],
    peligro: [['--color-peligro-fondo', '--color-peligro', '--color-peligro-borde']],
    neutra: [['--color-superficie-hundida', '--color-texto-suave', null], ['--color-texto-suave', '--color-superficie', '--color-texto-suave']],
    contorno: [[null, '--color-texto-suave', '--color-borde-control']]
  };
  const vistas = [], oidas = [];
  const mirar = async (page, donde) => {
    await page.mouse.move(1, 1); await transicionesAcabadas(page);
    vistas.push(...await page.evaluate(conColores(({ rgb, token }, [estados, d]) =>
      [...document.querySelectorAll('.chapa, .numero-de-paso')].filter((e) => e.checkVisibility()).map((e) => {
        const estado = Object.keys(estados).find((k) => e.classList.contains('chapa-' + k));
        const puesta = e.getAttribute('aria-pressed') === 'true', paso = e.classList.contains('numero-de-paso');
        const st = getComputedStyle(e), antes = getComputedStyle(e, '::before'), visto = [rgb(st.backgroundColor), rgb(st.color), rgb(st.borderTopColor)];
        // Lo que tiene detrás: el primer fondo pintado de sus antepasados.
        let detras = null;
        for (let x = e.parentElement; x && detras === null; x = x.parentElement) { const c = rgb(getComputedStyle(x).backgroundColor); if (!c.endsWith(',0')) detras = c; }
        const honda = estado === 'neutra' && !puesta && detras === token('--color-superficie-hundida');
        const terna = estados[estado]?.[puesta ? 1 : 0]?.map((t, i) => honda && i === 0 ? '--color-superficie-honda' : t);
        // Sin color propio, el borde del número de un paso es el de su letra.
        const bien = !!terna && terna.every((t, i) => t === null ? visto[i].endsWith(',0') || (paso && i === 2) : visto[i] === token(t));
        return { donde: d, tipo: e.dataset.chapa, texto: e.textContent.trim().replace(/\s+/g, ' '), estado, puesta, paso, bien, honda, visto: visto.join(' / '),
                 borde: st.borderTopStyle === 'solid' ? parseFloat(st.borderTopWidth) : 0,
                 marca: antes.content === 'none' ? null : { muda: antes.content === '""', medida: `${Math.round(parseFloat(antes.width))} × ${Math.round(parseFloat(antes.height))}`, dibujo: antes.maskImage !== 'none' } };
      })), [ESTADOS, donde]));
    // Lo que se oye de las que llevan marca: su texto, sin más.
    for (const m of (await page.locator('.chapa-viva, .chapa-hecha').filter({ visible: true }).all()).slice(0, 3)) {
      oidas.push({ donde, texto: (await m.textContent()).trim().replace(/\s+/g, ' '),
                   oido: (await m.ariaSnapshot()).replace(/^- text: /, '').replace(/^"|"$/g, '').trim() });
    }
  };

  const acceso = await nuevaSesion({ etiqueta: 'chapas' });
  await mirar(acceso, 'el acceso');
  await acceso.close();
  for (const [rol, fase, rutas] of [['Participante', 'Clasificación', ['/#/auditoria#participantes']], ['Participante', 'Votación', ['/#/panel']], ['Participante', 'Registro', ['/#/panel']],
    ['Anfitrión', 'Votación', ['/#/panel-anfitrion', '/#/permisos']]]) {
    const page = await ir(rol, fase, null, { etiqueta: 'chapas' });
    for (const ruta of rutas) {
      await page.goto(URL + ruta); await quieto(page);
      if (ruta === '/#/permisos') await page.locator('.desplegable', { hasText: '¿Quién nombra a quién?' }).first().click();
      await mirar(page, `${ruta.slice(3)} de ${rol} en ${fase}`);
    }
    await page.close();
  }
  // La Verificación del Gestor: cada filtro, puesto y quitado; y el de las
  // declinadas, tras declinar una.
  const gestor = await ir('Gestor', 'Votación', '/#/verificacion', { etiqueta: 'chapas' });
  await mirar(gestor, 'la Verificación');
  await gestor.locator('[data-paso="declinar"]').first().click(); await asentado(gestor, 200);
  await gestor.keyboard.type('Prueba de las chapas'); await gestor.keyboard.press('Enter'); await quieto(gestor);
  const filtros = gestor.locator('button.chapa, a.chapa');
  for (let i = 0; i < await filtros.count(); i++) {
    const nombre = (await filtros.nth(i).textContent()).trim();
    await gestor.locator('button.chapa, a.chapa', { hasText: nombre }).click(); await quieto(gestor);
    await mirar(gestor, `la Verificación, con «${nombre}» puesto`);
    await gestor.locator('button.chapa, a.chapa', { hasText: nombre }).click(); await quieto(gestor);
  }
  await llegaUnMensaje(gestor);
  await gestor.goto(URL + '/#/comunicacion'); await quieto(gestor);
  await mirar(gestor, 'la Comunicación, con un mensaje sin leer');
  await gestor.close();
  // El peligro: un comicio con dos contribuciones y sin votos no llega a
  // votarse.
  const tecnico = await ir('Técnico', null, null, { etiqueta: 'chapas' });
  await svc(tecnico, (s) => {
    const congelado = s.comiciosDelServicio().find((e) => ['Votación', 'Clasificación'].includes(s.faseDe(e.id)));
    s.visitarComicio(congelado.id, 'Revisión de soporte');
    s.enComicio(s.comicioActivo(), _c => ({ ..._c, contribuciones: _c.contribuciones.slice(0, 2), libro: [] }));
  });
  for (const ruta of ['/#/panel-tecnico', '/#/espacios']) {
    await tecnico.goto(URL + ruta); await quieto(tecnico);
    await mirar(tecnico, `${ruta.slice(3)} del Técnico`);
  }
  await tecnico.close();

  const NOMBRES = { acento: 'acento', exito: 'éxito', aviso: 'aviso', peligro: 'peligro', neutra: 'neutra', contorno: 'contorno' };
  const chapas = vistas.filter((v) => !v.paso);
  const malas = vistas.filter((v) => !v.bien);
  const sueltas = [...new Set(chapas.filter((v) => !v.puesta).map((v) => v.estado))];
  const hondas = chapas.filter((v) => v.honda).length;
  ok(sueltas.length === 6 && hondas >= 1 && malas.length === 0,
     `las ${vistas.length} chapas y números de paso de ${new Set(vistas.map((v) => v.donde.replace(/, con «.*» puesto$/, ''))).size} pantallas van del color de su estado: ${Object.keys(ESTADOS).map((k) => `${NOMBRES[k]}, ${chapas.filter((v) => v.estado === k && !v.puesta).length}${k === 'neutra' ? ` (${hondas} sobre lo hundido, un paso más honda)` : ''}`).join('; ')}`
     + (malas.length ? `; no: ${[...new Set(malas.map((v) => `«${v.texto}» (${v.estado}${v.puesta ? ', puesta' : ''}) en ${v.donde}: ${v.visto}`))].slice(0, 6).join('; ')}` : ''));
  const puestas = [...new Set(chapas.filter((v) => v.puesta).map((v) => `«${v.texto}» (${NOMBRES[v.estado]})`))];
  const rellenas = [...new Set(chapas.filter((v) => v.puesta).map((v) => v.estado))];
  ok(rellenas.length === 4 && chapas.filter((v) => v.puesta).every((v) => v.bien),
     `  y puestas, se rellenan de su color: ${puestas.join(', ')}`);
  const pasos = vistas.filter((v) => v.paso);
  const sinBorde = pasos.filter((v) => v.borde !== 1);
  ok(pasos.length >= 9 && pasos.some((v) => v.estado === 'contorno') && sinBorde.length === 0,
     `los ${pasos.length} números de paso del acceso, del cotejo y de la cadena de confianza llevan 1 px de borde`
     + (sinBorde.length ? `; no: ${sinBorde.map((v) => `«${v.texto}» en ${v.donde}`).join(', ')}` : ''));
  // Las de un tipo, y cómo se dicen.
  const de = (tipo, donde = '') => chapas.filter((v) => v.tipo === tipo && v.donde.includes(donde)), dichasDe = (vs) => [...new Set(vs.map((v) => `«${v.texto}»`))].join(', ');
  const enCurso = de('en-curso'), hechas = de('cerrada'), datos = de('dato');
  ok(enCurso.length > 0 && enCurso.every((v) => v.marca && !v.marca.dibujo) && hechas.some((v) => v.texto === 'Cerrada') && hechas.every((v) => v.marca?.dibujo && v.marca.medida === '12 × 12')
     && datos.length > 0 && datos.every((v) => !v.marca && v.estado === hechas[0].estado),
     `las que están en curso (${dichasDe(enCurso)}) llevan su punto; las cerradas (${dichasDe(hechas)}), su marca de hecho, de 12 px; y los datos, del mismo gris (${dichasDe(datos)}), ninguna`);
  const porVenir = de('por-venir', 'panel de Participante en Registro'), nuevas = de('nuevo');
  ok(porVenir.length >= 2 && porVenir.every((v) => /^Se abrirá el /.test(v.texto) && v.estado === 'contorno' && v.borde >= 1 && !v.marca),
     `  las de por venir, huecas, con su contorno: ${dichasDe(porVenir)}`);
  ok(nuevas.length === 2 && nuevas.every((v) => v.estado === 'acento'), `  y las de un mensaje sin leer, en el acento, como lo actual: ${dichasDe(nuevas)}`);
  const conMarca = vistas.filter((v) => v.marca !== null), habladas = conMarca.filter((v) => !v.marca.muda);
  const dichas = oidas.filter((o) => o.oido !== o.texto);
  ok(conMarca.length >= 5 && habladas.length === 0 && oidas.length >= 3 && dichas.length === 0,
     `las marcas de lo vivo y lo hecho no tienen contenido, y el lector oye la chapa sin ellas: ${[...new Set(oidas.map((o) => `«${o.oido}»`))].join(', ')}`
     + (dichas.length ? `; no: ${dichas.map((o) => `«${o.oido}», de «${o.texto}»`).join(', ')}` : ''));
}

await fin();
