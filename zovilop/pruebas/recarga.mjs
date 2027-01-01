// La aplicación recuerda lo suyo al recargar la página, y aparta lo guardado
// que no le sirve.
//
// El servicio guarda su estado en `sessionStorage`, con su versión dentro, lo
// primero (`zovilop-estado`). El de otra versión no se lee: se retira,
// avisando.
//
// Se comprueba que:
//   - el estado sobrevive a la recarga;
//   - lo guardado son sus tres capas (lo del servicio, la sesión y el reloj de
//     la DEMO) y nada más;
//   - cada cambio se escribe una vez;
//   - un estado que no sirve se descarta y mandan las semillas, en vez de
//     dejar la pantalla a medias;
//   - la pestaña que vuelve sin lo que guardaba lo dice.
//
// Tarda varios minutos, repartidos entre sus secciones, muchas con su recarga.
import { readFile } from 'node:fs/promises';
import { URL, svc, svcCon, abrirNavegador, quieto, asentado, atrasarDuelo, hasta, hastaQueElServicio, entrar, sinAlmacen, provocarFallo, retirarProvocados, dosFotogramas, transicionesAcabadas, ventana, sinCuota, conCuota, comp, reiniciarLaDemo, seccion } from './comun.mjs';
// La clave del estado guardado y su versión, las del servicio: si se
// escribieran a mano, cada subida de versión obligaría a editarlas aquí, y
// olvidarlo daría un TypeError en vez de un fallo que dijera por qué.
import { CLAVE_ESTADO as CLAVE, VERSION_DEL_ESTADO as VERSION } from '../src/services/sesion.ts';
import { crearCalendario } from '../src/services/calendario.ts';

const { b, ok, ir, nuevaSesion, fallos, fin } = await abrirNavegador({ width: 1400, height: 1000 });

ok(Number.isInteger(VERSION) && VERSION > 0, `el estado se guarda en «${CLAVE}», con la versión ${VERSION} dentro`);

const leeGuardado = (page) => page.evaluate((k) => {
  const raw = sessionStorage.getItem(k);
  return raw ? JSON.parse(raw) : null;
}, CLAVE);

// Tocar el estado guardado y recargar. `mutar` recibe el estado y, a mano, el
// comicio en que está la sesión y su casa. Devuelve la página ya asentada.
const trasTocarYRecargar = async (page, mutar) => {
  await page.evaluate(([k, f]) => {
    const s = JSON.parse(sessionStorage.getItem(k));
    const c = s.sesion?.comicio ? s.servicio.comicios[s.sesion.comicio] : undefined;
    eval('(' + f + ')')(s, c, c && s.servicio.casas[c.casa]);
    sessionStorage.setItem(k, JSON.stringify(s));
  }, [CLAVE, mutar.toString()]);
  await page.reload(); await quieto(page);
  return page;
};

// Cada vez que se escribe la sesión, desde que se empieza a apuntar o desde la
// última lectura: cuántas filas lleva su libro.
const apuntarEscrituras = (page) => page.evaluate((k) => {
  window.escritas = [];
  const guardar = Storage.prototype.setItem;
  Storage.prototype.setItem = function (clave, valor) {
    if (clave === k) window.escritas.push(valor);
    return guardar.call(this, clave, valor);
  };
}, CLAVE);
const escrituras = (page) => page.evaluate(() => window.escritas.splice(0)
  .map(e => { const g = JSON.parse(e); return g.servicio.comicios[g.sesion.comicio].libro.length; }));

// El texto entero del aviso de una pantalla que no llega, porque su código no
// se descarga, y que ofrece recargar en ella. Se sigue aquí, sin recargar. Un
// trozo que no llegó no se vuelve a pedir en la misma página: lo que se
// compruebe después va en otra pestaña o tras recargar.
const avisoDeSalaFallida = async (page) => {
  const desde = fallos.length;
  await provocarFallo(page, /chunk-[^/]*\.js$/);
  await page.evaluate(() => { location.hash = '#/auditoria'; });
  const aviso = page.locator('[data-sala-fallida]');
  await aviso.waitFor();
  const texto = (await aviso.locator('#sala-fallida').innerText()).replace(/\s+/g, ' ').trim();
  await aviso.getByRole('button', { name: 'Seguir aquí' }).click();
  await aviso.waitFor({ state: 'detached' });
  await page.unroute(/chunk-[^/]*\.js$/);
  // Lo que dice la consola del fallo se provocó aquí: no es de la DEMO.
  retirarProvocados(fallos, desde, /No se ha podido abrir \/auditoria/);
  return texto;
};

await seccion('Lo guardado es lo que el servicio tiene, en sus tres capas, y sobrevive a la recarga', ir('Anfitrión', 'Clasificación'), async (page) => {
  // La versión va delante; detrás, lo que tendría el servidor, la sesión y el
  // reloj de la DEMO. Lo de la pestaña (borradores, marcas de lectura, la sala
  // de publicación montada) va en sus claves, no aquí.
  const guardado = await leeGuardado(page);
  ok(Object.keys(guardado).join() === 'version,servicio,sesion,demo' && guardado.version === VERSION,
     `lo guardado son la versión (${VERSION}) y tres capas: ${Object.keys(guardado).join(', ')}`);
  ok(Object.keys(guardado.servicio).sort().join() === 'avisosApagados,casas,comicios,correo,marco'
     && Object.keys(guardado.demo).sort().join() === 'conEfectos,desfaseDias',
     `lo del servicio es ${Object.keys(guardado.servicio).join(', ')}; el reloj, ${Object.keys(guardado.demo).join(' y ')}`);
  ok(Object.keys(guardado.sesion).sort().join() === 'comicio,modoParticipacion,nombre,puesto',
     `y la sesión dice quién, con qué puesto, en qué comicio y en qué modo (${Object.keys(guardado.sesion).join(', ')})`);
  ok(JSON.stringify(guardado) === await svc(page, s => JSON.stringify(s.estadoEntero())),
     'y es, letra a letra, lo que el servicio tiene');

  const antes = {
    ruta: page.url().replace(URL, ''),
    texto: await page.evaluate(() => document.body.innerText.length),
    usuario: await svc(page, s => s.miNombre()),
    casa: await svc(page, s => s.nombreDeLaCasa())
  };
  ok(antes.ruta.startsWith('/#/panel'), `se entra en el panel: ${antes.ruta}`);

  await page.reload(); await quieto(page);

  ok(page.url().replace(URL, '') === antes.ruta,
     `y tras recargar se sigue en ${antes.ruta} (está en ${page.url().replace(URL, '')})`);
  ok(await svc(page, s => s.miNombre()) === antes.usuario,
     `con la misma sesión abierta (${antes.usuario})`);
  ok(await svc(page, s => s.nombreDeLaCasa()) === antes.casa,
     `y en la misma casa (${antes.casa})`);
  const despues = await page.evaluate(() => document.body.innerText.length);
  ok(Math.abs(despues - antes.texto) <= 2,
     `y con la misma pantalla delante (${antes.texto} caracteres, ahora ${despues})`);

  // Las horas se guardan como instantes, números que JSON devuelve como se
  // fueron: nada que rehacer al volver.
  ok(await svc(page, s => { const { libro } = s.comicio(s.comicioActivo()); return libro.length > 0 && libro.every(a => Number.isSafeInteger(a.fechada)); }),
     'y las horas del libro vuelven como se guardaron: instantes, no el texto de una fecha');
  ok(await svc(page, s => s.registro().length > 0 && s.registro().every(a => Number.isSafeInteger(a.fechada))),
     'lo mismo las del registro administrativo');
});

// Una sesión de otra versión se descarta con el mismo aviso que un estado roto,
// que dice cuál de los dos era: lo de otra versión no lo ha estropeado nadie.
await seccion('Una sesión de otra versión se descarta, avisando', ir('Anfitrión', 'Clasificación'), async (page) => {
  const marcada = (s, c, o) => { o.nombre = 'CASA DE OTRA VERSION'; };
  // Primero, que la marca se lee con la versión de hoy: si no, lo de abajo
  // aprobaría en vacío.
  await trasTocarYRecargar(page, marcada);
  ok(await svc(page, s => s.nombreDeLaCasa()) === 'CASA DE OTRA VERSION', 'un estado de esta versión se lee');
  for (const [que, version] of [['con la versión siguiente dentro', VERSION + 1], ['sin versión', undefined], ['con la anterior', VERSION - 1]]) {
    // Descartado el de antes, no queda sesión: se vuelve a entrar.
    await svc(page, s => s.entrarConRol('Anfitrión', s.comicioEnFase('Clasificación'))); await quieto(page);
    await trasTocarYRecargar(page, new Function('s', 'c', 'o', `(${marcada})(s, c, o); ${version === undefined ? 'delete s.version' : `s.version = ${version}`};`));
    ok(await svc(page, s => s.sesionDescartada() && s.descartadaDeOtraVersion() && !s.haySesion() && s.nombreDeLaCasa() !== 'CASA DE OTRA VERSION'),
      `el estado ${que} no se lee: la DEMO arranca de la siembra y dice que era de otra versión`);
    ok((await leeGuardado(page)).version === VERSION, '  y en su sitio se guarda uno de esta versión');
  }
  ok(/No se ha podido recuperar la sesión anterior: es de otra versión de la DEMO, que esta no sabe leer\./.test(await page.locator('body').innerText()),
    'el descarte se avisa a la vista, y dice que la sesión era de otra versión');
  // Sin remitir a ningún registro de cambios: la DEMO publicada no cambia, y
  // nadie promete explicar qué cambió en una copia.
  const enElAviso = await page.locator('section.aviso-de-sesion a').count();
  ok(enElAviso === 0, `  y no remite a ningún registro de cambios (${enElAviso} enlaces)`);
  // «Entendido» se lleva el aviso con su botón: el foco pasa al título.
  await page.getByRole('button', { name: 'Entendido' }).click(); await quieto(page);
  ok(!/No se ha podido recuperar la sesión anterior/.test(await page.locator('body').innerText())
    && await page.evaluate(() => document.activeElement?.tagName === 'H1'),
    '«Entendido» lo retira y deja el foco en el título, no en el body');
});

// El día de la DEMO se guarda como desfase, con el rastro del viaje: sin él,
// recargar devolvería el día a hoy con las cuentas que el viaje ya cerró.
await seccion('El día de la DEMO y el rastro del viaje sobreviven a la recarga', ir('Anfitrión', 'Votación'), async (page) => {
  const antes = await svc(page, (s) => {
    s.viajarDias(10);
    return { dia: s.hoy(), fase: s.fase(), fijado: s.diaFijado(), rastro: s.viajeConEfectos() };
  });
  ok(antes.fijado && antes.fase === 'Clasificación' && antes.rastro,
     `diez días después (${antes.dia}) la asamblea concluye y el viaje deja rastro`);
  await page.reload(); await quieto(page);
  const tras = await svc(page, (s) => ({ dia: s.hoy(), fase: s.fase(), fijado: s.diaFijado(), rastro: s.viajeConEfectos() }));
  ok(tras.dia === antes.dia && tras.fijado && tras.fase === 'Clasificación',
     `y tras recargar sigue en ${tras.dia}, con la asamblea en ${tras.fase}`);
  ok(tras.rastro, 'con el rastro del viaje, que la banda sigue avisando');
  const deVuelta = await svc(page, (s) => { s.volverAHoy(); return { fijado: s.diaFijado(), rastro: s.viajeConEfectos() }; });
  await page.reload(); await quieto(page);
  const hoy = await svc(page, (s) => ({ fijado: s.diaFijado(), rastro: s.viajeConEfectos() }));
  ok(!deVuelta.fijado && !hoy.fijado && hoy.rastro,
     'y de vuelta a hoy, recargar sigue en la fecha real sin perder el aviso de lo que el viaje dejó');
  // Hacia atrás el desfase es negativo, y la sesión no se descarta por ello.
  const atras = await svc(page, (s) => {
    s.viajarDias(-2);
    return { dia: s.hoy(), fijado: s.diaFijado(), filas: s.comicio(s.comicioActivo()).libro.length };
  });
  await page.reload(); await quieto(page);
  const trasAtras = await svc(page, (s) => ({ dia: s.hoy(), fijado: s.diaFijado(), filas: s.comicio(s.comicioActivo()).libro.length,
    descartada: s.sesionDescartada() }));
  ok(atras.fijado && trasAtras.fijado && trasAtras.dia === atras.dia && trasAtras.filas === atras.filas && !trasAtras.descartada,
     `y dos días antes de hoy (${atras.dia}), recargar sigue ahí, con la sesión entera`);
});

