// El alta se recorre entera, de la clave a la activación, sin cotejos de oficio
// ni firmas inventadas. Un atajo dejaría en el censo a quien nadie ha mirado.
//
// La cuenta nace PENDIENTE y pasa por la cola, el cotejo, el código y la
// activación (`crearCuenta` explica por qué no nace con código). La
// confirmación flota abajo, el foco pasa a lo que toca y la página no se mueve
// cuando se va.
import { URL, svc, svcCon, comp, entrar as entrarEnLaDemo, abrirNavegador, quieto, asentado, dosFotogramas, hastaQueElServicio, confirmarCalendario, desplegarCasa, filasDeAcceso, sinGestoraEnElClubAlpino } from './comun.mjs';
import { INTENTOS_DEL_CODIGO } from '../src/services/alta.ts';
import { LARGO_DE_UN_VINCULO } from '../src/services/comicios.ts';
import { comparacionesDeQuienFirma } from '../src/services/reglas.ts';

const { ok, ir, nuevaSesion, fin } = await abrirNavegador({ width: 1500, height: 1400 });

// Se cambia de rol en la misma pestaña: cada entrada vuelve primero al acceso.
const entrar = async (page, rol, fase) => {
  await page.goto(URL + '/#/login'); await quieto(page);
  await entrarEnLaDemo(page, rol, fase);
};

// Escribir un código en la tarjeta y enviarlo: en qué estado queda la cuenta.
const conCodigo = async (page, codigo) => {
  const campo = page.getByRole('textbox', { name: 'Código personal' });
  await campo.fill(codigo); await campo.press('Enter'); await asentado(page, 800);
  return svc(page, (s) => s.estadoDeLaCuenta(s.miNombre()).estado);
};
// Lo que dicen en una ruta la tarjeta de la cuenta, con su enlace a
// Comunicación, y la página entera. El perfil no lleva tarjeta.
const lee = async (page, ruta = '/#/panel') => {
  await page.goto(URL + ruta); await quieto(page);
  const tarjeta = page.locator('app-activar-cuenta'), enlace = tarjeta.locator('a[href^="#/comunicacion"]'), llano = async (e) => (await e.innerText()).replace(/\s+/g, ' ');
  return { texto: await tarjeta.count() ? await llano(tarjeta) : '', pagina: await llano(page.locator('main')),
           enlace: await enlace.count() === 1 ? `${(await enlace.innerText()).trim()} → ${await enlace.getAttribute('href')}` : null };
};
// La frase del perfil que dice quién devuelve a la cola un alta declinada.
const firmado = (perfil) => `«${perfil.match(/Queda firmado[^.]*\./)?.[0] ?? '—'}»`;

// La confirmación flota abajo y se va sola, sin mover lo de debajo
// (`referencia`): se mide su posición antes y después. La página apunta la
// duración desde antes de activar, para detectar una retirada prematura.
const vigilarConfirmacion = (page) => page.evaluate(() => {
  const v = (window.__confirmacion = {});
  const hay = () => !!document.querySelector('app-activar-cuenta [data-burbuja]');
  new MutationObserver(() => {
    if (v.llega === undefined && hay()) v.llega = performance.now();
    else if (v.llega !== undefined && v.seVa === undefined && !hay()) v.seVa = performance.now();
  }).observe(document.body, { childList: true, subtree: true });
});
const flotaYNoMueve = async (page, referencia, que) => {
  const burbuja = await page.evaluate(() => {
    const b = [...document.querySelectorAll('app-activar-cuenta [data-burbuja]')].find((e) => /Cuenta activada/.test(e.textContent));
    if (!b) return null;
    const r = b.getBoundingClientRect();
    return { fija: getComputedStyle(b.parentElement).position === 'fixed', abajo: r.top > innerHeight / 2 && r.bottom <= innerHeight };
  });
  ok(!!burbuja?.fija && burbuja.abajo, 'la confirmación flota abajo, a la vista y sin ocupar sitio en la página');
  const tope = () => page.evaluate((s) => document.querySelector(s)?.getBoundingClientRect().top + scrollY, referencia);
  const antes = await tope();
  await page.waitForFunction(() => !document.querySelector('app-activar-cuenta [data-burbuja]'), undefined, { timeout: 8_000 }).catch(() => {});
  await asentado(page, 300);
  const despues = await tope();
  const dura = await page.evaluate(() => window.__confirmacion.seVa - window.__confirmacion.llega);
  ok(dura >= 3000, `se queda a la vista lo que se tarda en leerla: ${Math.round(dura)} ms`);
  ok(Number.isFinite(antes) && antes === despues,
     `y al irse sola no mueve ${que}: de ${Math.round(antes)} a ${Math.round(despues)} px`);
};

