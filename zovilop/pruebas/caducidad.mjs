// El olvido programado es un plazo y un derecho: nadie lo mueve, y vencido, los
// documentos dejan de publicarse.
//
// La sala de publicación dice a quien firma que su contribución se publicará
// con su nombre «durante N días». El servicio lo cumple y se niega a que un
// Anfitrión alargue o recorte el plazo, aunque la pantalla ya lo enseñe con
// candado.
import { URL, svc, svcCon, abrirNavegador, quieto, asentado } from './comun.mjs';
import { DIAS_DE_OLVIDO } from '../src/services/reglas.ts';
import { horaDeLaZona } from '../src/services/calendario.ts';

const { ok, ir, fin } = await abrirNavegador({ width: 1400, height: 1200 });
// Pasa del olvido programado del comicio de la sesión, y tantos días más, y da
// cuántos ha movido el día.
const pasarElOlvido = (page, mas) => svcCon(page, (s, mas) => {
  const dias = Math.ceil((s.instanteDelOlvido() - s.ahora()) / 86_400_000) + mas;
  s.viajarDias(dias);
  return dias;
}, mas);

// Lo que ve el Anfitrión de un comicio concluido, en una sola pestaña: cada
// parte vuelve a hoy al acabar.
const page = await ir('Anfitrión', 'Clasificación');

console.log('\n— El plazo del olvido programado no lo mueve nadie —');
{
  const d = await svc(page, (s) => {
    const previo = JSON.stringify(s.comicio(s.comicioActivo()).config);
    const rol = s.miRol();
    // En días naturales: un cambio de hora por medio quita o añade una hora a
    // las jornadas, y el olvido sigue a las 12:00.
    const plazo = () => Math.round((s.instanteDelOlvido() - Date.parse(s.calendario().limites[4])) / 86_400_000);
    const actas = () => s.registro().length;
    const antes = { plazo: plazo(), actas: actas() };

    // Su propio comicio: si alguien pudiera tocarlo, sería él. El plazo no es
    // una casilla de la configuración: pedirlo no guarda nada ni deja acta.
    s.configurarComicio({ diasOlvido: 1 });
    const tras1 = plazo();
    s.configurarComicio({ diasOlvido: 3650 });
    const tras3650 = plazo();

    return { rol, previo: antes.plazo, tras1, tras3650,
             intacta: JSON.stringify(s.comicio(s.comicioActivo()).config) === previo && !('diasOlvido' in s.comicio(s.comicioActivo()).config),
             sinActa: actas() === antes.actas };
  });
  ok(d.rol === 'Anfitrión', `la sesión es de Anfitrión (${d.rol})`);
  ok(d.previo === 180 && DIAS_DE_OLVIDO === 180, `el comicio publica sus documentos ${d.previo} días, los de la regla`);
  ok(d.tras1 === d.previo, `pedir 1 día no lo recorta (sigue en ${d.tras1})`);
  ok(d.tras3650 === d.previo, `pedir 3650 días no lo alarga (sigue en ${d.tras3650})`);
  ok(d.intacta && d.sinActa, 'y la configuración del comicio ni lo lleva ni cambia: no es una casilla, y pedirlo no deja acta');
}

