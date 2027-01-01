// El Anfitrión convoca comicios en su casa y declara a quién concierne cada
// uno, y de ese ámbito se deriva el censo.
//
// Vigila sobre todo que no se declare un comicio restringido a ningún vínculo:
// un ámbito así no concerniría a nadie y, abierta la Publicación, que lo
// congela, ya no podría corregirse. Y que el recuento de quién quedaría dentro
// se dé antes de guardar, para que nadie deje fuera a un grupo sin querer.
import { URL, svc, svcCon, comp, entrar, abrirNavegador, quieto, asentado, confirmarCalendario, hasta, elegirOpcion, COLORES, volverAEntrar, leerElRegistro, porRevisar, filasDeAcceso, CLAVES, sinGestoraEnElClubAlpino, apagado, enteroEnLaVentana, seccion } from './comun.mjs';
import { ordenLegible } from '../src/services/nucleo.ts';
import { describeAmbito } from '../src/services/reglas.ts';
import { cotejada } from '../src/services/roles.ts';
import { avisoAmbitoSinCotejo, avisoFueraDelCenso } from '../src/components/ui/avisos.ts';

const { ok, ir, nuevaSesion, fin } = await abrirNavegador({ width: 1500, height: 1400 });

await seccion('Convocar un comicio en la propia casa', ir('Anfitrión', 'Registro'), async (page) => {   // Club Alpino: un solo comicio
  const antes = await svc(page, (s) => s.comiciosDe(s.casaActiva()).length);
  ok(antes === 1, `el Club Alpino tiene ${antes} comicio`);
  await page.goto(URL + '/#/espacio'); await quieto(page);
  const preparar = page.getByRole('button', { name: /^Preparar una convocatoria$/ });
  ok(await preparar.count() === 1, 'la configuración ofrece convocar otro');
  await preparar.click(); await quieto(page);
  const campo = page.getByLabel('Nombre del nuevo comicio');
  ok(await campo.count() === 1 && await campo.evaluate(e => e === document.activeElement),
    'y al abrirla lleva el foco a su nombre');
  const rotulo = await page.locator('label[for="nombre-del-nuevo-comicio"]').evaluate((l) => {
    const r = l.getBoundingClientRect();
    return { ancho: Math.round(r.width), alto: Math.round(r.height), texto: l.textContent.trim() };
  }).catch(() => null);
  ok(!!rotulo && rotulo.ancho > 100 && rotulo.alto > 10 && rotulo.texto === 'Nombre del nuevo comicio' && await campo.getAttribute('aria-label') === null,
    `que lleva su rótulo a la vista (${rotulo?.ancho}×${rotulo?.alto} px): el ejemplo del campo vacío se va con la primera letra`);
  // Con el botón apagado, lo que falta a su izquierda, enlazado a cada campo
  // (como al desplegar una casa); en rojo, solo lo que está mal.
  const { linea, frase, grave, id } = porRevisar(page, '#convocar');
  ok(await frase() === 'Para convocar, faltan el nombre y la confirmación del calendario.' && await grave() === false
     && !!await id() && await page.getByRole('button', { name: /^Convocar$/ }).getAttribute('aria-describedby') === await id(),
    `abierta, dice lo que falta, sin rojo y señalado desde el botón: «${await frase()}»`);
  await campo.fill('Comisión de material');
  ok(await apagado(page.getByRole('button', { name: /^Convocar$/ }))
     && await frase() === 'Para convocar, falta la confirmación del calendario.',
    `sin confirmar su calendario no se convoca, y lo dice: «${await frase()}»`);
  const aLaCasilla = linea.getByRole('button', { name: 'la confirmación del calendario', exact: true });
  if (await aLaCasilla.count()) { await aLaCasilla.click(); await asentado(page, 900); }
  ok(await page.evaluate(() => document.activeElement?.id) === 'convocatoria-confirmacion', '  y lleva a la casilla');
  await confirmarCalendario(page);
  ok(await linea.count() === 0 && await page.getByRole('button', { name: /^Convocar$/ }).getAttribute('aria-describedby') === null,
    'confirmado, la frase se va');
  await page.getByRole('button', { name: /^Convocar$/ }).click();
  await asentado(page, 900);
  const d = await svc(page, (s) => ({
    comicios: s.comiciosDeLaCasa().map(c => ({ n: c.nombre, fase: s.faseDe(c.id), anfitrion: c.anfitrion, censo: s.censoDelComicio(c.id).length })),
    org: s.casaActiva()
  }));
  ok(d.comicios.length === 2, `ahora tiene ${d.comicios.length}`);
  const nuevo = d.comicios.find(c => c.n === 'Comisión de material');
  ok(!!nuevo, 'con el nombre dado');
  ok(nuevo.fase === 'Programado', `nace Programado, a la espera de su inicio (${nuevo.fase})`);
  ok(nuevo.anfitrion === 'Marcos Belda', 'su Anfitrión es quien lo convocó, el de la casa: ' + nuevo.anfitrion);
  ok(nuevo.censo === 2, `y su censo sale de las cuentas de la casa desde el primer día (${nuevo.censo}): nadie se da de alta otra vez`);
  ok(await preparar.count() === 1, 'convocado, el formulario vuelve a plegarse');
  // El botón pulsado desaparece: el foco vuelve al que despliega el formulario.
  ok(await hasta(page, () => document.activeElement?.hasAttribute('data-preparar-convocatoria')),
     'con el foco de vuelta en «Preparar una convocatoria»');
  // Justo encima sigue la convocatoria que se difunde, la del comicio de la
  // sesión: si no dijera cuál se copia, se mandaría por la del recién
  // convocado.
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: URL });
  await page.locator('[data-convocatoria] [data-copiar]').click(); await quieto(page);
  const copiada = (await page.evaluate(() => navigator.clipboard.readText())).split('\n')[0];
  const dicho = (await page.locator('[data-convocatoria] [role=status]').innerText()).trim();
  ok(copiada === 'Convocatoria de «Programa de salidas», en Club Alpino Brezalta' && dicho === 'Convocatoria de «Programa de salidas» copiada.',
     `la convocatoria que se copia es la del comicio de la sesión, y se dice cuál: «${dicho}»`);
  await preparar.click(); await quieto(page);
  ok(await page.getByLabel('Zona horaria', { exact: true }).inputValue() === 'UTC'
     && /proceden de la última convocatoria confirmada/.test(await page.locator('#convocar').innerText()),
     'la siguiente convocatoria propone la zona de la que se acaba de confirmar (UTC), como dice su nota');
  await page.getByLabel('Nombre del nuevo comicio').fill('Comisión de material');
  await confirmarCalendario(page);
  ok(/ya tiene un comicio llamado «Comisión de material»/.test(await page.locator('main').innerText())
     && await apagado(page.getByRole('button', { name: /^Convocar$/ })),
     'y el nombre no se repite en la casa: lo dice al escribirlo, con el botón apagado');
  ok(await frase() === 'Para convocar, revisa el nombre.' && await grave() === true,
     `  y junto al botón, en rojo: «${await frase()}»`);
  ok(await svc(page, (s) => s.comicioConEseNombre('comisión de MATERIAL')) === 'Comisión de material',
     'con la misma vara que el servicio: sin distinguir mayúsculas');
  // «Cancelar» con el teclado: el foco vuelve también al botón que lo despliega.
  await page.getByRole('button', { name: 'Cancelar', exact: true }).focus();
  await page.keyboard.press('Enter');
  ok(await hasta(page, () => document.activeElement?.hasAttribute('data-preparar-convocatoria'))
     && await page.getByLabel('Nombre del nuevo comicio').count() === 0,
     'y «Cancelar» lo pliega con el foco de vuelta en «Preparar una convocatoria»');
});

await seccion('Declarar el ámbito: los vínculos que existen', ir('Anfitrión', 'Verificación', '/#/espacio'), async (page) => {
  // la Coral: su censo aún no se ha publicado
  const t = await page.locator('main').innerText();
  ok(/A QUIÉN CONCIERNE/i.test(t), 'la configuración tiene la sección');
  // Una cosa u otra: un grupo de radios que se oye con el título de la
  // sección, como el tema en el perfil, y no dos botones que se aprietan.
  const grupo = page.getByRole('radiogroup', { name: 'Ámbito', exact: true });
  const opciones = () => grupo.getByRole('radio').evaluateAll((rs) => rs.map((r) => r.labels[0]?.textContent.trim() + (r.checked ? ' (elegida)' : '')).join(' · '));
  const deEntrada = await opciones();
  ok(deEntrada === 'Toda la organización (elegida) · Solo estos vínculos' && await page.getByRole('button', { name: /^(Toda la organización|Solo estos vínculos)$/ }).count() === 0,
     `con las dos opciones, excluyentes: un grupo de radios que se oye «Ámbito» (${deEntrada})`);

  const vinc = await svc(page, (s) => s.vinculosDeLaCasa());
  ok(vinc.length > 0, 'los vínculos de la casa se ofrecen: ' + vinc.join(', '));

  // Con el teclado, como cualquier grupo de radios: la flecha elige la otra, y
  // los vínculos aparecen y se van con ella.
  await grupo.getByRole('radio', { name: 'Toda la organización' }).focus();
  await page.keyboard.press('ArrowRight'); await asentado(page, 300);
  const conLaFlecha = { opciones: await opciones(), vinculos: await page.getByRole('group', { name: 'Vínculos del ámbito' }).getByRole('button').count() };
  await page.keyboard.press('ArrowLeft'); await asentado(page, 300);
  const deVuelta = { opciones: await opciones(), vinculos: await page.locator('[data-vinculos]').count() };
  ok(conLaFlecha.opciones === 'Toda la organización · Solo estos vínculos (elegida)' && conLaFlecha.vinculos > 0
     && deVuelta.opciones === deEntrada && deVuelta.vinculos === 0,
     `  la flecha elige «Solo estos vínculos», que ofrece ${conLaFlecha.vinculos} vínculos, y la de vuelta, «Toda la organización», que los retira`);

  await elegirOpcion(page, 'Ámbito', 'Solo estos vínculos'); await asentado(page, 300);
  await page.getByRole('button', { name: /^Cuerda de sopranos$/ }).click(); await asentado(page, 200);
  // Se espera la cifra, que es lo que se afirma, y no la forma de la pantalla:
  // de «concierne a 2 personas» a «a 3», la forma no cambiaría.
  await page.getByRole('button', { name: /^Cuerda de bajos$/ }).click();
  await hasta(page, () => /concierne a 2\spersonas/.test(document.querySelector('main')?.innerText ?? ''));
  ok(/concierne a 2 personas/.test(await page.locator('[data-recuento] [role="status"]').innerText()), 'y dice cuánta gente quedaría dentro antes de guardarlo, en una región que se lee entera');

  await page.getByRole('button', { name: /Guardar este comicio/i }).click(); await asentado(page, 800);
  const d = await svc(page, (s) => ({
    ambito: s.ambitoDe(s.comicioActivo()),
    censo: s.censoDelComicio(s.comicioActivo()).map(p => p.nombre),
    otro: s.censoDelComicio('2').map(p => p.nombre)
  }));
  ok(JSON.stringify(d.ambito.vinculos) === JSON.stringify(['Cuerda de sopranos', 'Cuerda de bajos']), 'queda declarado: ' + d.ambito.vinculos);
  ok(d.censo.length === 2 && d.censo.includes('Nuria Cano') && d.censo.includes('Ismael Prat'), 'el censo se deriva solo: ' + d.censo.join(', '));
  ok(d.otro.length === 5, `y el otro comicio de la casa no se entera (${d.otro.length}): el ámbito es del comicio`);
  // La cifra anunciada antes de guardar es la que el servicio deriva.
  const prevision = await svc(page, (s) => s.censoConAmbito(s.ambitoDe(s.comicioActivo())));
  ok(prevision === d.censo.length, `la previsión cuenta lo mismo que el censo derivado: ${prevision}`);

  ok(/Declara el ámbito de «Junta de temporada»: Cuerda de sopranos, Cuerda de bajos/.test(await leerElRegistro(page)),
    'y el acto queda firmado');
});

