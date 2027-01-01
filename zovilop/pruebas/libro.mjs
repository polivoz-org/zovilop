// El libro de Comparaciones se consulta por contribución y por votante. Así,
// cada cual comprueba lo suyo sin leerlo entero.
//
// Pulsar una contribución deja sus duelos y su hoja de servicios; pulsar un
// votante, sus votos; al pie del sello, las reglas del comicio recontadas sobre
// el documento. Es una lente: el documento se descarga entero, su huella no se
// mueve y cada fila conserva el número que la ata al CSV.
//
// Y lo que guarda el dispositivo para comprobarlo al cierre:
//   - el de quien vota, su acuse, sus justificantes (con lo que vio en cada
//     fila) y su testigo, que ha de llevar el libro publicado;
//   - el de quien firma, la hoja de lo que firmó, con su sal y su texto, que
//     ha de llevar la lista publicada de Contribuciones.
// Y «Tus comprobantes», que los enseña y deja llevárselos en un fichero.
import { URL, comp, svc, svcCon, abrirNavegador, quieto, asentado, ventana, hasta, activarCuenta, columnaID, filaEnfocada, agotarElTecho, filasConLaContribucion, descargar, descargaQueFalla, huellaHex } from './comun.mjs';
import { invitacionAlModo } from '../src/components/ui/avisos.ts';
import { LA_DESCARGA_VA_ENTERA } from '../src/components/ui/rotulos.ts';
import { citaCorta } from '../src/services/nucleo.ts';

const { ok, ir, fin } = await abrirNavegador({ width: 1500, height: 1400 });

const enComparaciones = () => ir('Anfitrión', 'Clasificación', '/#/auditoria#comparaciones');
const chipContribucion = (page, id) => page.locator('tbody button').filter({ hasText: new RegExp('^' + id + '$') }).first();