await seccion('Lo guardado lleva cada comicio una vez, esté donde esté la sesión', ir('Anfitrión', 'Votación'), async (page) => {
  // Cada comicio va entero y en un solo sitio, bajo su identificador: la sesión
  // solo dice en cuál está. Pasar a otro de la casa y volver no copia nada ni
  // deja nada atrasado.
  const entrarEn = (id) => svcCon(page, (s, id) => s.entrarEnComicio(id), id);
  const guardado = async () => {
    await asentado(page, 300);
    const g = await leeGuardado(page);
    return { donde: g.sesion.comicio, comicios: Object.keys(g.servicio.comicios).sort().join(),
             cabales: Object.entries(g.servicio.comicios).every(([id, c]) => c.id === id && Array.isArray(c.libro)), mide: JSON.stringify(g).length };
  };
  const alEntrar = await guardado();
  ok(alEntrar.cabales, `al entrar, lo guardado lleva cada comicio bajo su identificador (${alEntrar.comicios})`);
  const otro = await svc(page, (s) => s.comiciosDe(s.casaActiva()).find(c => c.id !== s.comicioActivo()).id);
  ok(await entrarEn(otro), `se pasa al otro comicio de la casa (${otro})`);
  const enElOtro = await guardado();
  ok(enElOtro.donde === otro && enElOtro.comicios === alEntrar.comicios && enElOtro.mide === alEntrar.mide,
     'y solo cambia dónde está la sesión: los comicios guardados son los mismos, y lo guardado mide lo mismo');
  ok(await entrarEn(alEntrar.donde), 'y se vuelve');
  const deVuelta = await guardado();
  ok(deVuelta.donde === alEntrar.donde && deVuelta.comicios === alEntrar.comicios && deVuelta.mide === alEntrar.mide,
     `y lo guardado vuelve a ser lo que era (${Math.round(alEntrar.mide / 1024)} kB): el libro de la asamblea no va dos veces`);
});

await seccion('Los calendarios de todos los comicios sobreviven a la recarga', ir('Anfitrión', 'Clasificación'), async (page) => {
  const calendario = crearCalendario({ fecha: '2026-03-22', huso: 'Europe/Madrid', diaDeCierre: 0 });
  // Los demás conservan el suyo: un comicio sin calendario no es válido.
  const ids = await svc(page, s => [s.comicioActivo(), Object.keys(s._comicios()).find(id => id !== s.comicioActivo())]);
  await trasTocarYRecargar(page, new Function('s', `for (const id of ${JSON.stringify(ids)}) s.servicio.comicios[id].calendario = ${JSON.stringify(calendario)};`));
  ok(await svc(page, s => !s.sesionDescartada() && Object.values(s._comicios()).every(c => Object.isFrozen(c.calendario)
      && Object.isFrozen(c.calendario.limites) && Object.isFrozen(c.calendario.desfases))),
    'se restauran todos, con sus niveles, como valores inmutables');
  const guardado = await leeGuardado(page);
  ok(ids.every(id => JSON.stringify(guardado.servicio.comicios[id].calendario) === JSON.stringify(calendario)),
    'el del comicio de la sesión y el de otro conservan exactamente sus compromisos');
  await trasTocarYRecargar(page, s => {
    Object.values(s.servicio.comicios)[1].calendario.limites[0] = 'fecha dañada';
  });
  ok(await svc(page, s => s.sesionDescartada() && !s.haySesion()
    && Object.keys(s._comicios()).sort().join() === '1,2,3,4,5,6' && Object.values(s._comicios()).every(c => !!c.calendario)),
    'un calendario dañado no permite restaurar parcialmente el estado: vuelve la siembra, con sus seis compromisos');
});

await seccion('Cada cambio se escribe una vez', ir('Participante', 'Votación'), async (page) => {
  // El voto guarda la sesión en el acto, porque solo se confirma guardado, y el
  // effect que guarda cualquier cambio despierta después por el mismo voto. La
  // sesión entera crece con el libro: no debe escribirse dos veces. Se vota por
  // el servicio y se cuentan las escrituras hasta que la página se asienta.
  await svc(page, s => s.activarConCodigo(s.estadoDeLaCuenta(s.miNombre()).codigo) === 'ok');
  await page.goto(URL + '/#/votar'); await quieto(page);
  await atrasarDuelo(page); await quieto(page);
  const votos = await svc(page, s => s.actividadPropia().votosDados);
  await apuntarEscrituras(page);
  await svc(page, s => {
    const [a, b] = window.ng.getComponent(document.querySelector('app-votacion')).pareja();
    return s.votar(a.id, b.id) === 'ok';
  });
  await quieto(page);
  const escritas = await escrituras(page);
  const vivo = await svc(page, s => ({ votos: s.actividadPropia().votosDados, libro: s.comicio(s.comicioActivo()).libro.length }));
  const guardado = await leeGuardado(page);
  const suLibro = guardado.servicio.comicios[guardado.sesion.comicio].libro;
  ok(vivo.votos === votos + 1 && suLibro.length === vivo.libro,
     `el voto se guarda (${vivo.votos} votos; el libro guardado tiene ${suLibro.length} filas, como el vivo)`);
  ok(escritas.length === 1,
     `y la sesión se escribe una vez, no otra igual cuando despierta el effect (${escritas.length}, con ${escritas.join(' y ')} filas en el libro)`);
});

// Navegar no es un acto: los guardianes de las salas ponen el modo de quien
// entra (participación o rol), y si ya era ese, no hay nada que guardar. La
// sesión entera crece con el libro, y se escribiría en cada entrada.
await seccion('Entrar en una sala con el mismo modo no vuelve a escribir la sesión', ir('Gestor', 'Votación'), async (page) => {
  await apuntarEscrituras(page);
  const escritasTras = async (ruta) => {
    await page.goto(URL + '/#/' + ruta); await quieto(page);
    return (await escrituras(page)).length;
  };
  // Del Inicio del puesto a otra sala del puesto, y de vuelta: el modo ya era
  // el del rol.
  const delRol = [await escritasTras('verificacion'), await escritasTras('panel-gestor')];
  // Al Inicio de participación cambia el modo, una vez; luego, a una sala que
  // no es del rol y de vuelta, no. Transparencia, que solo se lee: en la sala
  // de votación, servir el duelo sí escribiría.
  const alParticipar = await escritasTras('panel');
  const enParticipacion = [await escritasTras('auditoria'), await escritasTras('panel')];
  const modo = await svc(page, s => s.enModoParticipacion());
  ok(delRol.every(n => n === 0), `entre las salas del rol, con el modo de rol, no se escribe nada (${delRol.join(' y ')} escrituras)`);
  ok(alParticipar === 1 && modo && enParticipacion.every(n => n === 0),
     `cambiar al modo participación se guarda una vez (${alParticipar}), y moverse en él, ninguna (${enParticipacion.join(' y ')})`);
});

// Qué tumba una sesión guardada lo prueba, campo a campo y regla a regla,
// `sesion.test.mjs`. Aquí, lo que hace la DEMO con una que no vale: no aplica
// nada de ella, vuelve a la siembra, lo dice en el acceso y guarda una entera.
await seccion('Un estado guardado que no sirve se descarta, y mandan las semillas', ir('Anfitrión', 'Clasificación'), async (page) => {
  // Primero, que lo guardado se aplica; si no, lo de abajo aprobaría en vacío.
  // La marca es el nombre de la casa de la sesión.
  const marcar = (s, c, o) => { o.nombre = 'CASA MARCADA'; };
  await trasTocarYRecargar(page, marcar);
  ok(await svc(page, s => s.nombreDeLaCasa()) === 'CASA MARCADA',
     'lo guardado se aplica al recargar: la casa se llama como decía el estado');
  const CASOS = [
    ['sin lo del servicio', (s) => { delete s.servicio; }],
    ['sin los miembros de su casa', (s, c, o) => { delete o.miembros; }],
    ['con dos filas del libro con el mismo ordinal', (s, c) => { c.libro[1].n = c.libro[0].n; }],
    ['con la forma pero sin coherencia, con cero votos por persona', (s, c) => { c.config.votosPorParticipante = 0; }],
    ['que ni se puede leer', null]
  ];
  for (const [que, torcer] of CASOS) {
    if (torcer) await trasTocarYRecargar(page, new Function('s', 'c', 'o', `(${marcar})(s, c, o); (${torcer})(s, c, o);`));
    else { await page.evaluate((k) => sessionStorage.setItem(k, '{esto no es JSON'), CLAVE); await page.reload(); await quieto(page); }
    await hasta(page, () => location.hash.startsWith('#/login'));
    // Con el estado roto, el Inicio se quedaría a medio pintar. El censo quitado
    // vuelve entero, no en `undefined`.
    const d = await svc(page, s => ({ sesion: s.haySesion(), descartada: s.sesionDescartada(), casas: Object.values(s._casas()).map(o => `${o.nombre}, ${o.miembros.length}`) }));
    ok(!d.sesion && d.descartada && d.casas.length > 1 && !d.casas.some(c => c.startsWith('CASA MARCADA') || c.endsWith(', 0'))
      && page.url().replace(URL, '').startsWith('/#/login'),
      `uno ${que} se descarta entero: sin sesión, en el acceso y con cada casa y su censo de la siembra (${d.casas.join('; ')})`);
    ok(await page.getByRole('alert').filter({ hasText: 'La DEMO se ha iniciado de nuevo' }).count() === 1
      && /No se ha podido recuperar la sesión anterior: estaba dañada\./.test(await page.locator('body').innerText()),
      '  y se dice en pantalla, que estaba dañada y no que era de otra versión');
    const rehecho = await leeGuardado(page);
    ok(Object.keys(rehecho).join() === 'version,servicio,sesion,demo' && Object.keys(rehecho.servicio).length === 5,
      '  y en su sitio se guarda uno nuevo, entero, desde las semillas');
    // Descartado, no queda sesión: se vuelve a entrar para la vuelta siguiente.
    await svc(page, s => s.entrarConRol('Anfitrión', s.comicioEnFase('Clasificación')));
    await quieto(page);
  }
  // Y sin nada guardado, como vuelve la pestaña de un teléfono que cerró el
  // navegador mientras se usaba otra aplicación: con su historial y sin su
  // almacén. En una dirección que se abre por primera vez no se ha perdido
  // nada, y la puerta dice para quién es.
  await page.goto(URL + '/#/panel-anfitrion'); await quieto(page);
  await sinCuota(page); await page.evaluate(() => sessionStorage.clear());
  const puertas = [];
  for (const cargar of [() => page.reload(), () => page.goto(URL + '/?otra#/panel-anfitrion')]) {
    await cargar(); await quieto(page);
    const dice = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
    puertas.push(['sesión anterior: el navegador no la ha conservado.', 'Esa página es solo para el rol Anfitrión'].map(t => dice.includes(t)).join());
  }
  ok(puertas.join(' y ') === 'true,false y false,true',
     `la pestaña que vuelve a su sala sin nada guardado dice que la sesión se perdió, y la que la abre por primera vez, para quién es (${puertas.join(' y ')})`);
});