// En el teléfono, el recuento queda bajo la barra de guardar o más abajo, y la
// barra, que es lo que se pulsa, dice también a cuántos alcanza el ámbito.
await seccion('En el teléfono, a cuántos alcanza se lee antes de guardar', ir('Anfitrión', 'Verificación', '/#/espacio#ambito',
  { viewport: { width: 390, height: 664 }, tactil: true }), async (page) => {   // la Coral
  // Los renglones que lo dicen y se leen tal como está la ventana, enteros y
  // sin nada encima.
  const seLee = () => page.evaluate(() => [...document.querySelectorAll('main p')].filter((p) => /a \d+\spersonas? del censo/.test(p.innerText)).filter((p) => {
    const r = p.getBoundingClientRect();
    return [r.top + 2, r.bottom - 2].every((y) => p.contains(document.elementFromPoint(r.left + 2, y)));
  }).map((p) => p.innerText.trim()));
  await elegirOpcion(page, 'Ámbito', 'Solo estos vínculos'); await asentado(page, 300);
  await page.getByRole('button', { name: /^Cuerda de sopranos$/ }).click(); await asentado(page, 300);
  const guardar = page.getByRole('button', { name: 'Guardar este comicio' });
  const una = await seLee(), aLaMano = await enteroEnLaVentana(guardar);
  ok(aLaMano && una.some((t) => /a 1\spersona del censo/.test(t)), `con un vínculo y «Guardar» a la mano, se lee: «${una.join(' / ')}»`);
  await page.getByRole('button', { name: /^Cuerda de bajos$/ }).click(); await asentado(page, 300);
  const dos = await seLee();
  ok(dos.length > 0 && dos.every((t) => /a 2\spersonas del censo/.test(t)), `  con otro más, cambia: «${dos.join(' / ')}»`);
  // Solo cuando el ámbito cambia: lo demás que se guarda no mueve a nadie.
  await guardar.click(); await asentado(page, 800);
  await page.getByLabel('Enunciado', { exact: true }).fill('¿Qué viaje hacemos este año?'); await asentado(page, 300);
  ok(await page.locator('[data-alcance]').count() === 0 && await page.locator('[data-borrador="comicio"]').count() === 1,
     '  y guardado, al cambiar otro campo, la barra ya no lo dice');
});

// Un vínculo escogido que se queda sin nadie sigue a la vista, y el que solo
// declaran las altas de la cola se puede escoger, como ofrece el manual del
// Anfitrión.
await seccion('El ámbito enseña lo escogido sin nadie y lo declarado en la cola', ir('Anfitrión', 'Verificación'), async (page) => {   // la Coral
  const d = await svc(page, (s) => {
    const id = s.comicioActivo();
    return {
      declarada: s.declararAmbito(id, { vinculos: ['Secretaría'], incluidos: [], excluidos: [] }),
      corregido: s.cotejarVinculo('Tomás Vela', 'Dirección musical'),
      secretaria: s.vinculosDeLaCasa().includes('Secretaría'),
      cola: s.vinculosEnLaCola()
    };
  });
  ok(d.declarada === 'ok' && d.corregido === 'ok' && !d.secretaria,
     'declarada la Secretaría, Tomás Vela, que era su única persona, pasa a la Dirección musical');
  ok(d.cola.includes('Cuerda de contraltos'), `y en la cola hay altas que declaran: ${d.cola.join(', ')}`);
  await page.goto(URL + '/#/espacio'); await quieto(page);
  const secretaria = page.getByRole('button', { name: /^Secretaría · sin nadie cotejado$/ });
  ok(await secretaria.count() === 1 && await secretaria.getAttribute('aria-pressed') === 'true',
     'la Secretaría sigue a la vista, escogida, y dice que ya no tiene a nadie');
  ok(await page.getByRole('button', { name: /^Cuerda de contraltos · sin nadie cotejado$/ }).count() === 1,
     'y la Cuerda de contraltos, de un alta por cotejar, se puede escoger');
  await secretaria.click(); await asentado(page, 200);
  await page.getByRole('button', { name: /^Dirección musical$/ }).click(); await asentado(page, 300);
  await page.getByRole('button', { name: /Guardar este comicio/i }).click(); await asentado(page, 800);
  const ambito = await svc(page, (s) => s.ambitoDe(s.comicioActivo()).vinculos);
  ok(JSON.stringify(ambito) === JSON.stringify(['Dirección musical']),
     `y quitarla antes de guardar la quita: ${JSON.stringify(ambito)}`);
});

// El censo se fija al abrirse la Votación: un alta cotejada después cuenta para
// los comicios siguientes. El Inicio no promete la sala, y el aviso no culpa a
// un ámbito de «toda la organización».
await seccion('Cotejada tras fijarse el censo: ni se promete la sala ni se culpa al ámbito', ir('Participante', 'Votación'), async (page) => {
  // En la asamblea del Ateneo, que lo abarca todo, la cuenta llega a la
  // Votación sin cotejar: fuera del censo fijado.
  const prep = await svc(page, (s) => {
    const yo = s.miNombre(), fila = s.censoDeLaCasaDe(s.casaActiva()).find(u => u.nombre === yo);
    s.enMiembro(s.casaActiva(), yo, m => ({ ...m, rol: 'Participante', alta: { estado: 'PENDIENTE' } }));
    s.enComicio(s.comicioActivo(), _c => ({ ..._c, congelacion: { ..._c.congelacion, censo: _c.congelacion.censo.filter(f => f.fila !== fila.id) } }));
    return { ambito: s.ambitoDe(s.comicioActivo()), fijado: s.censoYaFijado(),
      fuera: !s.censoDe(s.comicioActivo()).some(p => p.nombre === yo) };
  });
  prep.ambito = describeAmbito(prep.ambito);
  ok(prep.fijado && prep.fuera && /Toda la organización/.test(prep.ambito), `con el censo ya fijado sin la cuenta, y el ámbito «${prep.ambito}»`);
  await page.goto(URL + '/#/panel'); await quieto(page);
  const pendiente = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
  ok(/fijó su censo al abrirse la Votación, sin tu cuenta: aunque .+ la coteje ahora, contará para los comicios de la casa que fijen el suyo después, no para este\./.test(pendiente)
     && !/La sala se abrirá cuando/.test(pendiente),
     'pendiente, el Inicio no promete que el cotejo abrirá la sala: contará para los que fijen su censo después, también si ya están en marcha');
  // La sala de votación dice lo mismo, con su cartel, y no ofrece activar una
  // cuenta que no abriría este comicio.
  await page.goto(URL + '/#/votar'); await quieto(page);
  const sala = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
  ok(/Este comicio no te incluye/.test(sala) && /fijó su censo al abrirse la Votación, sin tu cuenta/.test(sala)
     && await page.locator('app-activar-cuenta').count() === 0 && !/la DEMO te dirá tu código/.test(sala),
     'y la sala de votación dice lo mismo que el Inicio, sin la tarjeta de activar ni la nota de la DEMO');
  // Ya cotejada y activada.
  const aviso = await svc(page, (s) => {
    s.enMiembro(s.casaActiva(), s.miNombre(), m => ({ ...m, rol: 'Participante', alta: { estado: 'VERIFICADA', cotejadaPor: 'Alguien', activada: Date.UTC(2026, 0, 1, 10) } }));
    return { motivo: s.motivoSinParticipar(), porque: s.porQueFueraDelCenso() };
  });
  // El porqué, como lo dicen el Inicio y las salas (`avisoFueraDelCenso`).
  aviso.texto = avisoFueraDelCenso(aviso.porque);
  ok(aviso.motivo === 'fuera-del-censo' && /se fijó al abrirse su Votación, y entonces no te incluía/.test(aviso.texto)
     && !/ámbito/.test(aviso.texto),
     `activada, el aviso no culpa al ámbito: «${aviso.texto}»`);
  // Ni culpa a un cotejo tardío: también la deja fuera un vínculo que entró en
  // el ámbito con el censo ya fijado, y la cuenta pudo cotejarse antes.
  ok(/Un cotejo o un vínculo posteriores cuentan para los comicios de la casa que abran después la suya\./.test(aviso.texto), '  y nombra las dos causas posibles');
});

