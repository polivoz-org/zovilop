// Los gestos de la sala de votación, elegir lado, cambiar de idea y deshacer,
// responden cada uno a lo suyo. Si se confundieran, alguien votaría sin querer.
//
// La tarjeta entera elige, pulsar la rival cambia de lado y pulsar fuera
// deshace; cada gesto se comprueba por separado.
//
// Un arrastre empieza en la barra de confirmar y puede soltarse fuera: un
// deshacer escrito con `click` anularía la elección al confirmarla. Por eso va
// por `pointerdown`, y se comprueba que un arrastre soltado lejos vota.
//
// El duelo de muestra de la portada se juega igual, con la tarjeta de la sala.
// Al elegir, un marcador pinta justo debajo lo que dejaría ese voto, y la
// página baja lo justo para verlo; al destaparse las firmas, un renglón lo
// dice, y el destape no mueve nada. La cuenta del voto va plegada con la
// fórmula. El comicio de ejemplo de debajo se recorre en tres momentos, que
// elige quien lee. Y la portada vuelve como se dejó: con «atrás», «adelante» o
// al recargar, el duelo sigue jugado, y lo demás, como estaba.
//
// Y con la página traducida por el navegador, la sala y la portada siguen
// diciendo lo que pasa: si no, se votaría sin haberlo leído.
//
// Tarda unos minutos porque vota muchas veces. La sección más larga vota una
// vez en cada ventana de su lista (del teléfono al escritorio, de pie o tumbado
// y con varias letras) y mide dónde queda la pareja nueva.
import { URL, svc, svcCon, conColores, atrasarDuelo, abrirNavegador, quieto, asentado, transicionesAcabadas, dosFotogramas, desplazamientoAcabado, alAncho, ventana, pausaEntreToques, hasta, activarCuenta, ESPACIADO, comp, conLetra, MUY_GRANDE, GRANDE, descripcionDe, seccion } from './comun.mjs';
import { MOMENTOS_DEL_EJEMPLO, VOTOS_DEL_EJEMPLO, clasificacionDelEjemplo, votosDelEjemplo } from '../src/components/comicio-de-ejemplo.ts';

const { fallos, ok, nuevaSesion, enLaSala, ir, fin } = await abrirNavegador({ width: 1400, height: 1000 });

// Una pestaña recién abierta en la portada.
const enLaPortada = async (opciones) => {
  const page = await nuevaSesion(opciones);
  await page.goto(URL + '/#/'); await quieto(page);
  return page;
};

// El lado elegido según el componente; la pintura se comprueba aparte.
const elegido = (page) =>
  comp(page, (c) => c.elegida(), 'app-votacion');

// En la portada, si está pulsado el botón de la tarjeta `i`, para `hasta`:
// cambiar de lado deja la pantalla con la misma forma, y `asentado` no lo ve.
const pulsadoEnLaPortada = (i) => document.querySelectorAll('main [data-duelo] button[aria-pressed]')[i]
  ?.getAttribute('aria-pressed') === 'true';

// La banda del duelo de la portada, «El gesto», y el renglón de debajo del
// par, que cambia con él: lo que se ve, sin lo que guarda su sitio.
const EL_GESTO = '[aria-labelledby="el-gesto"]';
const RENGLON = 'main [data-renglon-del-duelo]';
// Las cuatro cifras de lo que dejaría el voto, como las dicen el renglón y el
// anuncio: la que sube y a cuánto, y la que baja y a cuánto.
const efectoDe = (t) => (t.match(/la (\d+) subiría a (\d+,\d\d) y la (\d+) bajaría a (\d+,\d\d)\./) ?? []).slice(1);

// Jugar otra vez el duelo de la portada: se cumple su reloj, simulado, y se
// pulsa el botón que lo deja como al llegar.
const otraVez = async (page) => {
  await page.clock.runFor(5000); await asentado(page, 300);
  await page.getByRole('button', { name: 'Repetir el duelo' }).click(); await asentado(page, 300);
};

const cifra = (t) => +(t ?? '').replace(',', '.');

// Los números de las dos tarjetas, en su orden, y lo que lleva gastado quien
// vota: elegir y deshacer no lo mueven.
const numerosDe = async (page) => (await page.locator('main [data-duelo] [data-numero] [data-ficha]').allTextContents()).map((t) => t.trim());
const gastado = (page) => svc(page, (s) => ({ votos: s.actividadPropia().votosDados, filas: s.comicio(s.comicioActivo()).libro.length }));

// El texto de una tarjeta, lo más lejano de su botón: prueba que elige la
// tarjeta y no el botón.
const textoDe = (page, i) => page.locator('[data-duelo]').nth(i).locator('[data-texto-del-voto]');