console.log('\n— La cuenta nueva nace pendiente, no cotejada de oficio —');
{
  const page = await ir('Participante', 'Registro');   // Club Alpino, con el alta abierta
  const d = await svc(page, (s) => {
    const yo = s.miNombre();
    const e = s.estadoDeLaCuenta(yo);
    return { yo, estado: e.estado, codigo: e.codigo ?? null, emitidoPor: e.emitidoPor ?? null, verificada: s.miCuentaActivada() };
  }), { yo } = d;
  ok(d.estado === 'PENDIENTE' && !d.verificada, `${yo} se da de alta y su cuenta queda PENDIENTE, sin activar`);
  ok(d.codigo === null, 'sin código emitido de antemano');
  ok(d.emitidoPor === null, 'y sin el nombre de ninguna Gestora que no la ha visto');

  const t = await page.locator('main').innerText();
  ok(/Cuenta pendiente de cotejo/.test(t), 'el Inicio lo dice');
  ok(!/cotejó tu identidad/.test(t), 'y no afirma un cotejo que no ha ocurrido');
  ok(!/123456/.test(t), 'ni dicta un código de la nada');
  ok(/DEMO\s+Puedes ponerte en su lugar/.test(t), 'ofrece ponerse en la piel del Gestor, con la marca de la DEMO');
  ok(/pantalla de acceso/.test(t), 'y por dónde');
  ok(/Después, cierra la sesión y entra otra vez como Participante: la DEMO te dirá tu código\./.test(t),
     'y cómo se vuelve: con otra entrada, y no con el modo participación del Gestor, que abre otro Inicio, sin el código');
  const letra = await page.locator('app-activar-cuenta .nota-demo').evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
  ok(letra >= 14, `y no en la letra menuda, a ${letra} px: se lee para actuar`);

  // Mientras tanto, ni publica ni vota.
  for (const [ruta, sala, verbo] of [['/#/publicar', 'publicación', 'publica'], ['/#/votar', 'votación', 'vota']]) {
    const { pagina } = await lee(page, ruta);
    ok(/Cuenta pendiente de cotejo/.test(pagina) && pagina.includes(`Sin tu código no se ${verbo}`),
       `y la sala de ${sala} se lo dice: pendiente de cotejo, y sin código no se ${verbo}`);
  }

  console.log('\n— Y el registro público no lleva ninguna firma inventada —');
  // El registro lo lee quien es de la casa, no el alta sin cotejar: se lee
  // como la Gestora.
  await entrar(page, 'Gestor', 'Registro');
  const actas = await svc(page, (s) => s.registro().map(a => a.actor + ' :: ' + a.accion));
  // Las de la casa son otras; de quien se da de alta, solo su alta.
  const suyas = actas.filter(a => a.includes(yo));
  const alta = suyas.filter(a => a === `${yo} :: Crea su cuenta de Participante`);
  const emision = actas.filter(a => a.includes(`Emite código personal para ${yo}`));
  ok(alta.length === 1 && suyas.length === 1, `un acta por el único acto suyo que ha ocurrido: «${suyas.join('», «')}»`);
  ok(emision.length === 0, 'y ninguna emisión de código a nombre de nadie');

  console.log('\n— El recorrido entero se puede andar: cola, cotejo, código, activación —');
  const cola = await svc(page, (s) => ({
    cuantas: s.altasPorCotejar(),
    quienes: s.censoDeLaCasa().filter(u => u.cuenta.estado === 'PENDIENTE').map(u => u.nombre)
  }));
  ok(cola.quienes.includes(yo), `la Gestora ve a «${yo}» esperando cotejo`);
  ok(cola.cuantas === cola.quienes.length, `y su contador dice ${cola.cuantas}`);
  await page.goto(URL + '/#/verificacion'); await quieto(page);
  ok((await page.locator('main').innerText()).includes(yo), 'y su sala de Verificación también');

  // Coteja de verdad, con su firma.
  const codigo = await svcCon(page, (s, nombre) => s.emitirCodigo(nombre, 'Escalada'), yo);
  ok(/^\d{6}$/.test(codigo), `emite un código de seis dígitos, distinto cada vez: ${codigo}`);
  ok(codigo !== '123456', 'y no el 123456 de siempre');

  const est = await svcCon(page, (s, nombre) => {
    const e = s.estadoDeLaCuenta(nombre);
    return { estado: e.estado, emitidoPor: e.emitidoPor, actas: s.registro().map(a => a.actor + ' :: ' + a.accion) };
  }, yo);
  ok(est.estado === 'CODIGO_EMITIDO', 'la cuenta pasa a CODIGO_EMITIDO');
  ok(est.emitidoPor && est.emitidoPor !== yo, `firmado por quien lo hizo: ${est.emitidoPor}`);
  ok(est.actas.some(a => a.startsWith(est.emitidoPor) && a.includes(`Emite código personal para ${yo}`)),
     'y ahora sí queda el acta, porque ahora sí ha ocurrido');
  ok(!est.actas.some(a => a.includes(codigo)), 'el código no se escribe en el acta: es secreto entre los dos');

  // El titular vuelve y activa con ese código.
  await entrar(page, 'Participante', 'Registro');
  const t0 = await page.locator('main').innerText();
  ok(/Activa tu cuenta/.test(t0), 'de vuelta, el Inicio ya le pide el código');
  ok(t0.includes(codigo), `y le dicta el que le entregaron: ${codigo}`);
  const confirmacion = page.locator('app-activar-cuenta [role=status]');
  ok(await confirmacion.count() === 1 && await confirmacion.innerText() === '', 'la región de confirmación existe antes de activar');
  const campo = page.getByRole('textbox', { name: 'Código personal' });
  await campo.fill(codigo === '000000' ? '999999' : '000000');
  await campo.press('Enter');
  await page.getByRole('alert').waitFor();
  ok(await campo.getAttribute('aria-invalid') === 'true', 'el código rechazado queda marcado como incorrecto');
  // Y con su motivo, como los demás campos: se oye al volver a él.
  const describe = await campo.getAttribute('aria-describedby');
  const motivo = describe ? (await page.locator(`[id="${describe}"]`).innerText()).trim() : '';
  ok(/^Código incorrecto\./.test(motivo), `y el campo nombra su motivo: «${motivo}»`);
  await campo.fill(codigo);
  // La marca la quita Angular al repintar, después de `fill()`: se espera la
  // condición y, si no llega, falla el `ok` de abajo.
  await page.waitForFunction(
    () => document.querySelector('app-activar-cuenta input[name="codigo"]')
      ?.getAttribute('aria-invalid') === null,
    undefined, { timeout: 10_000 }).catch(() => {});
  ok(await campo.getAttribute('aria-invalid') === null && await campo.getAttribute('aria-describedby') === null,
     'corregir el código limpia su estado de error, y su motivo');
  await vigilarConfirmacion(page);
  const tarjeta = await page.evaluate(() => document.querySelector('app-activar-cuenta section').getBoundingClientRect().top + scrollY);
  await campo.press('Enter');
  await asentado(page, 1000);
  // El «Ahora» que la releva ocupa su sitio: la pieza vacía no deja margen.
  const releva = await page.evaluate(() => document.querySelector('app-ahora [data-ahora]')?.getBoundingClientRect().top + scrollY);
  ok(Math.abs(releva - tarjeta) <= 1, `el «Ahora» que releva a la tarjeta empieza donde ella: a ${Math.round(releva)} px, y ella a ${Math.round(tarjeta)}`);
  const fin = await svcCon(page, (s, nombre) => s.estadoDeLaCuenta(nombre), yo);
  ok(fin.estado === 'VERIFICADA', 'y la cuenta queda VERIFICADA');
  ok(/Cuenta activada/.test(await confirmacion.innerText()), 'la activación se anuncia en la región accesible');
  ok(fin.cotejadaPor === est.emitidoPor, `con el cotejo atribuido a quien lo hizo: ${fin.cotejadaPor}`);
  ok(await page.evaluate(() => !!document.activeElement?.closest('[data-ahora]') && !document.activeElement.closest('app-activar-cuenta')),
     'y el foco pasa al «Ahora» que releva a la tarjeta, no al <body>: el botón que lo tenía ya no existe');
  await flotaYNoMueve(page, 'app-calendario-del-comicio', 'el resto del Inicio');
  await page.close();
}

// Con el código se activa en la propia sala, que entonces sirve el duelo o
// arranca el reloj de la firma.
console.log('\n— Con el código en la mano, se activa en la propia sala —');
{
  // El Ateneo, casa sembrada: su cotejo es parte del escenario.
  const page = await ir('Participante', 'Votación');
  const sembrada = await svc(page, (s) => s.estadoDeLaCuenta(s.miNombre()));
  ok(sembrada.estado === 'CODIGO_EMITIDO' && !!sembrada.emitidoPor, `en una casa sembrada, la cuenta llega con su cotejo hecho, y con quién lo hizo: ${sembrada.emitidoPor}`);
  ok(/Activa tu cuenta/.test(await page.locator('main').innerText()), 'así que se le pide el código, no el cotejo');
  // Pasada la Publicación, la sala de publicación ya no pide activar la cuenta:
  // dice que la publicación se cerró, también a quien no la activó.
  await page.goto(URL + '/#/publicar'); await quieto(page);
  const cartel = (await page.locator('app-publicacion app-cartel h2').allInnerTexts()).join();
  ok(cartel === 'La publicación se cerró' && await page.locator('app-activar-cuenta').count() === 0,
     `sin activarla, en la Votación la sala de publicación dice «${cartel || 'nada'}» y no pide el código`);

  await page.goto(URL + '/#/votar'); await quieto(page);
  const t = await page.locator('main').innerText();
  const codigo = (t.match(/código personal:\s*(\d{6})/) || [])[1];
  ok(!!codigo && t.includes('Introdúcelo aquí mismo para poder votar'),
     'la sala de votación le pide el código ahí mismo, y no «desde el Inicio»');
  ok(await page.locator('[data-duelo]').count() === 0, 'y hasta entonces no le sirve ningún duelo');
  const campo = page.getByRole('textbox', { name: 'Código personal' });
  // Pegado con un guion en medio, como se apunta a veces: se quedan sus cifras.
  await campo.fill(`${codigo.slice(0, 3)}-${codigo.slice(3)}`);
  ok(await campo.inputValue() === codigo, `pegar «${codigo.slice(0, 3)}-${codigo.slice(3)}» deja sus seis cifras`);
  await vigilarConfirmacion(page);
  await campo.press('Enter'); await asentado(page, 800);
  ok(await svc(page, (s) => s.estadoDeLaCuenta(s.miNombre()).estado) === 'VERIFICADA',
     'la cuenta queda activada sin salir de la sala');
  ok(await page.locator('[data-duelo]').count() === 2, 'y la sala sirve en el acto su primer duelo');
  ok(/Cuenta activada/.test(await page.locator('app-activar-cuenta [role=status]').innerText()),
     'lo anuncia en la región accesible, que sigue ahí aunque la tarjeta se haya ido');
  ok(await page.evaluate(() => document.activeElement?.hasAttribute('data-duelo')),
     'y el foco pasa a la primera tarjeta del duelo: el botón que lo tenía ya no existe');
  ok(/Espera 30 segundos/i.test(await page.locator('main').innerText()),
     'con su espera de treinta segundos corriendo desde ya');
  await flotaYNoMueve(page, '[data-duelo]', 'el duelo que ya se está leyendo');
  await page.close();
}
{
  const page = await ir('Participante', 'Publicación');
  await page.goto(URL + '/#/publicar'); await quieto(page);
  const t = await page.locator('main').innerText();
  const codigo = (t.match(/código personal:\s*(\d{6})/) || [])[1];
  ok(!!codigo && t.includes('Introdúcelo aquí mismo para poder publicar'),
     'la sala de publicación, lo mismo: el código ahí mismo');
  ok(await svc(page, (s) => s.esperaDeFirmaRestanteMs()) === 0 && await page.locator('textarea').count() === 0,
     'sin caja de escribir y sin reloj de firma: a quien no puede firmar no se le cuenta espera');
  const campo = page.getByRole('textbox', { name: 'Código personal' });
  // Pegado con un espacio en medio y algo de más.
  await campo.fill(`${codigo.slice(0, 3)} ${codigo.slice(3)} x`);
  ok(await campo.inputValue() === codigo, `pegar «${codigo.slice(0, 3)} ${codigo.slice(3)}» deja las seis cifras, y nada más`);
  await vigilarConfirmacion(page);
  await campo.press('Enter'); await asentado(page, 800);
  const falta = await svc(page, (s) => s.esperaDeFirmaRestanteMs());
  ok(falta > 4.5 * 60_000 && falta <= 5 * 60_000,
     `al activarse arranca el reloj de la firma: faltan ${Math.round(falta / 1000)} s de los cinco minutos`);
  ok(await page.evaluate(() => document.activeElement?.id === 'contenido-contribucion'),
     'y el foco va a la caja donde se escribe la contribución');
  await flotaYNoMueve(page, '#contenido-contribucion', 'la caja en la que ya se escribe');
  // Pasados sus segundos, la tarjeta se retira entera, región viva incluida.
  const retirada = await page.waitForSelector('app-activar-cuenta', { state: 'detached', timeout: 8_000 })
    .then(() => true, () => false);
  ok(retirada && await page.locator('textarea').count() === 1,
     'pasados los segundos del aviso, la tarjeta se retira y la sala queda como la de cualquier cuenta activada');
  await page.close();
}

