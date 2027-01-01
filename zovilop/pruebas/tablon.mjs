// Lo que el Anfitrión dice a toda la casa a la vez llega desde el tablón de
// Comunicación. Quien votó sabe por él qué hará la casa con sus Referentes.
//
// Lo leen los miembros cotejados y el Técnico de visita; lo nuevo espera entero
// en el Inicio de cada miembro hasta que lo da por leído, o hasta que lo ve en
// el tablón, y lo sembrado, que es la historia de la casa, no. Con la
// clasificación publicada, un aviso puede ser la respuesta de la casa a sus
// Referentes, que Transparencia pone bajo la clasificación.
//
// En el Ateneo de Valdebruma (la casa «1», con la asamblea en Votación) y en
// Puente Verde (la «4», con su comicio clasificado).
import { URL, AXE, svc, svcCon, abrirNavegador, quieto, asentado, alAncho, dosFotogramas, enteroEnLaVentana, infraccionesDeAxe, transicionesAcabadas, elegirOpcion, dobleClic } from './comun.mjs';

const { ok, nuevaSesion, fin } = await abrirNavegador({ width: 1280, height: 1000 });

const INICIO = { Participante: '/panel', Gestor: '/panel-gestor', 'Anfitrión': '/panel-anfitrion' };
const POR_LEER = '[data-avisos-por-leer]';

// Encarna a alguien, con su puesto y su comicio, y va a donde se pida: si no,
// a su Inicio.
async function como(page, nombre, puesto, comicio, ruta = INICIO[puesto]) {
  await svcCon(page, (s, [n, p, c]) => { s._sesion.update(z => ({ ...z, nombre: n, puesto: p, comicio: c, modoParticipacion: false })); },
    [nombre, puesto, comicio]);
  await page.goto(URL + '/#' + ruta); await quieto(page);
}

// Lo que dice cada aviso de un sitio: quién lo firma, de qué trata y qué dice.
const avisosEn = (page, donde) => page.locator(`${donde} [data-aviso-de-la-casa]`).evaluateAll((els) => els.map((e) => ({
  firma: e.querySelector('[data-firma-del-aviso]')?.textContent.trim(),
  alcance: e.querySelector('[data-alcance]')?.textContent.trim() ?? '',
  cuerpo: e.querySelector('[data-cuerpo]')?.textContent.trim(),
  cuando: e.querySelector('[data-cuando]')?.textContent.trim()
})));

// Las infracciones de accesibilidad de la página, con axe puesto una vez.
async function infracciones(page) {
  await transicionesAcabadas(page);
  if (!await page.evaluate(() => typeof window.axe !== 'undefined')) await page.addScriptTag({ content: AXE });
  return (await page.evaluate(infraccionesDeAxe)).map(v => `${v.id} (${v.impacto}, ${v.nodos.length}): ${v.nodos[0].donde}`);
}

const page = await nuevaSesion();
await page.goto(URL + '/#/'); await quieto(page);
const ateneo = await svc(page, (s) => {
  s.entrarConRol('Anfitrión', '1');
  const cuentas = Object.entries(s.cuentasDe('1'));
  return {
    anfitriona: s.miNombre(),
    socia: cuentas.find(([n, c]) => c.rol === 'Participante' && c.estado === 'VERIFICADA' && n !== 'Juan Bonito Bueno')?.[0],
    pendiente: cuentas.find(([, c]) => c.rol === 'Participante' && c.estado === 'PENDIENTE')?.[0]
  };
});
ok(ateneo.anfitriona === 'Lucía Méndez' && ateneo.socia && ateneo.pendiente,
   `en el Ateneo, su Anfitriona, una socia con la cuenta activada y un alta sin cotejar: ${JSON.stringify(ateneo)}`);

