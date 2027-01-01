// Entre el duelo y su voto pasan al menos treinta segundos. El libro publica la hora de
// cada voto, y uno de tres segundos se leería como desprecio.
//
// `reglas` comprueba la cuenta sin navegador; esta, que el cerrojo está en el
// servicio y no en la pantalla. Tres cosas que fallan por separado:
//
//   · el servicio niega el voto prematuro aunque se pida a mano,
//   · el renglón cuenta la espera y la barra no confirma mientras corre,
//   · nadie (ni el Propietario ni el Anfitrión) puede tocar los treinta
//     segundos.
import { URL, svc, atrasarDuelo, abrirNavegador, quieto, asentado, ventana, hasta, hastaQueElServicio, activarCuenta, escucharLaRegion, comp, laEsperaNoSeMueve, descripcionDe } from './comun.mjs';
import { ESPERA_VOTO_MS } from '../src/services/reglas.ts';
import { invitacionAlModo } from '../src/components/ui/avisos.ts';

const { ok, ir, enLaSala, fin } = await abrirNavegador({ width: 1400, height: 1400 });

// ---------------------------------------------------------------------------
console.log('\n— El servicio niega el voto prematuro, aunque se le pida a mano —');
{
  const page = await enLaSala();

  // Por el camino que la sala no ofrece: pedir el duelo y votarlo en el acto.
  const d = await svc(page, (s) => {
    const antes = s.comicio(s.comicioActivo()).libro.length;
    const par = s.proponerComparacion();
    const trasProponer = s.comicio(s.comicioActivo()).libro.length;
    const votos = s.actividadPropia().votosDados;
    return {
      hayPar: !!par,
      admitido: par ? s.votar(par[0].id, par[1].id) === 'ok' : null,
      anotacionesDeLaPropuesta: trasProponer - antes,
      anotacionesDelVoto: s.comicio(s.comicioActivo()).libro.length - trasProponer,
      votosAntes: votos, votosDespues: s.actividadPropia().votosDados
    };
  });

  ok(d.hayPar, 'el sorteo reparte un duelo');
  ok(ESPERA_VOTO_MS === 30_000, `y la espera del reglamento son ${ESPERA_VOTO_MS} ms`);
  // Cero filas nuevas: entrar en la sala ya sirvió el duelo con su hora, y
  // pedirlo otra vez devuelve el mismo. La espera se mide desde esa hora.
  ok(d.anotacionesDeLaPropuesta === 0, 'y es el que la sala ya sirvió al entrar, con su hora ya escrita');
  ok(d.admitido === false, 'y votarlo en el acto lo niega el servicio, no la pantalla');
  ok(d.anotacionesDelVoto === 0, 'sin dejar ninguna fila en el libro');
  ok(d.votosDespues === d.votosAntes, 'y sin gastar un voto: lo negado no se cobra');

  // Cumplida la espera, el mismo voto se admite. Sin esto, una `votar()` que
  // devolviera siempre false también aprobaría.
  const e = await svc(page, (s, atrasar) => {
    const par = s.proponerComparacion();
    const movidos = atrasar(s);
    return {
      movidos,
      admitido: par ? s.votar(par[0].id, par[1].id) === 'ok' : null,
      votos: s.actividadPropia().votosDados
    };
  });
  ok(e.movidos === 1, 'se atrasa ese duelo hasta cumplir la espera');
  ok(e.admitido === true, 'y entonces el mismo voto se admite');
  ok(e.votos === d.votosAntes + 1, 'y ahora sí cuenta');

  // Y el duelo siguiente, con la espera puesta a cero donde estaría si fuera
  // configurable.
  console.log('\n— Y no la mueve nadie: ni el Propietario ni el Anfitrión —');
  for (const [si, dicho] of await laEsperaNoSeMueve(page, {
    constante: ESPERA_VOTO_MS, palabras: /espera|demora|retardo|segundos|reflexion/i, reconoce: 'esperaMinima',
    enElMarco: 'esperaMinimaMs', enElComicio: ['esperaMinimaMs', 'segundosDeReflexion'],
    intentar: (s) => { const par = s.proponerComparacion(); return par ? s.votar(par[0].id, par[1].id) === 'ok' : null; },
    ms: 30_000, dicha: 'los treinta segundos'
  })) ok(si, dicho);
  await page.close();
}