// La tarjeta se queda unos segundos con su confirmación, sin el botón que tenía
// el foco. Si la sala aún no se abre, el foco pasa al cartel que lo dice.
console.log('\n— Activada antes de abrirse la sala, el foco pasa al cartel que dice cuándo —');
for (const [fase, ruta, cartel] of [
  ['Verificación', 'publicar', 'La publicación aún no se ha abierto'],
  ['Publicación', 'votar', 'La votación aún no se ha abierto']
]) {
  const page = await ir('Participante', fase);
  await page.goto(URL + '/#/' + ruta); await quieto(page);
  const codigo = ((await page.locator('main').innerText()).match(/código personal:\s*(\d{6})/) || [])[1];
  const estado = await conCodigo(page, codigo ?? '');
  const d = await page.evaluate(() => ({ etiqueta: document.activeElement?.tagName ?? '', texto: document.activeElement?.textContent.trim() ?? '' }));
  ok(!!codigo && estado === 'VERIFICADA' && d.etiqueta === 'H2' && d.texto === cartel,
     `en la ${fase}, activada en /${ruta}, el foco pasa a «${d.texto || d.etiqueta}»: la sala aún no se abre`);
  // Con la cuenta activada y todo, la sala de votación no cuenta comparaciones
  // hasta que la lista se congele: antes, el techo cambia con cada firma.
  if (ruta === 'votar') {
    ok(await page.locator('[data-contador]').count() === 0,
       '  y sin contador de comparaciones encima del cartel: el techo aún cambia con cada firma');
  }
  await page.close();
}

console.log('\n— Y a quien le declinaron el alta, la sala no le pide un código, y lo lleva a escribir a quien la declinó —');
{
  // A un alta declinada no se le emitirá código. «Si crees que es un error,
  // escríbele» lleva un botón que abre el redactor ya dirigido a quien la
  // declinó.
  const page = await ir('Participante', 'Registro');
  const yo = await svc(page, (s) => s.miNombre());
  // En la cola, su Inicio anuncia lo que vendrá: cotejarla y activarla abren las
  // salas.
  const filas = () => filasDeAcceso(page);
  await page.goto(URL + '/#/panel'); await quieto(page);
  const enLaCola = await filas();
  ok(/^Firmarás una única contribución/.test(enLaCola['Tu contribución']?.texto ?? '') && /^Emitirás /.test(enLaCola['Tus votos']?.texto ?? ''),
     `en la cola, su Inicio anuncia que firmará y votará: «${enLaCola['Tu contribución']?.texto}»`);
  await entrar(page, 'Gestor', 'Registro');
  const gestora = await svc(page, (s) => s.miNombre());
  const r = await svcCon(page, (s, nombre) => s.rechazarAlta(nombre, 'No figura en el libro de socios'), yo);
  ok(r === 'ok', `la Gestora declina el alta de ${yo}, con su motivo`);
  await entrar(page, 'Participante', 'Registro');
  const { pagina: t } = await lee(page, '/#/votar');
  ok(/Tu alta quedó declinada/.test(t) && t.includes('No figura en el libro de socios') && !/Acude a/.test(t),
     'la sala le dice que su alta quedó declinada y por qué, y no lo manda a por un código');
  // Ni su Inicio le promete firmar o votar, ni su perfil le pone «0/1» frente a
  // salas cerradas: dicen lo mismo que la tarjeta del alta.
  await page.goto(URL + '/#/panel'); await quieto(page);
  const declinada = await filas();
  ok(['Tu contribución', 'Tus votos'].every(k => declinada[k] && !declinada[k].chapa
       && declinada[k].texto === 'La sala está cerrada para ti mientras tu alta siga declinada.'),
     `declinada, «Tu contribución» y «Tus votos» lo dicen, sin chapa ni promesa: «${declinada['Tus votos']?.texto}»`);
  await page.goto(URL + '/#/mi-perfil'); await quieto(page);
  const actividad = await page.evaluate(() => ({
    aviso: document.querySelector('[data-actividad-fuera]')?.textContent.trim() ?? '',
    cifras: document.querySelectorAll('[data-dato] [data-cifra]').length }));
  ok(actividad.aviso === 'Las salas están cerradas para ti mientras tu alta siga declinada.' && actividad.cifras === 0,
     `y «Tu actividad», en vez de «0/1», el porqué: «${actividad.aviso}»`);
  // Y su perfil dice quién puede devolverla a la cola, el Anfitrión incluido.
  const conGestores = (await lee(page, '/#/mi-perfil')).pagina;
  ok(/Vínculo declarado General\s*· sin cotejar/.test(conGestores) && !/a la espera de cotejo/.test(conGestores),
     `su perfil no pone su vínculo a la espera de un cotejo que no llegará: «${conGestores.match(/Vínculo declarado.*?cotej(?:ar|o)/)?.[0] ?? '—'}»`);
  ok(conGestores.includes('Queda firmado en el registro administrativo, y cualquier Gestor o el Anfitrión de tu casa puede devolverla a la cola.'),
     `y quién puede devolverla a la cola: ${firmado(conGestores)}`);

  const boton = page.getByRole('link', { name: `Escribir a ${gestora}`, exact: true });
  for (const ruta of ['/#/votar', '/#/publicar', '/#/panel']) {
    await page.goto(URL + ruta); await quieto(page);
    ok(await boton.count() === 1, `${ruta}: el alta declinada ofrece «Escribir a ${gestora}»`);
  }
  const tarjeta = page.locator('app-activar-cuenta');
  ok((await tarjeta.innerText()).includes('Si crees que es un error, escríbele: puede devolver tu alta a la cola.'),
     'tras decir que puede devolverla a la cola ella, que la declinó');
  // Sin botón, lo de después falla en lugar de esperarlo.
  if (await boton.count()) { await boton.click(); await asentado(page, 600); }
  const redactor = page.getByRole('dialog', { name: `Escribir a ${gestora}` });
  ok(await redactor.isVisible(), 'pulsado, el redactor se abre ya dirigido a ella');
  const direccion = await page.evaluate(() => location.hash);
  ok(direccion === '#/comunicacion#gestores',
     `sobre el directorio de los Gestores, sin dejar a quién en la dirección, que lo reabriría al volver: ${direccion}`);
  const texto = 'Vivo en la escalera 4: puedo traer el contrato de alquiler.';
  if (await redactor.isVisible()) {
    await redactor.getByLabel('Texto del mensaje').fill(texto);
    await redactor.getByRole('button', { name: /^Enviar/ }).click(); await asentado(page, 600);
  }
  const enviado = await svc(page, (s) => s.correoDe(s.casaActiva())[0]);
  ok(enviado?.de === yo && enviado?.para === gestora && enviado?.cuerpo === texto,
     `y el mensaje le llega a ella: ${JSON.stringify(enviado && { de: enviado.de, para: enviado.para })}`);
  // Si se abrió por enlace, no hay botón al que volver: el foco va al de su
  // fila en el directorio, no a la página entera.
  const foco = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.tagName);
  ok(foco === `Escribir a ${gestora}`, `cerrado, el foco va a su botón en el directorio: ${foco}`);

  // Si quien la declinó ya no es Gestor ni Anfitrión, a los Gestores, que
  // también pueden devolverla a la cola.
  await page.goto(URL + '/#/panel'); await quieto(page);
  const declinadaPor = (quien) => svcCon(page, (s, quien) => s.enMiembro(s.casaActiva(), s.miNombre(), m => ({ ...m, alta: { ...m.alta, declinadaPor: quien } })), quien);
  await declinadaPor('Alguien que ya no está'); await asentado(page, 300);
  ok((await tarjeta.innerText()).includes('Si crees que es un error, escribe a los Gestores: cualquiera de ellos puede devolverla a la cola.'),
     'sin ella entre los Gestores, el texto ya no manda a escribirle a ella');
  const aLosGestores = page.getByRole('link', { name: 'Escribir a los Gestores', exact: true });
  ok(await aLosGestores.count() === 1 && await aLosGestores.getAttribute('href') === '#/comunicacion#gestores',
     `sin ella entre los Gestores, «Escribir a los Gestores», a su directorio: ${await aLosGestores.getAttribute('href').catch(() => '')}`);
  // Con botón, la tarjeta es el acto del Inicio, con la caja y el punto de los
  // actos; sin él, un renglón, como todo «Ahora» sin acto.
  ok(await page.locator('app-activar-cuenta [data-ahora][data-acto]').count() === 1,
     'en el Inicio, con el botón, la tarjeta es su acto: con su caja y su punto');

  // Y si quien la declinó ya no coteja, en una casa sin Gestores no se manda «a
  // los Gestores», un grupo vacío del directorio: la devuelve el Anfitrión.
  await declinadaPor(gestora);
  await entrar(page, 'Propietario');
  ok(await svcCon(page, (s, nombre) => s.nombrar(s.casaDelComicio('3'), nombre, 'Participante') === 'ok', gestora),
     `la Dirección devuelve a ${gestora} a Participante: la casa se queda sin Gestor`);
  await entrar(page, 'Participante', 'Registro');
  for (const ruta of ['/#/panel', '/#/votar']) {
    const { texto: t, enlace } = await lee(page, ruta);
    ok(t.includes('Si crees que es un error, escribe al Anfitrión: puede devolverla a la cola.') && !t.includes('Gestores'),
       `${ruta}: en una casa sin Gestor, a quien coteja, el Anfitrión: «${t.slice(t.indexOf('Si crees'))}»`);
    ok(enlace === 'Escribir al Anfitrión → #/comunicacion#anfitrion', `${ruta}: y su botón le escribe a él: ${enlace ?? 'ninguno'}`);
  }
  // Y su perfil, sin «cualquier Gestor».
  const sinGestores = (await lee(page, '/#/mi-perfil')).pagina;
  ok(sinGestores.includes('Queda firmado en el registro administrativo, y el Anfitrión de tu casa puede devolverla a la cola.') && !/cualquier Gestor/.test(sinGestores),
     `y su perfil también: ${firmado(sinGestores)}`);
  await page.close();
}

