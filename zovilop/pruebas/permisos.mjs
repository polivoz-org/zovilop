// En la administración de permisos, un acto grave pide un gesto deliberado.
//
// Nombrar Anfitrión releva a quien lo fuera, y no puede bastar un roce de la
// rueda sobre un `select` con el foco. Como publicar se confirma en una barra y
// declinar un alta pide un motivo, ceder el gobierno de una casa se confirma en
// una pregunta que dice a quién se releva y pide el motivo. Los responsables
// van en su tabla, y los participantes, en la suya, agrupados por casa, con su
// cadena de confianza a la vista.
import { URL, svc, abrirNavegador, quieto, asentado, alAncho, dosFotogramas, ventana, hasta, aLaVista, entrar, elegirOpcion, volverAEntrar, comp, letraDeLaCasa, svcCon, sinSignos, seccion, pasarPorElRotulo } from './comun.mjs';
import { LARGO_DE_UN_MOTIVO } from '../src/services/reglas.ts';
import { motivosDeIncidencia } from '../src/services/vigilancia.ts';

const { ok, nuevaSesion, ir, fin } = await abrirNavegador({ width: 1500, height: 1300 });

const comoPropietario = () => ir('Propietario', null, '/#/permisos', { viewport: { width: 1500, height: 1500 } });
const cmp = (page, fn) => comp(page, fn, 'app-permisos');
const filaDe = (page, nombre) => page.locator('tbody tr:has(select)').filter({ hasText: nombre }).first();
// El Ateneo es la casa del comicio 1; su anfitrionía la ejerce Lucía Méndez en
// la siembra.
const rolDe = (page, nombre) => svcCon(page, (s, n) => s.censoDelServicio().filter(f => f.nombre === n).map(f => f.cuenta.rol), nombre);
// La pregunta abierta bajo una fila, como se lee, y el botón que desiste.
const preguntaAbierta = async (page) => (await page.locator('tr.bg-aviso-fondo').innerText()).replace(/\s+/g, ' ');
const desistir = async (page) => { await page.getByRole('button', { name: /^No, dejarlo como está$/i }).click(); await asentado(page, 500); };

await seccion('Elegir un rol no nombra a nadie hasta confirmarlo', comoPropietario(), async (page) => {
  const suAnfitrion = () => svc(page, (s) => s.anfitrionDe(s.casaDelComicio('1')));
  ok(await suAnfitrion() === 'Lucía Méndez', 'la anfitrionía del Ateneo es de Lucía Méndez');
  const suRol = filaDe(page, 'Ana Martínez').locator('select');
  await suRol.selectOption('Anfitrión'); await asentado(page, 700);
  ok(await suAnfitrion() === 'Lucía Méndez' && (await rolDe(page, 'Ana Martínez')).includes('Participante'),
     'elegir el rol no cambia nada aún: Ana Martínez sigue siendo Participante');
  ok(await cmp(page, (c) => c.pendiente() !== null), 'solo queda una propuesta a la espera');

  console.log('\n— Y la pregunta dice a quién se lleva por delante —');
  const t = await page.locator('main').innerText();
  ok(/¿Nombrar Anfitrión a Ana Martínez\?/.test(t), 'nombra a quien se propone');
  ok(/Relevas a Lucía Méndez/.test(t), 'y a quien se releva, con su nombre');
  ok(/vuelve a Participante y conserva su cuenta/.test(t), 'diciendo qué le pasa a esa persona');
  ok(/El relevo exige un motivo, que queda firmado con él\./.test(t), 'que el relevo exige un motivo');
  ok(/registro administrativo de «Ateneo de Valdebruma»/.test(t), 'y dónde quedará firmado');
  // El foco sigue en el selector: la pregunta lo describe, como al botón que
  // confirma, y se anuncia al proponerse, con lo mismo que se lee.
  const descrita = () => page.evaluate(() => {
    const texto = (e) => e?.textContent.replace(/\s+/g, ' ').trim() ?? null;
    return { pregunta: texto(document.getElementById('pregunta-de-permisos')),
             selectores: [...document.querySelectorAll('select[aria-describedby="pregunta-de-permisos"]')].map((e) => e.getAttribute('aria-label')),
             botones: [...document.querySelectorAll('button[aria-describedby="pregunta-de-permisos"]')].map(texto),
             dicha: texto(document.querySelector('[role="status"][data-pregunta-dicha]')),
             descritos: document.querySelectorAll('select[aria-describedby]').length };
  });
  const d = await descrita();
  ok(d.selectores.length === 1 && d.selectores[0].startsWith('Rol de Ana Martínez') && d.descritos === 1 && d.botones.join() === 'Sí, nombrar Anfitrión',
     `la pregunta describe el selector que la propuso, y ningún otro (${d.selectores.join()}), y el botón que confirma («${d.botones.join()}»)`);
  ok(d.pregunta && d.dicha === d.pregunta, `y se anuncia como se lee: «${d.dicha}»`);
  await desistir(page);
  const tras = await descrita();
  ok(tras.pregunta === null && tras.descritos === 0 && tras.dicha === '', 'cancelada, el selector ya no la lleva y no queda nada que anunciar');
  ok(await suAnfitrion() === 'Lucía Méndez' && await suRol.inputValue() === 'Participante' && await cmp(page, (c) => c.pendiente() === null),
     'ni rastro: la anfitrionía no se movió, y el selector vuelve a decir lo que era, no el rol que no se asignó');

  // Devolver a Participante al único Gestor deja la cola a su Anfitrión, y la
  // pregunta lo dice.
  console.log('\n— Y si deja la casa sin Gestor, dice quién cotejará las altas —');
  await filaDe(page, 'María González').locator('select').selectOption('Participante'); await asentado(page, 700);
  const sola = await preguntaAbierta(page);
  ok(sola.includes('¿Devolver a Participante a María González? Es el único Gestor de la casa: hasta que haya otro, las altas las cotejará su Anfitrión, Lucía Méndez. El cambio surte efecto'),
     `a la Dirección se le dice quién llevará la cola: «${sola}»`);
  await desistir(page);
  // Con otra Gestora en la casa, nada que avisar.
  await filaDe(page, 'Ana Martínez').locator('select').selectOption('Gestor'); await asentado(page, 500);
  await page.getByRole('button', { name: /^Sí, nombrar Gestor$/ }).click(); await asentado(page, 700);
  await filaDe(page, 'María González').locator('select').selectOption('Participante'); await asentado(page, 700);
  const acompanada = await preguntaAbierta(page);
  ok(/¿Devolver a Participante a María González\?/.test(acompanada) && !/único Gestor/.test(acompanada),
     `con otra Gestora en la casa, no hay nada que avisar: «${acompanada}»`);
});

await seccion('En una tableta, el rol y su confirmación se ven sin desplazar', comoPropietario(), async (page) => {
  // A 768 px las tablas del Propietario caben en su marco: el nombre y el
  // vínculo parten renglón antes que esconder nada bajo la columna clavada del
  // rol, y lo demás se desplaza en su carril. Cada desplegable va entero.
  await page.setViewportSize({ width: 768, height: 900 });
  const medir = (m) => ({ pide: m.scrollWidth, tiene: m.clientWidth });
  const marco = page.locator('.marco-tabla[data-participantes]');
  const d = await marco.evaluate(medir);
  ok(d.pide <= d.tiene, `a 768 px la tabla de participantes cabe en su marco (pide ${d.pide} y tiene ${d.tiene})`);
  const responsables = page.locator('.marco-tabla[data-responsables]');
  const cabe = await responsables.evaluate(medir);
  ok(cabe.pide <= cabe.tiene, `y la de los responsables, con su casa, también (pide ${cabe.pide} y tiene ${cabe.tiene})`);
  // Un nombre sin espacios, el dominio de la casa: no parte renglón.
  await responsables.locator('tbody td[data-rotulo="Casa"] app-marcado').first().evaluate((m) => { m.textContent = 'Radiotelecomunicaciones.coop'; });
  await asentado(page, 200);
  const r = await responsables.evaluate(medir);
  ok(r.pide > r.tiene, `con la casa «Radiotelecomunicaciones.coop», la de los responsables se desplaza (pide ${r.pide} y tiene ${r.tiene}), que es lo que se mira`);
  ok(await aLaVista(filaDe(page, 'María González').locator('select')), 'el rol de María González, responsable, se ve sin desplazar su tabla');
  // Lo que pide un desplegable: su opción más larga, su relleno y su borde.
  const cortos = await page.evaluate(() => {
    const lienzo = document.createElement('canvas').getContext('2d');
    return [...document.querySelectorAll('main td select')].filter((el) => {
      const e = getComputedStyle(el);
      lienzo.font = e.font;
      const texto = Math.max(...[...el.options].map((o) => lienzo.measureText(o.text).width));
      const pide = texto + parseFloat(e.paddingLeft) + parseFloat(e.paddingRight) + parseFloat(e.borderLeftWidth) + parseFloat(e.borderRightWidth);
      return el.getBoundingClientRect().width + 1 < pide;
    }).map((el) => el.getAttribute('aria-label'));
  });
  ok(!cortos.length, 'y ningún desplegable del rol encoge por debajo de su opción más larga' + (cortos.length ? `: ${cortos.slice(0, 3).join(', ')}` : ''));
  const sel = filaDe(page, 'Ana Martínez').locator('select');
  ok(await aLaVista(sel), 'el rol de Ana Martínez se ve sin desplazar la tabla');
  ok(await aLaVista(marco.locator('tbody td[colspan] > div').first()), 'y la cabecera de su casa, entera');
  await sel.selectOption('Anfitrión'); await asentado(page, 600);
  // Y en el teléfono más estrecho: si el campo del motivo, de 20 rem, tomara
  // ese ancho aunque no cupiera, a 320 px la pregunta y el campo saldrían de su
  // ficha y la página se desplazaría de lado.
  const deLado = () => page.evaluate(() => {
    const ficha = document.getElementById('pregunta-de-permisos').closest('td').getBoundingClientRect();
    const fuera = ['pregunta-de-permisos', 'motivo-del-relevo'].filter((id) => document.getElementById(id).getBoundingClientRect().right > ficha.right + 0.5);
    return { pagina: document.documentElement.scrollWidth, ventana: innerWidth, x: Math.round(scrollX), fuera };
  });
  for (const ancho of [768, 390, 320]) {
    await page.setViewportSize({ width: ancho, height: 900 });
    // Elegir en el desplegable pudo mover el carril: se devuelve a su origen.
    await marco.evaluate((m) => { m.scrollLeft = 0; });
    const confirmacion = page.locator('tbody td[colspan]').filter({ hasText: '¿Nombrar Anfitrión a Ana Martínez?' });
    ok(await aLaVista(confirmacion.locator('p').first()), `a ${ancho} px, la pregunta se lee entera`);
    ok(await aLaVista(confirmacion.getByRole('textbox', { name: 'Motivo para relevar a Lucía Méndez' })), '  y el campo de su motivo, también');
    ok(await aLaVista(confirmacion.getByRole('button', { name: /^Sí, nombrar Anfitrión$/i })) &&
       await aLaVista(confirmacion.getByRole('button', { name: /^No, dejarlo como está$/i })),
       '  y sus dos botones se ven sin ir a buscarlos');
    const lado = await deLado();
    ok(lado.pagina <= lado.ventana && !lado.fuera.length,
       `  y ni la pregunta ni el campo salen de su ficha (${lado.fuera.join(', ') || 'ninguno'}), ni la página se desplaza de lado (pide ${lado.pagina} px de ${lado.ventana})`);
  }
  // Con la letra muy grande, el campo mediría 400 px; y confirmar sin motivo,
  // que lleva el foco al campo, correría la página de lado para enseñarlo.
  await letraDeLaCasa(page, 'muy-grande');
  await filaDe(page, 'Ana Martínez').locator('select').selectOption('Anfitrión'); await asentado(page, 600);
  await page.getByRole('button', { name: /^Sí, nombrar Anfitrión$/i }).click(); await asentado(page, 600); await dosFotogramas(page);
  const sinMotivo = { ...await deLado(), foco: await page.evaluate(() => document.activeElement?.id ?? '') };
  ok(sinMotivo.foco === 'motivo-del-relevo' && sinMotivo.x === 0 && sinMotivo.pagina <= sinMotivo.ventana && !sinMotivo.fuera.length,
     `a 320 px con la letra muy grande, confirmar sin motivo lleva el foco al campo (${sinMotivo.foco}) sin correr la página (${sinMotivo.x} px de lado; pide ${sinMotivo.pagina} de ${sinMotivo.ventana})`);
});