await seccion('Un voto sin guardar queda pendiente y puede reintentarse', ir('Participante', 'Votación'), async (page) => {
  // Activada de verdad, con su código: una cuenta activada sin firma no
  // pasaría la lectura del guardado al recargar.
  await svc(page, s => s.activarConCodigo(s.estadoDeLaCuenta(s.miNombre()).codigo) === 'ok');
  await page.goto(URL + '/#/votar'); await quieto(page);
  const original = await svc(page, s => ({ votos: s.actividadPropia().votosDados, filas: s.comicio(s.comicioActivo()).libro.length }));
  const textos = await svc(page, s => s.comicio(s.comicioActivo()).contribuciones.map(p => p.texto));
  // El duelo se atrasa hasta cumplir la espera, para que `votar()` llegue al
  // guardado, que es lo que aquí falla.
  await atrasarDuelo(page);
  const duelo = () => page.evaluate(() => document.querySelector('[data-duelo]')?.getBoundingClientRect().top ?? null);
  const dueloAntes = await duelo();
  await sinCuota(page, CLAVE);
  await comp(page, (c) => {
    window.parAntesDelFallo = c.pareja().map(p => p.id);
    c.elegir('A'); c.confirmarVoto();
  }, 'app-votacion');
  await page.getByRole('alert').filter({ hasText: 'Mantén esta pestaña abierta. Un voto que no se haya guardado sigue pendiente: vuelve a confirmarlo.' }).waitFor();
  // Abajo, flotando: arriba empujaría la sala.
  const [avisoAbajo] = await page.locator('[data-guardado-fallido]').evaluateAll((es) => es.map((e) => {
    const r = e.getBoundingClientRect();
    return { fijo: getComputedStyle(e.parentElement).position === 'fixed', arriba: r.top, abajo: r.bottom, alto: innerHeight };
  }));
  ok(avisoAbajo?.fijo && avisoAbajo.arriba > avisoAbajo.alto / 2 && avisoAbajo.abajo <= avisoAbajo.alto && await duelo() === dueloAntes,
    'el aviso flota abajo, a la vista, sin empujar la sala');
  // En papel no sale: fijo, saldría en cada hoja.
  await page.emulateMedia({ media: 'print' });
  ok(!await page.locator('[data-guardado-fallido]').evaluateAll((es) => es.some((e) => e.getClientRects().length > 0)),
    'y en papel no sale, que es de la pantalla y saldría en cada hoja');
  await page.emulateMedia({ media: 'screen' });
  const fallo = await svc(page, s => ({ votos: s.actividadPropia().votosDados, filas: s.comicio(s.comicioActivo()).libro.length }));
  ok(JSON.stringify(fallo) === JSON.stringify(original), 'el voto rechazado no cuenta ni deja fila');
  ok(await page.evaluate(() => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }))),
    'mientras falla el guardado se solicita confirmación antes de abandonar la pestaña');
  ok(await comp(page, (c) => {
    return JSON.stringify(c.pareja().map(p => p.id)) === JSON.stringify(window.parAntesDelFallo) && c.elegida() === 'A';
  }, 'app-votacion'), 'la sala conserva el duelo y la elección para reintentar');
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Descargar la sesión' }).click();
  const download = await downloadPromise;
  // Los trozos se juntan antes de decodificar: una letra de dos bytes partida
  // saldría como dos rombos. Por eso se mira también el texto.
  const flujo = await download.createReadStream();
  const partes = []; for await (const parte of flujo) partes.push(parte);
  const copia = JSON.parse(Buffer.concat(partes).toString('utf8'));
  const suComicio = copia.servicio.comicios[copia.sesion.comicio];
  ok(suComicio.libro.length === original.filas && Array.isArray(copia.servicio.casas[suComicio.casa].miembros),
    'la copia descargada conserva la sesión sin inventar un voto confirmado');
  ok(JSON.stringify(suComicio.contribuciones.map(p => p.texto)) === JSON.stringify(textos),
    'y sus textos llegan letra a letra, tildes incluidas');
  // Cada reintento fallido cambia el aviso: igual no se volvería a oír.
  const reintento = page.locator('[data-guardado-fallido] [data-reintento-fallido]');
  const leerReintento = async () => await reintento.count() ? (await reintento.innerText()).trim() : '';
  await page.getByRole('button', { name: 'Reintentar guardado' }).click();
  await asentado(page, 200);
  const primero = await leerReintento();
  await page.getByRole('button', { name: 'Reintentar guardado' }).click();
  await asentado(page, 200);
  const segundo = await leerReintento();
  ok(/^Otro intento, y tampoco/.test(primero) && /^2 intentos más, y tampoco/.test(segundo),
    `reintentar sin conseguirlo lo dice dentro del aviso, y cada vez: «${primero}» → «${segundo}»`);
  await conCuota(page);
  await page.getByRole('button', { name: 'Reintentar guardado' }).click();
  ok(await svc(page, s => !s.guardadoFallido()), 'el aviso desaparece cuando se consigue guardar');
  await asentado(page, 200);
  ok(await svc(page, s => s.intentosFallidos() === 0)
    && await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--reserva-avisos').trim()) === '0px',
    'y con él, la cuenta de intentos y lo que reservaba abajo');
  ok(await page.evaluate(() => window.dispatchEvent(new Event('beforeunload', { cancelable: true }))),
    'tras recuperar el guardado se puede salir sin esa advertencia');
  await comp(page, (c) => c.confirmarVoto(), 'app-votacion');
  await quieto(page);
  ok(await svc(page, s => s.actividadPropia().votosDados === 1), 'reintentar la confirmación registra un solo voto');
  await page.reload(); await quieto(page);
  ok(await svc(page, s => s.actividadPropia().votosDados === 1 && !s.sesionDescartada()), 'el voto confirmado sobrevive a la recarga');
});

// Lo que el dispositivo guarda de un acto (la hoja de lo firmado, el
// justificante de un duelo) solo vale si el acto está guardado: al recargar,
// un acto perdido con su prueba puesta acusaría al cierre de una manipulación
// que no hubo, y una prueba quitada de un acto que vuelve dejaría de
// comprobarse. Por eso la firma, la retirada y el duelo, como el voto, se dan
// por hechos con lo guardado, y su prueba se guarda con ellos o no se guarda.
await seccion('Una firma, una retirada o un duelo sin guardar no se dan por hechos, ni dejan su prueba en el dispositivo',
  ir('Participante', 'Publicación'), async (page) => {
  await svc(page, s => s.activarConCodigo(s.estadoDeLaCuenta(s.miNombre()).codigo) === 'ok');
  // Por el servicio, como desde la sala: abierta y con su espera cumplida.
  const firmar = () => svcCon(page, (s, texto, atrasarDuelo, atrasarSala) => {
    s.abrirSalaDeFirma(); atrasarSala(s);
    return s.publicar(texto, s.miNombre()) === 'ok';
  }, 'Propongo que el orden del día se publique una semana antes de cada sesión.');
  const loQueHay = () => svc(page, s => ({ mia: !!s.miContribucion(), hoja: !!s.miHojaFirmada(), fallo: s.guardadoFallido() }));

  await sinCuota(page, CLAVE);
  const firmada = await firmar();
  const sinFirma = await loQueHay();
  ok(!firmada && !sinFirma.mia && !sinFirma.hoja && sinFirma.fallo,
     `sin guardar, la firma no se da por hecha, y el dispositivo no se lleva su hoja (${JSON.stringify(sinFirma)})`);
  // Recargar, aceptando lo que pregunte la pestaña: ni contribución ni hoja.
  await conCuota(page);
  const aceptar = (d) => d.accept();
  page.on('dialog', aceptar);
  await page.reload(); await quieto(page);
  const recargada = await loQueHay();
  ok(!recargada.mia && !recargada.hoja, `y tras recargar, ni contribución ni hoja: lo del dispositivo casa con lo guardado (${JSON.stringify(recargada)})`);

  // Si se firmó de verdad, la retirada sin guardar la deja, con su hoja.
  const deVerdad = await firmar();
  const conFirma = await loQueHay();
  ok(deVerdad && conFirma.mia && conFirma.hoja, 'guardando, la firma se da por hecha, con su hoja en el dispositivo');
  await sinCuota(page, CLAVE);
  const retirada = await svc(page, s => s.retirar() === 'ok');
  const sinRetirar = await loQueHay();
  ok(!retirada && sinRetirar.mia && sinRetirar.hoja && sinRetirar.fallo,
     `sin guardar, la retirada no se da por hecha: la contribución sigue, y su hoja, que la buscará en la lista (${JSON.stringify(sinRetirar)})`);
  await conCuota(page);
  await page.reload(); await quieto(page);
  const trasRecargar = await loQueHay();
  ok(trasRecargar.mia && trasRecargar.hoja, 'y tras recargar siguen las dos');
  ok(await svc(page, s => s.retirar() === 'ok') && !(await loQueHay()).hoja, 'guardando, la retirada se lleva la hoja');
  page.off('dialog', aceptar);
});

{
  const page = await ir('Participante', 'Votación');
  await svc(page, s => s.activarConCodigo(s.estadoDeLaCuenta(s.miNombre()).codigo) === 'ok');
  const delLibro = () => svc(page, s => {
    const c = s.comicio(s.comicioActivo());
    return { filas: c.libro.length, extracciones: Object.values(c.extracciones).reduce((n, k) => n + k, 0),
             justificadas: s.misJustificantes()?.filas.length ?? 0 };
  });
  const antes = await delLibro();
  // Con la cuota agotada, lo de antes del duelo cabe: guardarlo otra vez no ha
  // de apagar el aviso, ni la sala volver a pedir el duelo sin parar.
  await sinCuota(page, CLAVE, true);
  const servido = await svc(page, s => s.proponerComparacion());
  const sinServir = await delLibro();
  ok(servido === null && JSON.stringify(sinServir) === JSON.stringify(antes) && await svc(page, s => s.guardadoFallido()),
     `sin guardar, el duelo no se sirve: ni fila, ni extracción gastada, ni justificante (${JSON.stringify(sinServir)})`);
  // En la sala, lo mismo: ningún duelo mientras no se guarde, y en cuanto se
  // guarda, sale, con su fila y su justificante.
  await page.goto(URL + '/#/votar'); await quieto(page);
  ok(await page.locator('[data-duelo]').count() === 0 && await page.locator('[data-guardado-fallido]').isVisible()
     && await page.getByText('El siguiente duelo saldrá en cuanto se pueda guardar: pulsa «Reintentar guardado».').isVisible(),
     'y la sala, con el guardado fallando, no enseña ninguno, y dice por qué y qué hacer');
  await conCuota(page);
  await page.getByRole('button', { name: 'Reintentar guardado' }).click();
  const sale = await hasta(page, () => document.querySelectorAll('[data-duelo]').length === 2);
  const servidoAhora = await delLibro();
  ok(sale && servidoAhora.filas === antes.filas + 1 && servidoAhora.justificadas === antes.justificadas + 1,
     `en cuanto se guarda, la sala lo pide y sale, con su fila y su justificante (${JSON.stringify(servidoAhora)})`);
  await page.close();
}