console.log('\n— Vencido el plazo, los documentos dejan de publicarse —');
{
  const d = await svcCon(page, (s, plazo) => {
    // El estado sembrado: en Clasificación y a la vista.
    const antes = {
      fase: s.fase(),
      caducado: s.documentosCaducados(),
      censo: s.censoPublico(),
      resultados: s.resultadosPublicos()
    };

    // Envejece el comicio con el reloj de la DEMO: el calendario comprometido
    // no se mueve; avanza el día. Los días publicados se cuentan hasta el
    // vencimiento, a las 12:00 del último día del plazo en la zona del comicio:
    // la víspera queda a menos de un día de él, y el día justo, ya pasado.
    const diasPublicados = () => plazo + Math.floor((s.ahora() - s.instanteDelOlvido()) / 86_400_000);
    const envejecer = (diasDesdeElCierre) => {
      s.volverAHoy();
      s.viajarDias(diasDesdeElCierre - diasPublicados());
      return {
        dias: diasPublicados(),
        fase: s.fase(),
        caducado: s.documentosCaducados(),
        censo: s.censoPublico(),
        // Lo que de él se sirve: la tabla y su documento.
        servido: s.participantes().length + s.sellado('participantes').csv.length,
        resultados: s.resultadosPublicos(),
        // Y los números con que los citan: el de quien mira en el censo y el
        // público de una contribución, en la lista que se sirve.
        numeros: [s.numeroEnElCenso({ nombre: s.miNombre() }),
          s.contribuciones().find(p => p.id === s._contribucionesNumeradas()[0].id)?.id ?? ''].join(),
        // Y el libro: su documento, que da el par de cada duelo, su recuento y
        // la semilla con que se sorteó, que publica su cabecera.
        libro: [s.sellado('comparaciones').csv.length, s.libroComparaciones().filas, /semilla del sorteo: [0-9a-f]{64}/.test(s.sellado('comparaciones').csv)]
      };
    };

    const vispera = envejecer(plazo - 1);
    const justo = envejecer(plazo);
    const pasado = envejecer(plazo + 40);

    s.volverAHoy();
    const restaurado = { caducado: s.documentosCaducados(), resultados: s.resultadosPublicos() };
    return { plazo, antes, vispera, justo, pasado, restaurado };
  }, DIAS_DE_OLVIDO);

  ok(d.antes.fase === 'Clasificación', `el comicio sembrado está en Clasificación (${d.antes.fase})`);
  ok(d.antes.caducado === false, 'recién cerrado, no está caducado');
  ok(d.antes.resultados === true && d.antes.censo === true, 'y sus documentos están a la vista');

  ok(d.vispera.fase === 'Clasificación', 'la víspera del vencimiento sigue en Clasificación');
  ok(d.vispera.dias === d.plazo - 1, `lleva ${d.vispera.dias} días publicado (plazo ${d.plazo})`);
  ok(d.vispera.caducado === false, 'la víspera no ha caducado');
  ok(d.vispera.resultados === true, 'y los resultados siguen públicos');
  ok(d.vispera.censo === true && d.vispera.servido > 0, 'y el censo también');
  ok(/^[1-9]\d*,1$/.test(d.vispera.numeros), `con los números que citan los documentos (${d.vispera.numeros})`);
  ok(d.vispera.libro[0] > 0 && d.vispera.libro[1] > 0 && d.vispera.libro[2],
     'y el libro, con el par de cada duelo, su recuento y la semilla del sorteo');

  ok(d.justo.caducado === true, `cumplido el día ${d.plazo}, ha caducado`);
  ok(d.justo.resultados === false, 'los resultados dejan de publicarse');
  ok(d.justo.censo === false && d.justo.servido === 0,
    'y el censo deja de publicarse: ni su tabla ni su documento se sirven');
  ok(d.justo.numeros === '0,', `ni los números con que los citaban (${d.justo.numeros})`);
  ok(d.justo.libro.join() === '0,0,false', 'ni el libro con el par de cada duelo, ni su recuento, ni la semilla, que salen de él');

  ok(d.pasado.caducado === true, 'cuarenta días después sigue caducado');
  ok(d.pasado.resultados === false, 'y sigue sin publicarse');

  ok(d.restaurado.caducado === false && d.restaurado.resultados === true,
    'el estado de partida queda restituido');
}

