// Los listados largos se pintan por tramos, lo que no se ve se encuentra y al
// bajar por ellos no se pierde qué dice cada columna.
//
// Pintar entera una lista de un par de miles de personas cuesta segundos.
// Permisos, el censo publicado y las contribuciones enseñan cien filas y un
// botón para las siguientes; el buscador encuentra a quien cae fuera, y la
// descarga sigue entera. Permisos llega en dos pasadas, veinte filas y el
// resto, para responder antes al toque; con «atrás» llega entera, para volver a
// su sitio. Una búsqueda nueva vuelve al primer tramo, y un espacio de más no
// es otra búsqueda. El latido de cada segundo no rehace ninguna derivada del
// servicio que no cambie.
//
// La fila de los rótulos se queda bajo la barra, y lo enfocado no queda
// tapado. Se va con la página donde la tabla no cabe o va en fichas, cuando
// falta alto y al imprimir.
//
// La DEMO no tiene una casa tan grande: se infla en memoria la del comicio en
// Clasificación.
import { URL, svc, abrirNavegador, quieto, hasta, volverAEntrar, ESPACIADO } from './comun.mjs';

const { ok, ir, fin } = await abrirNavegador({ width: 1400, height: 1000 });

const TRAMO = 100;
const inflar = (page) => svc(page, (s) => {
  const nuevas = Array.from({ length: 230 }, (_, i) =>
    ({ id: 100000 + i, nombre: 'Persona Añadida ' + String(i).padStart(3, '0'), vinculo: 'Sección ' + (i % 10 + 1),
       rol: 'Participante', alta: { estado: 'VERIFICADA', cotejadaPor: 'Tomás Vela', activada: Date.UTC(2026, 8, 1, 10) } }));
  s.enCasa(s.casaActiva(), _c => ({ ..._c, miembros: [..._c.miembros, ...nuevas] }));
  const id = s.comicioActivo();
  const desde = Date.now() - 86_400_000 * 10;
  // Con el censo y la lista inflados, las dos fronteras del comicio se escriben
  // otra vez, como si hubiera abierto su Votación y concluido así.
  s.enComicio(id, _c => ({ ..._c, congelacion: null, cierre: null, contribuciones: [..._c.contribuciones, ...nuevas.filter((_, i) => i % 2 === 0).map((p, i) =>
    ({ id: String(900000 + i), firmada: desde + i * 1000, estado: 'vigente', firmante: p.nombre, texto: 'Contribución añadida número ' + i + ', para llenar la lista.' }))] }));
  s.alDia();
  return { casa: s.censoDeLaCasa().length, censo: s.participantes().length, pubs: s._contribucionesNumeradas().length, fase: s.fase() };
});

// Cuántas filas de cuerpo pinta una tabla, y esperar a que pinte tantas.
const filas = (page, tabla) => page.locator(`${tabla} tbody tr.fila-cuerpo`).count();
const hastaFilas = (page, tabla, n) => hasta(page, ([t, n]) => document.querySelectorAll(`${t} tbody tr.fila-cuerpo`).length === n, [tabla, n]);
const recuento = (page, campo) => page.locator(`#${campo}-resultado`).innerText();
// Lo que dice un botón, sin mayúsculas: `innerText` las devuelve como se pintan.
const dice = (texto, frase) => texto.replace(/\s+/g, ' ').toLowerCase().includes(frase.toLowerCase());
// La fila que tiene el foco, por su posición entre las de su tabla.
const filaConFoco = (page, tabla) => page.evaluate((t) =>
  [...document.querySelectorAll(`${t} tbody tr.fila-cuerpo`)].indexOf(document.activeElement), tabla);

const page = await ir('Anfitrión', 'Clasificación');
const base = await inflar(page);
ok(base.fase === 'Clasificación' && base.casa > 2 * TRAMO && base.censo > 2 * TRAMO && base.pubs > TRAMO,
   `la casa inflada tiene ${base.casa} personas, ${base.censo} en el censo del comicio y ${base.pubs} contribuciones`);

