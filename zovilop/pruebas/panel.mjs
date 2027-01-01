// El Inicio dice lo que te queda por hacer, y «Ahora», el plazo entero: primero
// el cierre y después lo que queda. Es lo primero que lee quien entra, y con un
// plazo mal dicho podría quedarse sin firmar o sin votar.
//
// Cada cifra del Inicio (el plazo, los votos que quedan, si has firmado) se
// compara con el servicio y con la sala. Y en su primera vista, lo que pasa va
// en el color del texto: el gris no llega a la mitad de las palabras.
import { URL, svc, svcCon, conColores, atrasarFirma, abrirNavegador, quieto, asentado, atrasarDuelo, hasta, activarCuenta, dosFotogramas, transicionesAcabadas, alAncho, letraDeLaCasa, hastaQueLaSala, descargar, descargaQueFalla, CLAVES } from './comun.mjs';
import { fechaDelLimite, horaDeLaZona } from '../src/services/calendario.ts';
import { DIAS_DE_OLVIDO } from '../src/services/reglas.ts';

const { ok, ir, enLaSala, fin } = await abrirNavegador();

// Un día fijo en que el olvido de lo concluido ya cae en el año siguiente: el
// 24 de noviembre de este año, a media mañana.
const NOVIEMBRE = `${new Date().getFullYear()}-11-24T10:00:00Z`;

// El plazo va entero en «Ahora», con el acto: primero el cierre, con su fecha,
// su hora y la zona del comicio, y después lo que queda. La zona se dice cuando
// no es la del navegador: con la pestaña en UTC, se dice; en la del comicio
// (la de la siembra, Europe/Madrid), no. Se fija la de la pestaña en los dos
// casos: con la de la máquina, el resultado dependería de dónde se ejecuta.
console.log('\n— La cuenta atrás de «Ahora» cuadra con el calendario —');
for (const huso of ['UTC', 'Europe/Madrid']) {
  const page = await ir('Participante', 'Votación', null, { huso });
  ok(await activarCuenta(page), `con la pestaña en ${huso} y la cuenta activada, «Ahora» ofrece votar`);
  // La hora del servicio antes y después de leer el renglón: si entre las dos
  // se cruza una hora en punto, lo que queda vale con cualquiera de ellas.
  const antes = await svc(page, (s) => s.ahora());
  const t = (await page.locator('[data-ahora]').innerText()).replace(/\s+/g, ' ');
  const d = await svc(page, (s) => {
    const calendario = s.calendarioDe(s.comicioActivo());
    return { fase: s.fase(), ahora: s.ahora(), cierre: calendario.limites[4], huso: calendario.huso, calendario };
  });
  ok(d.fase === 'Votación' && d.huso === 'Europe/Madrid', `  estamos en Votación, en un comicio de ${d.huso}`);
  const fecha = fechaDelLimite(d.calendario, 'finVotacion').split('-').reverse().join('/');
  const conZona = huso !== d.huso;
  // La zona, con su nombre corriente («, hora de Madrid»), y lo que queda tras
  // una coma.
  const zona = conZona ? `, ${horaDeLaZona(d.huso).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}` : '';
  const m = t.match(new RegExp(`La sala se cerrará el ${fecha} a las 12:00${zona}, (dentro de [^.]+)\\.`));
  ok(!!m, conZona ? `  «Ahora» dice primero cuándo se cierra la sala, con su zona, y después lo que queda: «${t}»`
    : `  «Ahora» dice primero cuándo se cierra la sala, sin repetir la zona, que es la de quien mira, y después lo que queda: «${t}»`);
  // La cuenta va hasta el cierre del calendario comprometido, en días y horas,
  // no hasta una medianoche.
  const cuenta = (ahora) => {
    const falta = Date.parse(d.cierre) - ahora;
    return [Math.floor(falta / 86400000), Math.floor((falta % 86400000) / 3600000)];
  };
  const [dias, horas] = cuenta(d.ahora);
  const c = m?.[1].match(/^dentro de (?:(\d+) días?)?(?: y )?(?:(\d+) horas?)?/);
  const dice = c ? [Number(c[1] || 0), Number(c[2] || 0)].join() : '';
  ok(!!c && (dice === [dias, horas].join() || dice === cuenta(antes).join()),
     `  y cuadra con el calendario: ${dias} d y ${horas} h hasta ${d.cierre} («${m?.[1]}»)`);
  const cabecera = await page.locator('app-cabecera-comicio').innerText();
  ok(!/\bdentro de\b|\bquedan?\b|a las 12:00/.test(cabecera), '  y la cabecera no lo repite');
  await page.close();
}

console.log('\n— En la recta final se cuentan horas, no «dentro de 1 día» —');
{
  // La votación cierra a las 12:00 de su zona: con el reloj a cinco horas y
  // media del cierre, sin recargar, la cuenta baja a horas.
  const page = await ir('Participante', 'Votación', null, { reloj: true });
  ok(await activarCuenta(page), 'con la cuenta activada');
  const falta = await svc(page, (s) => Date.parse(s.calendarioDe(s.comicioActivo()).limites[4]) - s.ahora());
  await page.clock.fastForward(Math.round(falta - 5.5 * 3600000));
  // El reloj falso no congela el sondeo (`quieto` ya funciona con él).
  await asentado(page, 1500);
  const t = await page.locator('[data-ahora]').innerText();
  const d1 = await svc(page, (s) => ({ plazo: s.plazoDelHito('finVotacion'), fase: s.fase() }));
  ok(d1.fase === 'Votación', `la sala sigue abierta (fase: ${d1.fase})`);
  ok(/, dentro de 5 horas y (29|30) minutos$/.test(d1.plazo), `y quedan horas y minutos: «${d1.plazo}»`);
  ok(t.includes(d1.plazo) && !/dentro de 1 día|dentro de 0/.test(t), '«Ahora» lo dice así, no «dentro de 1 día»');
  await page.close();
}

