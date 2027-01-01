// El escenario sembrado es posible.
//
// La DEMO arranca con varias casas, cada una con sus comicios, su censo y su
// registro. Quien está censado en dos casas ocupa una fila en cada una. Cada
// casa guarda una vez sus actas, y el registro de cada uno de sus comicios las
// lee de ella, también el de uno convocado cuando la casa ya estaba
// desplegada.
//
// Son datos escritos, que no pasaron por el servicio: cualquier regla (quien
// firma está en el censo, quien coteja tiene rol, nadie se da de alta con el
// Registro cerrado ni recibe su código sin alta) podría estar rota en la
// siembra. Se mira sin navegador: `datos-demo.ts` no lleva el servicio dentro
// y se carga con el borrado de tipos de Node.
//
// Y que sea el mismo cualquier día: se ancla al día en que se abre la DEMO, y
// de él solo dependen sus fechas.
import { readFileSync } from 'node:fs';
import { banco, ACTAS, enCifras, codigosSinPuesto, sinAltaNiFundacion, vinculosFirmados, hojaRehecha, huellaHex } from './comun.mjs';
import * as D from '../src/services/datos-demo.ts';
import { contarApariciones, perteneceAlAmbito, describeAmbito, MARCO_POR_DEFECTO, configAlNacer, cifrasDeConfig, NOMBRE_DEL_PRIMER_COMICIO } from '../src/services/reglas.ts';
import { anonimizarMenciones } from '../src/services/olvido.ts';
import { restaurarCalendario, faseDelCalendario, fechaDelLimite, actaDelCalendario, instanteEnZona, fechaMasDias, FRONTERAS } from '../src/services/calendario.ts';
import { fraseDelActa, actasDelComicio, actaDeLaSemilla, actaDeLaConfiguracionAlNacer } from '../src/services/actas.ts';
import { estaInscrito, filasDeLaCasa, cuentasDeLaCasa } from '../src/services/miembros.ts';
import { caracteresDe, enRenglones } from '../src/services/texto.ts';
import { DIRECCION_SERVICIO, GRUPO_DEL_ROL, LARGO_DE_UN_MENSAJE, esDelPersonal, motivoSinDestino, nombreDeLaParte } from '../src/services/mensajeria.ts';
import { IDENTIDAD_OLVIDADA } from '../src/services/tipos.ts';

const { ok, ninguno, fin } = banco();

// Las dos identidades del servicio, que despliegan las casas: la Dirección,
// fuera de todo censo, y el Técnico, que está en el del Ateneo.
const DEL_SERVICIO = ['Dirección de Zovilop', 'Miguel Serrano'];

// Cada casa y cada comicio de la siembra, enteros y bajo su identificador
// (`CASAS`, `COMICIOS`), y cada comicio con el censo de su casa al lado. De
// los miembros de cada casa se leen su censo y sus cuentas, como los lee el
// servicio (`miembros.ts`).
const SEMBRADAS = Object.values(D.CASAS);
const CENSOS = Object.fromEntries(SEMBRADAS.map(o => [o.id, filasDeLaCasa(o.miembros)]));
const CUENTAS = Object.fromEntries(SEMBRADAS.map(o => [o.id, cuentasDeLaCasa(o.miembros)]));
// Las actas del registro de cada comicio, que se lee del de su casa
// (`actasDelComicio`), como se leen: lo que guardan (su tipo y sus datos) y, al
// lado, lo que publica su documento: su número, que es su posición; quién
// firma, y su frase, compuesta como la compone el servicio (`fraseDelActa`).
const leidas = (c) => {
  const lector = { comicio: c.id, compromiso: actaDelCalendario(c.calendario) };
  return actasDelComicio(D.CASAS[c.casa].registro, c.id)
    .map((a, i) => ({ ...a, id: String(i + 1), actor: a.firma, accion: fraseDelActa(a, lector) }));
};
const COMICIOS = Object.values(D.COMICIOS).map(c => ({ ...c, pubs: c.contribuciones, actas: leidas(c), censo: CENSOS[c.casa] }));

// Los dos que ya votaron, con el nombre de su casa y lo sembrado de su libro.
const LIBROS = [['Ateneo de Valdebruma', D.SEMBRADO_ATENEO, '1'], ['Asociación Vecinal Puente Verde', D.SEMBRADO_PUENTE_VERDE, '4']]
  .map(([casa, libro, id]) => [casa, libro, COMICIOS.find(c => c.id === id)]);
// Los cuerpos que admite un mensaje.
const esUnCuerpo = (cuerpo) => !!cuerpo && cuerpo === enRenglones(cuerpo) && caracteresDe(cuerpo) <= LARGO_DE_UN_MENSAJE;

// Las cinco fronteras de un comicio, como instantes, con los intervalos del
// servicio: incluyen el inicio y excluyen el final; a las 12:00 rige la fase
// siguiente.
const frontera = (c, i) => Date.parse(c.calendario.limites[i]);

// La fase de cada comicio hoy, según la tabla de `CALENDARIOS`: la siembra no
// la escribe, se deriva.
const FASE_SEMBRADA = { '1': 'Votación', '2': 'Publicación', '3': 'Registro', '4': 'Clasificación', '5': 'Publicación', '6': 'Verificación' };
const dentro = (t, c, desde, hasta) => t >= frontera(c, desde) && t < frontera(c, hasta);
const AHORA = Date.now();

console.log('\n— Los seis comicios tienen calendario, y en orden —');
ok(COMICIOS.length === 6, `son ${COMICIOS.length} comicios en ${SEMBRADAS.length} casas`);
ok(Object.entries(D.CASAS).every(([id, o]) => o.id === id) && Object.entries(D.COMICIOS).every(([id, c]) => c.id === id && !!c.calendario),
   'cada casa y cada comicio van bajo su identificador, y cada comicio lleva su calendario');
ok(COMICIOS.every(c => Object.hasOwn(D.CASAS, c.casa)), 'y cada comicio es de una casa sembrada');
for (const c of COMICIOS) {
  // Un compromiso sembrado pasa la misma validación que uno que vuelve de
  // `sessionStorage`: cinco fronteras a las 12:00 de su zona.
  let restaurable = true;
  try { restaurarCalendario(JSON.parse(JSON.stringify(c.calendario))); } catch { restaurable = false; }
  ok(restaurable && c.calendario.huso === D.HUSO_DE_LA_SIEMBRA,
     `«${c.nombre}»: cuatro semanas desde el ${c.calendario.fecha} a las 12:00 (${c.calendario.huso})`);
  // Las fechas son solo del calendario: ni la configuración las copia ni el
  // comicio escribe su fase.
  ninguno(['finRegistro', 'inicioPublicacion', 'finPublicacion', 'finVotacion', 'fase'].filter(h => Object.hasOwn(c.config, h) || Object.hasOwn(c, h)),
          'y ni su configuración ni el comicio guardan copia de sus fechas o su fase');
  // La fase del calendario es la de la tabla de la siembra, que es la que busca
  // la pantalla de acceso.
  const fase = faseDelCalendario(c.calendario, AHORA);
  ok(fase === FASE_SEMBRADA[c.id], `y hoy está en ${fase}, que es la que la siembra le da: ${FASE_SEMBRADA[c.id]}`);
  // La fase vale el día entero: ninguna frontera cae hoy en su zona.
  const hoy = D.fechaSembrada(0);
  ok(FRONTERAS.every(f => fechaDelLimite(c.calendario, f) !== hoy),
     'y ninguna de sus fronteras cae hoy, así que la fase aguanta hasta mañana');
}

