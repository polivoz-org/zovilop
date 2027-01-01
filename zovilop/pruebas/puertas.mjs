// Solo despliega una casa, la visita o reparte sus roles quien debe.
//
// Tres puertas que miran quién llama: `visitarComicio` (visita del soporte; en
// manos de un Participante firmaría una visita falsa en otra casa), `desplegar`
// (despliegue de una casa, inicio de la cadena de confianza) y la asignación
// de roles, solo por `nombrar`, que comprueba el alcance en los dos extremos.
import { URL, svc, svcCon, abrirNavegador, quieto, asentado, alAncho, dobleClic } from './comun.mjs';

const { ok, ir, fin } = await abrirNavegador({ width: 1400, height: 1200 });

console.log('\n— Quien participa no entra en la casa de otra organización, ni despliega una, ni reparte roles —');
{
  const page = await ir('Participante', 'Votación');
  const d = await svc(page, (s) => {
    const miCasa = s.casaActiva();
    const ajeno = Object.values(s._comicios()).find(e => s.casaDelComicio(e.id) !== miCasa);
    const actas = () => s.actasDe(ajeno.id).length, casas = () => Object.values(s._casas()).length;
    const actasAntes = actas(), casasAntes = casas();
    return {
      yo: s.miNombre(), rol: s.miRol(), miCasa, actasAntes, casasAntes,
      conectado: s.visitarComicio(ajeno.id, 'Revisión de soporte') === 'ok', soporte: !!s.casa(ajeno.casa).visita,
      sigoEnLoMio: s.casaActiva() === miCasa, actasDespues: actas(),
      creada: s.desplegar('Casa inventada por un participante', 'Ana Prueba', s.iniciosConvocables('UTC', 0, 1)[0]) === 'ok', casasDespues: casas(),
      asciende: s.nombrar(miCasa, s.miNombre(), 'Anfitrión') === 'ok',
      reparte: s.nombrar(miCasa, 'Ana Martínez', 'Gestor') === 'ok'
    };
  });
  ok(d.conectado === false, `${d.yo} (${d.rol}) no accede al espacio de otra casa`);
  ok(d.sigoEnLoMio, `su sesión sigue en su organización (${d.miCasa})`);
  ok(d.soporte === false, 'y la otra casa no anuncia ninguna visita');
  ok(d.actasDespues === d.actasAntes, `ni escribe nada en el registro ajeno (${d.actasAntes} actas)`);
  ok(d.creada === false, `un ${d.rol} no despliega organizaciones`);
  ok(d.casasDespues === d.casasAntes, `siguen siendo ${d.casasAntes} casas en el servicio`);
  ok(d.asciende === false && d.reparte === false, `y un ${d.rol} no se asciende a Anfitrión, ni hace Gestora a Ana Martínez`);
  await page.close();
}

console.log('\n— Ni el Anfitrión de una casa entra en otra —');
{
  const page = await ir('Anfitrión', 'Votación');
  const d = await svc(page, (s) => {
    const miCasa = s.casaActiva();
    const ajeno = Object.values(s._comicios()).find(e => s.casaDelComicio(e.id) !== miCasa);
    return { rol: s.miRol(), conectado: s.visitarComicio(ajeno.id, 'Revisión de soporte') === 'ok', sigoEnLoMio: s.casaActiva() === miCasa };
  });
  ok(d.conectado === false, `un ${d.rol} manda en la suya, no en las demás`);
  ok(d.sigoEnLoMio, 'y su sesión no se mueve');
  await page.close();
}

// Lo que hace el Técnico llamando al servicio, en una sola pestaña: cada parte
// acaba sin visita en curso.
const tecnico = await ir('Técnico', null, '/#/espacios');