// La fase avanza a las 12:00 o con el día de la DEMO, también con la pantalla
// abierta: lo que deja de poder cambiarse vuelve a lo comprometido y se dice.
await seccion('Si la fase congela el ámbito con la pantalla abierta, vuelve al declarado y se dice',
  ir('Anfitrión', 'Verificación', '/#/espacio'), async (page) => {   // la Junta de temporada, en la Coral
  await elegirOpcion(page, 'Ámbito', 'Solo estos vínculos'); await asentado(page, 200);
  await page.getByRole('button', { name: /^Cuerda de bajos$/ }).click(); await asentado(page, 300);
  ok(/Cambios sin guardar/.test(await page.locator('main').innerText()), 'con un ámbito escogido sin guardar');
  await svc(page, (s) => s.viajarDias(s.diasDeFase()));
  await asentado(page, 900);
  const d = await svc(page, (s) => ({ fase: s.fase(), declarado: s.ambitoDe(s.comicioActivo()) }));
  d.declarado = describeAmbito(d.declarado);
  const t = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
  ok(d.fase === 'Publicación', `la fase avanza a ${d.fase} con la pantalla abierta`);
  ok(t.includes(d.declarado) && /el ámbito queda como se declaró/.test(t),
     `la caja dice el ámbito declarado («${d.declarado}»), y la barra avisa de que el cambio no se guardará`);
  ok(!/Cambios sin guardar/.test(t), 'y «Cambios sin guardar» se va: ya no queda nada que guardar');
});

await seccion('Congelado, el resumen del ámbito lleva sus excepciones', ir('Anfitrión', 'Verificación'), async (page) => {
  // En la Junta de temporada, de la Coral. También las excepciones deciden el
  // censo: «Toda la organización» a secas callaría a quien quedó fuera.
  const d = await svc(page, (s) => {
    const id = s.comicioActivo();
    const fuera = s.censoDelComicio(id).find(u => u.nombre !== s.miNombre()).nombre;
    const declara = s.declararAmbito(id, { vinculos: null, incluidos: [], excluidos: [fuera] });
    s.viajarDias(s.diasDeFase());
    return { fuera, declara, fase: s.fase() };
  });
  await page.goto(URL + '/#/espacio'); await quieto(page);
  const resumen = (await page.locator('[data-ambito-congelado]').innerText()).trim();
  ok(d.declara === 'ok' && d.fase === 'Publicación' && resumen === `Toda la organización · fuera pese al ámbito: ${d.fuera}`,
     `en la Publicación, el resumen dice a quién deja fuera: «${resumen}»`);
});

await seccion('El porqué del ámbito fijado es el de su fase', ir('Anfitrión', 'Publicación', '/#/espacio'), async (page) => {
  const porque = async (p) => (await p.locator('[data-ambito-congelado] + p').innerText()).trim();
  const antes = await porque(page), votandose = await ir('Anfitrión', 'Votación', '/#/espacio'), despues = await porque(votandose);
  ok(/un censo a punto de sellarse\.$/.test(antes) && /el censo se selló con él al abrirse la Votación\.$/.test(despues),
     `en la Publicación, el censo está por sellar, y en la Votación, sellado: «${despues}»`);
  await votandose.close();
});

await seccion('«Solo estos vínculos» sin ninguno no vale, y con alguien dentro dice por qué',
  ir('Anfitrión', 'Verificación', '/#/espacio'), async (page) => {
  // Las excepciones corrigen un ámbito, no lo forman: con una persona metida,
  // el comicio ya concierne a alguien, y el porqué no puede ser que a nadie.
  await elegirOpcion(page, 'Ámbito', 'Solo estos vínculos'); await asentado(page, 300);
  const vacio = page.locator('[data-ambito-vacio]');
  ok(/sin ninguno, el comicio no concerniría a nadie\.$/.test((await vacio.innerText()).trim()),
     'sin vínculos ni excepciones, no concerniría a nadie');
  await page.locator('[data-excepcion]').selectOption({ index: 1 }); await asentado(page, 200);
  // El desplegable solo lleva nombres: el renglón dice si la excepción cambia
  // algo.
  const hoy = (await page.locator('#hoy-en-el-ambito').innerText()).trim();
  ok(/^.+ ya está fuera por su vínculo, «.+»\.$/.test(hoy) && await page.locator('button[aria-describedby="hoy-en-el-ambito"]').count() === 2,
     `escogida una persona, se dice si ya está dentro o fuera, también al llegar a los dos botones: «${hoy}»`);
  await page.getByRole('button', { name: /^Meter a .+ en el ámbito$/ }).click(); await asentado(page, 300);
  const dice = (await vacio.innerText()).trim();
  ok(/: las excepciones corrigen un ámbito, no lo forman\.$/.test(dice) && !/a nadie/.test(dice),
     `con alguien metido, el porqué es otro: «${dice}»`);
  ok(await apagado(page.getByRole('button', { name: 'Guardar este comicio' })), 'y sigue sin poder guardarse');
  // Con toda la casa solo cabe sacar: todos están dentro, y «Meter» no sale.
  const metida = (await page.locator('[data-excepcion]').evaluate((e) => [...e.options].find((o) => o.value)?.value)) ?? '';
  await elegirOpcion(page, 'Ámbito', 'Toda la organización'); await asentado(page, 300);
  const texto = await page.locator('main').innerText();
  ok(!/dentro pese al ámbito/.test(texto), 'volver a «Toda la organización» quita las excepciones de meter');
  await page.locator('[data-excepcion]').selectOption({ index: 1 }); await asentado(page, 200);
  ok(await page.getByRole('button', { name: /^Meter a / }).count() === 0
     && await page.getByRole('button', { name: /^Sacar a .+ del ámbito$/ }).count() === 1,
     `y, escogida otra persona, junto a «Sacar» no sale «Meter» (antes, ${metida || 'nadie'} se había metido)`);
});

await seccion('Las altas por cotejar, fuera del recuento, las coteja quien hay en la casa', nuevaSesion(), async (page) => {
  // En una casa sin Gestor las altas las coteja el Anfitrión, y la nota no ha
  // de nombrar a los Gestores. Y el ámbito ofrece el vínculo con la grafía de la
  // casa, que es la que el cotejo le dará: el alta que lo tecleó de otra manera
  // también lo declara.
  await entrar(page, 'Participante', 'Registro', { departamento: 'secretaria' });   // Club Alpino: un alta por cotejar
  const nota = async () => {
    await page.goto(URL + '/#/espacio'); await quieto(page);
    // La segunda vez ya está elegido: se espera a los vínculos, no a un cambio.
    await elegirOpcion(page, 'Ámbito', 'Solo estos vínculos'); await hasta(page, () => !!document.querySelector('[data-vinculos] button'));
    const secretaria = page.getByRole('button', { name: /^Secretaría$/ });
    if (await secretaria.getAttribute('aria-pressed') !== 'true') { await secretaria.click(); await asentado(page, 300); }
    const p = page.locator('[data-por-cotejar]');
    return await p.count() ? (await p.innerText()).replace(/\s+/g, ' ') : '';
  };
  await volverAEntrar(page, 'Anfitrión', 'Registro');
  const conGestor = await nota();
  ok(conGestor.includes('sin el cotejo de tu Gestor o el tuyo no entra en el censo. Esa cuenta entra en el ámbito: estará en el censo si tu Gestor o tú la cotejáis a tiempo.')
     && !/de ellas|Gestores/.test(conGestor),
     `con una Gestora en la casa, el cotejo es suyo o de su Anfitriona, y en singular: «${conGestor}»`);
  const ofrecidos = (await page.locator('[data-vinculos] button').allInnerTexts()).map(t => t.trim());
  ok(ofrecidos.includes('Secretaría') && !ofrecidos.includes('secretaria'),
     `y el ámbito ofrece la grafía de la casa, no la tecleada: ${ofrecidos.join(', ')}`);
  await volverAEntrar(page, 'Propietario');
  ok(await sinGestoraEnElClubAlpino(page), 'la Dirección deja al Club Alpino sin Gestora');
  await volverAEntrar(page, 'Anfitrión', 'Registro');
  const sinGestor = await nota();
  ok(sinGestor.includes('fuera de ese recuento: tu casa no tiene Gestor, y sin tu cotejo no entra en el censo. Esa cuenta entra en el ámbito') && sinGestor.includes('estará en el censo si la cotejas a tiempo')
     && !/Gestores|un Gestor/.test(sinGestor),
     `sin Gestor, las coteja el Anfitrión, que lee: «${sinGestor}»`);

  // Una excepción manda sobre el vínculo, como en el censo: la excluida que lo
  // declara no entrará, y la incluida que no lo declara, sí. Y un vínculo que
  // solo tienen cuentas por cotejar no tiene a nadie cotejado.
  console.log('\n— La cuenta por cotejar cuenta con las excepciones del ámbito —');
  const pendiente = 'Juan Bonito Bueno';
  // El ámbito del formulario se pone solo para preguntar, y se repone antes de
  // volver, como en `factura`: sin zona, Angular no se entera del cambio, y si
  // el repaso de desarrollo llegara con él puesto, la barra de guardado ya no
  // coincidiría (NG0100) y la comprobación fallaría con sus aserciones en verde.
  const cuenta = (ambito) => comp(page, (c, [a]) => {
    const antes = c.ambito;
    c.ambito = a;
    try { return c.porCotejar(); } finally { c.ambito = antes; }
  }, 'app-configuracion', [ambito]);
  const fuera = await cuenta({ vinculos: ['Secretaría'], incluidos: [], excluidos: [pendiente] });
  const dentro = await cuenta({ vinculos: ['Otro vínculo'], incluidos: [pendiente], excluidos: [] });
  const solo = await cuenta({ vinculos: ['Secretaría'], incluidos: [], excluidos: [] });
  ok(solo.declaran >= 1 && fuera.declaran === solo.declaran - 1 && dentro.declaran >= 1,
     `excluida, no se cuenta aunque declare el vínculo (${solo.declaran} → ${fuera.declaran}); incluida, sí aunque no lo declare (${dentro.declaran})`);
  // Un vínculo que solo tiene una cuenta por cotejar: el de la que se acaba de
  // dar de alta, cotejado como «Cocina» (el servicio lo admite antes de cotejar
  // la cuenta). Sin él, la lista de abajo saldría vacía, y `every` la daría por
  // buena sin mirar nada.
  const cotejado = await svcCon(page, (s, n) => s.cotejarVinculo(n, 'Cocina'), pendiente);
  // Cotejada, con la regla del censo (`cotejada`): también la que aún no
  // usó su código.
  const casa = await svc(page, (s) => s.censoDeLaCasa().map(u => ({ cuenta: u.cuenta, vinculo: u.vinculo })));
  const vinculos = {
    soloPendientes: [...new Set(casa.filter(u => !cotejada(u.cuenta)).map(u => u.vinculo).filter(Boolean))]
      .filter(v => !casa.some(u => cotejada(u.cuenta) && u.vinculo === v)),
    cotejados: [...new Set(casa.filter(u => cotejada(u.cuenta)).map(u => u.vinculo).filter(Boolean))]
  };
  const sinNadie = await comp(page, (c, v) => ({
    soloPendientes: v.soloPendientes.map(x => c.sinNadieCotejado(x)), cotejados: v.cotejados.map(x => c.sinNadieCotejado(x)),
    cocina: c.sinNadieCotejado('Cocina')
  }), 'app-configuracion', vinculos);
  ok(cotejado === 'ok' && sinNadie.cotejados.length > 0 && sinNadie.cotejados.every(x => !x)
     && sinNadie.soloPendientes.length > 0 && sinNadie.soloPendientes.every(x => x) && sinNadie.cocina,
     `y «sin nadie cotejado» mira solo las cuentas cotejadas (${sinNadie.soloPendientes.length} vínculos solo de pendientes, ${sinNadie.cotejados.length} con alguien cotejado)`);
  // Con su código emitido, la cuenta ya está en el censo aunque siga sin
  // activar: su vínculo ya tiene a alguien cotejado.
  const codigo = await svcCon(page, (s, n) => s.emitirCodigo(n), pendiente);
  const conCodigo = await comp(page, (c) => c.sinNadieCotejado('Cocina'), 'app-configuracion');
  ok(!!codigo && conCodigo === false,
     `y la que tiene su código por activar ya cuenta como cotejada, como en el censo: «Cocina» ${conCodigo ? 'sigue sin nadie' : 'ya tiene a alguien'}`);
});

