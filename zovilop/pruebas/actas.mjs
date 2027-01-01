// El registro administrativo se consulta por texto, por materia y por actor.
//
// Por texto, porque el afectado va dentro de la frase («¿qué le pasó a
// Lucía?»). La materia la da el tipo de cada acta, y el servicio la sirve con
// ella: se exige que todas las de todas las casas lleguen con una de las cinco.
//
// Por actor, desde cualquier acta: filtrar o deshacer el filtro desde una que
// queda lejos, más allá del primer tramo, la deja a la vista y con el foco.
import { URL, svc, comp, abrirNavegador, quieto, asentado, letraDelNavegador, elegirOpcion, volverAEntrar, cotejarLaSesion, dosFotogramas, ventana, hasta, ESPACIADO, columnaID, filaEnfocada, descripcionDe, COMO_SAFARI } from './comun.mjs';
import { LA_DESCARGA_VA_ENTERA } from '../src/components/ui/rotulos.ts';

const { ok, ir, fin } = await abrirNavegador({ width: 1500, height: 1500 });

// Lo que se consulta, en una sola pestaña de quien gobierna la casa: cada parte
// encuentra el registro recién abierto, sin filtros y por su primer tramo.
const page = await ir('Anfitrión', 'Votación', '/#/auditoria#administracion');
const recienAbierto = async () => {
  await page.goto(URL + '/#/panel-anfitrion'); await quieto(page);
  await page.goto(URL + '/#/auditoria#administracion'); await quieto(page);
};
const laSala = (fn, dato) => comp(page, fn, 'app-administracion', dato);
const materia = (nombre) => page.getByRole('button', { name: new RegExp('^' + nombre, 'i') });
const buscador = page.getByRole('searchbox', { name: 'Buscar en el registro' });
const mostrarMas = page.getByRole('button', { name: /Mostrar más/i });
const elRegistroEntero = page.getByRole('button', { name: /Ver el registro entero/i });
const filas = page.locator('tbody tr.fila-cuerpo');
const elNombreDe = (fila) => fila.locator('td:nth-child(4) button');

console.log('\n— Ningún acta se queda sin materia, en ningún comicio —');
{
  const d = await svc(page, (s) => {
    // Los registros de todos los comicios: el de la sesión, como lo sirve
    // `registro`, y los demás por su identificador (`actasDe`).
    const comicios = Object.keys(s._comicios());
    const todas = comicios.flatMap(id => id === s.comicioActivo() ? s.registro() : s.actasDe(id));
    return { total: todas.length, comicios: comicios.length,
             sueltas: todas.filter(a => !['Censo', 'Roles', 'Comicio', 'Servicio', 'Soporte'].includes(a.materia)).map(a => a.accion) };
  });
  ok(d.total > 0, `${d.total} actas repartidas por ${d.comicios} comicios`);
  ok(d.sueltas.length === 0,
     `todas se sirven con su materia, una de las cinco: ${d.sueltas.length} llegan sin ella${d.sueltas.length ? `, como «${d.sueltas[0]}»` : ''}`);
}

console.log('\n— Las materias que se ofrecen son las que hay, y suman —');
{
  const d = await laSala((c) => ({ tipos: c.tiposDeActa(), total: c.registro().length }));
  ok(d.tipos.length > 0, `materias presentes: ${d.tipos.map(t => t.tipo + ' ' + t.n).join(' · ')}`);
  ok(d.tipos.reduce((n, t) => n + t.n, 0) === d.total, `y sus cuentas suman las ${d.total} actas`);
  ok(!d.tipos.some(t => t.n === 0), 'no se ofrece ninguna materia vacía: un filtro que no filtra es una promesa hueca');
  const t = await page.locator('main').innerText();
  for (const x of d.tipos) ok(new RegExp(x.tipo, 'i').test(t), `«${x.tipo}» se ve en pantalla`);
  const grupo = page.getByRole('group', { name: 'Actas por materia', exact: true });
  ok(await grupo.getByText('Actas por materia', { exact: true }).isVisible() && await grupo.getByRole('button').count() === d.tipos.length,
     'y su rótulo, que da nombre al grupo, dice que lo que cuentan son actas');
}

console.log('\n— Acotar por materia trae lo suyo, y volver a pulsar lo deshace —');
{
  const censo = materia('Censo');
  ok(await censo.getAttribute('aria-pressed') === 'false', 'cada materia dice que no está puesta…');
  await censo.click(); await asentado(page, 700);
  // aria-pressed: el fondo y el recuadro no llegan al lector de pantalla.
  ok(await censo.getAttribute('aria-pressed') === 'true', '…y que lo está, al pulsarla');
  const d = await laSala((c) => {
    const vistas = c.actasFiltradas();
    return {
      n: vistas.length,
      todasDelTipo: vistas.every(a => a.materia === 'Censo'),
      esperadas: c.registro().filter(a => a.materia === 'Censo').length,
      total: c.registro().length
    };
  });
  ok(d.todasDelTipo, `las ${d.n} actas de Censo, y solo esas`);
  ok(d.n === d.esperadas, 'ni una de más ni una de menos');
  ok(d.n < d.total, `de las ${d.total} del registro`);

  console.log('\n— Materia, actor y búsqueda se combinan —');
  await buscador.fill('María González');
  await asentado(page, 800);
  const juntas = await laSala((c) => ({
    n: c.actasFiltradas().length,
    cuadran: c.actasFiltradas().every(a =>
      a.materia === 'Censo' &&
      (a.actor.includes('María González') || a.accion.includes('María González')))
  }));
  ok(juntas.n > 0 && juntas.cuadran, `${juntas.n} actas de Censo que mencionan a María González`);
  // El recuento, que se anuncia al escribir, también lo dice.
  const recuento = await page.locator('#buscar-actas-resultado').innerText();
  ok(new RegExp(`^Responden? ${juntas.n} de \\d+ actas?\\. Horas en UTC: [^.]+\\.$`).test(recuento), `y el recuento lo anuncia: «${recuento}»`);
  await buscador.fill('zzzz'); await asentado(page, 700);
  // Con lo buscado y dónde se buscó: con la materia puesta, entre lo filtrado.
  const ninguna = (await page.locator('main tbody').innerText()).trim();
  ok(ninguna === '«zzzz» no sale entre las actas filtradas.', `y si no hay ninguna, lo dice, con lo buscado y dónde: «${ninguna}»`);

  await buscador.fill(''); await censo.click(); await asentado(page, 600);
  ok(await laSala((c) => c.actasFiltradas().length) === d.total, 'y volver a pulsar la materia devuelve el registro entero');
  const entero = await page.locator('#buscar-actas-resultado').innerText();
  ok(entero.startsWith(`${d.total} actas en el registro.`), `y el recuento, que se anuncia, lo dice: «${entero}»`);
}