console.log('\n— El reloj de la siembra cuenta como la zona —');
// `instanteDeLaSiembra` lee la zona a las 00:00 o las 12:00 y cuenta desde ahí,
// porque Madrid solo cambia de hora entre las 02:00 y las 03:00. Si las reglas
// de la zona cambiaran, se notaría aquí: se compara con la cuenta entera minuto
// a minuto en los días de cambio de hora de este año y del siguiente, y en dos
// de la siembra.
{
  const zona = D.HUSO_DE_LA_SIEMBRA;
  const intentar = (f) => { try { return f(); } catch (e) { return e.message; } };
  const desfase = (fecha) => Date.parse(fecha + 'T00:00:00Z') - instanteEnZona(zona, fecha, '00:00:00');
  const hoy = D.fechaSembrada(0);
  const primero = `${hoy.slice(0, 4)}-01-01`;
  const cambios = [];
  for (let d = 0, f = primero; d < 731; d++, f = fechaMasDias(f, 1)) {
    if (desfase(f) !== desfase(fechaMasDias(f, 1))) cambios.push(f);
  }
  const dias = [...cambios, hoy, D.COMICIOS['1'].calendario.fecha];
  const dos = (n) => String(n).padStart(2, '0');
  const distintos = [];
  for (const fecha of dias) {
    for (let m = 0; m < 1440; m++) {
      const hora = `${dos(Math.floor(m / 60))}:${dos(m % 60)}:${dos(m * 7 % 60)}`;
      if (intentar(() => D.instanteDeLaSiembra(fecha, hora)) !== intentar(() => instanteEnZona(zona, fecha, hora))) distintos.push(`${fecha} ${hora}`);
    }
  }
  ok(distintos.length === 0,
     `da lo mismo que la cuenta entera en los ${dias.length * 1440} minutos de ${dias.length} días, ${cambios.length} con cambio de hora (${cambios.join(', ')})`
     + (distintos.length ? `: no a las ${distintos.slice(0, 3).join(', ')}` : ''));
  const malas = ['9:00:00', '24:00:00', '12:60:00', '12:00'];
  ok(malas.every(h => typeof intentar(() => D.instanteDeLaSiembra(hoy, h)) === 'string'
       && intentar(() => D.instanteDeLaSiembra(hoy, h)) === intentar(() => instanteEnZona(zona, hoy, h))),
     `  y una hora mal escrita la rechaza con las mismas palabras (${malas.join(', ')})`);
}

console.log('\n— Quien firma una contribución está en el censo de su casa, y cabe en su tope —');
for (const c of COMICIOS) {
  const nombres = new Set(c.censo.map(p => p.nombre));
  ninguno(c.pubs.filter(p => !nombres.has(p.firmante)).map(p => `${p.id} (${p.firmante})`),
          `«${c.nombre}»: las ${c.pubs.length} contribuciones las firma gente de sus ${c.censo.length} censados`, ': sobran ');
  ninguno(c.pubs.filter(p => p.texto.length > c.config.maxCaracteres).map(p => `${p.id}: ${p.texto.length}`),
          `y ninguna pasa de los ${c.config.maxCaracteres} caracteres de su casa`, '; sí ');
  ninguno(c.pubs.filter(p => !dentro(p.firmada, c, 2, 3) || p.firmada > AHORA).map(p => p.id),
          'y todas se firmaron dentro de su fase de Publicación, y antes de ahora', '; no ');
  ok(c.pubs.every((p, i) => p.id === String(i + 1)), `y van numeradas de 1 a ${c.pubs.length}`);
  // La siembra no trae retiradas: cada una, vigente, con su firma, su texto y
  // su sal, y la hoja que dan las tres, cada una la suya.
  const deformes = c.pubs.filter(p => p.estado !== 'vigente' || Object.keys(p).sort().join() !== 'estado,firmada,firmante,hoja,id,sal,texto'
    || !/^[0-9a-f]{32}$/.test(p.sal) || p.hoja !== hojaRehecha(p.sal, p.firmante, p.texto));
  ok(deformes.length === 0 && new Set(c.pubs.map(p => p.sal)).size === c.pubs.length,
     `y todas vigentes, con su firma, su texto, su hora, su sal y su hoja, y ningún campo más${deformes.length ? `: no ${deformes.map(p => p.id).join(', ')}` : ''}`);
}

console.log('\n— Cada miembro de una casa tiene su fila en el censo y su cuenta —');
for (const [id, censo] of Object.entries(CENSOS)) {
  const estados = CUENTAS[id];
  const casa = D.CASAS[id].nombre;
  const enCenso = censo.map(p => p.nombre);
  // La baja sembrada no deja fila: cada miembro, inscrito, con su rol y su
  // alta.
  const sinCuenta = D.CASAS[id].miembros
    .filter(m => !estaInscrito(m) || typeof m.rol !== 'string' || typeof m.alta?.estado !== 'string')
    .map(m => m.nombre ?? `la fila ${m.id}`);
  ok(sinCuenta.length === 0 && Object.keys(estados).length === enCenso.length,
     `${casa}: ${enCenso.length} miembros, cada uno con su fila, su rol y su alta${sinCuenta.length ? `: no ${sinCuenta.join(', ')}` : ''}`);
  ok(censo.every((p, i) => p.id === i + 1), `y sus identificadores van de 1 a ${censo.length}`);
  // El nombre es la clave de roles, mensajes y relojes: una vez por casa; en dos
  // casas es la misma persona.
  ninguno(enCenso.filter((n, i) => enCenso.indexOf(n) !== i), 'y nadie está dos veces');
  ninguno(Object.entries(estados).filter(([, e]) => e.estado === 'VERIFICADA' && !e.cotejadaPor).map(([n]) => n),
          'y toda cuenta activada dice quién la cotejó', ': falta en ');
  // Un alta en la cola no tiene vínculo cotejado: trae el que declaró, y lo
  // coteja quien emita su código, con su acta. Si naciera cotejado, la cola
  // ofrecería «Corregir» y firmaría la corrección de algo que nadie cotejó.
  ninguno(censo.filter(p => estados[p.nombre]?.estado === 'PENDIENTE' && (p.vinculo || !p.vinculoDeclarado)).map(p => p.nombre),
          'y quien espera en la cola trae su vínculo declarado, sin cotejar', ': no lo trae ');
}

console.log('\n— El estado de cada cuenta dice lo que sus actas —');
// La siembra escribe a mano quién cotejó cada cuenta (`cotejadaPor`; `emitidoPor`
// mientras espera con su código), y lo dicen también las actas de su casa: el
// último «Emite código» a su nombre. Cuándo (`activada`, `emitido`) lo toma
// la siembra de su acta, la de su último «Activa su cuenta» o la de su código,
// con su hora. Verificación lo enseña («cotejada por…, activada el…»): si se
// desdijeran, la cola contaría otra historia que el registro. Las actas de la
// casa salen en el registro de todos sus comicios; aquí, una vez.
const actasDeLaCasa = (id) => {
  const vistas = new Map();
  for (const a of COMICIOS.filter(c => c.casa === id).flatMap(c => c.actas)) {
    const clave = [a.fechada, a.actor, a.accion].join('|');
    if (!vistas.has(clave)) vistas.set(clave, a);
  }
  return [...vistas.values()].sort((a, b) => a.fechada - b.fechada);
};
for (const id of Object.keys(CENSOS)) {
  const estados = CUENTAS[id];
  const casa = D.CASAS[id].nombre;
  const actas = actasDeLaCasa(id);
  const desdichas = [];
  let miradas = 0;
  for (const [nombre, e] of Object.entries(estados)) {
    if (e.estado !== 'VERIFICADA' && e.estado !== 'CODIGO_EMITIDO') continue;
    miradas++;
    const codigo = actas.findLast(a => ACTAS.codigoPara(a.accion) === nombre);
    const activa = actas.findLast(a => a.actor === nombre && ACTAS.activa(a.accion));
    const [quien, cuando] = e.estado === 'VERIFICADA' ? [e.cotejadaPor, e.activada] : [e.emitidoPor, e.emitido];
    const [firma, fecha] = e.estado === 'VERIFICADA' ? [codigo?.actor, activa?.fechada] : [codigo?.actor, codigo?.fechada];
    const hora = (t) => t === undefined ? 'nunca' : new Date(t).toISOString();
    if (quien !== firma || cuando !== fecha) desdichas.push(`${nombre}: dice ${quien} el ${hora(cuando)}, las actas ${firma ?? 'nadie'} el ${hora(fecha)}`);
  }
  ok(miradas > 0 && desdichas.length === 0,
     `${casa}: las ${miradas} cuentas con código dicen quién se lo emitió y cuándo, como sus actas${desdichas.length ? `: ${desdichas.slice(0, 3).join('; ')}` : ''}`);
}