console.log('\n— El Técnico sí, que para eso es el soporte, y despliega —');
{
  const d = await svc(tecnico, (s) => {
    const destino = s.comiciosDelServicio().find(e => e.id !== s.comicioActivo());
    const conectado = s.visitarComicio(destino.id, 'Revisión de soporte') === 'ok';
    const actas = s.registro().filter(l => /^Inicia la visita a «/.test(l.accion));
    const fin = s.terminarVisita() === 'ok';
    const casas = () => Object.values(s._casas()).length, antes = casas();
    const creada = s.desplegar('Casa de prueba del barrido', 'Ana Prueba', s.iniciosConvocables('UTC', 0, 1)[0]) === 'ok';
    return { rol: s.miRol(), destino: destino.id, conectado, firmada: actas.length > 0, actor: actas[0]?.actor, fin, antes, creada, despues: casas() };
  });
  ok(d.conectado === true, `un ${d.rol} accede al espacio ${d.destino}`);
  ok(d.firmada && d.actor, `y la visita queda firmada por ${d.actor}`);
  ok(d.fin === true, 'y puede cerrarla');
  ok(d.creada === true, `un ${d.rol} sí despliega`);
  ok(d.despues === d.antes + 1, `la casa nueva entra en el servicio (${d.antes} → ${d.despues})`);
}

// No pide permiso, pero dice por qué: el motivo, breve y en una línea, va en su
// acta de entrada y en el aviso de la casa. Pasar a otro comicio de la casa
// visitada, o volver a pedir el suyo, no abre otra visita ni lo pide.
console.log('\n— La visita que se abre dice por qué —');
{
  const d = await svc(tecnico, (s) => {
    const destino = s.comiciosDelServicio().find(e => s.comiciosDelServicio().filter(x => x.casa === e.casa).length > 1);
    const otro = s.comiciosDelServicio().find(e => e.casa === destino.casa && e.id !== destino.id);
    const entradas = () => s.actasDe(destino.id).filter(a => /^Inicia la visita a «/.test(a.accion)).length, antes = entradas();
    const sinMotivo = s.visitarComicio(destino.id);
    const enBlanco = s.visitarComicio(destino.id, ' \t ');
    const largo = s.visitarComicio(destino.id, 'x'.repeat(61));
    const fuera = !s.conectada() && s.casa(destino.casa).visita === null;
    const entra = s.visitarComicio(destino.id, '  Revisar\tel censo  ');
    const visita = s.soporteEnCurso();
    const acta = s.registro().filter(l => /^Inicia la visita a «/.test(l.accion)).slice(-1)[0]?.accion;
    const otraVez = s.visitarComicio(destino.id);
    const traslado = s.visitarComicio(otro.id);
    s.terminarVisita();
    return { sinMotivo, enBlanco, largo, fuera, entra, motivo: visita?.motivo, acta, casa: s.nombreDeCasa(destino.casa),
             otraVez, traslado, entradas: entradas() - antes };
  });
  ok(d.sinMotivo === 'sin-motivo' && d.enBlanco === 'sin-motivo' && d.largo === 'motivo-largo' && d.fuera,
     `sin motivo, en blanco o con más de sesenta caracteres no se abre (${d.sinMotivo}, ${d.enBlanco}, ${d.largo})`);
  ok(d.entra === 'ok' && d.motivo === 'Revisar el censo' && d.acta === `Inicia la visita a «${d.casa}»: Revisar el censo`,
     `con él, en una línea, lo firma el acta de entrada y lo anuncia la casa: «${d.acta}»`);
  ok(d.otraVez === 'ok' && d.traslado === 'ok' && d.entradas === 1,
     `volver a pedir el comicio que visita, o pasar a otro de la casa, no lo pide ni firma otra entrada (${d.entradas})`);
}