console.log('\n— Con la cuenta sin activar, el Inicio no promete votos —');
{
  const page = await ir('Participante', 'Votación');
  const est = await svc(page, (s) => ({
    verificada: s.miCuentaActivada(),
    quien: s.miNombre(),
    estado: s.estadoDeLaCuenta(s.miNombre()).estado
  }));
  ok(!est.verificada, `${est.quien} llega sin activar (${est.estado})`);
  const sinActivar = await page.locator('main').innerText();
  // El contador se pinta «0/20», en la chapa de su fila, que lleva en otro
  // renglón lo que se oye («0 de 20»): se busca entero en el suyo, para que una
  // fecha («13/09/2026») no pase por contador.
  const filaDeVotos = page.locator('li[app-entrada]').filter({ has: page.locator('h3', { hasText: /^Tus votos$/ }) });
  const chapasDeVotos = await filaDeVotos.locator('[cifra]').allInnerTexts();
  ok(await filaDeVotos.count() === 1 && !chapasDeVotos.some((c) => /^\s*\d+\s*\/\s*\d+\s*$/m.test(c)),
     `la fila de sus votos no enseña contador (${chapasDeVotos.length ? chapasDeVotos.map((c) => `«${c.trim()}»`).join(', ') : 'sin chapa'})`);
  ok(/La sala se abrirá en cuanto actives tu cuenta/.test(sinActivar), 'y dice por qué');
  ok(/Introdúcelo para poder votar\./.test(sinActivar) && !/poder publicar/.test(sinActivar),
     `y que activarla es para votar, y no para publicar, que ya se cerró: «${sinActivar.match(/Introdúcelo[^.]*\./)?.[0] ?? '—'}»`);
  ok(!/Te quedan? \d+ duelo/.test(sinActivar), 'y no promete duelos que no puede juzgar');
  ok(await page.locator('[data-siguiente-paso]').count() === 0,
     'y «Ahora» no le ofrece ir a una sala que no le abre: le pide activar la cuenta');

  await page.goto(URL + '/#/votar'); await quieto(page);
  const sala = await page.locator('main').innerText();
  ok(await page.locator('[data-duelo]').count() === 0 && /Activa tu cuenta/.test(sala) && sala.includes('para poder votar'),
     'la sala confirma que está cerrada para ella: no sirve duelo, y le pide el código ahí mismo');
  ok(await page.locator('main [data-contador]').count() === 0, 'y la sala tampoco le enseña un contador de comparaciones');

  console.log('\n— Activada: el contador del Inicio es el de la sala —');
  await page.goto(URL + '/#/panel'); await quieto(page);
  ok(await activarCuenta(page), 'activa su cuenta con el código que le dieron');

  const d = await svc(page, (s) => ({
    emitidos: s.actividadPropia().votosDados,
    tope: s.limiteEfectivo(),
    ratio: s.config().votosPorParticipante,
    posibles: s.comparacionesPosibles()
  }));
  const t = await page.locator('main').innerText();
  ok(t.includes(`${d.emitidos}/${d.tope}`), `el Inicio enseña ${d.emitidos}/${d.tope}`);
  ok(d.tope === Math.min(d.ratio, d.posibles), `y el tope es el efectivo: mín(${d.ratio} de ratio, ${d.posibles} pares distintos)`);
  ok(new RegExp(`Te quedan ${d.tope - d.emitidos} duelos por juzgar`).test(t), 'y la frase concuerda con la cifra');

  const ahora = page.locator('[data-ahora]');
  const atajo = ahora.locator('[data-siguiente-paso]');
  ok(await atajo.count() === 1 && (await ahora.innerText()).includes(`Te quedan ${d.tope - d.emitidos} duelos por juzgar`),
     '«Ahora» ofrece votar, con los duelos que quedan');
  ok(await atajo.evaluate(e => e.getBoundingClientRect().bottom <= window.innerHeight),
     'y se ve sin desplazarse');
  await atajo.click(); await quieto(page);
  ok(page.url().includes('/votar'), 'y lleva a la sala de votación');

  const quedan = d.tope - d.emitidos;
  const cuenta = `${quedan === 1 ? 'Queda' : 'Quedan'} ${quedan} de ${d.tope} ${d.tope === 1 ? 'comparación' : 'comparaciones'}`;
  ok((await page.locator('main').innerText()).includes(cuenta), `y la sala cuenta lo mismo por lo que queda: «${cuenta}»`);

  console.log('\n— Se vota, y el Inicio se entera —');
  for (let i = 0; i < 3; i++) {
    const elegir = page.getByRole('button', { name: /Votar públicamente/i }).first();
    await elegir.focus();
    await page.keyboard.press('Enter');
    const slider = page.getByRole('slider');
    await slider.waitFor({ state: 'visible' });
    await page.waitForFunction(() => document.activeElement?.getAttribute('role') === 'slider');
    ok(await slider.evaluate(el => document.activeElement === el),
       `voto ${i + 1}: elegir por teclado lleva el foco a la confirmación`);
    // La barra nace bloqueada por la espera del duelo: se atrasa el
    // emparejamiento en vez de esperar. La sala no se entera hasta su
    // siguiente latido, así que la comprobación lo espera.
    await atrasarDuelo(page);
    await hastaQueLaSala(page, (c) => c.esperando() === false, 'app-votacion');
    await slider.press('End');
    await page.waitForFunction(n => {
      const c = window.ng.getComponent(document.querySelector('app-votacion'));
      return c.servicio.actividadPropia().votosDados === n && c.pareja() !== null;
    }, i + 1);
    // El recuento cambia antes de que Angular termine de pintar y enfocar.
    await page.waitForFunction(() => document.activeElement?.hasAttribute('data-duelo'));
    ok(await page.evaluate(() => document.activeElement?.hasAttribute('data-duelo')),
       `voto ${i + 1}: el foco llega a la primera tarjeta de la siguiente comparación`);
  }
  const tras = await svc(page, (s) => ({ emitidos: s.actividadPropia().votosDados, tope: s.limiteEfectivo() }));
  ok(tras.emitidos === 3, `emite ${tras.emitidos} voto(s)`);

  await page.goto(URL + '/#/panel'); await quieto(page);
  const alVolver = await page.locator('main').innerText();
  ok(alVolver.includes(`${tras.emitidos}/${tras.tope}`), `y el Inicio ya marca ${tras.emitidos}/${tras.tope}`);
  ok(new RegExp(`Te quedan? ${tras.tope - tras.emitidos} duelos? por juzgar`).test(alVolver), 'con los que le quedan bien contados');
  await page.close();
}

// Antes de la Votación tampoco: el techo depende de una lista aún sin congelar.
console.log('\n— Con la sala aún cerrada, no hay contador que enseñar —');
{
  const page = await ir('Participante', 'Publicación');
  ok(await activarCuenta(page), 'una cuenta de la casa en Publicación activa la suya');
  const fase = await svc(page, (s) => s.fase());
  await page.goto(URL + '/#/votar'); await quieto(page);
  const sala = await page.locator('main').innerText();
  ok(fase === 'Publicación' && /La votación aún no se ha abierto/.test(sala), `en ${fase}, la sala de votación dice que aún no se ha abierto`);
  ok(await page.locator('main [data-contador]').count() === 0, 'y no enseña ningún contador de comparaciones encima');

  console.log('\n— En Publicación, el Inicio sabe si has firmado —');
  await page.goto(URL + '/#/panel'); await quieto(page);
  const t0 = await page.locator('main').innerText();
  ok(/No tienes ninguna firmada\./.test(t0), 'antes de firmar, lo dice');
  ok(!/Firmada/.test(t0), 'y no se cuelga la medalla');

  await page.goto(URL + '/#/publicar'); await quieto(page);
  // La sala pide cinco minutos entre abrirse y la firma: se atrasa la apertura.
  // La espera la comprueba `reposo`.
  await atrasarFirma(page);
  const area = page.locator('textarea').first();
  await area.fill('Propongo que las actas del comicio se publiquen el mismo día en que se firman.');
  await page.locator('#firma-contribucion').fill(await svc(page, (s) => s.miNombre()));
  await asentado(page, 400);
  await page.getByRole('button', { name: /Firmar públicamente/i }).first().click();
  await asentado(page, 400);
  const slider = page.locator('[role="slider"]').first();
  await slider.focus();
  await slider.press('End');
  await asentado(page, 1000);
  const publicadas = await svc(page, (s) => s.actividadPropia().firmadas);
  ok(publicadas === 1, 'firma su contribución');

  await page.goto(URL + '/#/panel'); await quieto(page);
  const t1 = await page.locator('main').innerText();
  ok(!/No tienes ninguna firmada/.test(t1), 'y el Inicio lo sabe sin entrar a mirarlo');
  // Un acto, un nombre: la sala lo llama editar («Editable hasta…», «Puedes
  // editarla»), y el Inicio también, en su fila y en «Ahora».
  const t1n = t1.replace(/\s+/g, ' ');
  ok(/Puedes editarla o retirarla mientras la sala siga abierta/.test(t1n)
     && /Tu contribución está firmada\. Puedes editarla o retirarla hasta el/.test(t1n),
     'dice «editarla», como las reglas y el acuse de la sala');
  ok(/Firmada/.test(t1), 'con su marca a la vista');

  // Retirarla no deja rastro, y quien la retiró sí firmó: el Inicio dice que no
  // tiene ninguna, y no que no firmara, en esta fase y en las que siguen.
  const retirada = await svc(page, (s) => s.retirar());
  const dichos = [];
  for (const fase of ['Publicación', 'Votación', 'Clasificación']) {
    if (fase !== 'Publicación') await svc(page, (s) => s.viajarDias(s.diasDeFase()));
    await asentado(page, 800);
    const t = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
    dichos.push({ fase, esta: await svc(page, (s) => s.fase()), dice: t.match(/No tienes ninguna (?:contribución )?firmada[^.]*\./)?.[0] ?? '—',
                  desmiente: t.match(/(?:Aún no has firmado|No firmaste)[^.]*\./)?.[0] ?? '' });
  }
  ok(retirada === 'ok' && dichos.every((d) => d.esta === d.fase && d.dice !== '—' && !d.desmiente),
     `y retirada (${retirada}), dice que no tiene ninguna firmada, y no que no firmara: `
     + dichos.map((d) => `en ${d.esta}, «${d.desmiente || d.dice}»`).join('; '));
  await page.close();
}

