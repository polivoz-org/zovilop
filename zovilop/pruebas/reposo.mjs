// Entre abrir la sala de publicación y firmar pasan al menos cinco minutos. Cada cual
// firma una sola contribución, con su nombre, y ha de pensarla antes.
//
// Hermana de `espera`: `reglas` vigila la cuenta sin navegador, y aquí se
// comprueba que la puerta está en el servicio y no en la barra. Esta espera se
// mide desde un dato propio, que podría perderse al recargar, reiniciarse al
// volver o quedarse en el componente; la recarga no cuenta como entrada.
import { URL, svc, hastaQueElServicio, atrasarFirma, abrirNavegador, quieto, asentado, activarCuenta, escucharLaRegion, comp, firmaHecha, laEsperaNoSeMueve, descripcionDe } from './comun.mjs';
import { ESPERA_FIRMA_MS } from '../src/services/reglas.ts';
import { invitacionAlModo } from '../src/components/ui/avisos.ts';

const { ok, ir, fin } = await abrirNavegador({ width: 1400, height: 1400 });

// Quien aún no ha firmado nada: el verbo de su sala es «firmar».
const enLaSala = async () => {
  const page = await ir('Participante', 'Publicación');
  await activarCuenta(page);
  await page.goto(URL + '/#/publicar'); await quieto(page);
  return page;
};

// Lo que queda y la hora de apertura que apunta la sala, leídos a la vez y con
// la hora de la lectura. Que una entrada da los cinco minutos enteros se mira
// así: la apertura es de esa entrada, y lo que queda es la espera menos lo
// corrido desde ella. Si se mirara como «más de 299 s», el segundo de margen se
// lo comería lo que tarda la comprobación en leerlo con la máquina cargada.
const elReloj = (page) => svc(page, (s) => {
  const ahora = Date.now();
  return { abierta: s.salaDeFirmaAbiertaEn(), ahora, restante: s.esperaDeFirmaRestanteMs(ahora) };
});
const horaDeLaPagina = (page) => page.evaluate(() => Date.now());
const enteraDesde = (r, entrada) => r.abierta !== null && r.abierta >= entrada
  && r.restante === ESPERA_FIRMA_MS - (r.ahora - r.abierta);
const corrido = (r) => `${Math.round(r.restante / 1000)} s por delante, ${r.ahora - r.abierta} ms corridos desde la apertura`;

const escribir = async (page, texto) => {
  await page.getByRole('textbox', { name: 'Tu contribución' }).fill(texto);
  await page.getByRole('textbox', { name: 'Tu firma' })
    .fill(await svc(page, (s) => s.miNombre()));
  await asentado(page, 300);
};