// La pregunta sale bajo la fila, y el foco se queda en el selector, que ya dice
// el rol nuevo: con la fila al pie de la ventana, quedaría sin verse, y
// parecería asignado. Y si después se elige un rol que no cabe, el selector
// vuelve al propuesto, del que habla la pregunta.
await seccion('Con la fila al pie de la ventana, la pregunta se trae a la vista, y el selector dice lo que ella', comoPropietario(), async (page) => {
  await alAncho(page, 390, 664);
  // La cuenta DEMO del Ateneo está cotejada y sin activar: puede ser Gestora, y
  // no Anfitriona.
  const casa = await svc(page, (s) => s.casaDelComicio('1'));
  const suRol = page.locator(`tr[data-fila="${casa}|Juan Bonito Bueno"] select`);
  await suRol.evaluate((e) => {
    scrollBy({ top: e.getBoundingClientRect().bottom - innerHeight + parseFloat(getComputedStyle(document.documentElement).scrollPaddingBottom), behavior: 'instant' });
    e.focus({ preventScroll: true });
  });
  await dosFotogramas(page);
  await suRol.selectOption('Gestor'); await asentado(page, 500);
  // Tal como quedó la página: `aLaVista` la movería hasta el botón.
  const seVe = await page.getByRole('button', { name: /^Sí, nombrar Gestor$/ }).evaluate((e) => {
    const r = e.getBoundingClientRect();
    return e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
  });
  ok(seVe && await suRol.evaluate((e) => e === document.activeElement), 'el botón que confirma queda a la vista, y el foco, en el selector');
  await suRol.selectOption('Anfitrión'); await asentado(page, 500);
  const pregunta = await preguntaAbierta(page);
  ok(await suRol.inputValue() === 'Gestor' && pregunta.startsWith('¿Nombrar Gestor a Juan Bonito Bueno?'),
     `y tras elegir uno que no cabe, el selector y la pregunta dicen lo mismo: «${await suRol.inputValue()}» y «${pregunta.slice(0, 40)}»`);
});

await seccion('Buscar, filtrar o volver al rol vigente desisten de lo propuesto', comoPropietario(), async (page) => {
  // La fila propuesta podría dejar de verse al buscar o filtrar, y la pregunta
  // quedaría colgada de una persona que no está en la tabla. Volver a elegir el
  // rol que ya tiene no cambia nada: la sala no lo pregunta.
  const alguien = await svc(page, (s) => s.censoDelServicio().find(f => f.cuenta.rol === 'Participante'
    && !['Ana Martínez', 'Juan Bonito Bueno'].includes(f.nombre)).nombre);
  const proponer = async () => {
    await filaDe(page, alguien).locator('select').selectOption('Gestor'); await asentado(page, 400);
    return cmp(page, (c) => c.pendiente() !== null);
  };
  const desiste = async () => await cmp(page, (c) => c.pendiente() === null)
    && await page.getByRole('button', { name: /^Sí, nombrar Gestor$/i }).count() === 0;

  const antesDeBuscar = await proponer();
  await page.locator('#buscar-permisos').fill(alguien.split(' ')[0]); await asentado(page, 500);
  ok(antesDeBuscar && await desiste(), `propuesto Gestor a ${alguien}, escribir en el buscador desiste`);
  await page.locator('#buscar-permisos').fill(''); await asentado(page, 500);

  const antesDeFiltrar = await proponer();
  await page.getByRole('button', { name: /^Participantes/ }).click(); await asentado(page, 500);
  ok(antesDeFiltrar && await desiste(), '  y pulsar un filtro de rol, también');
  await page.getByRole('button', { name: /^Participantes/ }).click(); await asentado(page, 500);

  const antesDeVolver = await proponer();
  await filaDe(page, alguien).locator('select').selectOption('Participante'); await asentado(page, 400);
  ok(antesDeVolver && await desiste() && (await rolDe(page, alguien)).includes('Participante'),
     '  y volver a elegir su rol vigente no pregunta nada: desiste, sin cambio que firmar');
});

// En un desplegable, lo tecleado elige: «/» no se lleva el foco al buscador. Y
// el Escape de un buscador vacío sigue su camino, hasta la sala, que desiste.
await seccion('«/» calla en un desplegable, y Escape en el buscador vacío desiste', comoPropietario(), async (page) => {
  const sel = filaDe(page, 'María González').locator('select');
  await sel.focus();
  await page.keyboard.press('/'); await ventana(page, 200, '«/» en un desplegable no salta al buscador');
  ok(await sel.evaluate((e) => e === document.activeElement) && await page.locator('#buscar-permisos').inputValue() === ''
     && await cmp(page, (c) => c.pendiente() === null),
     'con el foco en el rol de María González, «/» no lo lleva al buscador ni propone nada');
  // Lo que dice la región del aviso, con el fotograma en que lo dice.
  await page.evaluate(() => {
    const region = document.querySelector('app-permisos app-aviso [role="status"]');
    const registro = window.__avisos = [];
    let fotogramas = 0;
    const contar = () => { fotogramas++; requestAnimationFrame(contar); };
    requestAnimationFrame(contar);
    new MutationObserver(() => registro.push({ texto: region.textContent.trim(), fotograma: fotogramas }))
      .observe(region, { childList: true, characterData: true, subtree: true });
  });
  await sel.selectOption('Participante'); await asentado(page, 400);
  const propuesto = await cmp(page, (c) => c.pendiente()?.a ?? null);
  await page.locator('#buscar-permisos').focus();
  await page.keyboard.press('Escape'); await asentado(page, 400);
  ok(propuesto === 'Participante' && await cmp(page, (c) => c.pendiente() === null)
     && await page.getByText('Sin cambios.', { exact: true }).count() > 0
     && (await rolDe(page, 'María González')).includes('Gestor'),
     `propuesto «${propuesto}» y con el foco en el buscador vacío, Escape desiste: «Sin cambios.», y sigue de Gestora`);
  // Repetido con el aviso aún puesto, el mismo texto no cambiaría la región,
  // que se vacía y vuelve, con al menos un fotograma vacía de por medio para
  // que el lector de pantalla note el cambio. Con un rol que no cabe, que se
  // rechaza al elegirlo: una propuesta nueva retiraría antes el aviso.
  const elUnico = filaDe(page, 'Marcos Belda').locator('select'), NO_CABE = 'necesita un Anfitrión';
  await elUnico.selectOption('Participante'); await asentado(page, 400);
  await page.evaluate(() => { window.__avisos.length = 0; });
  // Hasta que vuelva, y no a la quietud: la región vacía también es quieta, y
  // con la máquina cargada la espera podría acabar en el hueco de 100 ms.
  await elUnico.selectOption('Participante');
  await hasta(page, (t) => window.__avisos.some((x) => x.texto.includes(t)), NO_CABE);
  const avisos = await page.evaluate(() => window.__avisos);
  const vuelta = avisos.findIndex((a) => a.texto.includes(NO_CABE));
  ok(avisos[0]?.texto === '' && vuelta > 0 && avisos[vuelta].fotograma - avisos[0].fotograma >= 1,
     `  y repetido, la región se vacía y vuelve ${vuelta > 0 ? avisos[vuelta].fotograma - avisos[0].fotograma : '?'} fotogramas después: `
     + avisos.map((a) => `«${a.texto}»`).join(' → '));
});

// Al llegar, cada selector dice el rol de su fila, en las dos tablas y con
// los dos ámbitos. Sin su `[selected]`, cada uno diría la primera opción que
// pueda elegirse.
const desacordes = (page) => comp(page, (c) => {
  const rol = new Map(c.filas().map((f) => [f.casa + '|' + f.nombre, f.cuenta.rol]));
  const sels = [...document.querySelectorAll('tr[data-fila] select')];
  return { n: sels.length, roles: new Set(sels.map((sel) => sel.value)).size,
           mal: sels.map((sel) => [sel.closest('tr').dataset.fila, sel.value]).filter(([f, v]) => rol.get(f) !== v) };
}, 'app-permisos');
const dicenSuRol = async (page, quien) => {
  const d = await desacordes(page);
  ok(d.n > 5 && d.roles > 1 && !d.mal.length,
     `${quien}: los ${d.n} selectores dicen el rol de su fila${d.mal.length ? '; no: ' + d.mal.map((m) => m.join(' → ')).join(', ') : ''}`);
};
await seccion('Cada selector dice el rol vigente, y la Anfitriona sabe quién cotejará sin su Gestora',
  ir('Anfitrión', 'Votación', '/#/permisos', { viewport: { width: 1500, height: 1500 } }), async (page) => {   // Lucía Méndez, en el Ateneo
  await dicenSuRol(page, 'Anfitrión');
  await filaDe(page, 'María González').locator('select').selectOption('Participante'); await asentado(page, 700);
  const suya = await preguntaAbierta(page);
  ok(suya.includes('Es el único Gestor de la casa: hasta que nombres otro, las altas las cotejarás tú.'),
     `devolver a Participante a su única Gestora le dice que las cotejará ella: «${suya}»`);
});