await seccion('Derivación por defecto, excepción firmada', ir('Anfitrión', 'Verificación', '/#/espacio'), async (page) => {
  await elegirOpcion(page, 'Ámbito', 'Solo estos vínculos'); await asentado(page, 300);
  await page.getByRole('button', { name: /^Cuerda de sopranos$/ }).click(); await asentado(page, 300);
  // Se incluye a alguien de otro vínculo y se excluye a quien lo tiene. El
  // desplegable se busca por su nombre: hay otros.
  const excepciones = page.getByLabel('Persona a la que meter o sacar del ámbito');
  // «Meter», «Sacar» y «Quitar» se van con lo que hacen: el foco vuelve al
  // desplegable, y no al principio de la página.
  const enElDesplegable = () => excepciones.evaluate((e) => e === document.activeElement);
  await excepciones.selectOption('Ismael Prat'); await asentado(page, 300);
  // Elegida y sin meterla ni sacarla, no se guarda: la excepción no quedaría, y
  // nada lo diría.
  const falta = await porRevisar(page, '[data-barra="comicio"]').frase();
  ok(await apagado(page.getByRole('button', { name: /Guardar este comicio/i })) && falta === 'Para guardar, falta meter o sacar a Ismael Prat.',
     `a medio añadir, no deja guardar, y lo dice: «${falta}»`);
  await page.getByRole('button', { name: 'Meter a Ismael Prat en el ámbito', exact: true }).click(); await asentado(page, 300);
  ok(await enElDesplegable(), '«Meter» se va con el desplegable vacío, y el foco vuelve a él');
  await excepciones.selectOption('Nuria Cano'); await asentado(page, 300);
  await page.getByRole('button', { name: 'Sacar a Nuria Cano del ámbito', exact: true }).click(); await asentado(page, 300);
  ok(await enElDesplegable(), 'y «Sacar», igual');
  await page.getByRole('button', { name: 'Quitar la excepción de Nuria Cano' }).click(); await asentado(page, 300);
  ok(await enElDesplegable() && !/Nuria Cano\s+fuera pese al ámbito/.test(await page.locator('main').innerText()),
     '«Quitar» se lleva su fila, y el foco vuelve al desplegable');
  await excepciones.selectOption('Nuria Cano'); await asentado(page, 300);
  await page.getByRole('button', { name: 'Sacar a Nuria Cano del ámbito', exact: true }).click(); await asentado(page, 300);
  const t = await page.locator('main').innerText();
  ok(/Ismael Prat\s+dentro pese al ámbito/.test(t), 'la excepción de dentro se ve');
  ok(/Nuria Cano\s+fuera pese al ámbito/.test(t), 'y la de fuera también');

  await page.getByRole('button', { name: /Guardar este comicio/i }).click(); await asentado(page, 800);
  const d = await svc(page, (s) => ({
    censo: s.censoDelComicio(s.comicioActivo()).map(p => p.nombre),
    a: s.ambitoDe(s.comicioActivo())
  }));
  ok(d.censo.includes('Ismael Prat'), 'quien se metió, entra aunque no tenga el vínculo');
  ok(!d.censo.includes('Nuria Cano'), 'y quien se sacó, no entra aunque lo tenga');
  ok(d.a.incluidos.length === 1 && d.a.excluidos.length === 1, 'las dos excepciones quedan guardadas');

  const actas = await leerElRegistro(page);
  ok(/dentro pese al ámbito: Ismael Prat/.test(actas) && /fuera pese al ámbito: Nuria Cano/.test(actas),
    'y quedan firmadas, con nombre y sentido: no se esconden');

  // Y quedan a la vista de toda la casa, también de quien el ámbito deja fuera:
  // el Gestor de la Coral, desde el repertorio, las lee en la lista de comicios y
  // entra en la junta a leer su registro, donde no firma ni vota.
  await volverAEntrar(page, 'Gestor', 'Publicación');
  const fuera = await svc(page, (s) => ({ yo: s.miNombre(), donde: s.comicioActivo(),
    junta: s.comiciosDeLaCasa().find(c => c.id === '6') }));
  ok(fuera.donde === '2' && fuera.junta && !fuera.junta.delCenso,
     `${fuera.yo}, Gestor de la Coral, no es del censo de la junta`);
  ok(fuera.junta?.ambito === 'Cuerda de sopranos · dentro pese al ámbito: Ismael Prat · fuera pese al ámbito: Nuria Cano',
     `y la lista de comicios le da su ámbito con las excepciones: «${fuera.junta?.ambito}»`);
  await page.getByRole('button', { name: 'Comicios de la casa' }).click(); await asentado(page, 300);
  const fila = page.locator('app-comicios-casa [data-comicio]').filter({ hasText: 'Junta de temporada' });
  ok(/fuera pese al ámbito: Nuria Cano/.test(await fila.innerText()) && !(await apagado(fila)),
     'a la vista, en una fila que se pulsa');
  await fila.click(); await asentado(page, 900);
  const dentro = await svc(page, (s) => ({ donde: s.comicioActivo(), porque: s.porQueFueraDelCenso(),
    acta: s.registro().find(a => a.accion.startsWith('Declara el ámbito de «Junta de temporada»')) }));
  dentro.aviso = avisoFueraDelCenso(dentro.porque);
  ok(dentro.donde === '6' && /No estás en el censo de este comicio: su ámbito, «Cuerda de sopranos», no incluye tu vínculo, «Secretaría»\./.test(dentro.aviso),
     `entra a leerla, sin firmar ni votar: «${dentro.aviso}»`);
  ok(/fuera pese al ámbito: Nuria Cano$/.test(dentro.acta?.accion ?? '') && !!dentro.acta?.actor,
     `y lee quién declaró las excepciones: ${dentro.acta?.actor}`);
});

await seccion('Cerrada la ventana, el ámbito no se toca, y el aviso dice por qué', ir('Anfitrión', 'Votación', '/#/espacio'), async (page) => {
  // Ateneo: censo ya publicado
  const t = await page.locator('main').innerText();
  ok(/Fijado: la Publicación ya se abrió/.test(t), 'lo dice en vez de callarse');
  ok(await page.getByRole('radio', { name: 'Solo estos vínculos' }).count() === 0, 'y no ofrece tocarlo');
  const r = await svc(page, (s) => s.declararAmbito(s.comicioActivo(), { vinculos: ['Sección de Teatro'], incluidos: [], excluidos: [] }));
  ok(r === 'censo-publicado', 'ni se acepta por debajo de la pantalla');
});

// En la Publicación el ámbito ya cerró y el censo sale al abrirse la Votación.
await seccion('Y en Publicación, cuando el censo aún no ha salido', ir('Anfitrión', 'Publicación', '/#/espacio'), async (page) => {
  const d = await svc(page, (s) => ({
    fase: s.fase(),
    declarable: s.ambitoDeclarable(s.comicioActivo()),
    censoPublicado: s.censoPublico()
  }));
  const t = await page.locator('main').innerText();
  ok(d.fase === 'Publicación' && d.declarable === false && d.censoPublicado === false,
     'la ventana del ámbito ya cerró y el censo aún NO se ha publicado');
  ok(/Fijado: la Publicación ya se abrió/.test(t) && !/\bcenso [^.]*(se publicó|está publicado)/i.test(t),
     'y el aviso da la regla, sin dar por publicado lo que no lo está');
});

await seccion('Solo el Anfitrión, y solo en su casa', ir('Gestor', 'Verificación'), async (page) => {
  const r = await svc(page, (s) => ({
    rol: s.miRol(),
    ambito: s.declararAmbito('6', { vinculos: [], incluidos: [], excluidos: [] }),
    convoca: s.convocarComicio('Lo que sea', s.iniciosConvocables('UTC', 0, 1)[0]) === 'ok',
    // Y la Anfitriona de la Coral, sobre un comicio del Ateneo.
    ajeno: s.entrarConRol('Anfitrión', '6') && s.declararAmbito('1', { vinculos: [], incluidos: [], excluidos: [] })
  }));
  ok(r.ambito === 'sin-alcance', `un ${r.rol} no declara ámbitos`);
  ok(r.convoca === false, 'ni convoca comicios');
  ok(r.ajeno === 'ajeno', 'y su Anfitriona no alcanza a los comicios de otra casa');
});