// ---------------------------------------------------------------------------
console.log('\n— El renglón cuenta la espera, y la barra no confirma mientras corre —');
{
  const page = await enLaSala();

  const texto = () => page.locator('main').innerText();

  const antes = await comp(page, (c) => {
    return { texto: c.textoEspera(), esperando: c.esperando() };
  }, 'app-votacion');
  ok(antes.esperando, 'nada más servirse el duelo, la sala está esperando');
  ok(/^Espera \d+ segundos? para votar$/.test(antes.texto),
     `y el renglón lo dice y nada más: «${antes.texto}»`);
  ok(/Espera \d+ segundos? para votar/i.test(await texto()),
     'y está en la pantalla, no solo en el componente');

  // La espera no se pinta en otro sitio: un relleno que creciera en el botón o
  // la barra convertiría el duelo en dos barras de carga.
  const barrasDeCarga = await page.evaluate(() =>
    [...document.querySelectorAll('app-votacion button, app-votacion app-deslizador span')]
      .filter(el => /^\d+(\.\d+)?%$/.test(el.style.width)).length);
  ok(barrasDeCarga === 0, 'y ningún botón del duelo lleva un relleno en tanto por ciento');

  // La cuenta baja. Es lo único que exige que pase tiempo de verdad, así que se
  // espera por condición: hasta que el renglón diga otra cifra.
  await page.waitForFunction(t => {
    const c = window.ng.getComponent(document.querySelector('app-votacion'));
    return c.textoEspera() !== t;
  }, antes.texto, { timeout: 10_000 });
  const luego = await comp(page, (c) => c.textoEspera(), 'app-votacion');
  const cifra = (t) => Number((t.match(/\d+/) || [])[0]);
  ok(cifra(luego) < cifra(antes.texto),
     `un segundo después dice «${luego}», menos que los ${cifra(antes.texto)} de antes`);

  // Lo que oye quien no ve la pantalla: en una región viva, el renglón serían
  // treinta anuncios por duelo. La región es la de la sala: la banda del día,
  // arriba, tiene la suya. El renglón tampoco describe los botones de votar:
  // NVDA repite la descripción del control con el foco cada vez que cambia.
  const deVotar = () => descripcionDe(page.getByRole('button', { name: /Votar públicamente/i }).first());
  const describe = await deVotar();
  const escucha = await escucharLaRegion(page, 'app-votacion [role=status][aria-live]', '#espera-duelo');
  ok(escucha.cambiosVisible >= 2,
     `en dos segundos y medio el renglón visible cambia ${escucha.cambiosVisible} veces: la cuenta corre`);
  ok(escucha.cambiosVivo === 0,
     `y la región viva no se mueve ni una: ${escucha.cambiosVivo} anuncios mientras tanto`);
  ok(!await page.evaluate(() => document.querySelector('#espera-duelo')?.hasAttribute('aria-live')),
     'porque el renglón que cuenta NO es una región viva');
  ok(/espera treinta segundos/i.test(escucha.dice || ''),
     `lo que la región tiene puesto es el estado, sin cifra que cambie: «${escucha.dice}»`);
  ok(describe === escucha.dice && await deVotar() === describe,
     `y es lo que describe «Votar públicamente», que tampoco cambia con la cuenta: «${describe}»`);

  // Dónde quedan el renglón, la pista y la deslizante, en coordenadas de la
  // página: elegir lleva el foco a la barra, y eso puede desplazarla.
  const sitio = (sel) => page.evaluate((s) => {
    const r = document.querySelector(s)?.getBoundingClientRect();
    return r ? { arriba: Math.round(r.top + scrollY), alto: Math.round(r.height) } : null;
  }, sel);
  const renglonAntes = await sitio('#espera-duelo');
  const pista = await sitio('app-barra-confirmar [reposo]');

  // La barra bloqueada tampoco confirma con el teclado: `End` salta al final de
  // una vez, y burlaría un bloqueo que mirara solo el puntero.
  await page.getByRole('button', { name: /Votar públicamente/i }).first().click();
  const barra = page.getByRole('slider').first();
  await barra.waitFor({ state: 'visible' });
  // Elegido el lado durante la espera, la cuenta sigue a la vista, porque la
  // barra bloqueada no dice cuánto falta; y nada salta al elegir.
  const renglon = page.locator('#espera-duelo');
  ok(await renglon.evaluate((e) => e.checkVisibility() && !e.closest('.sr-only') && e.getBoundingClientRect().width > 1)
       && /^Espera \d+ segundos? para votar$/.test(await renglon.innerText()),
     `elegido el lado, la cuenta sigue a la vista: «${await renglon.innerText()}»`);
  const deslizante = await sitio('app-barra-confirmar [role=slider]');
  // Que estén las tres piezas: sin ellas, `undefined === undefined` daría por
  // buena la comparación.
  ok(!!renglonAntes && !!pista && !!deslizante && JSON.stringify(await sitio('#espera-duelo')) === JSON.stringify(renglonAntes)
       && deslizante.arriba === pista.arriba && deslizante.alto === pista.alto,
     `y en su sitio: el renglón no se mueve y la deslizante ocupa el de la pista (${JSON.stringify({ renglonAntes, pista, deslizante })})`);
  ok(await barra.getAttribute('aria-disabled') === 'true',
     'elegido el lado, la barra llega marcada como deshabilitada');
  ok(/espera de treinta segundos para votar/i.test(await barra.getAttribute('aria-valuetext') || '') && await descripcionDe(barra) === '',
     'y dice por qué a quien no la ve, una vez, en su valor, sin describirse con un gesto que no responde');
  // Sin la cifra que corre: el lector anunciaría el control enfocado cada
  // segundo. La cuenta va en el renglón visible.
  const nombreAntes = [await barra.getAttribute('aria-label'), await barra.getAttribute('aria-valuetext')];
  const cuentaAntes = cifra(await page.locator('#espera-duelo').innerText());
  const corrio = await hasta(page, (antes) =>
    Number((document.querySelector('#espera-duelo')?.textContent.match(/\d+/) || [])[0]) <= antes - 2, cuentaAntes);
  ok(corrio && JSON.stringify([await barra.getAttribute('aria-label'), await barra.getAttribute('aria-valuetext')]) === JSON.stringify(nombreAntes),
     `y su nombre y su valor no cambian mientras la cuenta visible corre dos segundos: «${nombreAntes[1]}»`);

  const votosAntes = await svc(page, (s) => s.actividadPropia().votosDados);
  await barra.focus();
  await barra.press('End');
  await ventana(page, 500, '«End» no emite el voto mientras la espera corre');
  ok(await svc(page, (s) => s.actividadPropia().votosDados) === votosAntes,
     'y «End» no emite el voto mientras la espera corre');

  // Cumplida la espera, el renglón calla: la barra desbloqueada ya lo dice, y un
  // rótulo sería ruido cuando toca leer dos contribuciones. Su sitio queda,
  // para que la deslizante no se mueva bajo el dedo justo cuando se puede usar.
  const esperandoEs = (valor) => hasta(page, (v) =>
    window.ng.getComponent(document.querySelector('app-votacion'))?.esperando() === v, valor);
  await atrasarDuelo(page);
  await esperandoEs(false);
  ok(await page.evaluate(() =>
       !window.ng.getComponent(document.querySelector('app-votacion')).esperando()),
     'cumplida, la sala deja de esperar');
  ok(!/Espera \d+ segundos? para votar/i.test(await texto()), 'y el renglón se vacía');
  const deslizanteLuego = await sitio('app-barra-confirmar [role=slider]');
  ok(!!deslizanteLuego && !!deslizante && deslizanteLuego.arriba === deslizante.arriba,
     `sin mover la deslizante: sigue en ${deslizanteLuego?.arriba} px, donde estaba (${deslizante?.arriba})`);
  // Ningún rótulo visible lo releva. Se mide la anchura pintada: `innerText`
  // también lee el anuncio `sr-only`, que sí dice «ya puedes».
  const dondeSeDice = await page.evaluate(() =>
    [...document.querySelectorAll('app-votacion *')]
      .filter(el => /ya puedes emitir tu voto/i.test(el.textContent || '')
                 && !el.querySelector('*'))
      .map(el => Math.round(el.getBoundingClientRect().width)));
  ok(dondeSeDice.length > 0, 'la frase «ya puedes emitir tu voto» existe en la sala');
  ok(dondeSeDice.every(ancho => ancho <= 1),
     `pero no pintada: donde está mide ${dondeSeDice.join(' y ')} px de ancho`);

  // A quien no ve, la sala se lo dice: el color de la barra no se oye, ni que
  // se destapan las firmas. Es el segundo y último anuncio del duelo.
  const destape = await page.evaluate(() => ({ dice: document.querySelector('app-votacion [role=status][aria-live]')?.textContent.trim() ?? '',
    tarjetas: [...document.querySelectorAll('[data-duelo]')].map((t) => [t.querySelector('[data-numero] :last-child').textContent.trim(), t.querySelector('[data-firma] .firma').textContent.trim()]) }));
  const [una, otra] = destape.tarjetas;
  ok(!!una[1] && destape.dice === `Ya puedes emitir tu voto. Firmas destapadas: la ${una[0]} es de ${una[1]} y la ${otra[0]}, de ${otra[1]}.`,
     `y es la región viva quien lo dice, una vez, con las dos firmas que se destapan: «${destape.dice}»`);
  ok(await page.getByRole('slider').first().getAttribute('aria-disabled') === null,
     'la barra ya no está deshabilitada');

  await page.getByRole('slider').first().press('End');
  await hastaQueElServicio(page, (s, n) => s.actividadPropia().votosDados === n, votosAntes + 1);
  ok(await svc(page, (s) => s.actividadPropia().votosDados) === votosAntes + 1,
     'y ahora la misma tecla sí emite el voto');

  // La espera es por duelo, no por sesión.
  await esperandoEs(true);
  ok(await comp(page, (c) => c.esperando(), 'app-votacion'),
     'el duelo siguiente vuelve a esperar: es por duelo, no una vez por sesión');

  await page.close();
}