console.log('\n— Permisos: cien de entrada, y el resto a un botón —');
{
  await page.goto(URL + '/#/permisos'); await quieto(page);
  // Los responsables van enteros en su tabla; los participantes, por tramos en
  // la suya.
  const T = 'app-permisos [data-participantes]', R = 'app-permisos [data-responsables]';
  const responsables = await svc(page, (s) => s.censoDeLaCasa().filter((u) => u.cuenta.rol !== 'Participante').length);
  const participantes = base.casa - responsables;
  ok(responsables > 0 && await filas(page, R) === responsables, `los ${responsables} responsables van enteros, en su tabla`);
  ok(await filas(page, T) === TRAMO, `de ${participantes} participantes, la sala pinta ${TRAMO}`);
  ok(await recuento(page, 'buscar-permisos') === `Se ven ${TRAMO + responsables} de ${base.casa} cuentas de la casa, y el resto sale con «Mostrar más».`,
     'y el renglón del buscador dice cuántas se ven y de cuántas');
  const mas = page.locator('[data-ver-mas-permisos]');
  ok(dice(await mas.innerText(), `van ${TRAMO} de ${participantes}`), 'el botón dice cuántas van de cuántas');
  const ultima = await page.locator(`${T} tbody tr.fila-cuerpo`).nth(TRAMO - 1).getAttribute('data-fila');
  await mas.press('Enter'); await hastaFilas(page, T, 2 * TRAMO);
  ok(await filas(page, T) === 2 * TRAMO, 'pulsarlo trae el tramo siguiente');
  ok(await page.evaluate((u) => document.activeElement?.matches('tr.fila-cuerpo')
       && document.activeElement.previousElementSibling?.getAttribute('data-fila') === u, ultima),
     'y el foco pasa a la primera fila nueva, justo debajo de la última que se veía');
  await mas.click(); await hastaFilas(page, T, participantes);
  ok(await filas(page, T) === participantes && await mas.count() === 0, 'hasta pintarlas todas, y entonces el botón se va');
  ok(await recuento(page, 'buscar-permisos') === `Se ven ${base.casa} de ${base.casa} cuentas de la casa.`,
     'y el renglón ya no remite a «Mostrar más»');

  // Buscar es otra lista: empieza por su primer tramo.
  await page.locator('#buscar-permisos').fill('Añadida'); await hastaFilas(page, T, TRAMO);
  ok(await filas(page, T) === TRAMO && /^Responden 230 de /.test(await recuento(page, 'buscar-permisos')),
     'buscar vuelve a empezar por el primer tramo, contando todas las que responden');
  await page.locator('#buscar-permisos').fill('Añadida 229'); await hastaFilas(page, T, 1);
  ok(await page.locator(`${T} tbody tr.fila-cuerpo[data-fila$="|Persona Añadida 229"]`).count() === 1,
     'y encuentra a quien caía fuera de los tramos pintados');
  ok(await page.locator(`${T} tbody tr.fila-cuerpo`).first().locator('select').count() === 1,
     'con su selector, para darle un rol');

  // Un espacio de más no es otra búsqueda: el tramo se queda. Y mirar un rol
  // sí es otra lista.
  await page.locator('#buscar-permisos').fill(''); await hastaFilas(page, T, TRAMO);
  await mas.click(); await hastaFilas(page, T, 2 * TRAMO);
  await page.locator('#buscar-permisos').fill(' '); await quieto(page);
  ok(await filas(page, T) === 2 * TRAMO, 'un espacio en el buscador no es otra búsqueda: siguen los dos tramos');
  await page.getByRole('button', { name: /^Participantes/ }).click(); await hastaFilas(page, T, TRAMO);
  ok(await filas(page, T) === TRAMO, 'mirar solo un rol vuelve a empezar por el primer tramo');
}