// Sala de votación con la barra lista y su salida intervenida, para repetir
// gestos reales sin consumir el voto.
const conBarra = async () => {
  const page = await enLaSala();
  // Con el duelo atrasado, para que la barra llegue desbloqueada.
  await atrasarDuelo(page);
  await page.getByRole('button', { name: /Votar públicamente/i }).first().click();
  const slider = page.getByRole('slider').first();
  await slider.waitFor({ state: 'visible' });
  await slider.evaluate(el => {
    window.confirmacionesDePrueba = 0;
    window.ng.getComponent(el.closest('app-deslizador')).confirmada.emit = () => window.confirmacionesDePrueba++;
  });
  // En reposo, la barra y lo pintado: Angular escribe el atributo después de
  // cada cambio, y un «0» leído antes del acuse es el del reposo anterior.
  const reposo = () => page.waitForFunction(() => {
    const el = document.querySelector('[role="slider"]');
    return el.getAttribute('aria-valuenow') === '0'
      && window.ng.getComponent(el.closest('app-deslizador')).posicion() === 0;
  });
  return {
    page, slider, reposo,
    emitted: () => page.evaluate(() => window.confirmacionesDePrueba),
    reset: async () => {
      await reposo();
      await slider.focus();
      await slider.press('Home');
    },
    // El arrastre arranca en el pomo, que vuelve a su sitio con una transición:
    // se espera a que el punto a pulsar sea el pomo, por su cursor.
    coords: async () => {
      await slider.scrollIntoViewIfNeeded();
      const box = await slider.boundingBox();
      const c = { x: box.x + 26, y: box.y + 28, end: box.x + box.width - 30 };
      await page.waitForFunction(({ x, y }) => {
        const el = document.elementFromPoint(x, y);
        return !!el && !!el.closest('app-deslizador') && getComputedStyle(el).cursor === 'grab';
      }, { x: c.x, y: c.y });
      return c;
    }
  };
};

console.log('\n— Una confirmación exige completar el gesto, sin duplicarlo —');
{
  const { page, slider, emitted, reset, reposo, coords } = await conBarra();
  let c = await coords();
  await page.mouse.move(c.x, c.y);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(c.end, c.y, { steps: 5 });
  await page.mouse.up({ button: 'right' });
  ok(await emitted() === 0, 'el botón secundario no confirma');

  await reset(); c = await coords();
  await page.mouse.move(c.x, c.y); await page.mouse.down();
  await page.mouse.move(c.x + 30, c.y); await page.mouse.up();
  await reposo();
  ok(await emitted() === 0 && await slider.getAttribute('aria-valuenow') === '0', 'soltar antes de tiempo vuelve al inicio');

  await reset(); c = await coords();
  await page.mouse.move(c.x, c.y); await page.mouse.down();
  await page.mouse.move(c.end, c.y, { steps: 5 });
  await page.mouse.move(c.end, c.y + 75);
  ok(await emitted() === 0, 'salir de la barra sin soltar no confirma');
  await page.mouse.up();
  ok(await emitted() === 1, 'soltar tras completar el recorrido confirma una sola vez, incluso fuera');

  await reset(); c = await coords();
  await page.mouse.move(c.x, c.y); await page.mouse.down();
  await page.mouse.move(c.end, c.y, { steps: 5 });
  await page.keyboard.press('Escape');
  // Se repinta antes de soltar, para que el orden sea siempre el malo: el gesto
  // ya cortado cuando llega el clic de soltar.
  await asentado(page, 300);
  await page.mouse.up();
  ok(await emitted() === 1, 'Escape cancela el arrastre completo');
  ok(await page.getByRole('slider').count() === 1, 'y solo el arrastre: la elección sigue en pie, con su barra vacía');
  // Y el clic que llega al soltar ese botón no la arma: sin esto, un solo
  // clic más, pasada la pausa, emitiría el voto.
  const armada = () => slider.evaluate(el => window.ng.getComponent(el.closest('app-deslizador')).armada());
  ok(!await armada(), 'tras el Escape, soltar el botón no deja la barra armada');

  // Soltado fuera de la barra, ese clic no llega a ella: el toque siguiente, ya
  // en la barra, la arma como cualquier otro.
  await reset(); c = await coords();
  await page.mouse.move(c.x, c.y); await page.mouse.down();
  await page.mouse.move(c.end, c.y, { steps: 5 });
  await page.keyboard.press('Escape'); await dosFotogramas(page);
  await page.mouse.move(c.end, c.y + 75); await page.mouse.up();
  await reposo();
  const caja = await slider.boundingBox();
  await page.mouse.click(caja.x + caja.width * 0.6, caja.y + caja.height / 2);
  ok(await armada() && await emitted() === 1, 'cortado y soltado fuera, el toque siguiente arma la barra, sin perderse ni confirmar');

  // Con el pulgar movido por las flechas, Escape lo devuelve y la elección
  // sigue, como a mitad de un arrastre.
  await reset();
  for (let i = 0; i < 3; i++) await slider.press('ArrowRight');
  // Angular escribe el atributo después del cambio: con la máquina ocupada,
  // leído al momento aún dice el reposo, «0».
  await hasta(page, () => document.querySelector('[role="slider"]').getAttribute('aria-valuenow') !== '0', undefined, 3000);
  const antes = await slider.getAttribute('aria-valuenow');
  await slider.press('Escape');
  await hasta(page, () => document.querySelector('[role="slider"]')?.getAttribute('aria-valuenow') === '0');
  ok(antes !== '0' && await page.getByRole('slider').count() === 1 && await slider.getAttribute('aria-valuenow') === '0',
     `con las flechas en el ${antes} %, Escape devuelve el pulgar y deja la elección en pie`);

  // Un gesto termina con `lostpointercapture`, posterior al que suelta el
  // puntero.
  await slider.evaluate(el => {
    window.capturaSoltada = false;
    el.addEventListener('lostpointercapture', () => { window.capturaSoltada = true; });
  });
  await reset(); c = await coords();
  await page.mouse.move(c.x, c.y); await page.mouse.down();
  await page.mouse.move(c.end, c.y, { steps: 5 });
  await slider.evaluate(el => el.blur());
  await page.waitForFunction(() => window.capturaSoltada === true);
  await page.mouse.up();
  ok(await emitted() === 1, 'perder el foco cancela el gesto');

  await reset();
  await slider.evaluate(el => {
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
  });
  ok(await emitted() === 2, 'durante el acuse no se duplica la confirmación');
  await reposo();
  await slider.dispatchEvent('keydown', { key: 'End', repeat: true });
  ok(await emitted() === 2, 'mantener End tampoco vuelve a confirmar después del acuse');

  // Perder el foco o cambiar de ancho devuelve la barra a cero: se apunta cuál
  // pasa, para que un fallo diga por qué.
  await reset();
  await slider.evaluate(el => {
    window.rastroDeLaBarra = [];
    el.addEventListener('blur', () => rastroDeLaBarra.push(`foco a ${document.activeElement?.tagName ?? 'nadie'}`));
    new ResizeObserver(() => rastroDeLaBarra.push(`ancho ${el.clientWidth}`)).observe(el);
    el.addEventListener('keydown', e => rastroDeLaBarra.push(`${e.key} en ${el.getAttribute('aria-valuenow')}`));
  });
  for (let i = 0; i < 9; i++) await slider.press('ArrowRight');
  const alNoventa = await page.waitForFunction(() => document.querySelector('[role="slider"]').getAttribute('aria-valuenow') === '90', null, { timeout: 10000 })
    .then(() => true, () => false);
  ok(alNoventa && await emitted() === 2, 'nueve flechas avanzan al 90 % sin confirmar'
    + (alNoventa ? '' : `: ${await page.evaluate(() => rastroDeLaBarra.join(' · '))}`));
  await slider.press('ArrowRight');
  ok(await emitted() === 3, 'la décima flecha confirma sin errores de redondeo');

  await reset(); await slider.press('ArrowRight');
  await slider.evaluate(el => { el.style.width = '40px'; });
  await page.waitForFunction(() => document.querySelector('[role="slider"]').clientWidth === 40);
  await reposo();
  await slider.press('End'); c = await coords();
  await page.mouse.click(c.x, c.y);
  ok(await emitted() === 3, 'una barra sin recorrido no confirma ni con teclado ni con ratón');
  await page.close();
}