console.log('\n— Y el Inicio deja de prometer lo que ya no se cumple —');
{
  // El «Ahora» del Anfitrión deja de decir que la clasificación es pública el
  // día en que se apaga, y el resumen de la fase, que el Técnico lee en su
  // visita, que los resultados son «públicos y auditables».
  const elInicio = async () => (await page.locator('main').innerText()).replace(/\s+/g, ' ');
  await quieto(page);
  const antes = await svc(page, (s) => ({
    caducado: s.documentosCaducados(), publicos: s.resultadosPublicos(), info: s.resumenDeLaFase()
  }));
  ok(antes.caducado === false, 'el comicio de la Clasificación aún está dentro de su plazo');
  ok(/públicos y auditables/.test(antes.info) && /Su clasificación es pública/.test(await elInicio()),
     `y el Inicio y el resumen de la fase lo dicen así («${antes.info}»)`);

  const dias = await pasarElOlvido(page, 1);
  await asentado(page, 700);
  const t = await elInicio();
  const despues = await svc(page, (s) => ({
    caducado: s.documentosCaducados(), publicos: s.resultadosPublicos(), info: s.resumenDeLaFase()
  }));

  ok(despues.caducado === true, `tras saltar ${dias} días el plazo del olvido se ha cumplido`);
  ok(despues.publicos === false, 'y los resultados han dejado de publicarse');
  ok(!/públicos y auditables/.test(despues.info),
     `así que el resumen de la fase ya no dice que lo sean («${despues.info}»)`);
  ok(/olvido programado/.test(despues.info), 'sino por qué se apagaron');
  ok(!/Su clasificación es pública/.test(t) && /Su clasificación ya no se publica/.test(t),
     'y el Inicio tampoco: dice que su clasificación ya no se publica');

  await svc(page, (s) => s.volverAHoy());
}

console.log('\n— La pantalla dice «ya no», no «aún no» —');
{
  await page.goto(URL + '/#/auditoria'); await quieto(page);

  const publicado = await page.evaluate(() => document.body.innerText);
  ok(!/ya no se publica/i.test(publicado), 'con los documentos a la vista no anuncia caducidad');

  await pasarElOlvido(page, 30);
  await asentado(page, 900);

  const caducado = await page.evaluate(() => document.body.innerText);
  ok(/ya no se publica/i.test(caducado), 'caducado, la pantalla lo dice');
  ok(/olvido programado/i.test(caducado), 'y lo llama por su nombre');
  ok(!/Se publicará el/i.test(caducado),
    'y NO anuncia la publicación de una votación cerrada hace meses');
  // La actividad de cada cual la promete el método del censo, y solo en él.
  await page.goto(URL + '/#/auditoria#participantes'); await quieto(page);
  const censo = await page.evaluate(() => document.body.innerText);
  ok(/El censo ya no se publica/i.test(censo) && !/se publicará junto con los resultados/i.test(censo),
    'ni el censo promete publicar la actividad de cada participante');

  await svc(page, (s) => s.volverAHoy());
}

// Sin publicarse, la clasificación sigue teniendo su recuento: el olvido
// conserva la huella de la tabla del cierre, no la de una con los votos a cero.
console.log('\n— Caducados los documentos, un olvido sigue sellando la clasificación que salió —');
{
  const d = await svc(page, (s, atrasarDuelo, atrasarSala, olvidarComo) => {
    const publicada = s.sellado('referentes').huella;
    const autor = s.referentes().map(p => p.firmante)
      .find(a => a && a !== 'Identidad olvidada' && s.cuentasDe(s.casaActiva())[a]?.rol === 'Participante');
    s.viajarDias(Math.ceil((s.instanteDelOlvido() - s.ahora()) / 86_400_000) + 10);
    const caducado = s.documentosCaducados();
    // El olvido cierra la sesión de quien lo ejerce: después vuelve la de antes.
    const ejercido = olvidarComo(s, autor);
    s.volverAHoy();
    return { publicada, autor, caducado, ejercido, publicos: s.resultadosPublicos(),
             sello: s.sellado('referentes').publicada, hoy: s.sellado('referentes').huella, alterado: s.sellado('referentes').alterado };
  });
  ok(d.caducado && d.ejercido && d.publicos,
     `${d.autor}, con una contribución entre los Referentes, ejerce el olvido con los documentos caducados, y de vuelta a hoy se publican otra vez`);
  ok(d.sello === d.publicada,
     `y Referentes conserva la huella que publicó al cierre (${d.publicada.slice(0, 8)}…), no la de una tabla con los votos a cero (${d.sello.slice(0, 8)}…)`);
  ok(d.hoy !== d.sello && d.alterado, 'y la de hoy, sin su contribución, va aparte');
}
await page.close();