console.log('\n— El número de fila es el del libro, y no se mueve al filtrar —');
{
  const page = await enComparaciones();
  // La tabla sale por tramos: se despliega entera para ver las de más allá del
  // primero.
  await comp(page, (c) => c.limite.set(100000), 'app-comparaciones');
  await asentado(page, 500);
  const enteros = await columnaID(page);
  // Cada fila, con el ID de su emparejamiento: el voto lleva el siguiente.
  ok(enteros[0] === '1' && enteros.every((v, i) => i === 0 || Number(v) > Number(enteros[i - 1])),
     `el libro entero va en su orden, cada fila con el ID de su emparejamiento: ${enteros.length} filas, del 1 al ${enteros.at(-1)}`);

  // Por el identificador de par, no contando líneas: hay cabecera de varias
  // líneas, y el voto llega después del emparejamiento.
  const doc = await comp(page, (c) => {
    const datos = c.servicio.sellado('comparaciones').csv.trim().split('\n').filter(l => !l.startsWith('#'));
    const celda = (linea, i) => (linea.split(',')[i] || '').replace(/"/g, '');
    const cols = datos[0].split(',').map(x => x.replace(/"/g, ''));
    const iPar = cols.indexOf('Par'), iID = cols.indexOf('ID');
    const libro = c.servicio.comicio(c.servicio.comicioActivo()).libro;
    return { lineas: datos.length - 1, filas: c.comparacionesVisibles().map(v => {
      const ids = datos.slice(1).filter(l => celda(l, iPar) === v.par).map(l => celda(l, iID));
      // Lo que guarda el servicio, para compararlo con el archivo: lo guardado
      // une las filas por su duelo, el de la primera fila del par.
      const duelo = libro[Number(ids[0]) - 1]?.duelo;
      return { par: v.par, ids,
        idsDelServicio: libro.map((l, i) => ({ l, orden: i + 1 })).filter(({ l }) => l.duelo === duelo).map(({ orden }) => String(orden)) };
    }) };
  }, 'app-comparaciones');
  ok(doc.filas.length === enteros.length && doc.lineas === 2 * enteros.length && doc.filas.every((x, i) => x.ids.length === 2 && x.ids[0] === enteros[i]),
     `cada fila es un duelo: encuentra por su par su emparejamiento y su voto en el documento, lleva el ID del primero, y de sus ${doc.lineas} líneas no sobra ninguna`);
  ok(doc.filas.every(x => x.ids.join(',') === x.idsDelServicio.join(',')),
     'y los ordinales que llevan en el archivo son los que el servicio les da: la tabla y el documento hablan del mismo libro');

  await chipContribucion(page, '3').click(); await asentado(page, 700);
  const filtrados = await columnaID(page), numeroDe = new Map(doc.filas.map((x, i) => [x.par, enteros[i]]));
  const suyos = await comp(page, (c) => c.comparacionesVisibles().map(v => v.par), 'app-comparaciones');
  ok(filtrados.length < enteros.length && filtrados.join() === suyos.map(par => numeroDe.get(par)).join(),
     `filtrado NO renumera: cada uno de los ${filtrados.length} duelos de la 3 conserva su sitio en el libro`);

  console.log('\n— Preguntar por una contribución trae sus duelos, y su hoja de servicios —');
  const d = await comp(page, (c) => {
    const todos = c.comparacionesLeidas();
    const suyos = todos.filter(v => v.contendientes.includes('3'));
    const vistos = c.comparacionesFiltradas();
    const clas = c.servicio.clasificacion().find(p => p.id === '3');
    return {
      esperados: suyos.length,
      mostrados: vistos.length,
      mismos: vistos.length === suyos.length && vistos.every(v => v.contendientes.includes('3')),
      gano: vistos.filter(v => v.gana === '3').length,
      // Un emparejamiento sin votar no es derrota de nadie.
      perdio: vistos.filter(v => !!v.gana && v.gana !== '3').length,
      clasGano: clas ? clas.aFavor : null,
      clasPerdio: clas ? clas.enContra : null,
      texto: clas ? clas.texto : null,
      resumen: c.resumenFiltro()
    };
  }, 'app-comparaciones');
  ok(d.mismos, `los ${d.mostrados} duelos de la 3, ni uno más ni uno menos`);
  ok(d.gano === d.clasGano && d.perdio === d.clasPerdio,
     `y la cuenta coincide con la que produjo la clasificación: ganó ${d.gano}/${d.clasGano}, perdió ${d.perdio}/${d.clasPerdio}`);
  const t = await page.locator('main').innerText();
  ok(t.includes(d.resumen) && d.resumen.startsWith(`ganó ${d.clasGano} y perdió ${d.clasPerdio} de `),
     `la barra lo dice donde se preguntó, con las cifras de la clasificación: «${d.resumen}»`);
  ok(await page.locator('[data-texto-filtrado]').innerText() === `«${d.texto}»`,
     '  y dice cuál es la 3, con su texto: su número solo remite a otra pestaña');

  const tras = await comp(page, (c) => {
    const s = c.servicio;
    const otra = s._contribucionesNumeradas().find(p => p.id !== '3' && !p.retirada);
    const votante = s.participantes().find(u => !u.retirada)?.nombre;
    s.enComicio(s.comicioActivo(), _c => ({ ..._c, libro: (l => [...l, { n: l.length + 1, duelo: l.length + 1, fechada: Date.now(), votante, tipo: 'emparejamiento',
      contendientes: [s.idEstableDe('3'), s.idEstableDe(otra.id)], sal: '0'.repeat(32) }])(_c.libro) }));
    return c.resumenFiltro();
  }, 'app-comparaciones');
  ok(tras.startsWith(`ganó ${d.clasGano} y perdió ${d.clasPerdio} de `) && /1 emparejamiento propuesto sin votar$/.test(tras),
     `  y un emparejamiento sin votar no le suma una derrota: «${tras}»`);
  await page.close();
}

console.log('\n— Y por un votante, sus votos —');
{
  const page = await enComparaciones();
  const votante = page.locator('tbody tr').first().locator('td:last-child button');
  await votante.click(); await asentado(page, 700);
  const d = await comp(page, (c) => {
    const f = c.filtro();
    const vistos = c.comparacionesFiltradas();
    const suyos = c.comparacionesLeidas().filter(v => v.votante === f.valor);
    // Lo que la tabla de Participantes publica de esa misma persona: el libro
    // la nombra por su número del censo.
    const fila = c.servicio.participantes().find(p => String(p.id) === f.valor);
    return {
      quien: f.valor, etiqueta: f.etiqueta,
      mismos: vistos.length === suyos.length && vistos.every(v => v.votante === f.valor),
      n: vistos.length,
      publicado: fila ? fila.votosDados : null,
      resumen: c.resumenFiltro()
    };
  }, 'app-comparaciones');
  ok(d.mismos, `los ${d.n} votos de ${d.quien}, y solo los suyos`);
  ok(d.n === d.publicado, `y son los que publica su ficha de Participantes (${d.publicado})`);
  ok(/votos? emitidos?/.test(d.resumen), `la barra lo resume: «${d.resumen}»`);
  const pulsado = await votante.getAttribute('aria-pressed');
  await votante.click(); await asentado(page, 600);
  ok(await comp(page, (c) => c.filtro() === null, 'app-comparaciones') && pulsado === 'true' && await votante.getAttribute('aria-pressed') === 'false',
     'y volver a pulsarlo deshace el filtro, y su distintivo dice al oído si está puesto');

  // De una contribución, la barra da su texto; de un votante, su número solo
  // remite a otra pestaña, y la barra lleva a su fila del censo, que dice quién
  // es. «Atrás» devuelve sus votos. De los propios, no hay a quién buscar.
  const quien = page.locator('[data-quien-es]');
  await page.locator('[data-ver-mis-votos]').click(); await asentado(page, 600);
  const enLosPropios = await quien.count();
  await page.getByRole('button', { name: 'Ver el libro entero' }).click(); await asentado(page, 600);
  const yo = await comp(page, (c) => String(c.miNumero()), 'app-comparaciones');
  await page.locator('tbody td:last-child button').filter({ hasNotText: new RegExp(`^\\s*${yo}\\s*$`) }).first().click(); await asentado(page, 700);
  const otro = await comp(page, (c) => c.filtro()?.valor, 'app-comparaciones');
  const lleva = await quien.count() ? await quien.getAttribute('href') : '';
  if (lleva) { await quien.click(); await quieto(page); }
  const nombre = await svcCon(page, (s, n) => s.participantes().find(p => String(p.id) === n)?.nombre, otro);
  const filas = await page.locator('app-tabla-participantes tbody tr.fila-cuerpo').allInnerTexts();
  ok(enLosPropios === 0 && lleva === `#/auditoria?censo=${otro}#participantes` && filas.length === 1 && !!nombre && filas[0].includes(nombre),
     `y la barra lleva del ${otro} a su fila del censo, que dice quién es, «${nombre}»; de los propios, no`);
  if (lleva) { await page.goBack(); await quieto(page); }
  ok(await comp(page, (c) => c.filtro()?.valor, 'app-comparaciones') === otro, '  y «atrás» devuelve sus votos, filtrados');
  await page.close();
}

console.log('\n— Un enlace a los duelos de una que no está en el libro no lo filtra —');
{
  // `?duelos=` llega filtrado solo si la contribución está en el libro; con una
  // que no existe, el libro entero, sin decir que no tiene duelos.
  const page = await ir('Anfitrión', 'Clasificación', '/#/auditoria?duelos=999#comparaciones');
  const d = await comp(page, (c) => ({ filtro: c.filtro(), sinDuelos: c.sinDuelos(),
    vistas: c.comparacionesFiltradas().length, total: c.comparacionesLeidas().length }), 'app-comparaciones');
  ok(d.filtro === null && d.sinDuelos === null && d.total > 0 && d.vistas === d.total,
     `con ?duelos=999, las ${d.vistas} de ${d.total} filas, sin filtro ni aviso`);
  await page.close();
}

console.log('\n— Volver a pulsar el mismo distintivo deshace la pregunta —');
{
  const page = await enComparaciones();
  const total = await comp(page, (c) => c.comparacionesLeidas().length, 'app-comparaciones');
  const elTres = () => Promise.all([comp(page, (c) => c.filtro() !== null, 'app-comparaciones'), chipContribucion(page, '3').getAttribute('aria-pressed')]);
  await chipContribucion(page, '3').click(); await asentado(page, 600);
  ok((await elTres()).join() === 'true,true', 'el primer clic filtra, y el distintivo dice que está puesto');
  await chipContribucion(page, '3').click(); await asentado(page, 600);
  ok((await elTres()).join() === 'false,false', 'el segundo lo deshace, y lo dice también');
  ok(await comp(page, (c) => c.comparacionesFiltradas().length, 'app-comparaciones') === total, `y vuelven las ${total} filas`);

  await chipContribucion(page, '5').click(); await asentado(page, 600);
  await page.getByRole('button', { name: /Ver el libro entero/i }).click(); await asentado(page, 600);
  ok(await comp(page, (c) => c.filtro() === null, 'app-comparaciones'), 'y «Ver el libro entero» también');
  // La barra se va con el botón que tenía el foco: el foco vuelve al distintivo
  // que preguntó.
  const enFoco = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.tagName);
  ok(/5/.test(enFoco ?? '') && enFoco !== 'BODY', `con el foco de vuelta en el distintivo que filtró: «${enFoco}»`);
  await page.close();
}

console.log('\n— Lejos del primer tramo, preguntar no se lleva la fila desde la que se pregunta —');
{
  // Filtrar y dejar de filtrar vuelve al primer tramo, que puede dejar fuera
  // la fila pulsada, con el foco. Se pregunta desde la fila más honda de lo
  // filtrado, como última a la vista, con una ajena delante y otras suyas
  // detrás: así Angular la mueve al repintar, y lo que se mueve pierde el foco.
  // En el libro del documento y en el del ejemplo plegado.
  for (const [sala, rol, fase] of [['app-comparaciones', 'Anfitrión', 'Clasificación'], ['app-muestra', 'Participante', 'Votación']]) {
    const page = await ir(rol, fase, '/#/auditoria#comparaciones');
    if (sala === 'app-muestra') { await page.locator('app-muestra summary').click(); await asentado(page, 300); }
    const caso = await comp(page, (c) => {
      const todas = c.comparacionesFiltradas?.() ?? c.libroFiltrado();
      let honda = null;
      todas.forEach((v, i) => v.contendientes.forEach(id => {
        const suyas = todas.filter(w => w.contendientes.includes(id));
        const k = suyas.indexOf(v);
        if (i > 0 && !todas[i - 1].contendientes.includes(id) && k + 1 < suyas.length && (k + 1) % 60 !== 0
            && (!honda || k > honda.k)) honda = { i, k, id, n: v.n };
      }));
      c.limite.set(honda.i + 1);
      return honda;
    }, sala);
    await asentado(page, 300);
    // Foco en el distintivo, a la vista, y barra puesta (o quitada), a la vez:
    // antes de pulsar, el foco ya está ahí. La fila se reconoce por su orden
    // en el libro.
    const tras = (filtrado) => hasta(page, ([s, n, id, f]) => {
      const a = document.activeElement, r = a.getBoundingClientRect();
      const barra = [...document.querySelectorAll(s + ' button')].some(b => b.textContent.trim() === 'Ver el libro entero');
      return barra === f && a?.closest('tr')?.querySelector('td')?.textContent.trim() === String(n)
        && a.getAttribute('aria-label') === id + ': ver sus duelos' && r.top >= 0 && r.bottom <= innerHeight;
    }, [sala, caso.n, caso.id, filtrado]);
    await page.locator(`${sala} tbody tr.fila-cuerpo`).nth(caso.i)
      .getByRole('button', { name: `${caso.id}: ver sus duelos`, exact: true }).focus();
    await page.keyboard.press('Enter');
    ok(await tras(true), `${sala === 'app-muestra' ? 'en el ejemplo' : 'en el libro'}, preguntar por la ${caso.id} desde la fila ${caso.i + 1}, su duelo ${caso.k + 1}.º, deja esa fila a la vista y el foco en su distintivo`);
    await page.locator(sala).getByRole('button', { name: 'Ver el libro entero' }).focus();
    await page.keyboard.press('Enter');
    ok(await tras(false), '  «Ver el libro entero» lo devuelve a ese distintivo, con su fila a la vista');
    await page.keyboard.press('Enter');
    ok(await tras(true), '  volver a preguntar desde él lo deja donde está');
    await page.keyboard.press('Enter');
    ok(await tras(false), '  y deshacer la pregunta pulsándolo otra vez, también');
    await page.close();
  }
}

console.log('\n— Deshacer desde una fila lejana pinta su tramo y luego los de encima, con ella quieta a la vista —');
{
  // Hasta el tramo de una fila lejana hay cientos de filas, y pintadas de una
  // vez dejarían el toque sin respuesta un cuarto de segundo. Se pinta el suyo,
  // con el foco a la vista, y los de encima de uno en uno sin moverla; también
  // donde el navegador no ancla el desplazamiento (Safari, o Chromium arriba del
  // todo), que aquí se apaga con `overflow-anchor`. Desde el último duelo de la
  // contribución que llega más hondo en el libro.
  //
  // Y sin que Chrome lo cuente como salto (CLS), que no lo hay: si el marco
  // recortara con `overflow`, cada tramo que sube sería un salto de casi toda
  // la vista, aunque en pantalla nada se moviera; y el tramo con la fila más
  // ancha movería de lado las columnas. Cuenta desde que se ve el tramo de la
  // fila: lo de antes es la respuesta al toque.
  for (const sinAncla of [false, true]) {
    const page = await enComparaciones();
    if (sinAncla) await page.addStyleTag({ content: 'html, body { overflow-anchor: none !important; }' });
    const caso = await comp(page, (c) => {
      const todas = c.comparacionesFiltradas();
      let honda = null;
      todas.forEach((v, i) => v.contendientes.forEach(id => { if (!honda || i >= honda.i) honda = { i, id, n: v.n }; }));
      c.filtrarPorContribucion(honda.id);
      c.limite.set(c.comparacionesFiltradas().length);
      return { ...honda, total: todas.length, filtradas: c.comparacionesFiltradas().length };
    }, 'app-comparaciones');
    await asentado(page, 500);
    const tramo = Math.floor(caso.i / 60) * 60, esperadas = Math.min(caso.total, tramo + 60);
    await page.locator('app-comparaciones tbody tr.fila-cuerpo').last()
      .getByRole('button', { name: `${caso.id}: ver sus duelos`, exact: true }).focus();
    // Por fotograma: filas pintadas, y dónde queda lo enfocado.
    await page.evaluate(() => {
      window.__marcos = [];
      // Los saltos que cuenta el navegador, de las filas de la tabla.
      window.__saltos = [];
      new PerformanceObserver((l) => {
        for (const e of l.getEntries()) {
          if (e.sources.some((f) => (f.node?.nodeType === 1 ? f.node : f.node?.parentElement)?.closest('app-comparaciones tbody'))) window.__saltos.push({ t: e.startTime, valor: e.value.toFixed(3) });
        }
      }).observe({ type: 'layout-shift' });
      const mirar = () => {
        const a = document.activeElement, r = a.getBoundingClientRect();
        window.__marcos.push({ t: performance.now(), filas: document.querySelectorAll('app-comparaciones tbody tr.fila-cuerpo').length,
          n: a.closest('tr')?.querySelector('td')?.textContent.trim(), arriba: Math.round(r.top), abajo: Math.round(r.bottom), alto: innerHeight });
        if (window.__marcos.length < 600) requestAnimationFrame(mirar);
      };
      requestAnimationFrame(mirar);
    });
    await page.keyboard.press('Enter');
    const llega = await hasta(page, ([e, n]) => document.querySelectorAll('app-comparaciones tbody tr.fila-cuerpo').length === e
      && document.activeElement?.closest('tr')?.querySelector('td')?.textContent.trim() === String(n), [esperadas, caso.n]);
    const marcos = (await page.evaluate(() => window.__marcos)).filter(m => m.filas !== caso.filtradas);
    const pasos = [...new Set(marcos.map(m => m.filas))];
    const crece = pasos.slice(1).every((f, i) => f - pasos[i] <= 60);
    ok(llega && pasos[0] <= 60 && crece && pasos.length >= 3,
       `${sinAncla ? 'sin anclar el desplazamiento, ' : ''}desde la fila ${caso.i + 1} de ${caso.total}, la ${caso.id} se deshace pintando ${pasos.join(' → ')} filas, un tramo por fotograma`);
    const arriba = marcos.map(m => m.arriba);
    ok(marcos.length > 0 && marcos.every(m => m.n === String(caso.n) && m.arriba >= 0 && m.abajo <= m.alto) && Math.max(...arriba) - Math.min(...arriba) <= 1,
       `  con el foco en ella, a la vista y quieta mientras llegan (a ${[...new Set(arriba)].join(', ')} px de ${marcos[0]?.alto})`);
    await ventana(page, 300, 'que el navegador no cuente ningún salto de las filas');
    const saltos = (await page.evaluate(() => window.__saltos)).filter((salto) => salto.t > (marcos[0]?.t ?? Infinity)).map((salto) => salto.valor);
    ok(marcos.length > 0 && saltos.length === 0, `  sin que el navegador cuente ningún salto de sus filas (CLS): ${saltos.length ? saltos.join(', ') : 'ninguno'}`);
    await page.close();
  }
}

console.log('\n— La lente no toca el documento —');
{
  const page = await enComparaciones();
  const antes = await comp(page, (c) => ({ csv: c.servicio.sellado('comparaciones').csv, hash: c.servicio.sellado('comparaciones').huella, resumen: c.resumen() }), 'app-comparaciones');
  await chipContribucion(page, '3').click(); await asentado(page, 700);
  const despues = await comp(page, (c) => ({ csv: c.servicio.sellado('comparaciones').csv, hash: c.servicio.sellado('comparaciones').huella, resumen: c.resumen() }), 'app-comparaciones');
  ok(antes.csv === despues.csv, 'el CSV es el mismo, byte a byte, con el filtro puesto');
  ok(antes.hash === despues.hash, `y su huella no se mueve: ${antes.hash.slice(0, 16)}…`);
  ok(antes.resumen.join(' · ') === despues.resumen.join(' · '), `el bloque sigue anunciando el documento entero: «${despues.resumen.join(' · ')}»`);
  const entera = page.locator('app-huella [data-descarga-entera]');
  const describe = async () => await page.locator('#boton-descargar-comparaciones').getAttribute('aria-describedby') === await entera.getAttribute('id');
  ok(await entera.innerText() === LA_DESCARGA_VA_ENTERA && await entera.isVisible() && await describe(),
     'y lo dice el sello, junto a la descarga, a la vista y en la descripción del botón, para que nadie cuente filas y crea que faltan');
  // En el teléfono también, a la vista sin desplegar nada: allí es donde un
  // filtro haría creer que se descarga solo lo filtrado.
  await page.setViewportSize({ width: 390, height: 844 }); await asentado(page, 300);
  ok(await entera.isVisible() && await describe(),
     'en el teléfono, a la vista sin desplegar nada, y el botón la sigue diciendo');
  await page.close();
}

console.log('\n— Las reglas del libro se leen en su sello —');
{
  // Que fallan cuando toca lo prueba `transparencia`, sin navegador.
  const page = await enComparaciones();
  const real = await comp(page, (c) => ({ ...c.libro(), reglas: c.reglas() }), 'app-comparaciones');
  ok(real.reglas.every(r => r.cumple), `con el libro de verdad, las ${real.reglas.length} reglas salen`);
  ok(real.votos > 200 && real.votantes === 25, `${real.votos} votos de ${real.votantes} votantes`);

  // En verde se ven en pantalla, no solo en el objeto.
  const t = await page.locator('main').innerText();
  const REGLAS = ['Igual que se publicó', 'Ningún duelo repetido', 'Nadie juzgó la suya', 'Nadie pasó del techo', 'Un duelo abierto a la vez',
    'Cada voto cierra su duelo', 'Todo dentro de la Votación', 'Cada votante, en el censo', 'Los pesos se rehicieron cuando tocaba', 'Cadena sin romper',
    'El registro que cita es el publicado', 'La semilla se fijó al convocar', 'Cada emparejamiento sale del sorteo'];
  ok(REGLAS.every(r => t.includes(r)), `las ${REGLAS.length} se leen en la página`);
  // En el teléfono, las que se cumplen se pliegan tras el botón que las cuenta,
  // y se abren con él.
  await page.setViewportSize({ width: 390, height: 844 });
  await asentado(page, 300);
  const boton = page.locator('[data-plegar-reglas]');
  const plegadas = await page.locator('main').innerText();
  const rotulo = (await boton.innerText()).trim(), cerrado = await boton.getAttribute('aria-expanded');
  await boton.click();
  await asentado(page, 300);
  const abiertas = await page.locator('main').innerText();
  ok(rotulo === `${REGLAS.length} reglas cumplidas` && cerrado === 'false' && !REGLAS.some(r => plegadas.includes(r))
     && await boton.getAttribute('aria-expanded') === 'true' && REGLAS.every(r => abiertas.includes(r)),
     `en el teléfono, «${rotulo}» las pliega, y al pulsarlo se leen`);
  // En papel, contadas en su línea, sin el botón, que no se pulsa.
  await page.setViewportSize({ width: 718, height: 1000 });
  await page.emulateMedia({ media: 'print' });
  const papel = await page.evaluate(() => ({
    linea: document.querySelector('[data-reglas-en-papel]')?.checkVisibility() ? document.querySelector('[data-reglas-en-papel]').textContent.trim() : null,
    reglas: [...document.querySelectorAll('[data-regla]')].filter(x => x.checkVisibility()).length,
    boton: document.querySelector('[data-plegar-reglas]')?.checkVisibility() ?? false
  }));
  await page.emulateMedia({ media: 'screen' });
  ok(papel.linea === `${REGLAS.length} reglas recontadas y cumplidas` && papel.reglas === 0 && !papel.boton,
     `en papel, las que se cumplen van contadas en una línea: «${papel.linea}»`);
  await page.close();
}

console.log('\n— Por tramos, y sin recortes callados —');
{
  const page = await enComparaciones();
  const total = await comp(page, (c) => c.comparacionesLeidas().length, 'app-comparaciones');
  const tramo = await page.locator('tbody tr').count();
  ok(tramo < total, `de las ${total} comparaciones se enseñan ${tramo}: la tabla sale por tramos`);
  const btn = page.getByRole('button', { name: /Mostrar más/i });
  ok(await btn.count() === 1, 'y ofrece «mostrar más»');
  ok(new RegExp(`van ${tramo} de ${total}`, 'i').test(await btn.innerText()),
     `que dice cuántas van y cuántas hay: «${(await btn.innerText()).trim()}»`);

  // Se estrecha el tramo para no depender de su medida.
  await comp(page, (c) => c.limite.set(10), 'app-comparaciones');
  await asentado(page, 500);
  ok(await page.locator('tbody tr').count() === 10, 'con el tramo en 10, se enseñan 10');
  ok(new RegExp(`van 10 de ${total}`, 'i').test(await btn.innerText()),
     `y el botón se mueve con él: «${(await btn.innerText()).trim()}»`);
  await btn.click(); await asentado(page, 600);
  const tras = await page.locator('tbody tr').count();
  ok(tras === 70 || tras === total, `y al pulsarlo se enseñan ${tras}`);
  ok(await filaEnfocada(page) === 10, `y el foco pasa a la primera fila nueva, la undécima: ${await filaEnfocada(page)}`);
  await comp(page, (c) => c.limite.set(c.comparacionesFiltradas().length - 2), 'app-comparaciones');
  await asentado(page, 500);
  await btn.click(); await asentado(page, 600);
  ok(await btn.count() === 0 && await filaEnfocada(page) === total - 2,
     `y con el último tramo, aunque el botón se vaya: ${await filaEnfocada(page)}`);
  await page.close();
}

// ¿Están mis votos? El libro cita a quien vota por su número del censo; la sala
// se lo dice a quien mira, filtra lo suyo de un clic y lo marca en las cuatro
// tablas. La marca es de la pantalla, no del documento: la huella no se mueve.
const comoParticipanteEn = (fase = 'Clasificación', ruta = '/#/auditoria#comparaciones') => ir('Participante', fase, ruta);
// Quién mira, según lo que el servicio publica de esa persona.
const yo = (page) => svc(page, (s) => {
  const fila = s.participantes().find(p => p.nombre === s.miNombre());
  const suya = s.clasificacion().findIndex(p => p.propia && !p.retirada);
  return { nombre: s.miNombre(), numero: fila?.id, votos: fila?.votosDados,
           puesto: suya + 1, total: s.clasificacion().length,
           referentes: s.referentes().length,
           contribucion: s._contribucionesNumeradas().find(p => p.propia && !p.retirada)?.id };
});
const marcadas = (page) => page.locator('tbody tr:has(app-marca-propia)');

console.log('\n— Tus votos, sin saberte tu número —');
{
  const page = await comoParticipanteEn();
  const d = await yo(page);
  const barra = page.locator('main div').filter({ hasText: /^\s*En este libro figuras por tu número del censo/ }).last();
  ok(await barra.count() === 1 && (await barra.innerText()).includes(String(d.numero)),
     `el libro le dice a ${d.nombre} con qué número vota: el ${d.numero}, el de su fila del censo`);
  const boton = page.getByRole('button', { name: new RegExp(`^Ver solo mis ${d.votos}\\svotos$`) });
  ok(await boton.count() === 1, `y le ofrece ver solo los suyos, contados como los publica su ficha: ${d.votos}`);

  await comp(page, (c) => c.limite.set(100000), 'app-comparaciones'); await asentado(page, 500);
  const numeros = await page.locator('tbody tr').evaluateAll((filas) => filas.map(f =>
    [f.querySelector('td:last-child button')?.textContent.trim(), !!f.querySelector('app-marca-propia')]));
  const suyas = numeros.filter(([n]) => n === String(d.numero));
  ok(suyas.length > 0 && suyas.every(([, m]) => m) && numeros.filter(([, m]) => m).length === suyas.length,
     `el libro entero marca «Tú» en sus ${suyas.length} filas y en ninguna de las otras ${numeros.length - suyas.length}`);

  await boton.click(); await asentado(page, 600);
  ok(await page.evaluate(() => document.activeElement?.hasAttribute('data-ver-libro')),
     'el botón se va con la pregunta hecha, y el foco pasa a «Ver el libro entero»');
  const f = await comp(page, (c) => ({ propio: c.filtroPropio(), resumen: c.resumenFiltro(),
    todas: c.comparacionesFiltradas().every(v => v.votante === String(c.miNumero())) }), 'app-comparaciones');
  ok(f.propio && f.todas, 'pulsarlo deja sus comparaciones y solo las suyas');
  ok(f.resumen === `${d.votos} votos emitidos`, `y lo resume con la cifra de su ficha: «${f.resumen}»`);
  const rotulo = page.locator('main div').filter({ has: page.getByRole('button', { name: /Ver el libro entero/ }) }).last();
  ok(/^\s*Tus votos/i.test(await rotulo.innerText()), 'la barra del filtro lo llama «Tus votos», no «Votante»');
  ok(await marcadas(page).count() === await page.locator('tbody tr').count(), 'con todas sus filas marcadas');

  await page.getByRole('button', { name: /Ver el libro entero/ }).click(); await asentado(page, 500);
  ok(await comp(page, (c) => c.filtro() === null, 'app-comparaciones') && await boton.count() === 1,
     'y «Ver el libro entero» vuelve al libro, con el atajo otra vez a mano');
  ok(await page.evaluate(() => document.activeElement?.hasAttribute('data-ver-mis-votos')), 'y con el foco otra vez en él');

  await page.goto(URL + '/#/panel'); await quieto(page);
  await page.getByRole('link', { name: 'Tus votos', exact: true }).click(); await quieto(page);
  ok(await comp(page, (c) => c.filtroPropio(), 'app-comparaciones'), 'y «Tus votos», en su Inicio, llega al libro ya con los suyos');
  await page.close();
}

console.log('\n— En el teléfono, preguntar desde «Tus votos» dice a la vista qué se ve —');
{
  // La fila desde la que se pregunta no se mueve, y la barra del filtro, con el
  // texto de la contribución, va encima de la tabla: con decenas de duelos por
  // delante, en el teléfono queda a miles de píxeles. Se pregunta por la que
  // más lleva por delante de uno de los votos propios.
  const page = await ir('Participante', 'Clasificación', '/#/panel', { viewport: { width: 390, height: 664 }, tactil: true });
  await page.getByRole('link', { name: 'Tus votos', exact: true }).click(); await quieto(page);
  const caso = await comp(page, (c) => {
    const todas = c.comparacionesLeidas();
    const casos = c.comparacionesFiltradas().flatMap((v, i) => v.contendientes.map((id) => ({ i, id,
      delante: todas.filter((w) => w.n < v.n && w.contendientes.includes(id)).length })));
    const lejos = casos.reduce((a, b) => b.delante > a.delante ? b : a);
    return { ...lejos, texto: c.servicio.contribuciones().find((p) => String(p.id) === lejos.id).texto };
  }, 'app-comparaciones');
  const distintivo = page.locator('app-comparaciones tbody tr.fila-cuerpo').nth(caso.i).getByRole('button', { name: `${caso.id}: ver sus duelos`, exact: true });
  await distintivo.click(); await quieto(page);
  const mirar = () => page.evaluate(() => {
    const barra = document.querySelector('[data-ver-libro]')?.parentElement.getBoundingClientRect(), aviso = document.querySelector('app-comparaciones [data-burbuja]');
    const r = aviso?.getBoundingClientRect(), arriba = document.querySelector('app-barra-aplicacion').getBoundingClientRect().bottom;
    return { barra: barra ? Math.round(arriba - barra.bottom) : null, dice: aviso?.textContent.trim() ?? '',
      aLaVista: !!r && r.top >= arriba && r.bottom <= document.querySelector('app-navegacion-inferior nav').getBoundingClientRect().top };
  });
  const lejos = await mirar();
  ok(lejos.barra > 0 && lejos.aLaVista && lejos.dice === `Se ven solo los duelos de la contribución ${caso.id}: «${citaCorta(caso.texto)}».`,
     `pulsada la ${caso.id} desde uno de sus votos, con ${caso.delante} duelos por delante, la barra queda ${lejos.barra} px por encima de lo que se ve, y lo dice un aviso: «${lejos.dice}»`);
  await page.locator('app-comparaciones tbody button:focus').click(); await quieto(page);
  const deshecho = await mirar();
  ok(deshecho.barra === null && deshecho.dice === '', 'y volver a pulsarla la deshace y lo retira');
  // Con la barra a la vista, el aviso repetiría lo que dice ella.
  await page.evaluate(() => scrollTo(0, 0));
  await page.locator('app-comparaciones tbody tr.fila-cuerpo').first().getByRole('button').first().click(); await quieto(page);
  const cerca = await mirar();
  ok(cerca.barra !== null && cerca.barra <= 0 && cerca.dice === '', 'desde la primera fila, con la barra a la vista, no sale');
  await page.close();
}

console.log('\n— Quien agota sus comparaciones sabe que podrá comprobarlas —');
{
  const page = await comoParticipanteEn('Votación', '/#/panel');
  await svc(page, (s) => s.activarConCodigo(s.estadoDeLaCuenta(s.miNombre()).codigo ?? '') === 'ok');
  const hecho = { ...await agotarElTecho(page), modo: invitacionAlModo(...await svc(page, (s) => [s.queOfreceElModo(), s.contribucionesVivas()])) };
  await page.goto(URL + '/#/votar'); await quieto(page);
  const t = await page.locator('main').innerText();
  ok(hecho.techo > 0 && hecho.emitidos === hecho.techo && /Ya has emitido todos tus votos/.test(t) && /Gracias por participar\./.test(t),
     `emite sus ${hecho.emitidos} comparaciones y la sala lo dice y se despide`);
  ok(hecho.modo === 'Como miembro de la casa, ya has juzgado todos tus duelos.',
     `y el modo participación no le promete otro voto: «${hecho.modo}»`);
  ok(/tus votos saldrán uno a uno en el libro de Comparaciones y podrás comprobar que están todos/.test(t),
     'diciéndole que sus votos se publicarán uno a uno, para comprobarlos');
  ok(await page.locator('main a:is([href^="http"], [href^="mailto:"])').count() === 0,
     'y la DEMO no le pide una opinión ni le remite a ningún sitio donde contar nada');
  const plegados = page.getByRole('button', { name: 'Tus comprobantes' });
  ok(/Se pierden al cerrar la pestaña: puedes llevártelos en «Tus comprobantes»\./.test(t) && await plegados.count() === 1
     && await plegados.getAttribute('aria-expanded') === 'false',
     'y que se pierden al cerrar la pestaña, con «Tus comprobantes» plegado en el cartel');
  await plegados.click(); await asentado(page, 300);
  ok(await page.locator('[data-descargar-comprobantes]').isVisible(), 'desplegado, con el botón que se los lleva');
  await page.close();
}

console.log('\n— El acuse de cada voto: lo guarda el dispositivo, y el libro publicado lo lleva —');
{
  // Quien vota se lleva el eslabón de su fila (`Acuse`), fuera de lo que
  // guarda el servicio; al cierre, Transparencia lo busca en el libro. Una
  // reescritura de una fila de antes, con la cadena rehecha entera, cuadra,
  // pero el acuse ya no está.
  const page = await comoParticipanteEn('Votación', '/#/panel');
  await svc(page, (s) => s.activarConCodigo(s.estadoDeLaCuenta(s.miNombre()).codigo ?? '') === 'ok');
  const d = await svc(page, (s, atrasar) => {
    const id = s.comicioActivo(), servidos = [];
    const votar = () => {
      const par = s.proponerComparacion();
      atrasar(s);
      if (par) servidos.push([par[0].id, par[1].id]);
      return !!par && s.votar(par[0].id, par[1].id) === 'ok';
    };
    const sinAcuse = s.miAcuse();
    const previas = s.comicio(id).libro.filter(f => f.votante === s.miNombre()).length;
    const primero = votar(), acuse1 = s.miAcuse(), n1 = s.comicio(id).libro.length;
    const segundo = votar(), acuse2 = s.miAcuse(), n2 = s.comicio(id).libro.length;
    const guardados = JSON.parse(sessionStorage.getItem('zovilop.acuses') ?? '[]');
    const justificantes = s.misJustificantes(), justificantesGuardados = JSON.parse(sessionStorage.getItem('zovilop.justificantes') ?? '[]');
    const sinTestigo = s.miTestigo();
    s.viajarDias(s.diasDeFase());
    return { yo: s.miNombre(), id, sinAcuse, primero, segundo, acuse1, acuse2, n1, n2, guardados, fase: s.fase(),
      previas, justificantes, justificantesGuardados, servidos,
      sinTestigo, testigo: s.miTestigo(), testigos: JSON.parse(sessionStorage.getItem('zovilop.testigos') ?? '[]'),
      cerrado: !!s.comicio(id).cierre, filasAlCierre: s.comicio(id).libro.length };
  });
  ok(d.sinAcuse === null && d.primero && d.segundo && d.acuse1?.fila === d.n1 && d.acuse2?.fila === d.n2
     && /^[0-9a-f]{64}$/.test(d.acuse2.eslabon) && d.acuse1.eslabon !== d.acuse2.eslabon,
     `al votar, el dispositivo guarda el acuse del voto, con su fila (${d.acuse1?.fila}, luego ${d.acuse2?.fila}) y su eslabón`);
  ok(d.guardados.length === 1 && d.guardados[0].de === d.yo && d.guardados[0].comicio === d.id
     && d.guardados[0].eslabon === d.acuse2.eslabon,
     'uno por persona y comicio, el del último voto, en su propia clave del almacén: encadena todos los anteriores');
  const jf = d.justificantes?.filas ?? [];
  ok(jf.length === 4 && jf.at(-1).fila === d.n2 && jf.at(-1).eslabon === d.acuse2.eslabon && jf[1].fila === d.n1
     && d.justificantes.previas === d.previas && d.justificantesGuardados.length === 1 && d.justificantesGuardados[0].de === d.yo,
     `y de cada duelo servido y cada voto, su justificante: ${jf.length} filas (${jf.map(f => f.fila).join(', ')}), con ${d.previas} de antes`);
  // Con lo que vio en cada una: la pareja, en el orden en que se le enseñó, y
  // la que eligió. Es lo que delata un voto escrito del revés desde el
  // principio, que lleva el eslabón que se le dio.
  const vistas = d.servidos.flatMap(([a, b]) => [`${a} vs. ${b}`, `Gana ${a}`]);
  ok(jf.map(f => f.accion).join('|') === vistas.join('|') && d.justificantesGuardados[0].filas.map(f => f.accion).join('|') === vistas.join('|'),
     `con lo que vio en cada fila, también en su clave del almacén: ${jf.map(f => `«${f.accion}»`).join(', ')}`);
  // Y al cerrarse la votación con la sesión abierta, el testigo: cómo acababa
  // el libro antes de escribirse el cierre. Aquí, en su voto.
  ok(d.sinTestigo === null && d.cerrado && d.testigo?.filas === d.n2 && d.testigo?.filas === d.filasAlCierre
     && d.testigo?.eslabon === d.acuse2.eslabon && d.testigos.length === 1 && d.testigos[0].de === d.yo && d.testigos[0].comicio === d.id,
     `al cerrarse la votación, el dispositivo anota su testigo en su propia clave: ${d.testigo?.filas} filas, y el eslabón de la última`);

  await page.goto(URL + '/#/auditoria#comparaciones'); await quieto(page);
  const cerrado = await comp(page, (c) => ({
    fase: c.servicio.fase(), acuse: c.acuse(), testigo: c.testigo(), reglas: c.libro().reglas,
    fila: c.libroLeido().filas.find(f => f.id === c.servicio.miAcuse()?.fila)
  }), 'app-comparaciones');
  const regla = (r, texto) => r.reglas.find(x => x.regla === texto);
  ok(cerrado.acuse?.esta && cerrado.fila?.eslabon === d.acuse2.eslabon && regla(cerrado, 'Tu acuse, en su fila')?.cumple
     && regla(cerrado, 'Cadena sin romper')?.cumple,
     `cerrada la votación (${cerrado.fase}), el libro publicado lleva el acuse en su fila, la ${cerrado.fila?.id}, y la cadena entera se rehace`);
  const dicho = await page.locator('[data-mi-acuse]').innerText().catch(() => '');
  ok(dicho === `El acuse de tu último voto, el de la fila ${d.acuse2.fila}, está en el libro.`, `y la página se lo dice: «${dicho}»`);
  const mias = await page.locator('[data-mis-filas]').innerText().catch(() => '');
  ok(regla(cerrado, 'Nada tuyo que no vieras')?.cumple && /^Este dispositivo guardó también el justificante de cada duelo y voto tuyo, con lo que viste en él\. El libro te atribuye las 4 filas que viste(, más \d+ de antes,)? y ninguna más\.$/.test(mias),
     `el libro le atribuye las filas de sus justificantes, como las vio, y ninguna más: «${mias}»`);
  const visto = await page.locator('[data-mi-testigo]').innerText().catch(() => '');
  ok(cerrado.testigo?.esta && regla(cerrado, 'Acaba como lo anotó tu dispositivo')?.cumple && /^Al cerrarse la votación, este dispositivo anotó cómo acababa el libro, su testigo del cierre: [\d.\s]+ filas, y así acaba el libro publicado\.$/.test(visto),
     `y el libro publicado acaba en el testigo del cierre: «${visto}»`);
  ok(await page.locator('[data-reclamar]').count() === 0, 'mientras todo cuadra, no le pide reclamar nada');

  const plegados = page.getByRole('button', { name: 'Tus comprobantes' });
  ok(await plegados.count() === 1 && await plegados.getAttribute('aria-expanded') === 'false', 'sus comprobantes, plegados bajo el sello');
  await plegados.click(); await asentado(page, 300);
  const mostrados = await page.locator('[data-comprobante]').evaluateAll(els => els.map(e => [e.getAttribute('data-comprobante'), e.innerText]));
  ok(mostrados.map(([q]) => q).join() === 'acuse,justificantes,testigo,registro'
     && mostrados[0][1].includes(`La fila ${d.acuse2.fila} del libro`) && (await page.locator('[data-justificante]').count()) === 4
     && /4 filas que vio este dispositivo(, tras \d+ filas? que el libro ya te atribuía)?\. Sus eslabones van en el fichero que te descargas\. Esto dice cada una:/.test(mostrados[1][1])
     && /^Tu testigo del registro\n[\d.]+ actas del registro administrativo\. La última, con el eslabón /.test(mostrados[3][1]),
     `desplegados, su acuse, sus justificantes (una fila por cada uno), su testigo del cierre y el del registro, que anotó al concluir: ${mostrados.map(([q]) => q).join(', ')}`);
  const copias = await page.locator('[data-comprobante] [data-copiar]').evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label') ?? b.textContent.trim()));
  ok(copias.join() === 'Copiar el eslabón de mi último voto,Copiar el eslabón del cierre,Copiar el eslabón del registro',
     `cada huella, con su «Copiar», que dice de cuál es: ${copias.join(', ')}`);
  const boton = page.locator('[data-descargar-comprobantes]');
  const { nombre, octetos } = await descargar(page, boton);
  const llevados = JSON.parse(octetos);
  ok(nombre === 'comprobantes-asamblea-general.json' && llevados.documento === 'comprobantes' && llevados.version === 1
     && llevados.comicio === 'Asamblea general' && llevados.casa === 'Ateneo de Valdebruma' && llevados.persona === d.yo
     && llevados.acuse?.fila === d.acuse2.fila && llevados.acuse?.eslabon === d.acuse2.eslabon
     && llevados.justificantes?.filas.map(f => f.accion).join('|') === vistas.join('|')
     && llevados.testigo?.filas === d.testigo.filas && llevados.hoja === null && llevados.registro?.actas >= 1 && /^[0-9a-f]{64}$/.test(llevados.registro?.eslabon),
     `y se los lleva en «${nombre}», junto a los documentos: lo que guardó su dispositivo, con el comicio, la casa y su nombre`);
  const fallida = await descargaQueFalla(page, boton, page.locator('[data-comprobantes-fallidos]'));
  ok(fallida.dice.includes('No se ha podido iniciar la descarga. Vuelve a pulsar «Descargar mis comprobantes»'),
     'si el navegador no deja descargarlo, lo dice con una alerta junto al botón');
  ok(/\.json$/.test(fallida.nombre) && fallida.seVa, 'y al reintentar, sale y el aviso se va');

  // El servicio reescribe el primer voto del libro, uno sembrado, con el otro
  // ganador: la cadena se rehace sola, porque sale de las filas, y cuadra.
  const tocado = await comp(page, (c) => {
    const s = c.servicio, id = s.comicioActivo();
    const libro = s.comicio(id).libro;
    const voto = libro.find(f => f.tipo === 'voto');
    const duelo = libro.find(f => f.n === voto.duelo);
    const otro = duelo.contendientes.find(x => x !== voto.gana);
    s.enComicio(id, co => ({ ...co, libro: co.libro.map(f => f.n === voto.n ? { ...f, gana: otro } : f) }));
    return { acuse: c.acuse(), testigo: c.testigo(), reglas: c.libro().reglas };
  }, 'app-comparaciones');
  await quieto(page);
  ok(regla(tocado, 'Cadena sin romper')?.cumple && !tocado.acuse?.esta
     && !regla(tocado, 'Tu acuse, en su fila')?.cumple && regla(tocado, 'Tu acuse, en su fila')?.falla === 'Tu acuse no está',
     'si el servicio reescribe una fila de antes y rehace la cadena entera, la cadena cuadra, pero el acuse ya no está, y la regla lo dice');
  const alarma = await page.locator('[data-mi-acuse]').innerText().catch(() => '');
  ok(/^El acuse de tu último voto no está en el libro: la fila \d+ no lleva el eslabón que guardó este dispositivo al votar/.test(alarma),
     `y la página también: «${alarma.slice(0, 90)}…»`);
  const reclamo = await page.locator('[data-reclamar]').evaluateAll(ps => ps.map(p => ({ texto: p.innerText.trim(), destino: p.querySelector('a')?.getAttribute('href') })));
  ok(reclamo.length === 1 && reclamo[0].texto === 'Tus comprobantes lo prueban: descárgalos y reclámalo ante quien dice A quién acudir, en el Centro de ayuda.'
     && reclamo[0].destino === '#/ayuda#recurso',
     `y le dice qué hacer, con el enlace a quien acudir: «${reclamo[0]?.texto}», a ${reclamo[0]?.destino}`);
  ok(regla(tocado, 'Nada tuyo que no vieras')?.falla === '4 filas tuyas tocadas',
     'y sus cuatro filas, que vienen después de la tocada, ya no llevan el eslabón de su justificante');
  // Y un duelo más a su nombre, que nunca se le sirvió: encadenado, fechado
  // antes del cierre, y de más.
  const deMas = await comp(page, (c) => {
    const s = c.servicio, id = s.comicioActivo(), yo = s.miNombre();
    const suyo = s.comicio(id).libro.findLast(f => f.votante === yo && f.tipo === 'emparejamiento');
    const n = Math.max(...s.comicio(id).libro.map(f => f.n)) + 1;
    const fechada = Math.max(...s.comicio(id).libro.map(f => f.fechada)) + 1000;
    s.enComicio(id, co => ({ ...co, libro: [...co.libro, { ...suyo, n, duelo: n, fechada, escrita: fechada }] }));
    return { reglas: c.libro().reglas, filas: c.justificantes() };
  }, 'app-comparaciones');
  await quieto(page);
  ok(regla(deMas, 'Nada tuyo que no vieras')?.falla === '1 fila tuya que no viste' && deMas.filas?.deMas === 1,
     'y un duelo a su nombre que nunca se le sirvió, aunque encadenado, no lo vio su dispositivo: la regla lo dice');
  const otroFinal = await page.locator('[data-mi-testigo]').innerText().catch(() => '');
  ok(!tocado.testigo?.esta && regla(tocado, 'Acaba como lo anotó tu dispositivo')?.falla === 'No acaba como lo anotó tu dispositivo' && !regla(tocado, 'Acaba como lo anotó tu dispositivo')?.cumple
     && /^Al cerrarse la votación, este dispositivo anotó cómo acababa el libro, su testigo del cierre: [\d.\s]+ filas\. El libro publicado ya no acaba así/.test(otroFinal),
     `y el testigo del cierre tampoco: el último eslabón ya no es el que vio al concluir («${otroFinal.slice(0, 70)}…»)`);
  await page.close();
}

console.log('\n— La hoja de lo firmado: la guarda el dispositivo, y la lista congelada y la publicada la llevan —');
{
  // Quien firma se lleva la hoja de lo que firmó (`HojaFirmada`), con la sal que
  // sacó su dispositivo, su nombre y su texto. Desde la Votación, Contribuciones
  // la busca en la lista congelada que ofrece descargar, solo con las hojas, y
  // al cierre, en la lista publicada. Si el servicio cambiara después su texto,
  // aunque rehiciera la hoja y la huella de la lista, que cuadrarían, la suya ya
  // no estaría.
  const page = await comoParticipanteEn('Publicación', '/#/panel');
  await svc(page, (s) => s.activarConCodigo(s.estadoDeLaCuenta(s.miNombre()).codigo ?? '') === 'ok');
  const d = await svc(page, (s, atrasarDuelo, atrasarSala) => {
    const id = s.comicioActivo(), yo = s.miNombre();
    // Como desde la sala: abierta y con su espera cumplida.
    const firmar = (texto) => { s.abrirSalaDeFirma(); atrasarSala(s); return s.publicar(texto, yo) === 'ok'; };
    const guardadas = () => JSON.parse(sessionStorage.getItem('zovilop.hojas') ?? '[]');
    const sinHoja = s.miHojaFirmada();
    const primera = firmar('Propongo que las actas se lean en voz alta al empezar cada sesión del consejo.');
    const hoja1 = s.miHojaFirmada()?.hoja ?? null;
    const sal1 = s.comicio(id).contribuciones.find(p => p.firmante === yo)?.sal;
    const retirada = s.retirar() === 'ok';
    const trasRetirar = { hoja: s.miHojaFirmada(), guardadas: guardadas().length };
    const segunda = firmar('Propongo que el orden del día se publique una semana antes de cada sesión del consejo.');
    const hoja2 = s.miHojaFirmada()?.hoja ?? null;
    const suya = s.comicio(id).contribuciones.find(p => p.firmante === yo);
    const enLaPestana = guardadas();
    // A la Votación, con la lista congelada.
    s.viajarDias(s.diasDeFase());
    return { yo, id, sinHoja, primera, hoja1, sal1, retirada, trasRetirar, segunda, hoja2,
      suya: suya && { hoja: suya.hoja, sal: suya.sal }, enLaPestana, fase: s.fase() };
  });
  ok(d.sinHoja === null && d.primera && /^[0-9a-f]{64}$/.test(d.hoja1 ?? ''),
     'al firmar, el dispositivo guarda la hoja de lo firmado');
  ok(d.retirada && d.trasRetirar.hoja === null && d.trasRetirar.guardadas === 0,
     'al retirar la contribución, la hoja se va también de su clave del almacén: ya no hay nada que buscar en la lista');
  ok(d.segunda && d.hoja2 && d.hoja2 !== d.hoja1 && d.suya?.hoja === d.hoja2 && d.suya?.sal !== d.sal1
     && d.enLaPestana.length === 1 && d.enLaPestana[0].de === d.yo && d.enLaPestana[0].comicio === d.id && d.enLaPestana[0].hoja === d.hoja2,
     'y al volver a firmar, la nueva, con otra sal: una por persona y comicio, la de la última firma');
  ok(d.enLaPestana[0].sal === d.suya?.sal && d.enLaPestana[0].texto === 'Propongo que el orden del día se publique una semana antes de cada sesión del consejo.',
     'con la sal que sacó su dispositivo y el texto que firmó: con ellos distingue su texto tachado por un olvido de uno cambiado');

  await page.goto(URL + '/#/auditoria#contribuciones'); await quieto(page);
  const regla = (c, texto) => c.reglas.find(x => x.regla === texto);
  const descargarLista = page.locator('[data-descargar-lista]');
  const lista = await descargar(page, descargarLista), bajada = lista.octetos.toString('utf8');
  const enVotacion = await svcCon(page, (s, bajada) => ({ fase: s.fase(), huella: s.listaHuellaPublicada(), fichero: s.ficheroDeLaListaCongelada(),
    textos: s.comicio(s.comicioActivo()).contribuciones.filter(p => bajada.includes(p.texto)).length }), bajada);
  const hojas = bajada.split('\n').slice(1).map(l => l.split(',')[1]?.replaceAll('"', ''));
  ok(enVotacion.fase === 'Votación' && lista.nombre === enVotacion.fichero && /^lista-congelada-[a-z0-9-]+\.csv$/.test(enVotacion.fichero)
     && bajada.startsWith('"ID","Hoja"\n') && huellaHex(lista.octetos) === enVotacion.huella && hojas.includes(d.hoja2) && enVotacion.textos === 0,
     `en la Votación se descarga la lista congelada, «${lista.nombre}»: ${hojas.length} hojas, entre ellas la suya, sin ningún texto, y su SHA-256 es la huella de la congelación`);
  const congelada = await comp(page, (c) => c.listaCongelada(), 'app-contribuciones');
  ok(regla(congelada, 'La lista da su huella')?.cumple && regla(congelada, 'Tu hoja, en la lista')?.cumple
     && (await page.locator('[data-lista-congelada]').innerText()).includes('Tu hoja, en la lista'),
     'y al lado del botón lo dice: la lista da su huella, y lleva su hoja');
  const sinLista = await descargaQueFalla(page, descargarLista, page.locator('[data-lista-fallida]'));
  ok(sinLista.dice.includes('No se ha podido iniciar la descarga. Vuelve a pulsar «Descargar la lista congelada»'),
     'si el navegador no deja descargarla, lo dice con una alerta junto al botón');
  ok(sinLista.nombre === enVotacion.fichero && sinLista.seVa, 'y al reintentar, sale y el aviso se va');

  // El servicio deja fuera su contribución: la lista ya no da la huella, ni
  // lleva su hoja. Si además rehace la huella de la congelación con la lista
  // sin ella, la huella cuadra, y solo quien firmó sabe que falta. Luego, todo
  // como estaba.
  const fuera = await svc(page, async (s) => {
    const id = s.comicioActivo(), yo = s.miNombre(), antes = s.comicio(id);
    const sha256 = async (t) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))]
      .map(b => b.toString(16).padStart(2, '0')).join('');
    // Lo que dice al lado del botón, en cuanto cambia (dos segundos a lo sumo).
    const leer = () => document.querySelector('[data-lista-congelada]')?.innerText ?? '';
    const cuandoCambie = async (antes) => {
      for (let k = 0; k < 40 && leer() === antes; k++) await new Promise(r => setTimeout(r, 50));
      return leer();
    };
    const inicial = leer();
    s.enComicio(id, c => ({ ...c, contribuciones: c.contribuciones.filter(p => p.firmante !== yo) }));
    const sinLaSuya = await cuandoCambie(inicial);
    const reclamo = document.querySelector('[data-reclamar]');
    const queHacer = { texto: reclamo?.innerText.trim(), destino: reclamo?.querySelector('a')?.getAttribute('href') };
    const huella = await sha256(s.listaCongeladaCSV());
    s.enComicio(id, c => ({ ...c, congelacion: { ...c.congelacion, huellas: { ...c.congelacion.huellas, lista: huella } } }));
    const rehecha = await cuandoCambie(sinLaSuya);
    s.enComicio(id, () => antes);
    return { sinLaSuya, queHacer, rehecha, deVuelta: await cuandoCambie(rehecha) };
  });
  ok(/La lista no da su huella/.test(fuera.sinLaSuya) && /Tu hoja no está/.test(fuera.sinLaSuya),
     'si el servicio deja fuera su contribución, la lista ya no da su huella, ni lleva su hoja');
  ok(fuera.queHacer.texto === 'Este dispositivo guardó la hoja de lo que firmaste, y la lista no la lleva. Tus comprobantes lo prueban: descárgalos en Comparaciones y reclámalo ante quien dice A quién acudir, en el Centro de ayuda.'
     && fuera.queHacer.destino === '#/ayuda#recurso',
     `y bajo las reglas le dice qué hacer, con el enlace a quien acudir: «${fuera.queHacer.texto}»`);
  ok(/La lista da su huella/.test(fuera.rehecha) && /Tu hoja no está/.test(fuera.rehecha)
     && /La lista da su huella/.test(fuera.deVuelta) && /Tu hoja, en la lista/.test(fuera.deVuelta),
     'y si rehace también la huella de la congelación, la huella cuadra, pero su hoja sigue sin estar: solo lo sabe quien firmó');

  await svc(page, (s) => s.viajarDias(s.diasDeFase()));
  await page.goto(URL + '/#/auditoria#contribuciones'); await quieto(page);
  const fase = await svc(page, (s) => s.fase());
  const cerrada = await comp(page, (c) => c.comprobacion(), 'app-contribuciones');
  ok(fase === 'Clasificación' && regla(cerrada, 'Tu hoja, en la lista')?.cumple
     && regla(cerrada, 'Cada texto, con su firma')?.cumple && regla(cerrada, 'La lista da su huella')?.cumple
     && await page.locator('[data-lista-congelada]').count() === 0,
     `al cierre (${fase}), la lista publicada lleva su hoja, la de la última firma, y la regla lo dice; la congelada, ya en ella, no se ofrece aparte`);

  // Y «Tus comprobantes» la enseña, con su sal, y cada una con su «Copiar».
  await page.goto(URL + '/#/auditoria#comparaciones'); await quieto(page);
  await page.getByRole('button', { name: 'Tus comprobantes' }).click(); await asentado(page, 300);
  const suHoja = page.locator('[data-comprobante="hoja"]');
  const copian = await suHoja.locator('[data-copiar]').allInnerTexts();
  ok(copian.join() === 'Copiar la hoja,Copiar la sal' && (await suHoja.innerText()).replace(/\s+/g, '').includes(d.hoja2),
     `en «Tus comprobantes», su hoja entera y su sal, cada una con su «Copiar»: ${copian.join(', ')}`);
  await page.goto(URL + '/#/auditoria#contribuciones'); await quieto(page);

  // El servicio cambia el texto de su contribución y lo rehace todo: su hoja,
  // con la misma sal, y la huella de la lista congelada. Las demás reglas
  // cuadran; la hoja que guardó su dispositivo ya no está.
  const texto = 'Propongo que el orden del día lo fije la presidencia sin consultar a nadie.';
  const tocada = { texto, hoja: huellaHex(`${d.suya.sal}:"${d.yo}","${texto}"`) };
  await svcCon(page, (s, tocada) => s.enComicio(s.comicioActivo(), c => ({ ...c,
    contribuciones: c.contribuciones.map(p => p.firmante === s.miNombre() ? { ...p, ...tocada } : p) })), tocada);
  await quieto(page);
  const huella = await comp(page, (c) => c.comprobacion().huella, 'app-contribuciones');
  await svcCon(page, (s, nueva) => s.enComicio(s.comicioActivo(), c => ({ ...c, congelacion: { ...c.congelacion,
    huellas: { ...c.congelacion.huellas, lista: nueva } } })), huella);
  await quieto(page);
  const alterada = await comp(page, (c) => c.comprobacion(), 'app-contribuciones');
  ok(tocada.hoja !== d.hoja2 && regla(alterada, 'Cada texto, con su firma')?.cumple && regla(alterada, 'La lista da su huella')?.cumple
     && !regla(alterada, 'Tu hoja, en la lista')?.cumple && regla(alterada, 'Tu hoja, en la lista')?.falla === 'Tu hoja no está',
     'si el servicio cambia su texto y rehace la hoja y la huella de la lista, todo cuadra, salvo su hoja, que ya no está: la regla lo dice');
  const queHacer = page.locator('[data-reclamar]');
  ok(await queHacer.count() === 1 && (await queHacer.innerText()).trim() === 'Este dispositivo guardó la hoja de lo que firmaste, y el documento no la lleva. Tus comprobantes lo prueban: descárgalos en Comparaciones y reclámalo ante quien dice A quién acudir, en el Centro de ayuda.'
     && await queHacer.locator('a').getAttribute('href') === '#/ayuda#recurso',
     'y bajo el sello le dice qué hacer, con el enlace a quien acudir');
  await page.close();
}