console.log('\n— El dedo confirma al levantarse, y no al interrumpirse —');
{
  // Una pestaña por gesto: el navegador no entrega un toque justo tras otro, y
  // no lo dice. Se pregunta por cada paso porque `cdp.send` vuelve cuando el
  // navegador acepta la orden, no cuando la página la procesa.
  const gesto = async (final) => {
    const { page, slider, emitted, reset, coords } = await conBarra();
    await reset();
    const c = await coords();
    const cdp = await page.context().newCDPSession(page);
    const arrastrando = (v) => page.waitForFunction((x) =>
      window.ng.getComponent(document.querySelector('app-deslizador')).arrastrando === x, v);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: c.x, y: c.y }] });
    await arrastrando(true);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: c.end, y: c.y }] });
    await page.waitForFunction(() =>
      document.querySelector('[role="slider"]').getAttribute('aria-valuenow') === '100');
    await cdp.send('Input.dispatchTouchEvent', { type: final, touchPoints: [] });
    await arrastrando(false);
    await cdp.detach();
    const salida = { emitidas: await emitted(), valor: await slider.getAttribute('aria-valuenow') };
    await page.close();
    return salida;
  };

  const interrumpido = await gesto('touchCancel');
  ok(interrumpido.emitidas === 0 && interrumpido.valor === '0',
     `una interrupción táctil cancela y limpia el progreso (${interrumpido.emitidas} confirmaciones, barra a ${interrumpido.valor})`);

  const levantado = await gesto('touchEnd');
  ok(levantado.emitidas === 1,
     `levantar el dedo tras completar el recorrido sí confirma (${levantado.emitidas} confirmaciones)`);
}

