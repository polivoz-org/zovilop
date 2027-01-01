// Los documentos publicados cuentan una historia posible de cada cuenta.
//
// `actas` comprueba que el registro se pueda buscar y `documentos`, que la tabla
// cuadre con su CSV. Esto lo lee entero y exige que la historia sea posible:
//   - ningún alta fuera del Registro;
//   - nada anterior al despliegue de la casa;
//   - ningún cotejo sin rol;
//   - ninguna cuenta activada sin sus actas: su alta (o la fundación de la
//     casa), su código, su activación y el cotejo del vínculo que publica el
//     censo.
// Altas, códigos y nombramientos son actos de la casa: se leen por casa.
//
// El camino fundacional es el primer caso: quien despliega la casa coteja al
// Anfitrión, este al Gestor, y el Gestor a los demás.
import { URL, svc, abrirNavegador, quieto, leerCSV, ACTAS, codigosSinPuesto, sinAltaNiFundacion, vinculosFirmados } from './comun.mjs';

const { ok, ir, fin } = await abrirNavegador({ width: 1200, height: 900 });

// ---------------------------------------------------------------------------
// Los registros de los seis comicios, con el calendario de cada uno.
const page = await ir('Participante', 'Clasificación');
await page.goto(URL + '/#/auditoria'); await quieto(page);

const comicios = await svc(page, (s) => {
  // Fecha en la zona del navegador: pasar por UTC movería alguna acta de día.
  const dia = (t) => new Date(t).toLocaleDateString('sv-SE');
  // El registro del comicio de la sesión, como lo sirve `registro`; el de los
  // demás, por su identificador (`actasDe`).
  return Object.values(s._comicios()).map(e => ({
    id: e.id,
    comicio: e.nombre,
    casa: Object.values(s._casas()).find(o => o.id === e.casa)?.nombre,
    // El Registro abre y cierra a las 12:00 de su zona: se compara por
    // instantes, no por días.
    aperturaRegistro: s.calendarioDe(e.id).limites[0],
    cierreRegistro: s.calendarioDe(e.id).limites[1],
    actas: (e.id === s.comicioActivo() ? s.registro() : s.actasDe(e.id))
      .map(a => ({ id: a.id, dia: dia(a.fechada), t: a.fechada, actor: a.actor, accion: a.accion }))
  }));
});
const conActas = comicios.filter(c => c.actas.length > 0);

// Un registro por casa: las actas de todos sus comicios por hora, sin repetir
// las que salen en varios.
const casas = [...new Set(conActas.map(c => c.casa))].map(casa => {
  const suyos = conActas.filter(c => c.casa === casa);
  const vistas = new Map();
  for (const c of suyos) for (const a of c.actas) {
    const clave = [a.t, a.actor, a.accion].join('|');
    if (!vistas.has(clave)) vistas.set(clave, a);
  }
  return { casa, comicios: suyos, actas: [...vistas.values()].sort((a, b) => a.t - b.t) };
});

// ---------------------------------------------------------------------------
console.log('\n— Ninguna cuenta nace fuera de la fase de Registro —');
{
  // El alta solo se abre en Registro. El acta va en el registro de todos los
  // comicios de la casa, pero se firmó en el Registro de uno de ellos.
  const tarde = [];
  for (const { casa, comicios: suyos, actas } of casas) {
    for (const a of actas) {
      if (/^Crea su cuenta/.test(a.accion)
          && !suyos.some(c => Date.parse(c.aperturaRegistro) <= a.t && a.t < Date.parse(c.cierreRegistro))) {
        tarde.push(`${casa}: «${a.accion}» de ${a.actor} el ${a.dia}, sin ningún Registro de la casa abierto`);
      }
    }
  }
  const altas = casas.flatMap(c => c.actas.filter(a => /^Crea su cuenta/.test(a.accion))).length;
  ok(altas > 0, `${altas} altas firmadas en las ${casas.length} casas con registro`);
  ok(tarde.length === 0,
     tarde.length ? `${tarde.length} fuera de plazo:\n     · ${tarde.join('\n     · ')}`
                  : 'todas dentro de un Registro de su casa, que es la única puerta que las admite');
}

// ---------------------------------------------------------------------------
console.log('\n— Nada ocurre en una casa antes de que la casa exista —');
{
  const antes = [];
  let conCreacion = 0;
  for (const c of conActas) {
    const creacion = c.actas.find(a => /^Despliega la casa/.test(a.accion));
    if (!creacion) continue;
    conCreacion++;
    const previas = c.actas.filter(a => a.dia < creacion.dia);
    if (previas.length) {
      antes.push(`${c.casa}/${c.comicio}: ${previas.length} actas antes del ${creacion.dia}, que es cuando se despliega` +
                 ` (la primera, «${previas[0].accion}» el ${previas[0].dia})`);
    }
  }
  ok(conCreacion > 0, `${conCreacion} registros empiezan por el acta que despliega la casa`);
  ok(antes.length === 0,
     antes.length ? `${antes.length} comicios con actas anteriores al despliegue de su casa:\n     · ${antes.join('\n     · ')}`
                  : 'y ninguno guarda nada anterior a ella');
}

