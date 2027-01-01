// Sin la clave de alta nadie crea su cuenta, ni siquiera pendiente de cotejo.
// Así, nadie de fuera puede llenar la cola de altas inventadas.
//
// La regla está en el servicio: se comprueba también llamando al alta sin el
// formulario.
import { URL, CLAVES, abrirNavegador, quieto, asentado, hasta, svc, svcCon, desplegarCasa, comp, sinCuota } from './comun.mjs';
import { LARGO_DE_UN_VINCULO } from '../src/services/comicios.ts';

const { ok, nuevaSesion, fin } = await abrirNavegador({ width: 1280, height: 1000 });

// Llega al alta del Participante en la fase indicada.
const alAlta = async (page, fase) => {
  await page.getByRole('button', { name: /^Participante/ }).click();
  await asentado(page, 250);
  await page.getByRole('button', { name: new RegExp('^' + fase + '$') }).click();
  await asentado(page, 400);
};

// De la puerta cerrada a la cuenta retomada, en una sola pestaña.
console.log('\n— La clave es la puerta del alta —');
{
  const page = await nuevaSesion();
  const campo = page.locator('#clave-de-alta'), crear = page.getByRole('button', { name: /Crear cuenta/ });
  const pantalla = () => page.locator('main').innerText();
  await alAlta(page, 'Registro');
  const texto = await pantalla();
  ok(/CLAVE DE ALTA/i.test(texto), 'el alta empieza por la clave');
  ok(texto.includes(CLAVES['Registro']), 'la DEMO la dicta, como dicta el código personal');
  // El formulario no existe aún: la clave es la puerta.
  ok(await crear.count() === 0, 'sin clave no hay botón de crear cuenta');
  ok(await page.locator('#vinculo-de-alta').count() === 0, 'sin clave no hay formulario');

  console.log('\n— Una clave equivocada no abre nada —');
  await campo.fill('XXXXXX');
  await asentado(page, 300);
  ok(/Esa no es la clave de alta de esta organización\. Compruébala con quien te la dio\./.test(await pantalla()), 'con una clave equivocada, la pantalla lo dice, con lo que se puede hacer');
  // La descripción, en el orden en que se lee: el aviso y, detrás, para qué
  // sirve la clave.
  const marcado = await campo.evaluate((e) => {
    const [aviso, ayuda] = (e.getAttribute('aria-describedby') ?? '').split(' ').map((id) => document.getElementById(id));
    return { invalido: e.getAttribute('aria-invalid'), aviso: aviso?.textContent.trim() ?? '', vivo: !!aviso?.parentElement?.matches('[aria-live]'),
             ayuda: ayuda?.textContent.trim() ?? '' };
  });
  ok(marcado.invalido === 'true' && /^Esa no es la clave/.test(marcado.aviso) && marcado.vivo && /^Hace falta para crear tu cuenta/.test(marcado.ayuda),
     `y el campo lo dice al lector: no válido, con el aviso por descripción, anunciado al aparecer, y detrás lo que dice debajo (${JSON.stringify(marcado)})`);
  ok((await pantalla()).includes(CLAVES['Registro']), 'y la DEMO sigue dictando la buena, que es cuando más falta hace');
  await campo.fill('H4P');
  await asentado(page, 300);
  ok(await campo.evaluate((e) => !e.hasAttribute('aria-invalid') && e.getAttribute('aria-describedby') === 'clave-de-alta-ayuda'),
     'a medias no se da por equivocada: ni marca ni aviso, solo lo que dice debajo');
  ok(await crear.count() === 0, 'y sigue sin abrir el formulario');
  // La clave de otra casa tampoco vale: cada organización tiene la suya.
  await campo.fill(CLAVES['Votación']);
  await asentado(page, 300);
  ok(await crear.count() === 0, 'la clave de otra organización tampoco');

  console.log('\n— El atajo de la DEMO escribe la clave dictada, y el alta sigue siendo tuya —');
  await page.locator('[data-escribir-clave]').click();
  await asentado(page, 400);
  ok(await campo.inputValue() === CLAVES['Registro'], 'pulsarlo escribe la clave de esta casa en el campo');
  ok(await crear.count() === 1, 'y abre el formulario, como escribirla a mano');
  ok(await page.evaluate(() => document.activeElement?.id === 'vinculo-de-alta'),
     'con el foco en el primer campo que le falta');
  ok(page.url().includes('/login') && await crear.isVisible(),
     'sin crear la cuenta por su cuenta: sigue en la puerta, con el botón por pulsar');

  console.log('\n— La clave correcta abre el alta, y se dicta con tolerancia —');
  for (const escrita of ['H4PDW6', 'h4pdw6', ' h4-pdw6 ']) {
    // La explicación de la clave se retira cuando vale. Primero se comprueba que
    // está, para distinguir retirarse de no haber existido.
    await campo.fill('');
    await asentado(page, 350);
    ok(/Hace falta para crear tu cuenta/.test(await pantalla()) && await crear.count() === 0,
       `«${escrita}»: antes de escribirla, la explicación está a la vista`);
    await campo.fill(escrita);
    await asentado(page, 350);
    ok(await crear.count() === 1, `«${escrita}» abre el formulario`);
    // El campo aparece: control positivo de «sin clave no hay formulario», que con
    // un selector mal escrito también contaría cero.
    ok(await page.locator('#vinculo-de-alta').count() === 1,
       `«${escrita}»: y con él aparece el campo del vínculo`);
    ok(!/Hace falta para crear tu cuenta/.test(await pantalla()),
       `«${escrita}»: y en cuanto vale, se retira`);
  }
  await crear.click();
  await asentado(page, 1200);
  ok(/#\/panel/.test(page.url()), 'y la cuenta se crea de verdad');

  // Quien ya tiene cuenta no vuelve a dar la clave. También en Registro, donde la
  // puerta mira la cuenta antes que la fase.
  console.log('\n— La clave se cobra una vez: a quien ya tiene cuenta, no —');
  await page.goto(URL + '/#/login'); await quieto(page);
  await alAlta(page, 'Registro');
  const retomar = page.getByRole('button', { name: /Retomar mi cuenta/ });
  await hasta(page, () => [...document.querySelectorAll('main button')].some(b => /Retomar mi cuenta/.test(b.textContent)));
  const t = await pantalla();
  ok(await campo.count() === 0, 'al volver, la clave ya no se pide');
  ok(await retomar.count() === 1, 'y la puerta se llama por su nombre: «Retomar mi cuenta»');
  // La puerta que decide el servicio: contar botones de «Crear cuenta» daría cero
  // también con la puerta equivocada, porque solo sale cuando la clave vale.
  const puerta = await comp(page, (c) => c.acceso(), 'app-acceso');
  ok(puerta === 'activar',
     `y el servicio abre la puerta de retomar, no la de crear: «${puerta}»`);
  // El aviso da el motivo verdadero: esta casa sigue en Registro, no puede decir
  // que las altas se cerraron.
  ok(/Ya tienes cuenta en esta organización/.test(t), 'el aviso dice por qué se retoma');
  ok(!/dejó de admitir cuentas nuevas/.test(t),
     'y no cuenta un cierre que no ha ocurrido: esta casa sigue admitiendo altas');
  // Se pulsa solo si está: esperar un botón inexistente colgaría treinta segundos
  // sin decir por qué.
  if (await retomar.count()) { await retomar.click(); await asentado(page, 1200); }
  ok(/#\/panel/.test(page.url()), 'y se retoma de verdad, sin clave');
  await page.close();
}

// Quien trae la clave de antes de una renovación no sabría por qué no vale:
// el aviso dice cuándo la renovó la casa, y a quién pedir la nueva.
console.log('\n— Con la clave renovada, la de antes dice cuándo se renovó —');
{
  const page = await nuevaSesion();
  const dia = await svc(page, (s) => {
    s.entrarConRol('Anfitrión', s.comicioEnFase('Registro'));
    s.renovarClave();
    const casa = s.casaActiva();
    s.cerrarSesion();
    return s.claveRenovadaEl(casa);
  });
  await page.goto(URL + '/#/login'); await quieto(page);
  await alAlta(page, 'Registro');
  await page.locator('#clave-de-alta').fill(CLAVES['Registro']);
  await asentado(page, 300);
  const aviso = (await page.locator('#clave-erronea').innerText()).trim();
  ok(/^\d\d\/\d\d\/\d{4}$/.test(dia)
     && aviso === `Esa no es la clave de alta de esta organización. La renovó el ${dia}: si la tuya es de antes, ya no vale. Pide la nueva a quien te la dio.`,
     `la de antes ya no abre, y el aviso dice cuándo la renovó la casa: «${aviso}»`);
  ok(await page.getByRole('button', { name: /Crear cuenta/ }).count() === 0, '  y no abre el formulario');
  await page.close();
}

// El recuadro de los avisos va en lo alto de la tarjeta, y el botón, al pie: en
// un teléfono no se ven a la vez. Lo del vínculo lo dice su campo, con el foco
// en él, y se anuncia cada vez que se intenta, también con Intro, cuando el
// foco ya está ahí. Lo demás lo dice el recuadro, que se trae a la vista.
console.log('\n— Un vínculo que no se admite lo dice su campo, a la vista también en un teléfono —');
{
  const page = await nuevaSesion({ viewport: { width: 390, height: 667 }, tactil: true });
  await alAlta(page, 'Registro');
  await page.locator('[data-escribir-clave]').click(); await asentado(page, 300);
  const campo = page.locator('#vinculo-de-alta'), crear = page.getByRole('button', { name: 'Crear cuenta' });
  await campo.fill('Refugio, rutas');
  for (const [vez, intentar] of [['con el botón', () => crear.click()], ['y con Intro', () => campo.press('Enter')]]) {
    await intentar(); await asentado(page, 400);
    const d = await campo.evaluate((e) => {
      const error = document.getElementById(e.getAttribute('aria-describedby').split(' ')[0]), r = error.getBoundingClientRect();
      const seOye = error.getAttribute('role') === 'alert' && !error.dataset.oido;
      error.dataset.oido = 'sí';
      return { foco: document.activeElement === e, invalido: e.getAttribute('aria-invalid'), dice: error.textContent.trim(), seOye,
               aLaVista: r.top >= 0 && r.bottom <= innerHeight };
    });
    ok(d.foco && d.invalido === 'true' && d.aLaVista && d.seOye && /^No se ha podido crear tu cuenta: el vínculo lleva una coma seguida de espacio/.test(d.dice),
       `${vez}, el foco está en el campo, que se marca, dice debajo por qué y lo anuncia (${JSON.stringify(d)})`);
  }
  await campo.fill('Refugio y rutas'); await asentado(page, 200);
  ok(await campo.getAttribute('aria-invalid') === null && await page.locator('#vinculo-de-alta-error').count() === 0, 'y al corregirlo, el error se va');
  await sinCuota(page, 'zovilop-estado');
  await crear.click(); await asentado(page, 400);
  const recuadro = await page.locator('main app-recuadro[data-tono="peligro"]').evaluate((e) => ({ dice: e.textContent.trim(),
    de: Math.round(e.getBoundingClientRect().top), a: Math.round(e.getBoundingClientRect().bottom), alto: innerHeight }));
  ok(/^No se ha podido crear tu cuenta: este navegador no deja guardar/.test(recuadro.dice) && recuadro.de >= 0 && recuadro.a <= recuadro.alto,
     `y si el navegador no la guarda, lo dice el recuadro de arriba, traído a la vista (${JSON.stringify(recuadro)})`);
  await page.close();
}

console.log('\n— La regla está en el servicio, no en la pantalla —');
{
  // Se llama al alta directamente: sin clave, o con una ajena, el servicio la
  // rechaza igual.
  const page = await nuevaSesion();
  const r = await svcCon(page, (s, vinculo) => {
    // Lo que guarda el servicio entero, antes y después de los rechazos: ni
    // cuenta, ni fila del censo, ni acta.
    const foto = () => JSON.stringify(s.estadoEntero());
    const antes = foto();
    return {
      sinClave: s.crearCuenta('General', '3', '') === 'ok',
      ajena: s.crearCuenta('General', '3', 'K7MQ4R') === 'ok',
      basura: s.crearCuenta('General', '3', 'AAAAAA') === 'ok',
      // Con la clave buena pero un vínculo más largo que su campo, tampoco: ni
      // abre sesión ni deja fila.
      largo: s.crearCuenta('x'.repeat(vinculo + 1), '3', 'h4pdw6') === 'ok',
      // Ni con uno que el acta de un ámbito leería como otra cosa.
      reservado: s.crearCuenta('Refugio y rutas, Secretaría', '3', 'h4pdw6'),
      sinSesion: !s.haySesion(),
      intacto: foto() === antes,
      buena: s.crearCuenta('General', '3', 'h4pdw6') === 'ok',
      // Cerrada la sesión no se está en ningún comicio: sin decirlo no hay cuenta
      // que retomar, y diciéndolo se retoma en su casa, ya sin la clave.
      fuera: (s.cerrarSesion(), s.comicioActivo()),
      sinDecirlo: s.crearCuenta('General', undefined, '') === 'ok',
      retoma: s.crearCuenta('General', '3', '') === 'ok', ahora: s.comicioActivo()
    };
  }, LARGO_DE_UN_VINCULO);
  ok(r.sinClave === false, 'sin clave: rechazado');
  ok(r.ajena === false, 'con la clave de otra casa: rechazado');
  ok(r.basura === false, 'con una clave inventada: rechazado');
  ok(r.largo === false && r.sinSesion, 'con un vínculo que no cabe: rechazado, sin abrir sesión');
  ok(r.reservado === 'vinculo-reservado', 'ni con uno que el acta de un ámbito leería como dos, y lo dice');
  ok(r.intacto, 'y ninguno de los cinco rechazos deja nada en lo que guarda el servicio: ni cuenta, ni fila, ni acta');
  ok(r.buena === true, 'con la suya: aceptado');
  ok(r.fuera === '', 'cerrada la sesión tras el alta, no se está en ningún comicio');
  ok(r.sinDecirlo === false && r.retoma && r.ahora === '3',
     `y sin decir el comicio no hay cuenta que retomar; diciéndolo, se retoma en su casa, sin la clave: ${r.ahora}`);
  await page.close();
}

console.log('\n— Quien la reparte, la ve —');
{
  const page = await nuevaSesion();
  const ve = async (rol, fase, ruta) => {
    await svcCon(page, (s, [rol, fase]) => s.entrarConRol(rol, s.comicioEnFase(fase)), [rol, fase]);
    await page.goto(URL + ruta); await quieto(page);
    const t = await page.locator('body').innerText();
    return /CLAVE DE ALTA/i.test(t) && t.includes(CLAVES[fase]) ? 'la ve' : /CLAVE DE ALTA/i.test(t) ? 've otra' : 'no';
  };
  for (const fase of ['Registro', 'Publicación', 'Votación', 'Clasificación']) {
    const [gestor, anfitrion] = [await ve('Gestor', fase, '/#/panel-gestor'), await ve('Anfitrión', fase, '/#/espacio')];
    ok(gestor === (fase === 'Registro' ? 'la ve' : 'no'),
       `${fase}: ${fase === 'Registro' ? 'el Gestor la ve en su Inicio' : 'la casa ya no admite altas, y el Inicio del Gestor no la anuncia'} (${gestor})`);
    const nota = await page.locator('[data-clave-de-alta] ~ .nota-campo').innerText();
    ok(anfitrion === 'la ve' && nota.startsWith(fase === 'Registro' ? 'Entrégala a quien se incorpore: vale hasta el ' : 'Ahora no sirve: '),
       `${fase}: el Anfitrión la ve en su configuración, que dice si sirve: «${nota}»`);
  }
  await page.close();
}

console.log('\n— Las altas son de la casa: entran por cualquiera de sus comicios en Registro —');
{
  // El Club Alpino tiene su «Programa de salidas» en Registro; su Anfitrión
  // convoca otro comicio, que queda Programado. La cuenta es de la casa y vale
  // para los dos, así que la puerta, la clave y el Inicio de la Gestora se
  // juzgan por la casa, no por el comicio por el que se entra.
  const page = await nuevaSesion();
  await page.getByRole('button', { name: /^Anfitrión/ }).click(); await asentado(page, 250);
  await page.getByRole('button', { name: /^Registro$/ }).click(); await asentado(page, 800);
  const c = await svc(page, (s) => {
    const primero = s.comicioActivo(), inicio = s.iniciosConvocables('UTC', 0, 1)[0];
    const convoca = s.convocarComicio('Travesías de invierno', inicio) === 'ok';
    const nuevo = Object.values(s._comicios()).find(e => e.nombre === 'Travesías de invierno')?.id ?? null;
    // Si el Registro del nuevo se abre antes de cerrarse el del primero, lo que
    // depende del día, la puerta no se cierra hasta el cierre del nuevo.
    const enlazan = Date.parse(inicio.limites[0]) <= Date.parse(s.calendario().limites[1]);
    return { primero, nuevo, convoca, fase: nuevo && s.faseDe(nuevo), cierre: s.momentoDelHito('finRegistro', false, enlazan ? nuevo : primero) };
  });
  ok(c.convoca && c.nuevo && c.fase === 'Programado',
     `convocado, el segundo comicio de la casa queda Programado mientras el primero sigue en Registro (${c.fase})`);

  // Con el día de la DEMO avanzando de uno en uno, la puerta de los dos comicios
  // es la misma en cada momento: abierta mientras alguno está en Registro.
  const dias = await svc(page, (s) => {
    const ids = [s.comicioActivo(), Object.values(s._comicios()).find(e => e.nombre === 'Travesías de invierno').id];
    const filas = [];
    for (let d = 0; d <= 21; d++) {
      if (d) s.viajarDias(1);
      const fases = ids.map(id => s.faseDe(id));
      filas.push({ fases, abierta: fases.includes('Registro'),
        puertas: ids.map(id => s.accesoParticipante(s.casaDelComicio(id))),
        enRegistro: ids.map(id => s.casaEnRegistro(s.casaDelComicio(id))),
        cierres: ids.map(id => s.cierreDeLasAltas(s.casaDelComicio(id))),
        proximos: ids.map(id => s.proximoRegistro(s.casaDelComicio(id))?.id ?? null) });
    }
    s.volverAHoy();
    return { ids, filas };
  });
  const malas = dias.filas.filter(f => f.puertas.some(p => p !== (f.abierta ? 'crear' : 'cerrado'))
    || f.enRegistro.some(r => r !== f.abierta) || f.cierres.some(x => (x !== null) !== f.abierta));
  ok(malas.length === 0,
     `en cada uno de 22 días, los dos comicios abren la misma puerta: la de crear, si alguno está en Registro${malas.length ? ` — no en ${malas.map(f => f.fases.join('/')).join(', ')}` : ''}`);
  const cruce = dias.filas.find(f => f.fases[0] !== 'Registro' && f.fases[1] === 'Registro');
  ok(!!cruce && cruce.puertas[0] === 'crear',
     `con el primero ya en ${cruce?.fases[0]} y el segundo en Registro, por el primero también se crea cuenta: la casa admite altas`);
  const hueco = dias.filas.find(f => !f.abierta && f.fases[1] === 'Programado');
  ok(!hueco || hueco.proximos.every(id => id === dias.ids[1]),
     hueco ? 'entre los dos Registros, la casa aún no admite altas, y su próximo Registro es el del convocado'
           : 'los dos Registros se tocan: no hay días sin altas entre uno y otro');
  ok(dias.filas.filter(f => f.abierta).every(f => f.proximos.every(id => id === null)),
     'y mientras admite altas, no anuncia ningún próximo Registro');

  // En pantalla, por el comicio Programado: la Gestora ve la clave, con el
  // cierre del Registro abierto, y su Inicio no la manda a esperar al suyo.
  await svc(page, (s) => s.cerrarSesion()); await asentado(page, 600);
  await page.goto(URL + '/#/login'); await quieto(page);
  await page.getByRole('button', { name: /^Gestor/ }).click(); await asentado(page, 250);
  const filas = await page.locator('app-fases .fila-de-paso').evaluateAll((bs) => bs.map((b) => `${b.querySelector('[data-nombre]').textContent} ${b.querySelector('.numero-de-paso').textContent}`.trim()));
  ok(filas.join() === 'Programado,Registro 1,Clasificación 5', `en el acceso, cada fase lleva su número del calendario aunque falten otras, y Programado, ninguno: ${filas.join(', ')}`);
  await page.getByRole('button', { name: /^Programado$/ }).click(); await asentado(page, 900);
  const gestora = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
  ok(/CLAVE DE ALTA/i.test(gestora) && gestora.includes(CLAVES['Registro']),
     'la Gestora del comicio Programado ve la clave de alta, que ya sirve');
  ok(gestora.includes(`vale hasta el ${c.cierre}, cuando se cerrará el alta de cuentas`),
     `hasta que se cierre el último de los Registros que se enlazan: ${c.cierre}`);
  ok(!/Nada que cotejar hasta/.test(gestora),
     'y su Inicio no la manda a esperar al Registro de este comicio: las altas ya llegan');

  // Y quien se incorpora entra por ese comicio como por el otro.
  await svc(page, (s) => s.cerrarSesion()); await asentado(page, 600);
  await page.goto(URL + '/#/login'); await quieto(page);
  await alAlta(page, 'Programado');
  const alta = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
  ok(/Crea tu cuenta de Participante/.test(alta) && await page.locator('#clave-de-alta').count() === 1,
     'por el comicio Programado se crea la cuenta, con la clave de alta');
  ok(!/no admite altas/.test(alta), 'sin decir que la casa no admite altas');
  await page.close();
}

console.log('\n— Una casa nueva nace con su propia clave —');
{
  const page = await nuevaSesion();
  await page.getByRole('button', { name: /^Técnico/ }).click(); await asentado(page, 800);
  await page.goto(URL + '/#/espacios'); await quieto(page);
  await desplegarCasa(page, 'Peña Ciclista El Puerto', 'Nieves Arribas');
  // La clave es de la organización, no del comicio.
  const claves = await page.evaluate(() =>
    Object.values(window.ng.getComponent(document.querySelector('app-espacios')).servicio
      ._casas()).map(o => ({ nombre: o.nombre, clave: o.claveDeAlta })));
  const nueva = claves.find(c => /El Puerto/.test(c.nombre));
  ok(!!nueva, 'la casa nueva existe');
  ok(!!nueva && /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/.test(nueva.clave), 'con clave del alfabeto sin ambigüedades: ' + (nueva && nueva.clave));
  ok(new Set(claves.map(c => c.clave)).size === claves.length, 'todas las claves son distintas');
  console.log('     ' + claves.map(c => c.clave).join(' · '));
  await page.close();
}

await fin();