// Filas del libro filtrado por los votos de quien mira, o 0 si no se abrió así:
// la barra dice «Tus votos» y cada fila lleva su número.
const filtradoPorMi = async (page) => {
  const barra = await page.getByText('Tus votos', { exact: true }).count();
  const mio = await svc(page, (s) => String(s.numeroEnElCenso({ nombre: s.miNombre() })));
  const filas = await page.locator('app-tabla-comparaciones tbody tr button[aria-label$=": ver sus votos"]').allInnerTexts();
  return barra === 1 && filas.every(t => t.trim() === mio) ? filas.length : 0;
};

console.log('\n— Y la sala cerrada le dice dónde comprobarlos —');
{
  const page = await comoParticipanteEn('Clasificación', '/#/votar');
  const aviso = page.locator('app-cartel p').filter({ hasText: /votos? están? en el libro de/ });
  const votos = ((await aviso.innerText().catch(() => '')).match(/Tus (\d+) votos están/) || [])[1];
  ok(await aviso.count() === 1 && !!votos, `la sala de votación cerrada le dice que sus ${votos} votos están en el libro`);
  await aviso.getByRole('link', { name: 'Comparaciones' }).click(); await quieto(page);
  ok(page.url().endsWith('#comparaciones') && await filtradoPorMi(page) === Number(votos),
     `y el enlace lo deja en el libro con solo sus votos, ya filtrados: ${votos}, la misma cifra`);

  console.log('\n— Y el perfil, que las cuenta, dice dónde comprobarlas —');
  const enElPerfil = async () => { await page.goto(URL + '/#/mi-perfil'); await quieto(page); };
  await enElPerfil();
  // La cifra a la vista («12/20»); la que se oye va aparte, con «de».
  const cifra = (await page.locator('[data-dato="comparaciones"] [data-cifra]').innerText()).trim().match(/^(\d+)\/\d+$/)?.[1];
  const enlace = page.getByRole('link', { name: 'Comprobarlas en el libro' });
  ok(!!cifra && await enlace.count() === 1, `el perfil cuenta ${cifra} comparaciones y ofrece comprobarlas`);
  await enlace.click(); await quieto(page);
  ok(await filtradoPorMi(page) === Number(cifra),
     `y el libro se abre con solo esas ${cifra}, ya filtradas`);

  await enElPerfil();
  const suya = await svc(page, (s) => s._contribucionesNumeradas().find(p => p.propia && !p.retirada)?.id ?? null);
  const verla = page.getByRole('link', { name: 'Verla publicada' });
  ok(suya !== null && await verla.count() === 1, `el perfil ofrece ver publicada su contribución, la ${suya}`);
  const puesto = await svc(page, (s) => {
    const orden = s.clasificacion();
    const i = orden.findIndex(p => p.propia && !p.retirada);
    return `Puesto ${i + 1} de ${orden.length}` + (i < s.referentes().length ? ', entre los referentes' : '');
  });
  ok((await page.locator('[data-mi-puesto]').innerText()).trim() === puesto, `y dice su puesto: «${puesto}»`);
  await verla.click(); await quieto(page);
  const filas = await page.locator('app-contribuciones tbody tr').count();
  ok(page.url().includes('#contribuciones') && await page.locator('#buscar-contribuciones').inputValue() === '#' + suya
     && filas === 1 && await page.locator('app-contribuciones tbody app-marca-propia').count() === 1,
     `y abre Contribuciones con ella sola, buscada por «#${suya}»`);

  const antes = await comoParticipanteEn('Votación', '/#/panel');
  const emitidos = await svc(antes, (s, atrasar) => {
    s.activarConCodigo(s.estadoDeLaCuenta(s.miNombre()).codigo ?? '');
    const par = s.proponerComparacion(); atrasar(s); s.votar(par[0].id, par[1].id);
    return s.actividadPropia().votosDados;
  });
  await antes.goto(URL + '/#/mi-perfil'); await quieto(antes);
  ok(emitidos === 1 && await antes.getByRole('link', { name: 'Comprobarlas en el libro' }).count() === 0,
     'con la votación abierta no se ofrece, aunque ya haya un voto: el libro aún no se publica');
  ok(await antes.getByRole('link', { name: 'Verla publicada' }).count() === 0,
     'ni su contribución, que tampoco se publica hasta el cierre');
  ok(await antes.locator('[data-mi-puesto]').count() === 0, 'ni su puesto, que aún no hay clasificación');
  const juzgar = antes.getByRole('link', { name: 'Seguir votando' });
  ok(await juzgar.count() === 1, 'con comparaciones pendientes y un voto emitido, el perfil ofrece «Seguir votando»');
  await juzgar.click(); await quieto(antes);
  ok(antes.url().endsWith('#/votar'), 'y lleva a la sala de votación');
  const firmante = await svc(antes, (s) => {
    // La lista de la sala, que existe ya: la publicada aún está vacía.
    const autor = s._contribucionesNumeradas().find(p => !p.retirada).firmante;
    s._sesion.update(z => ({ ...z, nombre: autor }));
    return { autor, suya: s._contribucionesNumeradas().some(p => p.propia && !p.retirada), publicos: s.resultadosPublicos() };
  });
  await antes.goto(URL + '/#/mi-perfil'); await quieto(antes);
  ok(firmante.suya && !firmante.publicos && await antes.locator('[data-mi-contribucion], [data-mi-puesto]').count() === 0,
     `ni enlace ni puesto para ${firmante.autor}, que firmó la suya antes del cierre: la lista aún no se ha publicado`);
  await antes.close();

  // El corte de los referentes es el del servicio: a cada lado, la última que
  // entra y la primera que se queda fuera, cada una con la cuenta de su autor.
  await enElPerfil();
  const lados = await svc(page, (s) => {
    const orden = s.clasificacion(), n = s.referentes().length;
    return { n, de: orden.length, dentro: orden[n - 1]?.firmante, fuera: orden[n]?.firmante };
  });
  ok(lados.n > 0 && !!lados.dentro && !!lados.fuera, `con ${lados.n} referentes de ${lados.de}`);
  for (const [quien, puesto, entre] of [[lados.dentro, lados.n, true], [lados.fuera, lados.n + 1, false]]) {
    await svcCon(page, (s, nombre) => s._sesion.update(z => ({ ...z, nombre })), quien); await quieto(page);
    const texto = (await page.locator('[data-mi-puesto]').innerText()).trim();
    ok(texto === `Puesto ${puesto} de ${lados.de}` + (entre ? ', entre los referentes' : ''),
       `${quien}, ${puesto}.ª, lee «${texto}»`);
  }
  await page.close();

  const firma = await comoParticipanteEn('Publicación', '/#/panel');
  const firmadas = await svc(firma, (s) => {
    s.activarConCodigo(s.estadoDeLaCuenta(s.miNombre()).codigo ?? '');
    return s.actividadPropia().firmadas;
  });
  await firma.goto(URL + '/#/mi-perfil'); await quieto(firma);
  ok(firmadas === 0 && await firma.getByRole('link', { name: 'Escribir mi contribución' }).count() === 1,
     'sin contribución firmada, el perfil ofrece «Escribir mi contribución»');
  ok(await firma.getByRole('link', { name: /^(Empezar a votar|Seguir votando)$/ }).count() === 0, 'y no ofrece votar, que aún no se puede');
  await firma.getByRole('link', { name: 'Escribir mi contribución' }).click(); await quieto(firma);
  ok(firma.url().endsWith('#/publicar'), 'y lleva a la sala de publicación');
  await firma.close();
}