// ---------------------------------------------------------------------------
console.log('\n— El servicio niega la firma prematura, aunque se le pida a mano —');
{
  const page = await enLaSala();

  const d = await svc(page, (s) => {
    const antes = s._contribucionesNumeradas().length;
    const admitido = s.publicar('Una contribución escrita y firmada de un tirón, sin releerla.') === 'ok';
    return {
      restante: s.esperaDeFirmaRestanteMs(),
      admitido,
      antes, despues: s._contribucionesNumeradas().length,
      mias: s._contribucionesNumeradas().filter(p => p.propia).length,
      publicadas: s.actividadPropia().firmadas
    };
  });

  ok(ESPERA_FIRMA_MS === 300_000, `la espera del reglamento son ${ESPERA_FIRMA_MS} ms`);
  ok(d.restante > 290_000, `y al entrar falta casi entera: ${Math.round(d.restante / 1000)} s`);
  ok(d.admitido === false, 'firmar en el acto lo niega el servicio, no la pantalla');
  ok(d.despues === d.antes, `la lista no se mueve (${d.antes} contribuciones)`);
  ok(d.mias === 0 && d.publicadas === 0, 'no queda ninguna contribución suya, ni en el recuento');

  // Llamar sin haber pasado por la sala: si la espera colgara de haber entrado,
  // quien no entra no esperaría, y la regla viviría solo en la pantalla.
  const e = await svc(page, (s) => {
    s.enComicio(s.comicioActivo(), _c => ({ ..._c, salasDeFirma: {} }));
    const primera = s.publicar('Una contribución por la puerta de atrás.') === 'ok';
    const abierta = Object.keys(s.comicio(s.comicioActivo()).salasDeFirma).length;
    const segunda = s.publicar('Y otra, por si la primera abrió la puerta.') === 'ok';
    return { primera, segunda, abierta, restante: s.esperaDeFirmaRestanteMs() };
  });
  ok(e.primera === false && e.segunda === false,
     'sin haber pasado por la sala tampoco se firma: la llamada abre el reloj y espera');
  ok(e.abierta === 1, 'y la sala queda abierta, con su hora, para quien llegó por ahí');
  ok(e.restante > 290_000, `que es la espera entera: ${Math.round(e.restante / 1000)} s`);

  // Con la espera ya cumplida, la misma firma se admite: si no, un
  // `publicar` que devolviera siempre false pasaría igual.
  const f = await svc(page, (s, atrasarDuelo, atrasarSala) => {
    const movida = atrasarSala(s);
    const admitido = s.publicar('Una contribución releída antes de firmarla.') === 'ok';
    return { movida, admitido, mias: s._contribucionesNumeradas().filter(p => p.propia).length,
             publicadas: s.actividadPropia().firmadas };
  });
  ok(f.movida === true, 'se atrasa la hora de apertura hasta cumplir los cinco minutos');
  ok(f.admitido === true, 'y entonces la misma firma se admite');
  ok(f.mias === 1 && f.publicadas === 1, 'y ahora sí queda su contribución, y cuenta');

  // Y la firma siguiente, con la espera puesta a cero donde estaría si fuera
  // configurable.
  console.log('\n— Y no la mueve nadie: ni el Propietario ni el Anfitrión —');
  for (const [si, dicho] of await laEsperaNoSeMueve(page, {
    constante: ESPERA_FIRMA_MS, palabras: /espera|demora|retardo|minutos|reflexion/i, reconoce: 'esperaFirmaMs',
    enElMarco: 'esperaFirmaMs', enElComicio: ['esperaFirmaMs', 'minutosDeReflexion'],
    intentar: (s) => s.publicar('Una contribución con la espera puesta a cero.') === 'ok',
    ms: 300_000, dicha: 'los cinco minutos'
  })) ok(si, dicho);
  await page.close();
}