console.log('\n— El calendario enseña sus cinco fases a cualquier ancho —');
{
  // Desde 640 px, los cinco hitos con su nombre y sin desplazar; por debajo,
  // cinco tramos y una frase con el actual. La lista se oye entera, con la fase
  // en curso señalada.
  const page = await ir('Participante', 'Votación', '/#/panel');
  const fase = await svc(page, (s) => s.fase());
  for (const ancho of [320, 390, 640, 768, 1024, 1440]) {
    await page.setViewportSize({ width: ancho, height: 900 });
    await dosFotogramas(page);
    const m = await page.evaluate(() => {
      const lista = document.querySelector('app-fases ol[aria-label="Calendario comprometido"]');
      const hitos = [...lista.querySelectorAll(':scope > li')].map((li) => {
        const nombre = li.querySelector('[data-hito]');
        const r = nombre.getBoundingClientRect();
        return { nombre: nombre.textContent.trim(), visto: r.width > 1 && r.height > 1, izq: r.left, der: r.right,
                 vigente: li.getAttribute('aria-current') === 'step' };
      });
      const frase = [...document.querySelectorAll('app-fases > p')].find((p) => p.getClientRects().length);
      return { hitos, frase: frase?.textContent.trim() ?? null, ventana: document.documentElement.clientWidth,
               sobra: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    });
    const vigente = m.hitos.filter((h) => h.vigente);
    ok(m.hitos.length === 5 && vigente.length === 1 && vigente[0].nombre === fase && m.sobra <= 0,
       `a ${ancho} px, cinco fases en la lista y una en curso, «${vigente[0]?.nombre}», sin ensanchar la página`);
    if (ancho >= 640) {
      const fuera = m.hitos.filter((h) => !h.visto || h.izq < 0 || h.der > m.ventana);
      ok(fuera.length === 0 && m.frase === null,
         `y las cinco se ven con su nombre${fuera.length ? `; no: ${fuera.map((h) => h.nombre).join(', ')}` : ''}`);
    } else {
      ok(m.hitos.every((h) => !h.visto) && m.frase?.startsWith(`Fase 4 de 5: ${fase}, hasta el `) && m.frase.endsWith('Después, Clasificación.'),
         `y en su lugar, la frase: «${m.frase}»`);
    }
  }
  await page.close();
}
{
  // Con el comicio concluido, los cinco tramos del teléfono salen llenos. La
  // Clasificación no termina y no tiene avance: su tramo vacío se leería como
  // el de una fase por venir, con la frase diciendo «Fase 5 de 5».
  const page = await ir('Participante', 'Clasificación', '/#/panel');
  await page.setViewportSize({ width: 390, height: 900 });
  await dosFotogramas(page);
  const tramos = await page.evaluate(() => [...document.querySelectorAll('app-fases ol[aria-label="Calendario comprometido"] [data-tramo]')]
    .map((t) => {
      const r = t.querySelector('[data-relleno]').getBoundingClientRect(), caja = t.getBoundingClientRect();
      return { estado: t.dataset.tramo, lleno: caja.width ? Math.round(100 * r.width / caja.width) : 0 };
    }));
  ok(tramos.length === 5 && tramos.every((t) => t.lleno === 100) && tramos[4].estado === 'en-curso',
     `en Clasificación, a 390 px, los cinco tramos van llenos, el último en curso (${tramos.map((t) => `${t.estado} ${t.lleno} %`).join(', ')})`);
  await page.close();
}

console.log('\n— El Inicio del Propietario enseña sus cifras y su cadena enteras a cualquier ancho —');
{
  // Las cuatro cifras de actividad y los cuatro eslabones de la cadena de
  // confianza: de dos en dos en el teléfono y en fila donde caben, sin salirse,
  // sin cortar nombres y en orden de lectura.
  const medir = (page) => page.evaluate(() => {
    const cajas = (sel) => [...document.querySelectorAll(sel)].map((e) => {
      const r = e.getBoundingClientRect();
      const cortado = [...e.querySelectorAll('*')].some((h) => !h.children.length
        && getComputedStyle(h).overflow !== 'visible' && h.scrollWidth > h.clientWidth + 1);
      return { nombre: e.innerText.replace(/\s+/g, ' ').trim(), izq: Math.round(r.left), der: Math.round(r.right), arriba: Math.round(r.top), cortado };
    });
    return { ventana: document.documentElement.clientWidth, sobra: document.documentElement.scrollWidth - document.documentElement.clientWidth,
             cifras: cajas('[data-cifras] > li'), eslabones: cajas('main [data-reparto] > *') };
  });
  const ORDEN = {
    cifras: /^\d+ comicios? desplegados? \d+ personas? registradas? \d+ contribuci\S+ firmadas? \d+ votos? emitidos?$/,
    eslabones: /^\d+ Técnicos? \d+ Anfitri(ón|ones) \d+ Gestor(es)? \d+ con voto$/
  };
  const page = await ir('Propietario', null, '/#/panel-propietario');
  for (const ancho of [390, 768, 1024, 1280, 1440]) {
    await page.setViewportSize({ width: ancho, height: 900 });
    await dosFotogramas(page);
    const m = await medir(page);
    for (const que of ['cifras', 'eslabones']) {
      const piezas = m[que];
      const fuera = piezas.filter((c) => c.izq < 0 || c.der > m.ventana || c.cortado);
      // El orden de lectura (arriba abajo, izquierda a derecha) es el del
      // documento.
      const renglones = [...new Set(piezas.map((c) => c.arriba))];
      const leidas = [...piezas].sort((a, b) => a.arriba - b.arriba || a.izq - b.izq);
      const cuantos = que === 'cifras' ? renglones.length === (ancho >= 1024 ? 1 : 2) : renglones.length <= 2;
      ok(piezas.length === 4 && fuera.length === 0 && m.sobra <= 0 && cuantos
         && leidas.every((c, i) => c === piezas[i]) && ORDEN[que].test(piezas.map((c) => c.nombre).join(' ')),
         `a ${ancho} px, ${que === 'cifras' ? 'las cuatro cifras enteras' : 'los cuatro eslabones enteros'}, en ${renglones.length === 1 ? 'un renglón' : 'dos renglones'} y en su orden` +
         (fuera.length ? ` (fuera o cortadas: ${fuera.map((c) => c.nombre).join(', ')})` : '') + (m.sobra > 0 ? ` (la página ensancha ${m.sobra} px)` : ''));
    }
  }
  await page.close();
}

console.log('\n— Los documentos públicos dicen cuál se ve, cuál aún no y cuál ya no —');
{
  // El censo se publica al abrirse la Votación; los otros tres, al concluir.
  // Solo los publicados enlazan a su pestaña de Transparencia.
  const leer = (page) => page.locator('[data-documentos] li').evaluateAll((lis) => lis.map((li) => ({
    // La coma que solo se oye, tras el nombre: a la vista los separa el sitio.
    texto: li.innerText.replace(/\s+/g, ' ').replace(' ,', ',').trim(), enlace: li.querySelector('a')?.getAttribute('href') ?? null })));
  const votacion = await ir('Participante', 'Votación', '/#/panel');
  const v = await leer(votacion);
  // Una fecha de otro año lleva su año: la siembra se ancla al día en que se
  // ejecuta, y a fin de año la publicación o el olvido caen en otro.
  ok(v.length === 5 && /^Participantes, publicado el \d\d\/\d\d(\/\d{4})?, hasta el \d\d\/\d\d(\/\d{4})?$/.test(v[0].texto) && v[0].enlace?.endsWith('#participantes'),
     `en Votación, el censo publicado y enlazado, con hasta cuándo: «${v[0]?.texto}»`);
  // Y el día es el de la apertura de la Votación, que ya pasó, no el del cierre.
  // Con el patrón de la página, dd/MM: en español, Intl no rellena el día que
  // va solo con el mes, ni con «2-digit» («1/11»), y del 1 al 9 no casaría.
  const dias = await svc(votacion, (s) => {
    const { limites, huso } = s.calendario();
    const dia = (i) => {
      const p = Object.fromEntries(new Intl.DateTimeFormat('es-ES', { timeZone: huso, day: 'numeric', month: 'numeric' })
        .formatToParts(new Date(limites[i])).map((x) => [x.type, x.value]));
      return `${p.day.padStart(2, '0')}/${p.month.padStart(2, '0')}`;
    };
    return { abre: dia(3), cierra: dia(4) };
  });
  ok(dias.abre !== dias.cierra && new RegExp(`^Participantes, publicado el ${dias.abre}(/\\d{4})?,`).test(v[0].texto),
     `el censo se fecha el ${dias.abre}, al abrirse la Votación, y no el ${dias.cierra}, al cerrarse`);
  ok(v.slice(1, 4).every((d) => /se publicará el \d\d\/\d\d(\/\d{4})?$/.test(d.texto) && d.enlace === null),
     'y los otros tres, aún no, sin enlace: ' + v.slice(1, 4).map((d) => `«${d.texto}»`).join(', '));
  ok(/^Registro administrativo/.test(v[4].texto) && v[4].enlace?.endsWith('#administracion'), 'y el registro administrativo, siempre a quien es de la casa');
  // Las filas sin enlace no llevan flecha y le guardan el sitio, para que
  // todas las fechas acaben en el mismo filo.
  const filos = await votacion.locator('[data-documentos] [data-cuando]').evaluateAll((els) =>
    els.map((e) => Math.round(e.getBoundingClientRect().right)));
  ok(filos.length === 5 && filos.every((x) => Math.abs(x - filos[0]) <= 1),
     `y las fechas casan por la derecha, con flecha o sin ella: ${filos.join(', ')} px`);
  // En papel no sale ninguna flecha, ni el sitio que se les guarda: las fechas
  // casan igual, a ras de la lista.
  await votacion.emulateMedia({ media: 'print' });
  const aRas = await votacion.locator('[data-documentos] ul').evaluate((u) => ({
    lista: Math.round(u.getBoundingClientRect().right),
    filos: [...u.querySelectorAll('[data-cuando]')].map((e) => Math.round(e.getBoundingClientRect().right))
  }));
  ok(aRas.filos.length === 5 && aRas.filos.every((x) => Math.abs(x - aRas.lista) <= 1),
     `  y en papel, sin flechas, a ras de la lista: ${aRas.filos.join(', ')} px, y la lista acaba en ${aRas.lista}`);
  await votacion.emulateMedia({ media: 'screen' });
  await votacion.close();

  const clasificacion = await ir('Participante', 'Clasificación', '/#/panel');
  const c = await leer(clasificacion);
  const olvido = await svc(clasificacion, (s) => s.momentoDelOlvido().split(' ')[0].slice(0, 5));
  ok(c.slice(0, 4).every((d) => /publicado el \S+, hasta el /.test(d.texto) && d.texto.includes(`hasta el ${olvido}`) && d.enlace !== null),
     `cerrada la votación, los cuatro publicados y enlazados, hasta el día del olvido: «${c[3]?.texto}»`);
  await clasificacion.getByRole('link', { name: /^Referentes/ }).click(); await quieto(clasificacion);
  ok(clasificacion.url().endsWith('#referentes'), 'y cada uno lleva a su pestaña');
  await clasificacion.close();

  // Y al alta sin cotejar, que no lee la casa, ninguno: Transparencia no se le
  // abre, y su guardián la devolvería a Inicio desde cada enlace. Publicado o
  // no, cada documento va en gris, sin flecha, y debajo se dice por qué.
  const pendiente = await ir('Participante', 'Registro', '/#/panel');
  await svc(pendiente, (s) => { for (let i = 0; i < 60 && s.fase() !== 'Votación'; i++) s.viajarDias(1); });
  await hasta(pendiente, () => /^Participantes\s*,\s*publicado/.test(document.querySelector('[data-documentos] li')?.innerText ?? ''));
  const p = await leer(pendiente);
  const porque = await pendiente.locator('[data-sin-transparencia]').innerText().catch(() => '');
  ok(p.length === 5 && /^Participantes, publicado el /.test(p[0].texto) && p.every((d) => d.enlace === null)
       && /se te abre cuando cotejen tu identidad/.test(porque),
     `sin cotejar, el censo publicado y el registro, sin enlace, y por qué: «${porque}»`);
  const filosSinEnlace = await pendiente.locator('[data-documentos] [data-cuando]').evaluateAll((els) =>
    els.map((e) => Math.round(e.getBoundingClientRect().right)));
  ok(filosSinEnlace.length === 5 && filosSinEnlace.every((x) => Math.abs(x - filosSinEnlace[0]) <= 1),
     `  y sus fechas casan igual: ${filosSinEnlace.join(', ')} px`);
  await pendiente.close();
}

console.log('\n— Y las filas de los documentos tienen todas la misma forma —');
{
  // Con sitio, cada una en un renglón, con las fechas casadas por la derecha;
  // en una columna estrecha (el teléfono, la de al lado de lo propio a
  // 1024 px, la letra grande a 1280), todas con la fecha bajo el nombre, a
  // ras de él, y la flecha en medio de los dos. Si aun así no cabe la fecha
  // (la letra muy grande a 320), se parte por su coma. Cerrada la votación, con
  // las cuatro fechas más largas: el olvido, a seis meses, lleva el año.
  //
  // Lo larga que es cada fecha depende del día en que se ejecuta: la siembra se
  // ancla a él, y solo llevan año las que no son del año en curso. Se fija el
  // día, el 24 de noviembre, con el olvido ya en el año siguiente, y se exige
  // que las cuatro lo lleven: el caso dice qué supone.
  const formas = (page) => page.locator('[data-documentos] .fila-documento').evaluateAll((filas) => filas.map((f) => {
    const n = f.firstElementChild.getBoundingClientRect();
    const fecha = f.querySelector('[data-cuando]');
    const d = fecha.getBoundingClientRect();
    const lineas = Math.round(d.height / parseFloat(getComputedStyle(fecha).lineHeight));
    const trozos = [...fecha.querySelectorAll('span')].map((t) => ({ cajas: t.getClientRects().length, caja: t.getBoundingClientRect() }));
    const porLaComa = lineas === 2 && trozos.length === 2 && trozos.every((t) => t.cajas === 1)
      && trozos[1].caja.top >= trozos[0].caja.bottom - 1 && Math.abs(trozos[1].caja.left - d.left) <= 1;
    const debajo = d.top >= n.bottom - 1, aRas = Math.abs(d.left - n.left) <= 1;
    const flecha = f.querySelector('svg')?.getBoundingClientRect();
    return {
      nombre: f.firstElementChild.textContent.trim(),
      forma: !debajo ? (lineas === 1 ? 'renglón' : 'fecha partida al lado') : !aRas ? 'fecha debajo, sin casar'
        : lineas === 1 ? 'debajo' : porLaComa ? 'debajo, partida por su coma' : 'fecha partida debajo',
      enMedio: !flecha || Math.abs((flecha.top + flecha.bottom) / 2 - (n.top + d.bottom) / 2) <= 2,
      derecha: Math.round(d.right), trozos: trozos.length
    };
  }));
  const page = await ir('Participante', 'Clasificación', null, { etiqueta: 'documentos', fecha: NOVIEMBRE });
  for (const [ancho, letra, esperada] of [[320, null, 'debajo'], [390, null, 'debajo'], [1024, null, 'debajo'], [1400, null, 'renglón'],
                                          [1280, 'grande', 'debajo'], [320, 'muy-grande', 'debajo, partida por su coma']]) {
    await page.setViewportSize({ width: ancho, height: 900 }); await letraDeLaCasa(page, letra ?? 'normal');
    const filas = await formas(page);
    const conAno = await page.locator('[data-documentos] [data-cuando]').evaluateAll((els) => els.slice(0, 4).filter((e) => /\/\d{4}\b/.test(e.textContent)).length);
    ok(conAno === 4, `a ${ancho} px${letra ? ` con la letra ${letra.replace('-', ' ')}` : ''}, las cuatro fechas de los documentos llevan el año del olvido (${conAno})`);
    // Lo que no tiene coma («de la casa») no tiene por dónde partir, y cabe.
    const otras = filas.filter((x) => x.forma !== (x.trozos <= 1 && esperada !== 'renglón' ? 'debajo' : esperada));
    const casan = esperada === 'renglón' ? filas.every((x) => Math.abs(x.derecha - filas[0].derecha) <= 1) : filas.every((x) => x.enMedio);
    ok(filas.length === 5 && otras.length === 0 && casan,
       `a ${ancho} px${letra ? ` con la letra ${letra.replace('-', ' ')}` : ''}, las ${filas.length} filas de los documentos, `
       + (esperada === 'renglón' ? 'cada una en un renglón, con las fechas casadas por la derecha'
         : `con la fecha bajo el nombre, a ras de él${esperada === 'debajo' ? '' : ' y, la de cada documento, partida por su coma'}, y la flecha en medio`)
       + (otras.length ? ` (no: ${otras.map((x) => `«${x.nombre}», ${x.forma}`).join('; ')})` : '')
       + (casan ? '' : esperada === 'renglón' ? ' (no: las fechas no casan)' : ' (no: alguna flecha no va en medio)'));
  }
  await page.close();
}

console.log('\n— Cerrada la votación, el Inicio dice cómo le fue a la tuya —');
{
  // La fila da el puesto y marca a quien quedó en el cuarto publicado.
  const page = await ir('Participante', 'Clasificación');
  const fila = () => page.locator('li[app-entrada]').filter({ hasText: 'Tu contribución' });
  const puesto = () => svc(page, (s) => {
    const orden = s.clasificacion();
    const i = orden.findIndex(p => p.propia && !p.retirada);
    return { puesto: i + 1, total: orden.length, publicados: s.referentes().length };
  });
  const d = await puesto();
  const t = await fila().innerText();
  ok(d.puesto > d.publicados && t.includes(`Quedó en el puesto ${d.puesto} de ${d.total}`),
     `a quien quedó fuera del cuarto, su puesto: el ${d.puesto} de ${d.total}`);
  ok(t.includes(`${d.publicados} de ${d.total}`) && !/Es referente/.test(t) && await fila().locator('[data-chapa]').count() === 0,
     'con cuántas se publican, y sin chapa: solo la llevan los Referentes');

  await svc(page, (s) => { s._sesion.update(z => ({ ...z, nombre: s.referentes()[0].firmante })); });
  await hasta(page, () => /Es referente/.test([...document.querySelectorAll('li[app-entrada]')].find((l) => l.textContent.includes('Tu contribución'))?.textContent ?? ''));
  const e = await puesto();
  const r = await fila().innerText();
  ok(e.puesto === 1 && /^\s*Referente\s*$/im.test(r) && r.includes(`Es referente: quedó en el puesto 1 de ${e.total}`),
     'y a quien firmó la primera, «Referente» en la chapa y en la frase');
  // Justo detrás del corte, el puesto sin la marca: el corte es el de
  // Referentes, no uno más.
  await svc(page, (s) => { s._sesion.update(z => ({ ...z, nombre: s.clasificacion()[s.referentes().length].firmante })); });
  await hasta(page, () => { const l = [...document.querySelectorAll('li[app-entrada]')].find((l) => l.textContent.includes('Tu contribución')); return !!l && !/Es referente/.test(l.textContent); });
  const f = await puesto();
  const tras = await fila().innerText();
  ok(f.puesto === f.publicados + 1 && tras.includes(`Quedó en el puesto ${f.puesto} de ${f.total}`) && !/Es referente/.test(tras),
     `y a quien firmó la que quedó justo detrás de las ${f.publicados} publicadas, su puesto, el ${f.puesto}, sin «Es referente»`);
  await page.close();
}

console.log('\n— El atajo de la DEMO escribe el código, y activar sigue siendo tuyo —');
{
  const page = await ir('Participante', 'Publicación');
  const campo = page.getByLabel('Código personal');
  const esperado = await svc(page, (s) => s.estadoDeLaCuenta(s.miNombre()).codigo);
  await page.locator('[data-escribir-codigo]').click();
  await hasta(page, (c) => document.querySelector('[id$="-codigo"].entrada')?.value === c, esperado);
  ok(await campo.inputValue() === esperado, `pulsarlo escribe en el campo el código de la tarjeta (${esperado})`);
  ok(!(await svc(page, (s) => s.miCuentaActivada())), 'y no activa nada por sí solo');
  ok(await page.evaluate(() => document.activeElement?.textContent?.trim()) === 'Activar cuenta',
     'y deja el foco en «Activar cuenta», para que Intro baste');
  await page.keyboard.press('Enter');
  await asentado(page, 600);
  ok(await svc(page, (s) => s.miCuentaActivada()), 'e Intro activa la cuenta');
  await page.close();
}

console.log('\n— El Inicio del Gestor ofrece arriba su cola de cotejo, mientras tenga algo —');
{
  const page = await ir('Gestor', 'Verificación');
  const cola = await svc(page, (s) => s.altasPorCotejar());
  const ahora = page.locator('[data-ahora]');
  const atajo = ahora.locator('[data-siguiente-paso]');
  ok(cola > 0 && await atajo.count() === 1 && (await ahora.innerText()).includes(`${cola} por cotejar`),
     `con ${cola} altas en la cola, «Ahora» ofrece cotejarlas con la cifra`);
  ok(await atajo.evaluate(e => e.getBoundingClientRect().bottom <= window.innerHeight),
     'y se ve sin desplazarse');
  // Un acto, un nombre: también el del Anfitrión de una casa sin Gestor, que
  // hace lo mismo.
  const nombre = (await atajo.innerText()).trim();
  ok(nombre === 'Cotejar las altas', `y se llama como el del Anfitrión que coteja sin Gestor: «${nombre}»`);
  // Pasado el Registro, el primer paso de la convocatoria ya no se puede dar.
  ok(await page.locator('[data-convocatoria]').count() === 0,
     'en la Verificación ya no se ofrece copiar la convocatoria: la cuenta ya no nace por ese comicio');
  await atajo.click(); await quieto(page);
  ok(page.url().includes('/verificacion'), 'y lleva a la sala de Verificación');
  await page.close();
}

console.log('\n— El Gestor copia la clave de alta de un clic —');
{
  const page = await ir('Gestor', 'Registro');
  ok(await svc(page, (s) => s.altasPorCotejar()) === 0 && await page.locator('[data-siguiente-paso]').count() === 0,
     'con la cola vacía, su Inicio no ofrece cotejar nada');
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: URL });
  const clave = await svc(page, (s) => s.claveDeCasa(s.casaActiva()));
  // La región que lo dirá ya está, vacía y en el árbol de accesibilidad: una
  // que aparece con su texto no suele anunciarse.
  const region = page.locator('[data-clave-de-alta] [data-copiar] + [role=status]');
  ok(await region.count() === 1 && await region.evaluate((e) => e.textContent.trim() === '' && getComputedStyle(e).display !== 'none'),
     'antes de copiar, la región del aviso ya está, vacía y sin ocultar');
  await page.locator('[data-clave-de-alta] [data-copiar]').click(); await quieto(page);
  const copiada = await page.evaluate(() => navigator.clipboard.readText());
  ok(copiada === clave, `el portapapeles tiene la clave del espacio (${copiada})`);
  ok(await page.getByRole('status').filter({ hasText: 'Clave copiada.' }).count() === 1, 'y se dice que se ha copiado');
  // Otra copia vacía la región y la repone, para que vuelva a oírse. Se mira
  // hasta que se ha vaciado y lo ha vuelto a decir; el techo, por si no llega.
  const otra = await page.evaluate(() => new Promise((listo) => {
    const region = document.querySelector('[data-clave-de-alta] [data-copiar] + [role=status]');
    const vistos = [];
    const acaba = () => { obs.disconnect(); clearTimeout(techo); listo({ vistos, final: region.textContent.trim() }); };
    const obs = new MutationObserver(() => {
      vistos.push(region.textContent.trim());
      if (vistos.includes('') && vistos.at(-1) === 'Clave copiada.') acaba();
    });
    obs.observe(region, { childList: true, characterData: true, subtree: true });
    const techo = setTimeout(acaba, 5000);   // techo: acaba antes, en cuanto lo vuelve a decir
    document.querySelector('[data-clave-de-alta] [data-copiar]').click();
  }));
  ok(otra.vistos.includes('') && otra.final === 'Clave copiada.',
     `y al copiar otra vez se vacía y vuelve a decirlo: ${JSON.stringify(otra.vistos)}`);

  // La convocatoria del comicio, para difundirlo fuera: la copia quien reparte
  // la clave, que va dentro, mientras el comicio espera su Registro o está en él.
  // Su texto lo comprueban las unitarias (`convocatoria.test.mjs`); aquí, dónde
  // se ofrece y que se copia y se lee entera.
  console.log('\n— Quien reparte la clave copia también la convocatoria del comicio, con la clave dentro —');
  const comicio = await svc(page, (s) => s.nombreDelComicio());
  await page.locator('[data-convocatoria] [data-copiar]').click(); await quieto(page);
  const convocatoria = await page.evaluate(() => navigator.clipboard.readText());
  ok(convocatoria.startsWith(`Convocatoria de «${comicio}»`) && convocatoria.includes(`con la clave de alta ${clave},`) && convocatoria.includes(URL),
     'en el Registro, el Inicio del Gestor copia de un clic la convocatoria del comicio de su sesión, con la clave y la dirección de la aplicación');
  const dicho = (await page.locator('[data-convocatoria] [role=status]').innerText()).trim();
  ok(dicho === `Convocatoria de «${comicio}» copiada.`, `  y se dice cuál se ha copiado: «${dicho}»`);
  await page.getByRole('button', { name: 'Leer la convocatoria' }).click(); await quieto(page);
  const leida = (await page.locator('[data-texto-de-la-convocatoria]').innerText()).trim();
  ok(leida === convocatoria, '  y desplegada se lee entera, renglón a renglón, antes de mandarla');
  await page.close();

  const anf = await ir('Anfitrión', 'Registro', '/#/espacio');
  await anf.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: URL });
  const suya = await svc(anf, (s) => s.claveDeCasa(s.casaActiva()));
  await anf.locator('[data-clave-de-alta] [data-copiar]').click(); await quieto(anf);
  ok(await anf.evaluate(() => navigator.clipboard.readText()) === suya, 'el Anfitrión copia la clave desde la configuración del espacio');
  ok(await anf.locator('#organizacion [data-convocatoria]').count() === 1 && await anf.locator('#organizacion [data-clave-de-alta]').count() === 1,
     '  y la convocatoria, en «La organización», bajo la clave');
  await anf.close();
}