console.log('\n— Permisos llega en dos pasadas, y con «atrás», entera —');
{
  // Lo pintado en cada fotograma, leído al empezar el siguiente: las filas de
  // los participantes y si estaba «Mostrar más».
  const pasadas = async (accion) => {
    await page.evaluate(() => {
      const vistas = (window.__pasadas = []);
      window.__seguir = true;
      const mirar = () => {
        const n = document.querySelectorAll('app-permisos [data-participantes] tbody tr.fila-cuerpo').length;
        const mas = !!document.querySelector('app-permisos [data-ver-mas-permisos]');
        if (n && (vistas.at(-1)?.n !== n || vistas.at(-1)?.mas !== mas)) vistas.push({ n, mas });
        if (window.__seguir) requestAnimationFrame(mirar);
      };
      requestAnimationFrame(mirar);
    });
    await accion(); await quieto(page);
    return page.evaluate(() => { window.__seguir = false; return window.__pasadas; });
  };
  const T = 'app-permisos [data-participantes]';
  await page.goto(URL + '/#/panel-anfitrion'); await quieto(page);
  const llegada = await pasadas(() => page.getByRole('link', { name: 'Administra los permisos' }).click());
  ok(llegada.length === 2 && llegada[0].n === 20 && !llegada[0].mas && llegada[1].n === TRAMO && llegada[1].mas,
     `al llegar con un toque, el primer fotograma pinta veinte participantes, sin «Mostrar más», y el siguiente el tramo con su botón: ${JSON.stringify(llegada)}`);

  const fila = page.locator(`${T} tbody tr.fila-cuerpo`).nth(80);
  await fila.evaluate((f) => f.scrollIntoView({ block: 'center' })); await quieto(page);
  const antes = await fila.evaluate((f) => Math.round(f.getBoundingClientRect().top));
  await page.goto(URL + '/#/panel-anfitrion'); await quieto(page);
  const vuelta = await pasadas(() => page.goBack());
  ok(vuelta.length === 1 && vuelta[0].n === TRAMO && vuelta[0].mas,
     `con «atrás», el tramo entero en el primer fotograma: ${JSON.stringify(vuelta)}`);
  const despues = await fila.evaluate((f) => Math.round(f.getBoundingClientRect().top));
  ok(despues === antes, `y la fila que se miraba, donde estaba (${antes} → ${despues} px)`);
}

console.log('\n— El censo publicado, por tramos, y su descarga entera —');
{
  await page.goto(URL + '/#/auditoria#participantes'); await quieto(page);
  const T = 'app-participantes';
  ok(await filas(page, T) === TRAMO, `de ${base.censo} participantes, el censo pinta ${TRAMO}`);
  ok(await recuento(page, 'buscar-participantes')
       === `Se ven ${TRAMO} de ${base.censo} participantes, y el resto sale con «Mostrar más».`,
     'y lo dice: cuántas se ven y de cuántas');
  const mas = page.locator('[data-ver-mas-censo]');
  ok(dice(await mas.innerText(), `van ${TRAMO} de ${base.censo}`), 'el botón dice cuántas van de cuántas');
  await mas.press('Enter'); await hastaFilas(page, T, 2 * TRAMO);
  ok(await filas(page, T) === 2 * TRAMO && await filaConFoco(page, T) === TRAMO,
     'pulsarlo trae el tramo siguiente, con el foco en su primera fila');
  await page.locator('#buscar-participantes').fill('   '); await quieto(page);
  ok(await filas(page, T) === 2 * TRAMO, 'y escribir solo espacios en el buscador no es otra búsqueda: siguen los dos tramos');

  const fuera = await svc(page, (s) => s.participantes().at(-1));
  const pintadas = await page.locator(`${T} tbody tr.fila-cuerpo`).evaluateAll(t => t.map(e => e.innerText));
  ok(!pintadas.some(t => t.includes(fuera.nombre)), `${fuera.nombre}, el último del censo, no está pintado`);
  const csv = await svc(page, (s) => s.sellado('participantes').csv);
  ok(csv.includes(fuera.nombre) && csv.match(/Persona Añadida/g).length === 230, 'pero sí en el documento que se descarga, con las demás');
  await page.locator('#buscar-participantes').fill('#' + fuera.id); await hastaFilas(page, T, 1);
  ok((await page.locator(`${T} tbody tr.fila-cuerpo`).first().innerText()).includes(fuera.nombre),
     'y el buscador lo encuentra por su número');
  await page.locator('#buscar-participantes').fill(''); await hastaFilas(page, T, TRAMO);
  ok(await filas(page, T) === TRAMO, 'vaciar la búsqueda vuelve al primer tramo');
}