console.log('\n— El registro administrativo se lee entero, y en orden —');
// Cada casa guarda su registro una vez, numerado por su orden; el de cada
// comicio se lee de él, y entre los seis se leen más actas que las guardadas:
// las de la casa salen en el de cada uno de sus comicios.
const deLaCasa = (a) => !('comicio' in a) && a.tipo !== 'marco';
const guardadas = SEMBRADAS.flatMap(o => o.registro);
ok(guardadas.length === 415 && SEMBRADAS.every(o => o.registro.map(a => a.n).join() === o.registro.map((_, i) => i + 1).join()
     && o.registro.every((a, i) => i === 0 || o.registro[i - 1].fechada <= a.fechada)),
   `${guardadas.length} actas sembradas en los registros de las ${SEMBRADAS.length} casas, cada uno numerado desde el 1 y en el orden de sus horas`);
const todasLasActas = COMICIOS.flatMap(c => c.actas);
ok(todasLasActas.length === 682, `que se leen como ${todasLasActas.length} en los registros de los seis comicios`);
ninguno(todasLasActas.filter(a => typeof a.accion !== 'string' || a.accion.length < 12 || /undefined|\[object/.test(a.accion)).slice(0, 3)
  .map(a => `${a.tipo} («${a.accion}»)`), 'y cada una se lee con una frase entera', ': no ');
for (const c of COMICIOS) {
  // El servicio firma también con su nombre: el compromiso de cada semilla. Y
  // en Puente Verde, quien se fue, sin el suyo.
  const nombres = new Set([...c.censo.map(p => p.nombre), ...DEL_SERVICIO, 'Servicio Zovilop', ...(c.casa === '4' ? [IDENTIDAD_OLVIDADA] : [])]);
  ninguno([...new Set(c.actas.map(a => a.actor))].filter(a => !nombres.has(a)), `«${c.nombre}»: quien firma cada una de sus ${c.actas.length} actas es de la casa o del servicio`);
  // Un comicio nace con su calendario, como uno convocado hoy: su acta de
  // nacimiento lo crea o lo convoca antes de que abra su Registro, y el
  // compromiso se anota con la frase del servicio. Lo de antes es lo que la casa
  // firmó hasta entonces, que hereda entero (`convocarComicio`): sin ello, su
  // censo no se podría comprobar con sus propios documentos.
  const nace = c.actas.findIndex(a => a.fechada === c.convocado
    && (a.accion.startsWith('Despliega la casa') || a.accion === `Convoca el comicio «${c.nombre}»`));
  ok(nace >= 0 && c.convocado < frontera(c, 0),
     `y nace Programado, con su acta: «${(c.actas[nace]?.accion ?? '').slice(0, 48)}…»`);
  const primero = COMICIOS.filter(x => x.casa === c.casa).reduce((a, b) => b.convocado < a.convocado ? b : a);
  const mismas = (a, b) => a.fechada === b.fechada && a.actor === b.actor && a.accion === b.accion;
  const previas = c.actas.slice(0, Math.max(nace, 0));
  const debidas = primero.actas.filter(a => deLaCasa(a) && a.fechada < c.convocado);
  ok(previas.length === debidas.length && previas.every(a => deLaCasa(a) && debidas.some(b => mismas(a, b))),
     c === primero ? 'y nada antes: con él nace la casa'
       : `y antes, las ${debidas.length} actas que la casa firmó hasta convocarlo, heredadas sin faltar ni sobrar una`);
  const compromiso = c.actas.filter(a => a.accion.startsWith('Fija el calendario'));
  ok(compromiso.length === 1 && compromiso[0].tipo === 'calendario' && compromiso[0].accion === actaDelCalendario(c.calendario)
     && compromiso[0].fechada === c.convocado,
     'y fija su calendario al nacer, con la frase del servicio');
  // Y compromete su semilla a la vez, en el acta siguiente: la huella de la que
  // guarda (el SHA-256 de Node, no el del servicio), la que su libro dará al
  // concluir. La firma el servicio, que la sacó: ningún olvido la toca.
  const semilla = c.actas.findIndex(a => a.tipo === 'semilla'), huella = huellaHex(c.semilla);
  ok(semilla >= 0 && c.actas.filter(a => a.tipo === 'semilla').length === 1 && c.actas[semilla - 1] === compromiso[0]
     && c.actas[semilla].fechada === c.convocado && c.actas[semilla].huella === huella
     && c.actas[semilla].accion === actaDeLaSemilla(huella) && c.actas[semilla].actor === 'Servicio Zovilop',
     'y compromete su semilla en el acta siguiente, con la huella de la que guarda, firmada por el servicio');
  // Y declara en la siguiente la configuración con que nace, la del marco de
  // fábrica: de ella parte cada cambio.
  const declarada = c.actas[semilla + 1];
  ok(declarada?.tipo === 'configuracion-al-nacer' && c.actas.filter(a => a.tipo === 'configuracion-al-nacer').length === 1
     && declarada.fechada === c.convocado && declarada.accion === actaDeLaConfiguracionAlNacer(cifrasDeConfig(configAlNacer(MARCO_POR_DEFECTO))),
     `y declara su configuración en la siguiente: «${declarada?.accion ?? ''}»`);
  ninguno(c.actas.filter(a => a.fechada > AHORA).map(a => a.id), 'y ninguna acta está fechada después de ahora', '; sí la ');
}

console.log('\n— Y una marcha por el derecho al olvido no mutila el nombre de nadie más —');
{
  // Tachar un nombre no alcanza al que lo contiene: si se va Ana, no queda
  // «… María» de Ana María. Sin choque, la regla tacha igual que la sustitución
  // literal, para no mover ninguna huella publicada; si esto falla, la siembra
  // trae un nombre contenido en otro y hay huellas que recalcular.
  let pares = 0;
  const divergentes = [];
  for (const c of COMICIOS) {
    const nombres = [...new Set([...c.censo.map(p => p.nombre), ...DEL_SERVICIO])];
    for (const acta of c.actas) {
      for (const quien of nombres) {
        pares++;
        const nueva = anonimizarMenciones(acta.accion, quien, nombres, IDENTIDAD_OLVIDADA);
        if (nueva !== acta.accion.split(quien).join(IDENTIDAD_OLVIDADA)) divergentes.push(`«${acta.accion}» / ${quien}`);
      }
    }
  }
  ninguno(divergentes.slice(0, 3), `las ${todasLasActas.length} actas sembradas se tachan como con un reemplazo literal, en los ${pares} pares acta-identidad`, ': ', ' · ');
}

console.log('\n— Y del vecino de Puente Verde que se fue queda lo que deja un olvido —');
{
  // Su alta, su cotejo, su código y su activación, sin su nombre, y el acta del
  // olvido, que las cita. Que cuadran lo comprueba el verificador, en
  // `verificar`.
  const { registro, miembros } = D.CASAS['4'], olvido = registro.at(-1), tachadas = registro.filter(a => a.hoja);
  ok(olvido.tipo === 'olvido' && olvido.firma === IDENTIDAD_OLVIDADA && olvido.fechada < frontera(COMICIOS.find(c => c.id === '4'), 3),
     'el registro acaba en el acta de un olvido, de antes de fijarse el censo');
  ok(tachadas.map(a => a.tipo).join() === 'alta,cotejo,codigo,activacion' && olvido.actas.map(a => a.numero).join() === tachadas.map(a => a.n).join()
     && tachadas.every(a => [a.firma, a.sujeto].includes(IDENTIDAD_OLVIDADA)),
     `que cita las cuatro en que se tachó su nombre: ${tachadas.map(a => `la ${a.n}, ${a.tipo}`).join('; ')}`);
  ok(!JSON.stringify([registro, miembros]).includes('Eloy Barrientos'), 'y su nombre no está en su casa');
}

// Cotejar es cosa de la casa: altas, códigos (y su anulación), activaciones,
// nombramientos, convocatorias y las visitas del Técnico, que son a la casa,
// van en el registro de cada comicio existente, y se leen juntas, por casa y
// sin repetir (`actasDeLaCasa`).
const CASAS = SEMBRADAS.map(o => ({ ...o, comicios: COMICIOS.filter(c => c.casa === o.id), censo: CENSOS[o.id], actas: actasDeLaCasa(o.id) }));

// Un código emitido con la Votación abierta no entra en su censo, ya fijado. La
// siembra no escribe censos fijados (el servicio los fija al arrancar, con quien
// encuentre cotejado), así que ese código metería a alguien en un censo
// publicado antes de su cotejo. Activar no mueve a nadie.
const codigosTardios = ({ comicios, actas, censo }) => comicios
  .filter(x => frontera(x, 3) <= AHORA)
  .flatMap(x => actas
    .map(a => [a, ACTAS.codigoPara(a.accion)])
    .filter(([a, quien]) => quien && a.fechada >= frontera(x, 3))
    .filter(([, quien]) => {
      const fila = censo.find(p => p.nombre === quien);
      return !!fila && (x.congelacion ? x.congelacion.censo.some(f => f.fila === fila.id) : perteneceAlAmbito(fila, x.ambito));
    })
    .map(([, quien]) => `${quien} en «${x.nombre}»`));

console.log('\n— Y la cadena de cotejos empieza por el principio —');
// Cotejan Anfitrión y Gestor. Quien despliega la casa nombra a la Anfitriona
// y le emite su código; ella nombra al Gestor, que coteja al resto. Nadie emite
// un código sin que un acta anterior le dé el puesto, ni después de que otra se
// lo quite: el rol de Participante, o el relevo de la anfitrionía, que devuelve
// a Participante a quien la tenía. El personal del servicio solo emite el
// código de quien funda la casa. La regla es la de `comun.mjs`
// (`codigosSinPuesto`), que mira también lo publicado (`altas`).
for (const casa of CASAS) {
  const conCodigo = new Set();
  const sinCodigo = [];
  for (const a of casa.actas) {
    const emite = ACTAS.codigoPara(a.accion);
    if (emite) conCodigo.add(emite);
    if (ACTAS.activa(a.accion) && !conCodigo.has(a.actor)) sinCodigo.push(a.actor);
  }
  ninguno(codigosSinPuesto(casa.actas), `${casa.nombre}: nadie emite un código antes de tener puesto para hacerlo, ni después de perderlo`, ': ', ' · ');
  ninguno(sinCodigo, 'y nadie activa su cuenta sin un código emitido antes');
  // Un alta va en todos los registros de la casa, y se hizo en el Registro de
  // alguno: fuera de todos, `accesoParticipante` no deja crear cuenta.
  ninguno(casa.actas.filter(a => ACTAS.alta(a.accion) && !casa.comicios.some(c => dentro(a.fechada, c, 0, 1))).map(a => a.actor),
          'y nadie se da de alta fuera del Registro de un comicio de su casa');
  ninguno(codigosTardios(casa), 'y ningún código entra en un censo que se publicó antes que él');
}
{
  // Que el buscador busca. En el Ateneo, un código emitido con la asamblea
  // votando cae en su censo; en la Coral, uno de hoy (sin Votación abierta) y su
  // activación no caen en ninguno ya publicado.
  const ateneo = CASAS.find(c => c.id === '1');
  const asamblea = ateneo.comicios.find(c => c.id === '1');
  const tarde = { fechada: frontera(asamblea, 3) + 3_600_000, actor: 'María González', accion: 'Emite código personal para Elena Ríos' };
  const coral = CASAS.find(c => c.id === '2');
  const hoy = [
    { fechada: AHORA - 3_600_000, actor: 'Tomás Vela', accion: 'Emite código personal para Berta Nogal' },
    { fechada: AHORA - 1_800_000, actor: 'Berta Nogal', accion: 'Activa su cuenta con su código personal' }
  ];
  ok(FASE_SEMBRADA['2'] === 'Publicación'
     && codigosTardios({ ...ateneo, actas: [...ateneo.actas, tarde] }).length === 1
     && codigosTardios({ ...coral, actas: [...coral.actas, ...hoy] }).length === 0,
     'y el buscador distingue el código que cae en un censo ya publicado del que llega a tiempo, en Publicación');
}
{
  // Que el buscador de la cadena busca: en el Ateneo, la Gestora que vuelve a
  // Participante justo después de su nombramiento, o la Anfitriona relevada
  // justo después de desplegarse la casa, ya no pueden emitir los códigos que
  // emitieron después.
  const ateneo = CASAS.find(c => c.id === '1');
  const tras = (re, otra) => {
    const i = ateneo.actas.findIndex(a => re.test(a.accion));
    const quien = ateneo.actas[i]?.accion.match(re)?.[1];
    return [quien, [...ateneo.actas.slice(0, i + 1), { ...ateneo.actas[i], accion: otra(quien) }, ...ateneo.actas.slice(i + 1)]];
  };
  const [gestora, sinGestora] = tras(/^Asigna el rol Gestor a (.+)$/, (q) => `Asigna el rol Participante a ${q}`);
  const [fundadora, relevada] = tras(/^Despliega la casa «.+» y asigna el rol Anfitrión a (.+)$/, (q) => `Releva de la anfitrionía a ${q}: se va`);
  ok(!!gestora && !!fundadora && codigosSinPuesto(ateneo.actas).length === 0
     && codigosSinPuesto(sinGestora).some(p => p.startsWith(gestora + ':'))
     && codigosSinPuesto(relevada).some(p => p.startsWith(fundadora + ':')),
     `y el buscador de la cadena retira el puesto: ${gestora}, de vuelta a Participante, y ${fundadora}, relevada, ya no emiten`);
  // En la Coral, el código de Nuria Cano, firmado por el Técnico que desplegó
  // la casa, que solo puede emitir el de su Anfitriona.
  const delTecnico = codigosSinPuesto(CASAS.find(c => c.id === '2').actas
    .map(a => ACTAS.codigoPara(a.accion) === 'Nuria Cano' ? { ...a, actor: 'Miguel Serrano' } : a));
  ok(delTecnico.join() === 'Miguel Serrano: «Emite código personal para Nuria Cano»',
     `y quien desplegó la casa no emite otro código que el de quien la funda: ${delTecnico.join(' · ') || 'el buscador da por bueno el de Nuria Cano'}`);
}

// Y quien firma o vota pudo hacerlo. El servicio (`motivoSinParticipar`) pide
// más que estar en el censo de la casa: estar en el del comicio, que lo decide
// su ámbito, y tener la cuenta activada. La siembra no escribe censos fijados,
// así que el del comicio es el que da su ámbito; y la activación es la del acta
// «Activa su cuenta», anterior a la firma o al primer voto. El comicio 5 es el
// único con ámbito restringido: en él no basta el censo de la casa.
const activadaEn = (casa, quien) => Math.min(...casa.actas.filter(a => a.actor === quien && ACTAS.activa(a.accion)).map(a => a.fechada));
const porQueNoPudo = (c, casa, quien, cuando) => {
  const fila = c.censo.find(p => p.nombre === quien);
  if (!fila) return 'no está en el censo de su casa';
  if (!perteneceAlAmbito(fila, c.ambito)) return `su vínculo («${fila.vinculo || 'ninguno'}») queda fuera del ámbito`;
  const activa = activadaEn(casa, quien);
  if (activa === Infinity) return 'no activó su cuenta';
  if (activa >= cuando) return 'activó su cuenta después';
  return null;
};
console.log('\n— Y quien firma o vota está en el censo de su comicio, con la cuenta ya activada —');
for (const c of COMICIOS.filter(x => x.pubs.length)) {
  const casa = CASAS.find(o => o.id === c.casa);
  const malas = c.pubs.map(p => [p, porQueNoPudo(c, casa, p.firmante, p.firmada)])
    .filter(([, mal]) => mal).map(([p, mal]) => `${p.id} (${p.firmante}): ${mal}`);
  const restringido = Array.isArray(c.ambito?.vinculos);
  ninguno(malas, `«${c.nombre}»: quien firma cada una de sus ${c.pubs.length} contribuciones está en su censo${restringido ? `, que su ámbito restringe a ${c.ambito.vinculos.length} vínculos,` : ''} y activó su cuenta antes de firmar`, ': ', ' · ');
}
for (const [casa, libro, c] of LIBROS) {
  const primero = new Map();
  for (const l of libro.filas) if (l.tipo === 'voto' && !(primero.get(l.votante) <= l.fechada)) primero.set(l.votante, l.fechada);
  const malos = [...primero].map(([quien, t]) => [quien, porQueNoPudo(c, CASAS.find(o => o.id === c.casa), quien, t)])
    .filter(([, mal]) => mal).map(([quien, mal]) => `${quien}: ${mal}`);
  ok(primero.size > 0 && malos.length === 0,
     `${casa}: sus ${primero.size} votantes están en el censo de «${c.nombre}» y activaron su cuenta antes de su primer voto`
     + (malos.length ? `: ${malos.slice(0, 4).join(' · ')}` : ''));
}
{
  // Que el buscador busca: en la comisión del Ateneo, alguien de un vínculo
  // que su ámbito no incluye; en la asamblea, quien no activó nunca, y una
  // firma un minuto antes de la activación de su autor.
  const comision = COMICIOS.find(c => c.id === '5'), asamblea = COMICIOS.find(c => c.id === '1');
  const ateneo = CASAS.find(o => o.id === '1');
  const fuera = comision.censo.find(p => p.vinculo && !comision.ambito.vinculos.includes(p.vinculo));
  const autor = asamblea.pubs[0].firmante, activa = activadaEn(ateneo, autor);
  ok(!!fuera && /fuera del ámbito/.test(porQueNoPudo(comision, ateneo, fuera.nombre, AHORA) ?? '')
     && porQueNoPudo(asamblea, ateneo, 'Nadie Que Activara', AHORA) === 'no está en el censo de su casa'
     && porQueNoPudo({ ...asamblea, censo: [...asamblea.censo, { id: 9999, nombre: 'Nadie Que Activara', vinculo: '' }] }, ateneo, 'Nadie Que Activara', AHORA) === 'no activó su cuenta'
     && porQueNoPudo(asamblea, ateneo, autor, activa - 60_000) === 'activó su cuenta después'
     && porQueNoPudo(asamblea, ateneo, autor, activa + 60_000) === null,
     `y el buscador ve a quien su ámbito deja fuera (${fuera?.nombre}, de «${fuera?.vinculo}»), a quien no está o no activó, y la firma anterior a la activación`);
}

// Y cada paso, uno que la aplicación admitiría. Desplegar pide un rol del
// servicio ya firmado (`motivoSinDesplegar`): la Dirección, o un Técnico desde
// que la Dirección lo nombra, en cualquier casa. En el censo solo entra quien
// funda la casa o se da de alta; el código solo va a quien ya está
// (`motivoSinAlcance`), y un rol de confianza, a quien ya tiene el suyo
// (`motivoSinNombrar`).
console.log('\n— Y cada paso de la historia es uno que la aplicación admite —');
{
  const DIRECCION = 'Dirección de Zovilop';
  const tecnicoDesde = new Map();
  for (const casa of CASAS) for (const a of casa.actas) {
    const t = ACTAS.rol(a.accion);
    if (t?.rol === 'Técnico' && a.actor === DIRECCION && !(tecnicoDesde.get(t.quien) <= a.fechada)) tecnicoDesde.set(t.quien, a.fechada);
  }
  for (const casa of CASAS) {
    const crea = casa.actas.find(a => ACTAS.fundadora(a.accion));
    const fundador = crea && ACTAS.fundadora(crea.accion);
    const conRol = !!crea && (crea.actor === DIRECCION || tecnicoDesde.get(crea.actor) < crea.fechada);
    ok(conRol, `${casa.nombre}: la despliega ${crea?.actor}, ${crea?.actor === DIRECCION ? 'la Dirección'
       : tecnicoDesde.has(crea?.actor) ? `nombrado Técnico ${conRol ? 'antes' : 'después'}` : 'sin rol del servicio'}`);
    const conAlta = new Set(), conCodigo = new Set(), sinAlta = [], sinCodigo = [];
    for (const a of casa.actas) {
      if (ACTAS.alta(a.accion)) conAlta.add(a.actor);
      const emite = ACTAS.codigoPara(a.accion);
      if (emite && emite !== fundador && !conAlta.has(emite)) sinAlta.push(emite);
      if (emite) conCodigo.add(emite);
      const rol = ACTAS.rol(a.accion);
      if (rol && ['Gestor', 'Anfitrión', 'Técnico'].includes(rol.rol) && !conCodigo.has(rol.quien)) sinCodigo.push(rol.quien);
    }
    ninguno(sinAlta, `y cada uno de sus ${conCodigo.size} códigos va a quien ya se dio de alta o la fundó`, ': sin alta ');
    ninguno(sinCodigo, 'y cada nombramiento, a quien ya tenía su código', ': sin código ');
    ninguno(sinAltaNiFundacion(casa.censo.map(p => p.nombre), casa.actas), `y las ${casa.censo.length} personas de su censo entraron por su alta o fundándola`, ': no ');
  }
}

// El vínculo decide en qué comicios entra cada cual, y lo firma quien lo
// coteja: al emitir el código con lo declarado, al corregirlo y al desplegar la
// casa, con su fundador. El último cotejo o corrección dice el que guarda el
// censo; quien espera en la cola aún no tiene ninguno.
console.log('\n— Y cada vínculo del censo lo firma su cotejo —');
for (const casa of CASAS) {
  const firmado = vinculosFirmados(casa.actas);
  const cotejados = casa.censo.filter(p => p.vinculo);
  const sinActa = cotejados.filter(p => firmado.get(p.nombre) !== p.vinculo)
    .map(p => `${p.nombre} (${p.vinculo}${firmado.has(p.nombre) ? `; el acta dice ${firmado.get(p.nombre)}` : ''})`);
  const enCola = casa.censo.filter(p => !p.vinculo && firmado.has(p.nombre)).map(p => p.nombre);
  ok(cotejados.length > 0 && sinActa.length === 0 && enCola.length === 0,
     `${casa.nombre}: los ${cotejados.length} vínculos cotejados de su censo los firma su acta${sinActa.length ? `; sin ella ${sinActa.join(', ')}` : ''}`
     + `${enCola.length ? `; y en la cola, ya cotejados, ${enCola.join(', ')}` : ''}`);
  // Y el primer código de cada cual, en el mismo acto: mismo instante y misma
  // mano. Uno repetido, tras agotar los intentos, ya no coteja nada nuevo.
  const primeros = new Map();
  for (const a of casa.actas) {
    const n = ACTAS.codigoPara(a.accion);
    if (n && !primeros.has(n)) primeros.set(n, a);
  }
  const solos = [...primeros].filter(([n, a]) => !casa.actas.some(b => b.fechada === a.fechada && b.actor === a.actor
    && ACTAS.vinculo(b.accion)?.quien === n && b.accion.startsWith('Coteja'))).map(([n]) => n);
  ninguno(solos, 'y el primer código de cada cual va con el cotejo de lo declarado, en el mismo instante y de la misma mano', ': solo ');
}

// Un comicio nace con la configuración que da el marco (`configAlNacer`, la
// misma regla para el servicio y la siembra), para toda la organización y con
// su nombre: el de la convocatoria o, el primero de la casa, el del primer
// comicio. Lo que tenga de otro modo lo explica su registro, cifra a cifra.
console.log('\n— Y la configuración, el ámbito y el nombre de cada comicio son los de nacer, o los explica su registro —');
{
  const NACE = configAlNacer(MARCO_POR_DEFECTO);
  const CIFRAS = [
    ['votosPorParticipante', /^votos por participante de (\d+) a (\d+)$/],
    ['maxCaracteres', /^máximo de caracteres de (\d+) a (\d+)$/],
    ['umbralParticipacion', /^umbral de participación del (\d+) % al (\d+) %$/]
  ];
  for (const c of COMICIOS) {
    const nace = c.actas.find(a => a.fechada === c.convocado && (a.accion.startsWith('Despliega la casa') || a.accion.startsWith('Convoca el comicio «')));
    const primero = nace?.accion.startsWith('Despliega la casa');
    let nombre = primero ? NOMBRE_DEL_PRIMER_COMICIO : nace?.accion.match(/^Convoca el comicio «(.+)»$/)?.[1];
    const deNacer = nombre;
    const torcidos = [];
    for (const a of c.actas) {
      const r = a.accion.match(/^Renombra el comicio «(.+)» como «(.+)»$/);
      if (!r) continue;
      if (r[1] !== nombre) torcidos.push(`renombra «${r[1]}» cuando se llamaba «${nombre}»`);
      nombre = r[2];
    }
    ok(nombre === c.nombre && torcidos.length === 0,
       nombre !== c.nombre ? `«${c.nombre}»: nace «${deNacer}» y su registro lo deja en «${nombre}»`
         : `«${c.nombre}»: ${deNacer === c.nombre ? 'nace con ese nombre' : `nace «${deNacer}» y su registro lo renombra así`}`
           + `${torcidos.length ? `, pero ${torcidos.join('; ')}` : ''}`);
    const config = { ...NACE };
    const malas = [];
    for (const a of c.actas.filter(a => a.accion.startsWith('Actualiza la configuración del comicio'))) {
      const cambios = a.accion.match(/^Actualiza la configuración del comicio: (.+)$/)?.[1].split('; ') ?? [];
      if (!cambios.length) malas.push(`«${a.accion}», sin cifras`);
      for (const cambio of cambios) {
        const [clave, m] = CIFRAS.map(([k, re]) => [k, cambio.match(re)]).find(([, m]) => m) ?? [];
        if (!m) { malas.push(`«${cambio}», que no es ninguna cifra`); continue; }
        if (Number(m[1]) !== config[clave]) malas.push(`«${cambio}» cuando era ${config[clave]}`);
        config[clave] = Number(m[2]);
      }
    }
    const distintas = CIFRAS.map(([k]) => k).filter(k => config[k] !== c.config[k]);
    ok(distintas.length === 0 && malas.length === 0,
       `y su configuración (${c.config.votosPorParticipante} votos, ${c.config.maxCaracteres} caracteres, umbral del ${c.config.umbralParticipacion} %) `
       + `${CIFRAS.every(([k]) => c.config[k] === NACE[k]) ? 'es la de nacer' : 'la explica su registro'}`
       + `${distintas.length ? `: no cuadra ${distintas.join(', ')}` : ''}${malas.length ? `: ${malas.join('; ')}` : ''}`);
    // El ámbito, el de la última acta que lo declara, y todas antes de abrirse
    // la Publicación (`motivoSinDeclararAmbito`). Nace para toda la
    // organización: Configuración no deja escoger otro hasta entrar en el
    // comicio, y el primero de la casa no lleva acta que lo diga.
    const alNacer = 'Declara su ámbito: Toda la organización';
    const declara = c.actas.filter(a => a.tipo === 'ambito'), ambitos = [...(primero ? [alNacer] : []), ...declara.map(a => a.accion)];
    ok(ambitos[0] === alNacer && ambitos.at(-1).endsWith(`: ${describeAmbito(c.ambito)}`)
       && declara.every(a => a.fechada < frontera(c, FRONTERAS.indexOf('inicioPublicacion'))),
       `y nace para toda la organización${ambitos.length > 1 ? ', y su registro declara después el que tiene, antes de la Publicación' : ''}: ${ambitos.join('; ')}`);
    // El enunciado, el de la última acta que lo fija o lo retira, y todas antes
    // de abrirse la Publicación, como exige el servicio (`motivoSinEnunciar`):
    // después, las contribuciones ya le responden. Sin ninguna, no tiene.
    const enunciados = c.actas.filter(a => a.accion.startsWith('Fija el enunciado: «') || a.accion === 'Retira el enunciado');
    const enunciado = enunciados.at(-1)?.accion.match(/^Fija el enunciado: «(.+)»$/)?.[1] ?? '';
    const tardios = enunciados.filter(a => a.fechada >= frontera(c, FRONTERAS.indexOf('inicioPublicacion')));
    ok(enunciado === c.enunciado && tardios.length === 0,
       `${c.enunciado ? `y su enunciado, «${c.enunciado}», lo fija su registro antes de la Publicación` : 'y no tiene enunciado, ni su registro lo fija'}`
       + `${enunciado !== c.enunciado ? `: el registro deja «${enunciado}»` : ''}${tardios.length ? `, pero ${tardios.length} con la Publicación abierta` : ''}`);
  }
}

console.log('\n— Y los avisos de cada casa los firma su Anfitrión, sobre sus comicios y a su tiempo —');
{
  // Lo que el servicio exige al publicarlos (`motivoSinAvisar`): los firma
  // quien administra la casa, con su cuenta ya activada; el cuerpo, como el de
  // un mensaje; el comicio del que tratan es de la casa y ya existía; y la
  // respuesta a unos Referentes llega con su clasificación publicada. Van en
  // el orden de sus horas, y sin la hora real de escritura, que solo lleva lo
  // escrito en la DEMO: lo sembrado es la historia de la casa.
  const avisos = SEMBRADAS.flatMap(o => o.avisos.map(a => ({ ...a, casa: o })));
  ok(avisos.length === 5 && SEMBRADAS.every(o => o.avisos.every((a, i) => i === 0 || o.avisos[i - 1].enviado < a.enviado)),
     `${avisos.length} avisos sembrados, cada casa los suyos en el orden de sus horas`);
  const torcidos = [];
  for (const a of avisos) {
    const anfitrion = a.casa.miembros.find(m => estaInscrito(m) && m.rol === 'Anfitrión');
    const activada = a.casa.registro.find(x => x.firma === a.firma && x.tipo === 'activacion');
    const comicio = a.comicio === null ? null : D.COMICIOS[a.comicio];
    if (anfitrion?.nombre !== a.firma) torcidos.push(`${a.id}: lo firma ${a.firma}, y su Anfitrión es ${anfitrion?.nombre}`);
    if (!activada || activada.fechada > a.enviado) torcidos.push(`${a.id}: ${a.firma} aún no había activado su cuenta`);
    if (!esUnCuerpo(a.cuerpo)) torcidos.push(`${a.id}: su cuerpo no es el de un mensaje`);
    if ('escrita' in a) torcidos.push(`${a.id}: lleva la hora real de lo escrito en la DEMO`);
    if (comicio && (comicio.casa !== a.casa.id || comicio.convocado > a.enviado)) torcidos.push(`${a.id}: trata de «${comicio.nombre}», que no era de la casa`);
    if (a.referentes && (!comicio || a.enviado < frontera(comicio, FRONTERAS.indexOf('finVotacion')) || !comicio.contribuciones.length)) {
      torcidos.push(`${a.id}: responde a unos Referentes que aún no se habían publicado`);
    }
  }
  ninguno(torcidos, 'y cada uno lo publicó su Anfitrión con la cuenta activada, sobre un comicio de su casa ya convocado, '
    + `y la respuesta a los Referentes de «${D.COMICIOS['4'].nombre}», tras su clasificación`, ': ', '; ');
}

console.log('\n— Y el correo sembrado se pudo escribir, y es la historia de la casa —');
{
  // Lo que exige el servicio al enviar (`motivoSinDestino`), con lo que la casa
  // sabía a esa hora: quien escribe es de la casa con la cuenta activada, o
  // del personal del servicio; cada parte va guardada como lo que era
  // (`comoParte`); el canal es el grupo de una de las dos; el cuerpo, el de un
  // mensaje; y una respuesta contesta a lo que su autor recibió de esa persona,
  // antes. Y quien habla de la clave de alta lo hace con un Registro de su casa
  // abierto: fuera de él, nadie podría usarla. Cada casa lo guarda como el
  // servicio, lo último primero, y sin la hora real de escritura, por lo que el
  // buzón lo da por leído. Y la última de sus horas ya ha pasado.
  const correo = SEMBRADAS.flatMap(o => o.correo.map(m => ({ ...m, casa: o })));
  ok(correo.length === 5 && SEMBRADAS.every(o => o.correo.every((m, i) => i === 0 || o.correo[i - 1].enviado > m.enviado)),
     `${correo.length} mensajes sembrados, cada casa los suyos, lo último primero`);
  const torcidos = [];
  for (const m of correo) {
    const de = nombreDeLaParte(m.de), para = nombreDeLaParte(m.para), casa = m.casa;
    const antes = (t) => t < m.enviado;
    const tecnico = (nombre) => SEMBRADAS.some(o => o.registro.some(x => x.tipo === 'cargo' && x.sujeto === nombre && x.rol === 'Técnico' && antes(x.fechada)));
    const delServicio = (nombre) => nombre === DIRECCION_SERVICIO || tecnico(nombre);
    const enLaCasa = (nombre) => casa.miembros.find(x => estaInscrito(x) && x.nombre === nombre);
    const puesto = (nombre) => nombre === DIRECCION_SERVICIO ? 'Propietario' : tecnico(nombre) ? 'Técnico' : enLaCasa(nombre)?.rol;
    const activada = (nombre) => casa.registro.some(x => x.firma === nombre && x.tipo === 'activacion' && antes(x.fechada));
    const rolDestino = enLaCasa(para)?.rol;
    const motivo = motivoSinDestino(para, de, puesto(de) ?? null, {
      deMiCasa: !!enLaCasa(de), destinoEnLaCasa: !!enLaCasa(para), destinoDelServicio: delServicio(para), cotejado: activada(de),
      destinoCoteja: rolDestino === 'Gestor' || rolDestino === 'Anfitrión', destinoParticipa: rolDestino === 'Participante',
      leEscribio: correo.some(x => x.casa === casa && nombreDeLaParte(x.de) === para && nombreDeLaParte(x.para) === de && antes(x.enviado))
    });
    if (motivo) torcidos.push(`${m.id}: el servicio no lo habría admitido (${motivo})`);
    if (!delServicio(de) && !activada(de)) torcidos.push(`${m.id}: ${de} aún no había activado su cuenta`);
    if (esDelPersonal(m.de) !== delServicio(de) || esDelPersonal(m.para) !== delServicio(para)) torcidos.push(`${m.id}: sus partes no van como lo que eran`);
    if (![puesto(de), puesto(para)].some(r => r && GRUPO_DEL_ROL[r] === m.grupo)) torcidos.push(`${m.id}: va por «${m.grupo}», que no es de ninguna de sus partes`);
    if (!esUnCuerpo(m.cuerpo)) torcidos.push(`${m.id}: su cuerpo no es el de un mensaje`);
    if ('escrita' in m) torcidos.push(`${m.id}: lleva la hora real de lo escrito en la DEMO`);
    if (/clave de alta/.test(m.cuerpo) && !COMICIOS.some(c => c.casa === casa.id && dentro(m.enviado, c, 0, 1))) {
      torcidos.push(`${m.id}: habla de la clave de alta sin ningún Registro abierto en su casa`);
    }
    if (m.respondeA !== undefined && !correo.some(x => x.id === m.respondeA && x.casa === casa && nombreDeLaParte(x.de) === para
      && nombreDeLaParte(x.para) === de && antes(x.enviado))) torcidos.push(`${m.id}: contesta a algo que ${de} no había recibido de ${para}`);
    if (correo.filter(x => x.casa === casa && x.id === m.id).length > 1) torcidos.push(`${m.id}: su identificador se repite`);
  }
  ninguno(torcidos, 'y cada uno lo habría admitido el servicio, entre dos partes que lo eran, por el canal de una de ellas, y cada respuesta, a lo que se recibió antes', ': ', '; ');
  ok(correo.every(m => m.enviado < AHORA),
     'y su historia ya ha pasado: lo que se escriba en la DEMO irá después');
}

// Que cada voto cumpla las reglas de la sala (de quién, sobre qué pareja, sin
// repetirla y dentro del techo) lo dicen los documentos de los dos comicios,
// que audita la unitaria `verificar`; y que cada fila lleve los campos de su
// acto y ninguno más, la recarga que prueba `fachada`, que, si no, descartaría
// el estado. Aquí, lo que no sale en ningún documento.
console.log('\n— Los dos libros sembrados son libros que se pudieron votar —');
for (const [casa, libro, c] of LIBROS) {
  const gastadas = Object.values(libro.extracciones);
  ok(c.libro === libro.filas && c.extracciones === libro.extracciones && D.CASAS[c.casa].nombre === casa
     && gastadas.length === new Set(libro.filas.map(l => l.votante)).size && gastadas.every(n => Number.isInteger(n) && n >= 3),
     `${casa}: su libro sembrado es el de su comicio, con las ${gastadas.reduce((s, n) => s + n, 0)} extracciones que gastaron sus ${gastadas.length} votantes, cada uno de su flujo`);
}
ok(COMICIOS.filter(c => !LIBROS.some(l => l[2] === c)).every(c => c.libro.length === 0 && Object.keys(c.extracciones).length === 0),
   'y los demás comicios nacen sin libro ni extracciones');
const tardanzas = [];   // lo que tardó cada voto sembrado desde su emparejamiento
for (const [casa, { filas }, { pubs }] of LIBROS) {
  // La Votación de la asamblea sigue abierta, y la de Puente Verde ya cerró.
  ninguno(filas.filter(l => l.fechada > AHORA).slice(0, 3).map(l => l.n), `${casa}: sus ${filas.length} filas son de antes de ahora`, '; no la ');
  const apariciones = contarApariciones(filas);
  ninguno(pubs.filter(p => !apariciones.get(p.id)).map(p => p.id), 'y ninguna contribución se quedó sin salir', ': ');
  const sirvio = new Map(filas.filter(l => l.tipo === 'emparejamiento').map(l => [l.duelo, l.fechada]));
  tardanzas.push(...filas.filter(l => l.tipo === 'voto').map(v => v.fechada - sirvio.get(v.duelo)));
}

// El generador escribe cada fila cuando le toca, también si las sentadas se
// pisan (las de `puenteVerdeAEscala`, que audita la unitaria del verificador,
// se pisan). En las casas sembradas no se pisan: cada votante se sienta solo
// (en el Ateneo, hasta veintiún minutos, con sesenta de hueco), como en una
// casa pequeña.
console.log('\n— Y las sentadas de quienes votan no se pisan —');
for (const [casa, { filas }] of LIBROS) {
  // Cada votante se sienta una vez, de su primera fila a la última.
  const sentadas = new Map();
  for (const { votante, fechada } of filas) {
    const r = sentadas.get(votante) || { min: Infinity, max: -Infinity };
    sentadas.set(votante, { min: Math.min(r.min, fechada), max: Math.max(r.max, fechada) });
  }
  const enOrden = [...sentadas.entries()].sort((a, b) => a[1].min - b[1].min);
  const masLarga = Math.max(...enOrden.map(([, r]) => r.max - r.min)) / 60000;
  ninguno(enOrden.filter(([, r], i) => i > 0 && r.min < enOrden[i - 1][1].max).map(([quien]) => quien),
          `${casa}: ninguna de las ${enOrden.length} sentadas empieza antes de que acabe la anterior (la más larga, ${masLarga.toFixed(0)} min)`);
}

// El reparto entero: treinta segundos clavados en todas las filas cumplirían la
// espera sin parecerse a un libro real.
console.log('\n— Y las tardanzas sembradas se parecen a las de unas personas —');
{
  const seg = tardanzas.map(ms => ms / 1000);
  const distintas = new Set(seg).size;
  const lentas = seg.filter(x => x >= 60).length;

  ok(Math.min(...seg) >= 30, `la más rápida de las ${seg.length} tarda ${Math.min(...seg)} s`);
  ok(distintas >= 50, `y hay ${distintas} tardanzas distintas, no un valor repetido`);
  ok(lentas > 0 && lentas < seg.length / 4,
     `y ${lentas} se lo piensan un minuto o más, que son las menos (${(100 * lentas / seg.length).toFixed(0)} %)`);
  ok(Math.max(...seg) <= 180,
     `sin que ninguna llegue a tres minutos: la más lenta, ${Math.max(...seg)} s`);
}

// La siembra se ancla al día en que se abre la DEMO (`fechaSembrada`), y de él
// solo dependen sus fechas. Lo demás es igual cualquier día: la sal y la hoja
// de cada contribución, la lista congelada que sale de ellas, el número de
// cada una y cada fila de los libros, con quién juzgó qué y quién ganó. Las
// semillas se dejaron escritas para eso (`SEMILLAS`), y los manuales y las
// comprobaciones cuentan con ello. Se carga otra siembra, con el reloj medio
// año y un día más tarde, y se compara con esta sin sus fechas.
console.log('\n— La siembra es la misma cualquier día: solo se mueven sus fechas —');
{
  const reloj = Date.now;
  Date.now = () => reloj() + 184 * 86_400_000;
  let otra;
  try { otra = await import('../src/services/datos-demo.ts?otro-dia'); } finally { Date.now = reloj; }
  ok(otra.fechaSembrada(0) !== D.fechaSembrada(0), `la otra siembra se ancla al ${otra.fechaSembrada(0)}, y esta al ${D.fechaSembrada(0)}`);
  const sinFechas = (filas) => filas.map(({ firmada, fechada, ...resto }) => JSON.stringify(resto));
  const distintas = (de) => Object.values(D.COMICIOS).reduce((cuenta, c) => {
    const aqui = sinFechas(de(c)), alli = sinFechas(de(otra.COMICIOS[c.id]));
    return cuenta + Math.max(aqui.length, alli.length) - aqui.filter((f, k) => f === alli[k]).length;
  }, 0);
  const cuantas = (de) => COMICIOS.reduce((n, c) => n + de(c).length, 0);
  ok(distintas(c => c.contribuciones) === 0,
     `las ${cuantas(c => c.contribuciones)} contribuciones sembradas, con la misma sal y la misma hoja (${distintas(c => c.contribuciones)} distintas)`);
  // Lo que gastó cada votante de su flujo, que no está en las filas.
  const gastos = Object.values(D.COMICIOS).flatMap(({ id, extracciones }) => Object.entries(extracciones).map(([n, gasto]) => [id, n, gasto]));
  ninguno(gastos.filter(([id, n, gasto]) => otra.COMICIOS[id].extracciones[n] !== gasto).map(([id, n]) => `el ${n} del comicio ${id}`),
          `cada uno de los ${gastos.length} votantes gastó lo mismo de su flujo`, ': no ');
  ok(distintas(c => c.libro) === 0,
     `y las ${cuantas(c => c.libro)} filas de los libros, con el mismo votante, el mismo duelo y el mismo ganador (${distintas(c => c.libro)} distintas)`);
}

// Lo que la documentación dice del escenario: quien está en dos casas; lo que
// hay en cada comicio de la tabla de las fases, en `funcionamiento.md`, que es
// lo que encuentra quien entra por esa fase, y cuántas casas y comicios son, en
// los manuales que lo cuentan.
console.log('\n— Y lo que la documentación dice del escenario —');
{
  const censados = Object.values(CENSOS).flat().map(p => p.nombre), personas = new Set(censados).size;
  ok(personas > 0 && personas < censados.length,
     `hay quien está censado en más de una casa, como dice la cabecera: ${personas} personas en ${censados.length} filas de censo`);

  const leer = (f) => readFileSync(new URL(f, import.meta.url), 'utf8').replace(/\s+/g, ' '), funcionamiento = leer('../funcionamiento.md');
  for (const [cual, [, libro, { pubs }]] of [['en curso', LIBROS[0]], ['concluido', LIBROS[1]]]) {
    const votos = libro.filas.filter(l => l.tipo === 'voto').length;
    const [, dichas, dichos] = funcionamiento.match(new RegExp(`comicio ${cual}: (\\d+) contribuciones, (\\d+) votos`)) ?? [];
    ok(Number(dichas) === pubs.length && Number(dichos) === votos,
       `y el renglón del comicio ${cual} promete lo que hay: ${pubs.length} contribuciones y ${votos} votos (dice ${dichas ?? 'ninguna'} y ${dichos ?? 'ninguno'})`);
  }
  const firmadas = COMICIOS.find(c => c.id === '2').pubs.length;
  ok(funcionamiento.includes(`sala de publicación abierta, ${firmadas} contribuciones firmadas`), `y el de la sala de publicación, sus ${firmadas} contribuciones firmadas`);

  // Y desde cuándo vota el Ateneo, y hasta cuándo, contado en días.
  const { calendario } = COMICIOS.find(c => c.id === '1'), [abre, cierra] = FRONTERAS.slice(3).map(f => fechaDelLimite(calendario, f));
  const hace = enCifras(funcionamiento.match(/la Votación del Ateneo se abrió hace ([a-zá-úñ]+) días y se cerrará pasado mañana/)?.[1]);
  ok(hace !== undefined && abre === D.fechaSembrada(-hace) && cierra === D.fechaSembrada(2),
     `y la Votación del Ateneo, del ${abre} al ${cierra}, se abrió hace los días que dice (${hace ?? 'no los dice'}) y se cierra pasado mañana`);

  for (const manual of ['participante', 'anfitrion', 'tecnico']) {
    const [, casas, comicios] = leer(`../manuales/${manual}.md`).match(/([a-zá-ú]+) (?:casas|organizaciones) y ([a-zá-ú]+) comicios/i) ?? [];
    ok(enCifras(casas) === SEMBRADAS.length && enCifras(comicios) === COMICIOS.length,
       `y \`${manual}.md\` cuenta las ${SEMBRADAS.length} casas y los ${COMICIOS.length} comicios (dice ${casas ?? 'ninguna'} y ${comicios ?? 'ninguno'})`);
  }
}

fin();