console.log('\n— Quien coteja se nombra igual en el acceso, el Inicio y Transparencia —');
{
  // En una casa sin Gestor, la tarjeta dice «Acude al Anfitrión de tu casa»; el
  // acceso, el Inicio y Transparencia no han de hablar de Gestores.
  const page = await nuevaSesion();
  // La frase entera que empieza por `desde`, o nada.
  const frase = async (desde) => {
    const t = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
    const i = t.indexOf(desde);
    return i < 0 ? '' : t.slice(i, t.indexOf('.', i) + 1);
  };
  const ve = async (ruta) => { await page.goto(URL + ruta); await quieto(page); };
  // Desde la puerta a medio cruzar, volver a ella no la recarga: se sale antes.
  const otraVez = async (rol, fase) => { await ve('/#/'); await entrar(page, rol, fase); };
  // La puerta de una fase, sin cruzarla, con la clave escrita si la pide.
  const puerta = async (fase) => {
    await ve('/#/'); await ve('/#/login');
    await page.getByRole('button', { name: /^Participante/ }).click(); await asentado(page, 400);
    await page.getByRole('button', { name: new RegExp('^' + fase + '$') }).click(); await asentado(page, 800);
    const escribir = page.locator('[data-escribir-clave]');
    if (await escribir.count()) { await escribir.click(); await asentado(page, 400); }
  };
  // La cuenta, aún sin cotejar: nadie le ha emitido código.
  const sinCotejar = () => svc(page, (s) => s.enMiembro(s.casaActiva(), s.miNombre(), m => ({ ...m, alta: { estado: 'PENDIENTE' } })));
  // Y ya cotejada y activada: Transparencia es de quien es de la casa, y el
  // alta sin cotejar no la lee.
  const yaCotejada = () => svc(page, (s) => s.enMiembro(s.casaActiva(), s.miNombre(),
    m => ({ ...m, alta: { estado: 'VERIFICADA', cotejadaPor: 'Gestoría', activada: Date.UTC(2026, 0, 1, 10) } })));

  await puerta('Registro');
  ok(await frase('Tu cuenta nacerá') === 'Tu cuenta nacerá pendiente de cotejo: un Gestor cotejará tu identidad y tu vínculo, y te entregará un código personal para activarla.',
     `con Gestor en la casa, el acceso promete su cotejo: «${await frase('Tu cuenta nacerá')}»`);
  await otraVez('Participante', 'Publicación');   // la Coral, con la sala de publicación abierta
  const coral = await svc(page, (s) => s.comicioActivo());
  await sinCotejar();
  await ve('/#/panel');
  ok(await frase('La sala se abrirá') === 'La sala se abrirá cuando un Gestor coteje tu identidad y actives tu cuenta.',
     `el Inicio espera a un Gestor: «${await frase('La sala se abrirá')}»`);
  await yaCotejada();
  await ve('/#/auditoria#participantes');
  ok(await frase('Antes, en la Verificación') === 'Antes, en la Verificación, los Gestores terminan de cotejar las cuentas registradas a tiempo, sin altas nuevas por este comicio.'
     && await frase('Así, quien se dio') === 'Así, quien se dio de alta en plazo puede llegar cotejado a la Publicación.',
     `y Transparencia cuenta que terminan de cotejar las cuentas los Gestores: «${await frase('Antes, en la Verificación')}»`);
  await sinCotejar();
  await puerta('Publicación');
  // El aviso vale para tres estados, pendiente, con código emitido y declinada,
  // y en dos sería falso decir que un Gestor ya cotejó la identidad.
  ok(await frase('Tu cuenta aún') === 'Tu cuenta aún no está activa.' && await frase('Entra y mira') === 'Entra y mira si ya tienes tu código.'
     && !/ya cotejó/.test(await page.locator('main').innerText()),
     `y al volver, el acceso no da el cotejo por hecho: «${await frase('Tu cuenta aún')} ${await frase('Entra y mira')}»`);

  await otraVez('Propietario');
  ok(await svcCon(page, (s, coral) => s.nombrar(s.casaDelComicio('3'), 'Irene Sanz', 'Participante') === 'ok' && s.nombrar(s.casaDelComicio(coral), 'Tomás Vela', 'Participante') === 'ok', coral),
     'la Dirección deja sin Gestor al Club Alpino y a la Coral');

  await puerta('Registro');
  ok(await frase('Tu cuenta nacerá') === 'Tu cuenta nacerá pendiente de cotejo: el Anfitrión cotejará tu identidad y tu vínculo, y te entregará un código personal para activarla.',
     `sin Gestor, el acceso promete el cotejo del Anfitrión: «${await frase('Tu cuenta nacerá')}»`);
  await puerta('Publicación');
  ok(await frase('Entra y mira') === 'Entra y mira si ya tienes tu código.',
     `y al volver, tampoco aquí lo da por hecho: «${await frase('Entra y mira')}»`);
  await otraVez('Participante', 'Publicación');
  await sinCotejar();
  await ve('/#/panel');
  ok(await frase('La sala se abrirá') === 'La sala se abrirá cuando el Anfitrión coteje tu identidad y actives tu cuenta.',
     `el Inicio espera al Anfitrión, como su tarjeta: «${await frase('La sala se abrirá')}»`);
  ok((await frase('Acude al Anfitrión')).startsWith('Acude al Anfitrión de tu casa para el cotejo de identidad'), 'que lo dice así');
  await yaCotejada();
  await ve('/#/auditoria#participantes');
  ok(await frase('Antes, en la Verificación') === 'Antes, en la Verificación, el Anfitrión termina de cotejar las cuentas registradas a tiempo, sin altas nuevas por este comicio.',
     `y Transparencia cuenta que las termina de cotejar él: «${await frase('Antes, en la Verificación')}»`);
  await page.close();
}