// ---------------------------------------------------------------------------
console.log('\n— El cartel del olvido dice desde cuándo —');
{
  // Como todo cartel, dice desde cuándo en la primera frase, con fecha y hora:
  // quien llega meses después ha de saber desde cuándo faltan los documentos.
  // El instante se cuenta aquí aparte: el día del cierre en la zona del
  // comicio, más los días del olvido, naturales, a las 12:00, como cada
  // frontera, aunque medie un cambio de hora.
  const page = await ir('Participante', 'Clasificación', '/#/auditoria');
  const { fecha, huso, propia, dias } = await svcCon(page, (s, dias) => {
    s.viajarDias(Math.ceil((s.instanteDelOlvido() - s.ahora()) / 86_400_000) + 30);
    const c = s.calendario();
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
      timeZone: c.huso, year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(Date.parse(c.limites[4])).map(x => [x.type, x.value]));
    const dia = new Date(Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day) + dias));
    const dos = (n) => String(n).padStart(2, '0');
    return { fecha: `${dos(dia.getUTCDate())}/${dos(dia.getUTCMonth() + 1)}/${dia.getUTCFullYear()}`, huso: c.huso,
             propia: c.huso === Intl.DateTimeFormat().resolvedOptions().timeZone, dias };
  }, DIAS_DE_OLVIDO);
  // La zona, si no es la de quien lee, con su nombre corriente.
  const momento = `${fecha} a las 12:00${propia ? '' : `, ${horaDeLaZona(huso)}`}`;
  for (const documento of ['contribuciones', 'comparaciones', 'participantes', 'referentes']) {
    await page.evaluate((d) => { location.hash = `#/auditoria#${d}`; }, documento);
    await asentado(page, 700);
    const texto = ((await page.locator('app-cartel p').first().textContent()) ?? '').trim().replace(/\s+/g, ' ');
    const primera = texto.slice(0, texto.indexOf('. ') + 1);
    ok(primera === `Dejó de publicarse el ${momento}, a los ${dias} días naturales del cierre de la votación.`,
       `${documento}: el cartel empieza por desde cuándo: «${primera}»`);
  }
  await svc(page, (s) => s.volverAHoy());
  await page.close();
}