console.log('\n— El «SÍ» del censo lleva a lo que se publicó —');
{
  const page = await comoParticipanteEn('Clasificación', '/#/auditoria#participantes');
  const enlaces = page.locator('app-participantes a[data-publicada]');
  const n = await enlaces.count();
  const sies = await page.locator('app-participantes td[data-rotulo="¿Ha publicado?"]').filter({ hasText: /^\s*SÍ\s*$/ }).count();
  ok(n > 0 && n === sies, `cada «SÍ» del censo es un enlace: ${n} de ${sies}`);
  const fila = page.locator('app-participantes tbody tr').filter({ has: page.locator('a[data-publicada]') }).first();
  const numero = (await fila.locator('td').first().innerText()).trim();
  await fila.locator('a[data-publicada]').click(); await quieto(page);
  const buscada = await page.locator('#buscar-contribuciones').inputValue();
  const filas = page.locator('app-contribuciones tbody tr');
  ok(page.url().includes('#contribuciones') && /^#\d+$/.test(buscada) && await filas.count() === 1,
     `lleva a Contribuciones con la suya sola, buscada por «${buscada}»`);
  const firma = (await filas.first().locator('td[data-rotulo="Firma"]').innerText()).trim();
  ok(firma === numero, `y la que sale la firma el ${firma}, el de la fila de la que se venía (${numero})`);
  await page.close();
}