// ---------------------------------------------------------------------------
console.log('\n— El renglón cuenta la espera, y la barra no confirma mientras corre —');
{
  const page = await enLaSala();
  const texto = () => page.locator('main').innerText();

  const antes = await comp(page, (c) => {
    return { texto: c.textoEspera(), esperando: c.esperando(), publicada: c.firmada,
             boton: document.querySelector('button[data-acto="firmar"]')?.textContent.trim() };
  }, 'app-publicacion');
  ok(antes.esperando, 'nada más entrar en la sala, está esperando');
  ok(!antes.publicada && antes.boton === 'Firmar públicamente',
     'y el acto que espera es firmar, el verbo de su botón, «Firmar públicamente», porque aún no hay contribución');
  ok(/^Espera \d+ minutos? (y \d+ segundos? )?para firmar$/.test(antes.texto),
     `el renglón lo dice y nada más: «${antes.texto}»`);
  ok(/Espera \d+ minutos?.*para firmar/i.test(await texto()),
     'y está en la pantalla, no solo en el componente');

  // En minutos: en segundos, quien espera no ve de una vez si son cuatro o
  // veinte.
  ok(!/Espera \d{2,} segundos para firmar/i.test(await texto()),
     'y no en segundos pelados, que a esta escala no se leen de un vistazo');

  // La cuenta baja. Es lo único que exige tiempo de verdad (atrasar la sala
  // mediría otra cosa): se espera por condición, no por reloj.
  await page.waitForFunction(t => {
    const c = window.ng.getComponent(document.querySelector('app-publicacion'));
    return c.textoEspera() !== t;
  }, antes.texto, { timeout: 10_000 });
  const luego = await comp(page, (c) => c.textoEspera(), 'app-publicacion');
  const segundosDe = (t) => {
    const m = (t.match(/(\d+)\s+minutos?/) || [])[1] || 0;
    const s = (t.match(/(\d+)\s+segundos?/) || [])[1] || 0;
    return Number(m) * 60 + Number(s);
  };
  ok(segundosDe(luego) < segundosDe(antes.texto),
     `un segundo después dice «${luego}», menos que «${antes.texto}»`);

  // Lo que oye quien no ve la pantalla: en una región viva, el renglón daría un
  // anuncio por segundo. Y en la descripción del botón, otro: NVDA vuelve a
  // decir la del control con el foco cada vez que cambia.
  const deFirmar = () => descripcionDe(page.locator('button[data-acto="firmar"]'));
  const describe = await deFirmar();
  const escucha = await escucharLaRegion(page, 'app-publicacion [role=status][aria-live]', '#espera-firma');
  ok(escucha.cambiosVisible >= 2,
     `en dos segundos y medio el renglón visible cambia ${escucha.cambiosVisible} veces: la cuenta corre`);
  // Cada cifra, en su nodo, como en la sala de votación (`eleccion`): en la
  // página que traduce el navegador, cada segundo se traducen solo ellas.
  const trozos = await page.evaluate(() => [...document.querySelector('#espera-firma').childNodes].filter((n) => n.nodeType === 3).map((n) => n.data));
  ok(trozos.length >= 3 && trozos.every((t, i) => /^\d+$/.test(t) === (i % 2 === 1)), `  y sus cifras van aparte de sus palabras (${trozos.join('|')})`);
  ok(escucha.cambiosVivo === 0,
     `y la región viva no se mueve ni una: ${escucha.cambiosVivo} anuncios mientras tanto`);
  ok(!await page.evaluate(() => document.querySelector('#espera-firma')?.hasAttribute('aria-live')),
     'porque el renglón que cuenta NO es una región viva');
  ok(/cinco minutos de espera/i.test(escucha.dice || '') && !/\d/.test(escucha.dice || ''),
     `lo que la región tiene puesto es la regla, sin cifra que cambie: «${escucha.dice}»`);
  ok(!!escucha.dice && describe.startsWith(escucha.dice) && await deFirmar() === describe,
     `y por ella empieza la descripción de «Firmar públicamente», que tampoco cambia con la cuenta: «${describe}»`);

  // La barra bloqueada no confirma ni con el teclado. `End` salta al final de una
  // vez: es la tecla que se saltaría la espera si el bloqueo mirara solo el
  // puntero.
  await escribir(page, 'Propongo que las actas del comicio se publiquen el mismo día en que se firman.');
  await page.getByRole('button', { name: 'Firmar públicamente', exact: true }).click();
  const barra = page.getByRole('slider').first();
  await barra.waitFor({ state: 'visible' });
  ok(await barra.getAttribute('aria-disabled') === 'true',
     'abierta la barra, llega marcada como deshabilitada');
  // Con el motivo fijo, sin la cuenta que corre: el lector anunciaría la barra
  // enfocada cada segundo (como en `espera`).
  ok(/espera de cinco minutos para firmar/i.test(await barra.getAttribute('aria-valuetext') || '')
     && !/espera|pulsa y vuelve a pulsar/i.test(await descripcionDe(barra)),
     'y dice por qué a quien no la ve, una vez, en su valor, sin describirse con un gesto que no responde');

  await barra.focus();
  await barra.press('End');
  await asentado(page, 500);
  ok(await svc(page, (s) => s._contribucionesNumeradas().filter(p => p.propia).length) === 0,
     'y «End» no firma nada mientras la espera corre');

  // Cumplida la espera, el renglón desaparece: la barra recupera su color.
  await atrasarFirma(page);
  await asentado(page, 400);
  ok(await page.evaluate(() =>
       !window.ng.getComponent(document.querySelector('app-publicacion')).esperando()),
     'cumplida, la sala deja de esperar');
  ok(!/Espera \d+ minutos?.*para firmar/i.test(await texto()), 'y el renglón desaparece');
  // Ningún rótulo visible lo releva. Se mide por la anchura pintada: el anuncio
  // para lectores de pantalla dice «ya puedes», e `innerText` lo incluye aunque
  // mida un píxel.
  const dondeSeDice = await page.evaluate(() =>
    [...document.querySelectorAll('app-publicacion *')]
      .filter(el => /ya puedes firmar/i.test(el.textContent || '') && !el.querySelector('*'))
      .map(el => Math.round(el.getBoundingClientRect().width)));
  ok(dondeSeDice.length > 0, 'la frase «ya puedes firmar» existe en la sala');
  ok(dondeSeDice.every(ancho => ancho <= 1),
     `pero no pintada: donde está mide ${dondeSeDice.join(' y ')} px de ancho`);
  ok(await page.getByRole('slider').first().getAttribute('aria-disabled') === null,
     'la barra ya no está deshabilitada');

  await page.getByRole('slider').first().press('End');
  await firmaHecha(page);
  ok(await svc(page, (s) => s._contribucionesNumeradas().filter(p => p.propia).length) === 1,
     'y ahora la misma tecla sí firma la contribución');

  await page.close();
}