console.log('\n— Volver atrás no repone una materia que el registro ya no tiene —');
{
  // Se vuelve como se dejó (`Historial`): la búsqueda, la materia, quién firma
  // y el tramo. Pero con otro comicio activo puede no haber actas de esa
  // materia, y reponerla dejaría el filtro puesto sin su botón, que solo se
  // pinta para las presentes, y la tabla vacía, sin modo de quitarlo. Se
  // fabrica con una visita del Técnico, la única acta de su materia.
  await svc(page, (s) => { s.actaEnLaCasa({ tipo: 'visita', casa: 'la casa', motivo: 'Sin Gestor' }, { firma: 'Bruno Sáez', casa: s.casaActiva() }); });
  await materia('Soporte').click(); await asentado(page, 600);
  const puesta = await laSala((c) => c.tipoActivo());
  await page.goto(URL + '/#/panel-anfitrion'); await quieto(page);
  await svc(page, (s) => { s.enCasa(s.casaActiva(), _c => ({ ..._c, registro: _c.registro.filter((a) => !(a.tipo === 'visita' && a.casa !== undefined)) })); });
  await page.goBack(); await quieto(page);
  const vuelta = await laSala((c) => ({ tipo: c.tipoActivo(), vistas: c.actasFiltradas().length, total: c.registro().length }));
  ok(puesta === 'Soporte' && vuelta.tipo === null && vuelta.total > 0 && vuelta.vistas === vuelta.total,
     `filtrada por «${puesta}», al volver sin actas de esa materia la deja sin poner, con las ${vuelta.vistas} de ${vuelta.total} a la vista`);
}

console.log('\n— Pulsar un actor enseña lo que hizo esa persona —');
{
  await recienAbierto();
  await elNombreDe(filas.first()).click();
  await asentado(page, 700);
  const d = await laSala((c) => {
    const quien = c.filtroActas();
    const vistas = c.actasFiltradas();
    return {
      quien,
      soloSuyas: vistas.every(a => a.actor === quien),
      n: vistas.length,
      esperadas: c.registro().filter(a => a.actor === quien).length
    };
  });
  ok(d.soloSuyas && d.n === d.esperadas, `los ${d.n} actos firmados por ${d.quien}, y solo los suyos`);
  const t = await page.locator('main').innerText();
  ok(new RegExp(`Actos de\\s*${d.quien}`, 'i').test(t.replace(/\n/g, ' ')), 'la barra dice de quién');
  await elRegistroEntero.click(); await asentado(page, 600);
  ok(await laSala((c) => c.filtroActas() === null), 'y se sale de ahí');
  const enfocado = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') || document.activeElement?.getAttribute('role') || document.activeElement?.tagName);
  ok(enfocado === `${d.quien}: ver sus actos`, `con el foco de vuelta donde se pidió, no al principio: «${enfocado}»`);

  // Y volver a pulsar a la misma persona también lo deshace, como la materia.
  const suyo = page.getByRole('button', { name: `${d.quien}: ver sus actos`, exact: true }).first();
  await suyo.click(); await asentado(page, 600);
  const puesto = await laSala((c) => c.filtroActas()), pulsado = await suyo.getAttribute('aria-pressed');
  await suyo.click(); await asentado(page, 600);
  ok(puesto === d.quien && pulsado === 'true' && await laSala((c) => c.filtroActas() === null) && await suyo.getAttribute('aria-pressed') === 'false',
     `y pulsar dos veces a ${d.quien} deja el registro sin filtro, y su nombre dice al oído si está puesto`);

  // Pedido desde una fila de más allá del primer tramo, quitar el filtro trae
  // los tramos que hagan falta para volver a ella.
  await mostrarMas.click(); await asentado(page, 600);
  const lejos = elNombreDe(filas.nth(65));
  const quien = await lejos.getAttribute('aria-label');
  await lejos.click(); await asentado(page, 600);
  await elRegistroEntero.click(); await asentado(page, 600);
  const vuelto = await page.evaluate(() => [document.activeElement?.getAttribute('aria-label'),
    [...document.querySelectorAll('tbody tr.fila-cuerpo')].indexOf(document.activeElement?.closest('tr'))]);
  ok(vuelto[0] === quien && vuelto[1] === 65, `y desde la fila 66, tras «Mostrar más», vuelve a ella: «${vuelto[0]}», fila ${vuelto[1] + 1}`);
  // Con el filtro que repone «atrás» no hay nombre pulsado al que volver: el
  // foco va a la tabla, que se enfoca sin entrar en el orden del tabulador.
  await elNombreDe(filas.first()).click(); await asentado(page, 600);
  await page.goto(URL + '/#/panel-anfitrion'); await quieto(page);
  await page.goBack(); await quieto(page);
  await elRegistroEntero.click(); await asentado(page, 600);
  const tabla = await page.evaluate(() => ({ etiqueta: document.activeElement?.tagName, indice: document.activeElement?.tabIndex }));
  ok(tabla.etiqueta === 'TABLE' && tabla.indice === -1,
     `y sin nombre al que volver, tras «atrás», a la tabla, fuera del orden del tabulador (${tabla.etiqueta}, tabindex ${tabla.indice})`);
}