console.log('\n— «Votos emitidos» cuenta votos, no lo que se propuso —');
{
  // Un duelo servido y no votado deja fila a nombre de quien lo tuvo delante,
  // pero no es un voto.
  const page = await comoParticipanteEn('Votación', '/#/panel');
  const hecho = await svc(page, (s, atrasar) => {
    s.activarConCodigo(s.estadoDeLaCuenta(s.miNombre()).codigo ?? '');
    for (let k = 0; k < 2; k++) { const par = s.proponerComparacion(); atrasar(s); s.votar(par[0].id, par[1].id); }
    s.proponerComparacion();
    const cerrados = new Set(s.comicio(s.comicioActivo()).libro.filter(l => l.tipo === 'voto').map(l => l.duelo));
    return { votos: s.actividadPropia().votosDados,
             abiertos: s.comicio(s.comicioActivo()).libro.filter(l => l.votante === s.miNombre() && !cerrados.has(l.duelo)).length };
  });
  ok(hecho.votos === 2 && hecho.abiertos === 1, 'vota dos duelos y deja el tercero servido, anotado a su nombre sin votar');
  await page.getByRole('button', { name: /hasta que cambie la fase$/ }).click(); await asentado(page, 800);
  await page.goto(URL + '/#/auditoria#comparaciones'); await quieto(page);
  const d = await yo(page);
  await page.getByRole('button', { name: new RegExp(`^Ver solo mis ${d.votos}\\svotos$`) }).click();
  await asentado(page, 500);
  const r = await comp(page, (c) => c.resumenFiltro(), 'app-comparaciones');
  ok(d.votos === 2 && r === '2 votos emitidos y 1 emparejamiento propuesto sin votar',
     `cerrada la votación, sus votos son los de su ficha y el que no votó va aparte: «${r}»`);
  await page.close();
}