await seccion('La tarjeta entera elige, no solo su botón', enLaSala(), async (page) => {
  ok(await page.locator('[data-duelo]').count() === 2, 'el duelo pone dos tarjetas delante');
  ok(await elegido(page) === null, 'y al llegar no hay ninguna elegida');

  // La barra dice «Gana 27», como el libro: el 27 tiene que verse en la tarjeta.
  const ids = await comp(page, (c) => c.pareja().map((p) => p.id), 'app-votacion');
  const numeros = (await page.locator('[data-duelo] [data-numero]').allInnerTexts()).map((n) => n.replace(/\s+/g, ' ').trim());
  ok(ids.length === 2 && numeros.join().toLowerCase() === ids.map((id) => `contribución ${id}`).join(),
     `cada tarjeta lleva el número de su contribución (${numeros.join(' · ')})`);

  await textoDe(page, 1).click(); await asentado(page, 300);
  ok(await elegido(page) === 'B', 'pulsar el texto de la segunda la elige');
  ok(await page.getByRole('slider').count() === 1, 'y aparece su barra de confirmar, una sola');
  // Por el nombre accesible: el texto pintado va dos veces.
  const rotulo = await page.getByRole('slider').getAttribute('aria-label');
  ok(rotulo === `Gana ${ids[1]}`, `  que confirma ese mismo número: «${rotulo}»`);

  // Cambiar de idea sin pasar por ningún botón: se pulsa el texto de la rival.
  await textoDe(page, 0).click(); await asentado(page, 300);
  ok(await elegido(page) === 'A', 'y pulsar el texto de la rival cambia de candidato');
  ok(await page.getByRole('slider').count() === 1,
     'la barra se muda con ella: sigue habiendo una sola');

  // Volver a pulsar la elegida no la deshace: no es un interruptor.
  await textoDe(page, 0).click(); await ventana(page, 300, 'volver a pulsar la elegida no la deshace');
  ok(await elegido(page) === 'A', 'y volver a pulsar la elegida la deja elegida: no alterna');

  console.log('\n— Pulsar fuera deshace la elección —');
  // El aviso de voto público queda fuera de las tarjetas y de su barra.
  await page.locator('main [data-voto-publico]').click(); await asentado(page, 300);
  ok(await elegido(page) === null, 'pulsar el aviso de encima la deshace');
  ok(await page.getByRole('slider').count() === 0, 'y la barra de confirmar desaparece');
  ok(await page.getByRole('button', { name: /Votar públicamente/i }).count() === 2,
     'vuelven los dos botones, que es como estaba antes de elegir');
  const porQuien = await page.getByRole('button', { name: /Votar públicamente/i }).evaluateAll(bs => bs.map(b => b.getAttribute('aria-label')));
  ok(porQuien.length === 2 && porQuien[0] !== porQuien[1] && porQuien.every(n => /^Votar públicamente por la contribución \d+$/.test(n)),
     `y cada uno dice por qué contribución vota: ${porQuien.join(' · ')}`);

  // Tras deshacer se puede volver a elegir.
  await textoDe(page, 1).click(); await asentado(page, 300);
  ok(await elegido(page) === 'B', 'y se puede volver a elegir después de deshacer');

  // Arrastrar la barra de desplazamiento no es pulsar fuera: el navegador lo da
  // sobre `<html>`. Aquí va oculta, y se manda el suceso.
  await page.evaluate(() => document.documentElement.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse' })));
  await asentado(page, 300);
  ok(await elegido(page) === 'B', 'y arrastrar la barra de desplazamiento no la deshace');

  const antes = await gastado(page);
  await page.locator('main [data-voto-publico]').click(); await asentado(page, 300);
  ok(JSON.stringify(await gastado(page)) === JSON.stringify(antes), 'y elegir y deshacer no consume voto ni escribe fila: solo el deslizador emite');

  // La excepción la comprueba `recarga`: pulsar el aviso de un guardado fallido
  // no deshace, porque sus botones (reintentar, descargar la copia) están fuera
  // de las tarjetas.
});

await seccion('Y también se deshace con el teclado', enLaSala(), async (page) => {
  const foco = () => page.evaluate(() => {
    const a = document.activeElement;
    return a ? `${a.getAttribute('role') || a.tagName.toLowerCase()}:${(a.textContent || '').trim().slice(0, 20)}` : 'ninguno';
  });

  // Se llega al botón tabulando.
  await page.evaluate(() => document.body.focus());
  for (let i = 0; i < 12 && !/^button:Votar/i.test(await foco()); i++) await page.keyboard.press('Tab');
  ok(/^button:Votar/i.test(await foco()), 'tabulando se llega al botón de elegir');

  await page.keyboard.press('Enter'); await asentado(page, 400);
  ok(await elegido(page) === 'A', 'y Enter elige');
  ok(/^slider/.test(await foco()), 'y el foco pasa a la barra de confirmar');

  // Deshacer con Escape: el decálogo E.2 pide una participación accesible.
  await page.keyboard.press('Escape'); await asentado(page, 400);
  ok(await elegido(page) === null, 'Escape deshace la elección');

  // Al desaparecer la barra, el foco vuelve al botón de la tarjeta elegida, no
  // al «body».
  ok(/^button:Votar/i.test(await foco()),
     `el foco vuelve al botón de esa tarjeta, no al body (${await foco()})`);
  await page.keyboard.press('Enter'); await asentado(page, 400);
  ok(await elegido(page) === 'A', 'y desde ahí Enter vuelve a elegir la misma');

  // El Escape que cierra el menú de la cuenta es del menú: no llega a la sala
  // ni deshace la elección.
  const menu = page.locator('app-menu > button');
  await menu.focus(); await page.keyboard.press('Enter'); await asentado(page, 300);
  ok(await menu.getAttribute('aria-expanded') === 'true' && await elegido(page) === 'A', 'con la elección hecha, se abre el menú de la cuenta');
  await page.keyboard.press('Escape'); await asentado(page, 300);
  ok(await menu.getAttribute('aria-expanded') === 'false' && await elegido(page) === 'A',
     'y cerrarlo con Escape no deshace la elección');
  await page.getByRole('slider').first().focus();

  // Cumplida la espera, Escape sigue deshaciendo: equivale a pulsar fuera. Y
  // tampoco vota: con la espera cumplida la barra ya dejaría votar, así que se
  // cuentan votos y filas, porque un Escape que votara también dejaría la
  // elección vacía, con la pareja siguiente. Aquí, con el aviso de un guardado
  // fallido puesto, que puede venir de otra pantalla y durar.
  await atrasarDuelo(page); await svc(page, (s) => s._guardadoFallido.set(true)); await asentado(page, 400);
  const antes = await gastado(page);
  await page.keyboard.press('Escape'); await asentado(page, 400);
  const tras = await gastado(page);
  await svc(page, (s) => s._guardadoFallido.set(false)); await asentado(page, 300);
  ok(await elegido(page) === null && tras.votos === antes.votos && tras.filas === antes.filas,
     `y con la espera ya cumplida, también, sin consumir voto ni escribir fila (${tras.votos - antes.votos} votos, ${tras.filas - antes.filas} filas)`);

  console.log('\n— Escape con la barra armada la desarma, y no deshace la elección —');
  // Un toque arma la barra y empuja el pulgar, que vuelve solo. Con ella
  // armada, Escape es de la barra: la desarma y no llega a la sala.
  await textoDe(page, 0).click(); await asentado(page, 400);
  const barra = page.getByRole('slider').first();
  const caja = await barra.boundingBox();
  // El pulgar vuelve con una transición: se espera a que acabe, con la página
  // cargada o sin cargar.
  await page.mouse.click(caja.x + caja.width - 12, caja.y + caja.height / 2);
  await page.waitForFunction(() => {
    const s = document.querySelector('[role="slider"]');
    return s?.getAttribute('aria-valuetext') === 'Pulsa otra vez para confirmar' && s.getAttribute('aria-valuenow') === '0';
  }, null, { timeout: 5000 }).catch(() => {});
  const armada = async () => await barra.getAttribute('aria-valuetext') === 'Pulsa otra vez para confirmar';
  ok(await elegido(page) === 'A' && await armada() && await barra.getAttribute('aria-valuenow') === '0',
     'elegida y con la espera cumplida, un toque arma la barra, y el pulgar vuelve a su sitio');
  await page.keyboard.press('Escape'); await hasta(page, () => document.querySelector('[role="slider"]')?.getAttribute('aria-valuetext') !== 'Pulsa otra vez para confirmar');
  ok(!(await armada()) && await elegido(page) === 'A', 'y Escape la desarma sin deshacer la elección');
});

await seccion('Y el arrastre convive con el deshacer', enLaSala(), async (page) => {
  await textoDe(page, 0).click();
  await atrasarDuelo(page); await asentado(page, 400);
  ok(await elegido(page) === 'A', 'elegida y con la espera ya cumplida');

  const barra = page.getByRole('slider').first();
  const caja = await barra.boundingBox();

  // Tocar la propia barra no es «pulsar fuera».
  await page.mouse.move(caja.x + 28, caja.y + 28);
  await page.mouse.down(); await ventana(page, 200, 'apoyar el puntero en la barra no deshace la elección');
  ok(await elegido(page) === 'A', 'apoyar el puntero en la barra no deshace la elección');

  // Ni soltarlo lejos: el arrastre empezó en ella (el caso que rompería un
  // deshacer con `click`).
  const antes = (await gastado(page)).votos;
  await page.mouse.move(caja.x + caja.width + 300, caja.y + 28, { steps: 12 });
  await page.mouse.up(); await asentado(page, 900);
  ok((await gastado(page)).votos === antes + 1,
     'y un arrastre completo que se suelta fuera de la barra emite el voto igual');
  // El clic que el navegador manda al soltar no elige en la pareja siguiente.
  ok(await elegido(page) === null && await page.getByRole('slider').count() === 0,
     'y la pareja siguiente llega sin lado elegido');

  // El voto se confirma con una frase, no solo con el contador.
  const dicho = await page.locator('app-votacion app-aviso [role="status"]').innerText();
  const techo = await svc(page, (s) => s.limiteEfectivo());
  ok(dicho === `Voto registrado: ${antes + 1} de ${techo}. Sale otra pareja.`, `y se confirma, en voz y a la vista: «${dicho}»`);

  // Pulsar la barra la arma y un segundo toque, pasado un momento, vota: confirma
  // sin arrastrar (WCAG 2.5.7) sin que baste un clic perdido.
  console.log('\n— Pulsar la barra dos veces vota; una sola, no —');
  await textoDe(page, 0).click();
  await atrasarDuelo(page); await asentado(page, 400);
  const votos = async () => (await gastado(page)).votos, dados = await votos();
  const pista = await barra.boundingBox();
  // Un doble clic arma, y su segundo clic llega demasiado pronto.
  await page.mouse.dblclick(pista.x + pista.width * 0.6, pista.y + pista.height / 2);
  await asentado(page, 150);
  ok(/Pulsa otra vez: Gana \d+/.test(await barra.innerText()),
     'un toque la arma: el rótulo pide otro y sigue diciendo qué se vota');
  ok(await votos() === dados, 'y ni ese toque ni un doble clic emiten ningún voto');
  ok(/^Gana \d+$/.test(await barra.getAttribute('aria-label')) && /con las flechas hasta el final o pulsa Fin\. Con el dedo o el ratón, pulsa y vuelve a pulsar\.$/.test(await descripcionDe(barra)),
     'el nombre accesible es el acto, y su descripción dice con qué tecla se confirma y cómo sin teclado');
  ok(await barra.getAttribute('aria-valuetext') === 'Pulsa otra vez para confirmar', 'y el valor dice que está armada');
  // Armada no caduca.
  await ventana(page, 2600, 'armada, la barra no caduca');
  ok(/Pulsa otra vez/i.test(await barra.innerText()) && await barra.getAttribute('aria-valuenow') === '0',
     'pasado un rato sigue armada, con el pulgar en su sitio');
  // Salir de la barra la desarma.
  await page.keyboard.press('Tab'); await asentado(page, 150);
  ok(/^\s*Gana \d+\s*$/m.test(await barra.innerText()), 'salir de ella la desarma, y vuelve el rótulo');
  await page.mouse.click(pista.x + pista.width * 0.6, pista.y + pista.height / 2);
  await asentado(page, 150);
  ok(await votos() === dados, 'así que el toque siguiente la arma otra vez y no vota');
  await pausaEntreToques(page);
  await page.mouse.click(pista.x + pista.width * 0.6, pista.y + pista.height / 2);
  await asentado(page, 400);
  ok(await votos() === dados + 1, 'y el segundo, pasado un momento, emite el voto');

  // Apoyar y soltar el pulgar sin moverlo es el mismo toque.
  await textoDe(page, 0).click();
  await atrasarDuelo(page); await asentado(page, 400);
  const pulgar = await page.locator('.barra-pulgar').first().boundingBox();
  const toque = async () => {
    await page.mouse.move(pulgar.x + 28, pulgar.y + 28);
    await page.mouse.down(); await page.mouse.up();
  };
  await toque(); await asentado(page, 150);
  ok(/Pulsa otra vez/i.test(await barra.innerText()) && await votos() === dados + 1,
     'tocar el pulgar sin moverlo la arma, sin votar');
  await pausaEntreToques(page);
  await toque(); await asentado(page, 400);
  ok(await votos() === dados + 2, 'y otro toque en el pulgar vota');
});

// El duelo de la portada se juega como la sala: la tarjeta elige, se cambia de
// lado, y el primer gesto arranca un reloj que destapa las dos firmas a la vez.
// Su fila en el libro lleva la hora de su emparejamiento, cuando se sirvió el
// duelo, y no la del clic.
await seccion('Y el duelo de la portada se deja jugar', enLaPortada({ reloj: true }), async (page) => {
  const estado = () => page.evaluate(([EL_GESTO, RENGLON]) => {
    const gesto = document.querySelector(EL_GESTO);
    const botones = [...gesto.querySelectorAll('[data-duelo] button[aria-pressed]')];
    const texto = gesto.innerText;
    return {
      pulsados: botones.map(x => x.getAttribute('aria-pressed')),
      rotulos: botones.map(x => x.textContent.trim()),
      firmas: ['Marta Ruiz', 'Jorge Salas'].filter(n => texto.toUpperCase().includes(n.toUpperCase())).length,
      anuncio: gesto.querySelector('[role="status"]')?.textContent.replace(/\s+/g, ' ').trim() ?? '',
      // El renglón del duelo, bajo el par: lo que se ve de él.
      reloj: document.querySelector(RENGLON)?.innerText.replace(/\s+/g, ' ').trim() ?? ''
    };
  }, [EL_GESTO, RENGLON]);

  // La fila del libro, debajo, y su hora.
  const libro = () => page.evaluate(() => {
    const celdas = [...document.querySelectorAll('app-tabla-comparaciones tbody td')];
    return {
      hora: celdas.find((td) => td.hasAttribute('data-huso'))?.textContent.trim() ?? '',
      propia: /Tú$/.test(celdas.map((td) => td.textContent.replace(/\s+/g, ' ').trim()).join(' | '))
    };
  });

  const a = await estado();
  ok(a.pulsados.join() === 'false,false', `dos botones de verdad, ninguno pulsado (${a.pulsados.join(', ')})`);
  ok(a.firmas === 0, 'y las dos firmas tapadas');

  // Unos segundos de lectura antes de elegir: la hora del clic ya no es la de
  // abrir la portada.
  const servido = await libro();
  await page.clock.runFor(3000);
  await page.locator('main [data-texto-del-voto]').nth(1).click(); await asentado(page, 300);
  const alElegir = await libro();
  ok(!servido.propia && alElegir.propia && /^\d\d:\d\d:\d\d$/.test(servido.hora) && alElegir.hora === servido.hora,
     `al elegir, la fila del libro pasa a ser la propia con la hora en que se sirvió el duelo, al abrir la portada, y no la del clic, como en la tabla del libro (${servido.hora}, y al elegir, ${alElegir.hora})`);
  const c = await estado();
  ok(c.pulsados.join() === 'false,true' && c.rotulos[1] === 'Elegida',
     'pulsar el TEXTO de la segunda la elige, como en la sala');
  ok(c.firmas === 0, 'y elegir no destapa nada');
  ok(/dentro de 5 segundos/.test(c.anuncio), `el primer gesto arranca el reloj, y se anuncia una vez: «${c.anuncio}»`);
  // Una vez: un segundo después, la región dice lo mismo. Si siguiera la
  // cuenta, se oirían cinco cifras.
  await page.clock.runFor(1000); await dosFotogramas(page);
  const unSegundo = await estado();
  ok(unSegundo.anuncio === c.anuncio, `  y un segundo después no cambia: «${unSegundo.anuncio}»`);
  // Y dice, como el renglón del reloj, que se puede cambiar de lado: quien
  // solo oyera el anuncio no sabría que elegir aún no es votar.
  const cambiarDeLado = 'Puedes cambiar de lado mientras tanto.';
  ok(c.reloj.includes(cambiarDeLado) && c.anuncio.includes(cambiarDeLado),
     `  y dice, como el renglón del reloj, que se puede cambiar de lado (se lee «${c.reloj}»)`);
  // Pulsar la elegida no hace nada: como en la sala, no ofrece la mano.
  const manos = await page.evaluate(() => [...document.querySelectorAll('main [data-duelo]')].map((t) => getComputedStyle(t).cursor));
  ok(manos.join() === 'pointer,auto', `y la mano del ratón queda solo en la que se puede elegir (${manos.join(', ')})`);
  // Ni sobre su botón, «Elegida», que tampoco hace nada: como la marca de la
  // sala, que no es un botón, ni mano ni fondo al pasar el ratón. Los fondos,
  // acabadas sus transiciones: la de elegir y la de pasar por encima.
  const pulsado = page.locator('main [data-duelo] button[aria-pressed="true"]');
  await transicionesAcabadas(page);
  const fondo = await pulsado.evaluate((x) => getComputedStyle(x).backgroundColor);
  const sobre = await pulsado.boundingBox();
  const centro = { x: sobre.x + sobre.width / 2, y: sobre.y + sobre.height / 2 };
  await page.mouse.move(centro.x, centro.y); await dosFotogramas(page); await transicionesAcabadas(page);
  const encima = await page.evaluate(({ x, y }) => ({
    mano: getComputedStyle(document.elementFromPoint(x, y)).cursor,
    fondo: getComputedStyle(document.querySelector('main [data-duelo] button[aria-pressed="true"]')).backgroundColor
  }), centro);
  ok(encima.mano !== 'pointer' && encima.fondo === fondo,
     `  ni sobre «Elegida», que tampoco hace nada: ni mano ni fondo al pasar el ratón (mano «${encima.mano}», fondo ${fondo} → ${encima.fondo})`);
  await page.mouse.move(0, 0);

  // Cambiar de lado solo mueve «Elegida»: se espera al botón pulsado.
  await page.getByRole('button', { name: 'Votar públicamente' }).first().click();
  await hasta(page, pulsadoEnLaPortada, 0);
  const d = await estado();
  ok(d.pulsados.join() === 'true,false' && d.firmas === 0, 'se puede cambiar de lado, y sigue sin destaparse nada');

  // Reloj simulado: cinco segundos sin esperarlos.
  await page.clock.runFor(5000); await asentado(page, 300);
  const e = await estado();
  ok(e.firmas === 2, 'cumplido el reloj, se destapan las dos a la vez, no solo la elegida');
  // Y lo que se oye dice de quién es cada una, con el número de su tarjeta:
  // los dos nombres seguidos no dirían cuál es cuál. Y lo que dejaría el voto,
  // con las cifras de su renglón y diciendo dónde se confirma: «en la sala»,
  // para que quien lo oye no lo busque en la portada.
  const enSusTarjetas = await page.evaluate(() => [...document.querySelectorAll('main [data-duelo]')].map((t) =>
    `${t.querySelector('[data-numero] [data-ficha]')?.textContent.trim()}: ${t.querySelector('[data-firma] .firma')?.textContent.trim()}`));
  const deCadaUna = e.anuncio.match(/la (\d+) es de (.+?) y la (\d+), de (.+?)\./);
  const oidas = deCadaUna ? [`${deCadaUna[1]}: ${deCadaUna[2]}`, `${deCadaUna[3]}: ${deCadaUna[4]}`] : [];
  // Lo que se lee de lo que dejaría el voto, en su renglón.
  const escrito = () => page.evaluate(() => document.querySelector('main [data-renglon-del-voto]')?.textContent.replace(/\s+/g, ' ').trim() ?? '');
  // Lo que se oye de él: «Si confirmaras este voto en la sala, la 3 subiría a
  // 2,00 y la 8 bajaría a 0,50».
  const efecto = /Si confirmaras este voto en la sala, la \d+ subiría a \d+,\d\d y la \d+ bajaría a \d+,\d\d\.$/;
  const dicho = efectoDe(await escrito());
  ok(enSusTarjetas.length === 2 && oidas.join() === enSusTarjetas.join(),
     `y se anuncia de quién es cada una, como en sus tarjetas (${enSusTarjetas.join(' y ')}): «${e.anuncio}»`);
  ok(dicho.length === 4 && efecto.test(e.anuncio) && efectoDe(e.anuncio).join() === dicho.join(),
     `  y lo que dejaría el voto, con las cifras de su renglón (la ${dicho[0]}, a ${dicho[1]}, y la ${dicho[2]}, a ${dicho[3]}) y «en la sala»`);

  // Cambiar de lado ya destapadas se oye con lo que dejaría el voto con el
  // nuevo, sin repetir las firmas, que ya se oyeron; y volver, igual.
  const tras = [];
  for (const i of [1, 0]) {
    await page.locator('main [data-texto-del-voto]').nth(i).click(); await hasta(page, pulsadoEnLaPortada, i);
    const { anuncio } = await estado();
    tras.push({ anuncio, dicho: efectoDe(await escrito()) });
  }
  ok(tras.every((t) => new RegExp('^' + efecto.source).test(t.anuncio) && efectoDe(t.anuncio).join() === t.dicho.join())
     && tras[0].dicho.join() !== dicho.join() && tras[1].dicho.join() === dicho.join(),
     `  y cambiar de lado después se oye sin repetir las firmas, con lo que dejaría el nuevo (${tras.map((t) => `«${t.anuncio}»`).join(', y al volver, ')})`);
  const trasCambiar = await libro();
  ok(trasCambiar.propia && trasCambiar.hora === servido.hora,
     `cambiar de lado, antes y después del destape, tampoco mueve la hora de la fila (${trasCambiar.hora})`);

  await page.getByRole('button', { name: 'Repetir el duelo' }).click(); await asentado(page, 300);
  const f = await estado();
  ok(f.pulsados.join() === 'false,false' && f.firmas === 0, 'y «Repetir el duelo» lo deja como al llegar');
  // Y lo sirve de nuevo, con su hora, que elegir tampoco mueve.
  const deNuevo = await libro();
  await page.clock.runFor(3000);
  await page.locator('main [data-texto-del-voto]').first().click(); await asentado(page, 300);
  const otraVez = await libro();
  ok(!deNuevo.propia && deNuevo.hora !== servido.hora && otraVez.propia && otraVez.hora === deNuevo.hora,
     `  y lo sirve de nuevo, con la hora de «Repetir el duelo», que elegir tampoco mueve (${deNuevo.hora}, y al elegir, ${otraVez.hora})`);
});

// Y la cuenta atrás no baila: las cifras van tabulares, como en las esperas de
// la sala; cambia el número y lo demás se queda.
console.log('\n— Y la cuenta atrás no baila: lo que sigue a su número no se mueve —');
{
  // Dónde empieza, en la página, la palabra que sigue al número de la cuenta.
  // En la página y no en la vista: en el teléfono, elegir la baja suavemente.
  const tras = (page) => page.evaluate((RENGLON) => {
    const reloj = document.querySelector(RENGLON);
    const texto = [...(reloj?.querySelectorAll('p') ?? [])].map((s) => s.firstChild)
      .find((t) => /dentro de \d+\ssegundo/.test(t?.data ?? ''));
    if (!texto) return null;
    const desde = texto.data.search(/segundo/);
    const r = document.createRange();
    r.setStart(texto, desde); r.setEnd(texto, desde + 1);
    const caja = r.getBoundingClientRect();
    // Y en qué renglón cae cada palabra que se ve, con el número y
    // «segundo(s)» igualados: del 2 al 1, «segundos» pierde la «s».
    const renglones = [];
    const recorrido = document.createTreeWalker(texto.parentElement, NodeFilter.SHOW_TEXT);
    let arriba = null;
    for (let n; (n = recorrido.nextNode());) {
      if (getComputedStyle(n.parentElement).visibility !== 'visible') continue;
      for (const m of n.data.matchAll(/\S+/g)) {
        r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
        const c = r.getClientRects()[0];
        if (!c) continue;
        arriba ??= c.top;
        renglones.push(`${m[0].replace(/^\d+$/, 'N').replace(/^segundos?([,.])$/, 'segundo(s)$1')}@${Math.round((c.top - arriba) / c.height)}`);
      }
    }
    return { numero: texto.data.match(/dentro de (\d+)/)[1], x: caja.left + scrollX, y: caja.top + scrollY, renglones: renglones.join(' ') };
  }, RENGLON);
  const malas = [], rehechos = [];
  for (const [ancho, alto] of [[390, 844], [1400, 900]]) {
    const page = await enLaPortada({ viewport: { width: ancho, height: alto }, reloj: true });
    // El reloj se para y solo avanza lo que se le pide: si corriera, la última
    // lectura caería destapada en una máquina cargada.
    await page.clock.pauseAt(await page.evaluate(() => Date.now()) + 10_000);
    await page.locator('main [data-texto-del-voto]').first().click(); await page.clock.runFor(50);
    const sitios = [];
    for (let s = 0; s < 5; s++) {
      sitios.push(await tras(page));
      await page.clock.runFor(1000);
    }
    const leidos = sitios.filter(Boolean);
    const baile = (eje) => Math.max(...leidos.map((p) => p[eje])) - Math.min(...leidos.map((p) => p[eje]));
    if (leidos.map((p) => p.numero).join() !== '5,4,3,2,1') {
      malas.push(`a ${ancho} px, la cuenta no va del 5 al 1 (${leidos.map((p) => p.numero).join(', ')})`);
    } else if (baile('x') > 0.01 || baile('y') > 0.01) {
      malas.push(`a ${ancho} px, lo que sigue al número se mueve hasta ${Math.max(baile('x'), baile('y')).toFixed(2)} px (${leidos.map((p) => `${p.numero}: ${p.x.toFixed(2)}`).join(', ')})`);
    }
    for (const p of leidos.slice(1)) {
      if (p.renglones !== leidos[0].renglones) rehechos.push(`a ${ancho} px, en el ${p.numero}: «${p.renglones}», y en el 5, «${leidos[0].renglones}»`);
    }
    await page.close();
  }
  ok(malas.length === 0, 'a 390 y a 1400 px, del 5 al 1, la palabra que sigue al número de la cuenta no se mueve'
     + (malas.length ? ' — ' + malas.join('; ') : ''));
  // Y el renglón no se rehace, tampoco del 2 al 1, que pierde la «s».
  ok(rehechos.length === 0, '  y ninguna palabra del renglón cambia de renglón, tampoco del 2 al 1, cuando «segundos» pierde la «s»'
     + (rehechos.length ? ' — ' + rehechos.join('; ') : ''));
}

// Y cada cifra va con lo que cuenta, en el mismo renglón («69 duelos»). Se
// recorre la portada jugada de 320 a 1440 px, con las tres letras y el reloj
// en 5 y en 1.
console.log('\n— Y cada cifra de la portada va con lo que cuenta —');
{
  // Cada cifra seguida de lo que cuenta, y las que caen en renglones distintos.
  const cifras = (page) => page.evaluate(() => {
    const vistas = [], partidas = [];
    const recorrido = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT);
    for (let t; (t = recorrido.nextNode());) {
      const el = t.parentElement;
      if (el.closest('.sr-only') || getComputedStyle(el).visibility !== 'visible' || !el.getClientRects().length) continue;
      for (const m of t.data.matchAll(/(\d[\d.,]*)(\s+)(segundos?|veces|días|votos?|duelos?|%)/g)) {
        const r = document.createRange();
        const fin = m.index + m[1].length;
        r.setStart(t, fin - 1); r.setEnd(t, fin);
        const cifra = r.getBoundingClientRect();
        r.setStart(t, fin + m[2].length); r.setEnd(t, fin + m[2].length + 1);
        const cuenta = r.getBoundingClientRect();
        vistas.push(`${m[1]} ${m[3]}`);
        if (cuenta.top > cifra.top + cifra.height / 2) partidas.push(`«${m[1]}» y «${m[3]}»`);
      }
    }
    return { vistas, partidas };
  });
  const page = await enLaPortada({ viewport: { width: 1440, height: 900 }, reloj: true });
  // Con el reloj parado, como al ver que no baila: la cuenta, en 5 y luego en 1.
  await page.clock.pauseAt(await page.evaluate(() => Date.now()) + 10_000);
  await page.locator('main [data-texto-del-voto]').first().click(); await page.clock.runFor(50);
  const malas = [], incompletas = [];
  let vistas = 0;
  // Las del comicio de ejemplo, al cierre, que es como abre: sus votos y los
  // duelos de la primera, que su frase dice con su nombre.
  const delEjemplo = [`${VOTOS_DEL_EJEMPLO} votos`, `${clasificacionDelEjemplo(votosDelEjemplo())[0].duelos} duelos`];
  for (const [reloj, avance] of [['en 5', 0], ['en 1', 4000]]) {
    await page.clock.runFor(avance);
    for (const [letra, nombre] of [['', 'la normal'], [GRANDE, 'la grande'], [MUY_GRANDE, 'la muy grande']]) {
      await page.evaluate((l) => { document.documentElement.style.fontSize = l; }, letra);
      for (let ancho = 320; ancho <= 1440; ancho += 8) {
        await page.setViewportSize({ width: ancho, height: 900 });
        const c = await cifras(page);
        vistas++;
        // Las de la portada jugada: la cuenta atrás, los porcentajes de las
        // simulaciones y las del comicio de ejemplo. Las cifras de las reglas
        // (la espera, las semanas, los días del olvido) no van en la portada.
        const esperadas = [reloj === 'en 5' ? '5 segundos' : '1 segundo', '45 %', '77 %', '59 %', '82 %', ...delEjemplo];
        if (!esperadas.every((e) => c.vistas.includes(e))) incompletas.push(`${ancho} px, ${nombre}, ${reloj}: ${c.vistas.join(', ')}`);
        for (const p of c.partidas) malas.push(`${ancho} px, ${nombre}, ${reloj}: ${p}`);
      }
    }
  }
  await page.close();
  ok(incompletas.length === 0, `en las ${vistas} vistas se leen la cuenta atrás, los porcentajes y las cifras del comicio de ejemplo (${delEjemplo.join(', ')})`
     + (incompletas.length ? ' — no en ' + incompletas.slice(0, 4).join('; ') : ''));
  ok(malas.length === 0, `y en ninguna queda una cifra al final de un renglón y lo que cuenta al principio del siguiente`
     + (malas.length ? ` — ${malas.length} veces: ` + malas.slice(0, 6).join('; ') : ''));
}