console.log('\n— La cuenta pendiente dice quién coteja en su casa, y deja escribirle —');
{
  // En una casa sin Gestor coteja el Anfitrión y entrar como Gestor se rechaza:
  // la tarjeta no remite a un Gestor. El manual aconseja escribir, y la tarjeta
  // da por dónde.
  const con = await ir('Participante', 'Registro');
  const conGestor = await lee(con, '/#/panel');
  // El texto concuerda con su botón, que escribe al grupo, y con el Inicio y el
  // acceso, que dicen «un Gestor»: nada de «tu Gestor».
  ok(conGestor.texto.includes('Acude a un Gestor de tu casa para el cotejo de identidad') && !conGestor.texto.includes('tu Gestor')
     && /entra como Gestor desde/.test(conGestor.texto),
     `con Gestor en la casa, se acude a uno de ellos, y la DEMO propone entrar como Gestor: «${conGestor.texto.slice(0, 120)}…»`);
  // El acceso pide además una fase, y cada una lleva a una sola casa.
  ok(/desde la pantalla de acceso, en la fase de Registro, y coteja esta alta/.test(conGestor.texto)
     && await svc(con, (s) => s.casaDelComicio(s.comicioEnFase('Registro')) === s.casaActiva()),
     `  por la fase de Registro, que es la que trae a su casa: «${conGestor.texto.match(/entra como Gestor[^.:]*/)?.[0] ?? '—'}»`);
  ok(conGestor.enlace === 'Escribir a los Gestores → #/comunicacion#gestores', `y la tarjeta deja escribirles: ${conGestor.enlace}`);
  ok(await con.locator('app-activar-cuenta [data-ahora][data-acto]').count() === 1,
     'y en el Inicio es su acto: con su caja y su punto');
  await con.close();

  const page = await nuevaSesion();
  await entrar(page, 'Propietario');
  ok(await sinGestoraEnElClubAlpino(page), 'la Dirección deja al Club Alpino sin Gestora');
  await entrar(page, 'Participante', 'Registro');
  for (const ruta of ['/#/panel', '/#/publicar']) {
    const sinGestor = await lee(page, ruta);
    ok(sinGestor.texto.includes('Acude al Anfitrión de tu casa para el cotejo de identidad') && !sinGestor.texto.includes('tu Gestor'),
       `${ruta}: sin Gestor, se acude al Anfitrión, que es quien coteja`);
    ok(/entra como Anfitrión desde/.test(sinGestor.texto),
       `${ruta}: y la DEMO propone entrar como Anfitrión, no como un Gestor que no hay`);
    ok(sinGestor.enlace === 'Escribir al Anfitrión → #/comunicacion#anfitrion', `${ruta}: y el botón le escribe a él: ${sinGestor.enlace}`);
  }
  ok((await lee(page, '/#/publicar')).texto.includes('Sin tu código no se publica, porque la autoría pública exige un censo fiable'),
     'y la sala conserva su porqué');
  await page.close();
}

// El cotejo propio lo hace otra persona, con su cuenta activada: al único
// Gestor, o a quien solo tiene en su casa un Gestor sin activar, la tarjeta no
// lo manda a un Gestor que no lo cotejaría.
console.log('\n— Para su propio cotejo, cada cual acude a quien puede hacerlo —');
{
  const nombrar = (page, cambios) => svcCon(page, (s, cambios) => cambios.every(([id, nombre, rol]) => s.nombrar(s.casaDelComicio(id), nombre, rol) === 'ok'), cambios);
  // Lo que dicen la tarjeta y el Inicio de a quién se acude: el Anfitrión, o un
  // Gestor dicho así o como «otro Gestor». El Ateneo vota con el censo fijado:
  // a quien llegó a él sin cotejar, el Inicio no le promete la sala, le avisa de
  // que el cotejo llega tarde; a quien figura en él y vuelve a la cola por
  // agotar su código, se la promete en cuanto lo cotejen (`dentro`).
  const acude = (l, quien, dentro) => (quien === 'el Anfitrión'
    ? l.texto.includes('Acude al Anfitrión de tu casa para el cotejo de identidad') && /entra como Anfitrión desde/.test(l.texto)
      && l.enlace?.endsWith(' → #/comunicacion#anfitrion')
    : l.texto.includes(`Acude a ${quien} de tu casa para el cotejo de identidad`) && /entra como Gestor desde/.test(l.texto)
      && l.enlace?.endsWith(' → #/comunicacion#gestores'))
    && l.pagina.includes(dentro ? `La sala se abrirá cuando ${quien} coteje tu identidad` : `aunque ${quien} la coteje ahora`);
  const dice = (l) => `«${l.texto.slice(l.texto.indexOf('Acude'), l.texto.indexOf(':', l.texto.indexOf('Acude')))}» → ${l.enlace}`;

  // Su única Gestora, nombrada con la cuenta por activar, no coteja aún.
  // La cuenta llega a la Votación sin cotejar: fuera del censo fijado.
  const una = await nuevaSesion();
  await entrar(una, 'Participante', 'Votación');
  await svc(una, (s) => {
    const yo = s.miNombre(), fila = s.censoDeLaCasaDe(s.casaActiva()).find(u => u.nombre === yo);
    s.enMiembro(s.casaActiva(), 'María González', m => ({ ...m, rol: 'Gestor', alta: { estado: 'CODIGO_EMITIDO' } }));
    s.enMiembro(s.casaActiva(), yo, m => ({ ...m, rol: 'Participante', alta: { estado: 'PENDIENTE' } }));
    s.enComicio(s.comicioActivo(), _c => ({ ..._c, congelacion: { ..._c.congelacion, censo: _c.congelacion.censo.filter(f => f.fila !== fila.id) } }));
  });
  const sinActivar = await lee(una);
  ok(acude(sinActivar, 'el Anfitrión', false), `con su única Gestora sin activar, se acude al Anfitrión, y el Inicio le espera a él: ${dice(sinActivar)}`);
  await svc(una, (s) => s.enMiembro(s.casaActiva(), 'María González', m => ({ ...m, rol: 'Gestor', alta: { estado: 'VERIFICADA' } })));
  const activada = await lee(una);
  ok(acude(activada, 'un Gestor', false), `activada, a un Gestor: ${dice(activada)}`);
  await una.close();

  // El único Gestor que agota su código no acude a sí mismo.
  const page = await nuevaSesion();
  await entrar(page, 'Participante', 'Votación');
  const { ateneo, yo } = await svc(page, (s) => ({ ateneo: s.comicioActivo(), yo: s.miNombre() }));
  await entrar(page, 'Propietario');
  ok(await nombrar(page, [[ateneo, yo, 'Gestor'], [ateneo, 'María González', 'Participante']]),
     `la Dirección hace de ${yo}, con el código aún por activar, el único Gestor del Ateneo`);
  await entrar(page, 'Participante', 'Votación');
  const agotada = await svcCon(page, (s, intentos) => {
    for (let i = 0; i < intentos; i++) s.activarConCodigo('000000');
    return s.estadoDeLaCuenta(s.miNombre());
  }, INTENTOS_DEL_CODIGO);
  ok(agotada.estado === 'PENDIENTE' && agotada.rol === 'Gestor' && !!agotada.codigoAnulado, 'agota los intentos de su código: vuelve a la cola, de Gestor');
  const unico = await lee(page);
  ok(acude(unico, 'el Anfitrión', true) && unico.texto.includes('anulado tras'),
     `el único Gestor acude al Anfitrión, no a un Gestor, que sería él, y sigue en el censo: ${dice(unico)}`);
  // Y con su alta declinada, solo el Anfitrión puede devolverla. El Ateneo ya
  // publicó su censo, así que no se declina de verdad: se escribe la ficha.
  const declinada = (alta) => svcCon(page, (s, alta) => s.enMiembro(s.casaActiva(), s.miNombre(), m => ({ ...m, rol: 'Gestor', alta })), alta);
  await declinada({ estado: 'RECHAZADA', declinadaPor: 'Lucía Méndez', motivo: 'Sin el libro de socios' });
  const perfil = (await lee(page, '/#/mi-perfil')).pagina;
  ok(perfil.includes('Queda firmado en el registro administrativo, y el Anfitrión de tu casa puede devolverla a la cola.') && !/cualquier Gestor/.test(perfil),
     `y con su alta declinada, su perfil dice que solo el Anfitrión puede devolverla a la cola: ${firmado(perfil)}`);
  await declinada({ estado: 'PENDIENTE' });

  // Con otra Gestora, acude a «otro Gestor».
  await entrar(page, 'Propietario');
  ok(await nombrar(page, [[ateneo, 'María González', 'Gestor']]), 'y la Dirección vuelve a nombrar Gestora a María González');
  await entrar(page, 'Participante', 'Votación');
  const otro = await lee(page);
  ok(acude(otro, 'otro Gestor', true), `con otra Gestora, el Gestor acude a «otro Gestor», que «un Gestor» parecería él: ${dice(otro)}`);
  await page.close();
}