// ---------------------------------------------------------------------------
console.log('\n— El reloj arranca en cada entrada, y una recarga no es una entrada —');
{
  const page = await enLaSala();

  const inicial = await svc(page, (s) => s.comicio(s.comicioActivo()).salasDeFirma);
  const claves = Object.keys(inicial);
  ok(claves.length === 1, 'entrar en la sala abre un reloj, y uno solo');
  ok(claves[0] === await svc(page, (s) => s.miNombre()), `en su comicio, a nombre de quien entra: «${claves[0]}»`);

  // Salir deja el reloj donde estaba y marca la sala como cerrada: la visita
  // siguiente es una entrada.
  await page.goto(URL + '/#/panel'); await quieto(page);
  const fuera = await svc(page, (s) => ({ salas: s.comicio(s.comicioActivo()).salasDeFirma, montada: s._salaDeFirmaMontada() }));
  ok(JSON.stringify(fuera.salas) === JSON.stringify(inicial), 'salir a Inicio no toca el reloj');
  ok(fuera.montada === false, 'pero la sala consta como cerrada');

  const alVolverEntra = await horaDeLaPagina(page);
  await page.goto(URL + '/#/publicar'); await quieto(page);
  const alVolver = await elReloj(page);
  ok(alVolver.abierta > inicial[claves[0]],
     'y volver a entrar arranca un reloj NUEVO: la espera es por visita, no una vez por sesión');
  ok(enteraDesde(alVolver, alVolverEntra),
     `con los cinco minutos otra vez por delante, desde esta entrada (${corrido(alVolver)})`);

  // Recargar no es entrar: sigue la cuenta que ya corría. Ni se reinicia (F5 no
  // castiga) ni se salta (F5 no libera).
  await hastaQueElServicio(page, (s, a) => s.esperaDeFirmaRestanteMs() < a - 500, alVolver.restante);
  const antesDeRecargar = await svc(page, (s) => s.esperaDeFirmaRestanteMs());
  await page.reload(); await quieto(page);
  const alRecargar = await svc(page, (s) => ({
    abierta: Object.values(s.comicio(s.comicioActivo()).salasDeFirma)[0],
    montada: s._salaDeFirmaMontada(), restante: s.esperaDeFirmaRestanteMs()
  }));
  ok(alRecargar.abierta === alVolver.abierta,
     'recargar conserva la hora de apertura, al milisegundo: no es una entrada');
  ok(alRecargar.restante <= antesDeRecargar,
     `y la cuenta sigue bajando por donde iba: ${Math.round(antesDeRecargar / 1000)} s antes, ${Math.round(alRecargar.restante / 1000)} s después`);
  ok(alRecargar.montada === true, 'y la sala sigue constando abierta, que es lo que lo distingue');

  // Recargar otra pantalla y entrar después: para el navegador fue una recarga.
  // Por eso la marca dice qué sala había en pantalla, no cómo llegó la página.
  await page.goto(URL + '/#/panel'); await quieto(page);
  await page.reload(); await quieto(page);
  const trasRecargarEntra = await horaDeLaPagina(page);
  await page.goto(URL + '/#/publicar'); await quieto(page);
  const trasRecargarFuera = await elReloj(page);
  ok(trasRecargarFuera.abierta > alRecargar.abierta,
     'recargar el Inicio y entrar después sí es una entrada: reloj nuevo');
  ok(enteraDesde(trasRecargarFuera, trasRecargarEntra),
     `y cinco minutos enteros desde esa entrada, no el resto del anterior (${corrido(trasRecargarFuera)})`);

  // Y una carga entera que arranca en otra pantalla sin la salida que borra la
  // marca: la marca se guardó puesta, pero no es una recarga de la sala.
  await atrasarFirma(page, 600);
  const conLaSala = await svc(page, (s) => ({ montada: s._salaDeFirmaMontada(), restante: s.esperaDeFirmaRestanteMs() }));
  await page.goto(URL + '/?otra#/panel'); await quieto(page);
  const enOtra = await svc(page, (s) => s._salaDeFirmaMontada());
  const trasCargarEntra = await horaDeLaPagina(page);
  await page.goto(URL + '/?otra#/publicar'); await quieto(page);
  const trasCargarFuera = await elReloj(page);
  ok(conLaSala.montada && conLaSala.restante === 0 && enOtra === false,
     'cargar otra pantalla desde la sala, con la espera ya cumplida, la deja atrás: no consta montada');
  ok(trasCargarFuera.abierta > trasRecargarFuera.abierta && enteraDesde(trasCargarFuera, trasCargarEntra),
     `y entrar después es una entrada, con sus cinco minutos (${corrido(trasCargarFuera)}), no la espera cumplida`);

  await page.close();
}