// «Repetir el duelo» desaparece al pulsarlo. El foco pasa al botón de la
// primera tarjeta, como la sala lo devuelve al de la elegida al deshacer; en el
// «body», el siguiente tabulador volvería al principio de la página.
await seccion('Y en la portada, «Repetir el duelo» devuelve el foco al duelo',
  enLaPortada({ viewport: { width: 390, height: 844 }, reloj: true }), async (page) => {
  const foco = () => page.evaluate(() => {
    const a = document.activeElement;
    return { nombre: !a || a === document.body ? 'body' : a.getAttribute('aria-label') || a.textContent.trim().slice(0, 40),
             pulsado: a?.getAttribute('aria-pressed'), anillo: !!a?.matches(':focus-visible') };
  });
  const tabularHasta = async (nombre) => {
    for (let i = 0; i < 20 && (await foco()).nombre !== nombre; i++) await page.keyboard.press('Tab');
    return (await foco()).nombre === nombre;
  };

  // El botón de la primera se llama, como en la sala, por el número de su
  // tarjeta.
  const primera = `Votar públicamente por la contribución ${(await numerosDe(page))[0]}`;
  await page.evaluate(() => document.body.focus());
  ok(await tabularHasta(primera), `tabulando se llega al botón de la primera tarjeta, «${primera}»`);
  await page.keyboard.press('Space'); await asentado(page, 300);
  await page.clock.runFor(5000); await asentado(page, 300);
  ok(await tabularHasta('Repetir el duelo'), 'y, destapadas las firmas, a «Repetir el duelo»');
  await page.keyboard.press('Enter'); await asentado(page, 300);
  const g = await foco();
  ok(g.nombre === primera && g.pulsado === 'false' && g.anillo,
     `con el teclado, el foco pasa al botón de la primera, ya sin pulsar y con su anillo (${g.nombre}, ${g.pulsado}, anillo ${g.anillo})`);
  await page.keyboard.press('Enter'); await asentado(page, 300);
  ok(await page.locator('main [data-duelo]').first().getAttribute('data-elegida') === '',
     'y desde ahí Intro vuelve a elegir');

  // Con el ratón, el foco va al mismo sitio, sin anillo: no lo pidió el teclado.
  await page.locator('main [data-texto-del-voto]').nth(1).click(); await hasta(page, pulsadoEnLaPortada, 1);
  // El reloj se guía por la hora, como la sala: si restara un segundo por
  // latido, con la pestaña dormida la cuenta se pararía. Tras un minuto con la
  // tapa cerrada, cada latido pendiente salta una sola vez.
  await page.clock.fastForward('01:00'); await asentado(page, 300);
  ok(await page.locator('main section [data-firma] .firma').count() === 2,
     `tras un minuto con la tapa cerrada, las firmas ya están destapadas («${(await page.locator(RENGLON).innerText()).replace(/\s+/g, ' ').trim()}»)`);
  await page.getByRole('button', { name: 'Repetir el duelo' }).click(); await asentado(page, 300);
  const h = await foco();
  ok(h.nombre === primera && !h.anillo,
     `con el ratón, también, y sin anillo (${h.nombre}, anillo ${h.anillo})`);
});

// Lado a lado, las dos firmas van en el mismo renglón, al pie de tarjetas de
// igual alto. Apiladas, la firma sigue a su texto sin hueco. Una contribución
// es el triple de larga.
console.log('\n— Y lado a lado, las dos firmas van en el mismo renglón, en la sala y en la portada —');
{
  // De cada tarjeta, dónde acaba el texto y dónde empieza la firma.
  const medir = (page) => page.evaluate(() => {
    const tarjetas = [...document.querySelectorAll('main [data-texto-del-voto]')].map((texto) => {
      const t = texto.parentElement, firma = t.querySelector('[data-firma]');
      return { arriba: t.getBoundingClientRect().top, finTexto: texto.getBoundingClientRect().bottom,
               firma: firma?.getBoundingClientRect().top ?? NaN, tapada: !!firma?.querySelector('[data-tapada]') };
    });
    return { tarjetas, aLaPar: tarjetas.length === 2 && Math.abs(tarjetas[0].arriba - tarjetas[1].arriba) < 1 };
  });
  const VISTAS = [[1400, 1000], [1024, 768], [768, 1000], [667, 375], [390, 844]];
  const repasar = async (page, donde, tapadas) => {
    const malas = [];
    let aLaPar = 0;
    for (const [ancho, alto] of VISTAS) {
      await alAncho(page, ancho, alto);
      const m = await medir(page);
      const [a, z] = m.tarjetas;
      const cuando = `a ${ancho} × ${alto}`;
      if (m.tarjetas.length !== 2 || m.tarjetas.some((t) => Number.isNaN(t.firma))) { malas.push(`${cuando}, sin dos tarjetas con su firma`); continue; }
      if (tapadas !== null && m.tarjetas.some((t) => t.tapada !== tapadas)) malas.push(`${cuando}, las firmas no están ${tapadas ? 'tapadas' : 'destapadas'}`);
      if (m.aLaPar) {
        aLaPar++;
        if (Math.abs(a.firma - z.firma) > 1) malas.push(`${cuando}, una firma a ${Math.round(a.firma - a.arriba)} px de arriba y la otra a ${Math.round(z.firma - z.arriba)}`);
      } else if (m.tarjetas.some((t) => t.firma - t.finTexto > 24)) {
        malas.push(`${cuando}, apiladas, una firma a ${Math.round(Math.max(...m.tarjetas.map((t) => t.firma - t.finTexto)))} px de su texto`);
      }
    }
    ok(malas.length === 0 && aLaPar === 4,
       `${donde}: a ${aLaPar} anchos lado a lado, las dos firmas en el mismo renglón, y apiladas, cada una tras su texto` + (malas.length ? ` (${malas.join('; ')})` : ''));
  };

  const page = await enLaSala();
  ok(await comp(page, (c) => {
    const par = c.pareja();
    if (!par) return false;
    c.pareja.set([{ ...par[0], texto: 'Abrir la biblioteca los sábados.' }, { ...par[1], texto: [par[1].texto, par[1].texto, par[1].texto].join(' ') }]);
    return true;
  }, 'app-votacion'), 'en la sala, una contribución de un renglón frente a otra el triple de larga');
  await repasar(page, 'en la sala, con las firmas tapadas', true);
  await atrasarDuelo(page);
  await hasta(page, () => !document.querySelector('[data-tapada]'));
  await repasar(page, 'y destapadas', false);
  await page.close();

  const portada = await enLaPortada();
  await portada.evaluate(() => { const t = document.querySelectorAll('main [data-texto-del-voto]')[1]; t.textContent = [t.textContent, t.textContent, t.textContent].join(' '); });
  await repasar(portada, 'en la portada', null);
  await portada.close();
}