// La pantalla solo ofrece como excepción las cuentas cotejadas de la casa; el
// servicio lo exige también, y guarda cada nombre en una línea. Si no, el acta
// nombraría a quien no está en el censo, una exclusión con blancos de más no
// sacaría a nadie, y un salto de línea partiría la fila del registro.
await seccion('Las excepciones del ámbito son cuentas cotejadas de la casa', ir('Anfitrión', 'Registro'), async (page) => {
  // Marcos Belda, en el Club Alpino
  const r = await svc(page, (s) => {
    const id = s.comicioActivo();
    const antes = { ambito: JSON.stringify(s.ambitoDe(id)), actas: s.registro().length };
    // Meter a alguien pese al ámbito solo decide con unos vínculos: con toda
    // la casa ya está dentro, y la inclusión se descarta (abajo).
    const soloUno = ['Refugio y rutas'];
    const ajenos = s.declararAmbito(id, { vinculos: soloUno, incluidos: ['Persona Inventada', 'Otra\nLínea'], excluidos: [] });
    const doble = s.declararAmbito(id, { vinculos: soloUno, incluidos: ['Irene Sanz'], excluidos: [' Irene  Sanz '] });
    const intacto = JSON.stringify(s.ambitoDe(id)) === antes.ambito && s.registro().length === antes.actas;
    // Con toda la casa, «dentro pese al ámbito» no mete a nadie: no se firma.
    const deTodaLaCasa = antes.ambito === JSON.stringify({ vinculos: null, incluidos: [], excluidos: [] });
    const sobra = s.declararAmbito(id, { vinculos: null, incluidos: ['Irene Sanz'], excluidos: [] });
    const sinFirmar = JSON.stringify(s.ambitoDe(id)) === antes.ambito && s.registro().length === antes.actas;
    const conBlancos = s.declararAmbito(id, { vinculos: null, incluidos: [], excluidos: ['  Irene   Sanz  '] });
    return { ajenos, doble, intacto, deTodaLaCasa, sobra, sinFirmar, conBlancos, excluidos: s.ambitoDe(id).excluidos,
             acta: s.registro().slice(-1)[0]?.accion ?? '', fuera: !s.censoDelComicio(id).some(u => u.nombre === 'Irene Sanz') };
  });
  ok(r.ajenos === 'excepcion-sin-cotejar' && r.doble === 'excepcion-doble' && r.intacto,
     `el servicio no mete a quien no es una cuenta cotejada (${r.ajenos}) ni pone a nadie dentro y fuera (${r.doble}), y no deja acta`);
  ok(r.deTodaLaCasa && r.sobra === 'ok' && r.sinFirmar,
     'y con toda la casa en el ámbito, meter a alguien «dentro pese al ámbito» no decide nada: no se guarda ni se firma a su nombre');
  ok(r.conBlancos === 'ok' && r.excluidos.join() === 'Irene Sanz' && r.fuera,
     'y una exclusión con blancos de más se guarda en una línea, y saca de verdad a quien nombra');
  ok(/fuera pese al ámbito: Irene Sanz$/.test(r.acta), `con el nombre limpio en el acta: «${r.acta}»`);
});
await seccion('Y una cuenta de la casa aún sin cotejar, tampoco', nuevaSesion(), async (page) => {
  // Juan Bonito Bueno se da de alta en el Registro del Club Alpino y queda
  // pendiente. Probar con nombres de fuera no lo distingue. Ni el servicio lo
  // admite como excepción ni el desplegable lo ofrece; a Irene Sanz, cotejada, sí.
  const alta = await svc(page, (s) => {
    const hecha = s.crearCuenta('General', '3', 'h4pdw6') === 'ok';
    s.cerrarSesion();
    return hecha;
  });
  await volverAEntrar(page, 'Anfitrión', 'Registro');
  const r = await svc(page, (s) => {
    const id = s.comicioActivo();
    return { estado: s.cuentasDe(s.casaActiva())['Juan Bonito Bueno']?.estado ?? null,
             enLaCasa: s.censoDeLaCasaDe(s.casaActiva()).some(u => u.nombre === 'Juan Bonito Bueno'),
             motivo: s.declararAmbito(id, { vinculos: null, incluidos: [], excluidos: ['Juan Bonito Bueno'] }) };
  });
  ok(alta && r.enLaCasa && r.estado === 'PENDIENTE' && r.motivo === 'excepcion-sin-cotejar',
     `con su alta pendiente en la casa (${r.estado}), el servicio no lo admite como excepción: ${r.motivo}`);
  await page.goto(URL + '/#/espacio'); await quieto(page);
  const opciones = await page.locator('select[data-excepcion] option').allInnerTexts();
  ok(opciones.includes('Irene Sanz') && !opciones.includes('Juan Bonito Bueno'),
     `y el desplegable de excepciones ofrece a la cotejada y no a él (${opciones.length - 1} personas)`);
  const nombres = opciones.slice(1);
  ok(nombres.join() === [...nombres].sort(ordenLegible).join(), `  por orden alfabético: ${nombres.slice(0, 3).join(', ')}…`);
});
await seccion('Pero la excepción ya firmada no se vuelve a juzgar', nuevaSesion(), async (page) => {
  // La Anfitriona de la Coral saca a Juan Bonito Bueno, con el código emitido,
  // de su «Junta de temporada»; Juan agota los intentos y su alta vuelve a la
  // cola. La exclusión se conserva, y el ámbito se sigue guardando.
  const r = await svc(page, (s) => {
    s.entrarConRol('Anfitrión', '6');
    const anfitriona = s.miNombre();
    const sacado = s.declararAmbito('6', { vinculos: null, incluidos: [], excluidos: ['Juan Bonito Bueno'] });
    s._sesion.update(z => ({ ...z, nombre: 'Juan Bonito Bueno', puesto: 'Participante' }));
    for (let i = 0; i < 5; i++) s.activarConCodigo('000000');
    s._sesion.update(z => ({ ...z, nombre: anfitriona, puesto: 'Anfitrión' }));
    return { sacado, estado: s.cuentasDe(s.casaActiva())['Juan Bonito Bueno']?.estado,
      redeclarado: s.declararAmbito('6', s.ambitoDe('6')),
      otroVinculo: s.declararAmbito('6', { vinculos: ['Cuerda de bajos'], incluidos: [], excluidos: ['Juan Bonito Bueno'] }),
      excluidos: s.ambitoDe('6').excluidos,
      meterlo: s.declararAmbito('6', { vinculos: ['Cuerda de bajos'], incluidos: ['Juan Bonito Bueno'], excluidos: [] }) };
  });
  ok(r.sacado === 'ok' && r.estado === 'PENDIENTE', 'la Anfitriona excluye a Juan, que agota su código: su alta vuelve a la cola');
  ok(r.redeclarado === 'ok' && r.otroVinculo === 'ok' && r.excluidos.join() === 'Juan Bonito Bueno',
     'su exclusión, ya firmada, no bloquea el ámbito: se vuelve a declarar y cambia de vínculos con ella dentro');
  ok(r.meterlo === 'excepcion-sin-cotejar', 'pero pasarlo a dentro es una excepción nueva, y sin cotejo no cabe');
  await page.goto(URL + '/#/espacio'); await quieto(page);
  const fila = page.locator('li', { hasText: 'Juan Bonito Bueno' }).filter({ hasText: 'fuera pese al ámbito' });
  ok(/su cuenta ya no está cotejada/.test(await fila.innerText()), 'la lista de excepciones dice que su cuenta ya no está cotejada');
  const antes = await svc(page, (s) => s.config().maxCaracteres);
  await page.getByLabel('Extensión de cada contribución, en caracteres').fill(String(antes === 400 ? 450 : 400));
  await page.getByRole('button', { name: /Guardar este comicio/i }).click(); await asentado(page, 900);
  const dicho = (await page.locator('[data-resultado="comicio"][role="status"]').innerText()).trim();
  ok(/^Comicio guardado\./.test(dicho) && !/el ámbito no/.test(dicho),
     `y guardar otra cifra guarda el comicio entero, sin el aviso de un ámbito rechazado: «${dicho}»`);
});

// `declararAmbito` admite un comicio que no es el activo, y el acta va al
// suyo. Rechaza «solo estos vínculos» con la lista vacía, y guarda la limpia.
await seccion('Un comicio nace para toda la casa, y su ámbito se declara y se firma en él', ir('Anfitrión', 'Registro'), async (page) => {
  // Club Alpino: un solo comicio
  const d = await svc(page, (s) => {
    const r = { convoca: s.convocarComicio('Comisión de refugio', s.iniciosConvocables('UTC', 0, 1)[0]) === 'ok' };
    const nuevo = s.comiciosDe(s.casaActiva()).find(c => c.nombre === 'Comisión de refugio');
    r.vinculos = nuevo.ambito.vinculos;
    r.deNacimiento = s.actasDe(nuevo.id).map(e => e.accion).find(a => a.startsWith('Declara su ámbito'));
    const todo = () => JSON.stringify([s._comicios(), s._casas()]), antes = todo();
    r.vacia = s.declararAmbito(nuevo.id, { vinculos: ['  ', ''], incluidos: [], excluidos: [] });
    r.intacto = todo() === antes;
    const aqui = s.registro().length;
    r.declara = s.declararAmbito(nuevo.id, { vinculos: ['Secretaría', ' Secretaría '], incluidos: [], excluidos: [] });
    r.aqui = s.registro().slice(aqui).map(e => e.accion);
    r.alla = s.actasDe(nuevo.id).at(-1);
    return r;
  });
  ok(d.convoca && d.vinculos === null && d.deNacimiento === 'Declara su ámbito: Toda la organización',
     `se convoca para toda la casa, y su acta de nacimiento lo dice: «${d.deNacimiento}»`);
  ok(d.vacia === 'sin-vinculos' && d.intacto, 'declarar «solo estos vínculos» y ninguno de verdad se rechaza, sin cambios ni acta a medias');
  ok(d.declara === 'ok' && d.aqui.length === 0,
     'declarar después el ámbito del recién convocado no deja acta en el comicio activo');
  ok(d.alla.accion === 'Declara el ámbito de «Comisión de refugio»: Secretaría' && d.alla.actor === 'Marcos Belda',
     `sino en el suyo, firmada: «${d.alla.accion}»`);
  await page.reload(); await quieto(page);
  const tras = await svc(page, (s) => {
    const nuevo = s.comiciosDe(s.casaActiva()).find(c => c.nombre === 'Comisión de refugio');
    const es = (e) => e.accion.startsWith('Declara el ámbito de «Comisión de refugio»');
    return {
      vinculos: nuevo && s.ambitoDe(nuevo.id).vinculos,
      alla: nuevo ? s.actasDe(nuevo.id).filter(es).length : -1,
      aqui: s.registro().filter(es).length
    };
  });
  ok(JSON.stringify(tras.vinculos) === '["Secretaría"]' && tras.alla === 1 && tras.aqui === 0,
     'y tras recargar, el cambio y su acta siguen juntos en el mismo comicio');
});