// Proponer en otra fila sustituye la primera propuesta, y su selector vuelve a
// su rol. Cancelar o confirmar quitan la fila de la pregunta, y el foco vuelve
// al selector de esa persona.
await seccion('También para la Dirección, y el foco vuelve a él', comoPropietario(), async (page) => {
  await dicenSuRol(page, 'Propietario');
  // Dos Participantes de la casa de Ana Martínez, que no es la de quien reparte.
  const [casa, a, b] = await svc(page, (s) => {
    const filas = s.censoDelServicio();
    const casa = filas.find(f => f.nombre === 'Ana Martínez').casa;
    return [casa, ...filas.filter(f => f.casa === casa && f.cuenta.rol === 'Participante'
      && !['Ana Martínez', 'Juan Bonito Bueno'].includes(f.nombre)).map(f => f.nombre).slice(0, 2)];
  });
  const selA = page.locator(`tr[data-fila="${casa}|${a}"] select`), selB = page.locator(`tr[data-fila="${casa}|${b}"] select`);
  const enfocado = () => page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.tagName);
  await selA.selectOption('Gestor'); await asentado(page, 400);
  await selB.selectOption('Gestor'); await asentado(page, 400);
  ok(await selA.inputValue() === 'Participante' && await selB.inputValue() === 'Gestor',
     `proponer a ${b} sustituye la propuesta de ${a}, y su selector vuelve a «Participante»`);
  await desistir(page);
  ok(await selB.inputValue() === 'Participante' && await selA.inputValue() === 'Participante', 'cancelar deja los dos en su rol');
  ok((await enfocado()).startsWith(`Rol de ${b}`), `y el foco, en el selector de ${b}: ${await enfocado()}`);
  // Escape desiste como «No, dejarlo como está»: desde el selector que propuso,
  // donde se queda el foco, y desde la pregunta.
  await selA.selectOption('Gestor'); await asentado(page, 400);
  await selA.focus(); await page.keyboard.press('Escape'); await asentado(page, 400);
  ok(await cmp(page, (c) => c.pendiente() === null) && await selA.inputValue() === 'Participante' && (await enfocado()).startsWith(`Rol de ${a}`),
     `Escape en el selector desiste: ${a} sigue en su rol, con el foco en su selector (${await enfocado()})`);
  await selA.selectOption('Gestor'); await asentado(page, 400);
  await page.getByRole('button', { name: /^Sí, nombrar Gestor$/i }).focus(); await page.keyboard.press('Escape'); await asentado(page, 400);
  ok(await cmp(page, (c) => c.pendiente() === null) && await selA.inputValue() === 'Participante' && (await enfocado()).startsWith(`Rol de ${a}`),
     `  y en la pregunta, igual (${await enfocado()})`);

  await selA.selectOption('Gestor'); await asentado(page, 400);
  await page.getByRole('button', { name: /^Sí, nombrar Gestor$/i }).click(); await asentado(page, 600);
  ok((await rolDe(page, a)).includes('Gestor') && (await enfocado()).startsWith(`Rol de ${a}`),
     `confirmar nombra a ${a} y deja el foco en su selector: ${await enfocado()}`);

  // Si el servicio lo rechaza al confirmar, el selector no se queda con el rol
  // rechazado. Y la sala dice el motivo que responde el acto, sin volver a
  // preguntarlo: aquí, uno que la consulta no daría.
  const avisado = () => page.locator('app-aviso [role="status"]').textContent();
  await selB.selectOption('Gestor'); await asentado(page, 400);
  // El acto es un campo del servicio: se aparta y se repone, sin borrarlo.
  await svc(page, (s) => { window.nombrarDeVerdad = s.nombrar; s.nombrar = () => 'casa-inexistente'; });
  await page.getByRole('button', { name: /^Sí, nombrar Gestor$/i }).click(); await asentado(page, 600);
  ok(await selB.inputValue() === 'Participante' && (await rolDe(page, b)).includes('Participante'),
     'un rechazo del servicio devuelve el selector a su rol vigente');
  ok((await avisado()).includes('» ya no está en el servicio.'), `y dice el motivo del acto: «${(await avisado()).trim()}»`);
  await svc(page, (s) => { s.nombrar = window.nombrarDeVerdad; });

  // Con un motivo real, lo dice. Entre proponer y confirmar, el alta de esa
  // persona queda declinada, como si la declinara a la vez una Gestora de su
  // casa. Proponer de nuevo retira el aviso, que taparía los botones.
  await selB.selectOption('Gestor'); await asentado(page, 400);
  ok(await avisado() === '', 'una propuesta nueva retira el aviso del rechazo');
  await svc(page, new Function('s',
    `s.enMiembro(${JSON.stringify(casa)}, ${JSON.stringify(b)}, m => ({ ...m, alta: { ...m.alta, estado: 'RECHAZADA' } }));`));
  await page.getByRole('button', { name: /^Sí, nombrar Gestor$/i }).click(); await asentado(page, 600);
  const dicho = await avisado();
  ok(dicho.includes(`La cuenta de ${b} está sin cotejar`) && (await rolDe(page, b)).includes('Participante'),
     `declinada a medio camino, sigue de Participante y la sala dice el motivo del servicio: «${dicho}»`);
});

// El relevo, además, con su motivo: como al declinar un alta, en una línea, con
// su tope, y firmado en el acta. Sin él, la pregunta sigue abierta.
await seccion('Confirmar sí actúa, con el motivo del relevo, y las dos actas quedan firmadas', comoPropietario(), async (page) => {
  const quien = await svc(page, (s) => s.miNombre());
  await filaDe(page, 'Ana Martínez').locator('select').selectOption('Anfitrión');
  await asentado(page, 600);
  const campo = page.getByRole('textbox', { name: 'Motivo para relevar a Lucía Méndez' });
  ok(await campo.count() === 1 && await campo.getAttribute('data-largo') === String(LARGO_DE_UN_MOTIVO),
     `la pregunta pide el motivo del relevo, con el tope del de declinar un alta (${LARGO_DE_UN_MOTIVO})`);
  await page.getByRole('button', { name: /^Sí, nombrar Anfitrión$/i }).click(); await asentado(page, 600);
  const pide = (await page.locator('app-aviso [role="status"]').textContent()).trim();
  ok(pide === 'No se ha asignado el rol de Anfitrión: falta el motivo, y una anfitrionía no se releva sin él.' && await cmp(page, (c) => c.pendiente() !== null)
     && await svc(page, (s) => s.anfitrionDe(s.casaDelComicio('1'))) === 'Lucía Méndez' && await campo.evaluate((e) => e === document.activeElement),
     `sin motivo no se firma nada: la pregunta sigue, con el foco en su campo, y el aviso lo pide («${pide}»)`);
  // Y bajo el campo, hasta que se corrige: el aviso flotante se va solo.
  const bajo = page.locator('#motivo-del-relevo-error');
  ok((await bajo.textContent())?.trim() === 'Escribe el motivo: una anfitrionía no se releva sin él.' && await campo.getAttribute('aria-invalid') === 'true'
     && (await campo.getAttribute('aria-describedby')).split(' ')[0] === 'motivo-del-relevo-error',
     '  y bajo el campo pide lo que falta, que se marca y lo lleva como descripción');
  await campo.fill('L'); await asentado(page, 200);
  ok(await bajo.count() === 0 && await campo.getAttribute('aria-invalid') === null, '  hasta que se escribe');
  ok(await cmp(page, (c) => c.aviso.texto()) === '', '  y con él se va el aviso, que diría que falta y taparía los botones');
  // Intro en el campo confirma, como el botón.
  await campo.fill('  Lo pide la junta del Ateneo ');
  await campo.press('Enter');
  await asentado(page, 900);

  ok(await svc(page, (s) => s.anfitrionDe(s.casaDelComicio('1'))) === 'Ana Martínez', 'Ana Martínez es la nueva Anfitriona');
  ok((await rolDe(page, 'Lucía Méndez')).includes('Participante'), 'y Lucía Méndez vuelve a Participante, sin perder su cuenta');

  // El registro de un comicio, del almacén (como en `actas`): la Dirección no
  // está en ninguno.
  const actas = await svc(page, (s) => [...new Set([s.comicioActivo(), '1'])]
    .flatMap(id => s.actasDe(id))
    .map(a => a.actor + ' :: ' + a.accion));
  ok(actas.some(a => a === `${quien} :: Releva de la anfitrionía a Lucía Méndez: Lo pide la junta del Ateneo`),
     'el relevo queda firmado por quien lo hizo, con su motivo en una línea');
  ok(actas.some(a => a === `${quien} :: Asigna el rol Anfitrión a Ana Martínez`), 'y el nombramiento también');

  const t = await page.locator('body').innerText();
  ok(/Nuevo rol de Ana Martínez: Anfitrión de «Ateneo de Valdebruma»\. Lucía Méndez vuelve a Participante/.test(t),
     'y el aviso nombra las dos caras del acto, no solo la buena');
});