// ---------------------------------------------------------------------------
console.log('\n— Quien coteja tiene con qué: el rol va antes que el acto —');
{
  // Cotejan Anfitrión y Gestor (`ROLES_QUE_COTEJAN`), con el rol dado por un
  // acta anterior de la casa, salvo la firma fundacional. El nombramiento va
  // en los comicios que ya había; uno convocado después no lo repite. La regla
  // es la de `comun.mjs` (`codigosSinPuesto`), que mira también la siembra
  // (`escenario`).
  const sinRol = [];
  let emisiones = 0;
  for (const c of casas) {
    emisiones += c.actas.filter((a) => ACTAS.codigoPara(a.accion)).length;
    for (const mala of codigosSinPuesto(c.actas)) sinRol.push(`${c.casa}: ${mala}`);
  }
  ok(emisiones > 0, `${emisiones} códigos de verificación emitidos en las ${casas.length} casas`);
  ok(sinRol.length === 0,
     sinRol.length ? `${sinRol.length} sin rol que lo permita:\n     · ${sinRol.join('\n     · ')}`
                   : 'cada emisión la firma quien ya tenía el rol, y la fundacional, quien desplegó la casa');
}

// ---------------------------------------------------------------------------
// Censo, registro y libro de la casa cuyo comicio concluyó, cruzados entre sí.
// Se piden al servicio para no depender de la pestaña abierta.
const documentos = await svc(page, (s) => ({
  censo: s.sellado('participantes').csv,
  registro: s.sellado('administracion').csv,
  libro: s.sellado('comparaciones').csv
}));
const laCasa = await svc(page, (s) => ({
  nombre: s.nombreDeLaCasa(),
  umbral: s.config().umbralParticipacion
}));
// La frase de participación se lee de la pantalla: se audita lo publicado.
await page.goto(URL + '/#/auditoria#referentes'); await quieto(page);
const fraseParticipacion = ((await page.locator('main').innerText())
  .match(/Participación:[^]*?lo alcanza[^.]*\./) || [''])[0].replace(/\s+/g, ' ').trim();
await page.close();

const censo = leerCSV(documentos.censo).slice(1);        // ID, Nombre, Vínculo
const registro = leerCSV(documentos.registro).slice(1);  // ID, Fecha, Hora, Actor, Acción
const libro = leerCSV(documentos.libro).slice(1);        // ID, Fecha, Hora, Acción, Votante, Par

// Que el registro diga por dónde entró cada cuenta del censo, con las reglas de
// `comun.mjs` y sin salir de los dos documentos: su alta o la fundación, su
// código y su activación, y el cotejo del vínculo que publica el censo, el
// último que se firmó. Y que cada código lo emita quien ya tenía el rol.
const dicePorDondeEntro = (censo, registro) => {
  const actas = registro.map((a) => ({ actor: a[3], accion: a[4] })), nombres = censo.map(f => f[1]);
  const activaron = new Set(actas.filter(a => ACTAS.activa(a.accion)).map(a => a.actor));
  const conCodigo = new Set(actas.map(a => ACTAS.codigoPara(a.accion)));
  const firmado = vinculosFirmados(actas);
  for (const [faltan, falta, bien] of [
    [nombres.filter(n => !activaron.has(n) || !conCodigo.has(n)), 'sin código o sin activación en el registro',
      `las ${nombres.length} activaron su cuenta con su código, y el registro lo firma una por una`],
    [sinAltaNiFundacion(nombres, actas), 'sin alta ni fundación en el registro', 'y antes, cada una se dio de alta o fundó la casa'],
    [censo.filter(f => f[2] && firmado.get(f[1]) !== f[2]).map(f => `${f[1]} (${f[2]})`), 'con un vínculo sin el acta que lo coteja',
      'y el vínculo de cada una, que decide en qué comicios entra, lo firma su cotejo en el registro'],
    [codigosSinPuesto(actas), 'sin un acta anterior que dé el rol',
      'y cada código lo emite quien ya tenía el rol por un acta anterior del mismo registro']
  ]) ok(faltan.length === 0, faltan.length ? `${faltan.length} ${falta}: ${faltan.slice(0, 5).join(', ')}` : bien);
};