await seccion('Un solo guardado por sujeto: el comicio y la casa no se confunden', ir('Anfitrión', 'Verificación', '/#/espacio'), async (page) => {
  const t = await page.locator('main').innerText();
  ok(/ESTE COMICIO/i.test(t) && /LA ORGANIZACIÓN/i.test(t), 'la pantalla separa el comicio de la casa');
  ok(await page.locator('#nombre-del-comicio').inputValue() === 'Junta de temporada',
    'y dice QUÉ comicio se está configurando');

  // Un solo botón guarda parámetros y ámbito. Las fechas no: el calendario no se
  // edita.
  const antes = await svc(page, (s) => s.config().maxCaracteres);
  const nueva = antes === 400 ? 450 : 400;
  await page.getByLabel('Extensión de cada contribución, en caracteres').fill(String(nueva));
  await elegirOpcion(page, 'Ámbito', 'Solo estos vínculos'); await asentado(page, 200);
  await page.getByRole('button', { name: /^Secretaría$/ }).click(); await asentado(page, 300);
  // En una región de estado ya presente: una que llega con texto no se anuncia.
  const resultado = (de) => page.locator(`[data-resultado="${de}"][role="status"]`);
  ok(await resultado('comicio').count() === 1 && (await resultado('comicio').innerText()).trim() === '',
     'antes de guardar, la región del resultado ya está puesta, y vacía');
  await page.getByRole('button', { name: /Guardar este comicio/i }).click(); await asentado(page, 900);
  ok(/^Comicio guardado/.test((await resultado('comicio').innerText()).trim()), `y al guardar lo anuncia: «${(await resultado('comicio').innerText()).trim()}»`);
  const d = await svc(page, (s) => ({ tope: s.config().maxCaracteres, ambito: s.ambitoDe(s.comicioActivo()).vinculos }));
  ok(d.tope === nueva, `un solo botón guarda el tope de caracteres (${antes} → ${d.tope})`);
  ok(JSON.stringify(d.ambito) === JSON.stringify(['Secretaría']), 'y el ámbito, a la vez');

  // Renombrar el comicio, también con ese botón.
  await page.locator('#nombre-del-comicio').fill('Junta ordinaria');
  await page.getByRole('button', { name: /Guardar este comicio/i }).click(); await asentado(page, 800);
  ok(await svc(page, (s) => s.nombreDelComicio()) === 'Junta ordinaria', 'y el nombre del comicio');

  // Renombrar la casa es otro botón y no deshace lo del comicio: el mensaje, la
  // configuración y sus actas deben seguir ahí.
  const escrito = await svc(page, (s) => s.enviar('Nuria Cano', 'Antes de renombrar la casa', 'Participante') === 'ok');
  ok(escrito === true, 'la Anfitriona escribe a una Participante antes de renombrar');
  const actasAntes = await svc(page, (s) => s.registro().map(a => a.accion));
  await page.locator('#nombre-de-la-casa').fill('Coral de Torrecierzo y Villa');
  await page.getByRole('button', { name: 'Renombrar la organización', exact: true }).click(); await asentado(page, 700);
  ok(/Organización renombrada/.test(await resultado('casa').innerText()), 'renombrar la casa también se anuncia');
  const casa = await svc(page, (s) => ({
    org: s.nombreDeLaCasa(), comicio: s.nombreDelComicio(), tope: s.config().maxCaracteres,
    ambito: s.ambitoDe(s.comicioActivo()).vinculos, actas: s.registro().map(a => a.accion),
    mensaje: s.correoDe(s.casaActiva()).some(m => m.cuerpo === 'Antes de renombrar la casa')
  }));
  ok(casa.org === 'Coral de Torrecierzo y Villa' && casa.comicio === 'Junta ordinaria', 'la casa se renombra sola: ' + casa.org);
  ok(casa.tope === nueva && JSON.stringify(casa.ambito) === JSON.stringify(['Secretaría']),
    `y el comicio conserva lo guardado antes: tope ${casa.tope} y ámbito ${JSON.stringify(casa.ambito)}`);
  ok(actasAntes.every(a => casa.actas.includes(a)) && casa.actas.length === actasAntes.length + 1,
    `con todas sus actas y una más, la del renombrado (${actasAntes.length} → ${casa.actas.length})`);
  ok(casa.mensaje, 'y el mensaje escrito antes de renombrar sigue en el buzón');
  // Y en lo guardado, que vuelve al recargar.
  await page.reload(); await quieto(page);
  const recargada = await svc(page, (s) => ({ tope: s.config().maxCaracteres,
    mensaje: s.correoDe(s.casaActiva()).some(m => m.cuerpo === 'Antes de renombrar la casa') }));
  ok(recargada.tope === nueva && recargada.mensaje, 'también tras recargar la página');
});

// «Solo estos vínculos» sin ninguno no es un ámbito (se congela al abrirse la
// Publicación). Sí vale un vínculo sin nadie cotejado aún, lo normal en el
// Registro: la regla mira la lista de vínculos, no el recuento de personas.
await seccion('Un ámbito restringido a ningún vínculo no se declara', ir('Anfitrión', 'Verificación', '/#/espacio'), async (page) => {
  // Se espera el estado del botón: la pantalla no cambia de forma.
  const guardarApagado = (apagado) => hasta(page, (a) =>
    (b => !!b && (b.disabled || b.getAttribute('aria-disabled') === 'true'))([...document.querySelectorAll('main button')].find(b => /^\s*Guardar este comicio\s*$/i.test(b.textContent))) === a, apagado);
  await elegirOpcion(page, 'Ámbito', 'Solo estos vínculos'); await guardarApagado(true);
  const guardar = page.getByRole('button', { name: /^Guardar este comicio$/i });
  ok(await apagado(guardar), 'sin ningún vínculo escogido, no deja guardar');
  // Sin rojo: elegir «Solo estos vínculos» es empezar a escogerlos, no
  // equivocarse. Ni junto a los vínculos ni en la barra de guardar.
  const porque = await page.evaluate((COLORES) => {
    const { rgb, token } = (0, eval)(COLORES)();
    const junto = document.querySelector('[data-ambito-vacio]'), barra = document.querySelector('#por-revisar-comicio');
    return { junto: junto?.textContent.trim() ?? '', color: junto ? rgb(getComputedStyle(junto).color) : null, suave: token('--color-texto-suave'),
             barra: barra?.textContent.replace(/\s+/g, ' ').trim() ?? '', grave: barra ? barra.hasAttribute('data-grave') : null };
  }, COLORES);
  ok(/^Escoge al menos un vínculo/.test(porque.junto) && porque.color === porque.suave
     && porque.barra === 'Para guardar, falta un vínculo.' && porque.grave === false,
     `y dice por qué, en vez de apagar el botón y callarse, sin rojo: junto a los vínculos, en el texto suave${porque.color === porque.suave ? '' : ` (y va en ${porque.color})`}, y en la barra, «${porque.barra}»`);

  const vinc = await svc(page, (s) => s.vinculosDeLaCasa());
  await page.getByRole('button', { name: new RegExp('^' + vinc[0] + '$') }).click(); await guardarApagado(false);
  ok(!(await apagado(guardar)), `escogido «${vinc[0]}», vuelve a dejar guardar`);
  ok(!/Escoge al menos un vínculo/i.test(await page.locator('main').innerText()), 'y el aviso se retira');

  // Y el servicio, donde está la regla, lo rechaza.
  const d = await svc(page, (s) => {
    const id = s.comicioActivo();
    const antes = JSON.parse(JSON.stringify(s.ambitoDe(id)));
    const vacio = s.declararAmbito(id, { vinculos: [], incluidos: [], excluidos: [] });
    const tras = JSON.parse(JSON.stringify(s.ambitoDe(id)));
    // El caso legítimo: un vínculo que aún no tiene a nadie cotejado.
    const futuro = s.declararAmbito(id, { vinculos: ['Cuerda de contraltos'], incluidos: [], excluidos: [] });
    const cuantos = s.censoDeLaCasa().filter(u => u.vinculo === 'Cuerda de contraltos').length;
    // Con otra grafía, el vínculo se guarda como lo escribe la casa: letra a
    // letra, «DIRECCIÓN» no nombraría a nadie de «Dirección».
    const deLaCasa = s.vinculosDeLaCasa()[0];
    const tienen = s.censoDeLaCasa().filter(u => u.vinculo === deLaCasa).length;
    const otraGrafia = s.declararAmbito(id, { vinculos: ['  ' + deLaCasa.toUpperCase() + ' '], incluidos: [], excluidos: [] });
    const guardado = s.ambitoDe(id).vinculos;
    // Y un vínculo por encima del tope: ninguna persona podría llevarlo, y el
    // acta lo escribiría entero.
    const largo = s.declararAmbito(id, { vinculos: ['x'.repeat(5000)], incluidos: [], excluidos: [] });
    return { vacio, antes, tras, futuro, cuantos, deLaCasa, tienen, otraGrafia, guardado, largo,
             trasElLargo: s.ambitoDe(id).vinculos };
  });
  ok(d.vacio === 'sin-vinculos', `el servicio lo rechaza: «${d.vacio}»`);
  ok(JSON.stringify(d.antes) === JSON.stringify(d.tras), 'y no toca el ámbito que había');
  ok(d.futuro === 'ok', 'pero sí admite un vínculo que aún no tiene a nadie cotejado');
  ok(d.cuantos === 0, `que hoy concierne a ${d.cuantos} personas y mañana puede concernir a varias`);
  ok(d.otraGrafia === 'ok' && d.guardado?.join('|') === d.deLaCasa && d.tienen > 0,
     `escrito en mayúsculas y con blancos, se guarda como lo escribe la casa: «${d.guardado?.join('|')}», con ${d.tienen} en el censo`);
  ok(d.largo === 'vinculo-largo' && d.trasElLargo?.join('|') === d.deLaCasa,
     `y uno de cinco mil caracteres se rechaza («${d.largo}») sin tocar el ámbito`);
});