await seccion('La cadena de confianza, en la cabecera de cada casa', comoPropietario(), async (page) => {
  const bloques = await cmp(page, (c) => c.grupos().map(g => ({
    id: g.casa, casa: g.organizacion, anfitrion: g.anfitrion, gestores: g.gestores, personas: g.filas.length
  })));
  ok(bloques.length > 1, `${bloques.length} casas, cada una con su bloque`);
  const t = await page.locator('[data-participantes] table').innerText();
  for (const g of bloques) {
    ok(t.includes(g.casa), `«${g.casa}» encabeza su grupo`);
    const real = await comp(page, (c, [casa]) => {
      const filas = c.filas().filter(u => u.organizacion === casa);
      return {
        anfitrion: filas.find(u => u.cuenta.rol === 'Anfitrión')?.nombre ?? null,
        gestores: filas.filter(u => u.cuenta.rol === 'Gestor').map(u => u.nombre)
      };
    }, 'app-permisos', [g.casa]);
    ok(g.anfitrion === real.anfitrion && JSON.stringify(g.gestores) === JSON.stringify(real.gestores),
       `  y su cadena cuadra con el censo: ${g.anfitrion ?? 'sin Anfitrión'} · ${g.gestores.join(', ') || 'sin Gestor'}`);
    // Con el nombre de cada rol, como en toda la aplicación: «Gestor», como
    // «Anfitrión», y no «Gestor/a».
    const cabecera = (await page.locator(`[data-participantes] tr[data-casa="${g.id}"]`).innerText()).replace(/\s+/g, ' ').trim();
    const gestores = g.gestores.length === 1 ? `Gestor: ${g.gestores[0]}` : g.gestores.length ? `Gestores: ${g.gestores.join(', ')}` : 'Sin Gestor';
    ok(cabecera.includes(gestores) && !cabecera.includes('/'), `  y nombra cada rol como toda la aplicación: «${cabecera}»`);
  }
  // Una casa cuyas personas son todas responsables (en la siembra, el Club
  // Alpino) lo dice bajo su cabecera: sin nada debajo, la cabecera de la casa
  // siguiente se leería como suya.
  const vacias = bloques.filter((g) => !g.personas).map((g) => g.casa);
  const dichas = await page.evaluate(() => [...document.querySelectorAll('[data-participantes] tr[data-casa]')].filter((tr) => {
    const s = tr.nextElementSibling;
    return s?.hasAttribute('data-sin-participantes') && s.innerText.trim() === 'Aún no hay Participantes.';
  }).map((tr) => tr.querySelector('td span').textContent.trim()));
  ok(vacias.length > 0 && JSON.stringify(dichas) === JSON.stringify(vacias),
     `la casa sin participantes lo dice bajo su cabecera (${dichas.join(', ') || 'ninguna'} de ${vacias.join(', ') || 'ninguna'})`);
  // Y quien no tiene el vínculo cotejado no deja la celda en blanco: en ficha,
  // el rótulo «Vínculo» quedaría solo.
  const sinVinculo = await cmp(page, (c) => c.mostradas().filter((u) => !u.vinculo).map((u) => u.casa + '|' + u.nombre));
  const celdas = await page.evaluate((filas) => filas.map((f) =>
    document.querySelector(`tr[data-fila="${CSS.escape(f)}"] td[data-rotulo="Vínculo"]`)?.innerText.trim()), sinVinculo);
  ok(sinVinculo.length > 0 && celdas.every((t) => t === 'Sin cotejar'),
     `las ${sinVinculo.length} personas sin vínculo cotejado dicen «Sin cotejar» en su celda (${[...new Set(celdas)].join(', ')})`);

  console.log('\n— Buscar acota, pero no renumera ni desdibuja la cadena —');
  const idsAntes = await cmp(page, (c) => {
    const m = {};
    for (const u of c.mostradas()) m[u.nombre + '|' + u.casa] = u.n;
    return m;
  });
  await page.getByRole('searchbox', { name: 'Buscar a una persona' }).fill('Torrecierzo');
  await asentado(page, 700);
  const d = await cmp(page, (c) => ({
    grupos: c.grupos().map(g => ({ casa: g.organizacion, anfitrion: g.anfitrion, gestores: g.gestores, n: g.filas.map(u => u.n), nombres: g.filas.map(u => u.nombre),
      filas: g.filas.map(u => ({ n: u.n, nombre: u.nombre, casa: u.casa })) })),
    encontradas: c.encontradas(),
    total: c.filas().length
  }));
  ok(d.grupos.length === 1 && /Torrecierzo/.test(d.grupos[0].casa), `queda solo «${d.grupos[0].casa}»`);
  ok(d.encontradas < d.total, `${d.encontradas} de ${d.total}`);
  ok(/\d+ de \d+/.test(await page.locator('main').innerText()), 'y la pantalla dice cuántas de cuántas');
  const g = d.grupos[0];
  // La clave lleva también la casa: «Juan Bonito Bueno» está en tres, con un
  // número distinto en cada una, y por el nombre solo se confundirían.
  const enElMapa = g.filas.filter(u => idsAntes[u.nombre + '|' + u.casa] !== undefined);
  ok(enElMapa.length === g.filas.length,
     `las ${g.filas.length} filas que quedan existían antes de buscar`);
  ok(g.filas.every(u => u.n === idsAntes[u.nombre + '|' + u.casa]),
     `y conservan su identificador: ${g.filas.map(u => u.n).join(', ')}`);
  ok(g.n[0] !== 1, `la lista empieza en el ${g.n[0]}, no en el 1: buscar no renumera`);
  ok(g.anfitrion === 'Rosa Iglesias', 'y la cabecera sigue diciendo quién es su Anfitriona, aunque el filtro no la trajera');
  // «Torrecierzo» trae a toda la casa, Anfitriona incluida: con alguien que no es
  // de la cadena se ve que la cabecera sale de la casa entera, y no de lo encontrado.
  await page.getByRole('searchbox', { name: 'Buscar a una persona' }).fill('Ismael');
  await asentado(page, 700);
  const coral = (await cmp(page, (c) => c.grupos().map(x => ({ casa: x.organizacion, anfitrion: x.anfitrion, gestores: x.gestores,
    nombres: x.filas.map(u => u.nombre) })))).find(x => /Torrecierzo/.test(x.casa));
  ok(coral && coral.nombres.length > 0 && coral.nombres.every(n => /Ismael/.test(n)) && !coral.nombres.includes('Rosa Iglesias')
     && coral.anfitrion === 'Rosa Iglesias' && JSON.stringify(coral.gestores) === JSON.stringify(g.gestores),
     `buscando a ${coral?.nombres.join(', ')}, la cabecera de la Coral sigue con su Anfitriona y su cadena: ${coral?.anfitrion}, ${coral?.gestores.join(', ')}`);

  await page.getByRole('searchbox', { name: 'Buscar a una persona' }).fill('zzzz');
  await asentado(page, 600);
  const nadie = (await page.locator('[data-sin-filas]').innerText()).trim();
  ok(nadie === '«zzzz» no sale en las cuentas del servicio.', `y si no hay nadie, lo dice, con lo buscado y dónde: «${nadie}»`);

  console.log('\n— Y se busca como en las demás salas: sin tildes, y palabra por palabra —');
  const buscar = async (q) => {
    // Lo que muestra la sala cambia al teclear; lo pintado, en el fotograma
    // siguiente, a veces con la misma forma.
    await page.getByRole('searchbox', { name: 'Buscar a una persona' }).fill(q); await dosFotogramas(page);
    return cmp(page, (c) => c.mostradas().map(u => u.nombre + '|' + u.casa).join(','));
  };
  const escrita = await buscar('Julián Bravo');
  ok(escrita.length > 0, `con el nombre bien escrito sale ${escrita.split(',').length === 1 ? 'una fila' : escrita.split(',').length + ' filas'}`);
  ok(await buscar('julian bravo') === escrita, 'y la misma sin tildes ni mayúsculas');
  ok((await page.locator('main tbody mark').allInnerTexts()).join('|').startsWith('Julián|Bravo'),
     'y el nombre lleva marcado lo buscado, con su tilde');
  ok(await buscar('Bravo Julián') === escrita, 'y con las palabras en otro orden');
  await buscar('');

  // Y por rol, que la búsqueda no encuentra: sin el filtro, dar con el único
  // Técnico obligaría a leer la lista entera.
  console.log('\n— Se ve solo un rol, y se vuelve a verlos todos —');
  const filas = () => cmp(page, (c) => c.mostradas().map(u => u.cuenta.rol));
  const total = (await filas()).length;
  const tecnicos = page.getByRole('button', { name: /^Técnicos\s+\d+$/ });
  ok(await tecnicos.getAttribute('aria-pressed') === 'false', 'el botón de los Técnicos dice que no está puesto');
  const cuantos = Number(((await tecnicos.innerText()).match(/\d+/) || [])[0]);
  await tecnicos.click(); await asentado(page, 500);
  const vistos = await filas();
  ok(await tecnicos.getAttribute('aria-pressed') === 'true', 'y que lo está, al pulsarlo');
  ok(vistos.length === cuantos && vistos.every(r => r === 'Técnico'),
     `${cuantos === 1 ? 'queda el único' : 'quedan los ' + cuantos} que anuncia, y ${cuantos === 1 ? 'es Técnico' : 'todos Técnicos'} (${vistos.join(', ')})`);
  // Va en la tabla de los responsables, con su casa en su fila, y no queda
  // la de participantes.
  const casas = await cmp(page, (c) => c.responsables().map(u => u.organizacion));
  const enLaTabla = (await page.locator('[data-responsables] tbody tr.fila-cuerpo').allInnerTexts()).map(t => t.replace(/\s+/g, ' '));
  ok(casas.length === cuantos && enLaTabla.length === cuantos && enLaTabla.every((t, i) => t.includes(casas[i]))
     && await page.locator('[data-participantes]').count() === 0,
     `en la tabla de los responsables, con su casa en su fila (${casas.join(', ')}), y sin la de participantes`);
  const recuento = await page.locator('#buscar-permisos-resultado').innerText();
  ok(recuento.startsWith(`${cuantos === 1 ? 'Se ve' : 'Se ven'} ${cuantos} de ${total} `), `y el recuento lo dice: «${recuento}»`);

  // Con una búsqueda que casa con mucha gente: sin el rol, «Ateneo» traería la
  // casa entera; con él, solo sus Técnicos.
  await page.getByRole('searchbox', { name: 'Buscar a una persona' }).fill('Ateneo'); await asentado(page, 500);
  const delAteneo = await filas();
  ok(delAteneo.length > 0 && delAteneo.length <= cuantos && delAteneo.every(r => r === 'Técnico'),
     `se combina con la búsqueda: «Ateneo» deja ${delAteneo.length}, y solo Técnicos`);
  await page.getByRole('searchbox', { name: 'Buscar a una persona' }).fill('zzzz'); await asentado(page, 500);
  ok((await filas()).length === 0, 'y lo que no casa con nadie, nada');
  await page.getByRole('button', { name: 'Limpiar búsqueda' }).click(); await asentado(page, 500);

  // Si el rol mirado se queda sin nadie, su botón sigue ahí para quitarlo.
  const r = await svc(page, (s) => {
    const t = s.censoDelServicio().find(u => u.cuenta.rol === 'Técnico');
    return t ? s.nombrar(t.casa, t.nombre, 'Participante') === 'ok' : false;
  });
  await asentado(page, 500);
  ok(r === true, 'el único Técnico vuelve a Participante');
  ok(await tecnicos.count() === 1 && /\b0$/.test((await tecnicos.innerText()).trim()),
     `y el botón puesto sigue, con su cero: «${(await tecnicos.innerText()).trim().replace(/\s+/g, ' ')}»`);
  const vacia = (await page.locator('[data-sin-filas]').innerText()).trim();
  ok(vacia === 'Nadie es Técnico en el servicio.', `y la tabla no culpa a una búsqueda que no hay: «${vacia}»`);
  await tecnicos.click(); await asentado(page, 500);
  ok((await filas()).length === total, `quitarlo devuelve las ${total} filas`);
  ok(await tecnicos.count() === 0, 'y entonces se va, porque ya no hay Técnicos que mirar');
  ok(await page.evaluate(() => document.activeElement === document.querySelector('[data-filtros-rol] button')),
     'con el foco en el primero que queda del grupo, y no en el principio de la página');

  // Con un rol a la vista, la cabecera de cada casa dice cuántas responden de
  // cuántas tiene: «59 personas» junto a la cadena de una casa de sesenta y dos
  // parecería su tamaño.
  const participantes = page.getByRole('button', { name: /^Participantes\s+\d+$/ });
  await participantes.click(); await asentado(page, 500);
  const g0 = await cmp(page, (c) => ({ responden: c.grupos()[0].responden, total: c.grupos()[0].total }));
  const cabecera = (await page.locator('[data-participantes] tbody tr[data-casa]').first().innerText()).replace(/\s+/g, ' ');
  ok(g0.responden < g0.total && cabecera.includes(`${g0.responden} de ${g0.total} personas`),
     `con los Participantes a la vista, la cabecera de su casa dice cuántas de cuántas: «${cabecera.trim()}»`);
});