console.log('\n— Las contribuciones, igual —');
{
  await page.goto(URL + '/#/auditoria#contribuciones'); await quieto(page);
  const T = 'app-contribuciones';
  ok(await filas(page, T) === TRAMO, `de ${base.pubs} contribuciones, la lista pinta ${TRAMO}`);
  ok(await recuento(page, 'buscar-contribuciones')
       === `Se ven ${TRAMO} de ${base.pubs} contribuciones, y el resto sale con «Mostrar más».`,
     'y lo dice');
  const mas = page.locator('[data-ver-mas-contribuciones]');
  await mas.press('Enter'); await hastaFilas(page, T, base.pubs);
  ok(await filas(page, T) === base.pubs && await mas.count() === 0 && await filaConFoco(page, T) === TRAMO,
     'el botón trae las que quedan, con el foco en la primera, y se va');
  ok(await recuento(page, 'buscar-contribuciones') === `Se ven ${base.pubs} de ${base.pubs} contribuciones.`,
     'y el renglón ya no remite a «Mostrar más»');
}

console.log('\n— El latido no rehace lo que no cambia —');
{
  // Cada segundo el latido despierta a quien lee el reloj. Si una derivada
  // devuelve un objeto nuevo, arrastra a las que la leen, hasta los documentos
  // enteros con su huella. Se dan dos latidos a mano y se mira qué derivada
  // cambió de valor (su versión).
  const cambian = await svc(page, (s) => {
    const derivadas = Object.keys(s).map(k => {
      const f = s[k], clave = typeof f === 'function' && Object.getOwnPropertySymbols(f).find(x => x.description === 'SIGNAL');
      return clave && 'computation' in f[clave] ? [k, f, f[clave]] : null;
    }).filter(Boolean);
    const versiones = () => derivadas.map(([, f, nodo]) => { try { f(); } catch { /* la que se niega, igual */ } return nodo.version; });
    const antes = versiones();
    s._latido.set(s._latido() + 1000); versiones();
    s._latido.set(s._latido() + 1000);
    const despues = versiones();
    return { cuantas: derivadas.length, cambian: derivadas.filter((_, i) => despues[i] !== antes[i]).map(([k]) => k) };
  });
  ok(cambian.cuantas > 50 && cambian.cambian.length === 0,
     `de las ${cambian.cuantas} derivadas del servicio, ninguna cambia con el latido si no cambia nada más`
     + (cambian.cambian.length ? ` (cambian: ${cambian.cambian.join(', ')})` : ''));
}