// ---------------------------------------------------------------------------
console.log('\n— Una fecha corta de otro año lleva su año —');
{
  // Pasado el olvido, el Inicio enseña una fecha de otro año: sin el año, una
  // fecha corta («desde el jue, 15/10») se lee como del que corre.
  //
  // La siembra se ancla al día en que se abre, y la Clasificación cerró su
  // votación cuatro días antes: en qué año cae cada fecha depende de ese día.
  // El cierre ha de ser de este año; el olvido y treinta días después, del
  // siguiente, y trescientos más tarde, de otro. Se fija uno en que se cumple
  // todo, el 24 de noviembre: ejecutada entre enero y mediados de agosto, la
  // sección suspendería sin que la aplicación hiciera nada mal.
  const page = await ir('Participante', 'Clasificación', '/#/panel', { fecha: `${new Date().getFullYear()}-11-24T10:00:00Z` });
  const lee = async () => ({
    frase: (await page.locator('app-calendario-del-comicio app-fases p[aria-hidden="true"]').textContent()).trim(),
    curso: (await page.locator('app-calendario-del-comicio li[aria-current="step"]').innerText()).replace(/\s+/g, ' '),
    documentos: (await page.locator('app-documentos-publicos').innerText()).replace(/\s+/g, ' ')
  });
  // «15/10/2026 a las 12:00 (…)»: el día y el año en que empezó la Clasificación.
  const empezo = await svc(page, (s) => s.momentoDelHito('finVotacion'));
  const [dia, anio] = [empezo.slice(0, 5), empezo.slice(6, 10)];
  const deEsteAnio = await lee();
  ok(new RegExp(`desde el \\S+ ${dia}\\.$`).test(deEsteAnio.frase) && !deEsteAnio.curso.includes(`${dia}/${anio}`),
     `en su año, sin el año: «${deEsteAnio.frase}»`);
  await pasarElOlvido(page, 30);
  await asentado(page, 900);
  const alAnioSiguiente = await lee();
  ok(alAnioSiguiente.frase.endsWith(` ${dia}/${anio}.`) && alAnioSiguiente.curso.includes(`desde el `) && alAnioSiguiente.curso.includes(`${dia}/${anio}`),
     `al año siguiente, la Clasificación dice desde qué año: «${alAnioSiguiente.frase}» · «${alAnioSiguiente.curso}»`);
  ok(/ya no, desde el \d\d\/\d\d(?!\/)/.test(alAnioSiguiente.documentos),
     `y el olvido, de ese mismo año, sigue sin él: «${alAnioSiguiente.documentos.match(/ya no, desde el [\d/]+/)?.[0]}»`);
  await svc(page, (s) => { s.viajarDias(300); });
  await asentado(page, 900);
  const masTarde = await lee();
  const olvido = masTarde.documentos.match(/ya no, desde el ([\d/]+)/)?.[1] ?? '';
  ok(/^\d\d\/\d\d\/\d{4}$/.test(olvido), `y otro año después, el olvido también lleva el suyo: «${olvido}»`);
  await svc(page, (s) => s.volverAHoy());
  await page.close();
}