// ---------------------------------------------------------------------------
// Lo mismo con el día movido. Al recargar, el servicio repone el día guardado:
// lo mueve por el camino de siempre, pero no el instante del comicio, y la
// espera que ya corría sigue. Solo el viaje y la vuelta, que lo mueven a la
// vista de quien firma, rearman la sala (`cerrojos`). Que la medianoche tampoco
// la rearma lo prueba la unitaria de la fachada.
console.log('\n— Con el día movido, recargar tampoco es entrar —');
{
  const page = await enLaSala();
  // Atrás y no adelante: con contribuciones firmadas, el comicio no baja de su
  // Publicación, y adelante podría cerrarla.
  const viaje = await svc(page, (s) => {
    const antes = s.salaDeFirmaAbiertaEn();
    s.viajarDias(-1);
    return { antes, abierta: s.salaDeFirmaAbiertaEn(), fijado: s.diaFijado(), fase: s.fase() };
  });
  ok(viaje.fijado && viaje.fase === 'Publicación' && viaje.abierta !== null && viaje.abierta >= viaje.antes,
     `un día atrás, la sala sigue en la Publicación y el viaje la rearma (${JSON.stringify(viaje)})`);
  await hastaQueElServicio(page, (s, a) => Date.now() > a, viaje.abierta);
  await page.reload(); await quieto(page);
  const recargada = await svc(page, (s) => ({ abierta: s.salaDeFirmaAbiertaEn(), fijado: s.diaFijado(),
                                             montada: s._salaDeFirmaMontada() }));
  ok(recargada.fijado && recargada.montada && recargada.abierta === viaje.abierta,
     `recargar con el día movido repone el día y conserva la hora de apertura (${JSON.stringify(recargada)})`);
  await page.close();
}