console.log('\n— Y lo tuyo, marcado en las otras tres tablas —');
{
  const page = await comoParticipanteEn('Clasificación', '/#/auditoria#participantes');
  const d = await yo(page);
  const censo = await marcadas(page).allInnerTexts();
  ok(censo.length === 1 && censo[0].includes(d.nombre) && censo[0].startsWith(String(d.numero)),
     `el censo marca una fila, la suya: «${(censo[0] || '').replace(/\s+/g, ' ').trim()}»`);

  await page.goto(URL + '/#/auditoria#contribuciones'); await quieto(page);
  const lista = await marcadas(page).allInnerTexts();
  ok(lista.length === 1 && new RegExp('^\\s*' + d.contribucion + '\\b').test(lista[0]),
     `la lista de contribuciones marca una, la que firmó: la ${d.contribucion}`);

  await page.goto(URL + '/#/auditoria#referentes'); await quieto(page);
  ok(d.puesto > d.referentes, `la suya quedó en el puesto ${d.puesto} de ${d.total}, fuera de los ${d.referentes} que se publican`);
  ok(await marcadas(page).count() === 0, 'así que la clasificación no marca ninguna fila');
  const nota = await page.locator('main p').filter({ hasText: /^\s*Tu contribución, la/ }).innerText();
  ok(nota.includes(`puesto ${d.puesto} de ${d.total}`) && nota.includes(d.contribucion),
     `y le dice dónde quedó, con las mismas cifras que su sala de publicación: «${nota.replace(/\s+/g, ' ').trim()}»`);

  const primera = await svc(page, (s) => { const p = s.referentes()[0]; s._sesion.update(z => ({ ...z, nombre: p.firmante })); return p.id; });
  await asentado(page, 400);
  const arriba = await marcadas(page).allInnerTexts();
  ok(arriba.length === 1 && /^\s*1\b/.test(arriba[0]),
     `a quien firmó la ${primera} se le marca la primera fila de la clasificación`);
  ok(await page.locator('main p').filter({ hasText: /^\s*Tu contribución, la/ }).count() === 0,
     'y no se le cuenta dónde quedó: ya lo está viendo');

  console.log('\n— La marca es de la pantalla: el documento no cambia —');
  await page.goto(URL + '/#/auditoria#comparaciones'); await quieto(page);
  // La huella de su contenido: la publicada se guardó al sellarlo, y sería la
  // misma aunque el documento cambiara con quien mira.
  const huellas = () => svc(page, (s) => ['participantes', 'contribuciones', 'comparaciones', 'referentes'].map((d) => s.sellado(d).huella).join('|'));
  const antes = await huellas();
  const otro = await svc(page, (s) => { const p = s.participantes().find(u => u.nombre !== s.miNombre() && u.votosDados > 0); s._sesion.update(z => ({ ...z, nombre: p.nombre })); return p; });
  await asentado(page, 400);
  ok(await huellas() === antes, 'las cuatro huellas son las mismas miren quien mire');
  ok(await page.getByRole('button', { name: new RegExp(`^Ver solo mis ${otro.votosDados}\\svotos$`) }).count() === 1,
     `y el atajo pasa a ser de ${otro.nombre}, con sus ${otro.votosDados} votos`);
  await page.close();
}