// ---------------------------------------------------------------------------
// El manual del Técnico: «Tu entrada, con su motivo, y tu salida se firman en
// su registro administrativo». Saltar desde la tabla de Espacios firma la
// salida de la primera y la guarda sin visita.
console.log('\n— Saltar de una casa a otra cierra la visita anterior —');
{
  const d = await svc(tecnico, (s) => {
    const fuera = s.comiciosDelServicio().filter(e => s.casaDelComicio(e.id) !== s.casaActiva());
    const A = fuera[0];
    const B = fuera.find(e => s.casaDelComicio(e.id) !== s.casaDelComicio(A.id));
    // El registro del comicio que visita lo lee como lo sirve la pantalla; el
    // de la casa que deja, del almacén, como su visita.
    const enCurso = () => s.registro().map(x => x.accion);
    const guardadas = (id) => s.actasDe(id).map(x => x.accion);
    const visita = (id) => s.casa(s.casaDelComicio(id)).visita;

    s.visitarComicio(A.id, 'Revisión de soporte');
    const dentroDeA = { visita: !!s.soporteEnCurso(), ultima: enCurso().slice(-1)[0] };

    s.visitarComicio(B.id, 'Revisión de soporte');              // el salto, sin pasar por terminarVisita
    const tras = {
      A: s.nombreDeCasa(s.casaDelComicio(A.id)), B: s.nombreDeCasa(s.casaDelComicio(B.id)),
      dentroDeA,
      // Lo guardado en la casa que se deja.
      salidaEnA: guardadas(A.id).slice(-1)[0],
      visitaEnA: visita(A.id),
      // La del destino queda en curso.
      visitaViva: !!s.soporteEnCurso(), entradaEnB: enCurso().slice(-1)[0]
    };
    s.terminarVisita();
    return tras;
  });

  ok(d.dentroDeA.visita === true, `el Técnico entra en la ${d.A} y su visita queda en curso`);
  ok(/^Inicia la visita a «/.test(d.dentroDeA.ultima || ''), `y su entrada queda firmada: «${d.dentroDeA.ultima}»`);

  ok(d.salidaEnA === 'Finaliza la visita',
     `saltar a la ${d.B} firma la salida en la ${d.A}: «${d.salidaEnA}»`);
  ok(d.visitaEnA === null, 'y la deja sin nadie dentro, que es lo que su Inicio enseña');

  ok(d.visitaViva === true, `mientras la visita a la ${d.B} sí queda abierta`);
  ok(/^Inicia la visita a «/.test(d.entradaEnB || ''), `con su entrada firmada: «${d.entradaEnB}»`);
}

// ---------------------------------------------------------------------------
// La visita es a la casa, que la ve desde todos sus comicios: así la recoge su
// registro, y así la enseña la pestaña de Transparencia, que promete que
// cada «acceso a distancia queda registrado con su actor y su fecha».
console.log('\n— La visita queda en el registro de cada comicio de la casa —');
{
  const d = await svc(tecnico, (s) => {
    const registro = (id) => s.actasDe(id).map(a => a.accion);
    const visitas = (id) => registro(id).filter(a => /^(Inicia la visita a «|Finaliza la visita$)/.test(a));
    const antes = { junta: visitas('6').length, repertorio: visitas('2').length };
    s.visitarComicio('6', 'Revisión de soporte');            // la Coral, por «Junta de temporada»
    s.terminarVisita();
    return { junta: visitas('6').length - antes.junta, repertorio: visitas('2').length - antes.repertorio,
             ultimas: visitas('2').slice(-2) };
  });
  ok(d.junta === 2, `el comicio por el que entró guarda la entrada y la salida (${d.junta} actas)`);
  ok(d.repertorio === 2 && d.ultimas[0] === 'Inicia la visita a «Coral de Torrecierzo»: Revisión de soporte' && d.ultimas[1] === 'Finaliza la visita',
     `y el otro comicio de la casa, también: ${d.ultimas.join(' / ')}`);
}

// Dentro de una casa, la visita va con el Técnico de un comicio a otro, con su
// hora y sin actas nuevas; repetir la entrada no firma otra ni mueve la hora.
// `entrarEnComicio`, que es de los miembros, no debe dejar la visita abierta
// en el primero.
console.log('\n— La visita se mueve por la casa sin firmar de más, y no se repite —');
{
  const d = await svc(tecnico, (s) => {
    const actas = () => Object.keys(s._comicios()).reduce((n, id) => n + s.actasDe(id).length, 0);
    const anunciadas = () => Object.values(s._casas()).filter(c => c.visita).length;
    const sinVisita = s.entrarEnComicio('5');
    s.visitarComicio('5', 'Revisión de soporte');            // la «Comisión de local y servicios» del Ateneo
    const desde = s.soporteEnCurso()?.desde;
    const trasEntrar = actas();
    const otraVez = s.visitarComicio('5', 'Revisión de soporte') === 'ok';
    const repetida = { actas: actas() - trasEntrar, desde: s.soporteEnCurso()?.desde === desde };
    const salta = s.entrarEnComicio('1');   // la «Asamblea general», de la misma casa
    const enLaAsamblea = { donde: s.comicioActivo(), actas: actas() - trasEntrar, desde: s.soporteEnCurso()?.desde === desde,
                           anunciadas: anunciadas() };
    const ajeno = s.entrarEnComicio('2');   // la Coral, de otra casa
    s.terminarVisita();
    return { sinVisita, otraVez, repetida, salta, enLaAsamblea, ajeno, abiertas: anunciadas() };
  });
  ok(d.sinVisita === false, 'sin visita, el Técnico no entra en un comicio por la puerta de los miembros: no es de ninguna casa');
  ok(d.otraVez === true && d.repetida.actas === 0 && d.repetida.desde,
     'pedir otra vez el comicio que ya visita no firma otra entrada ni cambia la hora que anuncia el aviso');
  ok(d.salta === true && d.enLaAsamblea.donde === '1' && d.enLaAsamblea.actas === 0 && d.enLaAsamblea.desde
     && d.enLaAsamblea.anunciadas === 1,
     'de visita, pasa a otro comicio de la casa sin actas nuevas: la visita es a la casa, y sigue siendo una');
  ok(d.ajeno === false, 'pero no salta por esa puerta a otra casa: eso es otra visita');
  ok(d.abiertas === 0, 'y al finalizarla no queda ninguna visita abierta en ningún comicio');
}