// Lo mismo con lo que tiene borrador: un mensaje o una configuración que no se
// guardan no se dan por hechos, y lo escrito sigue en su borrador. Si no, la
// pantalla diría «enviado» o «guardado», quitaría el borrador, y una recarga se
// llevaría lo hecho y lo escrito.
await seccion('Un mensaje o una configuración sin guardar no se dan por hechos, y lo escrito se queda',
  ir('Participante', 'Votación'), async (page) => {
  await svc(page, s => s.activarConCodigo(s.estadoDeLaCuenta(s.miNombre()).codigo) === 'ok');
  await sinCuota(page, CLAVE);
  const mensaje = await svc(page, s => {
    const buzon = () => s.casa(s.casaActiva()).correo.length;
    const antes = buzon();
    const motivo = s.motivoSinEnviar('Ana Martínez', 'Te escribo por lo del local');
    const enviado = s.enviar('Ana Martínez', 'Te escribo por lo del local', 'Participante') === 'ok';
    return { motivo, enviado, nuevos: buzon() - antes };
  });
  ok(mensaje.motivo === null && !mensaje.enviado && mensaje.nuevos === 0,
     `sin guardar, el mensaje que cabe enviar no se da por enviado, y no queda en el buzón (${JSON.stringify(mensaje)})`);
  await conCuota(page);
  await svc(page, s => s.guardarYa());
});

{
  const page = await ir('Anfitrión', 'Registro', '/#/espacio');
  const antes = await svc(page, s => s.config().votosPorParticipante);
  const campo = page.locator('#votos-por-participante');
  await campo.fill(String(antes + 5)); await quieto(page);
  await sinCuota(page, CLAVE);
  const guardar = async () => {
    await page.getByRole('button', { name: 'Guardar este comicio', exact: true }).click(); await asentado(page, 500);
    return (await page.locator('main').innerText()).replace(/\s+/g, ' ');
  };
  const dice = await guardar();
  const tras = await svc(page, s => ({ ratio: s.config().votosPorParticipante, borrador: !!s.borradorDeFormulario('comicio') }));
  ok(dice.includes('No se ha podido guardar la configuración: este navegador no deja guardar, y no estaría al recargar. Lo escrito se conserva. Repítelo cuando se pueda guardar.')
     && tras.ratio === antes && tras.borrador
     && await campo.inputValue() === String(antes + 5),
     `sin guardar, la configuración no se da por guardada: lo dice, el comicio sigue con ${tras.ratio} y lo escrito se queda, en el campo y en su borrador`);
  await conCuota(page);
  await svc(page, s => s.guardarYa());
  await guardar();
  const guardada = await svc(page, s => ({ ratio: s.config().votosPorParticipante, borrador: !!s.borradorDeFormulario('comicio') }));
  ok(guardada.ratio === antes + 5 && !guardada.borrador, `y con el guardado de vuelta se guarda, y el borrador se va (${JSON.stringify(guardada)})`);
  // Con solo el nombre cambiado tampoco se guarda nada: no queda a medias.
  await page.locator('#nombre-del-comicio').fill('Asamblea de primavera'); await quieto(page);
  await sinCuota(page, CLAVE);
  const soloElNombre = await guardar();
  ok(soloElNombre.includes('No se ha podido guardar la configuración: ') && !soloElNombre.includes('guardado a medias'),
     'si solo cambia el nombre y no se guarda, lo dice igual, y no que quede a medias');
  await conCuota(page);
  await page.close();
}

// Y en las pantallas de los demás actos, cada una dice qué no se ha podido
// hacer, cómo estaría al recargar y que se repita (`noSeGuardo`), con todo como
// estaba. «Reintentar guardado» solo quita el aviso general: el acto sigue sin
// hacer. Que ninguno deja nada a medias lo prueba, uno a uno,
// `fachada.test.mjs`. De cada acto: lo que se pulsa, lo que dice y, si hace
// falta, lo que se hace antes y lo que sigue ahí para repetirlo.
console.log('\n— Cada pantalla dice qué acto no se ha podido guardar, y que se repita —');
{
  const SOFIA = 'Sofía Navarro', ATENEO = { id: '1', casa: 'Ateneo de Valdebruma' };
  const VISITAR = [({ visitas }, { id }) => { visitas.visitar(id); visitas.iniciar('Lo pide la junta'); }, `abrir la visita a «${ATENEO.casa}»`, 'no seguiría abierta', null,
    ({ visitas }, { id }) => { visitas.visitar(id); const { escrito } = visitas.pidiendo(); visitas.pidiendo.set(null); return escrito === 'Lo pide la junta'; }];
  const PANTALLAS = [
    ['Gestor', '/#/verificacion', 'app-verificacion', [
      [(c, quien) => { c.editar(quien, 'Comunicación'); c.cotejar(quien); }, `cotejar el vínculo de ${SOFIA}`, 'seguiría sin cotejar'],
      [(c, quien) => { c.preguntar(quien); c.emitir(quien); }, `emitir el código de ${SOFIA}`, 'no valdría'],
      [(c, quien) => { c.pedirMotivo(quien); c.motivo = 'No consta en la casa'; c.declinar(quien); }, `declinar el alta de ${SOFIA}`, 'seguiría en la cola'],
      [(c, quien) => c.deshacer(quien), `devolver a la cola el alta de ${SOFIA}`, 'seguiría declinada', (c, quien) => c.declinar(quien)]], SOFIA],
    ['Propietario', '/#/permisos', 'app-permisos', [
      [(c, quien) => { c.proponer(c.mostradas().find(u => u.nombre === quien), 'Anfitrión'); c.motivo.set('Lo pide la junta'); c.confirmar(); },
        'asignar el rol de Anfitrión a María González', 'seguiría como Gestor', null,
        () => document.querySelector('#motivo-del-relevo')?.value === 'Lo pide la junta']], 'María González'],
    ['Anfitrión', '/#/espacio', 'app-configuracion', [
      [(c) => { c.pedirRenovar(); c.renovar(); }, 'renovar la clave', 'volvería la de antes']]],
    ['Técnico', '/#/panel-tecnico', 'app-inicio-tecnico', [VISITAR], ATENEO],
    ['Técnico', '/#/espacios', 'app-espacios', [
      VISITAR,
      [({ visitas }) => visitas.finalizar(), `finalizar la visita a «${ATENEO.casa}»`, 'seguiría abierta', ({ visitas }, { id }) => { visitas.visitar(id); visitas.iniciar('Sin Gestor'); }],
      [(c) => { const nueva = c.servicio.comiciosDelServicio().at(-1); c.preguntar(nueva); c.reemitir(nueva); }, 'reemitir el código de Nieves Arribas', 'no valdría',
        (c) => c.servicio.desplegar('Casa de las Eras', 'Nieves Arribas', c.servicio.iniciosConvocables('UTC', 0, 1, false)[0])]], ATENEO],
    // El aviso general queda tras el redactor: cerrado, el mensaje sigue ahí.
    ['Anfitrión', '/#/comunicacion', 'app-comunicacion', [
      [() => {
        const redactor = document.querySelector('app-redaccion'), texto = redactor.querySelector('textarea');
        texto.value = 'Quedan dos altas por cotejar.'; texto.dispatchEvent(new Event('input'));
        [...redactor.querySelectorAll('button')].find(b => b.textContent.trim() === 'Enviar').click();
      }, 'enviar el mensaje', 'no seguiría enviado', (c) => c.abrirRedaccion('María González'),
        (c) => {
          const escrito = document.querySelector('app-redaccion textarea')?.value;
          c.cerrarRedaccion(escrito);
          return escrito === 'Quedan dos altas por cotejar.' && c.servicio.borradorDeMensaje('María González') === escrito;
        }],
      [() => { const c = window.ng.getComponent(document.querySelector('app-tablon-de-avisos')); c.cuerpo.set('La sala abre a las ocho.'); c.porConfirmar.set(true); c.confirmar(); },
        'publicar el aviso', 'no seguiría ahí', () => { location.hash = '/comunicacion#avisos'; },
        () => document.querySelector('#cuerpo-del-aviso').value === 'La sala abre a las ocho.']]],
    ['Participante', '/#/mi-perfil', 'app-perfil', [
      [(c) => { c.abrirOlvido(); c.olvidar(); }, 'ejercer tu derecho al olvido', 'tu cuenta seguiría en la casa', null,
        () => !!document.querySelector('[data-olvidar]')?.checkVisibility()]]],
    // Con un código que no es: sin apuntar el intento, no dice si vale.
    ['Participante', '/#/panel', 'app-activar-cuenta', [
      [(c) => { c.codigo = '999999'; c.activar(); }, 'comprobar tu código', 'el intento no constaría']]]
  ];
  for (const [rol, ruta, sala, actos, dato] of PANTALLAS) {
    const page = await ir(rol, 'Votación', ruta);
    const estado = () => svc(page, s => JSON.stringify(s.estadoEntero()));
    for (const [hacer, acto, estaria, antes, sigueAhi] of actos) {
      if (antes) { await comp(page, antes, sala, dato); await quieto(page); }
      const habia = await estado();
      await sinCuota(page, CLAVE);
      await comp(page, hacer, sala, dato);
      const frase = `No se ha podido ${acto}: este navegador no deja guardar, y ${estaria} al recargar.`;
      const dicha = await hasta(page, (f) => /^( [^.]+\.)? Repítelo cuando se pueda guardar\./.test(document.body.innerText.split(f)[1] ?? ''), frase);
      const lista = !sigueAhi || await comp(page, sigueAhi, sala, dato);
      await conCuota(page);
      await page.getByRole('button', { name: 'Reintentar guardado' }).click();
      ok(dicha && lista && await svc(page, s => !s.guardadoFallido()) && await estado() === habia, `${rol}, en ${ruta}: «${frase}»`);
    }
    await page.close();
  }
}

await seccion('La pantalla que no llega dice qué conserva recargar en ella', ir('Participante', 'Votación'), async (page) => {
  await quieto(page);
  const guardada = await avisoDeSalaFallida(page);
  ok(guardada.endsWith('Reintentar vuelve a cargar esa pantalla, y la sesión de esta pestaña se conserva.'),
     `con la sesión guardada, que la recarga la conserva: «${guardada}»`);
  // Un acto que no se guardó se deshizo: recargar no pierde nada. Lo que no
  // espera a guardarse, sí, que solo está en la página.
  await sinCuota(page, CLAVE);
  const deshecho = await svc(page, s => s.activarConCodigo('999999'));
  const trasElActo = await avisoDeSalaFallida(page);
  ok(deshecho === 'sin-guardar' && trasElActo === guardada, `y tras un acto que no se guardó, también: «${trasElActo}»`);
  await svc(page, s => s.viajarDias(1));
  const sinGuardar = await avisoDeSalaFallida(page);
  ok(sinGuardar.endsWith('Reintentar vuelve a cargar esa pantalla, pero lo que no se ha podido guardar se perdería.'),
     `y con el día movido sin guardar, que se perdería: «${sinGuardar}»`);
  await conCuota(page);
});