// El filtro empieza por el primer tramo de lo que queda. El acta pulsada puede
// caer más allá: la que hace sesenta y cinco de quien firma muchas, o la
// sesenta y seis del registro entero al deshacer el filtro con un segundo clic.
// Su fila ha de seguir a la vista, con el foco en el nombre pulsado; si no,
// caería al principio de la página.
//
// Lo enfocado: su nombre, su acta y si está a la vista, entero en la ventana.
// Si no lo pierde, `focus()` no desplaza.
const enFoco = () => page.evaluate(() => {
  const a = document.activeElement, r = a.getBoundingClientRect();
  return { nombre: a === document.body ? 'el cuerpo' : a?.getAttribute('aria-label'), acta: a?.closest('tr')?.dataset['acta'] ?? null,
    vista: r.top >= 0 && r.bottom <= innerHeight, arriba: Math.round(r.top) };
});
const elNombreDelActa = (acta) => page.locator(`tr[data-acta="${acta}"] td:nth-child(4) button`);
const mostrarHasta = async (acta) => {
  for (let i = 0; i < 10 && await elNombreDelActa(acta).count() === 0; i++) { await mostrarMas.click(); await asentado(page, 500); }
};
// Quien más actas firma, y las suyas, por su orden.
const quienMasFirma = await laSala((c) => {
  const [quien, suyas] = [...Map.groupBy(c.registro(), (a) => a.actor)].sort(([, x], [, y]) => y.length - x.length)[0];
  return { quien, actas: suyas.map((a) => String(a.n)) };
});

console.log('\n— Filtrar o deshacer desde un acta lejana deja su fila a la vista y con el foco —');
{
  await recienAbierto();
  const { quien, actas } = quienMasFirma;
  await mostrarHasta(actas[64]);
  await elNombreDelActa(actas[64]).click(); await asentado(page, 700);
  const f = await enFoco();
  ok(f.nombre === `${quien}: ver sus actos` && f.acta === actas[64] && f.vista,
     `filtrar desde la que hace 65 de las ${actas.length} actas de ${quien} la deja a la vista (a ${f.arriba} px), con el foco en su nombre (${f.nombre}, acta ${f.acta})`);
}
{
  // También donde el nombre pulsado no toma el foco, como en Safari: con dos
  // actas, la página encoge, y la vista acabaría por debajo de ellas.
  await recienAbierto(); await page.evaluate(COMO_SAFARI);
  const acta = await filas.nth(59).getAttribute('data-acta');
  await elNombreDelActa(acta).click(); await asentado(page, 700);
  const f = await enFoco(), quedan = await filas.count();
  await elRegistroEntero.click(); await asentado(page, 700);
  const g = await enFoco();
  ok(f.acta === acta && f.vista && g.acta === acta && g.vista,
     `y como en Safari, donde el nombre pulsado no toma el foco, su fila se ve entre las ${quedan} que quedan (a ${f.arriba} px) y al volver al registro entero (a ${g.arriba} px)`);
  await page.reload(); await quieto(page);
}
{
  // Deshacer con un segundo clic desde la fila sesenta y seis del registro entero.
  await recienAbierto();
  await mostrarMas.click(); await asentado(page, 600);
  const lejos = filas.nth(65);
  const acta = await lejos.getAttribute('data-acta');
  const nombre = await elNombreDe(lejos).getAttribute('aria-label');
  for (const _ of ['filtrar', 'deshacer']) { await elNombreDelActa(acta).click(); await asentado(page, 700); }
  const f = await enFoco();
  ok(await laSala((c) => c.filtroActas() === null) && f.nombre === nombre && f.acta === acta && f.vista,
     `deshacerlo con un segundo clic desde la fila 66 la deja a la vista (a ${f.arriba} px), entre ${await filas.count()}, con el foco en «${f.nombre}»`);
}

{
  // Y al deshacerlo desde la última acta de quien más firma, las columnas no se
  // mueven de lado mientras suben los tramos de encima, uno por fotograma: cada
  // cabecera lleva debajo, sin verse, lo más ancho de su columna (`medidas`).
  // Sin ello se correrían hasta 140 px a cada tramo, y el navegador lo contaría
  // como salto (CLS): aquí, pasado el medio segundo del gesto, ya no lo excusa.
  // Desde que asoma el tramo del acta, sin contar la respuesta al gesto.
  await recienAbierto();
  const { quien, actas } = quienMasFirma;
  await laSala((c, quien) => c.filtrarPorActor(quien), quien);
  await asentado(page, 400);
  await mostrarHasta(actas.at(-1));
  await elNombreDelActa(actas.at(-1)).focus();
  const filtradas = await filas.count();
  await page.evaluate(() => {
    window.__marcos = []; window.__saltos = [];
    new PerformanceObserver((l) => { for (const e of l.getEntries()) {
      if (e.sources.some((f) => (f.node?.nodeType === 1 ? f.node : f.node?.parentElement)?.closest('app-administracion tbody'))) window.__saltos.push({ t: e.startTime, valor: e.value.toFixed(3) });
    } }).observe({ type: 'layout-shift' });
    const mirar = () => {
      const tabla = document.querySelector('app-administracion table');
      // La pestaña sale de la sala antes de los cuatrocientos fotogramas.
      if (!tabla) return;
      window.__marcos.push({ t: performance.now(), filas: tabla.querySelectorAll('tbody tr.fila-cuerpo').length,
        columnas: [...tabla.querySelectorAll('thead th')].map((th) => Math.round(th.getBoundingClientRect().width)).join(', ') });
      if (window.__marcos.length < 400) requestAnimationFrame(mirar);
    };
    requestAnimationFrame(mirar);
  });
  await page.keyboard.press('Enter');
  await quieto(page);
  await ventana(page, 500, 'que, subidos los tramos, ninguna fila salte: el medio segundo del gesto, ya pasado, no excusa un salto');
  const { marcos, saltos } = await page.evaluate(() => ({ marcos: window.__marcos, saltos: window.__saltos }));
  const desde = marcos.findIndex((m) => m.filas !== filtradas);
  const subida = desde < 0 ? [] : marcos.slice(desde);
  const tramos = new Set(subida.map((m) => m.filas)).size;
  const anchos = [...new Set(subida.map((m) => m.columnas))];
  ok(tramos >= 3 && anchos.length === 1,
     `deshacerlo desde la última de ${quien} sube ${tramos} tramos sin mover de lado las columnas: ${anchos.join(' → ')}`);
  // Y por qué no se mueven: cada medida va con la letra de las celdas, no con
  // la de su cabecera, más menuda y seminegra, con la que mediría de menos.
  const letras = await page.evaluate(() => {
    const tabla = document.querySelector('app-administracion table');
    const letra = (e) => { const s = getComputedStyle(e); return [s.fontSize, s.fontWeight, s.letterSpacing, s.fontFamily].join(' · '); };
    const celda = letra(tabla.querySelector('tbody tr.fila-cuerpo td:nth-child(4)'));
    const medidas = [...tabla.querySelectorAll('thead th > .medida')];
    return { celda, cabecera: letra(tabla.querySelector('thead th')), cuantas: medidas.length, otras: medidas.map(letra).filter((l) => l !== celda) };
  });
  ok(letras.cuantas === 3 && letras.otras.length === 0 && letras.cabecera !== letras.celda,
     `  y las ${letras.cuantas} medidas de la cabecera van con la letra de las celdas (${letras.celda}), no con la suya (${letras.cabecera})${letras.otras.length ? ': no ' + letras.otras.join('; ') : ''}`);
  const contados = saltos.filter((salto) => salto.t > (subida[0]?.t ?? Infinity)).map((salto) => salto.valor);
  ok(subida.length > 0 && contados.length === 0, `  y sin que el navegador cuente ningún salto de sus filas (CLS): ${contados.length ? contados.join(', ') : 'ninguno'}`);
}