// La tarjeta de la portada es la de la sala, pieza a pieza: arriba, el número
// de la contribución y el botón; en medio, el texto; al pie, la firma. Y con
// su forma, la de una papeleta: la esquina de un control, el borde de pelo y
// el pie de la firma a sangre.
console.log('\n— Y la tarjeta de la portada es la de la sala —');
{
  // Las piezas de cada tarjeta, en su orden. La cabecera lleva «Contribución»
  // con su número en la ficha y el botón de elegir.
  const piezas = (page) => page.evaluate(() => [...document.querySelectorAll('main [data-duelo]')].map((t) =>
    [...t.children].map((h) => h.matches('[data-texto-del-voto]') ? 'texto'
      : h.matches('[data-firma]') ? 'firma'
      : /^Contribución\s*\d+$/.test(h.querySelector(':scope > [data-numero]')?.textContent.trim() ?? '')
        && h.querySelector(':scope > [data-numero] > [data-ficha="contribucion"]') && h.querySelector(':scope > button') ? 'cabecera'
      : `otra (${h.tagName.toLowerCase()})`).join(' · ')));
  // El nombre del botón de cada tarjeta, con su número cambiado por «N».
  const nombres = (page) => page.evaluate(() => [...document.querySelectorAll('main [data-duelo]')].map((t) => {
    const numero = t.querySelector('[data-numero] [data-ficha]')?.textContent.trim() ?? '';
    const nombre = t.querySelector('button')?.getAttribute('aria-label') ?? '';
    return numero && nombre.endsWith(' ' + numero) ? nombre.slice(0, -numero.length) + 'N' : nombre;
  }));
  // La firma tapada de cada tarjeta: su alto en renglones, su largo en ems,
  // su radio, su difuminado y su atenuación.
  const tapadas = (page) => page.evaluate(() => [...document.querySelectorAll('main [data-duelo] [data-tapada]')].map((t) => {
    const e = getComputedStyle(t), r = t.getBoundingClientRect();
    const alto = r.height / parseFloat(getComputedStyle(t.parentElement).lineHeight), largo = r.width / parseFloat(e.fontSize);
    return `${alto.toFixed(2)} renglones, ${largo.toFixed(1)} em, radio ${e.borderRadius}, ${e.filter}, opacidad ${e.opacity}`;
  }));
  // Lo que se marca al arrastrar el ratón por el texto de una tarjeta y si eso
  // la elige, y si la elige un clic en que el pulso se mueve una letra.
  const marca = async (page) => {
    const caja = await textoDe(page, 1).boundingBox();
    const arrastrar = async (px) => {
      await page.mouse.move(caja.x + 2, caja.y + 12); await page.mouse.down();
      await page.mouse.move(caja.x + 2 + px, caja.y + 12, { steps: 3 }); await page.mouse.up(); await asentado(page, 300);
      return page.evaluate(() => {
        const texto = getSelection().toString().trim();
        getSelection().removeAllRanges();
        return { texto, elige: !!document.querySelector('main [data-duelo][data-elegida]') };
      });
    };
    return { largo: await arrastrar(160), corto: await arrastrar(8) };
  };
  // La forma de la papeleta (styles.css): la esquina de un control, un borde
  // de pelo y, al pie, la firma tras un filete que va a sangre, de borde a
  // borde, como la casilla de la firma al pie de un impreso. Los colores se
  // miran en su sitio: el escenario de la portada va en la tinta.
  const forma = (page) => page.evaluate(() => [...document.querySelectorAll('main [data-duelo]')].map((t) => {
    const s = getComputedStyle(t), r = t.getBoundingClientRect();
    const pie = t.querySelector('[data-firma]'), sp = getComputedStyle(pie), rp = pie.getBoundingClientRect();
    const sonda = document.createElement('span');
    sonda.style.cssText = 'border: 1px solid var(--color-borde); border-radius: var(--radius-control); outline: 1px solid var(--color-borde-control)';
    t.append(sonda);
    const ss = getComputedStyle(sonda), control = ss.borderTopLeftRadius, pelo = ss.borderTopColor, deControl = ss.outlineColor;
    sonda.remove();
    const borde = parseFloat(s.borderLeftWidth);
    return { papeleta: t.classList.contains('papeleta'), radio: s.borderTopLeftRadius,
             esquina: [s.borderTopLeftRadius, s.borderTopRightRadius, s.borderBottomRightRadius, s.borderBottomLeftRadius].every((x) => x === control),
             borde, color: s.borderTopColor === pelo ? 'pelo' : s.borderTopColor === deControl ? 'control' : s.borderTopColor, filo: s.boxShadow,
             filete: parseFloat(sp.borderTopWidth), delPelo: sp.borderTopColor === pelo,
             aSangre: Math.abs(rp.left - (r.left + borde)) < 0.5 && Math.abs(rp.right - (r.right - borde)) < 0.5 && Math.abs(rp.bottom - (r.bottom - borde)) < 0.5 };
  }));
  const bienFormada = (f) => f.papeleta && f.esquina && f.borde === 1 && f.color === 'pelo' && f.filo === 'none' && f.filete === 1 && f.delPelo && f.aSangre;
  const comoEs = (f) => `${f.papeleta ? 'papeleta' : 'sin su clase'}, esquina ${f.radio}, borde de ${f.borde} px (${f.color}), filo ${f.filo}, filete de ${f.filete} px${f.delPelo ? '' : ' de otro color'}${f.aSangre ? '' : ', y el pie no va a sangre'}`;

  const sala = await enLaSala();
  const deLaSala = await piezas(sala);
  const nombresDeLaSala = await nombres(sala);
  const tapadasDeLaSala = await tapadas(sala);
  await sala.mouse.move(1, 1); await transicionesAcabadas(sala);
  const formaDeLaSala = await forma(sala);
  // Con el ratón encima, la que se puede elegir lo dice en su borde, que pasa
  // al de un control; la otra sigue como estaba.
  await textoDe(sala, 0).hover(); await transicionesAcabadas(sala);
  const conElRaton = await forma(sala);
  await sala.mouse.move(1, 1);
  ok(deLaSala.length === 2 && deLaSala.every((p) => p === 'cabecera · texto · firma'),
     `en la sala, cada tarjeta lleva arriba su número y su botón, luego el texto y al pie la firma (${deLaSala.join(' | ')})`);
  ok(formaDeLaSala.length === 2 && formaDeLaSala.every(bienFormada),
     `  y es una papeleta: la esquina de un control (${formaDeLaSala[0]?.radio}), un borde de pelo de 1 px y, al pie, la firma tras un filete de pelo que va a sangre, de borde a borde`
     + (formaDeLaSala.every(bienFormada) ? '' : ` — ${formaDeLaSala.map(comoEs).join(' | ')}`));
  ok(conElRaton.length === 2 && conElRaton[0].color === 'control' && conElRaton[1].color === 'pelo' && conElRaton.every((f) => f.filo === 'none'),
     `  con el ratón encima, la que se puede elegir lo dice en su borde, que pasa al de un control, sin recuadrarse; la otra sigue como estaba (${conElRaton.map((f) => f.color).join(' y ')})`);

  const page = await enLaPortada();
  const deLaPortada = await piezas(page);
  ok(JSON.stringify(deLaPortada) === JSON.stringify(deLaSala),
     `y en la portada, las mismas piezas en el mismo orden (${deLaPortada.join(' | ')})`);
  await page.mouse.move(1, 1); await transicionesAcabadas(page);
  const formaDeLaPortada = await forma(page);
  ok(formaDeLaPortada.length === 2 && formaDeLaPortada.every(bienFormada) && formaDeLaPortada[0].radio === formaDeLaSala[0]?.radio,
     `  y la misma papeleta: esquina de ${formaDeLaPortada[0]?.radio}, borde de pelo y el pie de la firma a sangre`
     + (formaDeLaPortada.every(bienFormada) ? '' : ` — ${formaDeLaPortada.map(comoEs).join(' | ')}`));
  // Y el botón se llama como en la sala, por el número de su tarjeta: el que
  // dicen el efecto y el anuncio, no un ordinal que solo diría el lector.
  const nombresDeLaPortada = await nombres(page);
  ok(nombresDeLaSala.length === 2 && nombresDeLaSala.every((n) => n.endsWith(' N'))
     && nombresDeLaPortada.join() === nombresDeLaSala.join(),
     `y su botón se llama como el de la sala, por el número de su tarjeta («${nombresDeLaPortada.join('», «')}»)`);
  // Y tapada, la firma es la barra de la sala, la que se encontrará al entrar.
  const tapadasDeLaPortada = await tapadas(page);
  ok(tapadasDeLaSala.length === 2 && tapadasDeLaPortada.join(' | ') === tapadasDeLaSala.join(' | '),
     `y su firma tapada es la barra de la sala (${tapadasDeLaPortada.join(' | ')}; en la sala, ${tapadasDeLaSala.join(' | ')})`);

  // Lo que se ve del rótulo, sin lo que solo se oye, y si la cabecera
  // cabe en un renglón: el botón, a la derecha del número y a su altura.
  const cabeceras = (page) => page.evaluate(() => [...document.querySelectorAll('main [data-duelo]')].map((t) => {
    const numero = t.querySelector('[data-numero]').getBoundingClientRect();
    const boton = t.querySelector('[data-numero] + button');
    const r = boton.getBoundingClientRect();
    let visto = '';
    const paso = document.createTreeWalker(boton, NodeFilter.SHOW_TEXT);
    for (let n = paso.nextNode(); n; n = paso.nextNode()) if (n.parentElement.getBoundingClientRect().width > 1) visto += n.data;
    return { visto: visto.replace(/\s+/g, ' ').trim(), nombre: boton.getAttribute('aria-label'),
             renglon: r.left >= numero.right && Math.abs((r.top + r.bottom) / 2 - (numero.top + numero.bottom) / 2) < 1 };
  }));
  const a1400 = await cabeceras(page);
  ok(a1400.length === 2 && a1400.every((c) => c.visto === 'Votar públicamente' && c.renglon),
     `a 1400 px, cada botón dice «Votar públicamente» entero, en el renglón de su número (${a1400.map((c) => `«${c.visto}»${c.renglon ? '' : ', en otro renglón'}`).join(', ')})`);
  // El rótulo lo decide el ancho de la tarjeta: recién puestas lado a lado, a
  // 520 px, dice «Votar». El nombre no cambia.
  await alAncho(page, 520, 800);
  const a520 = await cabeceras(page);
  const aLaPar = await page.evaluate(() => { const [a, z] = [...document.querySelectorAll('main [data-duelo]')].map((t) => t.getBoundingClientRect()); return Math.abs(a.top - z.top) < 1 && z.left > a.right; });
  ok(aLaPar && a520.length === 2 && a520.every((c) => c.visto === 'Votar' && c.renglon)
     && a520.map((c) => c.nombre).join() === a1400.map((c) => c.nombre).join(),
     `a 520 px, lado a lado y con la tarjeta más estrecha, dice «${a520[0]?.visto ?? ''}» y se sigue llamando «${a520[0]?.nombre ?? ''}»`);

  // Y en la sala, también en el teléfono: entero donde cabe en el renglón de su
  // número, y «Votar» solo donde bajaría de renglón. Se acaba a lo ancho, donde
  // elegir no desplaza la página: abajo se pulsa dos veces en el mismo sitio.
  for (const [ancho, alto, rotulo = 'Votar públicamente'] of [[390, 844], [360, 800], [320, 640, 'Votar'], [844, 390], [1400, 1000]]) {
    await alAncho(sala, ancho, alto);
    const c = await cabeceras(sala);
    ok(c.length === 2 && c.every((x) => x.visto === rotulo && x.renglon && /^Votar públicamente por la contribución \d+$/.test(x.nombre)),
       `en la sala, a ${ancho} × ${alto}, cada botón dice «${c.map((x) => x.visto).join('», «')}», en el renglón de su número${c.every((x) => x.renglon) ? '' : ' (no: baja de renglón)'}`);
  }

  // Y su texto se marca con el ratón, para buscarlo o traducirlo, sin elegir la
  // tarjeta, que se sigue pulsando entera.
  for (const [donde, p] of [['en la sala', sala], ['y en la portada', page]]) {
    const { largo, corto } = await marca(p);
    ok(largo.texto.length > 2 && !largo.elige && corto.elige,
       `${donde}, marcar el texto de una tarjeta no la elige («${largo.texto}»), y un clic con el pulso movido, sí («${corto.texto}»)`);
  }
  await sala.close(); await page.close();
}

// Pulsado, el botón ocupa lo que la marca «Elegida» de la sala, sin el relleno
// ni el borde de botón, que la bajarían de renglón. «Elegida» llega al borde.
console.log('\n— Y elegir no mueve la tarjeta: «Elegida» va a ras, como en la sala —');
{
  // El alto de cada tarjeta y, en la pulsada, lo que le falta a su rótulo para
  // llegar al borde derecho de la cabecera.
  const medir = (page) => page.evaluate(() => [...document.querySelectorAll('main [data-duelo]')].map((t) => {
    const cab = t.firstElementChild, boton = cab?.querySelector('button[aria-pressed="true"]');
    const rotulo = boton && [...boton.childNodes].find((n) => n.nodeType === Node.TEXT_NODE && n.data.trim());
    const r = document.createRange();
    if (rotulo) r.selectNodeContents(rotulo);
    return { alto: t.getBoundingClientRect().height,
             falta: rotulo ? Math.round(cab.getBoundingClientRect().right - r.getBoundingClientRect().right) : null };
  }));
  const malas = [];
  const page = await enLaPortada({ reloj: true });
  const elegirLaPrimera = async () => { await page.locator('main [data-texto-del-voto]').first().click(); await asentado(page, 300); };
  for (const [ancho, alto, letra] of [[320, 568, MUY_GRANDE], [390, 844, ''], [390, 844, MUY_GRANDE], [1024, 768, ''], [1024, 768, MUY_GRANDE], [1400, 900, '']]) {
    const donde = `${ancho} px${letra ? ' con la letra muy grande' : ''}`;
    await alAncho(page, ancho, alto); await conLetra(page, letra);
    // Se espera a que llegue la letra de las tarjetas: `quieto` mira el texto
    // y los nodos, que no cambian al llegar, y con la máquina cargada se
    // mediría con la de respaldo, con un renglón menos.
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    const antes = await medir(page);
    await elegirLaPrimera();
    const despues = await medir(page);
    if (antes.length !== 2 || despues.length !== 2) malas.push(`${donde}, sin las dos tarjetas`);
    else {
      const crece = despues.map((d, i) => Math.round(d.alto - antes[i].alto));
      if (crece.some((c) => c !== 0)) malas.push(`${donde}, elegir cambia el alto de las tarjetas (${crece.join(' y ')} px)`);
      if (despues[0].falta !== 0) malas.push(`${donde}, «Elegida» acaba a ${despues[0].falta ?? '?'} px del borde`);
    }
    await otraVez(page);
  }
  ok(malas.length === 0, 'a seis tamaños, elegir no cambia el alto de ninguna tarjeta, y «Elegida» acaba en el borde derecho de su cabecera'
     + (malas.length ? ' — ' + malas.join('; ') : ''));

  // Y de 320 a 1440 px, con las tres letras: «✓ Elegida» es más ancho que
  // «Votar», y la cabecera de la elegida no pasa de la de la otra.
  const crecidas = [];
  let vistas = 0;
  await elegirLaPrimera();
  for (const [letra, nombre] of [['', 'la normal'], [GRANDE, 'la grande'], [MUY_GRANDE, 'la muy grande']]) {
    await conLetra(page, letra);
    // Arriba del todo. Elegir baja la página, y con ella desplazada, Firefox
    // corrige el desplazamiento en cada ancho para que lo que se ve no se mueva
    // (el anclaje del desplazamiento). Tras diez correcciones seguidas de
    // décimas de píxel, lo apaga y lo avisa en la consola: lo provocaría el
    // barrido, y no la portada.
    await page.evaluate(() => scrollTo(0, 0)); await dosFotogramas(page);
    for (let ancho = 320; ancho <= 1440; ancho += 4) {
      await page.setViewportSize({ width: ancho, height: 900 });
      const [elegida, otra] = await page.evaluate(() => [...document.querySelectorAll('main [data-duelo]')]
        .map((t) => t.firstElementChild.getBoundingClientRect().height));
      vistas++;
      if (elegida > otra + 0.5) crecidas.push(`${ancho} px con ${nombre} (${Math.round(otra)} → ${Math.round(elegida)} px)`);
    }
  }
  await page.close();
  ok(crecidas.length === 0, `y en ${vistas} vistas, de 320 a 1440 px y con las tres letras, la cabecera de la elegida no crece: «Elegida» no baja de renglón`
     + (crecidas.length ? ` — en ${crecidas.length}: ` + crecidas.slice(0, 6).join('; ') : ''));
}

console.log('\n— Y en la sala, elegir no desplaza la página más de lo que les falta a la barra y a las firmas para verse —');
{
  // Elegir lleva el foco a la deslizante, y el navegador centra lo enfocado en
  // cuanto lo cree tapado. Lo justo es lo que le falta a la pista para quedar
  // encima de lo que se clava abajo, con el margen que deja a su anillo
  // (`scroll-margin`, styles.css): cero si ya se veía. O, si es más, lo que la
  // barra clavada tape de las dos tarjetas o, si no caben con la cabecera de la
  // elegida, de esta: al pie llevan la firma, y con las dos a la vista se vota.
  // Y ni la barra ni las tarjetas cambian de alto, ni baja o sube su texto,
  // tampoco con la letra muy grande: «Elegida» ocupa lo que el botón.
  const MEDIDA = conColores(({ px }) => {
    const abajo = innerHeight - px('calc(var(--reserva-abajo, 0px) + var(--reserva-avisos, 0px))');
    const barra = document.querySelector('app-votacion app-barra-confirmar');
    const pieza = barra.querySelector('[role="slider"]') ?? barra.querySelector('[reposo]');
    const r = pieza.getBoundingClientRect();
    // El margen de lo enfocable, medido en una pieza de prueba: antes de elegir
    // la deslizante aún no existe.
    const prueba = document.createElement('button');
    barra.append(prueba); const margen = parseFloat(getComputedStyle(prueba).scrollMarginBottom) || 0; prueba.remove();
    return { y: scrollY, arriba: r.top, falta: Math.max(0, r.bottom + margen - abajo), cabe: r.top >= px('var(--alto-barra-aplicacion, 0px)') - 1 && r.bottom <= abajo + 1,
             alto: barra.getBoundingClientRect().height, foco: document.activeElement?.getAttribute('role'),
             barraDeArriba: px('var(--alto-barra-aplicacion, 0px)'), barra: barra.getBoundingClientRect().top,
             cajas: [...document.querySelectorAll('app-votacion [data-duelo]')].map((t) => { const { top, bottom } = t.getBoundingClientRect(); return [top, bottom]; }),
             tarjetas: [...document.querySelectorAll('app-votacion [data-duelo]')].flatMap((t) => {
               const { top, height } = t.getBoundingClientRect();
               return [height, t.querySelector('[data-texto-del-voto]').getBoundingClientRect().top - top];
             }) };
  });
  const medir = (page) => page.evaluate(MEDIDA);
  // Lo de antes se mide cuando la pulsación llega a la página, y no al pedir el
  // clic. En Firefox, el puntero de Playwright cae a veces unos píxeles por
  // debajo del botón: da la tarjeta por destino y, al reintentar, centra el
  // botón, y ese desplazamiento no es de elegir. Vale la última pulsación, la
  // que Playwright deja pasar.
  const medirAlPulsar = (page) => page.evaluate((medida) => {
    const medirAhora = (0, eval)(`(${medida})`);
    addEventListener('pointerdown', () => { window.__zovAlPulsar = medirAhora(); }, { capture: true });
  }, MEDIDA.toString());
  // Con esta pareja, en un portátil la barra clavada tapa las dos firmas, y en
  // un teléfono pequeño, la de la segunda.
  const LARGAS = ['Propongo abrir la biblioteca los sábados por la mañana, con turnos voluntarios y alguien de la junta.',
                  'Traducir la web al menos a una segunda lengua: hay socios que no leen castellano con soltura.'];
  const malas = [], saltos = [];
  // La última columna, donde la hay, es la tarjeta que se elige de esa pareja;
  // en las demás ventanas se elige la primera de la pareja que salga.
  for (const [ancho, alto, tactil, letra, donde, tapada] of [
    [360, 640, true, '', 'a 360 × 640'], [375, 667, true, '', 'a 375 × 667'], [390, 844, true, MUY_GRANDE, 'a 390 × 844 con la letra muy grande'],
    [844, 390, true, '', 'tumbado, a 844 × 390'], [640, 450, false, '', 'a 640 × 450 (200 %)'],
    [1536, 750, false, '', 'a 1536 × 750'], [1280, 900, false, MUY_GRANDE, 'a 1280 × 900 con la letra muy grande'],
    [1366, 657, false, '', 'en un portátil, a 1366 × 657', 0], [375, 667, true, '', 'a 375 × 667, la segunda', 1],
    [390, 664, true, '', 'a 390 × 664', 0], [375, 553, true, '', 'a 375 × 553, donde no caben las dos'],
  ]) {
    const page = await ir('Participante', 'Votación', null, { viewport: { width: ancho, height: alto }, tactil });
    await activarCuenta(page);
    await page.goto(URL + '/#/votar'); await quieto(page);
    if (tapada !== undefined) {
      await comp(page, (c, textos) => c.pareja.set(c.pareja().map((x, i) => ({ ...x, texto: textos[i] }))), 'app-votacion', LARGAS);
      await quieto(page);
    }
    if (letra) await conLetra(page, letra);
    // Se espera a que llegue la letra de las tarjetas: con la de respaldo, su
    // texto ocupa otros renglones, la barra se mide en otro sitio, y lo que le
    // faltaba a la pista no es lo que le falta al elegir.
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    const antesDelClic = await medir(page);
    await medirAlPulsar(page);
    const cual = tapada ?? 0, boton = page.getByRole('button', { name: /^Votar públicamente/ }).nth(cual);
    // Donde se mira lo que tapa la barra, con el ratón a mano: en Firefox,
    // `click()` mueve antes la página, y ya no la taparía.
    if (tactil) await boton.tap();
    else if (tapada === undefined) await boton.click();
    else { const r = await boton.boundingBox(); await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2); }
    await page.getByRole('slider').waitFor(); await asentado(page, 400);
    const antes = await page.evaluate(() => window.__zovAlPulsar) ?? antesDelClic;
    const despues = await medir(page);
    const salto = Math.round(despues.y - antes.y);
    // El pie más bajo de los dos, donde acaba la última firma.
    const firmas = ({ cajas }) => Math.max(...cajas.map(([, pie]) => pie));
    const [cabecera, pie] = antes.cajas[cual], quedan = firmas(despues) - despues.barra;
    const tapado = [firmas(antes), pie].map((y) => y - antes.barra).find((t) => t > 0 && cabecera - t >= antes.barraDeArriba) ?? 0;
    const justo = Math.max(antes.falta, tapado);
    if (despues.foco !== 'slider') malas.push(`${donde}, el foco no está en la deslizante`);
    if (!despues.cabe) malas.push(`${donde}, la deslizante no se ve entera`);
    if (tapada !== undefined && tapado <= 1) malas.push(`${donde}, antes de elegir la barra no tapaba ninguna firma`);
    if (tapada !== undefined && quedan > 1) malas.push(`${donde}, la barra tapa ${Math.round(quedan)} px del pie de una de las dos, donde va su firma`);
    if (salto > Math.ceil(justo) + 1 || salto < Math.floor(tapado) - 1) malas.push(`${donde}, elegir desplaza ${salto} px y a la pista o a las firmas les faltaban ${Math.round(justo)}`);
    if (Math.abs(despues.alto - antes.alto) >= 1) malas.push(`${donde}, la barra pasa de ${Math.round(antes.alto)} a ${Math.round(despues.alto)} px`);
    const mudan = despues.tarjetas.map((x, i) => Math.round(x - antes.tarjetas[i]));
    if (mudan.some(Boolean)) malas.push(`${donde}, elegir mueve el alto o el texto de las tarjetas (${mudan.join(', ')} px)`);
    if (salto) saltos.push(`${salto} px ${donde}`);
    await page.close();
  }
  ok(malas.length === 0, `a diez tamaños, la deslizante queda enfocada y entera a la vista, con las dos firmas encima, o la de la elegida si no caben, y la página solo se desplaza lo que les faltaba (${saltos.join(', ') || 'nada'}), sin que la barra ni las tarjetas cambien de alto`
     + (malas.length ? ' — ' + malas.join('; ') : ''));
}