await seccion('Una casa no se queda sin Anfitrión', comoPropietario(), async (page) => {   // el del Club Alpino es Marcos Belda
  const sel = filaDe(page, 'Marcos Belda').locator('select');
  await sel.selectOption('Participante'); await asentado(page, 700);
  ok(await cmp(page, (c) => c.pendiente() === null), 'quitarle el rol al único Anfitrión de una casa ni siquiera llega a proponerse');
  ok(/necesita un Anfitrión/.test(await page.locator('body').innerText()), 'y se dice por qué');
  ok(await svc(page, (s) => s.anfitrionDe(s.casaDelComicio('3'))) === 'Marcos Belda', 'la casa conserva a su Anfitrión');
  ok(await sel.inputValue() === 'Anfitrión', 'y el selector no se queda mintiendo');
});
await seccion('Un Anfitrión no nombra Técnicos: el alcance lo decide el servicio', ir('Anfitrión', 'Registro', '/#/permisos'), async (page) => {
  const alcance = await cmp(page, (c) => c.asignables());
  ok(!alcance.includes('Técnico'), `un Anfitrión asigna ${alcance.join(', ')}, y el Técnico queda fuera`);
  // Cada fila ofrece una de dos cosas: el selector para nombrar o el candado que
  // dice por qué no.
  const filas = await page.locator('tbody tr').evaluateAll(trs => trs.map(tr => {
    const candado = tr.querySelector('td span.pista[data-pista]');
    return {
      bloqueada: !!candado,
      editable: !!tr.querySelector('td select'),
      motivo: candado?.querySelector('.sr-only')?.textContent?.trim() || null
    };
  }));
  const bloqueadas = filas.filter(f => f.bloqueada);
  ok(filas.length >= 2, `${filas.length} filas en la tabla, que es lo que da sentido a comparar`);
  ok(bloqueadas.length >= 1, `${bloqueadas.length} de ${filas.length} fuera de su alcance, con el candado puesto`);
  ok(filas.every(f => f.bloqueada !== f.editable),
     'y ninguna ofrece las dos cosas ni ninguna: o se puede nombrar, o dice por qué no');

  // El motivo va en texto oculto a la vista, no en un `title`, que no existe en
  // pantalla táctil ni lo lee un lector de pantalla sobre un `span`.
  ok(bloqueadas.every(f => /fuera de tu alcance|tu propio rol|sin cotejar/i.test(f.motivo || '')),
     `y el motivo va en texto, no solo al pasar por encima: «${bloqueadas[0]?.motivo?.trim()}»`);

  // La fila de quien reparte va marcada y con su motivo: «fuera de tu alcance»
  // junto al nombre de uno es cierto y no se entiende.
  const yo = await svc(page, (s) => s.miNombre());
  const propias = await page.locator('tbody tr:has(app-marca-propia)').evaluateAll(trs => trs.map(tr => ({
    texto: tr.innerText.replace(/\s+/g, ' ').trim(),
    motivo: tr.querySelector('td span.pista .sr-only')?.textContent?.trim() || null
  })));
  ok(propias.length === 1 && propias[0].texto.includes(yo),
     `la tabla marca una sola fila, la de ${yo}`);
  ok(/tu propio rol: lo asigna quien está por encima/.test(propias[0]?.motivo || ''),
     `y su candado dice por qué a ella: «${propias[0]?.motivo}»`);

  // La banda del día rotula sus botones «−7», «−1», «+1», «+7», sin unidad. El
  // nombre entero va en un globo, no en un `title` que tarda un segundo; y, si
  // el salto concluye algún comicio de la DEMO (desde el Registro del Club
  // Alpino, la Asamblea general del Ateneo), también el aviso, que se oye como
  // su descripción. El botón de plegarla se aparta por su `aria-expanded`.
  const dias = await page.locator('app-dia-demo button[data-pista]:not([aria-expanded])').evaluateAll(
    els => els.map(e => ({ rotulo: e.textContent.trim(), pista: e.getAttribute('data-pista'),
                           aria: e.getAttribute('aria-label'), title: e.getAttribute('title'),
                           descrito: document.getElementById(e.getAttribute('aria-describedby') ?? '')?.textContent.trim() ?? '' })));
  // Cuatro de jornadas y el que salta hasta la siguiente fase del comicio.
  ok(dias.length === 5 && dias.some(d => /hasta que cambie la fase($|\. )/.test(d.pista || '')),
     `los ${dias.length} botones de viaje llevan su nombre entero`);
  // Lo que se oye dice lo que se ve: el globo entero, en el nombre y la
  // descripción, precedido del rótulo cuando tiene palabras («Siguiente fase:
  // …»), como busca quien usa la voz.
  ok(dias.every(d => d.pista && sinSignos(d.aria + ' ' + d.descrito).includes(sinSignos(d.pista))
                  && (!/\p{L}{2}/u.test(d.rotulo) || sinSignos(d.aria).startsWith(sinSignos(d.rotulo)))),
     `y lo dicen igual a la vista y al oído: ${dias.map(d => d.rotulo + '→' + d.aria + (d.descrito ? ' (' + d.descrito + ')' : '')).join(', ')}`);
  ok(dias.some(d => d.descrito),
     `y el salto que concluye otro comicio lo avisa: ${dias.filter(d => d.descrito).map(d => d.rotulo).join(', ') || 'ninguno'}`);
  ok(dias.every(d => d.title === null),
     'sin title, que saldría un segundo después encima del otro');

  // El globo sale debajo: la banda cuelga de la barra, clavada con ella arriba,
  // y encima caería bajo la barra, que lo taparía.
  const masSiete = page.locator('app-dia-demo button[data-mover="7"]');
  const reposo = await masSiete.evaluate(e => getComputedStyle(e, '::after').opacity);
  await pasarPorElRotulo(page, masSiete);
  const geo = await masSiete.evaluate(e => {
    const r = e.getBoundingClientRect();
    const s = getComputedStyle(e, '::after');
    // Con el hueco hasta el botón, que es un borde transparente del globo.
    const alto = parseFloat(s.height);
    return {
      opacidad: s.opacity,
      alto,
      // En un elemento posicionado el navegador da el `top` usado, nunca
      // 'auto': el signo dice dónde está, positivo debajo y negativo encima.
      top: parseFloat(s.top),
      // Dónde acabaría el globo con la colocación de siempre, debajo…
      debajoAcabaEn: r.bottom + alto,
      // …y dónde empieza puesto encima, y dónde acaba la barra.
      encimaEmpiezaEn: r.top - alto,
      barra: document.querySelector('app-barra-aplicacion header').getBoundingClientRect().bottom,
      ventana: window.innerHeight
    };
  });
  ok(reposo === '0' && geo.opacidad === '1',
     `en reposo el globo no se ve, y con el ratón encima, sí (opacidad ${geo.opacidad})`);
  ok(geo.top > 0,
     `y sale por debajo del botón: empieza ${Math.round(geo.top)} px por debajo de su borde de arriba y mide ${Math.round(geo.alto)}`);
  // Lo que justifica la colocación: encima, el globo quedaría bajo la barra.
  // Si la banda deja de colgar de ella, esto cae.
  ok(geo.encimaEmpiezaEn < geo.barra,
     `hace falta: encima empezaría en ${Math.round(geo.encimaEmpiezaEn)} px, bajo la barra, que acaba en ${Math.round(geo.barra)}`);
  ok(geo.debajoAcabaEn <= geo.ventana,
     `y debajo cabe entero, acabando en ${Math.round(geo.debajoAcabaEn)} px de ${geo.ventana}`);
});

// Los roles son de la casa: la sala del Anfitrión lista la casa entera, no el
// censo del comicio activo. Desde la comisión del Ateneo, que deja fuera a
// María González, la casa saldría sin Gestora.
await seccion('La sala del Anfitrión es la de toda su casa, también desde una comisión', ir('Anfitrión', 'Votación'), async (page) => {
  const d = await svc(page, (s) => ({ entra: s.entrarEnComicio('5'), comision: s.censoDelComicio('5').length, casa: s.censoDeLaCasa().length }));
  ok(d.entra && d.comision < d.casa, `la Anfitriona pasa a la comisión: ${d.comision} de las ${d.casa} personas de la casa`);
  await page.goto(URL + '/#/permisos'); await quieto(page);
  const v = await cmp(page, (c) => ({ filas: c.filas().length, gestores: c.filas().filter(u => u.cuenta.rol === 'Gestor').map(u => u.nombre) }));
  ok(v.filas === d.casa, `y Permisos lista a toda la casa: ${v.filas} filas`);
  ok(v.gestores.join() === 'María González', `con su Gestora, que la comisión no incluye: ${v.gestores.join(', ') || 'ninguna'}`);
  ok(await page.getByRole('button', { name: /^Gestores\s+1$/ }).count() === 1, 'y el filtro de Gestores la cuenta');
});

// Lo que queda fuera de su alcance no se elige: la opción va desactivada, y la
// sala no tiene que decir después que no puede. Y Escape mientras un método de
// entrada compone es suyo: no desiste de lo propuesto.
await seccion('Las opciones fuera de alcance no se eligen, y el Escape que compone no desiste',
  ir('Anfitrión', 'Votación', '/#/permisos'), async (page) => {
  const { alguien, alcance } = await svc(page, (s) => ({
    alguien: s.censoDeLaCasa().find(({ nombre }) => { const c = s.estadoDeLaCuenta(nombre); return c.rol === 'Participante' && c.estado === 'VERIFICADA'; })?.nombre,
    alcance: s.rolesAsignables() }));
  const sel = filaDe(page, alguien).locator('select');
  const opciones = await sel.locator('option').evaluateAll((os) => os.map((o) => ({ rol: o.value, apagada: o.disabled })));
  const fuera = opciones.filter((o) => !alcance.includes(o.rol));
  ok(fuera.length > 0 && fuera.every((o) => o.apagada) && opciones.some((o) => o.rol === 'Gestor' && !o.apagada),
     `en la fila de ${alguien}, lo que no asigna (${fuera.map((o) => o.rol).join(', ')}) va desactivado, y Gestor se elige`);
  await sel.selectOption('Gestor'); await asentado(page, 400);
  await sel.focus();
  await sel.evaluate((e) => e.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, isComposing: true })));
  await ventana(page, 300, 'el Escape de una composición no deshace el cambio');
  ok(await cmp(page, (c) => c.pendiente() !== null),
     '  y un Escape del método de entrada, a medio componer, deja la propuesta en pie');
  await page.keyboard.press('Escape'); await asentado(page, 300);
  ok(await cmp(page, (c) => c.pendiente() === null), '  que el Escape de verdad retira');
});

// La sala dice en una frase lo que quien mira asigna (lo que el servicio le deja
// asignar) y pliega la cadena en cinco puestos, con el suyo señalado.
console.log('\n— Lo que se asigna, en una frase, y la cadena, plegada en cinco puestos —');
for (const [rol, fase] of [['Anfitrión', 'Votación'], ['Propietario', null]]) {
  const page = await ir(rol, fase, '/#/permisos');
  const asignables = await svc(page, (s) => s.rolesAsignables());
  const frase = (await page.locator('[data-asignables]').innerText()).split(/, | y /);
  ok(frase.join() === asignables.join(), `${rol}: la frase dice lo que asigna, como el servicio: ${frase.join(', ')}`);
  ok(await page.locator('ol[aria-label="Los cinco puestos, del que nombra a los demás al que no nombra a nadie"]').count() === 0
     && await page.locator('[data-metodo] app-desplegable').count() === 0, 'y la cadena empieza plegada, y no dentro de «Cómo se hace», que en el teléfono también se pliega');
  await page.getByRole('button', { name: '¿Quién nombra a quién?' }).click(); await asentado(page, 300);
  const puestos = page.locator('ol[aria-label="Los cinco puestos, del que nombra a los demás al que no nombra a nadie"] > li');
  const nombres = await puestos.evaluateAll((lis) => lis.map((li) => li.querySelector('strong')?.textContent.trim()));
  ok(nombres.join() === 'Propietario,Técnico,Anfitrión,Gestor,Participante', `abierta, cinco puestos de arriba abajo: ${nombres.join(' → ')}`);
  const propio = await puestos.evaluateAll((lis) => lis.filter((li) => li.getAttribute('aria-current') === 'true').map((li) => li.querySelector('strong')?.textContent.trim()));
  ok(propio.join() === rol, `y el de quien mira, señalado: ${propio.join() || 'ninguno'}`);
  await page.close();
}

// Por qué no se nombra a esa persona con ese rol en la casa de ese comicio.
const dicePorQue = async (page, casos) => {
  const motivos = await svcCon(page, (s, casos) => casos.map(([, , comicio, nombre, rol]) => s.motivoSinNombrar(s.casaDelComicio(comicio), nombre, rol)), casos);
  casos.forEach(([que, motivo], i) => ok(motivos[i] === motivo, `${que}: ${motivos[i] ?? 'ningún motivo en contra'}`));
};