// En el Club Alpino, los únicos miembros son su Anfitrión y su Gestora: hasta
// la primera alta, no hay Participantes a quienes escribir.
console.log('\n— El Inicio del Gestor no manda a escribir a los Participantes si aún no los hay —');
{
  const page = await ir('Gestor', 'Registro');
  const entrada = async () => (await page.locator('li[app-entrada]').filter({ hasText: 'Acompaña a quien participa' }).locator('p').first().innerText()).trim();
  const nadie = await entrada();
  ok(nadie === 'Aún no hay Participantes en la casa. Cuando los haya, les escribirás para resolver sus dudas, como la activación de la cuenta con su código.',
     `sin ninguno, lo dice: «${nadie}»`);
  // Ni hay altas que cotejar: en la DEMO, la única que puede llegar es la de
  // quien la prueba, y se le dice cómo crearla, como a quien espera su cotejo
  // se le dice cómo ponerse en lugar de quien coteja (`apreton`).
  const nota = page.locator('main [data-crear-un-alta]');
  const comoCrearla = await nota.count() ? (await nota.innerText()).replace(/\s+/g, ' ').trim() : '';
  ok(comoCrearla === 'DEMO Puedes crear tú un alta: entra como Participante desde la pantalla de acceso, en la fase de Registro. Después, cierra la sesión y entra otra vez como Gestor: estará en tu cola.',
     `y con la cola vacía, la DEMO dice cómo tener una que cotejar: «${comoCrearla}»`);
  await svcCon(page, (s, clave) => {
    const comicio = s.comicioActivo();
    s.cerrarSesion(); s.crearCuenta('Refugio y rutas', comicio, clave);
    s.cerrarSesion(); s.entrarConRol('Gestor', comicio);
  }, CLAVES.Registro);
  await page.goto(URL + '/#/panel-gestor'); await quieto(page);
  const una = await entrada();
  ok(una === 'Escribe a los Participantes para resolver sus dudas, como la activación de la cuenta con su código.',
     `y con la primera alta, aún en la cola, ya manda a escribirles: «${una}»`);
  ok(await nota.count() === 0 && await svc(page, (s) => s.altasPorCotejar()) === 1, '  y con ella en la cola, la nota se va');
  await page.close();
}