await tecnico.close();

// «Visitar» y «Finalizar visita» se sustituyen en la misma celda: el segundo
// clic de un doble clic a ritmo de persona caería en el otro. No firma la
// entrada y la salida a la vez, ni sale y vuelve a entrar. «Visitar» pregunta
// antes el motivo: el segundo clic no la cierra, y uno doble en «Iniciar la
// visita» firma una sola entrada.
console.log('\n— Un doble clic en «Visitar» o en «Finalizar visita» hace una sola cosa —');
for (const ancho of [1024, 1400]) {
  const page = await ir('Técnico', null, '/#/espacios');
  await alAncho(page, ancho, 1000);
  const acceder = page.locator('[data-acceder]').first();
  const id = await acceder.getAttribute('data-acceder');
  // El registro guardado, no el que deja leer la visita: sin ella, el Técnico
  // no lo ve.
  const visitas = () => svc(page, new Function('s', `const id = ${JSON.stringify(id)};
    return s.actasDe(id).map(a => a.accion)
      .filter(a => /^(Inicia la visita a «|Finaliza la visita$)/.test(a)).length;`));
  const conectado = () => svc(page, (s) => !!s.conectada());
  const antes = await visitas();
  await dobleClic(page, acceder); await asentado(page, 500);
  const pregunta = page.locator('dialog[data-motivo-de-la-visita]');
  ok(await pregunta.count() === 1 && await pregunta.isVisible() && !(await conectado()) && await visitas() === antes,
     `a ${ancho} px, un doble clic en «Visitar» abre una vez la pregunta del motivo, sin entrar aún`);
  await pregunta.locator('#motivo-de-la-visita').fill('Revisión de soporte');
  await dobleClic(page, pregunta.locator('[data-iniciar-la-visita]')); await asentado(page, 500);
  ok(await conectado() && await visitas() === antes + 1 && await pregunta.count() === 0,
     `  y uno en «Iniciar la visita» la abre y firma solo la entrada (${await visitas() - antes} acta)`);
  await dobleClic(page, page.locator(`[data-finalizar="${id}"]`)); await asentado(page, 500);
  ok(!(await conectado()) && await visitas() === antes + 2,
     `  y uno en «Finalizar visita» la cierra sin volver a entrar (${await visitas() - antes} actas en total)`);
  // En el Inicio, según la ventana, «Finalizar visita» nace bajo el puntero que
  // acaba de pulsar «Iniciar la visita»: el segundo clic no la cierra.
  await svcCon(page, (s, id) => s.visitarComicio(id, 'Revisión de soporte'), id);
  await page.goto(URL + '/#/panel-tecnico'); await quieto(page);
  await page.locator('[data-finalizar]').dispatchEvent('click', { detail: 2 }); await asentado(page, 300);
  ok(await conectado(), '  y en el Inicio, el segundo clic de un doble clic no la finaliza');
  await page.close();
}

console.log('\n— Y la Dirección no entra en los comicios de ninguna casa —');
{
  const page = await ir('Propietario', null);
  const d = await svc(page, (s) => ({ entra: s.entrarEnComicio('5'), donde: s.comicioActivo() }));
  ok(d.entra === false && d.donde === '', 'la Dirección no entra en la comisión del Ateneo: sigue sin estar en ningún comicio');
  await page.close();
}

await fin();