// La letra muy grande de la aplicación sobre la del navegador también muy
// grande parte la pista en dos renglones, que no se salen de su borde. La barra
// que la sustituye al elegir crece como ella, para que nada salte tampoco así.
console.log('\n— Y la pista de la barra cabe entera, también con la letra enorme —');
{
  const medir = (page) => page.evaluate(() => {
    const pista = document.querySelector('app-votacion app-barra-confirmar [reposo]');
    const caja = pista.getBoundingClientRect(), r = document.createRange();
    r.selectNodeContents(pista);
    const t = r.getBoundingClientRect();
    return { raiz: getComputedStyle(document.documentElement).fontSize, renglones: r.getClientRects().length, alto: Math.round(caja.height),
             sobra: [Math.round(t.top - caja.top), Math.round(caja.bottom - t.bottom)] };
  });
  const malas = [], vistas = [], altos = [];
  for (const [ancho, alto, letra] of [[320, 640, '150%'], [360, 640, '187.5%'], [390, 844, '187.5%']]) {
    const page = await ir('Participante', 'Votación', null, { viewport: { width: ancho, height: alto }, tactil: true });
    await activarCuenta(page);
    await page.goto(URL + '/#/votar'); await quieto(page);
    await conLetra(page, letra);
    const d = await medir(page);
    vistas.push(`${d.raiz} a ${ancho} px, en ${d.renglones} renglones`);
    if (d.sobra.some((x) => x < 0)) malas.push(`a ${ancho} px y ${d.raiz}, el texto se sale ${d.sobra.map((x) => Math.max(0, -x)).join(' px por arriba y ')} px por abajo`);
    await page.getByRole('button', { name: /^Votar públicamente/ }).first().tap();
    altos.push([d.alto, Math.round((await page.getByRole('slider').boundingBox()).height)]);
    await page.close();
  }
  ok(malas.length === 0 && vistas.some((v) => /en 2 renglones/.test(v)),
     `con la raíz a 24 y a 30 px, el texto de la pista cabe entre sus bordes (${vistas.join('; ')})`
     + (malas.length ? ' — ' + malas.join('; ') : ''));
  ok(altos.every(([pista, barra]) => pista > 56 && barra === pista), `y la barra que la sustituye al elegir mide lo mismo (${altos.map((a) => a.join(' y ')).join('; ')} px)`);
}

// Tras votar, el foco va a la primera tarjeta de la pareja nueva, que se ve y
// se oye desde la cabecera, con el número que dirá la barra, hasta el pie, con
// la firma. Si ya se ve, la página no se mueve; si no, se baja lo justo. Donde
// la tarjeta no cabe ni hasta el primer renglón del texto, ese renglón queda
// justo sobre lo que se clava abajo, y la cabecera cede.
console.log('\n— Y tras votar, la pareja nueva se ve desde su cabecera, sin mover lo que ya se ve —');
{
  const medir = (page) => page.evaluate(() => {
    const raiz = getComputedStyle(document.documentElement);
    const t = document.querySelector('app-votacion [data-duelo]'), texto = t.querySelector('[data-texto-del-voto]');
    const x = texto.getBoundingClientRect();
    return { y: Math.round(scrollY), arriba: parseFloat(raiz.scrollPaddingTop), abajo: innerHeight - parseFloat(raiz.scrollPaddingBottom),
             tarjeta: t.getBoundingClientRect().top, pie: t.getBoundingClientRect().bottom, cabecera: t.firstElementChild.getBoundingClientRect().top,
             texto: [x.top, x.bottom], renglon: x.top + parseFloat(getComputedStyle(texto).lineHeight), foco: document.activeElement === t,
             barra: document.querySelector('app-votacion app-barra-confirmar').getBoundingClientRect().top,
             par: window.ng.getComponent(document.querySelector('app-votacion')).pareja()?.map((p) => p.id).join('-') };
  });
  // Antes de votar, la página: al final, en lo alto, sin mover, con la cabecera
  // de la primera a 10 px bajo la barra de arriba o con el final de su texto
  // 15 px sobre la de abajo.
  const colocar = {
    final: () => scrollTo(0, document.documentElement.scrollHeight),
    alto: () => scrollTo(0, 0),
    quieta: () => {},
    cabecera: () => {
      const t = document.querySelector('app-votacion [data-duelo]');
      scrollBy(0, t.getBoundingClientRect().top - parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) - 10);
    },
    barra: () => {
      const texto = document.querySelector('app-votacion [data-duelo] [data-texto-del-voto]');
      scrollBy(0, texto.getBoundingClientRect().bottom - document.querySelector('app-votacion app-barra-confirmar').getBoundingClientRect().top + 15);
    }
  };
  colocar.renglon = colocar.cabecera;
  // Cada pareja que se sirva, con los mismos dos textos: la de antes del voto y
  // la de después se pintan igual, y lo que se mide es la regla de la sala y no
  // la pareja que toque. Con ellos se eligieron las ventanas: con una pareja de
  // otros largos, sin bajar la página la sala bajaría lo justo para verla, y
  // desde el final la cabecera podría verse ya antes de votar.
  const PAREJA = ['Propongo abrir la biblioteca los sábados por la mañana, con turnos voluntarios.',
                  'Traducir la web al menos a una segunda lengua: hay socios que no leen castellano con soltura.'];
  const malas = [];
  for (const [ancho, alto, letra, tactil, donde, como] of [
    [360, 640, MUY_GRANDE, true, 'a 360 × 640 con la letra muy grande', 'final'],
    [390, 844, '150%', true, 'a 390 × 844 con la del navegador muy grande', 'final'],
    [844, 390, MUY_GRANDE, true, 'tumbado, a 844 × 390, con la letra muy grande', 'final'],
    [844, 390, '', true, 'tumbado, a 844 × 390', 'final'],
    [667, 375, '150%', true, 'tumbado, a 667 × 375, con la del navegador muy grande, donde la tarjeta no cabe', 'final'],
    [1280, 600, '', false, 'en un escritorio de 1280 × 600', 'final'],
    [1280, 600, '', false, 'en un escritorio de 1280 × 600, sin bajar la página', 'quieta'],
    [1366, 657, '', false, 'en un portátil de 1366 × 657, desde lo alto de la página, donde la barra tapa las firmas', 'alto'],
    [844, 390, '', true, 'tumbado, a 844 × 390, sin bajar la página', 'quieta'],
    [1280, 500, '150%', false, 'en un escritorio de 1280 × 500 con la letra muy grande y la cabecera a la vista', 'cabecera'],
    [1280, 600, '200%', false, 'en un escritorio de 1280 × 600 con la letra al doble y la cabecera a la vista, donde la tarjeta no cabe ni hasta el primer renglón', 'renglon'],
    [360, 640, '150%', true, 'a 360 × 640 con la del navegador muy grande y el final del texto justo sobre la barra, que al votar crece', 'barra'],
  ]) {
    const page = await ir('Participante', 'Votación', null, { viewport: { width: ancho, height: alto }, tactil });
    await activarCuenta(page);
    // Antes de entrar en la sala, que pide la primera al montarse.
    await svcCon(page, (s, textos) => {
      const propia = s.proponerComparacion.bind(s);
      s.proponerComparacion = () => { const par = propia(); return par && [{ ...par[0], texto: textos[0] }, { ...par[1], texto: textos[1] }]; };
    }, PAREJA);
    await page.goto(URL + '/#/votar'); await quieto(page);
    if (letra) await conLetra(page, letra);
    await page.locator('app-votacion [data-duelo]').nth(1).locator('button').focus();
    await page.keyboard.press('Enter');
    await page.getByRole('slider').waitFor(); await asentado(page, 400);
    await atrasarDuelo(page); await asentado(page, 400);
    await page.evaluate(colocar[como]); await dosFotogramas(page);
    const antes = await medir(page);
    // Con el teclado, desde la deslizante y sin moverla.
    await page.evaluate(() => document.querySelector('app-votacion [role="slider"]').focus({ preventScroll: true }));
    await page.keyboard.press('End');
    await page.waitForFunction((par) => window.ng.getComponent(document.querySelector('app-votacion')).pareja()?.map((p) => p.id).join('-') !== par, antes.par);
    await asentado(page, 600);
    const d = await medir(page);
    // Lo que cabe entre la barra de arriba y lo que se clava abajo, desde lo
    // alto de la tarjeta: el texto entero, o al menos su primer renglón.
    const hueco = d.abajo - d.arriba, cabe = d.texto[1] - d.tarjeta <= hueco, cabeElRenglon = d.renglon - d.tarjeta <= hueco;
    // Con el foco en la deslizante, antes de votar, lo clavado abajo cuenta
    // menos (styles.css): lo que cabe se mide tras el voto, que no lo cambia.
    if (como === 'final' && antes.cabecera >= antes.arriba) malas.push(`${donde}, antes de votar la cabecera de la primera ya se veía`);
    if (como === 'alto' && antes.pie <= antes.barra + 1) malas.push(`${donde}, antes de votar la barra no tapaba la firma`);
    // Con la misma pareja, la nueva se pinta donde estaba la de antes: sin bajar
    // la página, si aquella se veía entera, esta también.
    if (como === 'quieta' && !(antes.tarjeta >= d.arriba - 1 && antes.texto[1] <= d.abajo + 1)) malas.push(`${donde}, antes de votar la primera no se veía entera`);
    if (como === 'quieta' && d.y === antes.y && !(d.tarjeta >= d.arriba - 1 && d.texto[1] <= d.abajo + 1)) malas.push(`${donde}, sin bajar la página la primera no se ve entera`);
    if (como === 'cabecera' || como === 'renglon') {
      if (Math.abs(antes.tarjeta - antes.arriba - 10) > 1) malas.push(`${donde}, antes de votar la tarjeta no estaba a 10 px bajo la barra de arriba`);
      if (como === 'cabecera' && (cabe || !cabeElRenglon)) malas.push(`${donde}, la tarjeta ${cabe ? 'cabe entera' : 'no cabe ni hasta el primer renglón'}`);
      if (como === 'renglon' && cabeElRenglon) malas.push(`${donde}, la tarjeta cabe hasta el primer renglón`);
    }
    if (como === 'barra') {
      if (Math.abs(antes.barra - antes.texto[1] - 15) > 1) malas.push(`${donde}, antes de votar el final del texto no estaba 15 px sobre la barra`);
      if (d.barra >= antes.texto[1] || !cabe) malas.push(`${donde}, ${cabe ? 'la barra no crece por encima del final del texto' : 'la tarjeta no cabe'}`);
    }
    if (!d.foco) malas.push(`${donde}, el foco no está en la primera tarjeta`);
    if (cabeElRenglon && d.tarjeta < d.arriba - 1) malas.push(`${donde}, la cabecera de la primera queda ${Math.round(d.arriba - d.tarjeta)} px bajo la barra de arriba`);
    if (como === 'cabecera' && d.tarjeta > d.arriba + 1) malas.push(`${donde}, la página no baja lo que puede sin tapar la cabecera: queda a ${Math.round(d.tarjeta - d.arriba)} px de la barra de arriba`);
    if (cabe ? d.texto[1] > d.abajo + 1 : d.renglon > d.abajo + 1) malas.push(`${donde}, ${cabe ? 'su texto' : 'su primer renglón'} acaba bajo lo que se clava abajo`);
    if (d.pie - d.tarjeta <= hueco && d.pie > d.abajo + 1) malas.push(`${donde}, su firma acaba ${Math.round(d.pie - d.abajo)} px bajo lo que se clava abajo`);
    if (!cabeElRenglon && d.renglon < d.abajo - 1) malas.push(`${donde}, el primer renglón queda ${Math.round(d.abajo - d.renglon)} px sobre lo que se clava abajo: la cabecera cede más de lo que falta`);
    if (como === 'quieta' && d.y !== antes.y) malas.push(`${donde}, la página se movió ${d.y - antes.y} px`);
    await page.close();
  }
  ok(malas.length === 0, 'votado en siete ventanas, desde el final de la página, desde lo alto o sin moverla, el foco queda en la primera tarjeta de la pareja nueva, que se ve de la cabecera a la firma o, si no cabe, desde el primer renglón de su texto; la página se mueve solo lo que hace falta para eso'
     + (malas.length ? ' — ' + malas.join('; ') : ''));
}