// ---------------------------------------------------------------------------
console.log('\n— El censo se anuncia para el día en que sale —');
{
  const page = await ir('Anfitrión', 'Publicación');
  await page.goto(URL + '/#/auditoria#participantes'); await quieto(page);
  const d = await svc(page, (s) => ({
    finPublicacion: s.momentoDelHito('finPublicacion'),
    inicioPublicacion: s.momentoDelHito('inicioPublicacion'),
    censo: s.censoPublico()
  }));
  const texto = (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ');
  // La zona, si la nombra, va con su nombre corriente: «, hora de Madrid».
  const anuncio = (texto.match(/El censo aún no se ha publicado Se publicará el (\d{2}\/\d{2}\/\d{4} a las \d{2}:\d{2}(?:, hora [^,.]+)?)/) || [])[1] || '';

  ok(d.censo === false, 'en Publicación el censo aún no está publicado');
  ok(anuncio === d.finPublicacion,
    `lo anuncia para el cierre de la publicación (${anuncio}), que es cuando abre la Votación, y con su hora`);
  ok(anuncio !== d.inicioPublicacion,
    `y no para el inicio de la publicación (${d.inicioPublicacion})`);
  await page.close();
}

console.log('\n— Y ninguna sala ofrece lo que ya se retiró —');
{
  // La Clasificación sigue tras el olvido, pero ya no se consulta:
  // `resultadosPublicos()` es falso cumplido el plazo, y las salas le preguntan
  // a él y no a la fase.
  //
  // Cada oferta, con quien la ve dentro de plazo: la cuenta de la DEMO, que
  // firmó y quedó en un puesto, o alguien del censo que no firmó. Dentro de
  // plazo, cada una sale en alguna sala para quien le toca; pasado, ninguna
  // sale en ninguna, para ninguno de los dos. Sin ese control, una frase que
  // se reescribiera dejaría de buscarse sin que nada lo dijera. La de quien
  // firmó sin puesto (`miPuesto` vacío con los resultados publicados) no tiene
  // camino en una Clasificación sembrada: solo se mira que no salga después.
  const OFERTAS = [
    [/ya es pública y auditable/, 'firmó'],
    [/a la vista de todos/, 'firmó'],
    [/Consulta sus votos y su puntuación/, 'firmó'],
    [/Puedes consultarla en/, 'no firmó'],
    [/Puedes leer las de los demás/, 'no firmó'],
    [/Consulta tu contribución firmada, sus votos y su puesto/, null]
  ];
  const SALAS = ['/panel', '/publicar', '/votar', '/auditoria#referentes', '/auditoria#contribuciones'];

  const page = await ir('Participante', 'Clasificación');
  const firmo = await svc(page, (s) => ({ yo: s.miNombre(), casa: s.nombreDeLaCasa(),
    firmo: s.comicio(s.comicioActivo()).contribuciones.some(p => p.estado === 'vigente' && p.firmante === s.miNombre()),
    otro: s.participantes().map(u => u.nombre).find(n => n !== s.miNombre() && s.estadoDeLaCuenta(n)?.estado === 'VERIFICADA'
      && !s.comicio(s.comicioActivo()).contribuciones.some(p => p.estado === 'vigente' && p.firmante === n)) }));
  ok(!!firmo.yo && firmo.firmo && !!firmo.otro,
     `la sesión entra de verdad en «${firmo.casa}», con una contribución firmada, y en su censo hay quien no firmó (${firmo.otro})`);
  const como = (quien) => svcCon(page, (s, n) => { s._sesion.update(z => ({ ...z, nombre: n })); }, quien);
  const ofrecidas = async () => {
    const vistas = [];
    for (const ruta of SALAS) {
      await page.goto(URL + '/#' + ruta); await quieto(page);
      const t = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
      for (const [oferta] of OFERTAS) if (oferta.test(t)) vistas.push({ ruta, oferta, frase: t.match(oferta)[0] });
    }
    return vistas;
  };

  // Dentro de plazo.
  const dentro = { 'firmó': await ofrecidas() };
  await como(firmo.otro);
  dentro['no firmó'] = await ofrecidas();
  const sinVer = OFERTAS.filter(([oferta, quien]) => quien && !dentro[quien].some((v) => v.oferta === oferta))
    .map(([oferta, quien]) => `${oferta.source} (${quien})`);
  ok(sinVer.length === 0,
     `dentro de plazo, cada oferta sale para quien le toca: ${Object.entries(dentro).map(([q, vs]) => `${q}, ${vs.map((v) => `${v.ruta} «${v.frase}»`).join(', ')}`).join('; ')}`
     + (sinVer.length ? `; no salen ${sinVer.join(', ')}` : ''));

  // Pasado el olvido.
  const dias = await pasarElOlvido(page, 1);
  await asentado(page, 600);
  ok(await svc(page, (s) => s.documentosCaducados()),
     `tras saltar ${dias} días los documentos de este comicio están caducados`);
  const fuera = [...await ofrecidas()];
  await como(firmo.yo);
  fuera.push(...await ofrecidas());
  ok(fuera.length === 0,
     'y ninguna de las cinco salas ofrece consultar un documento retirado, ni a quien firmó ni a quien no'
     + (fuera.length ? ':\n      ' + fuera.map((v) => `${v.ruta}: «${v.frase}»`).join('\n      ') : ''));
  // Salvo los comprobantes de quien mira, que guarda su dispositivo: el
  // registro se sigue publicando y, si no cuadra con ellos, manda a
  // descargarlos allí.
  await svc(page, (s) => s.aparte.testigosDelRegistro.set([{ de: s.miNombre(), comicio: s.comicioActivo(), actas: 1, eslabon: s.registro()[0].eslabon }]));
  await page.goto(URL + '/#/auditoria#comparaciones'); await quieto(page);
  ok(await page.getByRole('button', { name: 'Tus comprobantes' }).count() === 1,
     'y Comparaciones sigue ofreciendo los comprobantes que guarda este dispositivo');

  await svc(page, (s) => s.volverAHoy());
  await page.close();
}

await fin();