// ---------------------------------------------------------------------------
// Y las firmas llegan a la vez que la barra. Las da el servicio con su latido,
// uno por segundo: si la sala no lo pusiera en hora, las tarjetas seguirían sin
// ellas con la barra ya abierta. Con el reloj falso parado, para que no cuente
// lo que tarde la máquina.
console.log('\n— Al cumplirse la espera, las firmas llegan a la vez que la barra —');
{
  const page = await ir('Participante', 'Votación', null, { reloj: true });
  await activarCuenta(page);
  await page.goto(URL + '/#/votar'); await quieto(page);
  await page.clock.pauseAt(await page.evaluate(() => Date.now()) + 10_000);
  const mira = () => svc(page, (s) => {
    const sala = window.ng.getComponent(document.querySelector('app-votacion')), [a, b] = sala.pareja();
    return { corridos: Date.now() - s.propuestoEl(a.id, b.id), esperando: sala.esperando(),
             pies: [...document.querySelectorAll('[data-firma]')].map((p) => p.textContent.replace(/\s+/g, ' ').trim()),
             dice: document.querySelector('#anuncio-de-la-espera').textContent.trim() };
  });
  await page.clock.runFor(ESPERA_VOTO_MS - (await mira()).corridos - 10);
  const antes = await mira();
  await page.clock.runFor(40);
  const luego = await mira();
  ok(antes.esperando && antes.pies.join('|') === Array(2).fill('Firma: oculta hasta que pase la espera').join('|'),
     `a ${antes.corridos} ms, las dos siguen tapadas («${antes.pies.join('», «')}»)`);
  ok(!luego.esperando && luego.pies.length === 2 && luego.pies.every((p) => /^Firma: \S/.test(p) && !/oculta/.test(p))
     && luego.dice.startsWith('Ya puedes emitir tu voto. Firmas destapadas:'),
     `y a ${luego.corridos} ms, con la barra abierta, están las dos y se anuncian («${luego.pies.join('», «')}»)`);
  await page.close();
}