// En el teléfono, la barra que confirma se clava abajo, donde sale el aviso. El
// aviso no la tapa, no empuja la sala ni se lleva el foco; al guardar, el foco
// vuelve a la barra.
const enLaSalaSinGuardar = async (ancho, alto) => {
  const page = await ir('Participante', 'Votación');
  await page.setViewportSize({ width: ancho, height: alto });
  await svc(page, s => s.activarConCodigo(s.estadoDeLaCuenta(s.miNombre()).codigo) === 'ok');
  await page.goto(URL + '/#/votar'); await quieto(page);
  await atrasarDuelo(page);
  await quieto(page);
  const votar = page.getByRole('button', { name: /^Votar/ }).first();
  if (await votar.count()) await votar.click();
  await asentado(page, 300);
  await sinCuota(page, CLAVE, true);
  const medir = () => page.evaluate(() => {
    const caja = (e) => { const r = e?.getBoundingClientRect(); return r ? { arriba: r.top, abajo: r.bottom } : null; };
    return { barra: caja(document.querySelector('[role=slider]')), aviso: caja(document.querySelector('[data-guardado-fallido]')),
      alto: innerHeight, y: scrollY, foco: document.activeElement?.getAttribute('role') ?? null,
      reserva: getComputedStyle(document.documentElement).getPropertyValue('--reserva-avisos').trim() };
  });
  // Con el teclado: End confirma. La barra se suelta sola un momento después y
  // hasta entonces no admite otra confirmación.
  const confirmar = async () => {
    const barra = page.getByRole('slider').first();
    if (!await barra.count()) return;
    await barra.focus();
    await page.keyboard.press('End');
    await hasta(page, () => {
      const e = document.querySelector('app-deslizador');
      return !e || window.ng.getComponent(e).confirmando === false;
    });
    await dosFotogramas(page); await transicionesAcabadas(page);
  };
  return { page, medir, confirmar };
};

console.log('\n— En el teléfono, el guardado que falla se dice abajo, sin tapar la barra del voto —');
{
  const { page, medir, confirmar } = await enLaSalaSinGuardar(390, 844);
  const antes = await medir();
  await confirmar();
  const tras = await medir();
  ok(tras.aviso && tras.aviso.arriba >= 0 && tras.aviso.abajo <= tras.alto, 'el aviso sale abajo, entero a la vista');
  ok(tras.barra && antes.barra && tras.aviso && tras.barra.abajo <= tras.aviso.arriba && tras.barra.arriba <= antes.barra.arriba + 1,
    `y la barra del voto sigue encima, sin que nada la empuje (de ${Math.round(antes.barra?.arriba)} a ${Math.round(tras.barra?.arriba)}, con el aviso desde ${Math.round(tras.aviso?.arriba)})`);
  ok(tras.foco === 'slider', 'sin llevarse el foco, que sigue en la barra');
  // El pie deja el hueco que tapa el aviso.
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await dosFotogramas(page);
  const pie = await page.evaluate(() => {
    const fila = document.querySelector('footer > div')?.getBoundingClientRect();
    const aviso = document.querySelector('[data-guardado-fallido]')?.getBoundingClientRect();
    return fila && aviso ? { fila: fila.bottom, aviso: aviso.top } : null;
  });
  ok(pie && pie.fila <= pie.aviso, 'y lo último de la pantalla se puede subir por encima: el pie deja el hueco que tapa');
  await page.evaluate(() => window.scrollTo(0, 0)); await dosFotogramas(page);
  // Volver a confirmar el voto que no se guardó es otro intento.
  await confirmar();
  const otra = await medir();
  const linea = page.locator('[data-guardado-fallido] [data-reintento-fallido]');
  const dice = await linea.count() ? (await linea.innerText()).trim() : '';
  ok(/^Otro intento, y tampoco/.test(dice), `volver a confirmar el voto que no se guardó se cuenta como otro intento${dice ? '' : ': el aviso no dice nada'}`);
  ok(otra.barra && otra.aviso && otra.barra.abajo <= otra.aviso.arriba, 'y el aviso, que crece, sigue sin tapar la barra');
  // El aviso está fuera de las tarjetas, pero pulsarlo no deshace la elección:
  // el voto sigue pendiente, como la firma en su sala.
  await page.locator('[data-guardado-fallido] p').first().click(); await ventana(page, 250, 'pulsar el aviso no deshace la elección');
  ok(await page.getByRole('slider').count() === 1 && await svc(page, s => s.guardadoFallido()),
     'y pulsar el aviso no deshace la elección: la barra sigue');
  await conCuota(page);
  const reintentar = page.getByRole('button', { name: 'Reintentar guardado' });
  if (await reintentar.count()) await reintentar.click();
  await asentado(page, 300);
  const final = await medir();
  ok(!final.aviso && final.reserva === '0px' && final.foco === 'slider',
    'conseguido el guardado, el aviso se va, deja de reservar, y el foco vuelve a la barra del voto');
  await confirmar();
  ok(await svc(page, s => s.actividadPropia().votosDados === 1), 'y desde ella el voto se confirma');
  // Si vuelve a fallar (con cualquier cambio), el aviso vuelve a reservar.
  await sinCuota(page, CLAVE);
  await svc(page, s => s.enCasa(s.casaActiva(), _c => ({ ..._c, miembros: [..._c.miembros] })));
  await asentado(page, 300);
  const vuelta = await medir();
  ok(vuelta.aviso && vuelta.reserva !== '0px' && vuelta.reserva !== '', `si vuelve a fallar, el aviso vuelve a reservar lo que tapa (${vuelta.reserva || 'nada'})`);
  await conCuota(page);
  await page.close();
}

// Con la ventana más baja que la sala, la barra va clavada abajo y es ella la
// que se clava encima del aviso.
console.log('\n— Y con la barra clavada al borde de abajo, el aviso la deja encima —');
{
  const { page, medir, confirmar } = await enLaSalaSinGuardar(390, 520);
  const antes = await medir();
  await confirmar();
  const tras = await medir();
  ok(antes.barra && antes.barra.abajo >= antes.alto - 20, `la barra va clavada al borde de abajo (acaba en ${Math.round(antes.barra?.abajo)} de ${antes.alto})`);
  ok(tras.barra && tras.aviso && tras.barra.abajo <= tras.aviso.arriba && tras.foco === 'slider',
    'y al salir el aviso, se clava encima de él, con el foco');
  await conCuota(page);
  await page.close();
}

// En el escritorio la barra del voto también se clava encima del aviso. Lo que
// tiene el foco sin ir clavado sube con la página: si el aviso fuera a taparlo,
// la página baja lo justo.
console.log('\n— Si el aviso del guardado tapa lo que tiene el foco, lo sube por encima —');
{
  const { page, medir, confirmar } = await enLaSalaSinGuardar(1280, 760);
  const antes = await medir();
  await confirmar();
  const tras = await medir();
  ok(antes.barra && tras.aviso && antes.barra.abajo > tras.aviso.arriba,
    'en su sitio, la barra quedaría debajo del aviso');
  ok(tras.barra && tras.aviso && tras.barra.abajo <= tras.aviso.arriba && tras.barra.arriba >= 0 && tras.foco === 'slider',
    `y en el escritorio también se clava encima de él, con el foco (la página baja ${Math.round(tras.y - antes.y)} px)`);
  await conCuota(page);
  await page.close();
}
{
  // Un control al pie de la vista, en el perfil, enfocado sin desplazar, y un
  // guardado que falla.
  const page = await ir('Participante', 'Votación');
  await page.setViewportSize({ width: 1280, height: 760 });
  await page.goto(URL + '/#/mi-perfil'); await quieto(page);
  const elegido = await page.evaluate(() => {
    const c = [...document.querySelectorAll('main :is(a[href], button, input, select)')]
      .find((e) => e.checkVisibility() && e.getBoundingClientRect().top + scrollY > innerHeight + 200);
    if (!c) return null;
    c.dataset.alPie = '';
    scrollTo(0, c.getBoundingClientRect().bottom + scrollY - innerHeight + 8);
    c.focus({ preventScroll: true });
    return (c.getAttribute('aria-label') || c.textContent).trim().replace(/\s+/g, ' ').slice(0, 30);
  });
  await dosFotogramas(page);
  const caja = () => page.evaluate(() => {
    const e = document.querySelector('[data-al-pie]'), a = document.querySelector('[data-guardado-fallido]');
    return { y: scrollY, abajo: e?.getBoundingClientRect().bottom, aviso: a ? a.getBoundingClientRect().top : null,
      foco: !!e && document.activeElement === e };
  });
  const antes = await caja();
  await sinCuota(page, CLAVE);
  await svc(page, s => s.enCasa(s.casaActiva(), _c => ({ ..._c, miembros: [..._c.miembros] })));
  await page.locator('[data-guardado-fallido]').waitFor();
  await asentado(page, 300);
  const tras = await caja();
  ok(elegido && antes.aviso === null && tras.aviso !== null && tras.y > antes.y && tras.abajo <= tras.aviso && tras.foco,
    `y lo que tiene el foco sin ir clavado («${elegido}», al pie de la vista en el perfil) sube lo justo para quedar encima, con el foco (la página baja ${Math.round(tras.y - antes.y)} px)`);
  await conCuota(page);
  await page.close();
}

// El hueco del aviso alarga la página, que miden también la barra de guardar y
// la vuelta del historial: reservado mientras el navegador reparte las
// medidas, aplazaría las suyas con el error «ResizeObserver loop», que no llega
// a la consola y que `vigilar` apunta como fallo en cada pestaña. Que lo oye se
// prueba provocándolo: una caja que su observador agranda al medirla.
await seccion('Y el aviso no provoca el bucle de ResizeObserver, que el vigía oye', nuevaSesion(), async (page) => {
  const desde = fallos.length;
  await page.evaluate(() => new Promise((listo) => {
    const caja = document.body.appendChild(document.createElement('div'));
    let veces = 0;
    const observador = new ResizeObserver(() => {
      if (++veces <= 2) { caja.style.height = `${10 + veces}px`; return; }
      observador.disconnect(); caja.remove(); listo();
    });
    observador.observe(caja);
  }));
  // Los dos errores, uno por fotograma, salen por la consola antes de que la
  // promesa se cumpla, y la consola llega antes que su respuesta: ya están
  // apuntados. Se retiran, que eran a propósito.
  const delatados = retirarProvocados(fallos, desde, /ResizeObserver loop/);
  ok(delatados.length > 0, `un bucle provocado a propósito se apunta como fallo: «${delatados[0] ?? 'nada'}»`);
  // A quien usa la pantalla no se le avisa: solo aplaza una medida.
  await dosFotogramas(page);
  ok(await page.locator('[data-fallo-inesperado]').count() === 0, '  y a quien usa la pantalla no se le avisa de él como de un error: no rompe nada');
});