console.log('\n— El nombre de la casa cabe entero en la cabecera de escritorio —');
{
  // «Asociación Vecinal Puente Verde», el nombre sembrado más largo, va entre
  // la marca y los destinos, en dos renglones como mucho; si se recortara, su
  // `title` lo da entero.
  const page = await ir('Participante', 'Clasificación');
  for (const width of [1024, 1280]) {
    await alAncho(page, width, 900);
    const d = await page.evaluate(() => {
      const r = document.querySelector('header span[title]');
      return { texto: r.textContent.trim(), titulo: r.title, entero: r.checkVisibility() && r.scrollHeight <= r.clientHeight + 1 };
    });
    ok(d.entero && d.titulo === d.texto && d.texto.length > 25,
       `a ${width} px, «${d.texto}» se lee entero, y lleva su nombre al pasar por encima`);
  }
  await page.close();
}

console.log('\n— Las fechas del comicio, a la agenda propia —');
{
  const alCalendario = (page) => page.getByRole('button', { name: 'Añadir a mi calendario' });
  // Los renglones largos del fichero van partidos: se leen seguidos.
  const agenda = async (page) => {
    const { nombre, octetos } = await descargar(page, alCalendario(page));
    return { nombre, texto: octetos.toString('utf8').replace(/\r\n /g, '') };
  };
  const enIcs = (instante) => new Date(instante).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const page = await ir('Participante', 'Votación');
  ok(await alCalendario(page).count() === 1, 'el Inicio ofrece llevarse las fechas');
  const { nombre, texto } = await agenda(page);
  ok(nombre === 'asamblea-general.ics', `en un fichero con el nombre del comicio: ${nombre}`);
  const limites = await svc(page, (s) => s.calendario().limites);
  ok(/^BEGIN:VCALENDAR\r\n/.test(texto) && (texto.match(/BEGIN:VEVENT/g) ?? []).length === 6,
     'un iCalendar con las cuatro fases, la publicación de la clasificación y el día en que dejan de publicarse sus documentos');
  ok(texto.includes(`DTSTART:${enIcs(limites[3])}\r\nDTEND:${enIcs(limites[4])}`),
     'con la votación entre las mismas fronteras que el servicio');
  ok(texto.includes('X-WR-CALNAME:Asamblea general · Ateneo de Valdebruma'), 'y nombrado por el comicio y la casa');
  // Cada fase, con su apertura y su cierre en la hora del comicio, lo suyo de
  // quien la descarga y el enlace de su sala, que la agenda abre.
  const votacion = texto.split('BEGIN:VEVENT')[4] ?? '';
  const [abre, cierra] = (await svc(page, (s) => [s.momentoDelHito('finPublicacion'), s.momentoDelHito('finVotacion')])).map((m) => m.split(',')[0]);
  ok(votacion.includes(`URL:${URL}/#/votar\r\n`) && votacion.includes('Lo tuyo: juzgar los duelos que te salgan')
     && votacion.includes(`Se abre el ${abre} y se cierra el ${cierra} (Europe/Madrid)`)
     && /TRIGGER;RELATED=START:PT0S/.test(votacion) && /TRIGGER;RELATED=END:-P1D/.test(votacion),
     `la votación dice cuándo se abre y se cierra, lo suyo y dónde, y avisa al abrirse y la víspera del cierre (${abre} → ${cierra})`);
  const fallida = await descargaQueFalla(page, alCalendario(page), page.locator('[data-agenda-fallida]'));
  ok(fallida.dice.includes('No se ha podido iniciar la descarga. Vuelve a pulsar «Añadir a mi calendario»'),
     'si el navegador no deja descargarla, lo dice con una alerta junto al botón');
  ok(/\.ics$/.test(fallida.nombre) && fallida.seVa, 'y al reintentar, la descarga sale y el aviso se va');
  await page.close();
  // El Gestor y el Anfitrión también votan, y su Inicio también lo ofrece.
  for (const rol of ['Gestor', 'Anfitrión']) {
    const suyo = await ir(rol, 'Votación');
    const otra = await agenda(suyo);
    ok(/\.ics$/.test(otra.nombre), `el Inicio del ${rol} también da las fechas: ${otra.nombre}`);
    const registro = otra.texto.split('BEGIN:VEVENT')[1] ?? '';
    ok(registro.includes('Lo tuyo: cotejar las altas que lleguen') && registro.includes(`URL:${URL}/#/verificacion\r\n`),
       `  y en el Registro, lo suyo: cotejar, en Verificación`);
    await suyo.close();
  }
  const cerrado = await ir('Participante', 'Clasificación');
  const ics = (await agenda(cerrado)).texto;
  const olvido = enIcs(await svc(cerrado, (s) => s.instanteDelOlvido()));
  ok((ics.match(/BEGIN:VEVENT/g) ?? []).length === 6 && ics.includes(`DTSTART:${olvido}\r\nSUMMARY:Dejan de publicarse sus documentos — `),
     'en la Clasificación aún se ofrece, con el día en que dejan de publicarse sus documentos');
  await svcCon(cerrado, (s, olvido) => s.viajarDias(olvido + 1), DIAS_DE_OLVIDO);
  await cerrado.goto(URL + '/#/panel'); await quieto(cerrado);
  ok(await svc(cerrado, (s) => s.documentosCaducados()) && await cerrado.locator('[data-al-calendario]').count() === 0,
     'y pasado ese día ya no: no queda nada que apuntar');
  await cerrado.close();
}