console.log('\n— La sala de publicación dice si la tuya salió en Referentes —');
{
  const page = await comoParticipanteEn('Clasificación', '/#/publicar');
  const d = await yo(page);
  const tarjeta = page.locator('main');
  ok(await tarjeta.locator('[data-chapa]').count() === 0, 'fuera del cuarto, su contribución no lleva chapa, tampoco «Vigente»');
  ok((await tarjeta.innerText()).includes(`se publica el primer cuarto, ${d.referentes} de ${d.total}, y la tuya no está en él`),
     'y la tarjeta le avisa de que Referentes no la enseña');

  const suya = await svc(page, (s) => String(s._contribucionesNumeradas().find(p => p.firmante === s.miNombre() && !p.retirada).id));
  await page.locator('a[data-sus-duelos]').click(); await quieto(page);
  const filas = await filasConLaContribucion(page, suya);
  ok(page.url().includes('#comparaciones') && filas.length > 0 && filas.every(Boolean),
     `y la tarjeta lleva a sus ${filas.length} duelos en el libro, filtrado por la ${suya}`);

  await svc(page, (s) => { s._sesion.update(z => ({ ...z, nombre: s.referentes()[0].firmante })); });
  await page.goto(URL + '/#/panel'); await quieto(page);
  await page.goto(URL + '/#/publicar'); await quieto(page);
  ok(await tarjeta.getByText('Referente', { exact: true }).count() === 1
     && (await tarjeta.innerText()).includes(`se publica el primer cuarto, ${d.referentes} de ${d.total}, y la tuya está en él`),
     'y a quien sí está, «Referente», con la frase que lo dice');
  await page.close();
}