// Un error que nadie previó, fuera de la pantalla que no llega y del guardado
// que falla, no se queda en la consola: la raíz avisa, sin quitar el foco, con
// «Recargar» y «Seguir aquí» (`fallo-inesperado.ts`). Lo traen los oyentes
// globales: un error suelto y una promesa rechazada que nadie atiende.
await seccion('Un error que nadie previó se avisa, con «Recargar»', ir('Participante', 'Votación'), async (page) => {
  const desde = fallos.length;
  const aviso = page.locator('[data-fallo-inesperado]');
  ok(await aviso.count() === 0, 'sin errores, no hay aviso');
  const antes = await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 80) ?? '');
  // Lo ajeno (una extensión, el navegador de otra aplicación) no pasa por los
  // ficheros de la DEMO, y no se avisa: no es suyo.
  await page.evaluate(() => { setTimeout(() => { throw new Error('Fallo provocado: el de una extensión'); }); Promise.reject(new Error('Fallo provocado: su promesa')); });
  await ventana(page, 500, 'lo que falla fuera de la DEMO no se avisa');
  ok(await aviso.count() === 0, 'lo que falla en un guion ajeno a la DEMO no se avisa');
  // Tampoco si el navegador calla qué falló, como hace Safari con lo que mete
  // otra aplicación: solo llega el suceso, sin su error.
  await page.evaluate(() => { window.dispatchEvent(new ErrorEvent('error', { message: 'Fallo provocado: Script error.' })); });
  await dosFotogramas(page);
  ok(await aviso.count() === 0, '  ni aunque el navegador no diga cuál es («Script error.»)');
  await svc(page, (s) => { setTimeout(() => s.faseDe('Fallo provocado: un error suelto')); });
  const llego = await aviso.waitFor({ timeout: 5000 }).then(() => true, () => false);
  const texto = llego ? (await aviso.innerText()).replace(/\s+/g, ' ').trim() : '';
  const despues = await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 80) ?? '');
  ok(llego && await aviso.getAttribute('role') === 'alert'
     && /^Algo ha fallado en esta pantalla\. Puede que no enseñe lo último que hiciste\. Recargar la vuelve a abrir, y la sesión de esta pestaña se conserva\./.test(texto)
     && await aviso.getByRole('button', { name: 'Recargar' }).isVisible() && antes === despues,
     `un error suelto se avisa, como alerta y sin quitar el foco: «${texto}»`);
  await aviso.getByRole('button', { name: 'Seguir aquí' }).click();
  ok(await aviso.waitFor({ state: 'detached', timeout: 5000 }).then(() => true, () => false), '  «Seguir aquí» lo aparta');
  await quieto(page);
  const vuelto = await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 80) ?? '');
  ok(vuelto === antes, `  y el foco vuelve a donde estaba (${vuelto.slice(0, 40)})`);
  await svc(page, (s) => { Promise.resolve().then(() => s.faseDe('Fallo provocado: una promesa rechazada')); });
  ok(await aviso.waitFor({ timeout: 5000 }).then(() => true, () => false), '  y una promesa rechazada que nadie atiende lo vuelve a sacar');
  await page.evaluate(() => { window.marcaAntesDelFallo = true; });
  await aviso.getByRole('button', { name: 'Recargar' }).click();
  await page.waitForFunction(() => !window.marcaAntesDelFallo, null, { timeout: 15000 }).catch(() => {});
  await quieto(page);
  ok(await page.evaluate(() => !window.marcaAntesDelFallo) && await svc(page, (s) => s.haySesion() && s.miRol() === 'Participante')
     && await aviso.count() === 0,
     '  «Recargar» recarga de verdad, y la sesión sigue');
  // Lo provocado, de esta sección: el error suelto y la promesa, en la consola.
  const provocados = retirarProvocados(fallos, desde, /Fallo provocado/);
  ok(provocados.length >= 2, `  y los dos llegan a la consola, como antes: ${provocados.length} apuntados`);
});

await seccion('El precio no declarado se guarda como cero', ir('Propietario', 'Clasificación'), async (page) => {
  ok(await svc(page, s => s.configurarServicio({ precioMaxPorUsuario: undefined }) === 'ok'),
    'la Dirección puede declarar un servicio gratuito sin indicar precio');
  await quieto(page);
  const guardado = await leeGuardado(page);
  ok(guardado.servicio.marco.precioMaxPorUsuario === 0,
    'el valor por defecto se escribe como cero y no desaparece del JSON');
  await page.reload(); await quieto(page);
  ok(await svc(page, s => s.haySesion() && !s.sesionDescartada()
    && s.marco().precioMaxPorUsuario === 0),
    'el marco gratuito y la sesión sobreviven a la recarga');
});

await seccion('Un reinicio explícito no pide abandonar dos veces', ir('Propietario', 'Clasificación'), async (page) => {
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await sinCuota(page);
  await page.evaluate(() => { window.marcaAntesDeReiniciar = true; });
  await svc(page, s => s.configurarServicio({ precioMaxPorUsuario: 0 }) === 'ok');
  await page.getByRole('alert').filter({ hasText: 'No se han podido guardar' }).waitFor();
  let avisos = 0;
  page.on('dialog', async dialog => { avisos++; await dialog.accept(); });
  // Desde el acceso, que es quien recarga tras borrar la sesión.
  await page.goto(URL + '/#/login'); await quieto(page);
  await reiniciarLaDemo(page);
  ok(avisos === 0, 'el reinicio solicitado no abre una segunda confirmación beforeunload');
  ok(await page.evaluate(() => !window.marcaAntesDeReiniciar)
    && await svc(page, s => !s.haySesion() && !s.guardadoFallido()),
    'se recarga de verdad y el guardado vuelve a estar operativo desde las semillas');
});

await seccion('Una sesión que no se deja cargar no apaga el guardado', ir('Propietario', 'Clasificación'), async (page) => {
  // Como el reinicio fallido: no se carga nada, y lo que se hace después se
  // guarda como siempre.
  const motivo = await svc(page, (s) => {
    const texto = s.ficheroDeLaSesion().contenido;
    const escribir = Storage.prototype.setItem;
    Storage.prototype.setItem = () => { throw new DOMException('Bloqueado', 'SecurityError'); };
    try { return s.cargarSesion(texto, 'zovilop-sesion.json'); } finally { Storage.prototype.setItem = escribir; }
  });
  ok(motivo === 'sin-guardar',
     `la carga que el navegador no deja escribir lo dice: «${motivo}»`);
  await svc(page, s => s.configurarServicio({ precioMaxPorUsuario: 3 }) === 'ok');
  await quieto(page);
  ok((await leeGuardado(page)).servicio.marco.precioMaxPorUsuario === 3 && await svc(page, s => !s.guardadoFallido()),
     'y lo que se hace después se sigue guardando, sin aviso de guardado fallido');
});

await seccion('Las altas no reutilizan un identificador ocupado tras una baja', ir('Anfitrión', 'Registro'), async (page) => {
  const r = await svc(page, s => {
    const restantes = s.casa(s.casaActiva()).miembros.filter(m => m.nombre !== 'Juan Bonito Bueno').slice(0, 2)
      .map((m, i) => ({ ...m, id: i === 0 ? 1 : 3 }));
    s.enCasa(s.casaActiva(), _c => ({ ..._c, miembros: restantes }));
    const id = s.comicioActivo();
    const alta = s.crearCuenta('General', id, s.claveDeCasa(s.casaDelComicio(id))) === 'ok';
    return { alta, anteriores: restantes.map(m => ({ id: m.id, nombre: m.nombre })), despues: s.censoDeLaCasaDe(s.casaActiva()) };
  });
  ok(r.alta && r.despues.length === 3, 'el censo con un hueco admite la nueva cuenta');
  ok(new Set(r.despues.map(u => u.id)).size === r.despues.length
    && r.anteriores.every(u => r.despues.some(v => v.nombre === u.nombre && v.id === u.id)),
    'el alta asigna un ID libre y conserva los identificadores de quienes permanecen');
  await page.reload(); await quieto(page);
  ok(await svc(page, s => new Set(s.censoDeLaCasaDe(s.casaActiva()).map(u => u.id)).size === s.censoDeLaCasaDe(s.casaActiva()).length
    && !s.sesionDescartada()), 'los identificadores únicos sobreviven a la recarga');
});

await seccion('Un borrado fallido conserva la página y permite reintentar', ir('Propietario', 'Clasificación'), async (page) => {
  // Desde el pie del acceso, con su pregunta, en el teléfono (la pregunta queda
  // al borde de la pantalla).
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(URL + '/#/login'); await quieto(page);
  await page.evaluate(() => {
    window.marcaDeSesion = true;
    window.borradoOriginal = Storage.prototype.removeItem;
    Storage.prototype.removeItem = () => { throw new DOMException('Bloqueado', 'SecurityError'); };
  });
  const reiniciar = async () => {
    await page.getByRole('button', { name: /Reiniciar la DEMO/ }).click();
    await page.getByRole('button', { name: 'Sí, reiniciar' }).click();
    await quieto(page);
  };
  await reiniciar();
  ok(await page.evaluate(() => window.marcaDeSesion === true), 'el fallo de borrado no recarga la página');
  // Junto a lo pulsado, no arriba fuera de la vista.
  const fallo = page.getByRole('alert').filter({ hasText: 'No se ha podido reiniciar' });
  const caja = await fallo.count() ? await fallo.boundingBox() : null;
  ok(caja && await fallo.evaluate((e) => !!e.closest('aside')) && caja.y >= 0 && caja.y + caja.height <= page.viewportSize().height,
    'el fallo se dice junto a la pregunta, a la vista de quien la ha contestado');
  await svc(page, s => s.configurarServicio({ precioMaxPorUsuario: 2 }) === 'ok');
  await quieto(page);
  ok((await leeGuardado(page)).servicio.marco.precioMaxPorUsuario === 2,
    'la persistencia sigue operativa después del reinicio fallido');
  // Un reintento fallido trae un aviso nuevo: el mismo no se volvería a oír.
  await fallo.evaluateAll((es) => es.forEach((e) => { e.dataset.anterior = ''; }));
  const otraVez = page.getByRole('button', { name: 'Sí, reiniciar' });
  if (await otraVez.count()) await otraVez.click();
  await quieto(page);
  ok(await page.evaluate(() => window.marcaDeSesion === true) && await fallo.count() === 1
    && await fallo.evaluateAll((es) => es.every((e) => !('anterior' in e.dataset))),
    'un segundo intento fallido trae un aviso nuevo, que se vuelve a oír');
  // Desistir retira el fallo.
  await page.getByRole('button', { name: 'No, dejarla como está' }).click();
  await asentado(page, 200);
  ok(await fallo.count() === 0, 'y desistir lo retira');
  await page.evaluate(() => { Storage.prototype.removeItem = window.borradoOriginal; });
  await page.getByRole('button', { name: /Reiniciar la DEMO/ }).click();
  await Promise.all([page.waitForEvent('load'), page.getByRole('button', { name: 'Sí, reiniciar' }).click()]);
  await quieto(page);
  ok(await svc(page, s => !s.haySesion()) && await page.locator('[data-reinicio-fallido]').count() === 0,
    'el reintento, con el mismo «Sí, reiniciar», borra la sesión y carga las semillas');
});

// La forma no basta: un fichero editado a mano puede traer un marco del revés o
// una contribución de alguien que no existe, y se rechaza como lo dañado. Regla
// a regla lo prueba `sesion.test.mjs`; aquí, que cargar uno pasa por ellas, y
// que lo que escribe el servicio, visto por cada puesto, sigue entrando.
await seccion('Una sesión con la forma pero sin coherencia no se carga', nuevaSesion(), async (page) => {
  const vistas = await svc(page, (s) => {
    const con = (mutar) => { const v = JSON.parse(JSON.stringify(s.estadoEntero())); mutar(v); return s.motivoSinCargar(JSON.stringify(v)); };
    const vistas = {};
    for (const quien of ['un Participante', 'el Propietario', 'el Técnico']) {
      if (quien === 'un Participante') s.crearCuenta('', '1'); else s.entrarConRol(quien.slice(3));
      vistas[quien] = {
        tal: con(() => {}),
        // Un marco más estrecho que lo configurado es legítimo: no reescribe nada.
        estrecho: con(v => { Object.assign(v.servicio.marco, { votosMin: 28, votosMax: 30, caracteresMin: 900 }); }),
        marco: con(v => { Object.assign(v.servicio.marco, { votosMin: 30, votosMax: 10 }); }),
        autor: con(v => { Object.values(v.servicio.comicios).find(c => c.contribuciones.length).contribuciones[0].firmante = 'Persona Que No Existe'; }),
        // El fichero lleva su versión, como el estado de la pestaña.
        anterior: con(v => { v.version -= 1; }),
        sinVersion: con(v => { delete v.version; })
      };
      s.cerrarSesion();
    }
    return vistas;
  });
  for (const [quien, r] of Object.entries(vistas)) {
    ok(r.tal === null && r.estrecho === null,
      `la siembra, vista por ${quien}, se carga tal cual, y con un marco más estrecho que lo configurado (${r.tal ?? r.estrecho ?? 'sin motivo en contra'})`);
    // Lo de otra versión no se carga, pero no está dañado: se dice aparte.
    ok(r.marco === 'danada' && r.autor === 'danada' && r.anterior === 'otra-version' && r.sinVersion === 'otra-version',
      `  pero no con un marco del revés ni una firma inventada, que están dañadas, ni con otra versión o ninguna, que se dice aparte (${JSON.stringify(r)})`);
  }
});