// Lo que pasa, en el color del texto; el gris, para lo que acompaña. Se cuentan
// las palabras que se ven al llegar a cada Inicio, en escritorio y en teléfono.
console.log('\n— En la primera vista de cada Inicio, el gris no llega a la mitad de las palabras —');
{
  const contar = (page) => page.evaluate(() => {
    const sonda = document.createElement('span'); sonda.className = 'text-texto-suave'; document.body.appendChild(sonda);
    const gris = getComputedStyle(sonda).color; sonda.remove();
    const main = document.querySelector('main');
    let alto = innerHeight;
    for (let e = document.elementFromPoint(innerWidth / 2, innerHeight - 4); e; e = e.parentElement) {
      if (getComputedStyle(e).position === 'fixed') { alto = e.getBoundingClientRect().top; break; }
    }
    // Oculto a la vista: fuera del árbol pintado, o recortado a un píxel como
    // lo que solo se oye.
    const oculto = (el) => {
      if (el.closest('[aria-hidden="true"]') || !el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return true;
      for (let e = el; e && e !== main; e = e.parentElement) {
        const cs = getComputedStyle(e);
        if ((cs.position === 'absolute' && cs.clip !== 'auto') || (e.getBoundingClientRect().width <= 1 && cs.overflow === 'hidden')) return true;
      }
      return false;
    };
    let vista = 0, enGris = 0;
    const w = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode());) {
      const t = n.textContent.trim(); if (!t || oculto(n.parentElement)) continue;
      const r = document.createRange(); r.selectNodeContents(n);
      if (![...r.getClientRects()].some(q => q.width > 0 && q.bottom > 0 && q.top < alto)) continue;
      const palabras = t.split(/\s+/).filter(p => /[\p{L}\p{N}]/u.test(p)).length;
      vista += palabras;
      if (getComputedStyle(n.parentElement).color === gris) enGris += palabras;
    }
    return { vista, enGris };
  });
  // Lo que queda hasta el cierre va en «Ahora», en el color del texto, y su
  // largo cambia con la hora: «dentro de 4 días y 2 horas», pero «dentro de 4 días»
  // en la hora antes del mediodía del comicio, cuando cambian sus fases. Se
  // cuenta en esa hora, la del gris más pesado, y no en la de ahora.
  const fecha = '2026-11-15T11:30:00+01:00';
  for (const [rol, fase, activar] of [
    ['Participante', 'Registro', false], ['Participante', 'Publicación', true], ['Participante', 'Votación', true],
    ['Participante', 'Clasificación', true], ['Gestor', 'Verificación', false], ['Anfitrión', 'Verificación', false],
    ['Técnico', 'Verificación', false], ['Propietario', 'Verificación', false]
  ]) {
    const page = await ir(rol, fase, null, { fecha });
    if (activar) await activarCuenta(page);
    for (const [ancho, alto] of [[1400, 900], [390, 844]]) {
      await page.setViewportSize({ width: ancho, height: alto }); await page.reload(); await quieto(page);
      await page.evaluate(() => scrollTo(0, 0)); await dosFotogramas(page); await transicionesAcabadas(page);
      const m = await contar(page);
      // Sin ningún gris, lo que fallaría es la cuenta, no la pantalla.
      ok(m.vista > 20 && m.enGris > 0 && m.enGris * 2 < m.vista,
         `${rol}${rol === 'Participante' ? ` en ${fase}${activar ? '' : ', sin activar'}` : ''}, a ${ancho} px: ${m.enGris} de ${m.vista} palabras en gris (${Math.round(100 * m.enGris / m.vista)} %)`);
    }
    await page.close();
  }
}

// El acceso con alerta lleva el icono en el color del aviso, que su cifra dice
// en texto («Sin Gestor»); los demás, en el gris de siempre.
console.log('\n— El acceso con alerta lleva el icono en el color del aviso —');
{
  const page = await ir('Anfitrión', 'Votación', '/#/panel-anfitrion');
  const quitado = await svc(page, (s) => s.nombrar(s.casaDelComicio('1'), 'María González', 'Participante') === 'ok');
  await quieto(page);
  const sellos = await page.evaluate(conColores(({ rgb, token }) => ({
    aviso: token('--color-aviso'), suave: token('--color-texto-suave'),
    accesos: [...document.querySelectorAll('li[app-entrada]')].map((li) => ({
      titulo: li.querySelector('h3').textContent.trim(), color: rgb(getComputedStyle(li.querySelector('[data-sello]')).color) }))
  })));
  const permisos = sellos.accesos.find((a) => a.titulo === 'Administra los permisos');
  const otros = sellos.accesos.filter((a) => a !== permisos);
  ok(quitado && permisos?.color === sellos.aviso && otros.length > 0 && otros.every((a) => a.color === sellos.suave),
     `sin Gestor, el icono de «Administra los permisos» va en el color del aviso (${permisos?.color}), y los de los otros ${otros.length}, en gris`);
  await page.close();
}

await fin();