console.log('\n— Y al bajar por ellos, los rótulos se quedan a la vista —');
{
  await page.goto(URL + '/#/permisos'); await quieto(page);
  const PERMISOS = 'app-permisos .marco-tabla[data-participantes]', CENSO = 'app-participantes .marco-tabla';
  // Bajar hasta que el marco empiece `cuanto` px por encima de la barra.
  const bajar = (marco, cuanto) => page.evaluate(([m, c]) => window.scrollBy(0, document.querySelector(m).getBoundingClientRect().top
    - (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--alto-barra-aplicacion')) || 0) + c), [marco, cuanto]);
  // Dónde está la fila de los rótulos y qué tapa: cada rótulo va delante de lo
  // que pasa por debajo, también de la columna clavada a la derecha.
  const rotulos = (marco) => page.evaluate((m) => {
    const caja = document.querySelector(m), t = caja.querySelector(':scope > table > thead'), r = t.getBoundingClientRect();
    const filo = getComputedStyle(t, '::after');
    return {
      cabe: caja.hasAttribute('data-cabe'), posicion: getComputedStyle(t).position, recorte: getComputedStyle(caja).overflowX,
      recorteY: getComputedStyle(caja).overflowY,
      barra: parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--alto-barra-aplicacion')) || 0, arriba: r.top,
      delante: [...t.querySelectorAll('th')].every((th) => {
        const c = th.getBoundingClientRect();
        return t.contains(document.elementFromPoint((c.left + c.right) / 2, (c.top + c.bottom) / 2));
      }),
      filo: filo.content !== 'none' && filo.borderBottomStyle === 'solid' && parseFloat(filo.borderBottomWidth) >= 1
    };
  }, marco);
  // Que la medida del carril esté al día: tras cambiar de ancho, el marco
  // vuelve a decir, al fotograma siguiente, si la tabla cabe.
  const medido = (marco) => hasta(page, (m) => {
    const caja = document.querySelector(m);
    return caja.hasAttribute('data-cabe') === (caja.scrollWidth <= caja.clientWidth + 1);
  }, marco);

  await bajar(PERMISOS, 1500);
  const r = await rotulos(PERMISOS);
  ok(r.cabe && Math.abs(r.arriba - r.barra) < 1 && r.delante && r.filo,
     `a media lista, los rótulos de Permisos siguen a la vista: bajo la barra (a ${Math.round(r.arriba)} px; la barra acaba en ${r.barra}), delante de las filas y con su filo`);
  // El marco no recorta con `overflow`, con el que Chrome cuenta como salto
  // (CLS) lo que la página compensa al crecer la tabla encima de la vista.
  // Ni con `clip-path`: el libro va sin caja, con sus esquinas vivas, y no
  // tiene curva de la que la cabecera pueda asomar. Se mira con el puntero:
  // bajo el filete que lo abre, la tabla llega a sus dos esquinas de arriba.
  ok(r.recorte === 'visible' && r.recorteY === 'visible',
     `  y su marco no recorta con \`overflow\`, de lado ni de alto (${r.recorte} y ${r.recorteY})`);
  await bajar(PERMISOS, -100);
  const esquinas = await page.evaluate((m) => {
    const caja = document.querySelector(m), c = caja.getBoundingClientRect(), s = getComputedStyle(caja);
    const dentro = (x, y) => caja.querySelector(':scope > table').contains(document.elementFromPoint(x, y));
    const filete = parseFloat(s.borderTopWidth);
    return { radio: parseFloat(s.borderTopLeftRadius), recorte: s.clipPath, filete,
             dentro: [dentro(c.left + 1, c.top + filete + 1), dentro(c.right - 2, c.top + filete + 1)] };
  }, PERMISOS);
  ok(esquinas.radio === 0 && esquinas.recorte === 'none' && esquinas.filete >= 2 && esquinas.dentro.every(Boolean),
     `  y sus esquinas van vivas, sin curva que recortar: bajo su filete de ${esquinas.filete} px, la cabecera llega a las dos de arriba (${JSON.stringify(esquinas)})`);
  await bajar(PERMISOS, 1500);

  // Tabulador hacia atrás desde una fila visible: cada paso sube una fila, la
  // de arriba bajo los rótulos, y ni el control ni su anillo quedan tapados.
  await page.evaluate((m) => {
    const caja = document.querySelector(m), abajo = caja.querySelector('thead').getBoundingClientRect().bottom;
    [...caja.querySelectorAll('tbody select')].find((e) => e.getBoundingClientRect().top > abajo + 100).focus();
  }, PERMISOS);
  const tapados = [];
  let pasos = 0;
  for (; pasos < 6; pasos++) {
    await page.keyboard.press('Shift+Tab');
    const f = await page.evaluate((m) => {
      const abajo = document.querySelector(m).querySelector('thead').getBoundingClientRect().bottom;
      const e = document.activeElement, s = getComputedStyle(e);
      return { dentro: !!e.closest(m + ' tbody'), quien: e.getAttribute('aria-label') || e.tagName,
               sobra: e.getBoundingClientRect().top - parseFloat(s.outlineWidth) - parseFloat(s.outlineOffset) - abajo };
    }, PERMISOS);
    if (!f.dentro) break;
    if (f.sobra < -0.5) tapados.push(`${f.quien} (${f.sobra.toFixed(1)} px)`);
  }
  ok(pasos === 6 && tapados.length === 0,
     `volviendo atrás con el tabulador, ${pasos} pasos por las filas de arriba, ningún control se queda debajo de los rótulos, ni su anillo` + (tapados.length ? ': ' + tapados.join(', ') : ''));

  // Pulsar con el ratón no mueve la página: lo pulsado no lleva anillo. Se
  // suelta sin seguir el enlace: el clic lo recoge antes la ventana.
  await page.goto(URL + '/#/auditoria#participantes'); await quieto(page);
  await bajar(CENSO, 1500);
  const p = await page.evaluate((m) => {
    const caja = document.querySelector(m), abajo = caja.querySelector('thead').getBoundingClientRect().bottom;
    const a = [...caja.querySelectorAll('tbody a')].find((e) => e.getBoundingClientRect().top > abajo + 200);
    const antes = a.getBoundingClientRect();
    window.scrollBy(0, antes.top + antes.height / 2 - abajo);
    const ahora = a.getBoundingClientRect();
    window.__sinSeguir = (e) => { e.preventDefault(); e.stopPropagation(); };
    addEventListener('click', window.__sinSeguir, { capture: true });
    return { x: (ahora.left + ahora.right) / 2, y: (abajo + ahora.bottom) / 2, desde: scrollY, tapado: abajo - ahora.top };
  }, CENSO);
  await page.mouse.move(p.x, p.y); await page.mouse.down();
  const tras = await page.evaluate(() => ({ y: scrollY, foco: document.activeElement.tagName }));
  await page.mouse.up();
  await page.evaluate(() => removeEventListener('click', window.__sinSeguir, { capture: true }));
  ok(tras.foco === 'A' && tras.y === p.desde,
     `pulsar con el ratón un enlace del censo tapado ${p.tapado.toFixed(1).replace('.', ',')} px no mueve la página (de ${p.desde} a ${tras.y})`);

  // Donde no se clava: en fichas, con el teléfono tumbado (falta alto) y en
  // papel, donde cada hoja repite los suyos.
  await page.goto(URL + '/#/permisos'); await quieto(page);
  for (const [donde, ancho, alto, papel] of [['a 700 px', 700, 1000], ['en un teléfono', 390, 844], ['con el teléfono tumbado', 844, 390], ['en papel', 1400, 1000, true]]) {
    await page.setViewportSize({ width: ancho, height: alto });
    if (papel) await page.emulateMedia({ media: 'print' });
    const alDia = await medido(PERMISOS);
    const c = await rotulos(PERMISOS);
    const ficha = await page.evaluate((m) => getComputedStyle(document.querySelector(m + ' tbody tr')).display !== 'table-row', PERMISOS);
    ok(alDia && c.posicion !== 'sticky' && (ficha || c.recorte !== 'clip') && (ancho !== 700 || ficha),
       `${donde}, los rótulos ${ficha ? 'no se enseñan: va en fichas' : 'se van con la página'} (${c.posicion}, y el marco ${c.recorte})`);
  }
  await page.emulateMedia({ media: 'screen' });
  await page.setViewportSize({ width: 1400, height: 1000 });

  // Donde no cabe, se desplaza de lado: la tabla de Espacios, entre la fila y
  // las fichas, lleva su acción clavada. Los rótulos se van con la página y el
  // marco se desplaza (recortando, no se llegaría a lo oculto). Con el
  // espaciado de fábrica cabe; con el de quien lee (WCAG 1.4.12), que ensancha
  // lo escrito y no el corte de las fichas, a 768 px ya no.
  const tecnico = await ir('Técnico', null, '/#/espacios');
  await tecnico.setViewportSize({ width: 768, height: 1000 });
  await tecnico.addStyleTag({ content: ESPACIADO });
  const TABLA = 'app-espacios .marco-tabla';
  await hasta(tecnico, (m) => { const caja = document.querySelector(m); return caja.hasAttribute('data-cabe') === (caja.scrollWidth <= caja.clientWidth + 1); }, TABLA);
  const f = await tecnico.evaluate((m) => {
    const caja = document.querySelector(m), t = caja.querySelector(':scope > table > thead');
    return { desplaza: caja.scrollWidth > caja.clientWidth + 1, cabe: caja.hasAttribute('data-cabe'), posicion: getComputedStyle(t).position,
             recorte: getComputedStyle(caja).overflowX, fila: getComputedStyle(caja.querySelector('tbody tr')).display };
  }, TABLA);
  ok(f.desplaza && !f.cabe && f.fila === 'table-row' && f.posicion !== 'sticky' && f.recorte === 'auto',
     `a 768 px y con el espaciado de quien lee, la tabla de Espacios no cabe en fila: se desplaza de lado (${f.desplaza}), con el marco en ${f.recorte}, y sus rótulos se van con la página (${f.posicion})`);
  await tecnico.close();
}

console.log('\n— La Dirección: cada casa, con su cabecera aunque otra sea enorme —');
{
  await svc(page, (s) => s.cerrarSesion());
  await volverAEntrar(page, 'Propietario');
  await page.goto(URL + '/#/permisos'); await quieto(page);
  const casas = await svc(page, (s) => {
    const por = new Map();
    for (const f of s.censoDelServicio()) {
      const c = por.get(f.casa) ?? { id: f.casa, organizacion: f.organizacion, n: 0, p: 0 };
      c.n++;
      if (f.cuenta.rol === 'Participante') c.p++;
      por.set(f.casa, c);
    }
    return [...por.values()];
  });
  const grande = casas.find(c => c.p > TRAMO);
  ok(casas.length > 1 && !!grande && casas.filter(c => c.p > TRAMO).length === 1,
     `de ${casas.length} casas, una pasa del tramo: «${grande?.organizacion}», con ${grande?.p} participantes`);
  const cabeceras = await page.locator('tbody tr[data-casa]').evaluateAll(t => t.map(e => ({ id: e.getAttribute('data-casa'), texto: e.innerText })));
  ok(cabeceras.length === casas.length && casas.every(c => cabeceras.some(k => k.id === c.id)),
     'todas tienen su cabecera, también las que vienen detrás de la grande');
  ok(/\b(\d+) personas\b/.test(cabeceras.find(k => k.id === grande.id).texto)
       && cabeceras.find(k => k.id === grande.id).texto.includes(`${grande.n} personas`),
     `y la de la grande la cuenta entera: ${grande.n} personas, aunque pinte ${TRAMO}`);
  // Los responsables, enteros, y de los participantes de cada casa, su primer
  // tramo.
  const pintadas = await page.locator('tbody tr.fila-cuerpo').count();
  const esperadas = casas.reduce((n, c) => n + (c.n - c.p) + Math.min(c.p, TRAMO), 0);
  ok(pintadas === esperadas, `cada casa pinta sus responsables y el primer tramo de sus participantes: ${pintadas} filas, ${esperadas} esperadas`);
  const botones = page.locator('[data-ver-mas-permisos]');
  ok(await botones.count() === 1, 'y solo la grande lleva botón');
  ok(dice(await botones.first().innerText(), `de «${grande.organizacion}» · van ${TRAMO} de ${grande.p}`),
     'que dice de qué casa son las que faltan');
  await botones.first().press('Enter');
  const traidas = esperadas + Math.min(TRAMO, grande.p - TRAMO);
  await hasta(page, (n) => document.querySelectorAll('tbody tr.fila-cuerpo').length === n, traidas);
  const trasPulsar = await page.locator('tbody tr.fila-cuerpo').count();
  const deLaGrande = await page.locator(`tbody tr.fila-cuerpo[data-fila^="${grande.id}|"]`).count();
  ok(trasPulsar === traidas && deLaGrande === (grande.n - grande.p) + Math.min(grande.p, 2 * TRAMO),
     `pulsarlo trae el tramo siguiente de esa casa: ${trasPulsar} filas (${traidas} esperadas), ${deLaGrande} de «${grande.organizacion}»`);
  ok(await page.evaluate(() => document.activeElement?.matches('tr.fila-cuerpo') ?? false)
       && (await page.evaluate(() => document.activeElement.getAttribute('data-fila'))).startsWith(grande.id + '|'),
     '  con el foco en su primera fila nueva');
}

await page.close();

await fin();