// Tras el último voto no sale otra pareja: el foco va al título del cartel que
// lo dice, y no a la sala, que se llama como antes de votar.
await seccion('Y tras el último voto, el foco va al cartel que dice que no quedan más', ir('Participante', 'Votación'), async (page) => {
  await activarCuenta(page);
  await svc(page, (s, atrasar) => {
    while (s.actividadPropia().votosDados < s.limiteEfectivo() - 1) {
      const [a, b] = s.proponerComparacion();
      atrasar(s); s.votar(a.id, b.id);
    }
  });
  await page.goto(URL + '/#/votar'); await quieto(page);
  await atrasarDuelo(page); await asentado(page, 400);
  await page.getByRole('button', { name: /^Votar públicamente/ }).first().focus();
  await page.keyboard.press('Enter');
  await page.getByRole('slider').waitFor(); await asentado(page, 400);
  await page.keyboard.press('End');
  await page.locator('app-votacion app-cartel').waitFor(); await asentado(page, 400);
  const foco = await page.evaluate(() => `${document.activeElement?.tagName} ${document.activeElement?.textContent.trim()}`);
  ok(foco === 'H2 Ya has emitido todos tus votos', `votado con el teclado el último, el foco queda en «${foco.slice(0, 60)}»`);
});

// Y responde a la vista: «Elegida» sale arriba, en la cabecera de la tarjeta
// pulsada, y en el teléfono el pie que lo presenta, las dos tarjetas y lo que
// deja el voto (el marcador y su renglón) caben en una pantalla (antes de
// elegir, con una elegida y destapadas), para que quien elige la primera vea
// lo que pasa. Con la letra muy grande, el pie ya no cabe con todo ello: cabe
// de la cabecera de la primera tarjeta al renglón, con un rem de aire a cada
// lado, que es adonde lleva la página al elegir.
await seccion('Y el duelo de la portada responde a la vista', enLaPortada({ viewport: { width: 390, height: 844 }, reloj: true }), async (page) => {
  // Del pie, antes del par, a lo que deja el voto, justo después; y desde la
  // primera tarjeta. Sin tarjetas de la sala no hay par que medir.
  const bloque = (page) => page.evaluate(() => {
    const par = document.querySelector('main [data-duelo]')?.parentElement;
    const explicacion = par?.previousElementSibling, estado = par?.nextElementSibling;
    if (!explicacion || !estado) return { alto: NaN, desdeElPar: NaN, vista: innerHeight, explica: false, dice: false };
    const fin = estado.getBoundingClientRect().bottom;
    return { alto: Math.round(fin - explicacion.getBoundingClientRect().top),
             desdeElPar: Math.round(fin - par.getBoundingClientRect().top + 2 * parseFloat(getComputedStyle(document.documentElement).fontSize)),
             vista: innerHeight,
             explica: explicacion.matches('figcaption') && /^Dos contribuciones de ejemplo, sin sus firmas: las destapa un reloj/.test(explicacion.textContent.trim()),
             dice: estado.matches('[data-efecto]') && /misma puntuación|destapan dentro|ha destapado/.test(estado.innerText) };
  });
  for (const letra of ['', MUY_GRANDE]) {
    const cual = letra ? 'con la letra muy grande' : 'con la letra normal';
    await conLetra(page, letra);
    const medidas = [['sin elegir', await bloque(page)]];
    await page.locator('main [data-texto-del-voto]').nth(1).click(); await asentado(page, 300);
    const elegida = await page.evaluate(() => {
      const t = document.querySelectorAll('main [data-duelo]')[1];
      const boton = t?.firstElementChild?.querySelector('button[aria-pressed="true"]');
      const texto = t?.querySelector('[data-texto-del-voto]');
      return !!boton && !!texto && boton.textContent.trim() === 'Elegida'
        && boton.getBoundingClientRect().bottom <= texto.getBoundingClientRect().top;
    });
    ok(elegida, `${cual}, «Elegida» sale arriba, en la cabecera de la tarjeta pulsada, antes de su texto`);
    medidas.push(['con una elegida', await bloque(page)]);
    await page.clock.runFor(5000); await asentado(page, 300);
    medidas.push(['destapadas', await bloque(page)]);
    const cabe = (m) => letra ? m.desdeElPar <= m.vista : m.alto <= m.vista;
    const malas = medidas.filter(([, m]) => !m.explica || !m.dice || !cabe(m));
    ok(malas.length === 0,
       `  y a 390 × 844, ${letra ? 'de la primera tarjeta al renglón, con su aire' : 'el pie, las dos tarjetas y lo que deja el voto'} caben en sus ${medidas[0][1].vista} px: `
       + medidas.map(([e, m]) => `${e}, ${letra ? m.desdeElPar : m.alto}${m.explica && m.dice ? '' : ' (sin el pie delante o lo que deja el voto detrás)'}`).join('; '));
    await otraVez(page);
  }
});

// Y del gesto a la cuenta. Destapadas las firmas, el renglón del duelo dice lo
// que dejaría ese voto, con los números de sus tarjetas y las cifras del
// marcador. La cuenta que da esas cifras va más abajo, plegada con la fórmula
// tras «Cómo se calcula». Se comprueba la que escribe (cada fracción da lo que
// dice) sin copiar aquí la regla, que sería un oráculo de sí misma: el
// suavizado escrito lo ata `compila` al de `nucleo.ts`.
await seccion('Y destapadas las firmas, el duelo dice lo que haría ese voto, y la fórmula, su cuenta', enLaPortada({ reloj: true }), async (page) => {
  // Lo que deja el voto se dice una vez, junto a su causa.
  const renglon = () => page.evaluate(() => {
    const r = document.querySelector('main [data-renglon-del-voto]')?.cloneNode(true);
    r?.querySelectorAll('button').forEach((boton) => boton.remove());
    return r ? r.textContent.replace(/\s+/g, ' ').trim() : null;
  });
  const veces = () => page.locator('main [data-renglon-del-voto]').count();
  const numeros = await numerosDe(page);
  const dos = (x) => x.toFixed(2).replace('.', ',');
  ok(await veces() === 0, 'sin elegir, el duelo no dice lo que dejaría ningún voto');
  await page.locator('main [data-texto-del-voto]').first().click(); await hasta(page, pulsadoEnLaPortada, 0);
  ok(await renglon() === null, 'ni con el reloj en marcha, que solo cuenta lo que falta: lo enseña el marcador');
  await page.clock.runFor(5000); await hasta(page, () => !document.querySelector('main [data-duelo] [data-tapada]'));
  const dichos = [];
  for (const [lado, i, pulsar] of [['la primera', 0, null],
                                  ['la segunda', 1, () => page.locator('main [data-duelo] button').nth(1).click()]]) {
    if (pulsar) { await pulsar(); await hasta(page, pulsadoEnLaPortada, i); }
    const t = await renglon();
    const [sube, aCuanto, baja, aCuantoBaja] = efectoDe(t ?? '');
    dichos.push([aCuanto, aCuantoBaja]);
    ok(/^El reloj ha destapado/.test(t ?? '') && !/más abajo|más arriba|la fórmula/.test(t ?? ''),
       `elegida ${lado} y destapadas, el renglón cuenta lo que pasó y no remite a otro sitio: «${t ?? 'nada'}»`);
    ok(numeros.length === 2 && sube === numeros[i] && baja === numeros[1 - i] && cifra(aCuanto) > cifra(aCuantoBaja),
       `  y nombra a cada una por el número de su tarjeta: la ${sube ?? '?'}, la elegida, sube a ${aCuanto ?? '?'}, y la ${baja ?? '?'}, la otra, baja a ${aCuantoBaja ?? '?'}`);
    ok(await veces() === 1, '  y se dice una sola vez en la portada');
  }

  // La cuenta, plegada con la fórmula: no se ve hasta abrirla.
  const cuenta = page.locator('[aria-labelledby="quien-te-lee"] [data-cuenta-del-voto]');
  const abrir = page.getByRole('button', { name: 'Cómo se calcula' });
  ok(await abrir.getAttribute('aria-expanded') === 'false' && !(await cuenta.isVisible()),
     'la cuenta del voto va plegada con la fórmula, tras «Cómo se calcula»');
  await abrir.click(); await hasta(page, () => document.querySelector('[data-cuenta-del-voto]')?.checkVisibility()); await transicionesAcabadas(page);
  // Lo que se lee, sin lo que solo se oye; y lo que se oye, del árbol de
  // accesibilidad.
  const escrita = await cuenta.evaluate((p) => {
    const c = p.cloneNode(true);
    c.querySelectorAll('.sr-only').forEach((oculto) => oculto.remove());
    return c.textContent.replace(/\s+/g, ' ').trim();
  });
  // Cada fracción escrita, con lo que da y lo que dice que da.
  const cuentas = [...escrita.matchAll(/\((\d+) \+ (\d+)\) \/ \((\d+) \+ (\d+)\) = (\d+,\d\d)/g)]
    .map((m) => ({ favor: +m[1], contra: +m[3], da: (+m[1] + +m[2]) / (+m[3] + +m[4]), dice: cifra(m[5]) }));
  const [elegida, otra] = cuentas;
  ok(cuentas.length === 2 && elegida.favor === 1 && elegida.contra === 0 && otra.favor === 0 && otra.contra === 1
     && /la elegida suma un voto a favor/.test(escrita) && /La otra, con uno en contra,/.test(escrita),
     `abierta, enseña la cuenta del voto del duelo: la elegida, con uno a favor, y la otra, con uno en contra («${escrita}»)`);
  ok(!!elegida && !!otra && dos(elegida.da) === dos(elegida.dice) && dos(otra.da) === dos(otra.dice) && elegida.dice > otra.dice,
     `  y cada fracción da lo que dice: ${elegida ? dos(elegida.dice) : '?'} y ${otra ? dos(otra.dice) : '?'}`);
  ok(!!elegida && !!otra && dichos.length === 2 && dichos.every(([sube, baja]) => sube === dos(elegida.dice) && baja === dos(otra.dice)),
     `  que son las cifras del renglón del duelo, se elija la que se elija (${dichos.map((d) => d.join(' y ')).join('; ')})`);
  // Y se oye como la fórmula, con palabras: lo que solo se oye va sin signos,
  // que el lector calla o dice a su manera. Las cuentas oídas son las que se
  // leen.
  const o = (await cuenta.ariaSnapshot()).replace(/\s+/g, ' ');
  const oidas = [...o.matchAll(/(\d+) más (\d+), dividido entre (\d+) más (\d+), da (\d+,\d\d)/g)]
    .map((m) => ({ favor: +m[1], contra: +m[3], dice: cifra(m[5]) }));
  ok(oidas.length === 2 && JSON.stringify(oidas) === JSON.stringify(cuentas.map((c) => ({ favor: c.favor, contra: c.contra, dice: c.dice })))
     && !/[/()+=]/.test(o),
     `  y se oye como la fórmula, con palabras («más», «dividido entre», «da»), con las cuentas que se leen y sin signos («${o}»)`);

  // Cada cuenta del párrafo, con el signo que la siga, en cuántos renglones va
  // y cuánto pasa del borde derecho del párrafo, o `null` sin él.
  const lasCuentas = () => page.evaluate(() => {
    const p = document.querySelector('[data-cuenta-del-voto]');
    if (!p) return null;
    const borde = p.getBoundingClientRect().right;
    // El texto del párrafo, nodo a nodo, para tender un rango sobre cada cuenta;
    // sin lo que solo se oye, que no ocupa renglón.
    const nodos = [];
    let todo = '';
    const paso = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
    for (let n = paso.nextNode(); n; n = paso.nextNode()) {
      if (n.parentElement.closest('.sr-only')) continue;
      nodos.push([n, todo.length]); todo += n.data;
    }
    const en = (i) => { const [n, desde] = nodos.findLast(([, d]) => d <= i); return [n, i - desde]; };
    return [...todo.matchAll(/\(\d+ \+ \d+\) \/ \(\d+ \+ \d+\) = \d+,\d\d[.,;:]?/g)].map((m) => {
      const r = document.createRange();
      const [n, o] = en(m.index + m[0].length - 1);
      r.setStart(...en(m.index)); r.setEnd(n, o + 1);
      const trozos = [...r.getClientRects()].filter((q) => q.width > 0);
      return { cuenta: m[0], renglones: new Set(trozos.map((q) => Math.round(q.top))).size,
               sale: Math.round(Math.max(...trozos.map((q) => q.right)) - borde) };
    });
  });

  // Cada cuenta, entera en su renglón con lo que da y con el signo que la
  // sigue (tras una pieza en línea, el punto puede caer solo al renglón
  // siguiente). Se parte en anchos sueltos: se mira de dos en dos píxeles.
  const partidas = [];
  for (const letra of ['', MUY_GRANDE]) {
    await page.evaluate((l) => { document.documentElement.style.fontSize = l; }, letra);
    for (let ancho = 320; ancho <= 1400; ancho += 2) {
      await page.setViewportSize({ width: ancho, height: 1000 });
      const malas = (await lasCuentas())?.filter((c) => c.renglones > 1).map((c) => `«${c.cuenta}»`) ?? ['sin párrafo'];
      if (malas.length) partidas.push(`${ancho} px${letra ? ' con la letra muy grande' : ''}: ${malas.join(', ')}`);
    }
  }
  ok(partidas.length === 0, 'de 320 a 1400 px y con las dos letras, cada cuenta va entera en su renglón, con lo que da y el signo que la sigue'
     + (partidas.length ? ` — partida a ${partidas.length} anchos: ${partidas.slice(0, 3).join('; ')}` : ''));

  // Y si no cabe ni sola en su renglón, se parte, como la orden del
  // verificador: con el espaciado de quien lee (WCAG 1.4.12), a 320 px y con la
  // letra del navegador a 24 px, cada una mide más que el párrafo.
  await page.evaluate(() => { document.documentElement.style.fontSize = '150%'; });
  await page.setViewportSize({ width: 320, height: 1000 });
  const espaciado = await page.addStyleTag({ content: ESPACIADO });
  await dosFotogramas(page);
  const espaciadas = await lasCuentas();
  await espaciado.evaluate((e) => e.remove());
  ok(espaciadas?.length === 2 && espaciadas.every((c) => c.renglones > 1 && c.sale <= 0),
     'y con el espaciado de quien lee, a 320 px y con la letra del navegador a 24 px, parten y ninguna se sale del párrafo: '
     + (espaciadas?.map((c) => `«${c.cuenta}», ${c.sale > 0 ? `${c.sale} px fuera` : `en ${c.renglones} ${c.renglones === 1 ? 'renglón' : 'renglones'}`}`).join('; ') ?? 'sin párrafo'));
  await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
  await alAncho(page, 1400, 1000);

  await page.getByRole('button', { name: 'Repetir el duelo' }).click(); await asentado(page, 300);
  ok(await veces() === 0, '«Repetir el duelo» quita del duelo lo que dejaría el voto, y la portada vuelve a no decirlo');
});