console.log('\n— Mientras se vota, compite —');
{
  const page = await ir('Participante', 'Votación');
  const autor = await svc(page, (s) => { const p = s._contribucionesNumeradas().find(x => !x.retirada); s._sesion.update(z => ({ ...z, nombre: p.firmante })); return p.firmante; });
  await page.goto(URL + '/#/publicar'); await quieto(page);
  ok(await page.locator('main').getByText('Vigente', { exact: true }).count() === 1,
     `con la votación abierta, la de ${autor} sigue «Vigente»`);
  await page.close();
}

console.log('\n— El emparejamiento que nadie votó lo cuenta la cabecera del archivo —');
{
  const page = await ir('Participante', 'Votación');
  await activarCuenta(page);
  const d = await svc(page, (s) => {
    const servido = !!s.proponerComparacion();
    s.viajarDias(s.diasDeFase());
    const libro = s.libroComparaciones();
    return { servido, fase: s.fase(), sinVotar: libro.sinVotar,
             linea: s.sellado('comparaciones').csv.split('\n').find(l => /^#,"nadie llegó a votar/.test(l)) ?? '' };
  });
  ok(d.servido && d.fase === 'Clasificación' && d.sinVotar >= 1
     && d.linea === `#,"nadie llegó a votar ${d.sinVotar} de esos emparejamientos"`,
     `con un duelo servido y sin votar, ya en la ${d.fase}, la cabecera lo cuenta: «${d.linea}»`);
  await page.close();
}

await fin();