// ---------------------------------------------------------------------------
console.log('\n— Firmar rearma el reloj, y retirar también —');
{
  const page = await enLaSala();
  await atrasarFirma(page);
  await escribir(page, 'Propongo que el orden del día se publique con una semana de antelación.');
  await page.getByRole('button', { name: 'Firmar públicamente', exact: true }).click();
  await page.getByRole('slider').first().press('End');
  await firmaHecha(page);

  const trasFirmar = await comp(page, (c) => {
    return { esperando: c.esperando(), texto: c.textoEspera(),
             mias: c.servicio._contribucionesNumeradas().filter(p => p.propia).length };
  }, 'app-publicacion');
  ok(trasFirmar.mias === 1, 'la contribución queda firmada');
  ok(trasFirmar.esperando, 'y el reloj vuelve a empezar: la edición siguiente espera como esperó la firma');
  // El botón pasa a «Firmar públicamente los cambios», y el renglón sigue
  // diciendo su verbo: con «para firmar los cambios», la cuenta se partiría en
  // dos a 390 px.
  await page.locator('app-publicacion [data-acuse]').waitFor();
  const botonTrasFirmar = await page.locator('button[data-acto="firmar"]').innerText();
  ok(botonTrasFirmar.trim() === 'Firmar públicamente los cambios' && /^Espera \d+ minutos? (y \d+ segundos? )?para firmar$/.test(trasFirmar.texto),
     `y el renglón dice el verbo de su botón, «${botonTrasFirmar.trim()}»: «${trasFirmar.texto}»`);

  // Recién firmada, sin cambios que firmar, el renglón no se dice: junto al acuse
  // parecería la causa del botón apagado. Vuelve, con su verbo, en cuanto se
  // cambia el texto.
  const espera = () => page.evaluate(() => ({
    renglon: document.querySelector('#espera-firma')?.textContent.trim(),
    atajo: document.querySelector('[data-saltar-espera]')?.closest('p')?.textContent.replace(/\s+/g, ' ').trim() ?? null,
    anuncio: document.querySelector('app-publicacion app-barra-confirmar + [role=status]')?.textContent.trim()
  }));
  // Con el acuse ya pintado: la sala sabe que está firmada antes de que la
  // pantalla lo diga, y leída antes, la región conserva el anuncio anterior.
  await page.locator('app-publicacion [data-acuse]').waitFor();
  const callada = await espera();
  ok(callada.renglon === '' && callada.atajo === null && callada.anuncio === '',
     `recién firmada, ni renglón, ni atajo, ni anuncio que pise al acuse (${JSON.stringify(callada)})`);
  await page.getByRole('textbox', { name: 'Tu contribución' })
    .fill('Propongo que el orden del día se publique con dos semanas de antelación.');
  await asentado(page, 300);
  const conCambios = await espera();
  ok(/^Espera \d+ minutos? (y \d+ segundos? )?para firmar$/.test(conCambios.renglon) && /y firmar ya\.$/.test(conCambios.atajo ?? '')
     && /^Firmar pide cinco minutos de espera: aún no puedes firmar los cambios\.$/.test(conCambios.anuncio),
     `con el texto cambiado vuelven el renglón («${conCambios.renglon}») y el atajo, que dicen firmar, como su botón («${conCambios.atajo}»), y el anuncio dice qué: «${conCambios.anuncio}»`);
  await page.getByRole('button', { name: 'Descartar los cambios' }).click();
  await asentado(page, 300);

  // Que no es solo el renglón: la puerta también.
  const edicion = await svc(page, (s) => ({
    admitido: s.publicar('Una edición inmediata, diez segundos después de firmar.') === 'ok',
    texto: s._contribucionesNumeradas().find(p => p.propia)?.texto ?? ''
  }));
  ok(edicion.admitido === false, 'editar en el acto lo niega el servicio');
  ok(/antelación/.test(edicion.texto), 'y el texto firmado sigue siendo el que estaba');

  // Retirar no espera: nadie debe esperar para quitar lo suyo. Se comprueba con
  // la espera corriendo.
  await atrasarFirma(page, 120);   // a mitad de la cuenta, no cumplida
  const enMitad = await svc(page, (s) => s.esperaDeFirmaRestanteMs());
  ok(enMitad > 0, `con la espera aún corriendo (${Math.round(enMitad / 1000)} s por delante)`);
  await page.getByRole('button', { name: 'Retirar', exact: true }).click();
  const barra = page.getByRole('slider').first();
  ok(await barra.getAttribute('aria-disabled') === null,
     'la barra de retirar no está bloqueada, ni aun con la espera corriendo');
  const alRetirar = await horaDeLaPagina(page);
  await barra.press('End');
  await asentado(page, 900);
  ok(await svc(page, (s) => s._contribucionesNumeradas().filter(p => p.propia).length) === 0,
     'y la retirada se admite sin esperar nada');

  // Pero deja la sala como recién entrada: lo siguiente vuelve a costar cinco
  // minutos. Si no, retirar sería el atajo (firmar, borrar y firmar otra cosa).
  ok(await svc(page, (s) => s.publicar('Otra contribución, recién retirada la anterior.') === 'ok') === false,
     'y firmar otra en el acto lo niega el servicio');
  const rearmado = await elReloj(page);
  ok(enteraDesde(rearmado, alRetirar),
     `porque retirar rearma el reloj: cinco minutos enteros otra vez (${corrido(rearmado)})`);

  await page.close();
}