console.log('\n— Lo sembrado se lee en el tablón, y no avisa en el Inicio —');
{
  await como(page, ateneo.socia, 'Participante', '1');
  ok(await page.locator(POR_LEER).count() === 0, `${ateneo.socia}: su Inicio no avisa de lo sembrado, que es la historia de la casa`);
  await page.goto(URL + '/#/comunicacion#avisos'); await quieto(page);
  const pestana = page.locator('[data-vista="avisos"]');
  ok(await pestana.getAttribute('aria-current') === 'page' && (await pestana.innerText()).trim() === 'Avisos de la casa',
     'Comunicación tiene una tercera pestaña, «Avisos de la casa», que abre el fragmento «#avisos»');
  const avisos = await avisosEn(page, '[data-tablon]');
  ok(avisos.length === 2 && avisos.every((a) => a.firma === 'Lucía Méndez')
     && avisos[0].alcance === 'Sobre «Asamblea general»' && /^Ya está abierta la votación de la asamblea/.test(avisos[0].cuerpo)
     && avisos[1].alcance === 'Sobre «Comisión de local y servicios»',
     `los dos de la Anfitriona, el último primero, cada uno con el comicio del que trata: ${JSON.stringify(avisos.map((a) => a.alcance))}`);
  ok(avisos.every((a) => /^\d\d\/\d\d\/\d{4} a las \d\d:\d\d$/.test(a.cuando)), `y su fecha y su hora: ${avisos.map((a) => a.cuando)}`);
  ok(await page.locator('[data-redactor-de-avisos]').count() === 0, 'una socia los lee, y no los publica');
}

console.log('\n— Quien aún no lee la casa no tiene la pestaña —');
{
  await como(page, ateneo.pendiente, 'Participante', '1', '/comunicacion');
  ok(await page.locator('[data-vista="avisos"]').count() === 0, `${ateneo.pendiente}, con el alta sin cotejar, no tiene la pestaña`);
  await page.goto(URL + '/#/comunicacion#avisos'); await quieto(page);
  const dice = (await page.locator('[data-tablon]').innerText()).replace(/\s+/g, ' ');
  ok(await page.locator('[data-tablon] [data-aviso-de-la-casa]').count() === 0 && /Los leen los miembros cotejados de la casa/.test(dice),
     `y por enlace, el tablón le dice quién los lee, sin enseñárselos: «${dice}»`);
}