// Un rol de confianza es para una cuenta cotejada. La Dirección ve las altas
// por cotejar de todas las casas, pero no nombra Gestora a ninguna: el
// servicio lo rechaza y la sala no lo ofrece. Con el código emitido ya está
// cotejada, aunque falte activarla.
await seccion('Un rol de confianza es para una cuenta cotejada', comoPropietario(), async (page) => {
  const pendiente = page.locator('tbody tr').filter({ hasText: 'Sofía Navarro' }).first();
  ok(await pendiente.locator('select').count() === 0, 'la fila de Sofía Navarro, pendiente de cotejo, no ofrece selector');
  ok(/Pendiente/i.test(await pendiente.innerText()), 'y dice en qué está su cuenta');
  ok(await pendiente.locator('span.pista').getAttribute('data-pista') === 'Cuenta sin cotejar: solo puede ser Participante',
     'y por qué no se le puede dar otro rol');
  const casa = await svc(page, (s) => s.censoDelServicio().find(u => u.nombre === 'Juan Bonito Bueno' && u.organizacion.startsWith('Ateneo')).casa);
  const juan = page.locator(`tr[data-fila="${casa}|Juan Bonito Bueno"]`);
  ok(/Cotejada/.test(await juan.innerText())
     && await juan.locator('option[value="Gestor"]').evaluate(o => !o.disabled),
     'la cuenta DEMO del Ateneo, con su código emitido, sí puede ser Gestora');
  const r = await svc(page, (s) => ({
    nombra: s.nombrar(s.casaDelComicio('1'), 'Sofía Navarro', 'Gestor') === 'ok',
    rol: s.censoDelServicio().find(u => u.nombre === 'Sofía Navarro').cuenta.rol,
    actas: [...new Set([s.comicioActivo(), '1', '5'])]
      .flatMap(id => s.actasDe(id))
      .filter(a => a.accion.includes('Sofía Navarro')).length
  }));
  ok(r.nombra === false && r.rol === 'Participante' && r.actas === 0,
     'y el servicio rechaza nombrarla Gestora sin escribir acta');

  // El servicio dice por qué no nombra, y la sala repite su motivo: sin copias
  // propias de las reglas ni un «fuera de tu alcance» para lo que no sabe.
  console.log('\n— Y cuando no nombra, el servicio dice por qué —');
  await dicePorQue(page, [
    ['en una casa que no existe', 'casa-inexistente', 'no-existe', 'Juan Pérez', 'Gestor'],
    ['un rol que no existe, que tampoco está en el alcance de nadie', 'rol-fuera-de-alcance', '1', 'Ana Martínez', 'Rey'],
    ['destituir al único Anfitrión, sin nadie que lo releve', 'sin-relevo', '3', 'Marcos Belda', 'Participante'],
    ['nombrar a quien no tiene fila en el censo de la casa', 'fuera-del-censo', '1', 'Nadie De Aquí', 'Gestor'],
    ['dar un rol de confianza a una cuenta sin cotejar', 'sin-cotejar', '1', 'Sofía Navarro', 'Gestor'],
    ['y nada que decir cuando cabe', null, '1', 'Ana Martínez', 'Gestor']
  ]);
});
await seccion('Y a una Anfitriona, igual', ir('Anfitrión', 'Votación'), async (page) => {   // Lucía Méndez, en el Ateneo
  await dicePorQue(page, [
    ['quien gobierna una casa no nombra en otra', 'otra-casa', '2', 'Juan Pérez', 'Gestor'],
    ['ni nombra Técnicos', 'rol-fuera-de-alcance', '1', 'Juan Pérez', 'Técnico'],
    ['ni toca su propio rol, que asigna quien está por encima', 'propio', '1', 'Lucía Méndez', 'Gestor'],
    ['y nombrar Gestora a alguien de su casa cabe', null, '1', 'Ana Martínez', 'Gestor']
  ]);
  // Una Anfitriona sin activar su cuenta, como la fundacional de una casa
  // recién desplegada.
  await svc(page, (s) => { s.enMiembro(s.casaActiva(), s.miNombre(), m => ({ ...m, alta: { ...m.alta, estado: 'CODIGO_EMITIDO' } })); });
  await dicePorQue(page, [['hasta que su cuenta está sin activar', 'sin-activar', '1', 'Ana Martínez', 'Gestor']]);
  ok(await svc(page, (s) => s.nombrar(s.casaActiva(), 'Ana Martínez', 'Gestor')) === 'sin-activar', '  y entonces no nombra, y lo dice');
});

await seccion('En una casa, las dos tablas casan columna a columna',
  ir('Anfitrión', 'Votación', '/#/permisos', { viewport: { width: 1400, height: 900 } }), async (page) => {
  // Una sobre otra y con las mismas columnas alineadas, se leen como una sola.
  for (const ancho of [1400, 1024]) {
    await alAncho(page, ancho, 900);
    const d = await page.evaluate(() => {
      const bordes = (s) => [...document.querySelectorAll(`${s} thead th`)].map((th) => Math.round(th.getBoundingClientRect().left));
      return { arriba: bordes('[data-responsables]'), abajo: bordes('[data-participantes]') };
    });
    ok(d.arriba.length === 5 && d.abajo.length === 5 && d.arriba.every((x, i) => Math.abs(x - d.abajo[i]) <= 1),
       `a ${ancho} px, cada columna de los responsables empieza donde la de los participantes: ${d.arriba.join(', ')} y ${d.abajo.join(', ')}`);
  }
});

// Dejar la casa sin Gestor, o el servicio sin Técnico, se dice al proponerlo,
// con cualquier rol nuevo, y el aviso lo mira: nombrado Técnico, el único Gestor
// tampoco coteja; nombrada Anfitriona, la única Gestora sigue cotejando ella, y
// la pregunta no le pasa la cola a quien releva. Y el único Técnico deja el
// servicio sin Técnico con cualquier rol de la casa, no solo al volver a
// Participante.
await seccion('La pregunta avisa al quitar al único Gestor o al único Técnico', comoPropietario(), async (page) => {
  const pregunta = async (nombre, rol) => {
    await filaDe(page, nombre).locator('select').selectOption(rol); await asentado(page, 600);
    const dicha = await cmp(page, (c) => c.preguntaDicha()), leida = await preguntaAbierta(page);
    ok(leida.includes(dicha), `hacer ${rol} a ${nombre} se anuncia como se lee${leida.includes(dicha) ? '' : `: se lee «${leida}»`}`);
    await desistir(page);
    return dicha;
  };
  // El de Puente Verde, cuyo comicio ya concluyó: en el Ateneo, la Gestora
  // firmó en la Asamblea general, que aún vota.
  const gestor = await pregunta('Julián Bravo', 'Técnico');
  ok(/Es el único Gestor de la casa: hasta que haya otro, las altas las cotejará su Anfitrión, Elsa Carrión\./.test(gestor),
     `nombrar Técnico al único Gestor de Puente Verde dice quién llevará la cola: «${gestor}»`);
  const gestora = await pregunta('María González', 'Anfitrión');
  ok(gestora.includes('Relevas a Lucía Méndez')
     && gestora.includes('Es el único Gestor de la casa: como Anfitrión seguirá cotejando las altas hasta que haya otro Gestor.')
     && !gestora.includes('las altas las cotejará su Anfitrión'),
     `nombrar Anfitriona a la única Gestora del Ateneo dice que seguirá cotejando ella, no quien vuelve a Participante: «${gestora}»`);
  for (const rol of ['Participante', 'Gestor', 'Anfitrión']) {
    const tecnico = await pregunta('Miguel Serrano', rol);
    // La Dirección conserva el nombramiento de Anfitrión como último recurso.
    ok(tecnico.includes('Es el único Técnico del servicio: hasta que nombres otro, nadie visitará las casas') && /Los relevos de Anfitrión los harás tú/.test(tecnico),
       `hacer ${rol} al único Técnico avisa de que el servicio se queda sin él, y de que los relevos de Anfitrión quedan en manos de la Dirección`);
  }
});

// El Técnico nombra Anfitrión también a un Gestor, que ya coteja las
// altas de la casa: en su fila solo se elige Anfitrión. Devolverlo a
// Participante, o nombrar Gestores, sigue siendo cosa del Anfitrión.
await seccion('El Técnico de visita nombra Anfitrión a un Gestor, y nada más sobre él', ir('Técnico'), async (page) => {
  await svc(page, (s) => s.visitarComicio('4', 'Revisión de soporte') === 'ok');   // de visita en Puente Verde
  await page.goto(URL + '/#/permisos'); await quieto(page);
  // Un Gestor que agota su código vuelve a la cola con el cargo: el candado no
  // dice que solo pueda ser Participante.
  const conElAlta = (alta) => svcCon(page, (s, alta) => {
    let antes;
    s.enMiembro(s.casaDelComicio('4'), 'Julián Bravo', (m) => { antes = m.alta; return { ...m, alta }; });
    return antes;
  }, alta);
  const suAlta = await conElAlta({ estado: 'PENDIENTE' }); await quieto(page);
  const candado = await page.locator('tbody tr').filter({ hasText: 'Julián Bravo' }).locator('td span.pista-frase').getAttribute('data-pista');
  ok(candado === 'Cuenta sin cotejar: no puede ser Anfitrión', `a un Gestor con el código agotado, el candado le dice lo suyo: «${candado}»`);
  await conElAlta(suAlta); await quieto(page);
  const sel = filaDe(page, 'Julián Bravo').locator('select');
  const opciones = await sel.locator('option').evaluateAll((os) => os.map((o) => ({ rol: o.value, apagada: o.disabled, puesta: o.selected })));
  ok(opciones.filter((o) => !o.apagada).map((o) => o.rol).join() === 'Anfitrión' && opciones.find((o) => o.puesta)?.rol === 'Gestor',
     `en la fila de Julián Bravo, Gestor de Puente Verde, solo se elige Anfitrión: ${opciones.map((o) => o.rol + (o.apagada ? ' (apagada)' : '')).join(', ')}`);
  await sel.selectOption('Anfitrión'); await asentado(page, 600);
  const dicha = await cmp(page, (c) => c.preguntaDicha());
  ok(dicha.includes('Relevas a Elsa Carrión')
     && dicha.includes('Es el único Gestor de la casa: como Anfitrión seguirá cotejando las altas hasta que haya otro Gestor.'),
     `la pregunta dice a quién releva y quién seguirá con la cola: «${dicha}»`);
  await page.getByRole('textbox', { name: 'Motivo para relevar a Elsa Carrión' }).fill('Lo pide la casa');
  await page.getByRole('button', { name: /^Sí, nombrar Anfitrión$/ }).click(); await asentado(page, 600);
  const roles = await cmp(page, (c) => Object.fromEntries(c.filas().map((u) => [u.nombre, u.cuenta.rol])));
  ok(roles['Julián Bravo'] === 'Anfitrión' && roles['Elsa Carrión'] === 'Participante'
     && await svc(page, (s) => s.anfitrionDe(s.casaDelComicio('4'))) === 'Julián Bravo',
     'confirmado, Julián Bravo es el Anfitrión de Puente Verde, y Elsa Carrión vuelve a Participante');

  // Quien es Técnico en una casa puede tener cuenta en otra: se da de alta con su
  // clave y un Gestor la coteja. De visita en ella, el alcance del Técnico llega a
  // su propia fila, y nombrándose Anfitrión gobernaría una casa cliente sin que
  // nadie por encima lo firmara. Nadie se nombra a sí mismo.
  console.log('\n— Ni el Técnico de visita se nombra a sí mismo en una casa de la que es miembro —');
  const d = await svc(page, (s) => {
    const yo = s.miNombre();
    // Su cuenta en Puente Verde, como la dejan el alta y el cotejo.
    s.enCasa(s.casaActiva(), _c => ({ ..._c, miembros: [..._c.miembros,
      { id: Math.max(..._c.miembros.map(m => m.id)) + 1, nombre: yo, vinculo: 'General', rol: 'Participante', alta: { estado: 'VERIFICADA' } }] }));
    return { yo, motivo: s.motivoSinNombrar(s.casaDelComicio('4'), yo, 'Anfitrión', 'La casa lo ha pedido'),
      nombra: s.nombrar(s.casaDelComicio('4'), yo, 'Anfitrión', 'La casa lo ha pedido') === 'ok', anfitrion: s.anfitrionDe(s.casaDelComicio('4')) };
  });
  ok(d.motivo === 'propio' && !d.nombra && d.anfitrion === 'Julián Bravo',
     `${d.yo}, Técnico del Ateneo y Participante de Puente Verde, no se nombra Anfitrión de la casa que visita: «${d.motivo}»`);
  await quieto(page);
  const propia = page.locator('tbody tr:has(app-marca-propia)');
  ok(await propia.count() === 1 && await propia.locator('select').count() === 0
     && /tu propio rol: lo asigna quien está por encima/i.test(await propia.locator('td span.pista .sr-only').textContent()),
     'y Permisos le pone el candado en su fila, con el motivo que da a cualquiera');
});