// El marcador enseña lo que deja el voto antes de que se lea: la puntuación de
// cada una, con dos barras a la misma escala. Sin elegir, las dos iguales; al
// elegir, cada barra con su cifra y en su proporción, y la elegida en el
// acento. No se oye: lo dicen el anuncio y, destapadas las firmas, el renglón
// de debajo, con sus mismas cifras.
await seccion('Y el marcador del duelo pinta lo que dirá el renglón', enLaPortada({ reloj: true }), async (page) => {
  const marcador = () => page.evaluate(() => {
    const m = document.querySelector('main section [data-marcador]');
    if (!m) return null;
    // El acento, el de su sitio.
    const acento = getComputedStyle(m).getPropertyValue('--color-acento').trim();
    const sonda = document.createElement('span'); sonda.style.backgroundColor = acento; m.append(sonda);
    const delAcento = getComputedStyle(sonda).backgroundColor; sonda.remove();
    const filas = [...m.querySelectorAll('[data-proporcion]')].map((carril) => ({
      numero: carril.previousElementSibling.textContent.trim(), cifra: carril.nextElementSibling.textContent.trim(),
      ancho: carril.firstElementChild.getBoundingClientRect().width, carril: carril.getBoundingClientRect().width,
      acento: getComputedStyle(carril.firstElementChild).backgroundColor === delAcento
    }));
    return { filas, rotulo: m.firstElementChild.textContent.replace(/\s+/g, ' ').trim(), callado: m.getAttribute('aria-hidden') === 'true',
             bajoElPar: m.parentElement === document.querySelector('main [data-duelo]').parentElement.nextElementSibling,
             conSuRenglon: !!m.nextElementSibling?.matches('[data-renglon-del-duelo]') };
  });
  const numeros = await numerosDe(page);
  const a = await marcador();
  ok(a?.filas.length === 2 && a.filas.every((f, i) => f.numero === numeros[i] && f.cifra === '1,00' && !f.acento)
     && Math.abs(a.filas[0].ancho - a.filas[1].ancho) < 1 && a.filas[0].ancho > 0 && a.filas[0].ancho < a.filas[0].carril && /^Puntuación, sin votos$/.test(a.rotulo),
     `sin elegir, el marcador pinta las dos iguales, sin votos, cada una con el número de su tarjeta («${a?.rotulo}»: ${a?.filas.map((f) => `${f.numero}, ${f.cifra}`).join('; ')})`);
  ok(!!a?.callado && a.bajoElPar && a.conSuRenglon, '  va justo bajo el par, con su renglón debajo, y no se oye: lo que enseña lo dicen el anuncio y el renglón');
  // Elegida la primera, con el reloj en marcha: el marcador ya se ha movido.
  await page.locator('main [data-duelo] button').first().click(); await hasta(page, pulsadoEnLaPortada, 0); await transicionesAcabadas(page);
  const enMarcha = await marcador();
  ok(enMarcha?.filas[0].acento && cifra(enMarcha.filas[0].cifra) > cifra(enMarcha.filas[1].cifra) && /^Puntuación, con tu voto$/.test(enMarcha.rotulo),
     `al elegir, con el reloj aún en marcha, el marcador ya enseña lo que dejaría el voto («${enMarcha?.rotulo}»: ${enMarcha?.filas.map((f) => `${f.numero}, ${f.cifra}`).join('; ')})`);
  await page.clock.runFor(5000); await hasta(page, () => !document.querySelector('main [data-duelo] [data-tapada]'));
  for (const i of [0, 1]) {
    // La primera ya está elegida, y su botón, pulsado, no responde; a la
    // segunda se cambia de lado.
    if (i) { await page.locator('main [data-duelo] button').nth(i).click(); await hasta(page, pulsadoEnLaPortada, i); await transicionesAcabadas(page); }
    const m = await marcador();
    const renglon = await page.evaluate(() => document.querySelector('main [data-renglon-del-voto]').textContent.replace(/\s+/g, ' '));
    const [sube, aCuanto, baja, aCuantoBaja] = efectoDe(renglon);
    const dichas = { [sube]: aCuanto, [baja]: aCuantoBaja };
    const [elegida, otra] = [m?.filas[i], m?.filas[1 - i]];
    ok(m?.filas.length === 2 && m.filas.every((f) => dichas[f.numero] === f.cifra) && /con tu voto/.test(m.rotulo),
       `elegida la ${numeros[i]}, cada barra lleva la cifra que dice el renglón (${m?.filas.map((f) => `${f.numero}, ${f.cifra}`).join('; ')})`);
    ok(!!elegida && !!otra && elegida.acento && !otra.acento && Math.abs(elegida.ancho / otra.ancho - cifra(elegida.cifra) / cifra(otra.cifra)) < 0.05 && elegida.ancho <= elegida.carril + 0.5,
       `  y la elegida, en el acento, mide ${elegida && otra ? (elegida.ancho / otra.ancho).toFixed(2).replace('.', ',') : '?'} veces lo que la otra, como sus cifras, sin salirse de su carril`);
  }
});

// Cada efecto, junto a su causa: lo que deja el voto (el marcador y su
// renglón) va justo bajo el par, sin nada en medio, a menos de 80 px del pie
// de las tarjetas, en las ventanas en que `movil` mira la primera pantalla.
//
// Y lo que se mueve, con el clic: destapar no mueve nada en ninguna ventana,
// porque el renglón guarda desde que se elige el sitio de su estado más largo.
// Desde 1024 px lo guarda desde el principio, y tampoco elegir mueve nada.
console.log('\n— Y lo que dejaría el voto se lee junto al duelo, sin desplazarse —');
{
  const medir = (page) => page.evaluate((EL_GESTO) => {
    const par = document.querySelector('main [data-duelo]')?.parentElement;
    const pie = par?.previousElementSibling, efecto = document.querySelector('main [data-efecto]');
    const renglon = efecto?.querySelector('[data-renglon-del-duelo]');
    // Lo que va entre el par y lo que deja el voto, si algo: ha de ser lo
    // primero que se ve tras él.
    const entre = [];
    for (let x = par?.nextElementSibling; x && x !== efecto; x = x.nextElementSibling) {
      if (x.checkVisibility() && x.getBoundingClientRect().height > 0) entre.push(x.tagName.toLowerCase());
    }
    const sigue = document.querySelector(EL_GESTO).nextElementSibling;
    return {
      efecto: !!efecto && !!renglon, entre,
      // Lo que deja el voto empieza en su marcador, que va sobre el renglón.
      desdeElPar: efecto ? Math.round(efecto.getBoundingClientRect().top - par.getBoundingClientRect().bottom) : NaN,
      pieAEfecto: renglon ? Math.round(renglon.getBoundingClientRect().bottom - pie.getBoundingClientRect().top) : NaN,
      vista: innerHeight, debajo: Math.round(sigue.getBoundingClientRect().top + scrollY),
      hueco: efecto ? Math.round(efecto.getBoundingClientRect().bottom + scrollY) : NaN
    };
  }, EL_GESTO);
  const malas = [], distancias = [];
  const quietas = [];
  const page = await enLaPortada({ reloj: true });
  for (const [ancho, alto, letra = ''] of [[320, 568], [390, 844], [1024, 768], [1400, 900], [844, 390], [568, 320], [1024, 768, MUY_GRANDE], [1400, 900, MUY_GRANDE]]) {
    await alAncho(page, ancho, alto); await conLetra(page, letra);
    const donde = `a ${ancho} × ${alto}${letra ? ' con la letra al ' + letra : ''}`;
    const a = await medir(page);
    await page.locator('main [data-texto-del-voto]').first().click(); await asentado(page, 300);
    const e = await medir(page);
    await page.clock.runFor(5000); await asentado(page, 300);
    const d = await medir(page);
    // Las distancias, con la letra normal, que es la que miden los 80 px.
    if (!letra) for (const [cuando, m] of [['al elegir', e], ['destapadas', d]]) {
      if (!m.efecto) { malas.push(`${donde}, ${cuando}, el duelo no enseña lo que dejaría el voto`); continue; }
      if (m.entre.length) malas.push(`${donde}, ${cuando}, entre el par y lo que deja el voto va ${m.entre.join(', ')}`);
      if (!(m.desdeElPar >= 0 && m.desdeElPar < 80)) malas.push(`${donde}, ${cuando}, lo que deja el voto empieza a ${m.desdeElPar} px del duelo`);
      if (ancho === 390 && !(m.pieAEfecto <= m.vista)) malas.push(`${donde}, ${cuando}, del pie del duelo al final de su renglón van ${m.pieAEfecto} px, más que la vista`);
      distancias.push(m.desdeElPar);
    }
    // Destapar no mueve nada de lo que sigue al duelo, en ninguna ventana.
    if (d.hueco !== e.hueco || d.debajo !== e.debajo) {
      malas.push(`${donde}, destapar mueve lo que sigue: el hueco pasa de acabar en ${e.hueco} a ${d.hueco}, y la banda siguiente de empezar en ${e.debajo} a ${d.debajo}`);
    }
    // Y desde 1024 px, tampoco elegir.
    if (ancho >= 1024 && (e.hueco !== a.hueco || e.debajo !== a.debajo)) {
      malas.push(`${donde}, elegir mueve lo que sigue: el hueco pasa de acabar en ${a.hueco} a ${e.hueco}, y la banda siguiente de empezar en ${a.debajo} a ${e.debajo}`);
    }
    quietas.push(donde);
    await otraVez(page);
  }
  await page.close();
  ok(malas.length === 0 && distancias.length === 12 && quietas.length === 8,
     `en seis ventanas, al elegir y destapadas, lo que deja el voto va justo bajo el par, a ${Math.min(...distancias)}–${Math.max(...distancias)} px, y a 390 × 844, del pie del duelo a su renglón cabe en la vista; `
     + `destapar no mueve nada en ninguna, y desde 1024 px elegir tampoco, también con la letra al 125 %`
     + (malas.length ? ' — ' + malas.join('; ') : ''));
}

// Y se lee sin buscarlo. En el teléfono, como la sala con su barra, la página
// baja lo justo para ver entero lo que deja el voto, hasta el final de su
// renglón, sin que la elegida pierda su cabecera. Donde ya se ve, no se mueve,
// y nunca sube. Sin animaciones, baja al instante.
console.log('\n— Y al elegir, la página baja lo justo para leer lo que dejaría el voto —');
{
  const medir = (page, i) => page.evaluate((i) => {
    const raiz = getComputedStyle(document.documentElement);
    const efecto = document.querySelector('main [data-renglon-del-duelo]');
    return {
      y: Math.round(scrollY), aire: parseFloat(raiz.fontSize),
      arriba: parseFloat(raiz.scrollPaddingTop) || 0, abajo: innerHeight - (parseFloat(raiz.scrollPaddingBottom) || 0),
      cabecera: Math.round(document.querySelectorAll('main [data-duelo]')[i].getBoundingClientRect().top),
      pie: efecto ? Math.round(efecto.getBoundingClientRect().bottom) : NaN
    };
  }, i);
  // Por el DOM: el clic de Playwright desplazaría la página por su cuenta.
  const pulsar = (page, i) => page.evaluate((i) => document.querySelectorAll('main [data-duelo] button')[i].click(), i);
  // Lo que toca tras elegir: el efecto entero con su rem de aire, o la elegida
  // en su sitio más alto. Se evalúa en la página.
  const enSuSitio = (i) => {
    const raiz = getComputedStyle(document.documentElement);
    const aire = parseFloat(raiz.fontSize);
    const efecto = document.querySelector('main [data-renglon-del-duelo]');
    const cabecera = document.querySelectorAll('main [data-duelo]')[i].getBoundingClientRect().top;
    return !!efecto && (efecto.getBoundingClientRect().bottom <= innerHeight - (parseFloat(raiz.scrollPaddingBottom) || 0) - aire + 1
      || Math.abs(cabecera - ((parseFloat(raiz.scrollPaddingTop) || 0) + aire)) <= 1);
  };
  // Como quien ve la primera tarjeta entera: si acaba bajo el borde, se baja
  // hasta su pie.
  const abrir = async (ancho, alto) => {
    const page = await enLaPortada({ viewport: { width: ancho, height: alto } });
    await page.evaluate(() => {
      const r = document.querySelector('main [data-duelo]').getBoundingClientRect();
      if (r.bottom > innerHeight) scrollBy(0, Math.ceil(r.bottom - innerHeight));
    });
    await dosFotogramas(page);
    return page;
  };
  const malas = [], bajadas = [];
  for (const [ancho, alto] of [[320, 568], [390, 844], [1024, 768], [1400, 900], [844, 390], [568, 320]]) {
    const page = await abrir(ancho, alto);
    const donde = `a ${ancho} × ${alto}`;
    const a = await medir(page, 0);
    // El desplazamiento es suave y arranca tras pintarse el efecto: con la
    // máquina cargada, `asentado` daría la página por quieta antes de que se
    // mueva. Se espera a lo que toca y, después, a que pare.
    await pulsar(page, 0); await hasta(page, enSuSitio, 0); await desplazamientoAcabado(page);
    const e = await medir(page, 0);
    const baja = e.y - a.y;
    const entero = e.pie <= e.abajo - e.aire + 1;
    const enLaCabecera = Math.abs(e.cabecera - (e.arriba + e.aire)) <= 1;
    if (baja < 0) malas.push(`${donde}, al elegir la página sube ${-baja} px`);
    if (e.cabecera < e.arriba) malas.push(`${donde}, la elegida pierde su cabecera: empieza a ${e.cabecera} px`);
    if (!entero && !enLaCabecera) malas.push(`${donde}, el efecto acaba a ${e.pie} px, bajo el borde (${e.abajo} px), y la elegida no está en su sitio más alto`);
    // Lo justo: si bajó, el pie del efecto queda a un renglón del borde, o la
    // cabecera, a un renglón de arriba.
    if (baja > 0 && !(Math.abs(e.pie - (e.abajo - e.aire)) <= 1 || enLaCabecera)) {
      malas.push(`${donde}, baja ${baja} px y no lo justo: el efecto acaba a ${e.pie} px de ${e.abajo}`);
    }
    // Donde el renglón ya se veía entero, no se mueve: lo dice la regla de
    // arriba, que solo consiente bajar lo justo. A 1024 px y más también puede
    // bajar: lo que deja el voto va bajo el par, como en el teléfono, y no a
    // su lado.
    bajadas.push(`${donde}, ${baja ? `${baja} px${entero ? '' : ', hasta la cabecera'}` : 'nada'}`);
    // Con todo a la vista, cambiar de lado no la mueve.
    if (ancho === 390) {
      await pulsar(page, 1); await ventana(page, 400, 'cambiar de lado con todo a la vista no mueve la página');
      const c = await medir(page, 1);
      if (c.y !== e.y) malas.push(`${donde}, cambiar de lado con todo a la vista mueve la página ${c.y - e.y} px`);
    }
    await page.close();
  }
  ok(malas.length === 0 && bajadas.length === 6,
     `elegida la primera tarjeta en cuanto se ve entera, la página baja lo justo para leer el efecto con un rem de aire, sin que la elegida pierda su cabecera, y nunca sube (${bajadas.join('; ')}); cambiar de lado con todo a la vista no la mueve`
     + (malas.length ? ' — ' + malas.join('; ') : ''));

  // Sin animaciones, el primer fotograma que se mueve ya es el final.
  const page = await abrir(390, 844);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await pulsar(page, 0);
  const primero = await (await page.waitForFunction(() => scrollY > 0 && Math.round(scrollY), undefined, { polling: 'raf', timeout: 5000 })).jsonValue();
  await asentado(page, 400);
  const final = (await medir(page, 0)).y;
  ok(primero === final, `y sin animaciones baja de golpe: el primer fotograma que se mueve ya está en ${final} px${primero !== final ? `, no en ${primero}` : ''}`);
  await page.close();
}