// ---------------------------------------------------------------------------
// La sala abierta antes de la Votación: al abrirse la fase (a las 12:00 o con la
// banda del día) el duelo llega sin salir y volver a entrar; si no, la sala se
// queda en el indicador de carga.
console.log('\n— Con la sala abierta, el duelo llega cuando se abre la Votación —');
{
  const page = await ir('Participante', 'Publicación');
  if (!await activarCuenta(page)) await svc(page, (s) => s.activarConCodigo('123456') === 'ok');
  await page.goto(URL + '/#/votar'); await quieto(page);
  const propuestas = () => svc(page, (s) => s.comicio(s.comicioActivo()).libro
    .filter(l => l.votante === s.miNombre() && l.tipo === 'emparejamiento').length);
  const antes = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
  ok(/la votación aún no se ha abierto/i.test(antes), 'en la Publicación, la sala anuncia cuándo se abre la Votación');
  const sinPropuesta = await propuestas();

  await page.getByRole('button', { name: /hasta que cambie la fase$/ }).click();
  await asentado(page, 1500);
  ok(await svc(page, (s) => s.fase()) === 'Votación', 'la banda del día abre la Votación sin salir de la sala');
  ok(await page.locator('[data-duelo]').count() === 2, 'y la sala sirve el duelo, sin volver a entrar');
  ok(sinPropuesta === 0 && await propuestas() === 1,
     'con una sola propuesta en el libro: el duelo se pide una vez');

  // Y si la Votación se cierra con el foco en la barra, que se va con la sala,
  // pasa al cartel. El día lo mueve el servicio: pulsada la banda, el foco se
  // quedaría en su botón.
  await page.getByRole('button', { name: /^Votar públicamente/ }).first().click();
  await page.getByRole('slider').waitFor(); await asentado(page, 400);
  const conElFoco = () => page.evaluate(() => {
    const e = document.activeElement;
    return `${e?.getAttribute('role') ?? e?.tagName} ${e?.textContent.replace(/\s+/g, ' ').trim().slice(0, 40)}`;
  });
  const enLaBarra = await conElFoco();
  await svc(page, (s) => s.viajarDias(s.diasDeFase())); await asentado(page, 500);
  const alCerrarse = await conElFoco();
  ok(enLaBarra.startsWith('slider ') && alCerrarse === 'H2 La votación se cerró',
     `cerrada con el foco en la barra, el foco pasa al cartel que lo dice («${alCerrarse}»)`);
  await page.close();
}