// Cada motivo, con las palabras de esta sala; y si el rechazo deja a la persona
// sin selector, el foco va a su fila, que lo admite, y no se pierde.
await seccion('El motivo de un rechazo, con sus palabras, y el foco en la fila que se queda sin selector', comoPropietario(), async (page) => {
  const casa = await svc(page, (s) => s.censoDelServicio().find(f => f.nombre === 'Lucía Méndez').casa);
  const fila = page.locator(`tr[data-fila="${casa}|Juan Bonito Bueno"]`);
  const avisado = () => page.locator('app-aviso [role="status"]').textContent();
  // Con su código emitido y sin activar, la cuenta con que se entra como
  // Participante no puede ser Anfitriona: no podría administrar la casa.
  await fila.locator('select').selectOption('Anfitrión'); await asentado(page, 600);
  const sinActivar = (await avisado()).trim();
  ok(sinActivar === 'No se ha asignado el rol de Anfitrión. Juan Bonito Bueno aún no ha activado su cuenta: como Anfitrión no podría administrar «Ateneo de Valdebruma». Que la active antes con su código.'
     && await fila.locator('select').inputValue() === 'Participante' && await cmp(page, (c) => c.pendiente() === null),
     `proponer Anfitrión a quien no ha activado su cuenta lo dice con su motivo, sin pregunta: «${sinActivar}»`);
  // Gestor sí cabe; pero entre proponer y confirmar agota los intentos de su
  // código y vuelve a la cola, sin cotejar.
  await fila.locator('select').selectOption('Gestor'); await asentado(page, 600);
  const propuesto = await cmp(page, (c) => c.pendiente()?.a ?? null);
  await svc(page, new Function('s',
    `s.enMiembro(${JSON.stringify(casa)}, 'Juan Bonito Bueno', m => ({ ...m, alta: { estado: 'PENDIENTE', codigoAnulado: Date.UTC(2026, 0, 1, 10) } }));`));
  await page.getByRole('button', { name: /^Sí, nombrar Gestor$/i }).click(); await asentado(page, 700);
  const sinCotejar = (await avisado()).trim();
  const foco = await page.evaluate(() => document.activeElement?.getAttribute('data-fila') ?? document.activeElement?.tagName);
  ok(propuesto === 'Gestor' && sinCotejar === 'No se ha asignado el rol de Gestor. La cuenta de Juan Bonito Bueno está sin cotejar: solo puede ser Participante.'
     && await fila.locator('select').count() === 0,
     `con el código agotado a medio camino, el rechazo lo dice y su fila se queda con el candado: «${sinCotejar}»`);
  ok(foco === `${casa}|Juan Bonito Bueno`, `  y el foco va a su fila, no al principio de la página: ${foco}`);
});

// El Técnico es del servicio y la Dirección lo nombra en cualquier casa: el
// acceso lo encarna sea de la que sea. Sin ninguno, el acceso lo dice con su
// candado y el motivo, no con un error que reintentar no arregla.
await seccion('El Técnico se busca en todo el servicio, y sin ninguno el acceso lo dice', comoPropietario(), async (page) => {
  const r = await svc(page, (s) => {
    const coral = s.comiciosDe('2')[0].id;
    const miguel = s.censoDelServicio().find(u => u.cuenta.rol === 'Técnico');
    return { ismael: s.nombrar(s.casaDelComicio(coral), 'Ismael Prat', 'Técnico') === 'ok',
             miguel: s.nombrar(miguel.casa, miguel.nombre, 'Participante') === 'ok',
             tecnicos: s.censoDelServicio().filter(u => u.cuenta.rol === 'Técnico').map(u => u.nombre) };
  });
  ok(r.ismael && r.miguel && r.tecnicos.join() === 'Ismael Prat',
     `la Dirección nombra Técnico a Ismael Prat, de la Coral, y devuelve a Miguel Serrano: queda ${r.tecnicos.join()}`);
  await volverAEntrar(page, 'Técnico');
  ok(await svc(page, (s) => s.miNombre() === 'Ismael Prat' && s.miRol() === 'Técnico'),
     'y entrar como Técnico abre la sesión de Ismael Prat, aunque no sea de la casa base');
  await volverAEntrar(page, 'Propietario');
  ok(await svc(page, (s) => s.nombrar(s.casaDelComicio(s.comiciosDe('2')[0].id), 'Ismael Prat', 'Participante') === 'ok'),
     'la Dirección lo devuelve también a Participante: el servicio se queda sin Técnicos');
  await page.goto(URL + '/#/login'); await quieto(page);
  const boton = page.getByRole('button', { name: /^Técnico/ });
  const texto = (await boton.innerText()).replace(/\s+/g, ' ');
  ok(await boton.getAttribute('aria-disabled') === 'true' && /Nadie lo ejerce hoy en el servicio: lo nombra la Dirección\./.test(texto),
     `y el acceso cierra el rol con su candado y el motivo: «${texto}»`);
  ok(await svc(page, (s) => s.entrarConRol('Técnico')) === false, 'como el servicio, que no abre esa sesión');
});

// El Técnico coteja a los fundadores: se le nombra con la cuenta activada, como
// a un Anfitrión. Y el personal del servicio no tiene voto ni cargo en ninguna
// casa cliente: no se nombra Técnico a quien es miembro de otra casa, ni a quien
// vota o firma en un comicio abierto de la suya, ni se da un cargo de casa a
// quien es Técnico en otra.
await seccion('El personal del servicio no tiene cargo ni voto en ninguna casa cliente', comoPropietario(), async (page) => {
  const r = await svc(page, (s) => {
    const juan = 'Juan Bonito Bueno', roles = () => JSON.stringify(s.censoDelServicio().filter(u => u.nombre === juan).map(u => u.cuenta.rol));
    const antes = roles();
    // Juan Bonito Bueno espera con su código en el Ateneo, y en Puente Verde ya
    // activó su cuenta.
    const r = {
      sinActivar: s.motivoSinNombrar(s.casaDelComicio('1'), juan, 'Técnico'), nombradoSinActivar: s.nombrar(s.casaDelComicio('1'), juan, 'Técnico') === 'ok',
      miembro: s.motivoSinNombrar(s.casaDelComicio('4'), juan, 'Técnico'), nombradoMiembro: s.nombrar(s.casaDelComicio('4'), juan, 'Técnico') === 'ok'
    };
    r.intacto = roles() === antes;
    // Miguel Serrano, Técnico del Ateneo, con su alta cotejada en el Club Alpino.
    s.enCasa('3', _c => ({ ..._c, miembros: [..._c.miembros, { id: 99, nombre: 'Miguel Serrano', vinculo: 'Refugio y rutas',
      rol: 'Participante', alta: { estado: 'CODIGO_EMITIDO', codigo: '123456', emitidoPor: 'Marcos Belda' } }] }));
    r.cargo = s.motivoSinNombrar(s.casaDelComicio('3'), 'Miguel Serrano', 'Gestor');
    r.nombradoGestor = s.nombrar(s.casaDelComicio('3'), 'Miguel Serrano', 'Gestor') === 'ok';
    r.enSuCasa = s.motivoSinNombrar(s.casaDelComicio('1'), 'Miguel Serrano', 'Participante');
    // Amparo Gil, vecina de Puente Verde, con una cuenta en el Club Alpino: un
    // alta pendiente no la ata a esa casa; el cargo de Gestora que conserva al
    // agotar su código, sí.
    const enElClub = (rol, alta) => s.enCasa('3', _c => ({ ..._c, miembros: [..._c.miembros.filter(m => m.nombre !== 'Amparo Gil'),
      { id: 98, nombre: 'Amparo Gil', vinculo: '', rol, alta }] }));
    enElClub('Participante', { estado: 'PENDIENTE' });
    r.altaSinCargo = s.motivoSinNombrar(s.casaDelComicio('4'), 'Amparo Gil', 'Técnico');
    enElClub('Gestor', { estado: 'PENDIENTE', codigoAnulado: Date.UTC(2026, 0, 1, 10) });
    r.conCargo = s.motivoSinNombrar(s.casaDelComicio('4'), 'Amparo Gil', 'Técnico');
    // En su propia casa, quien vota o firma en un comicio que no ha concluido:
    // Juan Pérez votó en la Asamblea general y María González firmó en ella,
    // que está en Votación; Elena Ríos firmó en la Comisión, en Publicación.
    r.voto = s.motivoSinNombrar(s.casaDelComicio('1'), 'Juan Pérez', 'Técnico');
    r.nombradoConVoto = s.nombrar(s.casaDelComicio('1'), 'Juan Pérez', 'Técnico') === 'ok';
    r.firma = s.motivoSinNombrar(s.casaDelComicio('1'), 'María González', 'Técnico');
    r.firmaEnLaComision = s.motivoSinNombrar(s.casaDelComicio('5'), 'Elena Ríos', 'Técnico');
    r.otroCargo = s.motivoSinNombrar(s.casaDelComicio('1'), 'Juan Pérez', 'Gestor');
    return r;
  });
  ok(r.sinActivar === 'tecnico-sin-activar' && !r.nombradoSinActivar,
     `la Dirección no nombra Técnico a quien no ha activado su cuenta, como no le daría la anfitrionía (${r.sinActivar})`);
  ok(r.miembro === 'miembro-de-otra-casa' && !r.nombradoMiembro && r.intacto,
     `ni a quien, con la suya activada, está cotejado en otra casa, donde quizá ya votó (${r.miembro})`);
  ok(r.cargo === 'del-servicio' && !r.nombradoGestor,
     `y a quien es Técnico en una casa no se le da un cargo en otra (${r.cargo})`);
  ok(r.enSuCasa === null, '  devolverlo a Participante en la suya, sí');
  ok(r.altaSinCargo === null && r.conCargo === 'miembro-de-otra-casa',
     `un alta pendiente en otra casa no impide nombrarla, pero el cargo que conserva allí sin cotejo, sí (${r.altaSinCargo}, ${r.conCargo})`);
  ok(r.voto === 'con-actividad-abierta' && !r.nombradoConVoto
     && r.firma === 'con-actividad-abierta' && r.firmaEnLaComision === 'con-actividad-abierta',
     `en su casa, no se nombra Técnico a quien votó o firmó en un comicio que no ha concluido (${r.voto}, ${r.firma}, ${r.firmaEnLaComision})`);
  ok(r.otroCargo === null, '  otro cargo, sí: solo el personal del servicio deja de votar');
  // Permisos lo dice con el motivo del servicio, al proponerlo.
  const avisado = async () => (await page.locator('app-aviso [role="status"]').textContent()).trim();
  await page.locator('#buscar-permisos').fill('Juan Bonito'); await asentado(page, 500);
  const selector = page.locator('select[aria-label="Rol de Juan Bonito Bueno en Asociación Vecinal Puente Verde"]');
  await selector.selectOption('Técnico'); await asentado(page, 600);
  ok(/tiene en otra casa la cuenta cotejada o un cargo, y el personal del servicio no vota ni tiene cargo en ninguna/.test(await avisado())
     && await selector.inputValue() === 'Participante',
     `Permisos dice por qué, y el selector vuelve a su rol: «${await avisado()}»`);
  await page.locator('#buscar-permisos').fill('Juan Pérez'); await asentado(page, 500);
  const suyo = page.locator('select[aria-label="Rol de Juan Pérez en Ateneo de Valdebruma"]');
  await suyo.selectOption('Técnico'); await asentado(page, 600);
  ok(/Juan Pérez ha empezado a votar o ha firmado en un comicio de «Ateneo de Valdebruma» que aún no ha concluido/.test(await avisado())
     && await suyo.inputValue() === 'Participante',
     `y en su casa, que tiene votos en un comicio abierto: «${await avisado()}»`);
});