// Con la cabecera de la tabla clavada arriba: al filtrar, las actas de otros
// que había encima del nombre pulsado se van y su fila sube, y podría quedar
// bajo la cabecera con el foco, que no se mueve ni vuelve a enfocarse, así que
// su carril no la destaparía. Desde cada altura de la banda, de 15 en 15 px,
// filtrar y deshacer deja el nombre pulsado a la vista, con su anillo fuera de
// la cabecera.
//
// Lo enfocado frente a la cabecera de su tabla: si se clava (`sticky`), si está
// clavada bajo la banda, y si tapa su anillo.
const anteLaCabecera = (page) => page.evaluate(() => {
  const a = document.activeElement, r = a.getBoundingClientRect();
  const cabecera = a.closest('table')?.querySelector(':scope > thead'), c = cabecera?.getBoundingClientRect();
  const { outlineWidth, outlineOffset } = getComputedStyle(a);
  const banda = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
  const sticky = !!cabecera && getComputedStyle(cabecera).position === 'sticky';
  return { nombre: a.getAttribute('aria-label'), top: Math.round(r.top), bajo: Math.round(c?.bottom ?? 0), banda, sticky,
    clavada: sticky && Math.abs(c.top - banda) < 1,
    tapado: sticky && r.top - (parseFloat(outlineWidth) + parseFloat(outlineOffset)) < c.bottom, fuera: r.top < 0 || r.bottom > innerHeight };
});
// Enfoca un botón con el teclado, para que lleve su anillo, y lo pone a una
// altura sin moverle el foco.
const enfocarConTeclado = async (page, boton) => { await boton.focus(); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Tab'); };
const aLaAltura = async (page, boton, y) => {
  await boton.evaluate((e, y) => scrollBy(0, e.getBoundingClientRect().top - y), y);
  await dosFotogramas(page);
  return anteLaCabecera(page);
};
console.log('\n— Filtrar o deshacer no deja el foco bajo la cabecera clavada —');
{
  await recienAbierto();
  // Una fila que, con la página arriba del todo, quede por debajo de la
  // ventana: al deshacer el filtro la página vuelve a bajar hasta ella, y en
  // las veinte alturas la cabecera va clavada. Por su sitio y no por su
  // puesto: lo largas que son las actas de arriba decide cuántos renglones
  // ocupan.
  const fila = await page.evaluate(() => [...document.querySelectorAll('app-administracion tbody tr.fila-cuerpo')]
    .findIndex(tr => tr.getBoundingClientRect().top + scrollY > innerHeight + 100));
  const boton = elNombreDe(filas.nth(fila));
  await enfocarConTeclado(page, boton);
  const nombre = await boton.getAttribute('aria-label');
  const malos = []; let alturas = 0, clavadas = 0;
  for (let paso = 0; paso < 20; paso++) {
    const antes = await aLaAltura(page, boton, (await anteLaCabecera(page)).bajo + 4 + 15 * paso);
    if (antes.tapado || antes.fuera) continue;
    alturas++;
    if (antes.clavada) clavadas++;
    for (const que of ['filtrar', 'deshacer']) {
      await page.keyboard.press('Space'); await asentado(page, 500);
      const f = await anteLaCabecera(page);
      if (f.nombre !== nombre || f.tapado || f.fuera) malos.push(`${que} desde ${antes.top} px: «${f.nombre}» a ${f.top} px, cabecera hasta ${f.bajo}`);
    }
  }
  ok(alturas >= 15 && clavadas === alturas && malos.length === 0,
     `filtrar y deshacer desde «${nombre}» a ${alturas} alturas, con la cabecera clavada en ${clavadas}, lo deja a la vista y fuera de ella: ${malos.length ? malos.slice(0, 3).join('; ') : 'en todas'}`);
}
{
  // Y la cabecera que se clava al filtrar: con la letra del navegador a 28 px y
  // el espaciado de quien lee, el registro entero no cabe a lo ancho y su
  // cabecera no se clava; las actas de una persona sí caben, y al filtrar se
  // clava encima de su nombre. Su carril, al pasar a caber, lo saca de
  // debajo. Lo que no cabe es una pieza que no se parte: el dominio con que el
  // Anfitrión renombra la casa, en el acta del renombrado; sin ella, el
  // registro cabe en cuanto deja las fichas. El ancho, 1430 px, es el de en
  // medio de los que lo enseñan: con 110 px más el registro entero ya cabe
  // (pide 1444 px y aquí tiene 1346), y con 110 menos va en fichas, sin
  // cabecera que clavar.
  const page = await ir('Anfitrión', 'Registro', null, { viewport: { width: 1430, height: 1200 } });
  ok(await svc(page, (s) => s.renombrarCasa('Radiotelecomunicaciones.coop') === 'ok'),
     'el Anfitrión renombra la casa con su dominio, «Radiotelecomunicaciones.coop», que no parte renglón');
  await svc(page, (s) => s.cerrarSesion());
  // Como quien participa, con la cuenta ya cotejada: el alta sin cotejar no lee
  // la casa, ni se le abre Transparencia.
  await volverAEntrar(page, 'Participante', 'Registro');
  await cotejarLaSesion(page);
  await letraDelNavegador(page, 28);
  await page.goto(URL + '/#/auditoria#administracion'); await quieto(page);
  await page.addStyleTag({ content: ESPACIADO });
  await dosFotogramas(page);
  const cabe = () => page.evaluate(() => document.querySelector('app-administracion table').parentElement.hasAttribute('data-cabe'));
  const filtrar = async (actor) => { await comp(page, (c, a) => c.filtrarPorActor(a), 'app-administracion', actor); await asentado(page, 200); };
  // Quien tiene actas que caben, con el registro entero sin caber.
  const entero = await cabe();
  let quien = null;
  for (const actor of await comp(page, (c) => [...new Set(c.registro().map((a) => a.actor))], 'app-administracion')) {
    await filtrar(actor);
    const suyas = await cabe();
    await filtrar(actor);
    if (suyas) { quien = actor; break; }
  }
  const malos = []; let alturas = 0, clavadas = 0;
  const boton = page.locator(`tbody tr.fila-cuerpo td:nth-child(4) button[aria-label="${quien}: ver sus actos"]`).last();
  await enfocarConTeclado(page, boton);
  const { banda } = await anteLaCabecera(page);
  for (let paso = 0; paso < 40; paso++) {
    const antes = await aLaAltura(page, boton, banda + 10 + 25 * paso);
    if (antes.fuera || antes.sticky) continue;
    alturas++;
    await page.keyboard.press('Space'); await asentado(page, 500);
    const f = await anteLaCabecera(page);
    if (f.sticky) clavadas++;
    if (f.nombre !== `${quien}: ver sus actos` || f.tapado || f.fuera) malos.push(`desde ${antes.top} px: «${f.nombre}» a ${f.top} px, cabecera hasta ${f.bajo}`);
    await page.keyboard.press('Space'); await asentado(page, 500);
  }
  ok(!entero && alturas >= 10 && clavadas === alturas && malos.length === 0,
     `con la letra del navegador a 28 px y el espaciado, el registro entero no cabe, con el acta del dominio, y las actas de ${quien} sí: filtrar desde ${alturas} alturas clava la cabecera en ${clavadas} y deja su nombre fuera de ella: ${malos.length ? malos.slice(0, 3).join('; ') : 'en todas'}`);
  await page.close();
}

console.log('\n— Buscar alcanza a quien va dentro de la frase, no solo al que firma —');
{
  await recienAbierto();
  await buscador.fill('Miguel Serrano');
  await asentado(page, 800);
  const d = await laSala((c) => {
    const vistas = c.actasFiltradas();
    return {
      n: vistas.length,
      comoActor: vistas.filter(a => a.actor === 'Miguel Serrano').length,
      comoObjeto: vistas.filter(a => a.actor !== 'Miguel Serrano' && a.accion.includes('Miguel Serrano')).length,
      muestra: vistas.map(a => a.actor + ' :: ' + a.accion)
    };
  });
  ok(d.n > 0, `${d.n} actas mencionan a Miguel Serrano`);
  const marcas = new Set(await page.locator('app-administracion tbody mark').allInnerTexts());
  ok([...marcas].sort().join('|') === 'Miguel|Serrano', `y lo buscado sale marcado, en quien firma y dentro de la frase: ${[...marcas].join(' · ')}`);
  ok(d.comoObjeto > 0, `${d.comoObjeto} de ellas no las firma él: es a quien le pasan las cosas`);
  ok(d.comoActor > 0, `y ${d.comoActor} sí las firma`);
  console.log('     ' + d.muestra.join('\n     '));

  // Y se busca como en las demás salas: «lucia» encuentra a Lucía Méndez.
  console.log('\n— Y se busca como en las demás salas: sin tildes, y palabra por palabra —');
  const buscar = async (q) => {
    await buscador.fill(q); await dosFotogramas(page);
    return laSala((c) => c.actasFiltradas().map(a => a.n).join(','));
  };
  const escrita = await buscar('Lucía Méndez');
  ok(escrita.length > 0, `con su nombre bien escrito salen ${escrita.split(',').length} actas`);
  ok(await buscar('lucia mendez') === escrita, 'y las mismas sin tildes ni mayúsculas');
  ok(await buscar('Méndez Lucía') === escrita, 'y con las palabras en otro orden');
  // Y por su número, con el que las cita el acta de un olvido, como en el
  // censo.
  ok(await buscar('#3') === '3' && (await buscar('3')).split(',').includes('3'), '«#3» deja sola el acta 3, y «3» la encuentra también');
  await buscar('');
}

console.log('\n— El número de cada acta es el del registro, aunque se acote, y la lente no toca el documento —');
{
  const documento = () => laSala((c) => ({ ...c.servicio.sellado('administracion'), resumen: c.resumen() }));
  const antes = await documento();
  // Sale por tramos: sin desplegarlo, solo se leería el primero.
  const total = await laSala((c) => { c.limiteActas.set(100000); return c.registro().length; });
  await hasta(page, (n) => document.querySelectorAll('tbody tr').length === n, total);
  const enteros = await columnaID(page);
  ok(enteros.length === total && enteros.every((v, i) => v === String(i + 1)), `el registro entero va del 1 al ${enteros.length}`);
  await materia('Roles').click(); await asentado(page, 700);
  const acotados = await columnaID(page);
  ok(acotados.length && acotados.length < enteros.length, `acotado a ${acotados.length} actas`);
  ok(!acotados.every((v, i) => v === String(i + 1)), 'y NO renumera: cada acta conserva su sitio');
  ok(acotados.every(v => enteros.includes(v)), 'todos los números existían en el registro');
  console.log('     actas de Roles: ' + acotados.join(' '));

  await buscador.fill('Lucía'); await asentado(page, 700);
  const despues = await documento();
  ok(antes.csv === despues.csv, 'el CSV es el mismo, byte a byte, con los filtros puestos');
  ok(antes.huella === despues.huella, `y su huella no se mueve: ${antes.huella.slice(0, 16)}…`);
  ok(antes.resumen === despues.resumen, `el bloque sigue anunciando el documento entero: «${despues.resumen}»`);
  ok(await page.locator('app-huella [data-descarga-entera]').innerText() === LA_DESCARGA_VA_ENTERA,
     'y lo dice el sello, con las mismas palabras que Comparaciones');
}

console.log('\n— Por tramos, sin recortes callados —');
{
  await recienAbierto();
  const total = await laSala((c) => c.registro().length);
  const tramo = await page.locator('tbody tr').count();
  ok(tramo < total, `de las ${total} actas se enseñan ${tramo}: el registro sale por tramos`);
  // Las filas que toca enseñar se saben: se espera a ellas.
  const conTramo = async (n) => {
    await laSala((c, n) => c.limiteActas.set(n), n);
    return hasta(page, (k) => document.querySelectorAll('tbody tr').length === k, Math.min(n, total));
  };
  ok(await conTramo(5), 'con el tramo en 5, se enseñan 5');
  ok(await mostrarMas.count() === 1, 'y aparece el botón');
  ok(new RegExp(`van 5 de ${total}`, 'i').test(await mostrarMas.innerText()), `que dice cuántas van: «${(await mostrarMas.innerText()).trim()}»`);
  await mostrarMas.click(); await asentado(page, 600);
  const tras = await page.locator('tbody tr').count();
  ok(tras === Math.min(total, 65), `y al pulsarlo se enseñan ${tras}, un tramo más`);
  ok(await filaEnfocada(page) === 5, `y el foco pasa a la primera fila nueva, la sexta: ${await filaEnfocada(page)}`);
  // En el último tramo el botón desaparece y el foco no se pierde con él.
  await conTramo(total - 3);
  await mostrarMas.click(); await asentado(page, 600);
  ok(await mostrarMas.count() === 0 && await filaEnfocada(page) === total - 3,
     `con el último tramo el botón desaparece y el foco queda en la primera fila nueva: ${await filaEnfocada(page)}`);
  ok(await conTramo(100000), `y desplegándolo del todo, las ${total}`);

  // Con todas a la vista: quien coteja o reparte roles busca aquí lo que firmó
  // entre cientos.
  console.log('\n— Los actos de quien mira, marcados —');
  const d = await laSala((c) => ({ yo: c.servicio.miNombre(),
    suyas: c.actasVisibles().filter(a => a.actor === c.servicio.miNombre()).length }));
  const marcadas = await page.locator('tbody tr:has(app-marca-propia)').evaluateAll(trs =>
    trs.map(tr => tr.querySelector('td button')?.textContent.trim()));
  ok(d.suyas > 0 && marcadas.length === d.suyas && marcadas.every(n => n === d.yo),
     `las ${d.suyas} actas que firmó ${d.yo} llevan «Tú», y ninguna otra`);
}

// El registro dice quién emite cada código, y no solo lo hacen los Gestores: el
// Anfitrión coteja a los suyos, y a él lo cotejó quien desplegó la casa. La
// nota del pie y el ejemplo del censo no lo atribuyen solo a un Gestor.
console.log('\n— Transparencia dice quién coteja como es: el código y el vínculo —');
{
  const otros = await laSala((c) => [...new Set(c.registro()
    .filter(a => a.accion.startsWith('Emite código personal para')).map(a => a.actor))]
    .filter(n => c.servicio.estadoDeLaCuenta(n)?.rol !== 'Gestor'));
  ok(otros.length > 0, `el registro firma códigos emitidos por quien no es Gestor: ${otros.join(', ')}`);
  const nota = (await page.locator('app-administracion app-como-se-hace').textContent()).replace(/\s+/g, ' ');
  ok(/Los códigos personales no se registran, solo su emisión: son secretos entre quien coteja y quien los recibe\./.test(nota),
     'y la nota del pie dice que el secreto es de quien coteja, como el manual del Gestor, no solo del Gestor');
}
{
  // Mientras no hay censo, su ejemplo plegado: como el de verdad, solo con
  // cuentas cotejadas, y la nota bajo la tabla dice quién coteja el vínculo.
  const page = await ir('Participante', 'Registro');
  // Con la cuenta cotejada: Transparencia es de quien es de la casa.
  await cotejarLaSesion(page);
  await page.goto(URL + '/#/auditoria#participantes'); await quieto(page);
  await page.locator('app-muestra summary').click(); await asentado(page, 400);
  const vinculos = await page.locator('app-muestra tbody td[data-rotulo="Vínculo"]').allInnerTexts();
  ok(vinculos.length > 30 && vinculos.every(v => v.trim() && !/cotejar/.test(v)), `las ${vinculos.length} filas del ejemplo del censo llevan su vínculo`);
  const nota = (await page.locator('app-muestra p', { hasText: 'El censo lleva a cada persona' }).innerText()).replace(/\s+/g, ' ');
  ok(/el vínculo que le cotejó un Gestor o el Anfitrión\.$/.test(nota), `y la nota de debajo dice quién lo coteja: «${nota}»`);
  await page.close();
}

console.log('\n— Y un Participante llega a él por su pie, y lee lo que firmaron los de arriba —');
{
  // «Lo que no revisa una jerarquía puede revisarlo cualquiera de sus miembros»
  // (ayuda de la Dirección): quien no tiene poder llega solo, sin saberse el
  // fragmento, y ve los actos de quien lo tiene. Por la ruta de Transparencia,
  // sin fragmento.
  const page = await ir('Participante', 'Votación', '/#/auditoria');
  const yo = await svc(page, (s) => s.miNombre());
  ok(!!yo, `entra en la sala de Transparencia siendo ${yo}`);
  const enlace = page.getByRole('navigation', { name: 'Documentos de Transparencia' })
    .getByRole('link', { name: 'Registro administrativo', exact: true });
  ok(await enlace.count() === 1, 'y entre las pestañas encuentra la del registro administrativo, sin saberse ningún fragmento');

  await enlace.click(); await asentado(page, 1200);
  // La pestaña la sabe el componente de la sala; las actas, el del documento.
  ok(await comp(page, (c) => c.pestana()) === 'administracion', 'pulsarlo lo lleva al registro');
  const actores = await comp(page, (c) => c.registro().map(a => a.actor), 'app-administracion');
  ok(actores.length > 0, `que trae ${actores.length} actas, no una tabla vacía`);
  const ajenas = [...new Set(actores)].filter(a => a !== yo);
  ok(ajenas.length > 0,
     `y firmadas por ${ajenas.length} personas que no son ella: ${ajenas.slice(0, 3).join(', ')}${ajenas.length > 3 ? '…' : ''}`);

  // Que se vean en la pantalla, no solo en el estado del componente.
  const t = await page.locator('main').innerText();
  const asoman = ajenas.filter(a => t.includes(a));
  ok(asoman.length > 0, `y al menos ${asoman.length} de esos nombres se leen en la tabla`);
  await page.close();
}

console.log('\n— Un acto de la casa queda en el registro de todos sus comicios —');
{
  // Un nombramiento vale para toda la casa: hecho desde la comisión, se lee
  // desde la asamblea. Lo propio de un comicio, como su nombre, va en el suyo.
  // En el Ateneo, con la asamblea (1) y la comisión (5).
  const ACTA = 'Asigna el rol Gestor a Elena Ríos';
  const d = await svc(page, (s) => {
    const actas = (id) => (id === s.comicioActivo() ? s.registro() : s.actasDe(id)).map(a => a.accion);
    s.entrarEnComicio('5');
    const hecho = s.nombrar(s.casaDelComicio('5'), 'Elena Ríos', 'Gestor') === 'ok' && s.renombrarComicio('Comisión del local') === 'ok';
    s.entrarEnComicio('1');
    const renombra = (lista) => lista.some(a => a.startsWith('Renombra el comicio') && a.endsWith('«Comisión del local»'));
    return { hecho, en1: actas('1'), en5: actas('5'), renombra1: renombra(actas('1')), renombra5: renombra(actas('5')) };
  });
  ok(d.hecho, 'la Anfitriona nombra Gestora a Elena Ríos y renombra la comisión desde la comisión');
  ok(d.en5.includes(ACTA) && d.en1.includes(ACTA), 'el nombramiento queda en el registro de la comisión y en el de la asamblea');
  ok(d.renombra5 && !d.renombra1, 'y el nuevo nombre de la comisión, solo en el suyo');
  await page.reload(); await quieto(page);
  // Se busca: el registro va por tramos y lo último queda al final.
  await buscador.fill('Elena Ríos'); await asentado(page, 600);
  ok(await svc(page, (s) => s.comicioActivo()) === '1' && (await page.locator('main').innerText()).includes(ACTA),
     'tras recargar, el registro que se consulta desde la asamblea lo enseña');
  await page.close();
}

console.log('\n— Guardar lo que no cambia no es un acto, y no deja acta —');
{
  // El registro firmado dice lo que cambió. «Guardar este comicio» se puede
  // pulsar sin cambios (tras guardar, el foco se queda en él): guardar lo que
  // no cambió no deja acta.
  const page = await ir('Anfitrión', 'Verificación', '/#/espacio');   // la Coral: el ámbito aún se declara
  const actas = () => svc(page, (s) => s.registro().map(a => a.accion));
  const guardar = page.getByRole('button', { name: 'Guardar este comicio', exact: true });
  const resultado = page.locator('[data-resultado="comicio"]');
  // Las actas que firma guardar con ese cambio, cuando la barra contesta.
  const firmadas = async (cambiar, contesta = resultado.getByText(/^Comicio guardado/)) => {
    const antes = (await actas()).length;
    await cambiar();
    await guardar.click();
    await contesta.waitFor();
    await asentado(page, 300);
    return (await actas()).slice(antes);
  };
  // Sin cambios no se firma nada, y la barra lo dice en vez de dar por
  // guardado el comicio.
  const nada = await firmadas(() => {}, resultado.locator('p'));
  ok(nada.length === 0, `sin cambios, guardar no firma ningún acta: ${JSON.stringify(nada)}`);
  const dice = (await resultado.innerText()).trim();
  ok(dice === 'Nada que guardar: el comicio ya estaba así, y no se firma ninguna acta.',
     `y la barra lo dice, sin darlo por guardado: «${dice}»`);
  ok(await resultado.locator('.text-exito, .text-aviso').count() === 0
     && await page.locator('[data-barra="comicio"]').getAttribute('data-clavada') === null,
     'en el gris de las indicaciones, sin el visto del guardado y sin clavar la barra abajo');
  ok(await guardar.evaluate(b => b === document.activeElement) && !/Sin cambios por guardar/.test(await page.locator('[data-barra="comicio"]').innerText()),
     'con el foco en el botón, y sin repetir debajo «Sin cambios por guardar»');
  // Pulsar otra vez dice lo mismo con un párrafo nuevo: el mismo texto en el
  // mismo párrafo no cambiaría la región, y el lector callaría.
  const otraVez = async (p, que) => {
    const parrafo = p.locator(`[data-resultado="${que}"] p`);
    await parrafo.evaluateAll((es) => es.forEach((e) => { e.dataset.anterior = ''; }));
    await p.locator(`[data-guardar="${que}"]`).click();
    await hasta(p, (q) => !document.querySelector(`[data-resultado="${q}"] p[data-anterior]`), que);
    return parrafo.evaluateAll((es) => es.map((e) => ({ nuevo: !('anterior' in e.dataset), texto: e.textContent.trim() })));
  };
  const repetido = await otraVez(page, 'comicio');
  ok(repetido.length === 1 && repetido[0].nuevo && repetido[0].texto === dice,
     '  y pulsar otra vez lo dice en un párrafo nuevo, que se vuelve a oír');
  const nombre = await firmadas(() => page.locator('#nombre-del-comicio').fill('Junta ordinaria'));
  ok(JSON.stringify(nombre) === JSON.stringify(['Renombra el comicio «Junta de temporada» como «Junta ordinaria»']),
     `cambiar solo el nombre firma solo el cambio de nombre: ${JSON.stringify(nombre)}`);
  // Tras guardar, la barra sigue clavada, y contesta ahí a otra pulsación: si
  // se soltara, se iría de la vista con lo que dice.
  const deSeguido = await otraVez(page, 'comicio');
  ok(deSeguido[0]?.texto === dice && await page.locator('[data-barra="comicio"]').getAttribute('data-clavada') !== null,
     '  y pulsar otra vez nada más guardar lo dice en la barra, que sigue clavada');
  // Y el acta dice qué cifra cambió, de cuánto a cuánto.
  const tope = await svc(page, (s) => s.config().maxCaracteres);
  const nuevo = tope === 400 ? 450 : 400;
  const cifra = await firmadas(() => page.getByLabel('Extensión de cada contribución, en caracteres').fill(String(nuevo)));
  ok(JSON.stringify(cifra) === JSON.stringify([`Actualiza la configuración del comicio: máximo de caracteres de ${tope} a ${nuevo}`]),
     `cambiar solo una cifra firma solo la configuración, con lo que había y lo que queda, sin redeclarar el ámbito: ${JSON.stringify(cifra)}`);
  const ambito = await firmadas(async () => {
    await elegirOpcion(page, 'Ámbito', 'Solo estos vínculos'); await asentado(page, 200);
    await page.getByRole('button', { name: /^Secretaría$/ }).click(); await asentado(page, 200);
  });
  ok(JSON.stringify(ambito) === JSON.stringify(['Declara el ámbito de «Junta ordinaria»: Secretaría']),
     `y cambiar solo el ámbito, solo su declaración: ${JSON.stringify(ambito)}`);
  // El enunciado, igual: fijarlo firma solo él, como queda, en una línea, y
  // dejarlo en blanco, su retirada.
  const enunciado = page.locator('#enunciado-del-comicio');
  const fija = await firmadas(() => enunciado.fill('  ¿Qué obras   cantamos en la junta? '));
  ok(JSON.stringify(fija) === JSON.stringify(['Fija el enunciado: «¿Qué obras cantamos en la junta?»']),
     `fijar el enunciado firma solo él, sin los blancos de más: ${JSON.stringify(fija)}`);
  const retira = await firmadas(() => enunciado.fill(''));
  ok(JSON.stringify(retira) === JSON.stringify(['Retira el enunciado']),
     `y dejarlo en blanco, solo su retirada: ${JSON.stringify(retira)}`);
  await page.close();

  // El umbral se ajusta hasta que se abre la Votación, como la ratio: rebajarlo
  // queda en el registro con sus dos cifras.
  const casa = await ir('Anfitrión', 'Publicación', '/#/espacio');
  const umbral = await svc(casa, (s) => s.config().umbralParticipacion);
  // Y se avisa donde se ajusta: bajo el umbral, que se fija al abrirse
  // la Votación (lo describe), y en la nota, que cada cambio queda firmado.
  const nota = (await casa.locator('#participacion').textContent()).replace(/\s+/g, ' ');
  const pista = await descripcionDe(casa.locator('#umbral-de-participacion'));
  ok(/(^| )Se fija al abrirse la Votación\.$/.test(pista) && /Cada cambio queda firmado en el registro administrativo con lo que había y lo que queda/.test(nota),
     `bajo el umbral se avisa de que se ajusta hasta que se abre la Votación («${pista}»), y la nota, de que cada cambio queda firmado`);
  await casa.locator('#umbral-de-participacion').fill(String(umbral - 5));
  await casa.getByRole('button', { name: 'Guardar este comicio', exact: true }).click();
  await casa.locator('[data-resultado="comicio"]').getByText(/^Comicio guardado/).waitFor();
  const rebaja = `Actualiza la configuración del comicio: umbral de participación del ${umbral} % al ${umbral - 5} %`;
  ok((await svc(casa, (s) => s.registro().at(-1).accion)) === rebaja, `en la Publicación, rebajar el umbral firma «${rebaja}»`);
  await casa.goto(URL + '/#/auditoria#administracion'); await quieto(casa);
  await casa.getByRole('searchbox', { name: 'Buscar en el registro' }).fill('umbral'); await asentado(casa, 600);
  ok((await casa.locator('main tbody').innerText()).includes(rebaja),
     'y el registro administrativo lo enseña a quien busca «umbral»');
  await casa.close();

  // El marco del servicio, igual: guardarlo como estaba no lo actualiza.
  const dir = await ir('Propietario', null, '/#/servicio');
  // La Dirección no está en ningún comicio: el marco se firma en todos.
  const lasDelMarco = () => svc(dir, (s) => Object.keys(s._comicios()).flatMap(id => s.actasDe(id).map(a => a.accion)));
  const antes = (await lasDelMarco()).length;
  await dir.locator('[data-guardar="marco"]').click();
  await dir.locator('[data-resultado="marco"] p').waitFor();
  await asentado(dir, 300);
  const marco = (await lasDelMarco()).slice(antes);
  ok(marco.length === 0, `y guardar el marco del servicio sin cambios tampoco: ${JSON.stringify(marco)}`);
  const diceMarco = (await dir.locator('[data-resultado="marco"]').innerText()).trim();
  ok(diceMarco === 'Nada que guardar: el marco ya estaba así, y no se firma ninguna acta.',
     `ni lo da por guardado: «${diceMarco}»`);
  const repetidoMarco = await otraVez(dir, 'marco');
  ok(repetidoMarco.length === 1 && repetidoMarco[0].nuevo && repetidoMarco[0].texto === diceMarco,
     '  y pulsar otra vez también lo dice en un párrafo nuevo');

  // Acota la configuración de todos los comicios, así que su acta va al
  // registro de cada uno: la Dirección no está en ninguno.
  console.log('\n— El marco del servicio se firma en el registro de cada casa —');
  const delMarco = () => svc(dir, (s) => Object.fromEntries(Object.keys(s._comicios()).map(id => [id,
    s.actasDe(id).filter(a => a.accion.startsWith('Actualiza el marco del servicio')).map(({ actor, accion }) => ({ actor, accion }))])));
  const deAntes = await delMarco();
  const d = await svc(dir, (s) => {
    const umbral = s.marco().umbralParticipacionMin;
    return { umbral, hecho: s.configurarServicio({ umbralParticipacionMin: umbral - 5 }) === 'ok', yo: s.miNombre() };
  });
  ok(d.hecho, 'la Dirección rebaja el umbral mínimo del marco');
  // Y dice qué cambió, como la de la configuración de un comicio.
  const acta = `Actualiza el marco del servicio: umbral mínimo de participación del ${d.umbral} % al ${d.umbral - 5} %`;
  const comprueba = async (cuando) => {
    const tras = await delMarco();
    const ids = Object.keys(tras);
    const sinActa = ids.filter(id => tras[id].length - deAntes[id].length !== 1 || tras[id].at(-1).actor !== d.yo || tras[id].at(-1).accion !== acta);
    ok(ids.length === 6 && sinActa.length === 0,
       `${cuando}, cada uno de los ${ids.length} comicios lee en su registro «${acta}», firmada por quien la cambió${sinActa.length ? `: no la tienen ${sinActa.join(', ')} (${JSON.stringify(tras[sinActa[0]].at(-1)?.accion)})` : ''}`);
  };
  await comprueba('al guardarla');
  await dir.reload(); await quieto(dir);
  await comprueba('y tras recargar');
  await dir.close();
}

await fin();