console.log('\n— Su Anfitriona publica, y la casa lo lee en su Inicio —');
const TEXTO = 'El martes, a las siete, repasamos en el local cómo va la votación. Traed vuestras dudas.';
{
  await como(page, 'Lucía Méndez', 'Anfitrión', '1', '/comunicacion#avisos');
  const publicar = page.getByRole('button', { name: 'Publicar el aviso' });
  // Activo siempre, al alcance del tabulador y del lector de pantalla: sin
  // texto, lo dice al pulsarlo.
  await publicar.click(); await quieto(page);
  const sinTexto = (await page.locator('#aviso-error').innerText().catch(() => '')).trim();
  ok(await publicar.isEnabled() && sinTexto === 'No se ha publicado: el aviso está vacío. Escríbelo y publícalo.', `el redactor está, y sin texto no publica: lo dice al pulsar, «${sinTexto}»`);
  const opciones = await page.locator('app-opciones[nombre="alcance-del-aviso"] .opcion').allInnerTexts();
  ok(opciones.join('|') === 'La casa|El comicio', `trata de la casa o del comicio; con la asamblea votándose, aún no responde a Referentes: ${opciones.join('|')}`);
  const campo = page.getByLabel('Nuevo aviso');
  await campo.fill('x'.repeat(501)); await quieto(page);
  const limite = (await page.locator('[data-redactor-de-avisos] [data-limite]').innerText()).trim();
  await publicar.click(); await quieto(page);
  const largo = (await page.locator('#aviso-error').innerText()).trim();
  ok(limite === 'Acórtalo: sobra 1 carácter.' && largo === 'No se ha publicado: pasa de los 500 caracteres que admite un aviso. Acórtalo y vuelve a publicarlo. Tu texto se conserva.',
     `con 501 caracteres, no: «${limite}», y al pulsar, «${largo}»`);
  await campo.fill(TEXTO); await quieto(page);
  await elegirOpcion(page, 'Alcance', 'El comicio'); await quieto(page);
  const nota = (await page.locator('[data-nota-del-alcance]').innerText()).trim();
  ok(nota === 'El aviso dirá que trata de «Asamblea general», el comicio de tu sesión.', `la nota dice de qué comicio: «${nota}»`);
  // Lo escrito se guarda mientras se escribe: salir y volver no lo pierde.
  await page.goto(URL + '/#/panel-anfitrion'); await quieto(page);
  await page.goto(URL + '/#/comunicacion#avisos'); await quieto(page);
  const alcance = () => page.locator('app-opciones[nombre="alcance-del-aviso"] label', { has: page.locator('input:checked') }).innerText();
  const alVolver = { texto: await page.getByLabel('Nuevo aviso').inputValue(), alcance: await alcance() };
  ok(alVolver.texto === TEXTO && alVolver.alcance === 'El comicio', `lo escrito sigue al volver, y con su alcance, «${alVolver.alcance}»: es un borrador`);
  // En otro comicio de la casa, «El comicio» sería ese otro.
  const enElComicio = async (id) => {
    await page.goto(URL + '/#/panel-anfitrion'); await quieto(page);
    await svcCon(page, (s, c) => { s.entrarEnComicio(c); }, id); await quieto(page);
    await page.goto(URL + '/#/comunicacion#avisos'); await quieto(page);
    return alcance();
  };
  const enLaComision = await enElComicio('5'), enLaAsamblea = await enElComicio('1');
  ok(enLaComision === 'La casa' && enLaAsamblea === 'El comicio',
     `  desde la comisión, el alcance vuelve a «${enLaComision}», y en la asamblea, a «${enLaAsamblea}»`);
  const enElTablon = await infracciones(page);
  ok(enElTablon.length === 0, `el tablón con su redactor, sin infracciones de accesibilidad${enElTablon.length ? ': ' + enElTablon.join('; ') : ''}`);
  // Lo que lee toda la casa y no se retira se confirma antes, como los demás
  // actos sin vuelta atrás: la pregunta dice a quién llega, toma el foco y,
  // si se desiste, no sale nada y el foco vuelve al texto. El doble clic que
  // pulsó «Publicar el aviso» no confirma con su segundo clic, tampoco con el
  // botón al pie de la ventana: ahí la página se desplaza hasta la pregunta, y
  // «Sí, publicarlo» queda bajo el puntero.
  const pregunta = page.locator('[data-confirmar-aviso]');
  await page.setViewportSize({ width: 1280, height: 720 });
  await publicar.evaluate((b) => scrollBy(0, b.getBoundingClientRect().bottom + 28 - innerHeight));
  await dobleClic(page, publicar); await quieto(page);
  await page.setViewportSize({ width: 1280, height: 1000 });
  const dice = (await pregunta.innerText()).replace(/\s+/g, ' ').trim();
  const enfocada = await page.evaluate(() => document.activeElement?.hasAttribute('data-confirmar-aviso'));
  ok(/^¿Publicar el aviso a toda la casa\? Lo leerán los miembros cotejados de Ateneo de Valdebruma, aquí y en su Inicio/.test(dice)
     && /no se retira\. Si es para una sola persona, escríbele desde el directorio\./.test(dice) && enfocada
     && (await avisosEn(page, '[data-tablon]')).length === 2,
     `«Publicar el aviso» pregunta antes, con el foco, y un doble clic no lo publica: «${dice}»`);
  await page.getByRole('button', { name: 'No, seguir escribiendo' }).click(); await quieto(page);
  ok(await pregunta.count() === 0 && (await avisosEn(page, '[data-tablon]')).length === 2
     && await page.evaluate(() => document.activeElement?.id === 'cuerpo-del-aviso') && await page.getByLabel('Nuevo aviso').inputValue() === TEXTO,
     '«No, seguir escribiendo» no publica nada, y devuelve el foco al texto, intacto');
  await page.getByRole('button', { name: 'Publicar el aviso' }).click(); await quieto(page);
  await page.keyboard.press('Escape'); await quieto(page);
  ok(await pregunta.count() === 0 && await page.evaluate(() => document.activeElement?.id === 'cuerpo-del-aviso'), 'Escape desiste igual');
  await page.getByRole('button', { name: 'Publicar el aviso' }).click(); await quieto(page);
  await page.getByRole('button', { name: 'Sí, publicarlo' }).click(); await asentado(page, 400);
  const avisos = await avisosEn(page, '[data-tablon]');
  ok(avisos.length === 3 && avisos[0].firma === 'Lucía Méndez' && avisos[0].alcance === 'Sobre «Asamblea general»' && avisos[0].cuerpo === TEXTO,
     `sale el primero, firmado y sobre la asamblea: ${JSON.stringify(avisos[0])}`);
  const anuncio = await page.locator('app-comunicacion app-aviso [role="status"]').textContent();
  ok(await page.getByLabel('Nuevo aviso').inputValue() === '' && /Aviso publicado/.test(anuncio ?? ''),
     `el redactor se vacía, y se anuncia: «${anuncio?.trim()}»`);
  // El foco no vuelve a la caja: en un teléfono, abriría el teclado, que
  // taparía el anuncio, y lo publicado, más abajo, parecería no haber salido.
  const foco = await page.evaluate(() => document.activeElement?.textContent.trim());
  ok(foco === 'Publicar el aviso', `  y el foco queda en el botón, no en la caja: «${foco}»`);
  await como(page, 'Lucía Méndez', 'Anfitrión', '1');
  ok(await page.locator(POR_LEER).count() === 0, 'a quien lo publicó, su Inicio no se lo repite');
}
{
  await como(page, ateneo.socia, 'Participante', '1');
  const recuadro = page.locator(POR_LEER);
  const titulo = (await recuadro.locator('p.font-semibold').first().innerText()).trim();
  const avisos = await avisosEn(page, POR_LEER);
  ok(titulo === 'Un aviso nuevo de la casa' && avisos.length === 1 && avisos[0].cuerpo === TEXTO && avisos[0].alcance === 'Sobre «Asamblea general»',
     `${ateneo.socia} lo encuentra entero en su Inicio: «${titulo}»`);
  const enElInicio = await infracciones(page);
  ok(enElInicio.length === 0, `su Inicio con el aviso, sin infracciones de accesibilidad${enElInicio.length ? ': ' + enElInicio.join('; ') : ''}`);
  ok(await recuadro.getByRole('link', { name: 'Todos los avisos' }).getAttribute('href') === '#/comunicacion#avisos', 'con el enlace al tablón');
  await page.locator('[data-entendido-avisos]').click(); await asentado(page, 400);
  const tras = await page.evaluate((sel) => ({ quedan: document.querySelectorAll(sel).length, foco: document.activeElement?.tagName }), POR_LEER);
  ok(tras.quedan === 0 && tras.foco === 'H1', `«Entendido» se lo lleva, y el foco va al título: ${JSON.stringify(tras)}`);
  await page.reload(); await quieto(page);
  ok(await page.locator(POR_LEER).count() === 0, 'y no vuelve al recargar: lo leído se guarda con la cuenta');
}
{
  // La Gestora lo ve en el Inicio, y la pestaña lo cuenta; verlo en el
  // tablón también lo da por leído.
  await como(page, 'María González', 'Gestor', '1');
  ok(await page.locator(POR_LEER).count() === 1, 'María González, la Gestora, también lo tiene en su Inicio');
  await page.goto(URL + '/#/comunicacion'); await quieto(page);
  const pestana = (await page.locator('[data-vista="avisos"]').innerText()).replace(/\s+/g, ' ').trim();
  ok(pestana === 'Avisos de la casa 1 nuevo', `la pestaña dice cuántos hay por leer: «${pestana}»`);
  await page.locator('[data-vista="avisos"]').click(); await quieto(page);
  ok(await page.locator('[data-tablon] li [data-nuevo]').count() === 1, 'en el tablón, el nuevo va señalado');
  await page.goto(URL + '/#/panel-gestor'); await quieto(page);
  ok(await page.locator(POR_LEER).count() === 0, 'y, visto, su Inicio ya no lo repite');
}