// La portada vuelve como se dejó. Quien juega el duelo y sigue el enlace de la
// metodología vuelve con «atrás» al duelo jugado, con su voto en el libro, y
// donde estaba; y con el comicio de ejemplo en el momento en que lo dejó y la
// fórmula, que va justo sobre ese enlace, desplegada si la desplegó: plegarla
// de nuevo subiría el enlace. Igual al recargar. Un enlace a la portada la
// estrena, y lo guardado que no cuadra, también.
await seccion('Y al volver a la portada, el duelo sigue como se dejó, y lo demás, también',
  enLaPortada({ viewport: { width: 390, height: 844 }, reloj: true }), async (page) => {
  const estado = () => page.evaluate((EL_GESTO) => {
    const duelo = document.querySelector(EL_GESTO);
    const enlace = [...document.querySelectorAll('main a')].find(a => a.textContent.includes('Metodología algorítmica'));
    return {
      elegida: [...duelo.querySelectorAll('[data-duelo]')].findIndex(d => d.hasAttribute('data-elegida')),
      firmas: [...duelo.querySelectorAll('[data-firma] .firma')].map(f => f.textContent.trim()).join(' y '),
      efecto: duelo.querySelector('[data-renglon-del-voto]')?.textContent.replace(/\s+/g, ' ').trim() ?? '',
      anuncio: duelo.querySelector('[role="status"]')?.textContent.trim() ?? '',
      libro: [...document.querySelectorAll('app-tabla-comparaciones tbody td')].map(t => t.textContent.replace(/\s+/g, ' ').trim()).join(' | '),
      momento: document.querySelector('[data-ejemplo] input:checked')?.closest('label')?.textContent.trim() ?? '',
      formula: [...document.querySelectorAll('main button')].find(b => b.textContent.includes('Cómo se calcula'))?.getAttribute('aria-expanded') ?? '',
      enlace: Math.round(enlace.getBoundingClientRect().top)
    };
  }, EL_GESTO);
  const deVuelta = () => hasta(page, () => location.hash === '#/' && !!document.querySelector('main [data-duelo]'));
  const aLaMetodologia = async () => {
    await page.locator('main a', { hasText: 'Metodología algorítmica' }).click();
    await hasta(page, () => location.hash === '#/metodologia' && !!document.querySelector('main h1'));
  };
  const igual = (a, z) => ['elegida', 'firmas', 'efecto', 'libro', 'momento', 'formula'].every(k => a[k] === z[k]) && Math.abs(a.enlace - z.enlace) <= 1;
  const resumen = (e) => `elegida ${e.elegida}, firmas «${e.firmas}», libro «${e.libro}», el ejemplo en «${e.momento}», la fórmula ${e.formula === 'true' ? 'desplegada' : 'plegada'}, enlace a ${e.enlace} px`;

  await page.locator('main [data-texto-del-voto]').first().click(); await asentado(page, 300);
  await page.clock.runFor(5000); await asentado(page, 300);
  // Y se deja el comicio de ejemplo a mitad y la fórmula desplegada.
  await page.locator('[data-ejemplo] label', { hasText: 'A mitad' }).click();
  await page.getByRole('button', { name: 'Cómo se calcula' }).click();
  await hasta(page, () => document.querySelector('[data-ejemplo] input:checked')?.closest('label')?.textContent.trim() === 'A mitad' && !!document.querySelector('main [data-formula]')?.checkVisibility());
  await transicionesAcabadas(page);
  // La fila del voto en el libro de la portada no filtra nada: sus
  // distintivos no son botones, que serían paradas del tabulador sin efecto.
  const paradas = await page.evaluate(() => [...document.querySelectorAll('app-tabla-comparaciones tbody')].flatMap((t) =>
    [...t.querySelectorAll('a[href], button, input, select, [tabindex]:not([tabindex="-1"])')]
      .map((e) => e.getAttribute('aria-label') || e.textContent.trim())));
  ok(await page.locator('app-tabla-comparaciones tbody tr').count() > 0 && paradas.length === 0,
     'la fila del voto en el libro de la portada no lleva paradas del tabulador' + (paradas.length ? ': ' + paradas.join(', ') : ''));
  // El enlace de la metodología, a media vista, como se sigue al leer.
  await page.evaluate(() => {
    const enlace = [...document.querySelectorAll('main a')].find(a => a.textContent.includes('Metodología algorítmica'));
    scrollBy(0, enlace.getBoundingClientRect().top - innerHeight / 2);
  });
  await dosFotogramas(page);
  const antes = await estado();
  ok(antes.elegida === 0 && antes.firmas && antes.efecto && /Tú$/.test(antes.libro) && antes.momento === 'A mitad' && antes.formula === 'true',
     `jugado el duelo: ${resumen(antes)}`);

  await aLaMetodologia();
  await page.goBack(); await deVuelta(); await quieto(page);
  const atras = await estado();
  ok(igual(atras, antes), `con «atrás», el duelo sigue jugado, con su voto en el libro, el ejemplo y la fórmula como se dejaron, y el enlace pulsado, donde estaba (${resumen(atras)})`);

  await page.goForward(); await hasta(page, () => location.hash === '#/metodologia');
  await page.goBack(); await deVuelta(); await quieto(page);
  ok(igual(await estado(), antes), '  y tras «adelante» y otra vez «atrás», también');

  await page.reload(); await deVuelta(); await quieto(page);
  const recargada = await estado();
  ok(igual(recargada, antes), `  y al recargar (${resumen(recargada)})`);

  // Por un enlace, la portada se estrena: el de la barra de la metodología.
  await aLaMetodologia();
  await page.locator('[data-barra] a', { hasText: 'Zovilop' }).click(); await deVuelta(); await quieto(page);
  const nueva = await estado();
  ok(nueva.elegida === -1 && !nueva.firmas && !nueva.efecto && !/Tú/.test(nueva.libro) && nueva.momento === 'Al cierre' && nueva.formula === 'false',
     `por el enlace de la barra, en cambio, se llega a una portada por estrenar (${resumen(nueva)})`);

  // Con el reloj en marcha, sigue donde iba: al volver, le queda lo que le
  // quedaría, y no los cinco segundos. La hora se fija para contarlo, y luego
  // corre: el reloj se guía por ella, y con la hora quieta no se cumpliría.
  await page.clock.setFixedTime(new Date('2026-10-12T12:59:00Z'));
  await page.locator('main [data-texto-del-voto]').nth(1).click();
  await aLaMetodologia();
  await page.clock.setFixedTime(new Date('2026-10-12T12:59:03Z'));
  await page.goBack(); await deVuelta();
  const enMarcha = await estado();
  ok(enMarcha.elegida === 1 && !enMarcha.firmas && /dentro de 2 segundos/.test(enMarcha.anuncio),
     `con el reloj en marcha, vuelve elegida y tapada, con lo que le queda: «${enMarcha.anuncio}»`);
  await page.clock.setSystemTime(new Date('2026-10-12T12:59:03Z'));
  ok(await hasta(page, () => document.querySelectorAll('main section [data-firma] .firma').length === 2),
     '  y destapa al cumplirse');
  // Y si se cumple mientras está fuera, vuelve destapada, sin esperar. Con la
  // hora del duelo, la de «Repetir el duelo», que lo sirvió de nuevo, y no la
  // del clic.
  await page.clock.setFixedTime(new Date('2026-10-12T12:59:10Z'));
  await page.getByRole('button', { name: 'Repetir el duelo' }).click(); await asentado(page, 300);
  await page.clock.setFixedTime(new Date('2026-10-12T12:59:11Z'));
  await page.locator('main [data-texto-del-voto]').first().click();
  await aLaMetodologia();
  await page.clock.setFixedTime(new Date('2026-10-12T13:00:00Z'));
  await page.goBack(); await deVuelta();
  const cumplido = await estado();
  ok(cumplido.elegida === 0 && cumplido.firmas === 'Marta Ruiz y Jorge Salas' && /12:59:10/.test(cumplido.libro),
     `  y si se cumple mientras está fuera, vuelve destapada, con la hora en que se sirvió el duelo en el libro (${resumen(cumplido)})`);

  // Lo guardado que no cuadra no rompe nada: el duelo, por jugar. Al recargar,
  // el historial guarda al ocultarse la página y al dejarla; se tuerce tras él.
  await page.evaluate(() => {
    const torcer = () => {
      const clave = history.state?.zvSitio;
      const guardados = JSON.parse(sessionStorage.getItem('zovilop.sitios') ?? '[]');
      sessionStorage.setItem('zovilop.sitios', JSON.stringify(guardados.map(g => g[0] === clave ? [g[0], g[1], { elegida: 7, servido: 'ayer' }] : g)));
    };
    addEventListener('pagehide', torcer);
    document.addEventListener('visibilitychange', torcer);
  });
  await page.reload(); await deVuelta(); await quieto(page);
  const torcida = await estado();
  ok(torcida.elegida === -1 && !torcida.firmas && torcida.momento === 'Al cierre' && torcida.formula === 'false',
     `y lo guardado que no cuadra deja la portada por estrenar (${resumen(torcida)})`);
});

// El comicio de ejemplo de «Quién te lee» se recorre en tres momentos, y los
// elige quien lee: son tres radios, con su grupo y sus flechas. Abre por el
// cierre, para enseñar el resultado a quien no lo toque. Nada avanza solo: el
// momento elegido se queda quieto. Cambiarlo no mueve la página ni lo que hay
// sobre las filas, y la frase que lo lee se anuncia. Que las cifras de cada
// momento son las de su cuenta lo mira `concordancia`.
await seccion('Y el comicio de ejemplo se recorre en tres momentos, que elige quien lee',
  enLaPortada({ viewport: { width: 390, height: 844 } }), async (page) => {
  const figura = page.locator('[aria-labelledby="quien-te-lee"] [data-ejemplo]');
  await figura.scrollIntoViewIfNeeded(); await dosFotogramas(page);
  const grupo = figura.getByRole('radiogroup');
  const opciones = await grupo.getByRole('radio').evaluateAll((radios) => radios.map((r) => ({ rotulo: r.closest('label').textContent.trim(), elegida: r.checked })));
  ok(await grupo.count() === 1 && /^Un comicio de ejemplo, por dentro$/.test((await grupo.evaluate((g) => document.getElementById(g.getAttribute('aria-labelledby'))?.textContent ?? '')).trim())
     && opciones.map((o) => o.rotulo).join() === 'Al empezar,A mitad,Al cierre',
     `sus momentos son tres radios de un grupo que se llama como la figura: ${opciones.map((o) => o.rotulo).join(', ')}`);
  ok(opciones.filter((o) => o.elegida).map((o) => o.rotulo).join() === 'Al cierre', 'y abre por el cierre, que es el resultado');
  const mirar = () => page.evaluate(() => {
    const f = document.querySelector('[data-ejemplo]'), frase = f.querySelector('[data-frase-del-ejemplo]');
    const visto = (e) => { const c = e.cloneNode(true); c.querySelectorAll('.sr-only').forEach((x) => x.remove()); return c.textContent.trim(); };
    return { momento: f.querySelector('input:checked')?.closest('label')?.textContent.trim() ?? '',
             duelos: [...f.querySelectorAll('ol > li')].map((li) => Number(visto(li.children[2]))),
             frase: frase.textContent.replace(/\s+/g, ' ').trim(), seAnuncia: frase.getAttribute('role') === 'status',
             y: Math.round(scrollY), filas: Math.round(f.querySelector('ol').getBoundingClientRect().top), foco: document.activeElement?.closest('label')?.textContent.trim() ?? '' };
  });
  const alCierre = await mirar();
  const cuenta = (i) => clasificacionDelEjemplo(votosDelEjemplo(), MOMENTOS_DEL_EJEMPLO[i]).map((f) => f.duelos);
  // Con el ratón, o el dedo, sobre su rótulo.
  await figura.locator('label', { hasText: 'Al empezar' }).click();
  await hasta(page, () => document.querySelector('[data-ejemplo] input:checked')?.closest('label')?.textContent.trim() === 'Al empezar'); await transicionesAcabadas(page);
  const alEmpezar = await mirar();
  ok(alEmpezar.duelos.join() === cuenta(0).join() && alEmpezar.duelos.join() !== alCierre.duelos.join() && alEmpezar.frase !== alCierre.frase && alEmpezar.seAnuncia,
     `pulsar «Al empezar» cambia las filas y la frase, que se anuncia: «${alEmpezar.frase}»`);
  ok(alEmpezar.y === alCierre.y && alEmpezar.filas === alCierre.filas,
     `  sin mover la página ni lo que va sobre las filas (la página, en ${alEmpezar.y} px; las filas, a ${alEmpezar.filas} px)`);
  // Y con el teclado: las flechas recorren el grupo, como en cualquier radio.
  await page.keyboard.press('ArrowRight');
  await hasta(page, () => document.querySelector('[data-ejemplo] input:checked')?.closest('label')?.textContent.trim() === 'A mitad'); await transicionesAcabadas(page);
  const aMitad = await mirar();
  ok(aMitad.foco === 'A mitad' && aMitad.duelos.join() === cuenta(1).join(),
     `con la flecha derecha se pasa a «${aMitad.momento}», con sus filas: «${aMitad.frase}»`);
  // Nada avanza solo: el momento elegido se queda.
  await ventana(page, 1500, 'el momento elegido del comicio de ejemplo no avanza solo');
  const despues = await mirar();
  ok(despues.momento === 'A mitad' && despues.duelos.join() === aMitad.duelos.join() && despues.y === aMitad.y,
     '  y ahí se queda: nada avanza solo ni mueve la página');
});

// El traductor del navegador (el de Chrome) quita cada nodo de texto y pone en
// su sitio un <font> con el traducido, y vuelve a hacerlo con lo que aparece o
// cambia. Angular sigue con el que tenía: sin `traductor.ts`, el duelo
// siguiente saldría con los textos del anterior, la barra diría el número de la
// otra contribución, y lo que se quita seguiría a la vista. Se imita en
// mayúsculas, y de las tres maneras de poner el <font>: en lugar del texto,
// delante o detrás de él antes de quitarlo.
const TRADUCIR = () => {
  let veces = 0;
  const traducir = (nodo) => {
    const textos = [], paso = document.createTreeWalker(nodo, NodeFilter.SHOW_TEXT);
    for (let n = nodo; n; n = paso.nextNode()) if (n.nodeType === 3 && n.data.trim() && !n.parentElement?.closest('font, script, textarea')) textos.push(n);
    for (const texto of textos) {
      const suyo = document.createElement('font');
      suyo.appendChild(document.createElement('font')).textContent = texto.data.toUpperCase();
      texto[['replaceWith', 'before', 'after'][veces++ % 3]](suyo);
      texto.parentNode?.removeChild(texto);
    }
  };
  traducir(document.body);
  new MutationObserver((cambios) => cambios.forEach((c) => (c.type === 'characterData' ? [c.target] : c.addedNodes).forEach(traducir)))
    .observe(document.body, { childList: true, characterData: true, subtree: true });
};
await seccion('Y con la página traducida por el navegador, cada duelo se lee, y la barra dice el que se vota', enLaSala(), async (page) => {
  const leer = (donde) => page.locator(donde).allInnerTexts().then((ts) => ts.map((t) => t.replace(/\s+/g, ' ').trim()).join(' · '));
  const enLasTarjetas = () => leer('[data-duelo] :is([data-numero], [data-texto-del-voto])');
  const pareja = () => comp(page, (c) => c.pareja().map(({ id, texto }) => ({ id, texto })), 'app-votacion');
  await page.evaluate(TRADUCIR);
  // La cuenta corre, y solo se vuelve a traducir su cifra: si con ella se
  // tradujeran las palabras, parpadearían cada segundo entre dos lenguas.
  await page.evaluate(() => { window.__cuenta = [...document.querySelector('#espera-duelo').children]; });
  const corre = await hasta(page, () => {
    const antes = window.__cuenta, ahora = document.querySelector('#espera-duelo').children;
    return ahora.length === 3 && ahora[1].textContent !== antes[1].textContent && ahora[0] === antes[0] && ahora[2] === antes[2];
  });
  ok(corre, `la cuenta corre, y con ella cambia solo su cifra: «${await leer('#espera-duelo')}»`);
  const [una] = await pareja(), antes = await enLasTarjetas();
  await textoDe(page, 1).click(); await textoDe(page, 0).click(); await asentado(page, 300);
  const barra = await leer('app-deslizador [role=slider] > div > span');
  ok(barra === `GANA ${una.id}`, `al cambiar de lado, la barra dice «${barra}», y la elegida es la ${una.id}`);
  await atrasarDuelo(page);
  ok(await hasta(page, () => !document.querySelector('#espera-duelo').textContent), 'cumplida la espera, su cuenta se va');
  await page.getByRole('slider').press('End'); await asentado(page, 500);
  const suya = (await pareja()).map((p) => `CONTRIBUCIÓN ${p.id} · ${p.texto.toUpperCase()}`).join(' · '), ahora = await enLasTarjetas();
  ok(ahora === suya && ahora !== antes, `y votado, se lee la pareja nueva: «${ahora}»`);
  // En la portada, el rótulo de cada botón se cambia por otro, y el que se
  // quita no se queda a su lado.
  await page.goto(URL + '/#/'); await quieto(page);
  for (const i of [0, 1]) { await page.locator('main [data-texto-del-voto]').nth(i).click(); await hasta(page, pulsadoEnLaPortada, i); }
  const botones = await leer('main [data-duelo] button');
  ok(botones === 'VOTAR PÚBLICAMENTE · ELEGIDA', `y en la portada, cada botón dice solo lo suyo: «${botones}»`);
});

if (!fallos.length) console.log('\nelegir, cambiar de idea y deshacer funcionan, y no se estorban');
await fin();