await seccion('La sesión que deja un olvido se sigue cargando', ir('Participante', 'Clasificación'), async (page) => {
  // El olvido deja contribuciones retiradas, sin firma ni texto, y el servicio
  // las relee. En Puente Verde, con la clasificación publicada, la cuenta de la
  // DEMO firmó una.
  const olvido = await svc(page, (s) => {
    const comicio = s.comicioActivo();
    const firmaba = s.comicio(comicio).contribuciones.some(p => p.estado === 'vigente' && p.firmante === s.miNombre());
    const hecho = s.ejercerElOlvido() === 'ok';
    return {
      firmaba, hecho,
      retirada: s.comicio(comicio).contribuciones.some(p => p.estado === 'retirada' && !('firmante' in p) && !('texto' in p)),
      carga: s.motivoSinCargar(JSON.stringify(s.estadoEntero()))
    };
  });
  ok(olvido.firmaba && olvido.hecho && olvido.retirada,
     'la cuenta de la DEMO ejerce el olvido con una contribución firmada, que queda retirada, sin firma ni texto');
  ok(olvido.carga === null, `y la sesión que deja se sigue cargando${olvido.carga ? ': ' + olvido.carga : ''}`);
});

// Un fichero que elegir en el acceso, con ese nombre y ese contenido. El de la
// sesión de una pestaña, guardada desde el acceso, se lee al momento: cerrarla
// se lleva sus descargas. Y seguir el elegido, que recarga la página.
const fichero = (name, contenido) => ({ name, mimeType: 'application/json', buffer: Buffer.from(contenido) });
const guardarEnUnFichero = async (page) => {
  const [descarga] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Descargar la sesión' }).click()]);
  return { nombre: descarga.suggestedFilename(), contenido: await readFile(await descarga.path()) };
};
const seguirlo = (page) => Promise.all([page.waitForEvent('load'), page.getByRole('button', { name: 'Sí, seguirla' }).click()]);

console.log('\n— Una sesión guardada en un fichero se sigue en otra pestaña —');
{
  const origen = await ir('Anfitrión', 'Votación');
  ok(await svc(origen, s => s.renombrarComicio('Asamblea de la prueba') === 'ok'), 'en una pestaña se cambia algo: el nombre del comicio');
  await origen.goto(URL + '/#/login'); await quieto(origen);
  const guardada = await guardarEnUnFichero(origen);
  ok(/^zovilop-sesion-\d{4}-\d{2}-\d{2}\.json$/.test(guardada.nombre), `y se guarda la sesión en un fichero con la fecha: ${guardada.nombre}`);
  const buena = fichero('zovilop-sesion.json', guardada.contenido);
  await origen.close();

  const otra = await ir('Participante', 'Publicación');
  await otra.goto(URL + '/#/login'); await quieto(otra);
  const conNombre = () => svc(otra, s => JSON.stringify(s.estadoEntero()).includes('Asamblea de la prueba'));
  ok(!await conNombre(), 'otra pestaña empieza de la siembra, sin ese cambio');

  const campo = otra.locator('[data-fichero-sesion]');
  // En un teléfono, con el enlace al pie de la ventana, el aviso nace por
  // debajo de ella y se trae a la vista.
  const ventana = otra.viewportSize();
  await otra.setViewportSize({ width: 390, height: 667 });
  await otra.getByRole('button', { name: 'Seguir una sesión guardada' }).evaluate((e) => e.scrollIntoView({ block: 'end' }));
  await campo.setInputFiles(fichero('cualquiera.json', '{"no": "es una sesión"}'));
  const error = otra.locator('[data-error-sesion]');
  await error.waitFor(); await quieto(otra);
  const caja = await error.boundingBox();
  ok(caja.y >= 0 && caja.y + caja.height <= 667, `en un teléfono, el aviso de un fichero que no es una sesión se trae entero a la vista (${Math.round(caja.y)}–${Math.round(caja.y + caja.height)} de 667)`);
  await otra.setViewportSize(ventana); await quieto(otra);
  ok(/no es una sesión de Zovilop: no se ha cargado nada/.test(await error.innerText()) && await otra.locator('[data-confirmar-sesion]').count() === 0,
     'un fichero que no es una sesión se rechaza sin tocar nada: ' + await error.innerText());
  // Una sesión de otra versión no está dañada: se dice aparte.
  const estado = JSON.parse(guardada.contenido.toString('utf8'));
  await campo.setInputFiles(fichero('de-otra.json', JSON.stringify({ ...estado, version: estado.version - 1 })));
  await otra.locator('[data-error-sesion]', { hasText: 'es de otra versión de la DEMO' }).waitFor({ timeout: 10_000 }).catch(() => {});
  ok(/Esa sesión es de otra versión de la DEMO, que esta no sabe leer: no se ha cargado nada/.test(await error.innerText()) && await otra.locator('[data-confirmar-sesion]').count() === 0,
     'una de otra versión se rechaza diciendo eso, no que está dañada: ' + await error.innerText());
  const deVersion = await error.locator('a').count();
  ok(deVersion === 0, `  y no remite a ningún registro de cambios (${deVersion} enlaces)`);
  // Y una de esta versión que no cuadra, sí está dañada.
  await campo.setInputFiles(fichero('rota.json', JSON.stringify({ ...estado, servicio: { ...estado.servicio, casas: 7 } })));
  await otra.locator('[data-error-sesion]', { hasText: 'está dañada' }).waitFor({ timeout: 10_000 }).catch(() => {});
  ok(/Esa sesión está dañada: no se ha cargado nada/.test(await error.innerText()) && await otra.locator('[data-confirmar-sesion]').count() === 0,
     'una de esta versión que no cuadra se rechaza por dañada: ' + await error.innerText());
  await campo.setInputFiles(fichero('roto.json', 'esto no es JSON'));
  await otra.locator('[data-error-sesion]', { hasText: 'no es una sesión de Zovilop' }).waitFor();
  // Uno que pesa más de lo que cabe en la pestaña no se lee siquiera: podría
  // colgarla.
  await otra.evaluate(() => {
    window.leerOriginal = Blob.prototype.text;
    window.leidos = 0;
    Blob.prototype.text = function () { window.leidos++; return window.leerOriginal.call(this); };
  });
  const pelicula = fichero('pelicula.json', ' '.repeat(21 * 1024 * 1024));
  await campo.setInputFiles(pelicula);
  const pesado = await otra.locator('[data-error-sesion]', { hasText: '«pelicula.json» pesa demasiado para ser una sesión de Zovilop' })
    .waitFor({ timeout: 10_000 }).then(() => true, () => false);
  ok(pesado && await otra.evaluate(() => window.leidos) === 0 && await otra.locator('[data-confirmar-sesion]').count() === 0,
     'uno que pesa más de lo que cabe en la pestaña se rechaza sin leerlo: ' + await error.innerText());
  // Elegirlo otra vez trae una alerta nueva: con el vaciado y el aviso en el
  // mismo turno, la misma alerta no se volvería a oír.
  await error.evaluateAll((es) => es.forEach((e) => { e.dataset.anterior = ''; }));
  await campo.setInputFiles(pelicula);
  const renovada = await hasta(otra, () => !document.querySelector('[data-error-sesion][data-anterior]')
    && /pelicula\.json» pesa demasiado/.test(document.querySelector('[data-error-sesion]')?.textContent ?? ''));
  ok(renovada && await error.count() === 1, '  y elegirlo otra vez trae una alerta nueva, que se vuelve a oír');
  // Leerlo puede fallar tras elegirlo (movido, borrado): se dice.
  await otra.evaluate(() => { Blob.prototype.text = () => Promise.reject(new DOMException('Ya no se deja leer', 'NotReadableError')); });
  await campo.setInputFiles(fichero('movido.json', '{}'));
  const dicho = await otra.locator('[data-error-sesion]', { hasText: 'No se ha podido leer «movido.json»' })
    .waitFor({ timeout: 10_000 }).then(() => true, () => false);
  ok(dicho && await otra.locator('[data-confirmar-sesion]').count() === 0,
     'un fichero que ya no se deja leer se dice, sin preguntar nada: ' + (dicho ? await error.innerText() : 'no dice nada'));
  await otra.evaluate(() => { Blob.prototype.text = window.leerOriginal; });
  ok(!await conNombre(), 'y la sesión de la pestaña sigue intacta');

  await campo.setInputFiles(buena);
  const pregunta = otra.locator('[data-confirmar-sesion]');
  await pregunta.waitFor();
  ok(/Se sustituirá todo lo hecho en esta pestaña/.test(await pregunta.innerText()) && await otra.locator('[data-error-sesion]').count() === 0,
     'uno bueno pregunta antes de sustituir la sesión, y el error anterior se va');
  ok(!await conNombre(), 'y mientras pregunta, la pestaña sigue con la suya: comprobar el fichero no lo aplica');
  ok(await otra.evaluate(() => document.activeElement?.textContent?.trim()) === 'No, quedarme con esta', 'con el foco en «No»');
  await otra.keyboard.press('Escape');
  await hasta(otra, () => !document.querySelector('[data-confirmar-sesion]')
    && document.activeElement?.textContent?.trim() === 'Seguir una sesión guardada');
  ok(await pregunta.count() === 0 && await otra.evaluate(() => document.activeElement?.textContent?.trim()) === 'Seguir una sesión guardada',
     'Escape desiste y devuelve el foco al enlace');
  // Si al decir que sí no se puede cargar, la pregunta se va igual, y el error se
  // anuncia sin el foco: con él se oiría dos veces.
  await svc(otra, s => { s.cargarSesion = () => 'sin-guardar'; });
  await campo.setInputFiles(buena);
  await otra.getByRole('button', { name: 'Sí, seguirla' }).click();
  ok(await hasta(otra, () => /no deja guardar la sesión/.test(document.querySelector('[data-error-sesion][role=alert]')?.textContent ?? '')
       && document.activeElement?.textContent?.trim() === 'Seguir una sesión guardada') && await pregunta.count() === 0,
     'si al decir que sí no se puede cargar, lo anuncia una alerta, y el foco vuelve también al enlace');
  await otra.reload(); await quieto(otra);
  ok(!await conNombre(), 'y tras desistir, ni recargando aparece la sesión del fichero');
  await otra.goto(URL + '/#/login'); await quieto(otra);
  await campo.setInputFiles(buena);
  // El anuncio dura lo que tarda en leerse: se recoge en cuanto llega.
  const anuncio = (page) => page.locator('[data-aviso-navegacion]').innerText({ timeout: 10_000 }).catch(() => '');
  await seguirlo(otra);
  const alSeguir = await anuncio(otra);
  await quieto(otra);
  ok(await conNombre(), 'y al seguirla, la pestaña arranca con la sesión del fichero');
  ok(await svc(otra, s => !s.sesionDescartada()), 'sin aviso de sesión descartada: se cargó entera');
  ok(otra.url().endsWith('/#/panel-anfitrion'), `en el Inicio de quien estaba dentro, el del Anfitrión: ${otra.url().replace(URL, '')}`);
  const quien = await svc(otra, s => s.miNombre() + '|' + s.nombreDeLaCasa());
  const [persona, casa] = quien.split('|');
  ok(alSeguir === `Sigues la sesión de «zovilop-sesion.json»: ${persona}, como Anfitrión, en «Asamblea de la prueba» de ${casa}.`,
     'y dice de qué fichero viene, quién está dentro y en qué comicio: ' + (alSeguir || 'no dice nada'));
  await otra.reload(); await quieto(otra);
  ok(await otra.locator('[data-aviso-navegacion]').count() === 0 && otra.url().endsWith('/#/panel-anfitrion'),
     'una recarga después sigue ahí, sin repetirlo');
  await otra.close();

  // Sin nadie dentro, se sigue en el acceso, que lo dice.
  const vacia = await nuevaSesion();
  await vacia.locator('[data-fichero-sesion]').setInputFiles(fichero('sin-nadie.json', (await guardarEnUnFichero(vacia)).contenido));
  await seguirlo(vacia);
  const dichoSinNadie = await anuncio(vacia);
  await quieto(vacia);
  ok(vacia.url().endsWith('/#/login') && dichoSinNadie === 'Sigues la sesión de «sin-nadie.json», sin nadie dentro: elige un rol para entrar.',
     `una sesión sin nadie dentro se sigue en el acceso, que lo dice: ${vacia.url().replace(URL, '')} · ${dichoSinNadie || 'no dice nada'}`);
  await vacia.close();
}