// ---------------------------------------------------------------------------
console.log(`\n— Cada cuenta del censo de «${laCasa.nombre}» dice por dónde entró —`);
{
  const nombres = censo.map(f => f[1]);
  ok(censo.length > 0 && registro.length > 0,
     `el censo publica ${censo.length} cuentas y el registro, ${registro.length} actas`);
  dicePorDondeEntro(censo, registro);

  // El registro lo firma también quien no está en el censo: la Dirección, que
  // desplegó la casa, y el servicio, que compromete la semilla. El denominador
  // sale de cruzar las listas, no de contar firmas.
  const actores = [...new Set(registro.map(a => a[3]))];
  const ajenos = actores.filter(a => !nombres.includes(a));
  ok(ajenos.length > 0,
     `y el registro lo firman ${actores.length} personas, de las que ${ajenos.length} no son del censo (${ajenos.join(', ')})`);
}

// ---------------------------------------------------------------------------
console.log('\n— Y de ahí sale la participación, que dice si el resultado vale —');
{
  // La frase dice cuántas cuentas con voto votaron y si se alcanza el umbral;
  // se rehace con los documentos publicados.
  const activaron = new Set(registro.filter(a => /^Activa su cuenta/.test(a[4])).map(a => a[3]));
  const verificados = censo.filter(f => activaron.has(f[1]));

  // El numerador cuenta identidades, no votos. El libro nombra al votante por
  // su número de censo.
  const votos = libro.filter(f => /^Gana /.test(f[3]));
  const votantes = new Set(votos.map(f => f[4]));
  const idsDelCenso = new Set(censo.map(f => f[0]));
  const forasteros = [...votantes].filter(v => !idsDelCenso.has(v));

  ok(votos.length > votantes.size && votantes.size > 0,
     `${votantes.size} identidades distintas emitieron los ${votos.length} votos del libro`);
  ok(forasteros.length === 0,
     forasteros.length ? `${forasteros.length} votantes no están en el censo publicado: ${forasteros.join(', ')}`
                       : 'y todas están en el censo publicado, por su número');

  // Truncado: la sala no redondea hacia el umbral (ver `umbralAlcanzado`).
  const pct = Math.floor((votantes.size * 100) / verificados.length);
  const dice = fraseParticipacion.match(/Participación:\s*(\d+)\s*de\s*(\d+)[^,]*?votado, el (\d+)\s%/);
  ok(!!dice, dice ? `la sala publica «${fraseParticipacion}»` : 'la sala no publica ninguna cifra de participación');
  ok(!!dice && Number(dice[1]) === votantes.size && Number(dice[2]) === verificados.length,
     dice ? `y los dos números se rehacen: ${votantes.size} de ${verificados.length}`
          : 'sin cifra que rehacer');
  ok(!!dice && Number(dice[3]) === pct,
     dice ? `y el porcentaje también: ${pct} %` : 'sin porcentaje que rehacer');

  // El veredicto compara la fracción con el umbral, no una cifra redondeada:
  // 50 de 84, redondeado, daría «60 %», y no alcanza un umbral del 60.
  const umbralDicho = Number((fraseParticipacion.match(/Umbral que fijó la casa:\s*(\d+)\s%/) || [])[1]);
  const alcanzado = /La participación lo alcanza\./.test(fraseParticipacion);
  ok(umbralDicho === laCasa.umbral && alcanzado === (votantes.size * 100 >= umbralDicho * verificados.length),
     `y el veredicto sale de comparar ${votantes.size} de ${verificados.length} con el ${umbralDicho} % del comicio: ${alcanzado ? 'lo alcanza' : 'no lo alcanza'}`);
}