console.log('\n— La respuesta a los Referentes, en Transparencia —');
{
  await como(page, 'Elsa Carrión', 'Anfitrión', '4', '/auditoria#referentes');
  const respuesta = await avisosEn(page, '[data-respuesta-de-la-casa]');
  ok(respuesta.length === 1 && respuesta[0].firma === 'Elsa Carrión' && respuesta[0].alcance === '' && /^Gracias a quienes votasteis/.test(respuesta[0].cuerpo),
     `bajo la clasificación de Puente Verde, la respuesta de su Anfitriona, sin repetir de qué comicio es: ${JSON.stringify(respuesta)}`);
  // Sin respuesta, Transparencia lo dice, y a quien la daría, dónde.
  await svc(page, (s) => { s._casas.update((cs) => ({ ...cs, '4': { ...cs['4'], avisos: [] } })); });
  await page.goto(URL + '/#/panel-anfitrion'); await quieto(page);
  // Y su Inicio se lo propone antes que convocar otro: lo que queda tras el
  // cierre es esa respuesta, con el mismo rótulo y el mismo destino que en
  // Referentes.
  const pendiente = page.locator('[data-ahora] [data-siguiente-paso]');
  ok((await pendiente.innerText()).trim() === 'Publicar la respuesta' && await pendiente.getAttribute('href') === '#/comunicacion?sobre=referentes#avisos',
     `sin respuesta, «Ahora» le ofrece «${(await pendiente.innerText()).trim()}», que lleva al aviso que la da`);
  await page.goto(URL + '/#/auditoria#referentes'); await quieto(page);
  const sin = (await page.locator('[data-sin-respuesta]').innerText()).replace(/\s+/g, ' ').trim();
  const enlace = page.locator('[data-respuesta-de-la-casa] [data-responder]');
  ok(/^Asociación Vecinal Puente Verde aún no ha dicho qué hará con sus Referentes\./.test(sin)
     && await enlace.getAttribute('href') === '#/comunicacion?sobre=referentes#avisos',
     `sin ella, lo dice, y a su Anfitriona le ofrece darla: «${sin}»`);
  await enlace.click(); await quieto(page);
  const opciones = await page.locator('app-opciones[nombre="alcance-del-aviso"] .opcion').allInnerTexts();
  ok(opciones.join('|') === 'La casa|El comicio|Respuesta a sus Referentes' && await page.getByRole('radio', { name: 'Respuesta a sus Referentes' }).isChecked(),
     `con la clasificación publicada, el aviso puede responder a los Referentes, y el enlace lo deja elegido: ${opciones.join('|')}`);
  // El alcance va bajo la caja, y al llegar, en un portátil o en un teléfono,
  // no se ve: que lo que se escribe es la respuesta lo dice el rótulo de la
  // caja, y si se elige la casa, vuelve a ser un aviso.
  const RESPUESTA = 'Respuesta a los Referentes de «Prioridades del barrio»';
  const rotulo = page.locator('label[for="cuerpo-del-aviso"]');
  const alLlegar = [];
  for (const [width, height] of [[1366, 657], [390, 664]]) {
    await alAncho(page, width, height);
    await page.evaluate(() => scrollTo(0, 0)); await dosFotogramas(page);
    alLlegar.push([(await rotulo.innerText()).trim(), await enteroEnLaVentana(rotulo)]);
  }
  await alAncho(page, 1280, 1000);
  ok(alLlegar.every(([dice, seVe]) => dice === RESPUESTA && seVe), `la caja dice al llegar que es la respuesta, en el portátil y en el teléfono: ${JSON.stringify(alLlegar)}`);
  // Elegida la casa a mano, sigue elegida al recargar: lo que pedía el enlace
  // ya no está en la dirección. El mismo enlace, otra vez, lo vuelve a pedir.
  await page.getByLabel(RESPUESTA).fill('El viernes cerramos a las seis por la limpieza del salón.'); await quieto(page);
  await elegirOpcion(page, 'Alcance', 'La casa'); await quieto(page);
  ok((await rotulo.innerText()).trim() === 'Nuevo aviso', '  y, para la casa, vuelve a llamarse «Nuevo aviso»');
  await page.reload(); await quieto(page);
  ok(await page.getByRole('radio', { name: 'La casa' }).isChecked() && new globalThis.URL(page.url()).hash === '#/comunicacion#avisos',
     'elegida «La casa» a mano, al recargar sigue elegida, y no la respuesta');
  await page.goto(URL + '/#/auditoria#referentes'); await quieto(page);
  await enlace.click(); await quieto(page);
  ok(await page.getByRole('radio', { name: 'Respuesta a sus Referentes' }).isChecked(), 'y el enlace, pulsado otra vez, vuelve a dejar elegida la respuesta');
  await page.getByLabel(RESPUESTA).fill('La junta estudia los tres primeros el día 15; el resto, en la asamblea de enero.'); await quieto(page);
  // Sale y vuelve por el menú, sin el enlace: sigue siendo la respuesta.
  await page.goto(URL + '/#/panel-anfitrion'); await quieto(page);
  await page.goto(URL + '/#/comunicacion#avisos'); await quieto(page);
  ok(await page.getByRole('radio', { name: 'Respuesta a sus Referentes' }).isChecked(), 'dejada a medias, al volver por el menú sigue siendo la respuesta');
  await page.goto(URL + '/#/comunicacion?sobre=referentes#avisos'); await quieto(page);
  await page.getByRole('button', { name: 'Publicar el aviso' }).click(); await quieto(page);
  const preguntada = (await page.locator('[data-confirmar-aviso]').innerText()).replace(/\s+/g, ' ');
  ok(/Sale también en los Referentes de «Prioridades del barrio», en «Respuesta de la casa»\./.test(preguntada),
     `la pregunta de la respuesta dice dónde sale también, por su rótulo: «${preguntada.trim()}»`);
  await page.getByRole('button', { name: 'Sí, publicarlo' }).click(); await asentado(page, 400);
  const tablon = await avisosEn(page, '[data-tablon]');
  ok(tablon[0]?.alcance === 'Respuesta a los Referentes de «Prioridades del barrio»', `en el tablón dice a qué responde: «${tablon[0]?.alcance}»`);
  ok(await page.getByRole('radio', { name: 'La casa' }).isChecked(), 'y el aviso siguiente empieza en «La casa»');
  await page.reload(); await quieto(page);
  ok(await page.getByRole('radio', { name: 'La casa' }).isChecked(), '  también al recargar, aunque se llegara por el enlace');
  await page.goto(URL + '/#/auditoria#referentes'); await quieto(page);
  const dada = await avisosEn(page, '[data-respuesta-de-la-casa]');
  ok(dada.length === 1 && /^La junta estudia los tres primeros/.test(dada[0].cuerpo), `y Transparencia la pone bajo la clasificación: ${JSON.stringify(dada)}`);
  await page.goto(URL + '/#/panel-anfitrion'); await quieto(page);
  const despues = (await page.locator('[data-ahora] [data-siguiente-paso]').innerText()).trim();
  ok(despues === 'Convocar otro comicio', `dada, su Inicio vuelve a ofrecer «${despues}»`);
  await como(page, 'Julián Bravo', 'Gestor', '4', '/auditoria#referentes');
  ok(await page.locator('[data-respuesta-de-la-casa] [data-aviso-de-la-casa]').count() === 1, 'su Gestor la lee igual');
}

console.log('\n— El Técnico de visita los lee, y no publica —');
{
  const r = await svc(page, (s) => {
    s.cerrarSesion();
    s.entrarConRol('Técnico');
    return { tecnico: s.miNombre(), visita: s.visitarComicio('1', 'Revisión de soporte') };
  });
  ok(r.visita === 'ok', `${r.tecnico} visita el Ateneo`);
  await page.goto(URL + '/#/comunicacion#avisos'); await quieto(page);
  ok(await page.locator('[data-tablon] [data-aviso-de-la-casa]').count() === 3 && await page.locator('[data-redactor-de-avisos]').count() === 0,
     'lee los tres avisos del Ateneo, y no tiene redactor: no es de la casa');
}

await page.close();
await fin();