// El código del Anfitrión fundador también es aleatorio, y lo ve el Técnico
// que despliega, que es quien debe entregarlo.
console.log('\n— El código del Anfitrión fundador lo emite, y lo ve, quien despliega —');
{
  const page = await nuevaSesion();
  await entrar(page, 'Técnico');
  await page.goto(URL + '/#/espacios'); await quieto(page);
  // Antes de rellenar nada, la DEMO dice hasta dónde llega una casa nueva.
  const nota = page.locator('#crear [data-dos-personas]');
  const avisa = await nota.count() ? (await nota.innerText()).replace(/\s+/g, ' ').trim() : '';
  ok(avisa === 'DEMO En una casa nueva, puedes ser dos personas: su Anfitrión, que entra por «Programado», y Juan Bonito Bueno, el único que se da de alta en la DEMO. Su comicio no llega a votarse, porque hacen falta tres contribuciones. Para llevar uno hasta los resultados, entra en la fase de Registro, donde puedes ser tres: Anfitrión, Gestor y, si te das de alta, Participante.',
     `el formulario avisa de que el comicio de una casa nueva no llega a votarse en la DEMO, y dice dónde seguir uno: «${avisa}»`);
  // Con solo la primera mayúscula, «Lidia fundadora» no sería lo que el teclado
  // del teléfono escribe después en su firma.
  ok(await page.locator('#anfitrion-de-la-casa').getAttribute('autocapitalize') === 'words', 'y en el teléfono, el teclado pone la mayúscula de cada nombre del Anfitrión, como en su firma');
  await desplegarCasa(page, 'Casa del apretón', 'Lidia Fundadora');
  const dicho = (await page.locator('app-espacios app-aviso [role=status]').textContent()) ?? '';
  const codigo = (dicho.match(/Entrega a Lidia Fundadora su código personal, (\d{6}),/) || [])[1];
  ok(/^[1-9]\d{5}$/.test(codigo ?? ''), `el aviso del despliegue le dice el código que tiene que entregar: ${codigo}`);
  const fila = page.locator('tr', { hasText: 'Lidia Fundadora' });
  ok((await fila.locator('[data-por-entregar]').innerText()).includes(codigo),
     'y se queda junto al nombre de la fundadora, en la lista, para cuando el aviso se haya ido');
  const id = await svc(page, (s) => s.comiciosDelServicio().find(e => e.anfitrion === 'Lidia Fundadora')?.id);
  const porEntregar = () => svcCon(page, (s, id) => s.codigoPorEntregar(s.casaDelComicio(id)), id);

  // La Dirección ni lo emitió ni es de la casa: no lo ve.
  await entrar(page, 'Propietario');
  ok(await porEntregar() === '' && await svc(page, (s) => s.censoDelServicio().find(f => f.nombre === 'Lidia Fundadora')?.cuenta.codigo ?? null) === null,
     'la Dirección no lo ve, ni por la lista ni por el censo del servicio: ni lo emitió ni coteja en esa casa');

  // La fundadora lo encuentra en su Inicio y activa su cuenta con él.
  await entrar(page, 'Anfitrión', 'Programado');
  const yo = await svc(page, (s) => s.miNombre());
  ok(yo === 'Lidia Fundadora' && (await page.locator('main').innerText()).includes(codigo),
     `la fundadora, en su Inicio, lee el mismo código: ${codigo}`);
  ok(await conCodigo(page, codigo) === 'VERIFICADA', 'y activa con él su cuenta');
  ok(await page.evaluate(() => !!document.activeElement?.closest('[data-ahora]') && !document.activeElement.closest('app-activar-cuenta')),
     'con el foco ya en el «Ahora» de su Inicio, que releva a la tarjeta');

  // Usado el código, ya no hay nada que entregar.
  await entrar(page, 'Técnico');
  await page.goto(URL + '/#/espacios'); await quieto(page);
  ok(await fila.locator('[data-por-entregar]').count() === 0 && await porEntregar() === '', 'activada la cuenta, la lista del Técnico deja de enseñarlo');

  // Y es como dice el formulario: a quién puede encarnar quien prueba la DEMO
  // en la casa en Registro, hoy y cuando lo esté la nueva.
  const quienes = () => svc(page, (s) => {
    const registro = s.comicioEnFase('Registro'), personas = [];
    let clave = '';
    for (const rol of ['Gestor', 'Anfitrión']) {
      s.cerrarSesion();
      if (s.entrarConRol(rol, registro)) { personas.push(s.miNombre()); clave = s.claveDeCasa(s.casaActiva()); }
    }
    s.cerrarSesion();
    if (s.crearCuenta('', registro, clave) === 'ok') personas.push(s.miNombre());
    return [...new Set(personas)];
  });
  const hoy = await quienes();
  await entrar(page, 'Anfitrión', 'Programado');
  await svc(page, (s) => s.viajarDias(s.diasDeFase()));
  const nueva = await quienes();
  ok(hoy.length === 3 && comparacionesDeQuienFirma(3) === 1 && nueva.join() === 'Lidia Fundadora,Juan Bonito Bueno' && comparacionesDeQuienFirma(2) === 0,
     `y así es: en la casa en Registro se puede ser ${hoy.join(', ')}, y en la nueva, solo ${nueva.join(' y ')}`);
  await page.close();
}
// La fundadora que agota sus intentos no deja la casa sin nadie que la
// administre: en ella aún no coteja nadie, y el código nuevo sale de donde salió
// el primero.
console.log('\n— Si la fundadora agota sus intentos, quien despliega le emite otro —');
{
  const page = await nuevaSesion();
  await entrar(page, 'Técnico');
  await page.goto(URL + '/#/espacios'); await quieto(page);
  await desplegarCasa(page, 'Casa de los intentos', 'Inés Fundadora');
  const id = await svc(page, (s) => s.comiciosDelServicio().find(e => e.anfitrion === 'Inés Fundadora')?.id);

  // Cinco códigos equivocados, en su Inicio.
  await entrar(page, 'Anfitrión', 'Programado');
  const bueno = await svc(page, (s) => s.estadoDeLaCuenta(s.miNombre()).codigo);
  const malo = bueno === '111111' ? '222222' : '111111';
  for (let i = 0; i < 5; i++) {
    const campo = page.getByRole('textbox', { name: 'Código personal' });
    await campo.fill(malo); await campo.press('Enter');
    // Cada fallo deja la tarjeta con la misma forma, con otra cifra: se espera
    // a la cuenta del servicio, y a que se pinte.
    await hastaQueElServicio(page, (s, quedan) => s.intentosDelCodigo() === quedan, 4 - i); await dosFotogramas(page);
  }
  const yo = await svc(page, (s) => ({ nombre: s.miNombre(), estado: s.estadoDeLaCuenta(s.miNombre()).estado }));
  ok(yo.nombre === 'Inés Fundadora' && yo.estado === 'PENDIENTE', 'al quinto fallo, el código de la fundadora se anula');
  const tarjeta = await page.locator('app-activar-cuenta').innerText();
  ok(/anulado tras cinco intentos/.test(tarjeta) && /Un Técnico del servicio te entregará tu código personal/.test(tarjeta) && !/a la cola|Acude al Anfitrión|la Dirección/.test(tarjeta),
     'y su tarjeta lo dice, y a quién pedir otro: a un Técnico, que lo emite en Espacios, y no a la Dirección, que no la abre, ni a quien coteja en la casa, que sería ella');
  ok(!/por cotejar/.test(await page.locator('li[app-entrada]', { hasText: 'Coteja las altas' }).innerText()), 'y no cuenta la suya entre las altas por cotejar');
  await page.goto(URL + '/#/espacio'); await quieto(page);
  ok(await page.locator('[data-sin-activar]').count() === 1 && await page.locator('[data-por-cotejar]').count() === 0,
     'ni la Configuración le pide cotejarla para que entre en el censo: nadie coteja lo suyo');
  // Lo mismo en su Inicio de participante: ni la cola, ni entrar como
  // Anfitrión, que es ella, ni escribirse.
  await svc(page, (s) => s.cambiarModoParticipacion(true));
  await page.goto(URL + '/#/panel'); await quieto(page);
  const comoParticipante = await page.locator('app-activar-cuenta').innerText();
  ok(/Un Técnico del servicio/.test(comoParticipante) && /entra como Técnico desde la\s+pantalla de acceso y pulsa «Reemitir código» en Espacios\. Después, cierra la sesión y entra otra vez como Anfitrión:/.test(comoParticipante)
     && !/a la cola|Acude a|entra como Anfitrión|Escribir a/.test(comoParticipante),
     'como participante, su Inicio también la manda al servicio, y la nota de la DEMO, a entrar como Técnico: ni uno ni otra, a sí misma');
  // Con un Gestor que ya coteja, la casa tiene quien le emita otro: él.
  const conGestor = (si) => svcCon(page, (s, si) => s.enCasa(s.casaActiva(), c => ({ ...c, miembros: si
    ? [...c.miembros, { id: c.miembros.length + 1, nombre: 'Gil Gestor', vinculo: '', rol: 'Gestor', alta: { estado: 'VERIFICADA' } }]
    : c.miembros.filter(m => m.nombre !== 'Gil Gestor') })), si);
  await conGestor(true); await quieto(page);
  const conQuien = await page.locator('app-activar-cuenta').innerText();
  ok(/Acude a un Gestor de tu casa/.test(conQuien) && /entra como Gestor/.test(conQuien) && !/Un Técnico/.test(conQuien),
     'y con un Gestor que ya coteja, a él, como cualquiera de la casa');
  await conGestor(false);
  // Sin ningún Técnico en el servicio, la tarjeta lo dice, y la nota de la DEMO
  // no manda a entrar por un puesto que no ejerce nadie.
  const nombrarAlTecnico = (rol) => svcCon(page, (s, rol) => {
    const suya = s._sesion();
    s.entrarConRol('Propietario');
    const r = s.nombrar(s.casaDelComicio('1'), 'Miguel Serrano', rol);
    s._sesion.set(suya);
    return r;
  }, rol);
  const retirado = await nombrarAlTecnico('Participante'); await quieto(page);
  const sinTecnicos = (await page.locator('app-activar-cuenta').innerText()).replace(/\s+/g, ' ');
  ok(retirado === 'ok' && /Hoy el servicio no tiene Técnicos: los nombra la Dirección\. El que nombre te entregará tu código personal\./.test(sinTecnicos)
     && !/entra como|Reemitir código/.test(sinTecnicos),
     'y sin ningún Técnico en el servicio, lo dice y no manda a entrar por su puesto');
  ok(await nombrarAlTecnico('Técnico') === 'ok', '  nombrado otra vez, vuelve a haber quien lo emita;');
  await svc(page, (s) => s.cambiarModoParticipacion(false));

  // En la lista del Técnico, la fila de la casa lo ofrece.
  await entrar(page, 'Técnico');
  await page.goto(URL + '/#/espacios'); await quieto(page);
  const fila = page.locator('tr', { hasText: 'Inés Fundadora' });
  const boton = fila.getByRole('button', { name: /^Reemitir código/ });
  ok(await boton.count() === 1 && /anuló por intentos fallidos/.test(await fila.innerText()),
     'en la fila de la casa, el Técnico ve el código anulado y puede reemitírselo');
  // Reemitir es otro cotejo, y se confirma como en la sala de Verificación,
  // con la misma pregunta; Escape desiste. Preguntar retira el aviso que haya,
  // que taparía los botones.
  await comp(page, (c) => c.aviso.texto.set('Lo que se dijo antes.'), 'app-espacios'); await quieto(page);
  await boton.click(); await asentado(page, 300);
  ok((await page.locator('app-espacios app-aviso').innerText()).trim() === '', 'la pregunta retira el aviso anterior');
  const confirmar = fila.getByRole('button', { name: 'Sí, reemitir el código para Inés Fundadora', exact: true });
  ok(await confirmar.count() === 1 && await confirmar.evaluate((b) => b === document.activeElement)
     && await fila.locator('[data-por-entregar]').count() === 0,
     'el botón pregunta si se ha cotejado la identidad, con el foco en el que confirma, y aún no emite nada');
  await page.keyboard.press('Escape'); await asentado(page, 300);
  ok(await confirmar.count() === 0 && await boton.evaluate((b) => b === document.activeElement),
     'Escape desiste y devuelve el foco a «Reemitir código»');
  await boton.click(); await asentado(page, 300);
  await confirmar.click(); await asentado(page, 800);
  const nuevo = ((await fila.locator('[data-por-entregar]').innerText().catch(() => '')).match(/\d{6}/) || [])[0];
  ok(/^[1-9]\d{5}$/.test(nuevo ?? '') && nuevo !== bueno && await fila.getByRole('button', { name: /^Reemitir código/ }).count() === 0,
     `que queda junto a su nombre para entregárselo (${nuevo}), y el botón se va`);
  ok(await page.evaluate((i) => document.activeElement?.getAttribute('data-acceder') === i, id),
     'con el foco en el «Visitar» de su fila, no perdido en la página');
  const actas = await svcCon(page, (s, id) => s.actasDe(id).filter(a => a.accion === 'Emite código personal para Inés Fundadora').map(a => a.actor), id);
  const tecnico = await svc(page, (s) => s.miNombre());
  ok(actas?.length === 2 && actas[1] === tecnico,
     `y el registro de la casa firma los dos códigos, el nuevo a nombre de ${tecnico}`);

  // Y con él activa su cuenta: la casa ya tiene quien la administre.
  await entrar(page, 'Anfitrión', 'Programado');
  ok(await conCodigo(page, nuevo ?? '') === 'VERIFICADA', 'con él la fundadora activa su cuenta, y su casa ya tiene quien la administre');
  await entrar(page, 'Técnico');
  ok(await svcCon(page, (s, id) => s.motivoSinReemitirAlFundador(s.casaDelComicio(id)), id) === 'con-quien-coteje',
     'y desde entonces el servicio ya no le emite códigos: los emite su casa');
  await page.close();
}