// La cuenta es de la casa; el censo, de cada comicio. Se puede llegar a un
// comicio ajeno (el acceso elige por fase, el Anfitrión administra el suyo),
// pero firmar, recibir comparaciones y votar son de su censo. La regla está en
// el servicio y vale también sin sesión: si no, `#estadoBruto` daría por
// activada a una identidad sin cuenta.
await seccion('Quien no es del censo de un comicio no firma ni vota en él, entre por donde entre', nuevaSesion(), async (page) => {
  const salto = page.getByRole('button', { name: /hasta que cambie la fase$/ });

  // Sin haber entrado no se está en ningún comicio: ni fase, ni sala, ni duelo.
  const inicial = await svc(page, (s) => {
    const cuenta = () => JSON.stringify(Object.values(s._comicios()).map(c => [c.libro.length, c.contribuciones.length]));
    const antes = cuenta();
    const par = s.proponerComparacion();
    return { fase: s.fase(), sesion: s.haySesion(), par: !!par, sala: s.salaDeLaFase(),
             firma: s.publicar('Una contribución firmada sin sesión abierta') === 'ok', motivo: s.motivoSinFirmar(),
             quieto: cuenta() === antes };
  });
  ok(inicial.fase === null && !inicial.sesion && !inicial.par && inicial.quieto,
    'sin haber entrado no se está en ningún comicio: no hay fase, no se sirve ningún duelo, y ningún libro se mueve');
  ok(inicial.firma === false && inicial.motivo === 'sin-sesion' && inicial.sala === null,
    `ni se admiten firmas ni se ofrece sala: el motivo es «${inicial.motivo}»`);

  // Club Alpino, un comicio en Registro: el Anfitrión lo ciñe a su vínculo y al
  // de la Gestora, y se excluye por nombre.
  await volverAEntrar(page, 'Anfitrión', 'Registro');
  const declarado = await svc(page, (s) => s.declararAmbito(s.comicioActivo(),
    { vinculos: ['Refugio y rutas', 'Secretaría'], incluidos: [], excluidos: [s.miNombre()] }));
  ok(declarado === 'ok', 'el Anfitrión del Club Alpino ciñe su comicio a dos vínculos y se deja fuera por nombre');

  // La cuenta DEMO se da de alta como «General», se coteja y se activa: es de la
  // casa, y no de este censo.
  await volverAEntrar(page, 'Participante', 'Registro', { departamento: 'General' });
  // Ya en la cola, cotejada con ese vínculo quedaría fuera: su Inicio y su
  // perfil no le prometen la sala, y lo dicen en condicional.
  const previsto = 'Si te cotejan con el vínculo «General», este comicio no te alcanza: su ámbito, «Refugio y rutas, Secretaría», no lo incluye.';
  const enLaCola = await svc(page, (s) => ({ estado: s.estadoDeLaCuenta(s.miNombre()).estado, sin: s.ambitoSinCotejo() }));
  enLaCola.aviso = avisoAmbitoSinCotejo(enLaCola.sin);
  ok(enLaCola.estado === 'PENDIENTE' && enLaCola.aviso === previsto,
     `en la cola, el servicio prevé que el ámbito no lo alcanzará: «${enLaCola.aviso}»`);
  await page.goto(URL + '/#/panel'); await quieto(page);
  const filasEnCola = await filasDeAcceso(page);
  ok(['Tu contribución', 'Tus votos'].every(k => filasEnCola[k] && !filasEnCola[k].chapa && filasEnCola[k].texto === previsto),
     `«Tu contribución» y «Tus votos» no le prometen firmar ni votar: «${filasEnCola['Tus votos']?.texto}»`);
  await page.goto(URL + '/#/mi-perfil'); await quieto(page);
  const actividadEnCola = await page.evaluate(() => ({
    aviso: document.querySelector('[data-actividad-fuera]')?.textContent.trim() ?? '',
    cifras: document.querySelectorAll('[data-dato] [data-cifra]').length }));
  ok(actividadEnCola.aviso === previsto && actividadEnCola.cifras === 0,
     `y «Tu actividad» tampoco le da «0/1»: «${actividadEnCola.aviso}»`);
  await volverAEntrar(page, 'Gestor', 'Registro');
  const codigo = await svc(page, (s) => s.emitirCodigo('Juan Bonito Bueno', 'General'));
  ok(/^\d{6}$/.test(codigo), 'la Gestora coteja el alta con su vínculo, «General», y le emite su código');
  await volverAEntrar(page, 'Participante', 'Registro');
  // Antes de activar ya consta cotejada y fuera del censo, como dicen el Inicio
  // y las salas: activarla no le abriría ninguna.
  const porActivar = await svc(page, (s) => ({ estado: s.estadoDeLaCuenta(s.miNombre()).estado, motivo: s.motivoSinParticipar() }));
  ok(porActivar.estado === 'CODIGO_EMITIDO' && porActivar.motivo === 'fuera-del-censo',
     `con el código aún por activar, el servicio dice que está fuera del censo, no que le falte activar: «${porActivar.motivo}»`);
  await page.locator('[data-escribir-codigo]').click();
  await page.getByRole('button', { name: /Activar cuenta/i }).click(); await asentado(page, 600);
  for (let i = 0; i < 2; i++) { await salto.click(); await asentado(page, 400); }
  const juan = await svc(page, (s) => ({
    fase: s.fase(), estado: s.estadoDeLaCuenta(s.miNombre()).estado,
    delCenso: s._censoNumerado().some(p => p.nombre === s.miNombre()),
    motivo: s.motivoSinFirmar(), sala: s.salaDeLaFase()
  }));
  ok(juan.fase === 'Publicación' && juan.estado === 'VERIFICADA' && !juan.delCenso,
    `en ${juan.fase}, con la cuenta ${juan.estado} y fuera del censo del comicio`);
  ok(juan.motivo === 'fuera-del-censo' && juan.sala === null, `no puede firmar («${juan.motivo}») y ninguna sala le espera`);
  const panel = await page.locator('main').innerText();
  ok(/No estás en el censo de este comicio: su ámbito, «Refugio y rutas, Secretaría», no incluye tu vínculo, «General»\./.test(panel),
    'el Inicio le dice por qué, con el ámbito del comicio y el vínculo con que lo cotejaron');
  ok(!/Escribir mi contribución/.test(panel), 'y no le ofrece ir a firmar');
  // Ni las filas de su Inicio le prometen firmar o votar, ni su perfil le pone
  // lo hecho frente a lo que no le cabe: dicen que no es del censo, sin chapa,
  // y el porqué entero lo dice una vez su «Ahora».
  const aviso = avisoFueraDelCenso(await svc(page, (s) => s.porQueFueraDelCenso()));
  const filas = await filasDeAcceso(page);
  ok(['Tu contribución', 'Tus votos'].every(k => filas[k] && !filas[k].chapa && filas[k].texto === 'No estás en el censo de este comicio.')
     && panel.split(aviso).length === 2,
     `«Tu contribución» y «Tus votos» lo dicen en corto, sin chapa ni promesa («${filas['Tus votos']?.texto}»), y el porqué va una vez`);
  await page.goto(URL + '/#/mi-perfil'); await quieto(page);
  const actividad = await page.evaluate(() => ({
    aviso: document.querySelector('[data-actividad-fuera]')?.textContent.trim() ?? '',
    cifras: document.querySelectorAll('#tu-actividad ~ ul [data-cifra], [data-dato] [data-cifra]').length }));
  ok(actividad.aviso === aviso && actividad.cifras === 0,
     `y «Tu actividad», en vez de «0/1», el mismo porqué: «${actividad.aviso}»`);
  await page.goto(URL + '/#/publicar'); await quieto(page);
  const sala = await page.locator('main').innerText();
  ok(/Este comicio no te incluye/.test(sala) && await page.locator('#contenido-contribucion').count() === 0,
    'la sala de publicación lo dice, en vez de enseñar un formulario que la puerta rechazaría');
  const colada = await svc(page, (s, atrasarDuelo, atrasarSala) => {
    atrasarSala(s);
    const antes = s.comicio(s.comicioActivo()).contribuciones.length;
    return { firma: s.publicar('Una contribución de quien no es del censo') === 'ok', nuevas: s.comicio(s.comicioActivo()).contribuciones.length - antes };
  });
  ok(colada.firma === false && colada.nuevas === 0, 'y el servicio no admite su firma aunque se le llame a mano con la espera cumplida');

  // El Anfitrión excluido sigue administrando su comicio, pero no
  // participa en él.
  await svc(page, (s) => s.volverAHoy());
  await volverAEntrar(page, 'Anfitrión', 'Registro');
  for (let i = 0; i < 2; i++) { await salto.click(); await asentado(page, 400); }
  // Lo que le dice su Inicio: a la vista, bajo la cabecera, y en la
  // descripción del cambio de modo.
  await page.goto(URL + '/#/panel-anfitrion'); await quieto(page);
  const inicio = await page.evaluate(() => {
    const boton = [...document.querySelectorAll('app-cambio-de-modo button')].find((b) => b.checkVisibility());
    const describe = boton?.getAttribute('aria-describedby');
    return { renglon: document.querySelector('[data-fuera-del-censo]')?.textContent.trim() ?? '',
      descripcion: describe ? document.getElementById(describe)?.textContent.trim() ?? '' : '' };
  });
  const anfitrion = await svc(page, (s, atrasarDuelo, atrasarSala) => {
    s.cambiarModoParticipacion(true);
    atrasarSala(s);
    const antes = s.comicio(s.comicioActivo()).contribuciones.length;
    const firma = s.publicar('El Anfitrión firma en un comicio que no lo incluye') === 'ok';
    return {
      fase: s.fase(), firma, motivo: s.motivoSinFirmar(), nuevas: s.comicio(s.comicioActivo()).contribuciones.length - antes,
      porque: s.porQueFueraDelCenso(), sala: s.salaDeLaFase(),
      // El umbral, que en la Publicación aún se ajusta: la extensión ya no.
      config: s.configurarComicio({ umbralParticipacion: s.config().umbralParticipacion === 60 ? 65 : 60 }) === 'ok',
      renombra: s.renombrarComicio('Programa de salidas de otoño') === 'ok'
    };
  });
  anfitrion.aviso = avisoFueraDelCenso(anfitrion.porque);
  ok(anfitrion.fase === 'Publicación' && anfitrion.firma === false && anfitrion.nuevas === 0 && anfitrion.motivo === 'fuera-del-censo',
    `en ${anfitrion.fase}, el Anfitrión excluido no firma en su comicio («${anfitrion.motivo}»)`);
  ok(/No estás en el censo de este comicio/.test(inicio.renglon) && inicio.descripcion === inicio.renglon && anfitrion.sala === null,
    `su Inicio no lo invita a participar, y lo dice a la vista y en el cambio de modo: «${inicio.renglon}»`);
  ok(/su ámbito te deja fuera por nombre/.test(anfitrion.aviso), `y dice por qué: «${anfitrion.aviso}»`);
  ok(anfitrion.config === true && anfitrion.renombra === true, 'pero sigue administrándolo: guarda su configuración y lo renombra');
  // En el modo participación, con la cuenta activada, las filas de su Inicio
  // dicen eso primero: no le prometen la sala para cuando alguien coteje su
  // identidad.
  await page.goto(URL + '/#/panel'); await quieto(page);
  const enModo = await page.evaluate(() => [...document.querySelectorAll('li[app-entrada]')].map(t => t.textContent.replace(/\s+/g, ' ')).join(' | '));
  const suInicio = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
  ok(await svc(page, (s) => s.enModoParticipacion() && s.miCuentaActivada())
     && enModo.includes('No estás en el censo de este comicio.') && !/La sala se abrirá/.test(enModo) && suInicio.split(anfitrion.aviso).length === 2,
     'y en el modo participación, con la cuenta activada, las filas de su Inicio dicen que no es del censo, sin prometerle la sala, y el porqué va una vez');
});