await seccion('Un Gestor que aún no ha activado su cuenta no lleva la cola',
  nuevaSesion({ viewport: { width: 1500, height: 1500 } }), async (page) => {
  // La Anfitriona de la Coral emite su código a Berta Nogal y la nombra Gestora
  // antes de que active su cuenta, como admite `motivoSinNombrar`; después
  // devuelve a Participante a Tomás Vela, el Gestor que cotejaba. Berta no
  // coteja hasta activar su cuenta (`motivoSinAlcance`): lo que la casa dice de
  // quién lleva la cola ha de contarlo así, sin dejar de pintar a su Gestora.
  const ve = async (ruta) => { await page.goto(URL + ruta); await quieto(page); };
  const texto = async (selector) => (await page.locator(selector).first().innerText()).replace(/\s+/g, ' ');
  await entrar(page, 'Anfitrión', 'Verificación');   // Rosa Iglesias, en la junta de la Coral
  const r = await svc(page, (s) => {
    const id = s.comicioActivo();
    const codigo = s.emitirCodigo('Berta Nogal', 'Cuerda de contraltos');
    const nombrada = s.nombrar(s.casaDelComicio(id), 'Berta Nogal', 'Gestor') === 'ok';
    return { yo: s.miNombre(), casa: s.nombreDeLaCasa(), codigo, nombrada, estado: s.estadoDeLaCuenta('Berta Nogal').estado,
             tomas: s.dejaLaColaSinGestor(s.casaDelComicio(id), 'Tomás Vela'), berta: s.dejaLaColaSinGestor(s.casaDelComicio(id), 'Berta Nogal') };
  });
  ok(r.yo === 'Rosa Iglesias' && r.casa === 'Coral de Torrecierzo' && /^\d{6}$/.test(r.codigo) && r.nombrada && r.estado === 'CODIGO_EMITIDO',
     `${r.yo} emite su código a Berta Nogal y la nombra Gestora de la ${r.casa}, aún sin activar`);
  ok(r.tomas === 'sin-activar' && r.berta === null,
     `devolver a Tomás Vela deja la cola sin Gestor que coteje («${r.tomas}»); devolver a Berta, que aún no coteja, nada («${r.berta}»)`);

  await ve('/#/permisos');
  await filaDe(page, 'Tomás Vela').locator('select').selectOption('Participante'); await asentado(page, 700);
  const pregunta = await texto('tr.bg-aviso-fondo');
  ok(pregunta.includes('Es el único Gestor de la casa con la cuenta activada: hasta que otro Gestor active la suya, las altas las cotejarás tú.'),
     `la pregunta dice quién llevará la cola: «${pregunta}»`);
  await page.getByRole('button', { name: /^Sí, devolver a Participante$/ }).click(); await asentado(page, 700);
  const casa = await svc(page, (s) => {
    // El parte de guardia es del personal del servicio: se lee con su puesto.
    s._sesion.update(z => ({ ...z, puesto: 'Técnico' }));
    const diagnosticos = s.diagnosticoDeLosComicios().filter(d => d.nombre === 'Coral de Torrecierzo');
    s._sesion.update(z => ({ ...z, puesto: 'Anfitrión' }));
    return { tomas: s.estadoDeLaCuenta('Tomás Vela').rol, reparte: s.reparteDeLaCasa(), quien: s.quienCoteja().rol, diagnosticos };
  });
  casa.partes = casa.diagnosticos.map(d => motivosDeIncidencia(d).find(m => /Gestor/.test(m.etiqueta))).map(m => m && `${m.etiqueta}: ${m.porque}`);
  ok(casa.tomas === 'Participante' && casa.reparte.gestores === 1 && casa.reparte.gestoresQueCotejan === 0 && casa.quien === 'Anfitrión',
     'confirmado, la Coral tiene una Gestora que aún no coteja, y quien coteja es su Anfitriona');
  ok(casa.partes.length === 2 && casa.partes.every(m => m === 'Gestor sin activar: Ningún Gestor ha activado aún su cuenta: solo su Anfitrión coteja las altas'),
     `el parte del Técnico lo dice en sus dos comicios: «${casa.partes[0]}»`);

  // Su Inicio le pide cotejar, sin dejar de contar a su Gestora.
  await ve('/#/panel-anfitrion');
  const ahora = await texto('app-ahora');
  ok(ahora.includes('Tu Gestor aún no coteja') && ahora.includes('Hasta que active su cuenta con su código, las altas las cotejas tú')
     && await page.locator('[data-siguiente-paso]').filter({ hasText: /^\s*Cotejar las altas\s*$/ }).count() === 1,
     `su Inicio le pide cotejar las altas: «${ahora}»`);
  ok((await texto('li[app-entrada]:has-text("Administra los permisos")')).includes('1 Gestor'),
     'y la fila de los permisos sigue contando a su Gestora');

  // La Configuración no le atribuye el cotejo a quien aún no coteja.
  await ve('/#/espacio');
  await elegirOpcion(page, 'Ámbito', 'Solo estos vínculos'); await asentado(page, 300);
  const nota = await texto('[data-por-cotejar]');
  ok(/fuera de ese recuento: tu Gestor aún no ha activado su cuenta, y sin tu cotejo no entran? en el censo\./.test(nota),
     `la Configuración lo dice: «${nota}»`);

  // Transparencia cuenta quién termina de cotejar las cuentas.
  await ve('/#/auditoria#participantes');
  const coteja = (await texto('main')).match(/Antes, en la Verificación,[^.]*\./)?.[0];
  ok(coteja === 'Antes, en la Verificación, el Anfitrión termina de cotejar las cuentas registradas a tiempo, sin altas nuevas por este comicio.',
     `Transparencia dice que las termina de cotejar el Anfitrión: «${coteja}»`);

  // Con el código de Berta agotado, su alta vuelve a la cola con el puesto. No
  // se declina: un rol de confianza pide una cuenta cotejada.
  const cola = await svc(page, (s) => {
    s.enMiembro(s.casaActiva(), 'Berta Nogal', m => ({ ...m, alta: { estado: 'PENDIENTE', codigoAnulado: Date.UTC(2026, 0, 1, 10) } }));
    return { motivo: s.rechazarAlta('Berta Nogal', 'No consta en la cuerda'), cuenta: s.estadoDeLaCuenta('Berta Nogal') };
  });
  ok(cola.motivo === 'con-cargo' && cola.cuenta.estado === 'PENDIENTE' && cola.cuenta.rol === 'Gestor',
     `el servicio no declina el alta de su Gestora: «${cola.motivo}»`);
  await ve('/#/verificacion');
  const boton = (nombre) => page.getByRole('button', { name: nombre, exact: true }).count();
  ok(await boton('Declinar el alta de Berta Nogal') === 0 && await boton('Emitir código para Berta Nogal') === 1
     && await boton('Declinar el alta de Aurelio Fresneda') === 1,
     'y la cola no se lo ofrece, aunque sí emitirle otro código; a Aurelio Fresneda, que solo participa, sí');

  // Quien espera su cotejo en la casa acude a la Anfitriona, y la
  // correspondencia abre por ella.
  await ve('/#/login');
  await entrar(page, 'Participante', 'Publicación');   // Juan Bonito Bueno, en la Coral
  await ve('/#/ayuda'); await ve('/#/comunicacion');
  const partida = await comp(page, (c) => c.grupo(), 'app-comunicacion');
  ok(partida === 'anfitrion', `y la correspondencia de un Participante abre por la Anfitriona, no por los Gestores: «${partida}»`);
  await ve('/#/ayuda');
  const canal = await texto('main [data-recurso]');
  ok(canal.includes('Ningún Gestor de tu casa ha activado aún su cuenta: acude al Anfitrión') && !/no tiene Gestor/.test(canal),
     `y la ayuda no dice que la casa no tenga Gestor: «${canal}»`);
});

// En fila, la chapa de una celda no se parte, porque en dos renglones se
// deforma (styles.css); su columna se lo cobra a las de texto. Se mira de 768 a
// 900 px, donde las «Pendiente» de la casa del Anfitrión se partirían.
await seccion('En fila, ninguna chapa parte renglón',
  ir('Anfitrión', 'Votación', '/#/permisos', { viewport: { width: 768, height: 900 } }), async (page) => {
  // Los renglones de cada chapa en fila, por la altura de sus palabras.
  const RENGLONES = () => [...document.querySelectorAll('.marco-tabla tbody td .chapa')]
    .filter((c) => c.checkVisibility() && getComputedStyle(c.closest('tr')).display === 'table-row')
    .map((c) => {
      const alturas = [];
      const w = document.createTreeWalker(c, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        for (const m of n.textContent.matchAll(/\S+/g)) {
          const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
          const y = r.getClientRects()[0]?.top;
          if (y !== undefined && !alturas.some((a) => Math.abs(a - y) < 4)) alturas.push(y);
        }
      }
      return { texto: c.textContent.trim().replace(/\s+/g, ' '), renglones: alturas.length };
    });
  const partidas = [], vistas = new Set();
  for (const ancho of [768, 800, 850, 900]) {
    await alAncho(page, ancho, 900);
    for (const c of await page.evaluate(RENGLONES)) {
      vistas.add(c.texto);
      if (c.renglones > 1) partidas.push(`«${c.texto}», a ${ancho} px, en ${c.renglones}`);
    }
  }
  ok(vistas.has('Pendiente') && partidas.length === 0,
     `de 768 a 900 px, en fila, ninguna chapa de Permisos parte renglón: ${[...vistas].map((v) => `«${v}»`).join(', ')}`
     + (partidas.length ? `; parten: ${partidas.join('; ')}` : ''));
});

await fin();