// El código de la fundadora solo lo ven ella y quien lo emitió. Si no le llega
// (quien desplegó la casa deja el servicio sin entregarlo, o ella lo pierde),
// «Anfitrión sin activar» no puede quedarse en el parte sin remedio: otro del
// servicio le emite uno nuevo mientras en su casa no coteje nadie, y el nuevo
// anula el anterior, como en una casa.
console.log('\n— Si el código de la fundadora no le llega, otro del servicio le emite uno nuevo —');
{
  const page = await nuevaSesion();
  await entrar(page, 'Técnico');
  await page.goto(URL + '/#/espacios'); await quieto(page);
  await desplegarCasa(page, 'Casa del código perdido', 'Olga Fundadora');
  const primero = await svc(page, (s) => s.codigoPorEntregar(s.comiciosDelServicio().find(x => x.anfitrion === 'Olga Fundadora').casa));
  ok(/^[1-9]\d{5}$/.test(primero), `quien despliega la casa ve el código de la fundadora para entregárselo (${primero})`);

  // Lo emitió alguien que ya no está en el servicio: quien mira no lo ve, y la
  // fila le ofrece otro.
  await svc(page, (s) => {
    const org = s.comiciosDelServicio().find(x => x.anfitrion === 'Olga Fundadora').casa;
    s.enMiembro(org, 'Olga Fundadora', m => ({ ...m, alta: { ...m.alta, emitidoPor: 'Técnico relevado' } }));
  });
  await quieto(page);
  const fila = page.locator('tr', { hasText: 'Olga Fundadora' });
  const boton = fila.getByRole('button', { name: /^Reemitir código/ });
  ok(await fila.locator('[data-por-entregar]').count() === 0 && await boton.count() === 1
     && /código sin usar que emitió otra persona/.test(await fila.innerText()),
     'si lo emitió otro, quien mira no ve el código, pero la fila dice que hay uno sin usar y le ofrece reemitirlo');
  // En un renglón, la frase escondería el estado tras la columna de la visita.
  await page.setViewportSize({ width: 1280, height: 900 }); await quieto(page);
  const marco = await page.locator('.tabla-en-fichas').first().evaluate((t) => ({ pide: t.scrollWidth, tiene: t.clientWidth }));
  ok(marco.pide <= marco.tiene, `y la frase parte en su columna: a 1280 px, la tabla cabe en su marco (pide ${marco.pide} y tiene ${marco.tiene})`);
  // De visita en esa casa, su fila no lleva «Visitar», sino «Finalizar visita».
  await svc(page, (s) => s.visitarComicio(s.comiciosDelServicio().find(x => x.anfitrion === 'Olga Fundadora').id, 'Entregar el código')); await quieto(page);
  await boton.click(); await asentado(page, 300);
  await fila.getByRole('button', { name: /^Sí, reemitir el código para / }).click(); await asentado(page, 800);
  const nuevo = ((await fila.locator('[data-por-entregar]').innerText().catch(() => '')).match(/\d{6}/) || [])[0];
  ok(/^[1-9]\d{5}$/.test(nuevo ?? '') && nuevo !== primero && await boton.count() === 0
     && await page.evaluate(() => !!document.activeElement?.hasAttribute('data-finalizar')),
     `el código nuevo queda junto a su nombre para entregárselo (${nuevo}), y el botón se va, con el foco en «Finalizar visita»`);

  // El primero ya no abre nada; el nuevo, sí.
  await entrar(page, 'Anfitrión', 'Programado');
  const yo = await svc(page, (s) => s.miNombre());
  ok(yo === 'Olga Fundadora' && await conCodigo(page, primero) === 'CODIGO_EMITIDO',
     'con el primer código, la fundadora no activa su cuenta: el nuevo lo anuló');
  ok(await conCodigo(page, nuevo ?? '') === 'VERIFICADA', 'y con el nuevo, sí');
  await page.close();
}