// ---------------------------------------------------------------------------
// Y la sala abierta antes de la Publicación. Al abrirse la fase con la sala
// delante, la cuenta atrás arranca sola y el atajo de la DEMO la acorta; si no,
// la sala enseña cinco minutos que no corren.
console.log('\n— Con la sala abierta, la espera arranca cuando se abre la Publicación —');
{
  const page = await ir('Participante', 'Verificación');
  if (!await activarCuenta(page)) await svc(page, (s) => s.activarConCodigo('123456') === 'ok');
  await page.goto(URL + '/#/publicar'); await quieto(page);
  const antes = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
  ok(/la publicación aún no se ha abierto/i.test(antes), 'en la Verificación, la sala anuncia cuándo se abre la Publicación');

  await page.getByRole('button', { name: /hasta que cambie la fase$/ }).click();
  await asentado(page, 1500);
  // Lo que queda se cuenta con la hora del latido: baja en cuanto late.
  const late = await hastaQueElServicio(page, (s) => s.esperaDeFirmaRestanteMs() < 300_000);
  const d = await svc(page, (s) => ({ fase: s.fase(), abierta: s.salaDeFirmaAbiertaEn(),
                                     resta: s.esperaDeFirmaRestanteMs() }));
  ok(d.fase === 'Publicación', 'la banda del día abre la Publicación sin salir de la sala');
  ok(d.abierta !== null && late && d.resta < 300_000,
     `y el reloj de la sala arranca sin volver a entrar (faltan ${Math.round(d.resta / 1000)} s)`);
  // Que corre se pregunta al DOM, sin esperar un plazo: el renglón cambia cada
  // segundo, o nunca. En la página, cada cifra va con su espacio duro, y en lo
  // que lee Playwright, con uno corriente: se igualan, o siempre diferirían.
  const renglon = page.locator('#espera-firma');
  const primero = await renglon.innerText();
  const corre = await page.waitForFunction((t) => document.querySelector('#espera-firma')?.innerText.replace(/\s/g, ' ') !== t,
    primero, { timeout: 5000 }).then(() => true, () => false);
  const luego = await renglon.innerText();
  ok(/^espera \d/i.test(primero) && corre, `la cuenta atrás corre en pantalla («${primero}» → «${luego}»)`);

  await page.locator('[data-saltar-espera]').click();
  await asentado(page, 400);
  ok(await svc(page, (s) => s.publicar('Una contribución firmada al abrirse la publicación, con la sala delante.') === 'ok'),
     'y cumplida la espera, con el atajo de la DEMO, la firma se acepta');
  await page.close();
}