// Si la cuenta deja de ser del censo, el duelo ya servido no se vota. El censo
// de la Votación quedó fijado al abrirse, así que se modifica aquí directamente.
await seccion('Ni vota un duelo ya servido, ni lo hace nadie tras cerrar la sesión', ir('Participante', 'Votación'), async (page) => {
  const d = await svc(page, (s, atrasarDuelo) => {
    s.activarConCodigo('123456');
    const par = s.proponerComparacion();
    atrasarDuelo(s);
    const yo = s.miNombre();
    const fila = s.censoDeLaCasaDe(s.casaActiva()).find(u => u.nombre === yo).id;
    s.enComicio('1', _c => ({ ..._c, congelacion: { ..._c.congelacion, censo: _c.congelacion.censo.filter(f => f.fila !== fila) } }));
    const filas = s.comicio(s.comicioActivo()).libro.length;
    const fuera = { vota: s.votar(par[0].id, par[1].id) === 'ok', otro: !!s.proponerComparacion(), sala: s.salaDeLaFase(), filas: s.comicio(s.comicioActivo()).libro.length - filas };
    return { verificada: s.miCuentaActivada(), par: !!par, fuera };
  });
  ok(d.verificada && d.par, 'la cuenta DEMO activa su cuenta en la asamblea y recibe un duelo');
  ok(d.fuera.vota === false && !d.fuera.otro && d.fuera.filas === 0 && d.fuera.sala === null,
    'fuera del censo, el servicio no admite ese voto ni sirve otro duelo, y el libro no se mueve');
  await page.goto(URL + '/#/votar'); await quieto(page);
  ok(/Este comicio no te incluye/.test(await page.locator('main').innerText()),
    'y la sala de votación lo dice, en vez de esperar un duelo que no llegará');
  const dentro = await svc(page, (s) => {
    const fila = s.censoDeLaCasaDe(s.casaActiva()).find(u => u.nombre === s.miNombre()).id;
    s.enComicio('1', _c => ({ ..._c, congelacion: { ..._c.congelacion, censo: [..._c.congelacion.censo,
      { fila, vinculo: '', numero: Math.max(..._c.congelacion.censo.map(f => f.numero)) + 1 }] } }));
    const par = s.proponerComparacion();
    return { vota: !!par && s.votar(par[0].id, par[1].id) === 'ok' };
  });
  ok(dentro.vota === true, 'de vuelta en el censo, el mismo duelo se vota');
  const cerrada = await svc(page, (s) => {
    s.cerrarSesion();
    const filas = s.comicio('1').libro.length;
    return { par: !!s.proponerComparacion(), motivo: s.motivoSinFirmar(), filas: s.comicio('1').libro.length - filas };
  });
  ok(!cerrada.par && cerrada.filas === 0 && cerrada.motivo === 'sin-sesion',
    `y tras cerrar la sesión no se sirve ningún duelo («${cerrada.motivo}»)`);
});

await seccion('Un alta con el vínculo ya cotejado cuenta entre las que entran con él', ir('Gestor', 'Verificación'), async (page) => {
  // Con Tomás Vela, en la Coral. Cotejar el vínculo sin emitir aún el código lo
  // pasa de lo declarado a lo cotejado: el alta sigue en la cola, y entrará con
  // ese vínculo.
  const coteja = await svc(page, (s) => s.cotejarVinculo('Berta Nogal', 'Cuerda de contraltos'));
  await volverAEntrar(page, 'Anfitrión', 'Verificación');
  await page.goto(URL + '/#/espacio'); await quieto(page);
  await elegirOpcion(page, 'Ámbito', 'Solo estos vínculos'); await asentado(page, 300);
  await page.getByRole('button', { name: /^Cuerda de contraltos/ }).click(); await asentado(page, 300);
  const d = await comp(page, (c) => ({ ...c.porCotejar(), estado: c.servicio.estadoDeLaCuenta('Berta Nogal').estado }), 'app-configuracion');
  const nota = (await page.locator('[data-por-cotejar]').innerText()).replace(/\s+/g, ' ');
  ok(coteja === 'ok' && d.estado === 'PENDIENTE' && d.declaran === 1 && !/Ninguna/.test(nota),
     `Berta Nogal, con su vínculo cotejado y el alta en la cola, cuenta entre las que entrarán: «${nota}»`);
});

await seccion('Un vínculo no se corrige si deja fuera del censo a quien ya firmó', nuevaSesion(), async (page) => {
  // En la Publicación ningún censo está fijado y el vínculo aún se corrige; pero
  // si el nuevo saca del ámbito a quien ya firmó, su contribución quedaría en la
  // lista que se congela sin su fila en el censo que se publica con ella.
  const d = await svcCon(page, (s, clave, atrasarDuelo, atrasarSala) => {
    s.crearCuenta('Refugio y rutas', '3', clave);   // Club Alpino, en Registro
    s.cerrarSesion(); s.entrarConRol('Anfitrión', '3');
    const ambito = s.declararAmbito('3', { vinculos: ['Refugio y rutas'], incluidos: [], excluidos: [] });
    s.cerrarSesion(); s.entrarConRol('Gestor', '3');
    const codigo = s.emitirCodigo('Juan Bonito Bueno', 'Refugio y rutas');
    s.cerrarSesion(); s.crearCuenta('', '3');
    s.activarConCodigo(codigo);
    for (let i = 0; i < 4 && s.fase() !== 'Publicación'; i++) s.viajarDias(s.diasDeFase());
    atrasarSala(s, 301);
    const firmada = s.publicar('Propongo una salida mensual de iniciación para quien no ha pisado nunca la sierra.') === 'ok';
    const mia = s.comicio(s.comicioActivo()).contribuciones.find(p => p.estado === 'vigente' && p.firmante === 'Juan Bonito Bueno');
    s.cerrarSesion(); s.entrarConRol('Gestor', '3');
    const fuera = s.cotejarVinculo('Juan Bonito Bueno', 'Secretaría');
    const dentro = s.cotejarVinculo('Juan Bonito Bueno', 'Refugio y rutas');
    const enElCenso = s._censoNumerado().some(u => u.nombre === 'Juan Bonito Bueno');
    // Retirada la contribución, el vínculo vuelve a corregirse.
    s.cerrarSesion(); s.crearCuenta('', '3');
    atrasarSala(s, 301);
    const retirada = !!mia && s.retirar() === 'ok';
    s.cerrarSesion(); s.entrarConRol('Gestor', '3');
    const tras = s.cotejarVinculo('Juan Bonito Bueno', 'Secretaría');
    return { ambito, codigo: !!codigo, fase: s.fase(), firmada, fuera, dentro, enElCenso, retirada, tras,
             acta: s.registro().at(-1)?.accion };
  }, CLAVES.Registro);
  ok(d.ambito === 'ok' && d.codigo && d.fase === 'Publicación' && d.firmada,
     'en el Club Alpino, ceñido a «Refugio y rutas», la cuenta DEMO firma su contribución en la Publicación');
  ok(d.fuera === 'firma-en-la-lista' && d.enElCenso,
     `la Gestora no le corrige el vínculo a uno que lo saca del ámbito: «${d.fuera}», y sigue en el censo`);
  ok(d.dentro === 'ok', 'confirmar el que tiene, sí');
  ok(d.retirada === true && d.tras === 'ok' && d.acta === 'Corrige el vínculo de Juan Bonito Bueno: Refugio y rutas → Secretaría',
     `y retirada la contribución, se corrige: «${d.acta}»`);
});
await seccion('Ni con el día movido', nuevaSesion(), async (page) => {
  // En la Comisión de local y servicios del Ateneo, en Publicación, Elena Ríos
  // firmó con Biblioteca, uno de los vínculos de su ámbito. Abierta su Votación
  // con el día adelantado, su censo ya está fijado y el vínculo se corrige, con
  // su acta. De vuelta a hoy, el comicio no baja de la hora de esa acta: sigue
  // en la Votación, con Elena en el censo fijado.
  const d = await svc(page, (s) => {
    s.entrarConRol('Gestor', '5');
    const votacion = Date.parse(s.calendarioDe('5').limites[3]);
    const antes = { fase: s.fase(), corrige: s.cotejarVinculo('Elena Ríos', 'Archivo') };
    s.viajarDias(s.diasDeFase());
    const ida = { fase: s.fase(), corrige: s.cotejarVinculo('Elena Ríos', 'Archivo'), acta: s.registro().at(-1) };
    s.volverAHoy();
    return { antes, ida: { ...ida, acta: ida.acta?.accion, enLaVotacion: ida.acta?.fechada >= votacion },
             fase: s.faseDe('5'), fijado: !!s.comicio('5').congelacion,
             dentro: s.censoDelComicio('5').some(p => p.nombre === 'Elena Ríos'), rastro: s.viajeConEfectos() };
  });
  ok(d.antes.fase === 'Publicación' && d.antes.corrige === 'firma-en-la-lista',
     `en la Publicación de la comisión, la Gestora no corrige a Archivo el vínculo de Elena Ríos: «${d.antes.corrige}»`);
  ok(d.ida.fase === 'Votación' && d.ida.corrige === 'ok' && d.ida.enLaVotacion
     && d.ida.acta === 'Corrige el vínculo de Elena Ríos: Biblioteca → Archivo',
     `abierta su Votación con el día adelantado, sí, con el acta fechada en ella: «${d.ida.acta}»`);
  ok(d.fase === 'Votación' && d.fijado && d.dentro && d.rastro,
     `y de vuelta a hoy la comisión sigue en ${d.fase}, con su censo fijado y Elena Ríos dentro; queda rastro del viaje`);
});

await fin();