// ---------------------------------------------------------------------------
// La participación de un comicio concluido se fija al cierre: una activación
// posterior no mueve la cifra publicada.
console.log('\n— La participación de un comicio concluido es la de su cierre —');
{
  const sesion = await ir('Participante', 'Votación');
  const enVotacion = await svc(sesion, (s) => {
    // En la Votación no se sirve, que sería un resultado parcial: se cuenta por
    // dentro, como la contará el cierre.
    const conVoto = () => s.participacionEnVivo('1').conVoto.length;
    const servida = s.participacionDelComicio('1');
    const antes = conVoto();
    const activa = s.activarConCodigo('123456') === 'ok';
    const r = { yo: s.miNombre(), donde: s.comicioActivo(), servida, antes, activa, tras: conVoto() };
    s.viajarDias(s.diasDeFase());
    const cierre = s.participacionDelComicio('1');
    const olvida = s.ejercerElOlvido() === 'ok';
    // Tras el olvido no queda sesión, y la cifra solo se sirve a quien lee la
    // casa o recibe el parte: se lee con el puesto del Técnico, que la cuenta.
    s._sesion.set({ nombre: 'Miguel Serrano', puesto: 'Técnico', comicio: null });
    const olvidado = s.participacionDelComicio('1');
    s.cerrarSesion();
    return { ...r, cierre, olvida, olvidado };
  });
  ok(enVotacion.servida === null, 'durante la Votación el servicio no sirve la cifra: sería un resultado parcial');
  ok(enVotacion.yo === 'Juan Bonito Bueno' && enVotacion.donde === '1' && enVotacion.activa
     && enVotacion.tras === enVotacion.antes + 1,
     `y por dentro, quien activa su cuenta entra en ella: ${enVotacion.antes} → ${enVotacion.tras}`);
  // La cifra del cierre solo la mueve el olvido, que se lleva fila y voto.
  ok(enVotacion.cierre.verificados === enVotacion.tras && enVotacion.olvida
     && enVotacion.olvidado.verificados === enVotacion.cierre.verificados - 1,
     `concluido el comicio, quien ejerce el olvido sale de la cifra del cierre: ${enVotacion.cierre.verificados} → ${enVotacion.olvidado.verificados}`);
  await sesion.close();
}
{
  const sesion = await ir('Participante', 'Votación');
  const d = await svc(sesion, (s) => {
    s.viajarDias(s.diasDeFase());
    const cierre = s.participacionDelComicio('1');
    // El parte de guardia es del personal del servicio: se lee con su puesto.
    const diagnostico = () => {
      s._sesion.update(z => ({ ...z, puesto: 'Técnico' }));
      const pct = s.diagnosticoDeLosComicios().find(e => e.id === '1').participacionPct;
      s._sesion.update(z => ({ ...z, puesto: 'Participante' }));
      return pct;
    };
    const diagCierre = diagnostico();
    const activa = s.activarConCodigo('123456') === 'ok';
    return { fase: s.faseDe('1'), cierre, diagCierre, activa, tras: s.participacionDelComicio('1'), diagTras: diagnostico(),
      guardada: !!s.comicio('1').cierre?.participacion };
  });
  ok(d.fase === 'Clasificación' && d.guardada,
     'concluida la asamblea, su liquidación guarda quién podía votar y quién votó');
  ok(d.activa && d.tras.verificados === d.cierre.verificados && d.tras.votantes === d.cierre.votantes,
     `y una activación posterior no mueve su participación: ${d.cierre.votantes} de ${d.cierre.verificados}, antes y después`);
  ok(d.diagTras === d.diagCierre, `ni el diagnóstico del Técnico: ${d.diagCierre} %`);
  await sesion.goto(URL + '/#/auditoria#referentes'); await quieto(sesion);
  const frase = (await sesion.locator('main').innerText()).replace(/\s+/g, ' ');
  ok(frase.includes(`Participación: ${d.cierre.votantes} de ${d.cierre.verificados} cuentas con voto`),
     `y Referentes publica la del cierre: ${d.cierre.votantes} de ${d.cierre.verificados}`);
  // El censo tiene más filas que cuentas con voto, y Referentes dice por
  // qué.
  const filas = await svc(sesion, (s) => s.participantes().length);
  ok(filas > d.cierre.verificados && /Esas cuentas pueden ser menos que las filas del censo: antes de votar, se activa la cuenta/.test(frase),
     `el censo publica ${filas} filas, y explica que las cuentas con voto, ${d.cierre.verificados}, pueden ser menos`);
  await sesion.close();
}

// ---------------------------------------------------------------------------
// El registro es de la casa: un comicio convocado en una casa ya desplegada
// nace con lo que la casa firmó hasta entonces. Su censo se comprueba con sus
// propios documentos, como el del primero. Se lee la comisión del Ateneo,
// llevada a su Votación, con el censo ya publicado.
console.log('\n— Y en un comicio convocado después, su censo también dice por dónde entró —');
{
  const sesion = await ir('Participante', 'Votación');
  const d = await svc(sesion, (s) => {
    const votacion = Date.parse(s.calendarioDe('5').limites[3]);
    s.viajarDias(Math.ceil((votacion - s.ahora()) / 86400000));
    s.entrarEnComicio('5');
    return { fase: s.fase(), comicio: s.nombreDelComicio(), censo: s.sellado('participantes').csv, registro: s.sellado('administracion').csv };
  });
  const suCenso = leerCSV(d.censo).slice(1), suRegistro = leerCSV(d.registro).slice(1);
  ok(d.fase === 'Votación' && d.comicio === 'Comisión de local y servicios' && suCenso.length > 0,
     `«${d.comicio}», en ${d.fase}, publica un censo de ${suCenso.length} y un registro de ${suRegistro.length} actas`);
  dicePorDondeEntro(suCenso, suRegistro);
  await sesion.close();
}

await fin();