// ---------------------------------------------------------------------------
// En los últimos treinta segundos la sala ya no sirve otro duelo
// (`cabeUnDuelo`): ni «Ahora», ni el perfil, ni la ayuda ofrecen seguir votando,
// y el aviso del voto no promete otra pareja. Con un duelo pendiente sí, que se
// devuelve aunque cierre. El reloj se falsea dentro de una sola llamada, como en
// `cerrojos`; las pantallas leen la hora del latido.
console.log('\n— En el último medio minuto, nadie ofrece otra pareja que la sala ya no sirve —');
{
  const page = await enLaSala();
  await page.goto(URL + '/#/panel'); await quieto(page);
  const d = await svc(page, (s, atrasar) => {
    const cierre = Date.parse(s.calendarioDe(s.comicioActivo()).limites[4]);
    const falta = cierre - 7000, real = Date.now;
    const inicio = window.ng.getComponent(document.querySelector('app-inicio-participacion'));
    const mira = () => ({ sirve: s.dueloQueServir(), acto: s.actoPendiente(), sala: s.salaDeLaFase(),
                          ahora: inicio.ahora().texto, ofrece: !!inicio.ahora().acto, modo: [s.queOfreceElModo(), s.contribucionesVivas()] });
    s._latido.set(falta);
    // Entrar sirvió un duelo, que sigue pendiente: ese sí se ofrece.
    const conPendiente = mira();
    // Su espera se cumple atrasando cuándo se sirvió, y el libro queda ese
    // tiempo por delante del reloj real, y el reloj del comicio con él: a 7 s
    // de su cierre, el real va ese tiempo antes.
    atrasar(s);
    const t = real();
    s._latido.set(t);
    const antes = falta - (s.instanteDe(s.comicioActivo()) - t);
    s._latido.set(antes);
    const par = s.proponerComparacion();
    Date.now = () => antes;
    let voto, otro;
    try { voto = s.votar(par[0].id, par[1].id) === 'ok'; otro = s.proponerComparacion(); } finally { Date.now = real; }
    const sinPendiente = mira();
    s._latido.set(real());
    return { conPendiente, sinPendiente, voto, otro, quedan: s.comparacionesPorJuzgar() };
  });
  // Lo que el modo ofrece, como lo dice su botón (`invitacionAlModo`).
  for (const m of [d.conPendiente, d.sinPendiente]) m.modo = invitacionAlModo(...m.modo);
  ok(d.conPendiente.sirve && d.conPendiente.acto === 'juzgar' && d.conPendiente.sala === 'votar' && d.conPendiente.ofrece,
     'a 7 s del cierre, con un duelo pendiente, el Inicio lo sigue ofreciendo: la sala lo devuelve');
  ok(d.voto && d.otro === null && d.quedan > 0, `votado, la sala ya no sirve otro, aunque queden ${d.quedan} por juzgar`);
  ok(!d.sinPendiente.sirve && d.sinPendiente.acto === null && d.sinPendiente.sala === null && !d.sinPendiente.ofrece
     && /la sala ya no sirve más/.test(d.sinPendiente.ahora) && !/Te quedan/.test(d.sinPendiente.ahora),
     `y el Inicio no lo promete: «${d.sinPendiente.ahora}»`);
  // Ni la descripción del cambio de modo de un cargo, que dice lo que su «Ahora».
  ok(d.conPendiente.modo === 'Como miembro de la casa, también puedes votar.'
     && /^La sala de votación ya no sirve más duelos/.test(d.sinPendiente.modo),
     `ni el modo participación: «${d.sinPendiente.modo}»`);
  await page.close();
}
{
  // Y el aviso del voto, que escribe la sala al confirmar: se vota desde ella,
  // con su `confirmarVoto`, y no con `votar`, que no avisa de nada.
  const page = await enLaSala();
  const d = await svc(page, (s, atrasar) => {
    const sala = window.ng.getComponent(document.querySelector('app-votacion'));
    const cierre = Date.parse(s.calendarioDe(s.comicioActivo()).limites[4]);
    const falta = cierre - 7000, real = Date.now;
    const servido = !!sala.pareja();
    // Como arriba: atrasada la espera, el reloj real va antes que el del comicio.
    atrasar(s);
    const t = real();
    s._latido.set(t);
    const antes = falta - (s.instanteDe(s.comicioActivo()) - t);
    s._latido.set(antes);
    sala.elegida.set('A');
    Date.now = () => antes;
    let aviso, otra;
    try { sala.confirmarVoto(); aviso = sala.aviso.texto(); otra = !!sala.pareja(); }
    finally { Date.now = real; s._latido.set(real()); }
    return { servido, aviso, otra };
  });
  ok(d.servido && /^Voto registrado: \d+ de \d+\.$/.test(d.aviso) && !d.otra,
     `votado desde la sala a 7 s del cierre, su aviso no promete otra pareja, ni sale ninguna: «${d.aviso}»`);
  await page.close();
}
{
  // Y si la votación se cierra entre el último latido y la barra, el aviso dice
  // que ese voto no se ha emitido: se confirma medio segundo después del
  // cierre.
  const page = await enLaSala();
  const d = await svc(page, (s, atrasar) => {
    const sala = window.ng.getComponent(document.querySelector('app-votacion'));
    const cierre = Date.parse(s.calendarioDe(s.comicioActivo()).limites[4]), real = Date.now;
    atrasar(s);
    sala.elegida.set('A');
    const abierta = s.fase() === 'Votación';
    Date.now = () => cierre + 500;
    try { sala.confirmarVoto(); return { abierta, fase: s.fase(), votos: s.actividadPropia().votosDados, aviso: sala.aviso.texto() }; }
    finally { Date.now = real; }
  });
  ok(d.abierta && d.fase === 'Clasificación' && d.votos === 0
     && d.aviso === 'Tu voto no se ha emitido: la votación se cerró antes de que lo confirmaras.',
     `confirmado justo después del cierre, no entra ningún voto, y la sala lo dice: «${d.aviso}»`);
  await page.close();
}
{
  // Y si vuelve a caber un duelo (el día de la DEMO llevado atrás, aquí el
  // latido devuelto a la hora real), la sala lo pide: no se queda en «Buscando
  // el siguiente duelo…» sin buscarlo. Se vota con la hora real, y es la
  // pareja siguiente la que se pide a 7 s del cierre: con un voto anotado a esa
  // hora no volvería a caber ninguna, porque el libro no retrocede.
  const page = await enLaSala();
  const d = await svc(page, (s, atrasar) => {
    const sala = window.ng.getComponent(document.querySelector('app-votacion'));
    const cierre = Date.parse(s.calendarioDe(s.comicioActivo()).limites[4]);
    const falta = cierre - 7000, real = Date.now;
    atrasar(s);
    const t = real();
    s._latido.set(t);
    const antes = falta - (s.instanteDe(s.comicioActivo()) - t);
    s._latido.set(antes);
    sala.elegida.set('A');
    let lecturas = 0;
    Date.now = () => (lecturas++ === 0 ? t : antes);
    let sinPareja, sirve;
    try { sala.confirmarVoto(); sinPareja = !sala.pareja(); sirve = s.dueloQueServir(); }
    finally { Date.now = real; }
    s._latido.set(real());
    return { sinPareja, sirve };
  });
  ok(d.sinPareja && !d.sirve, 'si tras votar quedan 7 s hasta el cierre, la sala se queda sin pareja y ya no sirve más');
  await asentado(page, 400);
  const tras = await svc(page, (s) => ({ sirve: s.dueloQueServir(),
    pareja: !!window.ng.getComponent(document.querySelector('app-votacion')).pareja() }));
  const texto = await page.locator('main').innerText();
  ok(tras.sirve && tras.pareja && !/Buscando el siguiente duelo/.test(texto),
     `y cuando vuelve a caber un duelo, lo pide en vez de quedarse buscando (${JSON.stringify(tras)})`);
  await page.close();
}
{
  // Y sin activar, la sala no da entonces la tarjeta que promete votar: activar
  // ya no le serviría ningún duelo.
  const page = await ir('Participante', 'Votación');
  await page.goto(URL + '/#/votar'); await quieto(page);
  const d = await svc(page, (s) => {
    const sala = window.ng.getComponent(document.querySelector('app-votacion'));
    const cierre = Date.parse(s.calendarioDe(s.comicioActivo()).limites[4]);
    const antes = sala.vista();
    s._latido.set(cierre - 20_000);
    const tarde = { vista: sala.vista(), sirve: s.dueloQueServir() };
    s._latido.set(Date.now());
    return { estado: s.estadoDeLaCuenta(s.miNombre()).estado, antes, tarde };
  });
  ok(d.estado === 'CODIGO_EMITIDO' && d.antes === 'sin-verificar', 'sin activar, la sala de votación da su tarjeta para votar');
  ok(!d.tarde.sirve && d.tarde.vista !== 'sin-verificar',
     `y a veinte segundos del cierre ya no: la sala dice que no sirve más duelos (vista «${d.tarde.vista}»)`);
  await page.close();
}

await fin();