// ---------------------------------------------------------------------------
// En los últimos cinco minutos de la Publicación ya no cabe una espera entera
// (`cabeUnaFirma`), y entrar en la sala la reinicia: ni «Ahora», ni el perfil,
// ni la ayuda ofrecen firmar, ni editar lo firmado, y la tarjeta de la sala ya
// no promete publicar. Como en `espera`, las pantallas leen la hora del latido.
console.log('\n— En los últimos cinco minutos, nadie ofrece una firma que la sala ya no admite —');
{
  const page = await ir('Participante', 'Publicación');
  // Sin activar, la sala da su tarjeta: hasta los últimos minutos, para
  // publicar; en ellos, ya solo para votar.
  await page.goto(URL + '/#/publicar'); await quieto(page);
  const tarjeta = await svc(page, (s) => {
    const cierre = Date.parse(s.calendarioDe(s.comicioActivo()).limites[3]);
    const sala = window.ng.getComponent(document.querySelector('app-publicacion'));
    const mira = () => ({ sala: s.salaDeLaFase(), para: sala.activarPara().proposito, modo: [s.queOfreceElModo(), s.contribucionesVivas()] });
    const antes = mira();
    s._latido.set(cierre - 210_000);
    const tarde = mira();
    s._latido.set(Date.now());
    return { estado: s.estadoDeLaCuenta(s.miNombre()).estado, antes, tarde };
  });
  // Lo que el modo ofrece, como lo dice su botón (`invitacionAlModo`).
  for (const m of [tarjeta.antes, tarjeta.tarde]) m.modo = invitacionAlModo(...m.modo);
  ok(tarjeta.estado === 'CODIGO_EMITIDO' && tarjeta.antes.sala === 'publicar' && tarjeta.antes.para === 'aquí mismo para poder publicar',
     'sin activar, con la Publicación por delante, la ayuda lleva a la sala, y su tarjeta es para publicar');
  ok(tarjeta.tarde.sala === null && /^aquí mismo para poder votar: /.test(tarjeta.tarde.para),
     `a tres minutos y medio del cierre, la ayuda ya no lleva a la sala, y la tarjeta dice para qué sirve aún: «${tarjeta.tarde.para}»`);
  // La descripción del cambio de modo de un cargo dice lo mismo que su «Ahora».
  ok(tarjeta.antes.modo === 'Como miembro de la casa, participarás cuando actives tu cuenta.'
     && /^La sala de publicación ya no admite firmas/.test(tarjeta.tarde.modo),
     `y el modo participación no promete firmar sin la cuenta activada, ni en los últimos minutos: «${tarjeta.antes.modo}», «${tarjeta.tarde.modo}»`);

  // Y el Inicio, igual que la sala.
  await page.goto(URL + '/#/panel'); await quieto(page);
  const delInicio = await svc(page, (s) => {
    const inicio = window.ng.getComponent(document.querySelector('app-inicio-participacion'));
    const antes = inicio.propositoDeActivar();
    s._latido.set(Date.parse(s.calendarioDe(s.comicioActivo()).limites[3]) - 210_000);
    const tarde = inicio.propositoDeActivar();
    s._latido.set(Date.now());
    return [antes, tarde];
  });
  ok(delInicio.join() === 'para poder publicar y votar,para poder votar', `y el Inicio deja también de prometer que se publique: «${delInicio.join('», «')}»`);
  await page.goto(URL + '/#/publicar'); await quieto(page);
  ok(await activarCuenta(page), 'activada con la tarjeta de la sala');
  await page.goto(URL + '/#/panel'); await quieto(page);
  const d = await svc(page, (s, atrasarDuelo, atrasarSala) => {
    const cierre = Date.parse(s.calendarioDe(s.comicioActivo()).limites[3]);
    const inicio = window.ng.getComponent(document.querySelector('app-inicio-participacion'));
    const mira = () => ({ cabe: s.cabeUnaFirma(), acto: s.actoPendiente(), sala: s.salaDeLaFase(),
                          ahora: inicio.ahora().texto, ofrece: !!inicio.ahora().acto, modo: [s.queOfreceElModo(), s.contribucionesVivas()] });
    const antes = mira();
    s._latido.set(cierre - 210_000);
    const sinFirmar = mira();
    s._latido.set(Date.now());
    atrasarSala(s);
    const firmada = s.publicar('Una contribución firmada antes de los últimos cinco minutos de la Publicación.') === 'ok';
    s._latido.set(cierre - 210_000);
    const conFirma = mira();
    s._latido.set(Date.now());
    return { antes, sinFirmar, firmada, conFirma };
  });
  for (const m of [d.antes, d.sinFirmar, d.conFirma]) m.modo = invitacionAlModo(...m.modo);
  ok(d.antes.cabe && d.antes.acto === 'firmar' && d.antes.sala === 'publicar' && d.antes.ofrece,
     'activada, con la Publicación por delante, «Ahora» ofrece firmar');
  ok(!d.sinFirmar.cabe && d.sinFirmar.acto === null && d.sinFirmar.sala === null && !d.sinFirmar.ofrece
     && /^La sala ya no admite firmas/.test(d.sinFirmar.ahora),
     `a tres minutos y medio, ni «Ahora», ni el perfil, ni la ayuda ofrecen firmar: «${d.sinFirmar.ahora}»`);
  ok(d.firmada && d.conFirma.acto === null && d.conFirma.sala === 'publicar' && !d.conFirma.ofrece
     && !/Puedes editarla/.test(d.conFirma.ahora) && /si la retiras no podrás firmar otra/.test(d.conFirma.ahora),
     `y a quien ya firmó no le promete editarla: «${d.conFirma.ahora}»`);
  ok(d.antes.modo === 'Como miembro de la casa, también puedes firmar tu contribución.'
     && /^La sala de publicación ya no admite firmas/.test(d.sinFirmar.modo) && /ya no cabe editarla/.test(d.conFirma.modo),
     `y el cambio de modo dice lo mismo: «${d.sinFirmar.modo}», «${d.conFirma.modo}»`);
  await page.close();
}

await fin();