console.log('\n— Y lleva lo que la pestaña guarda aparte: los borradores y lo leído —');
{
  // Va en claves fuera del estado, para que un cambio de versión no lo borre: el
  // borrador de una contribución, el de un mensaje y hasta dónde se ha leído el
  // buzón. El de un mensaje aguanta además una recarga, como el otro.
  const origen = await ir('Participante', 'Publicación');
  const lo = (s) => {
    const anfitrion = Object.entries(s.cuentasDe(s.casaActiva())).find(([, e]) => e.rol === 'Anfitrión')[0];
    return { contribucion: (s.borradorPropio()?.contenido ?? null), mensaje: s.borradorDeMensaje(anfitrion), nuevos: s.mensajesNuevos(),
             borradores: JSON.parse(sessionStorage.getItem('zovilop.borrador') ?? '[]').length };
  };
  const escrito = await svc(origen, (s) => {
    const anfitrion = Object.entries(s.cuentasDe(s.casaActiva())).find(([, e]) => e.rol === 'Anfitrión')[0];
    s.enCasa(s.casaActiva(), _c => ({ ..._c, correo: [..._c.correo, { id: 'prueba-leido', de: { miembro: anfitrion }, para: { miembro: s.miNombre() },
      grupo: 'participantes', cuerpo: 'Un aviso del Anfitrión', enviado: Date.now(), escrita: Date.now() }] }));
    const nuevos = s.mensajesNuevos();
    s.marcarBuzonLeido();
    s.guardarBorradorPropio('Una propuesta a medio escribir', s.borradorPropio()?.firma ?? null);
    s.guardarBorradorDeMensaje(anfitrion, 'Un mensaje a medio escribir');
    return { nuevos, leidos: s.mensajesNuevos() };
  });
  ok(escrito.nuevos === 1 && escrito.leidos === 0, 'quien participa tiene un mensaje nuevo, lo lee, y deja dos borradores');
  await origen.reload(); await quieto(origen);
  const recargada = await svc(origen, lo);
  ok(recargada.contribucion === 'Una propuesta a medio escribir' && recargada.mensaje === 'Un mensaje a medio escribir',
     `una recarga conserva el borrador de la contribución y también el del mensaje: «${recargada.mensaje}»`);
  await origen.goto(URL + '/#/login'); await quieto(origen);
  const { contenido } = await guardarEnUnFichero(origen);
  await origen.close();

  // La pestaña que la sigue tenía su propio borrador, de otra cuenta: no se
  // mezcla con los del fichero.
  const otra = await ir('Anfitrión', 'Votación');
  await svc(otra, (s) => { s.guardarBorradorPropio('De la otra pestaña', s.borradorPropio()?.firma ?? null); });
  await otra.goto(URL + '/#/login'); await quieto(otra);
  await otra.locator('[data-fichero-sesion]').setInputFiles(fichero('con-borradores.json', contenido));
  await seguirlo(otra); await quieto(otra);
  const seguida = await svc(otra, lo);
  ok(seguida.contribucion === 'Una propuesta a medio escribir' && seguida.mensaje === 'Un mensaje a medio escribir',
     'la pestaña que sigue el fichero tiene los dos borradores');
  ok(seguida.nuevos === 0, `y lo leído sigue leído: ${seguida.nuevos} mensajes nuevos`);
  ok(seguida.borradores === 1, `y solo los del fichero: el suyo de antes se fue con su sesión (${seguida.borradores} borrador)`);
  await otra.close();
}

await seccion('Sin almacén, la DEMO está solo en la memoria de la pestaña',
  b.newContext({ viewport: { width: 1400, height: 1000 } }), async (contexto) => {
  await contexto.addInitScript(sinAlmacen);
  const page = await nuevaSesion({ contexto });
  const avisos = () => page.evaluate(() => [...document.querySelectorAll('[role=status], [role=alert]')]
    .map((e) => e.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean));
  const alLlegar = await avisos();
  ok(await svc(page, s => s.soloEnMemoria && !s.sesionDescartada() && !s.guardadoFallido()) && alLlegar.length === 0,
     `al llegar no dice que se perdiera una sesión ni que no se pueda guardar: no había ninguna, ni dónde${alLlegar.length ? '; dice: ' + alLlegar.join(' | ') : ''}`);
  const panel = page.locator('[data-sesion-fichero]');
  ok(await page.locator('[data-solo-en-memoria]').count() === 1
     && await panel.getByRole('button', { name: 'Descargar la sesión' }).count() === 1
     && await panel.getByRole('button', { name: 'Seguir una sesión guardada' }).count() === 0,
     'el acceso dice que recargar la pierde, y ofrece guardarla en un fichero, no seguir una que no podría cargarse');
  const salirSinPreguntar = () => page.evaluate(() => window.dispatchEvent(new Event('beforeunload', { cancelable: true })));
  ok(await salirSinPreguntar(), 'sin nada hecho, salir no pregunta');
  // Con el guardado fallido, el voto queda pendiente; sin almacén, cuenta.
  await entrar(page, 'Participante', 'Votación');
  await svc(page, s => s.activarConCodigo(s.estadoDeLaCuenta(s.miNombre()).codigo) === 'ok');
  await page.goto(URL + '/#/votar'); await quieto(page);
  await atrasarDuelo(page);
  const antes = await svc(page, s => s.actividadPropia().votosDados);
  await comp(page, (c) => {
    c.elegir('A'); c.confirmarVoto();
  }, 'app-votacion');
  const contado = await hastaQueElServicio(page, (s, n) => s.actividadPropia().votosDados > n, antes);
  ok(contado && await svc(page, s => !s.guardadoFallido()) && (await avisos()).every((t) => !t.includes('No se han podido guardar')),
     `el voto se emite y cuenta (${antes} → ${await svc(page, s => s.actividadPropia().votosDados)}), sin aviso de guardado fallido`);
  ok(!await salirSinPreguntar(), 'y con algo hecho, salir pregunta: se perdería');

  await page.goto(URL + '/#/mi-perfil'); await quieto(page);
  ok(await page.locator('[data-solo-en-memoria]').count() === 1,
     `el perfil dice que las preferencias duran lo que la pestaña: «${(await page.locator('[data-solo-en-memoria]').textContent())?.trim()}»`);
  // Y la lista de atajos, donde también se apagan los de una tecla.
  await page.keyboard.press('?');
  const atajos = page.getByRole('dialog', { name: 'Atajos de teclado' });
  await atajos.waitFor();
  const notaAtajos = (await atajos.locator('#nota-atajos').textContent()).replace(/\s+/g, ' ').trim();
  ok(notaAtajos.endsWith('apágalos. Este navegador no deja guardarlo: vale en esta pestaña hasta que la recargues.'),
     `y la lista de atajos no promete que el apagado se quede: «${notaAtajos}»`);
  await page.keyboard.press('Escape'); await quieto(page);
  // Al final: tras el trozo que no llegó, otras pantallas podrían no abrirse
  // hasta recargar, y reiniciar recarga.
  const salaFallida = await avisoDeSalaFallida(page);
  ok(salaFallida.endsWith('Reintentar vuelve a cargar esa pantalla, pero este navegador no deja guardar la sesión: se perdería lo hecho en esta pestaña.'),
     `y la pantalla que no llega no promete que recargar la conserve: «${salaFallida}»`);

  // Reiniciar es recargar, que ya empieza de cero, sin preguntar otra vez.
  await page.goto(URL + '/#/login'); await quieto(page);
  await page.evaluate(() => { window.marcaAntesDeReiniciar = true; });
  let preguntas = 0;
  page.on('dialog', async (dialogo) => { preguntas++; await dialogo.accept(); });
  await reiniciarLaDemo(page);
  ok(preguntas === 0 && await page.evaluate(() => !window.marcaAntesDeReiniciar)
     && await svc(page, s => !s.haySesion())
     && await page.locator('[data-reinicio-fallido]').count() === 0,
     'reiniciar recarga de verdad, sin preguntar otra vez ni decir que no pudo: no había nada que borrar');
});

await seccion('Si la primera pantalla no llega, el aviso lleva a Inicio', ir('Anfitrión', 'Votación'), async (page) => {
  // Al recargar en una sala cuyo código no llega no hay pantalla anterior:
  // «Seguir aquí» dejaría la página en blanco. Se ofrece ir a Inicio, y lleva.
  const desde = fallos.length;
  // Los trozos que pide el arranque llegan; los que solo pide la sala, no.
  const pedidos = new Set();
  page.on('request', (r) => { if (/chunk-[^/]*\.js$/.test(r.url())) pedidos.add(r.url()); });
  await page.reload(); await quieto(page);
  const delArranque = new Set(pedidos);
  await page.evaluate(() => { location.hash = '#/auditoria'; }); await quieto(page);
  const deLaSala = [...pedidos].filter((u) => !delArranque.has(u));
  await provocarFallo(page, (url) => deLaSala.includes(url.href));
  await page.evaluate(() => { location.hash = '#/auditoria'; });
  await page.reload();
  const aviso = page.locator('[data-sala-fallida]');
  const llego = await aviso.waitFor({ timeout: 20000 }).then(() => true, () => false);
  const boton = aviso.locator('[data-seguir-aqui]');
  const rotulo = llego ? (await boton.innerText()).trim() : '';
  const enfocado = llego && await boton.evaluate((b) => b === document.activeElement);
  await page.unrouteAll();
  if (llego) await boton.click();
  // Sin pantalla que pintar, la quietud no llega: se mide igual.
  await quieto(page).catch(() => {});
  const pinta = await page.evaluate(() => !!document.querySelector('main h1') && !document.querySelector('[data-sala-fallida]'));
  // Al Inicio de quien está dentro, no a otra pantalla con su título (la
  // portada pública también lo tiene).
  const inicio = await comp(page, (c) => c.armazon.inicio(), 'app-root');
  const destino = new globalThis.URL(page.url()).hash.slice(1);
  ok(deLaSala.length > 0 && llego && rotulo === 'Ir a Inicio' && enfocado && pinta && destino === inicio && inicio !== '/',
     `recargando en una sala que no llega, el aviso ofrece «${rotulo || 'nada'}», con el foco, y lleva al Inicio de quien está dentro, pintado (${destino}, el Inicio es ${inicio})`);
  // Lo que deja el fallo provocado, solo de esta sección: el error que Angular
  // escribe lleva la dirección del trozo, y un error así de otra sección se
  // borraría antes de contarse.
  retirarProvocados(fallos, desde, /No se ha podido abrir|Fallo provocado|net::ERR_FAILED|chunk-/);
});

await fin();