// El fundador entra en el censo con su vínculo, que coteja quien despliega, y
// no con el nombre de su rol, que tras un relevo seguiría en el censo.
console.log('\n— El vínculo del fundador se coteja al desplegar, y no es su rol —');
{
  const page = await nuevaSesion();
  await entrar(page, 'Técnico');
  await page.goto(URL + '/#/espacios'); await quieto(page);
  await page.locator('#nombre-de-la-organizacion').fill('Casa del vínculo');
  // Un nombre o un vínculo que el acta de un ámbito leería como otra cosa: su
  // campo dice por qué, y el botón no despliega.
  const vinculo = page.getByRole('textbox', { name: 'Vínculo del Anfitrión', exact: true });
  const boton = page.getByRole('button', { name: 'Desplegar la casa', exact: true });
  const errorDe = async (campo) => (await page.locator(`#${await campo.getAttribute('aria-describedby').then((ids) => ids?.split(' ')[0])}`).textContent())?.trim();
  await page.locator('#anfitrion-de-la-casa').fill('Arribas, Nieves');
  await vinculo.fill('Junta, Secretaría');
  await confirmarCalendario(page);
  ok(await page.locator('#anfitrion-de-la-casa').getAttribute('aria-invalid') === 'true'
     && /^Ese nombre lleva una coma seguida de espacio, y en el acta de un ámbito se leería como dos\. Escríbelo de otro modo\.$/.test(await errorDe(page.locator('#anfitrion-de-la-casa')))
     && await vinculo.getAttribute('aria-invalid') === 'true'
     && /^Ese vínculo lleva una coma seguida de espacio/.test(await errorDe(vinculo)),
     'un fundador «Arribas, Nieves» o un vínculo «Junta, Secretaría» los señala su campo: el acta de un ámbito los leería como dos');
  await vinculo.fill('Toda la organización');
  ok(/^«Toda la organización» no sirve de vínculo, porque así se llama el ámbito de un comicio para toda la casa\./.test(await errorDe(vinculo))
     && await boton.getAttribute('aria-disabled') === 'true',
     'y uno que se llama como el ámbito de toda la casa, también, con el botón apagado');
  await page.locator('#anfitrion-de-la-casa').fill('Nieves Arribas');
  await vinculo.fill('  Secretaría ');
  ok(await vinculo.getAttribute('aria-invalid') === null && await boton.getAttribute('aria-disabled') === null,
     'corregidos, nada que señalar');
  await page.getByRole('button', { name: 'Desplegar la casa', exact: true }).click();
  await asentado(page, 800);
  // Desplegada la casa, el formulario se vacía entero: también el vínculo, que,
  // si no, pasaría a la casa siguiente.
  const campos = await page.evaluate(() => ['#nombre-de-la-organizacion', '#vinculo-del-anfitrion']
    .map(c => document.querySelector(c)?.value ?? '—').concat(document.querySelector('#anfitrion-de-la-casa')?.value ?? '—'));
  ok(campos.every(v => v === ''), `y el formulario se vacía entero, vínculo incluido (${campos.map(v => `«${v}»`).join(', ')})`);
  const d = await svcCon(page, (s, vinculo) => {
    const inicio = s.iniciosConvocables('UTC', 0, 1)[0];
    const sinVinculo = s.desplegar('Casa sin vínculo', 'Olvido Ramos', inicio) === 'ok';
    const largo = s.motivosSinDesplegar('Casa larga', 'Ana Ruiz', inicio, 'v'.repeat(vinculo + 1))[0];
    const reservado = s.desplegar('Casa reservada', 'Ana Ruiz', inicio, 'Toda la organización');
    const deCasa = (nombre) => {
      const e = s.comiciosDelServicio().find(x => x.anfitrion === nombre);
      return { vinculo: s.censoDeLaCasaDe(e.casa).find(p => p.nombre === nombre)?.vinculo, codigo: s.codigoPorEntregar(e.casa),
               actas: s.actasDe(e.id).map(a => [a.actor, a.accion]) };
    };
    return { yo: s.miNombre(), con: deCasa('Nieves Arribas'), sin: sinVinculo && deCasa('Olvido Ramos'), largo, reservado };
  }, LARGO_DE_UN_VINCULO);
  ok(d.con.vinculo === 'Secretaría', `la fundadora entra en el censo con su vínculo, «${d.con.vinculo}», no con «Anfitrión»`);
  const acciones = d.con.actas.map(([, a]) => a);
  ok(acciones.length === 6 && /^Despliega la casa «Casa del vínculo»/.test(acciones[0])
     && acciones[1] === 'Coteja el vínculo de Nieves Arribas: Secretaría'
     && acciones[2] === 'Emite código personal para Nieves Arribas' && /calendario/i.test(acciones[3])
     && /^Compromete la semilla del sorteo: su huella SHA-256 es [0-9a-f]{64}$/.test(acciones[4])
     && /^Declara la configuración del comicio: \d+ votos por participante, un máximo de [\d.]+ caracteres y un umbral de participación del \d+ %$/.test(acciones[5])
     && d.con.actas.every(([actor], i) => actor === (i === 4 ? 'Servicio Zovilop' : d.yo)),
     `y el registro lo firma quien despliega, en orden: crea, coteja el vínculo, emite el código, fija el calendario y declara la configuración; la semilla la compromete el servicio (${acciones.length} actas)`);
  ok(d.sin && d.sin.vinculo === 'General' && d.sin.actas.some(([, a]) => a === 'Coteja el vínculo de Olvido Ramos: General'),
     'sin vínculo escrito, «General», como cualquier alta, y también cotejado');
  ok(d.largo === 'vinculo-largo', 'y uno que no cabe no se despliega: el servicio lo dice');
  ok(d.reservado === 'vinculo-reservado', 'ni uno que el acta de un ámbito leería como otra cosa, aunque se pida sin pantalla');
  const codigos = [d.con.codigo, d.sin && d.sin.codigo];
  ok(codigos.every(c => /^[1-9]\d{5}$/.test(c || '')) && codigos[0] !== codigos[1], `y cada despliegue saca su código: ${codigos.join(' y ')}`);
  await page.close();
}

await fin();
