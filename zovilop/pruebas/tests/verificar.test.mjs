// El verificador de los documentos (`herramientas/verificar.mjs`), usado como
// lo usaría cualquiera: con los cinco documentos de la DEMO en una carpeta y
// con el nombre con que se descargan. Los de un comicio concluido, los de uno
// con un olvido en plena Votación y votos después, los de uno a la escala del
// diseño, y los mismos tocados, uno a uno, como los tocaría quien quisiera colar
// algo. Y con los comprobantes que se lleva de su dispositivo quien votó en él
// (`--comprobantes`), también tocados.
//
// El verificador no importa nada de la aplicación, a propósito: con sus
// funciones, la compararía consigo misma. Esta prueba sí, para fabricar los
// documentos con la fachada de verdad, cargada como en `fachada.test.mjs`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargar, cargarLaFachada, diasHastaElCierre } from './arnes.mjs';
import { comprobantesDe, ficheroDeComprobantes } from '../../src/services/comprobantes.ts';
import { puenteVerdeAEscala } from '../../src/services/datos-demo.ts';
import { limiteDe } from '../../src/services/calendario.ts';
import { parPublicado } from '../../src/services/nucleo.ts';
import { actaDelMarco } from '../../src/services/actas.ts';
import { ACTA_ANULADA, MARCO_POR_DEFECTO, NOMBRE_TACHADO_EN_EL_LIBRO, cambiosDelMarco } from '../../src/services/reglas.ts';
import { enUnaLinea } from '../../src/services/texto.ts';
import { leerLibro, nombresDelCenso, olvidosDelRegistro } from '../../src/components/transparencia/libro-publicado.ts';
import { hojasQueNoSalen, leerLista } from '../../src/components/transparencia/lista-publicada.ts';
import { cotejarReferentes, leerReferentes } from '../../src/components/transparencia/referentes-publicados.ts';

const VERIFICADOR = fileURLToPath(new URL('../../herramientas/verificar.mjs', import.meta.url));
// El Node con que se ejecuta el verificador: el de la prueba o, con
// `ZOVILOP_NODE_DEL_VERIFICADOR`, otro. Así se prueba con el más antiguo que
// admite (su cabecera), que no sabe cargar los módulos de la aplicación con que
// esta prueba fabrica los documentos.
const NODE_DEL_VERIFICADOR = process.env.ZOVILOP_NODE_DEL_VERIFICADOR || process.execPath;
const { fachada: nueva } = await cargarLaFachada();
const sha256 = (texto) => createHash('sha256').update(texto, 'utf8').digest('hex');

// Una fachada nueva, sin almacén. Con `reloj`, la hora que lee al latir, en vez
// de la real: su `Date.now`.
const fachada = (reloj = null) =>
  nueva({ globales: reloj ? { Date: class extends Date { static now() { return reloj(); } } } : {} }).s;
// Con el Anfitrión en el comicio sembrado en esa fase, y hasta su cierre.
const enLaFase = (fase, reloj) => { const s = fachada(reloj), id = s.comicioEnFase(fase); assert.equal(s.entrarConRol('Anfitrión', id), true); return { s, id }; };
const concluir = (s) => { s.viajarDias(diasHastaElCierre(s)); s.alDia(); assert.equal(s.fase(), 'Clasificación'); };

// Los cinco documentos de Transparencia, cada uno con su fichero de descarga,
// como los sirve el servicio (`sellado`).
const DOCUMENTOS = ['participantes', 'contribuciones', 'comparaciones', 'referentes', 'administracion'];
const documentosDe = (s) => Object.fromEntries(DOCUMENTOS.map((d) => [d, { fichero: s.sellado(d).fichero, texto: s.sellado(d).csv }]));

// El verificador, con esos argumentos. Con `ZOVILOP_NODE_DEL_VERIFICADOR`, en
// un proceso de ese Node, como en GitHub; sin ella, aquí mismo, en un contexto
// nuevo cada vez: abrir un Node por caso alargaría la prueba más lenta de las
// unitarias sin mirar nada más.
const orden = (...args) => {
  if (process.env.ZOVILOP_NODE_DEL_VERIFICADOR) return spawnSync(NODE_DEL_VERIFICADOR, [VERIFICADOR, ...args], { encoding: 'utf8' });
  const dicho = { log: '', error: '' }, decir = (donde) => (texto) => { dicho[donde] += `${texto}\n`; }, SALE = Symbol('sale');
  const suyo = { argv: ['node', VERIFICADOR, ...args], versions: process.versions, exitCode: 0, exit(codigo) { suyo.exitCode = codigo; throw SALE; } };
  try {
    cargar('herramientas/verificar.mjs', process.getBuiltinModule, { process: suyo, console: { log: decir('log'), error: decir('error') }, TextDecoder });
  } catch (e) { if (e !== SALE) throw e; }
  return { status: suyo.exitCode, stdout: dicho.log, stderr: dicho.error };
};
// Una carpeta nueva con los documentos, como se descargan: con `tocar`, el texto
// que sustituye al de uno (o `null`, que lo quita).
const carpetas = [];
process.on('exit', () => { for (const c of carpetas) rmSync(c, { recursive: true, force: true }); });
function carpetaCon(documentos = {}, tocar = {}) {
  const carpeta = mkdtempSync(join(tmpdir(), 'zovilop-verificar-'));
  carpetas.push(carpeta);
  for (const [d, { fichero, texto }] of Object.entries(documentos)) {
    const escrito = Object.hasOwn(tocar, d) ? tocar[d] : texto;
    if (escrito !== null) writeFileSync(join(carpeta, fichero), escrito);
  }
  return carpeta;
}
// El informe de esos documentos (`--json`), con lo que `opciones` añade a la
// orden: su código de salida, las comprobaciones que fallan, avisan o no se
// hacen, como «grupo: regla», y `de`, que da una por su regla. Cada informe pasa
// además por la criba de sus cuentas: ni un plural pegado a un 1 ni una cifra o
// un hueco que no se hayan leído.
const MAL_CONTADO = /(?<![\d.,:–-])1 (?!(?:vs|es)\b)[a-záéíóúñü]+s\b|\b(?:las|los|son|van|salen|faltan|fallan) 1(?!\d|[.,:]\d)|\b(?:NaN|undefined|null)\b/;
function verificar(documentos, { tocar = {}, opciones = [], comprobantes = null } = {}) {
  const carpeta = carpetaCon(documentos, tocar);
  // Los comprobantes, junto a los documentos, como se descargan.
  if (comprobantes) {
    writeFileSync(join(carpeta, comprobantes.nombre), comprobantes.contenido);
    opciones = [...opciones, '--comprobantes', join(carpeta, comprobantes.nombre)];
  }
  const { status, stdout } = orden(carpeta, '--json', ...opciones), informe = JSON.parse(stdout);
  for (const texto of [...informe.avisos, ...informe.comprobaciones.map((c) => c.detalle)]) assert.doesNotMatch(texto, MAL_CONTADO);
  const con = (estado) => informe.comprobaciones.filter((c) => c.estado === estado).map((c) => `${c.grupo}: ${c.regla}`);
  return { salida: status, informe, fallan: con('falla'), avisos: con('aviso'), sinComprobar: con('sin comprobar'),
    de: (regla) => informe.comprobaciones.find((c) => c.regla === regla || `${c.grupo}: ${c.regla}` === regla) };
}

// El comicio en Votación de la siembra, concluido.
const concluido = (() => {
  const { s } = enLaFase('Votación');
  concluir(s);
  return { documentos: documentosDe(s), hashes: [s.sellado('comparaciones').huella, s.sellado('administracion').huella] };
})();

// El que la siembra deja concluido, «Prioridades del barrio», de Puente Verde:
// el del recorrido de la guía de auditoría. Su configuración bajó el máximo
// de caracteres a 400 antes de la Publicación.
const deClasificacion = documentosDe(enLaFase('Clasificación').s);

// El duelo abierto de quien está en la sesión, servido 31 segundos antes: así
// se vota sin esperar los treinta, como en las comprobaciones del navegador
// (`ATRASAR_DUELO`, de `comun.mjs`).
function atrasarElDuelo(s, id) {
  const libro = s.comicio(id).libro, yo = s.miNombre();
  const cerrados = new Set(libro.filter((l) => l.tipo === 'voto').map((l) => l.duelo));
  const abierto = (l) => l.votante === yo && l.tipo === 'emparejamiento' && !cerrados.has(l.duelo);
  s.enComicio(id, (c) => ({ ...c, libro: libro.map((l) => !abierto(l) ? l
    : l.escrita !== undefined ? { ...l, escrita: l.escrita - 31_000 } : { ...l, fechada: l.fechada - 31_000 }) }));
}

// Vota una vez cada cuenta que puede, primero quien se diga y después por orden
// de nombre, hasta reunir `tope` votos. Da cuántos ha admitido el servicio.
function votanUnaVez(s, id, tope = Infinity, primero = []) {
  const cuentas = s.cuentasDe(s.casaActiva());
  let votos = 0;
  for (const n of [...primero, ...s._censoNumerado().map((u) => u.nombre).sort()]) {
    if (votos >= tope) break;
    if (cuentas[n]?.estado !== 'VERIFICADA') continue;
    s._sesion.update((z) => ({ ...z, nombre: n, puesto: 'Participante' }));
    const par = s.proponerComparacion();
    if (!par) continue;
    atrasarElDuelo(s, id);
    if (s.votar(par[0].id, par[1].id) === 'ok') votos++;
  }
  return votos;
}

// La Coral, llevada de su Publicación a la Votación recién abierta. Un salto
// solo un día más corto que el del cierre, dado minutos antes de esa hora,
// la dejaría a esos minutos de él, y no cabrían los votos.
function coralEnVotacion() {
  const { s, id } = enLaFase('Publicación');
  s.viajarDias(diasHastaElCierre(s) - 6);
  s.alDia();
  assert.equal(s.fase(), 'Votación');
  return { s, id };
}

// El comicio en Votación de la siembra, con el último duelo que la sala sirve:
// a treinta y un segundos del cierre, que nadie llega a votar. Con el reloj de
// la fachada fingido, que corre hasta allí como correría en la página, y
// después hasta el cierre.
const conElUltimoDuelo = (() => {
  let ahora = Date.now();
  const { s, id } = enLaFase('Votación', () => ahora);
  const cierre = limiteDe(s.calendario(), 'finVotacion');
  ahora = cierre - 31_000;
  s.latir();
  const cuentas = s.cuentasDe(s.casaActiva());
  const servido = s._censoNumerado().map((u) => u.nombre).sort().find((n) => {
    if (cuentas[n]?.estado !== 'VERIFICADA') return false;
    s._sesion.update((z) => ({ ...z, nombre: n, puesto: 'Participante' }));
    const antes = s.comicio(id).libro.length;
    return !!s.proponerComparacion() && s.comicio(id).libro.length === antes + 1;
  });
  assert.ok(servido, 'a alguien se le sirve un duelo a treinta y un segundos del cierre');
  assert.equal(s.comicio(id).libro.at(-1).fechada, cierre - 31_000, 'y su fila lleva esa hora');
  ahora = cierre + 1000;
  s.latir();
  assert.equal(s.entrarConRol('Anfitrión', id), true);
  assert.equal(s.fase(), 'Clasificación');
  return documentosDe(s);
})();

// La sesión de alguien que participa en un comicio.
const participa = (s, nombre, id) => s._sesion.set({ nombre, puesto: 'Participante', comicio: id, modoParticipacion: false });

// Los comprobantes de quien mira, en su fichero, como los descarga su sala
// (`MisComprobantesComponent`).
const comprobantesDeLaSesion = (s) => comprobantesDe(
  { comicio: s.nombreDelComicio(), casa: s.nombreDeLaCasa(), persona: s.miNombre() },
  { acuse: s.miAcuse(), justificantes: s.misJustificantes(), testigo: s.miTestigo(), hoja: s.miHojaFirmada(), registro: s.miTestigoDelRegistro() });

// El comicio en Votación de la siembra, con dos votos más de alguien que firmó
// una contribución, en este dispositivo y sin salir de él hasta el cierre. Se
// lleva:
//   - su acuse, sus justificantes y su testigo del cierre;
//   - la hoja de lo que firmó, como la guardó su dispositivo al firmar (la
//     siembra no firma en ninguno);
//   - su testigo del registro, que anotó al concluir.
// Con la fachada, para tocar después lo que el servicio guarda.
const conComprobantes = (() => {
  const { s, id } = enLaFase('Votación');
  const cuentas = s.cuentasDe(s.casaActiva());
  const firmadas = s.comicio(id).contribuciones.filter((p) => p.estado === 'vigente' && cuentas[p.firmante]?.estado === 'VERIFICADA');
  for (const p of firmadas) {
    s._sesion.update((z) => ({ ...z, nombre: p.firmante, puesto: 'Participante' }));
    let votos = 0;
    for (let k = 0; k < 2; k++) {
      const par = s.proponerComparacion();
      if (!par) break;
      atrasarElDuelo(s, id);
      if (s.votar(par[1].id, par[0].id) === 'ok') votos++;
    }
    if (votos < 2) continue;
    s.aparte.hojas.set([{ de: p.firmante, comicio: id, hoja: p.hoja, sal: p.sal, texto: p.texto }]);
    concluir(s);
    const comprobantes = comprobantesDeLaSesion(s);
    // Y la lista congelada, como se descargaba mientras se votaba.
    const congelada = { fichero: s.ficheroDeLaListaCongelada(), texto: s.listaCongeladaCSV() };
    return { documentos: documentosDe(s), comprobantes, fichero: ficheroDeComprobantes(comprobantes), congelada, servicio: s };
  }
  assert.fail('nadie que firmara pudo votar dos veces');
})();

// La Coral, en Publicación con tres contribuciones: abierta la Votación, su
// techo es 1, lo que le cabe a quien firma (su contribución no entra en su
// sorteo). Votan unos pocos, y una firmante se olvida antes del cierre: con dos
// vigentes, el techo baja a 0, y la cabecera lo dice desde el acta de su
// olvido.
const conBaja = (() => {
  const { s, id } = coralEnVotacion();
  assert.equal(s.limiteEfectivo(), 1, 'con tres vigentes, quien firma solo tiene un duelo posible');
  const votos = votanUnaVez(s, id);
  assert.ok(votos >= 2, `votan ${votos}`);
  const previa = s._sesion();
  const firmantes = s.comicio(id).contribuciones.filter((p) => p.estado === 'vigente').map((p) => p.firmante);
  assert.ok(firmantes.find((v) => { s._sesion.set({ ...previa, nombre: v, puesto: 'Participante' }); return s.ejercerElOlvido() === 'ok'; }), 'una firmante se olvida');
  assert.equal(s.entrarConRol('Anfitrión', id), true);
  assert.equal(s.limiteEfectivo(), 0, 'con dos vigentes, ninguno');
  // El acta del olvido: la última del registro.
  const acta = s.registro().length;
  concluir(s);
  return { documentos: documentosDe(s), acta };
})();

// Las filas de un documento, celda a celda, como van escritas; y el documento
// rehecho con ellas.
const lineas = (texto) => texto.split('\n');
const celdas = (linea) => [...linea.matchAll(/"((?:[^"]|"")*)"/g)].map((m) => m[1].replace(/""/g, '"'));
const linea = (cs) => cs.map((c) => `"${c.replace(/"/g, '""')}"`).join(',');

// El libro con sus filas cambiadas (`cambiar`, sobre las celdas de cada una).
// Su cadena queda rota o, con `encadenar`, rehecha desde la huella de la lista
// (la hoja de cada fila y su eslabón), como la reharía quien supiera lo que
// hace. Una fila anulada, sin sal, conserva su hoja.
function conLasFilas(libro, cambiar, { encadenar = true } = {}) {
  const ls = lineas(libro);
  const delLibro = ls.findIndex((l) => l.startsWith('"ID"'));
  const filas = ls.slice(delLibro + 1).map(celdas);
  cambiar(filas);
  if (encadenar) {
    let anterior = /huella de la lista congelada, que entra en cada extracción: ([0-9a-f]{64})/.exec(libro)[1];
    for (const f of filas) {
      if (f[6] !== '') f[7] = sha256(`${f[6]}:${linea([f[3], f[5]])}`);
      anterior = f[8] = sha256(`${anterior}:${linea([f[1], f[2], f[4], f[7]])}`);
    }
  }
  return [...ls.slice(0, delLibro + 1), ...filas.map(linea)].join('\n');
}

// El libro con un voto del revés, el primero.
const conUnVotoDelReves = (libro, { encadenar = false } = {}) => conLasFilas(libro, (filas) => {
  const voto = filas.findIndex((f) => f[3].startsWith('Gana '));
  const duelo = filas.find((f) => f[5] === filas[voto][5] && f[3].includes(' vs. '));
  const [a, b] = duelo[3].split(' vs. ');
  filas[voto][3] = `Gana ${filas[voto][3] === `Gana ${a}` ? b : a}`;
}, { encadenar });

// La hoja que da un acta, con su sal y sus celdas.
const hojaDelActa = (a) => sha256(`${a[5]}:${linea(a.slice(1, 5))}`);
// El registro con sus actas cambiadas (`cambiar`, sobre las celdas de cada
// una), rehecho como lo rehará quien sepa lo que hace: cada hoja desde su sal,
// salvo la de un acta que cita un olvido, que conserva la suya; su cadena, y los
// dos sellos que cita el libro. Devuelve los dos documentos.
function conLasActas({ comparaciones, administracion }, cambiar) {
  const ls = lineas(administracion.texto), actas = ls.slice(1).map(celdas);
  cambiar(actas);
  const citadas = new Set(actas.flatMap((a) => [...a[4].matchAll(/el acta (\d+) \(queda con la huella/g)].map((m) => m[1])));
  let anterior = '';
  for (const a of actas) {
    if (!citadas.has(a[0])) a[6] = hojaDelActa(a);
    anterior = a[7] = sha256(`${anterior}:${a[6]}`);
  }
  const sellos = /(llevaba ([\d.]+) actas? al (?:abrirse la Votación|cerrarse la votación); el eslabón de la última era )[0-9a-f]{64}/g;
  return { comparaciones: comparaciones.texto.replace(sellos, (_, antes, n) => antes + actas[Number(n.replace(/\./g, '')) - 1][7]),
    administracion: [ls[0], ...actas.map(linea)].join('\n') };
}
// La hoja de una fila de Contribuciones, rehecha desde su sal, el nombre que da
// el censo a su firma y su texto.
const hojaDe = ([, texto, firma, sal], { participantes }) =>
  sha256(`${sal}:${linea([lineas(participantes.texto).map(celdas).find((p) => p[0] === firma)[1], texto])}`);
// Contribuciones con el texto de la primera fila que cumpla `cual` cambiado, y
// su hoja al día, como la rehará quien sepa lo que hace.
function conElTexto(documentos, cambiar, cual = () => true) {
  const ls = lineas(documentos.contribuciones.texto), i = ls.findIndex((l, k) => k > 0 && cual(celdas(l)[1])), f = celdas(ls[i]);
  f[1] = cambiar(f[1]);
  f[4] = hojaDe(f, documentos);
  return [...ls.slice(0, i), linea(f), ...ls.slice(i + 1)].join('\n');
}
// Un olvido más en el registro, de quien solo había creado su cuenta, que cita
// lo que se diga con la cita de su alta.
function conOtroOlvido(actas, cuando, citas) {
  const n = actas.length + 1, alta = [String(n), ...cuando, 'Identidad olvidada', 'Crea su cuenta de Participante', 'ca5a'.padEnd(32, '0'), 'e'.repeat(64), ''];
  actas.push(alta, [String(n + 1), ...cuando, 'Identidad olvidada',
    `Ejerce el derecho al olvido; cambia ${citas(`el acta ${n} (queda con la huella ${hojaDelActa(alta)})`)}`, 'c0ffee'.padEnd(32, '0'), '', '']);
}
// Una hora que no existe: la de sus minutos, sesenta.
const sinHora = (hora) => hora.replace(/:\d{2}:/, ':60:');
// La fecha y la hora de un documento, `s` segundos después.
function despues(fecha, hora, s) {
  const t = new Date(Date.parse(`${fecha.split('/').reverse().join('-')}T${hora}Z`) + s * 1000).toISOString();
  return [`${t.slice(8, 10)}/${t.slice(5, 7)}/${t.slice(0, 4)}`, t.slice(11, 19)];
}
// Una fecha y una hora de un documento, como las escribe el informe: como el
// documento, en UTC.
const enUTC = ([fecha, hora]) => `${fecha} ${hora} UTC`;
// La DEMO fecha lo sembrado desde el día en que se abre (`datos-demo.ts`), así
// que las fechas de estas pruebas no se escriben: salen de sus documentos. La
// fecha y la hora de un acta del registro, y cuándo se abrió y se cerró la
// Votación, como lo escribe la cabecera del libro.
const fechaDelActa = ({ administracion }, n) => celdas(lineas(administracion.texto)[n]).slice(1, 3);
function votacionDe({ comparaciones }) {
  const m = comparaciones.texto.match(/la Votación se abrió el (\S+) (\S+) UTC y se cerró el (\S+) (\S+) UTC/);
  return { abre: [m[1], m[2]], cierra: [m[3], m[4]] };
}
// El número del censo que votó tantas veces como su techo, y su nombre.
function quienAgotoSuTecho({ comparaciones, participantes }, techo) {
  const votos = new Map();
  for (const f of lineas(comparaciones.texto).map(celdas)) if (f[3]?.startsWith('Gana ')) votos.set(f[4], (votos.get(f[4]) ?? 0) + 1);
  const numero = [...votos].find(([, n]) => n === techo)[0];
  return { numero, nombre: lineas(participantes.texto).map(celdas).find((f) => f[0] === numero)[1] };
}

test('los cinco documentos de un comicio concluido cuadran, uno a uno y entre sí', () => {
  const r = verificar(concluido.documentos, { opciones: concluido.hashes.flatMap((h) => ['--huella', h]) });
  assert.equal(r.salida, 0, `sale con 0: ${r.fallan.join('; ')}`);
  assert.deepEqual([r.fallan, r.avisos, r.sinComprobar], [[], [], []], 'nada falla, ni avisa, ni queda sin comprobar');
  // Cada grupo, entero y una vez, en el orden de la guía de auditoría: en
  // el JSON, sus comprobaciones seguidas, y en el texto, un epígrafe por grupo.
  const grupos = ['Documentos', 'Registro administrativo', 'Libro de Comparaciones', 'Reglas de la Votación', 'Semilla',
    'Contribuciones', 'Censo', 'Sorteo', 'Referentes'];
  assert.deepEqual(r.informe.comprobaciones.map((c) => c.grupo).filter((g, i, gs) => g !== gs[i - 1]), grupos,
    'con cada grupo, entero y una sola vez');
  const enTexto = orden(carpetaCon(concluido.documentos)).stdout;
  assert.deepEqual(enTexto.split('\n').filter((l) => grupos.includes(l)), grupos, 'y el texto abre un epígrafe por grupo');
  assert.ok(r.informe.comprobaciones.length >= 30, `${r.informe.comprobaciones.length} comprobaciones`);
  // Las huellas que publica la aplicación, las de los ficheros.
  for (const { fichero, texto } of Object.values(concluido.documentos)) {
    assert.equal(r.informe.documentos.find((d) => d.fichero === fichero)?.huella, sha256(texto), `la huella de ${fichero}`);
  }
  assert.ok(r.informe.comprobaciones.filter((c) => c.regla.startsWith('La huella anotada')).length === 2, 'y las dos anotadas, comprobadas');
  const reparto = r.informe.comprobaciones.find((c) => c.grupo === 'Sorteo');
  assert.match(reparto.detalle, /^los \d+ emparejamientos salen, uno a uno y con su lado/, reparto.detalle);
});

// El comicio en Votación de la siembra, con el olvido de quien firmó una
// contribución y votó ocho veces o más, que es lo más difícil de rehacer: cada
// voto anulado se prueba en los dos sentidos. Alguien tenía abierto un duelo con
// la suya, que el olvido deja sin efecto: recibe otro. Después votan otros,
// hasta cruzar varios bloques, y concluye.
const conOlvido = (() => {
  const { s, id } = enLaFase('Votación');
  const cuentas = s.cuentasDe(s.casaActiva()), votos = new Map(), firmante = new Map(s._contribucionesNumeradas().map((p) => [p.id, p.firmante]));
  for (const f of s.comicio(id).libro) if (f.tipo === 'voto') votos.set(f.votante, (votos.get(f.votante) ?? 0) + 1);
  let seVa;
  for (const n of s._censoNumerado().map((u) => u.nombre).sort()) {
    if (cuentas[n]?.estado !== 'VERIFICADA') continue;
    participa(s, n, id);
    const par = s.proponerComparacion();
    seVa = par?.map((p) => firmante.get(p.id)).find((v) => cuentas[v].rol === 'Participante' && votos.get(v) >= 8);
    if (seVa) break;
    if (!par) continue;
    atrasarElDuelo(s, id);
    s.votar(par[0].id, par[1].id);
  }
  const anuladas = s.comicio(id).libro.filter((f) => f.votante === seVa).length;
  participa(s, seVa, id);
  assert.equal(s.ejercerElOlvido(), 'ok');
  // Votan otros después, hasta cruzar varios bloques, sin esperar los treinta
  // segundos (`atrasarElDuelo`). Empieza alguien a quien le tocaría otro duelo
  // si los votos anulados aún pesaran.
  assert.equal(s.entrarConRol('Anfitrión', id), true);
  const { m } = s.bloqueSorteo();
  const despues = votanUnaVez(s, id, 3 * m, ['Álvaro Castedo']);
  assert.equal(despues, 3 * m, `tras el olvido votan otros ${despues}, tres bloques de ${m}`);
  assert.equal(s.entrarConRol('Anfitrión', id), true);
  concluir(s);
  // Su número del censo, el que conservan su fila tachada y su acta.
  const numero = s.participantes().find((u) => u.nombre === 'Identidad olvidada')?.id;
  assert.ok(numero, 'su fila del censo queda, tachada');
  return { documentos: documentosDe(s), anuladas, numero: String(numero) };
})();

test('un olvido en plena Votación, con votos después: el reparto se rehace probando el sentido de cada voto anulado', () => {
  const r = verificar(conOlvido.documentos);
  assert.equal(r.salida, 0, `sale con 0: ${r.fallan.join('; ')}`);
  assert.deepEqual(r.fallan, [], 'nada falla');
  assert.deepEqual(r.avisos, ['Censo: El censo da su huella'], 'y solo avisa de que el censo ya no da su huella');
  assert.match(r.de('Ninguna acta cambió').detalle, /, 4 que cambió un olvido, cada una con la huella que le pone su acta$/,
    'las actas que tachó ya no dan su hoja, pero las ata su olvido');
  assert.match(r.de('Cada fila, en su orden y legible').detalle, /cada una con su sal, salvo las anuladas$/);
  assert.match(r.de('Cada olvido, en su sitio del libro').detalle, /^1 olvido, tras la fila que dice su acta$/);
  assert.match(r.de('Cada emparejamiento sale del sorteo').detalle, new RegExp(`también con las ${conOlvido.anuladas} filas anuladas, probando el sentido de cada voto anulado$`));
  assert.match(r.de('Cada anulada, con su olvido').detalle, /cada una con el acta de su olvido$/);
  assert.match(r.de('Cada texto, con su firma').detalle, /, 1 que cambió un olvido$/, 'su contribución, retirada');
  // El censo lo explica su olvido, por lo que tacha: la fila de su número,
  // que dice su acta.
  assert.equal(r.de('Cada fila tachada, con su olvido').detalle, `la fila ${conOlvido.numero}, con el acta del olvido de su número`);
  assert.equal(r.de('El censo da su huella').detalle,
    `ya no da la del congelado: lleva lo que tacha un olvido (la fila ${conOlvido.numero}), y su numeración ya no se rehace`);
});

// El censo tras ese olvido, tocado: una fila más tachada, sin su acta; la
// tachada, con un nombre; dos números cambiados de fila. Nada de eso lo
// explica el olvido.
const filaDelCenso = (censo, numero, cambiar) => lineas(censo).map((l, i) => {
  const cs = celdas(l);
  return i > 0 && cs[0] === numero ? linea(cambiar(cs)) : l;
}).join('\n');
// Dos filas del censo que no tachó el olvido, por su número.
const intactas = () => ['1', '2', '3'].filter((n) => n !== conOlvido.numero).slice(0, 2);
// Lo que se toca, lo que dice «Cada fila tachada, con su olvido» (sin nada,
// que se cumple) y por qué «El censo da su huella» falla.
const CENSOS_TOCADOS = [
  ['una fila más tachada, sin el acta de su número', (t) => filaDelCenso(t, intactas()[0], ([n]) => [n, 'Identidad olvidada', '—']),
    /^la fila \d+ lleva la identidad olvidada sin un acta del olvido de su número$/, /y sus filas tachadas no son las de las actas del olvido$/],
  ['la fila tachada, con un nombre', (t) => filaDelCenso(t, conOlvido.numero, ([n, , v]) => [n, 'Nadie Nuevo', v]),
    /^el registro anota el olvido del número \d+, y la fila \d+ conserva un nombre$/, /ninguna identidad olvidada, ni en una fila ni en un vínculo$/],
  ['dos números cambiados de fila', (t) => {
    const [x, y] = intactas();
    return lineas(t).map((l, i) => {
      const cs = celdas(l);
      return i > 0 && (cs[0] === x || cs[0] === y) ? linea([cs[0] === x ? y : x, ...cs.slice(1)]) : l;
    }).join('\n');
  }, null, /y sus números no van de uno en uno: un olvido no mueve ninguno$/]
];
for (const [que, tocar, cuadre, huella] of CENSOS_TOCADOS) {
  test(`tras un olvido, el censo delata ${que}`, () => {
    const r = verificar(conOlvido.documentos, { tocar: { participantes: tocar(conOlvido.documentos.participantes.texto) } });
    assert.equal(r.salida, 1, 'sale con 1');
    assert.equal(r.de('Cada fila tachada, con su olvido').estado, cuadre ? 'falla' : 'cumple');
    if (cuadre) assert.match(r.de('Cada fila tachada, con su olvido').detalle, cuadre);
    assert.equal(r.de('El censo da su huella').estado, 'falla');
    assert.match(r.de('El censo da su huella').detalle, huella);
  });
}

test('un olvido que no deja rastro en el censo no explica que cambie', () => {
  // El de quien no estaba en el censo del comicio, porque su alta seguía en la
  // cola, ni lo nombra ningún vínculo: su acta, tras el cierre, no lleva número.
  const { s, id } = enLaFase('Votación');
  concluir(s);
  const [enLaCola] = Object.entries(s.cuentasDe(s.casaActiva())).find(([, c]) => c.estado === 'PENDIENTE');
  s._sesion.update((z) => ({ ...z, nombre: enLaCola, puesto: 'Participante' }));
  assert.equal(s.ejercerElOlvido(), 'ok');
  assert.equal(s.entrarConRol('Anfitrión', id), true);
  const documentos = documentosDe(s);
  const limpio = verificar(documentos);
  assert.equal(limpio.salida, 0, `sale con 0: ${limpio.fallan.join('; ')}`);
  assert.equal(limpio.de('Cada fila tachada, con su olvido').detalle, 'ninguna fila tachada, ni ningún olvido con un número de este censo');
  // Y con dos nombres cambiados de sitio, el olvido no lo explica.
  const ls = lineas(documentos.participantes.texto), [a, b] = [celdas(ls[1]), celdas(ls[2])];
  [a[1], b[1]] = [b[1], a[1]];
  const r = verificar(documentos, { tocar: { participantes: [ls[0], linea(a), linea(b), ...ls.slice(3)].join('\n') } });
  assert.equal(r.salida, 1, 'sale con 1');
  assert.equal(r.de('El censo da su huella').estado, 'falla');
  assert.match(r.de('El censo da su huella').detalle, /y no lleva el rastro de ningún olvido: ninguna identidad olvidada, ni en una fila ni en un vínculo$/);
});

// Lo que se toca, en qué documento, y lo que ha de fallar por ello, al menos.
// Con `true`, el documento se contradice él solo: suelto, falla eso y nada más.
// Un voto del revés cambia los pesos de dos contribuciones desde el primer
// corte, y algún emparejamiento posterior deja de salir; si cambia también los
// referentes depende de dónde queden las dos.
const conOtraSal = (texto, sal) => {
  const ls = lineas(texto), [a, b] = [celdas(ls[1]), celdas(ls[2])];
  b[3] = sal(a, b);
  b[4] = hojaDe(b, concluido.documentos);
  return [ls[0], linea(a), linea(b), ...ls.slice(3)].join('\n');
};
// Un documento como lo guarda LibreOffice al abrirlo por comas: la almohadilla
// de la cabecera, como una celda más; cada fila, con tantas celdas como la que
// más; las de texto, entre comillas si se le pide (`todas`) y, si no, solo las
// que las necesitan, y un salto al final.
const deUnaHoja = (texto, todas) => {
  const ls = lineas(texto), ancho = celdas(ls[ls.length - 1]).length;
  const guardada = (x) => (todas && x) || /[",]/.test(x) ? linea([x]) : x;
  return ls.map((l) => [...(l.startsWith('#') ? ['#'] : []), ...celdas(l), ...Array(ancho).fill('')].slice(0, ancho).map(guardada).join(',') + '\n').join('');
};
const TOCADOS = [
  ['un voto del revés, con la cadena rota', 'comparaciones', (t) => conUnVotoDelReves(t),
    ['Libro de Comparaciones: Cadena sin romper', 'Sorteo: Cada emparejamiento sale del sorteo']],
  ['un voto del revés, con la cadena rehecha', 'comparaciones', (t) => conUnVotoDelReves(t, { encadenar: true }),
    ['Sorteo: Cada emparejamiento sale del sorteo']],
  ['otra cadencia en la cabecera', 'comparaciones', (t) => t.replace(/se rehacen cada (\d+) votos/, (_, m) => `se rehacen cada ${Number(m) + 1} votos`),
    ['Reglas de la Votación: Los pesos se rehicieron cuando tocaba', 'Sorteo: Cada emparejamiento sale del sorteo']],
  ['otra semilla en la cabecera', 'comparaciones', (t) => t.replace(/semilla del sorteo: [0-9a-f]{64}/, `semilla del sorteo: ${'5'.repeat(64)}`),
    ['Semilla: La semilla se fijó al convocar', 'Contribuciones: Cada contribución, con su número', 'Sorteo: Cada emparejamiento sale del sorteo']],
  ['el texto de una contribución', 'contribuciones', (t) => t.replace(/^("\d+",")([^"])/m, '$1[Retocada] $2'),
    ['Contribuciones: Cada texto, con su firma']],
  ['dos nombres del censo cambiados de sitio', 'participantes', (t) => {
    const ls = lineas(t), [a, b] = [celdas(ls[1]), celdas(ls[2])];
    [a[1], b[1]] = [b[1], a[1]];
    return [ls[0], linea(a), linea(b), ...ls.slice(3)].join('\n');
  }, ['Censo: El censo da su huella']],
  ['lo que dice un acta', 'administracion', (t) => t.replace(/^("\d+","[^"]*","[^"]*","[^"]*",")([^"])/m, '$1Nada: $2'),
    ['Registro administrativo: Ninguna acta cambió']],
  ['los dos primeros referentes, de puesto cambiado', 'referentes', (t) => {
    const ls = lineas(t), i = ls.findIndex((l) => l.startsWith('"#"'));
    const [a, b] = [celdas(ls[i + 1]), celdas(ls[i + 2])];
    [a[0], b[0]] = [b[0], a[0]];
    return [...ls.slice(0, i + 1), linea(b), linea(a), ...ls.slice(i + 3)].join('\n');
  }, ['Referentes: La clasificación sale del libro']],
  ['un puesto de Referentes que no es el de su fila', 'referentes', (t) => t.replace('\n"1",', '\n"7",'), ['Referentes: La clasificación sale del libro'], true],
  ['una cuenta con voto más', 'referentes', (t) => t.replace(/de (\d+) cuentas con voto/, (_, n) => `de ${Number(n) + 1} cuentas con voto`),
    ['Referentes: La participación sale del libro'], true],
  ['un salto de línea al final', 'referentes', (t) => `${t}\n`, ['Documentos: Referentes, en su formato']],
  // La marca de orden de bytes que añaden algunos programas al guardar: el
  // documento se reconoce igual, y falla su formato.
  ['una marca de orden de bytes delante de Contribuciones', 'contribuciones', (t) => `\uFEFF${t}`, ['Documentos: Contribuciones, en su formato']],
  ['una marca de orden de bytes delante de la cabecera del libro', 'comparaciones', (t) => `\uFEFF${t}`,
    ['Documentos: el libro de Comparaciones, en su formato']],
  // Y guardado desde una hoja de cálculo que lo leyó por comas, con sus textos
  // entre comillas o solo los que las piden (`deUnaHoja`).
  ['el libro, guardado desde una hoja de cálculo con comillas', 'comparaciones', (t) => deUnaHoja(t, true), ['Documentos: el libro de Comparaciones, en su formato'], true],
  ['el libro, guardado desde una hoja de cálculo sin comillas', 'comparaciones', (t) => deUnaHoja(t, false), ['Documentos: el libro de Comparaciones, en su formato'], true],
  ['Referentes, guardado desde una hoja de cálculo con comillas', 'referentes', (t) => deUnaHoja(t, true), ['Documentos: Referentes, en su formato'], true],
  ['Referentes, guardado desde una hoja de cálculo sin comillas', 'referentes', (t) => deUnaHoja(t, false), ['Documentos: Referentes, en su formato'], true],
  // Lo que se lee como la aplicación lo escribe, y nada más.
  //
  // La hora de la última fila, un voto: leída con sus minutos de más en la hora
  // siguiente, seguiría en su orden.
  ['una hora del libro que no existe, con la cadena rehecha', 'comparaciones', (t) => conLasFilas(t, (filas) => {
    const voto = filas[filas.length - 1];
    assert.match(voto[3], /^Gana /);
    voto[2] = sinHora(voto[2]);
  }), ['Libro de Comparaciones: Cada fila, en su orden y legible']],
  ['una sal corta en el libro, con la cadena rehecha', 'comparaciones', (t) => conLasFilas(t, (filas) => {
    filas[filas.length - 1][6] = filas[filas.length - 1][6].slice(1);
  }), ['Libro de Comparaciones: Cada fila, en su orden y legible']],
  ['una sal repetida en el libro, con la cadena rehecha', 'comparaciones', (t) => conLasFilas(t, (filas) => {
    filas[filas.length - 1][6] = filas[filas.length - 2][6];
  }), ['Libro de Comparaciones: Cada fila, en su orden y legible']],
  ['un cero delante de una cifra', 'comparaciones', (t) => t.replace(/llevaba (\d+) actas al cerrarse/, 'llevaba 0$1 actas al cerrarse'),
    ['Registro administrativo: Igual desde el cierre']],
  ['un punto de millares en una cifra de cuatro', 'comparaciones', (t) => t.replace(/ (\d)(\d{3}) encuentros previstos/, ' $1.$2 encuentros previstos'),
    ['Reglas de la Votación: Los pesos se rehicieron cuando tocaba']],
  // Las cabeceras: cada frase, una vez y en su sitio, y ninguna ajena.
  ['una frase colada en la cabecera del libro', 'comparaciones', (t) => t.replace('\n"ID",', '\n#,"verificado por la junta electoral"\n"ID",'),
    ['Libro de Comparaciones: La cabecera trae todas sus frases, en orden y sin añadidos']],
  // Y se dice al momento, aunque la línea dé cien mil cortes que probar.
  ['una línea de la cabecera del libro que repite sin acabarla la frase de un cambio de nombre', 'comparaciones',
    (t) => t.replace('\n"ID",', `\n#,"– la casa se llamaba «${'» y hoy se llama «'.repeat(100_000)}"\n"ID",`),
    ['Libro de Comparaciones: La cabecera trae todas sus frases, en orden y sin añadidos']],
  ['una frase de la cabecera del libro, dos veces', 'comparaciones', (t) => t.replace(/(#,"semilla del sorteo: [0-9a-f]{64}")/, '$1\n$1'),
    ['Libro de Comparaciones: La cabecera trae todas sus frases, en orden y sin añadidos']],
  ['dos frases de la cabecera del libro, de sitio cambiado', 'comparaciones', (t) => {
    const ls = lineas(t), i = ls.findIndex((l) => l.startsWith('#,"huella de la lista congelada'));
    [ls[i], ls[i + 1]] = [ls[i + 1], ls[i]];
    return ls.join('\n');
  }, ['Libro de Comparaciones: La cabecera trae todas sus frases, en orden y sin añadidos']],
  ['otro nombre del comicio en el libro', 'comparaciones', (t) => t.replace(/^#,"comparaciones · [^·"]+ · /, '#,"comparaciones · Asamblea paralela · '),
    ['Libro de Comparaciones: De qué comicio y casa es']],
  ['una cabecera en el censo', 'participantes', (t) => `#,"censo revisado"\n${t}`, ['Documentos: el censo, en su formato']],
  ['una frase de más en la cabecera de Referentes', 'referentes', (t) => t.replace('\n"#",', '\n#,"clasificación definitiva"\n"#",'),
    ['Referentes: La participación sale del libro']],
  // El techo es la ratio, salvo que quien firma no la alcance con las
  // vigentes de la lista, y solo lo baja un olvido que retire una.
  ['otra ratio en la cabecera', 'comparaciones', (t) => t.replace('con la ratio de 20 fijada', 'con la ratio de 19 fijada'),
    ['Reglas de la Votación: El techo sale de la ratio'], true],
  ['otras vigentes en la cabecera, con la cadencia al día', 'comparaciones',
    (t) => t.replace(/(fijada al abrirse la Votación y |la cadencia sale de )55 contribuciones vigentes/g, '$156 contribuciones vigentes'),
    ['Reglas de la Votación: El techo sale de la ratio']],
  ['una baja del techo que ningún olvido explica', 'comparaciones', (t) => t.replace(/(#,"techo de votos por votante[^\n]*)/,
    `$1\n#,"desde el acta 248 del registro administrativo (${fechaDelActa(concluido.documentos, 248).join(' ')} UTC), con 54 contribuciones vigentes, el techo baja a 19"`),
    ['Reglas de la Votación: El techo sale de la ratio']],
  // Con el techo agotado no se sirve ningún duelo, aunque nadie lo vote, y cada
  // cual firma una sola contribución, con un número del censo.
  ['un emparejamiento más para quien agotó su techo, con la cadena rehecha', 'comparaciones', (t) => conLasFilas(t, (filas) => {
    const { numero } = quienAgotoSuTecho(concluido.documentos, 20), ultima = filas[filas.length - 1];
    filas.push([String(filas.length + 1), ...despues(ultima[1], ultima[2], 60), '1 vs. 2', numero, 'abcdef012345678', 'c0ffee'.padEnd(32, '1'), '']);
  }), ['Reglas de la Votación: Nadie pasó del techo']],
  ['dos contribuciones con la misma firma', 'contribuciones', (t) => {
    const ls = lineas(t), [a, b] = [celdas(ls[1]), celdas(ls[2])];
    b[2] = a[2];
    return [ls[0], linea(a), linea(b), ...ls.slice(3)].join('\n');
  }, ['Contribuciones: Cada firma, de quien podía firmar'], true],
  ['dos contribuciones con el mismo número', 'contribuciones', (t) => t.replace('\n"2",', '\n"1",'), ['Contribuciones: Cada contribución, con su número'], true],
  ['una fila tachada del censo que conserva su vínculo', 'participantes', (t) => t.replace(/^"1","[^"]*"/m, '"1","Identidad olvidada"'), ['Censo: El censo, el del registro'], true],
  ['un censo con una fila tachada y la siguiente con su número', 'participantes', (t) => t.replace(/^"1",.*\n"2"/m, '"1","Identidad olvidada","—"\n"1"'),
    ['Censo: Cada persona, con su número'], true],
  ['una contribución firmada por un número que no es del censo', 'contribuciones', (t) => {
    const ls = lineas(t), a = celdas(ls[1]);
    a[2] = '999';
    return [ls[0], linea(a), ...ls.slice(2)].join('\n');
  }, ['Contribuciones: Cada firma, de quien podía firmar']],
  // Cada texto, en una línea, sin caracteres invisibles y dentro de su largo:
  // a la vista, compuesto y de once caracteres al menos; y cada nombre, igual.
  ['un texto con un espacio de anchura cero, con su hoja rehecha', 'contribuciones', () => conElTexto(concluido.documentos, (x) => x.replace(' ', '\u200B ')),
    ['Contribuciones: Cada texto, en una línea, sin caracteres invisibles y dentro de su largo']],
  // Los selectores y las uniones que admite un emoji, donde no cambian nada:
  // quien guarda la semilla probaría con ellos huellas de la lista.
  ['un texto con un selector de emoji tras una letra, con su hoja rehecha', 'contribuciones', () => conElTexto(concluido.documentos, (x) => x.replace(/[a-z]/, '$&\uFE0F')),
    ['Contribuciones: Cada texto, en una línea, sin caracteres invisibles y dentro de su largo']],
  ['un texto con una unión de emojis tras una cifra, con su hoja rehecha', 'contribuciones', () => conElTexto(concluido.documentos, (x) => `${x} A las 8\u200D.`),
    ['Contribuciones: Cada texto, en una línea, sin caracteres invisibles y dentro de su largo']],
  ['un texto con la tilde suelta, con su hoja rehecha', 'contribuciones', () => conElTexto(concluido.documentos, (x) => x.replace(/[áéíóú]/, (v) => v.normalize('NFD')), (x) => /[áéíóú]/.test(x)),
    ['Contribuciones: Cada texto, en una línea, sin caracteres invisibles y dentro de su largo']],
  ['un texto de diez caracteres, con su hoja rehecha', 'contribuciones', () => conElTexto(concluido.documentos, () => 'Muy breve.'),
    ['Contribuciones: Cada texto, en una línea, sin caracteres invisibles y dentro de su largo']],
  ['un nombre del censo con un control de dirección', 'participantes', (t) => {
    const ls = lineas(t), a = celdas(ls[1]);
    a[1] = `\u202E${a[1]}`;
    return [ls[0], linea(a), ...ls.slice(2)].join('\n');
  }, ['Censo: Cada nombre y cada vínculo, en una línea y sin caracteres invisibles']],
  ['un vínculo del censo con un espacio de anchura cero', 'participantes', (t) => t.replace(/^("1",.*)"$/m, '$1\u200B"'),
    ['Censo: Cada nombre y cada vínculo, en una línea y sin caracteres invisibles']],
  // La Votación es la que fija el calendario, y los sellos cuentan lo que el
  // registro llevaba antes de cada hito.
  //
  // Un día antes, también el primero de un mes: «00/12» no es el día anterior.
  ['una Votación más ancha en la cabecera del libro', 'comparaciones',
    (t) => t.replace(/la Votación se abrió el (\d{2})\/(\d{2})\/(\d{4}) /, (_, d, m, a) => {
      const antes = new Date(Date.UTC(Number(a), Number(m) - 1, Number(d) - 1));
      const dos = (n) => String(n).padStart(2, '0');
      return `la Votación se abrió el ${dos(antes.getUTCDate())}/${dos(antes.getUTCMonth() + 1)}/${antes.getUTCFullYear()} `;
    }),
    ['Reglas de la Votación: La Votación, la del calendario']],
  ['un umbral con un cero delante y el veredicto contrario', 'referentes', (t) => t.replace(/: (\d+ %, que la participación )(no )?alcanza/, (_, m, no) => `: 0${m}${no ? '' : 'no '}alcanza`),
    ['Referentes: La participación sale del libro', 'Referentes: El umbral, el de su configuración']],
  // Y una fecha que no existe se delata, sin tumbar el informe.
  ['una Votación con un día que no existe en la cabecera del libro', 'comparaciones',
    (t) => t.replace(/la Votación se abrió el \d{2}\//, 'la Votación se abrió el 00/'),
    ['Reglas de la Votación: Todo dentro de la Votación', 'Reglas de la Votación: La Votación, la del calendario']],
  ['un sello del cierre que cuenta menos actas que el de la apertura', 'comparaciones', (t) => {
    const apertura = /llevaba (\d+) actas al abrirse la Votación; el eslabón de la última era ([0-9a-f]{64})/.exec(t);
    const antes = lineas(concluido.documentos.administracion.texto).map(celdas)[Number(apertura[1]) - 1];
    return t.replace(/llevaba \d+ actas al cerrarse la votación; el eslabón de la última era [0-9a-f]{64}/,
      `llevaba ${Number(apertura[1]) - 1} actas al cerrarse la votación; el eslabón de la última era ${antes[7]}`);
  }, ['Registro administrativo: Igual desde el cierre']],
  ['una sal repetida en Contribuciones, con su hoja rehecha', 'contribuciones', (t) => conOtraSal(t, (a) => a[3]), ['Contribuciones: Cada texto, con su firma']],
  ['una sal corta en Contribuciones, con su hoja rehecha', 'contribuciones', (t) => conOtraSal(t, (_, b) => b[3].slice(1)), ['Contribuciones: Cada texto, con su firma']],
  ['una fórmula sin su apóstrofo en Contribuciones', 'contribuciones', () => conElTexto(concluido.documentos, (x) => `=${x}`), ['Documentos: Contribuciones, en su formato']],
  ['una fórmula sin su apóstrofo, tras un punto y coma', 'contribuciones', () => conElTexto(concluido.documentos, (x) => `${x};=1`), ['Documentos: Contribuciones, en su formato']]
];

for (const [que, documento, tocar, fallan, suelto] of TOCADOS) {
  test(`se delata ${que}`, () => {
    const texto = concluido.documentos[documento].texto, tocado = tocar(texto), empieza = Date.now();
    assert.notEqual(tocado, texto, 'el documento ha cambiado');
    const r = verificar(concluido.documentos, { tocar: { [documento]: tocado } });
    assert.ok(Date.now() - empieza < 60_000, 'sin atascarse');
    assert.equal(r.salida, 1, 'sale con 1');
    assert.deepEqual(fallan.filter((f) => !r.fallan.includes(f)), [], `fallan ${r.fallan.join('; ')}`);
    if (suelto) assert.deepEqual(verificar({ [documento]: concluido.documentos[documento] }, { tocar: { [documento]: tocado } }).fallan, fallan, 'suelto');
  });
}

// Lo que solo delata una regla: cada alteración, hecha como la haría quien
// sepa lo que hace (la cadena, el par, la hoja o la huella, al día), falla en
// una sola. Si esa regla dejara de mirar, el verificador daría por bueno el
// documento alterado. Cada una devuelve los documentos que cambia.
const delLibro = (comparaciones) => {
  const ls = lineas(comparaciones.texto);
  return ls.slice(ls.findIndex((l) => l.startsWith('"ID"')) + 1).map(celdas);
};
const esVoto = (f) => f[3].startsWith('Gana ');
// La cuenta de la cabecera del libro, con otras cifras.
const conLaCuenta = (escribir) => ({ comparaciones }) => ({ comparaciones: comparaciones.texto.replace(
  /"(\d+) acciones ordenadas cronológicamente: (\d+) emparejamientos propuestos y (\d+) votos emitidos"/,
  (_, n, e, v) => `"${escribir(Number(n), Number(e), Number(v))}"`) });
// El registro con el final de la fila del acta 7 cambiado, sin tocar lo que
// dicen su hoja ni su eslabón.
const conElFinalDelActa = (cambiar) => ({ administracion }) => ({ administracion: lineas(administracion.texto).map((l) => (l.startsWith('"7",') ? cambiar(l) : l)).join('\n') });
const EN_SU_FORMATO = 'Documentos: el registro administrativo, en su formato';
const DE_ANTES = ' (unos comprobantes descargados antes de volver a firmarla, o de retirarla, llevan otra)';
const SOLO_UNA = [
  // Un olvido fingido, la amenaza que nombra SECURITY.md: el último duelo
  // cuya anulación no mueve los Referentes, de quien vota más veces.
  ['un olvido fingido: las dos filas de un duelo anuladas sin su acta, con su par y la cuenta al día', ({ comparaciones, contribuciones, referentes }) => {
    const filas = delLibro(comparaciones);
    for (let k = filas.length - 1; k > 0; k--) {
      const [duelo, voto] = [filas[k - 1], filas[k]];
      if (!esVoto(voto) || duelo[5] !== voto[5] || filas.filter((f) => f[4] === voto[4] && esVoto(f)).length < 2) continue;
      const tocado = conLasFilas(comparaciones.texto, (fs) => {
        for (const f of [fs[k - 1], fs[k]]) [f[3], f[5], f[6]] = [ACTA_ANULADA, parPublicado(duelo[4], ACTA_ANULADA, duelo[1], duelo[2]), ''];
      }).replace(/: (\d+) emparejamientos propuestos y (\d+) votos emitidos"/,
        (_, e, v) => `: ${e - 1} emparejamientos propuestos, ${v - 1} votos emitidos y 2 filas anuladas por derecho al olvido"`);
      const c = cotejarReferentes(referentes.texto, leerLibro(tocado).filas, leerLista(contribuciones.texto), null);
      if (c.distinto < 0 && c.visibilidad.cuadra) return { comparaciones: tocado };
    }
    assert.fail('ningún duelo se anula sin mover los Referentes');
  }, 'Libro de Comparaciones: Cada anulada, con su olvido', /^2 filas anuladas sin un acta del olvido de su número, a su hora o después y tras su fila: \d+, \d+$/],
  // Dos contribuciones de quienes no votaron cambian de firma: ningún duelo lo
  // nota, y Referentes lo sigue.
  ['las firmas de dos personas que no votaron, intercambiadas', ({ comparaciones, contribuciones, referentes }) => {
    const votaron = new Set(delLibro(comparaciones).map((f) => f[4]));
    const [una, otra] = lineas(contribuciones.texto).slice(1).map((l) => celdas(l)[2]).filter((n) => !votaron.has(n));
    assert.ok(otra, 'dos firmantes que no votaron');
    const conLasFirmas = (texto, columna) => lineas(texto).map((l) => {
      const cs = celdas(l), firma = cs[columna];
      if (l.startsWith('#') || (firma !== una && firma !== otra)) return l;
      cs[columna] = firma === una ? otra : una;
      return linea(cs);
    }).join('\n');
    return { contribuciones: conLasFirmas(contribuciones.texto, 2), referentes: conLasFirmas(referentes.texto, 5) };
  }, 'Contribuciones: Cada texto, con su firma', /^2 hojas no salen de su firma y su texto: \d+, \d+$/],
  ['una contribución reescrita tras la congelación, con su hoja al día', (documentos) => {
    const publicadas = new Set(leerReferentes(documentos.referentes.texto).filas.map((f) => f[4]));
    return { contribuciones: conElTexto(documentos, (x) => `${x.slice(0, -1)}, y cuanto antes.`, (x) => !publicadas.has(x)) };
  }, 'Contribuciones: La lista da su huella', /^da [0-9a-f]{64}, y el libro cita [0-9a-f]{64}$/],
  // El acta que declara la configuración, con otro umbral y su hoja al día,
  // pero los eslabones de antes, que casan con los sellos y con los testigos:
  // Referentes lo sigue, y el veredicto se invierte.
  ['un acta reescrita con su hoja al día, y Referentes con ella', ({ administracion, referentes }) => {
    const ls = lineas(administracion.texto), k = ls.findIndex((l) => l.includes('un umbral de participación del 60 %')), a = celdas(ls[k]);
    a[4] = a[4].replace('del 60 %', 'del 97 %');
    a[6] = sha256(`${a[5]}:${linea(a.slice(1, 5))}`);
    return { administracion: [...ls.slice(0, k), linea(a), ...ls.slice(k + 1)].join('\n'),
      referentes: referentes.texto.replace('60 %, que la participación alcanza', '97 %, que la participación no alcanza') };
  }, 'Registro administrativo: Cadena sin romper', /^1 eslabón roto, el primero en el acta 6$/],
  // Los votos de una persona pasan a otra. Ninguna de las dos firmó: la hoja de
  // una contribución lleva el nombre, y también lo delataría.
  ['dos personas del censo con los números cambiados, y la huella del censo al día en el libro', ({ participantes, comparaciones, contribuciones }) => {
    const firmaron = new Set(lineas(contribuciones.texto).map((l) => celdas(l)[2])), votaron = new Set(delLibro(comparaciones).map((f) => f[4]));
    const [ids, ...personas] = lineas(participantes.texto).map(celdas), [a, b] = personas.filter(([n]) => votaron.has(n) && !firmaron.has(n));
    [a[1], a[2], b[1], b[2]] = [b[1], b[2], a[1], a[2]];
    const censo = [ids, ...personas].map(linea).join('\n');
    return { participantes: censo, comparaciones: comparaciones.texto.replace(/(da su número a cada votante: )[0-9a-f]{64}/, `$1${sha256(censo)}`) };
  }, 'Censo: Cada persona, con su número', /^2 números no salen del barajado del censo alfabético: \d+, \d+$/],
  ['un voto a los cinco segundos de su duelo, con la cadena rehecha', ({ comparaciones }) => ({ comparaciones: conLasFilas(comparaciones.texto, (filas) => {
    const k = filas.findIndex((f, i) => i > 0 && esVoto(f) && filas[i - 1][5] === f[5]);
    [filas[k][1], filas[k][2]] = despues(filas[k - 1][1], filas[k - 1][2], 5);
  }) }), 'Reglas de la Votación: Cada voto cierra su duelo', /^1 voto antes de treinta segundos: la fila \d+$/],
  ['el último voto, un minuto después del cierre, con la cadena rehecha', (documentos) => ({ comparaciones: conLasFilas(documentos.comparaciones.texto, (filas) => {
    const ultima = filas[filas.length - 1];
    assert.ok(esVoto(ultima), 'la última fila es un voto');
    [ultima[1], ultima[2]] = despues(...votacionDe(documentos).cierra, 60);
  }) }), 'Reglas de la Votación: Todo dentro de la Votación', /^1 fila fuera de la Votación: \d+$/],
  // El voto de un duelo, tras el emparejamiento del siguiente de la misma
  // persona y a su hora: los dos con los mismos pesos, sin cruzar un bloque.
  ['un duelo servido con otro sin votar, con la cadena rehecha', ({ comparaciones }) => {
    const m = Number(/se rehacen cada (\d+) votos/.exec(comparaciones.texto)[1]);
    return { comparaciones: conLasFilas(comparaciones.texto, (filas) => {
      const k = filas.findIndex((f, i) => i + 3 < filas.length && [1, 2, 3].every((j) => filas[i + j][4] === f[4]) && esVoto(filas[i + 1])
        && f[5] === filas[i + 1][5] && filas[i + 2][5] === filas[i + 3][5] && filas.slice(0, i + 2).filter(esVoto).length % m !== 0);
      const [voto, duelo] = [filas[k + 1], filas[k + 2]];
      [filas[k + 1], filas[k + 2]] = [[voto[0], ...duelo.slice(1)], [duelo[0], duelo[1], duelo[2], ...voto.slice(3)]];
    }) };
  }, 'Reglas de la Votación: Un duelo abierto a la vez', /^1 duelo servido con otro abierto: la fila \d+$/],
  ['las dos filas de un duelo con otro par, con la cadena rehecha', ({ comparaciones }) => ({ comparaciones: conLasFilas(comparaciones.texto, (filas) => {
    const voto = filas.find(esVoto);
    for (const f of filas.filter((g) => g[5] === voto[5])) f[5] = 'f'.repeat(15);
  }) }), 'Libro de Comparaciones: Cada duelo con su par', /^1 par no sale de la primera fila de su duelo, o une otras: la fila \d+$/],
  ['una cabecera del libro que cuenta un voto de más', conLaCuenta((n, e, v) => `${n + 1} acciones ordenadas cronológicamente: ${e} emparejamientos propuestos y ${v + 1} votos emitidos`),
    'Libro de Comparaciones: Cuenta sus filas', /; la cabecera dice \d+, \d+, \d+ y 0, 0 sin votar$/],
  ['una cabecera del libro que cuenta un emparejamiento de más', conLaCuenta((n, e, v) => `${n + 1} acciones ordenadas cronológicamente: ${e + 1} emparejamientos propuestos y ${v} votos emitidos`),
    'Libro de Comparaciones: Cuenta sus filas', /; la cabecera dice \d+, \d+, \d+ y 0, 0 sin votar$/],
  ['una cabecera del libro que cuenta dos anuladas que no hay', conLaCuenta((n, e, v) => `${n + 2} acciones ordenadas cronológicamente: ${e} emparejamientos propuestos, ${v} votos emitidos y 2 filas anuladas por derecho al olvido`),
    'Libro de Comparaciones: Cuenta sus filas', /; la cabecera dice \d+, \d+, \d+ y 2, 0 sin votar$/],
  ['la Votación cerrada un día después en la cabecera del libro', ({ comparaciones }) => ({ comparaciones: comparaciones.texto.replace(
    /( y se cerró el )(\S+) (\S+)/, (_, antes, dia, hora) => antes + despues(dia, hora, 86_400).join(' ')) }),
  'Reglas de la Votación: La Votación, la del calendario', /^el libro dice del .* al .*, y el calendario fija del .* al .*$/],
  ['una persona más del censo en la línea de la cadencia, con sus encuentros al día', ({ comparaciones }) => ({ comparaciones: comparaciones.texto.replace(
    / (\d+) encuentros previstos: (\d+) personas del censo por un techo de (\d+)/,
    (_, e, n, techo) => ` ${Number(e) + Number(techo)} encuentros previstos: ${Number(n) + 1} personas del censo por un techo de ${techo}`) }),
  'Reglas de la Votación: Los pesos se rehicieron cuando tocaba', /^dice \d+ personas, y el censo publicado tiene \d+$/],
  ['unos encuentros que no son las personas por el techo', ({ comparaciones }) => ({ comparaciones: comparaciones.texto.replace(/ (\d+) encuentros previstos/, (_, n) => ` ${Number(n) + 1} encuentros previstos`) }),
    'Reglas de la Votación: Los pesos se rehicieron cuando tocaba', /^dice \d+ encuentros previstos, y \d+ por \d+ son \d+$/],
  ['otro eslabón en el sello del cierre', ({ comparaciones }) => ({ comparaciones: comparaciones.texto.replace(/(cerrarse la votación; el eslabón de la última era )[0-9a-f]{64}/, `$1${'e'.repeat(64)}`) }),
    'Registro administrativo: Igual desde el cierre', /^el acta \d+ del registro no lleva el eslabón e{16}…$/],
  ['un acta de después en el sello de la apertura', ({ comparaciones, administracion }) => conLasActas({ administracion,
    comparaciones: { texto: comparaciones.texto.replace(/llevaba (\d+) actas/g, (_, n) => `llevaba ${Number(n) + 1} actas`) } }, (actas) => {
    const [dia, hora] = votacionDe({ comparaciones }).cierra;
    actas.push([String(actas.length + 1), ...despues(dia, hora, -60), 'Dirección de Zovilop', 'Actualiza el marco del servicio: umbral mínimo de participación del 50 % al 55 %', 'c0ffee'.padEnd(32, '0'), '', '']);
  }), 'Registro administrativo: Igual desde la Votación', /^el acta \d+, la última que cuenta, no va antes de la apertura \(.* UTC\)$/],
  ['otra acta en la cita del compromiso de la semilla', ({ comparaciones }) => ({ comparaciones: comparaciones.texto.replace('en el acta 5 del registro administrativo (', 'en el acta 6 del registro administrativo (') }),
    'Semilla: La semilla se fijó al convocar', /^el acta 6 del registro no es la única que la compromete, firmada por el servicio /],
  ['otra hora en esa cita', ({ comparaciones }) => ({ comparaciones: comparaciones.texto.replace(/(en el acta 5 del registro administrativo \()(\S+) (\S+)/,
    (_, antes, dia, hora) => antes + despues(dia, hora, 1).join(' ')) }), 'Semilla: La semilla se fijó al convocar', /^el acta 5 del registro no es la única que la compromete, /],
  ['un votante de menos en la participación', ({ referentes }) => ({ referentes: referentes.texto.replace(/participación: (\d+) de/, (_, n) => `participación: ${Number(n) - 1} de`) }),
    'Referentes: La participación sale del libro', /; la cabecera dice \d+ de \d+, el \d+ %, que la participación alcanza$/],
  ['otro porcentaje en la participación', ({ referentes }) => ({ referentes: referentes.texto.replace(/el (\d+) %, truncado/, (_, n) => `el ${Number(n) - 1} %, truncado`) }),
    'Referentes: La participación sale del libro', /; la cabecera dice \d+ de \d+, el \d+ %, que la participación alcanza$/],
  ['el veredicto contrario en Referentes', ({ referentes }) => ({ referentes: referentes.texto.replace('que la participación alcanza', 'que la participación no alcanza') }),
    'Referentes: La participación sale del libro', /; la cabecera dice \d+ de \d+, el \d+ %, que la participación no alcanza$/],
  // Lo que se le añade a un fichero sin cambiar lo que dice.
  ['un apóstrofo que no protege nada, en una contribución', ({ contribuciones, referentes }) => {
    const ls = lineas(contribuciones.texto), k = ls.findIndex((l, i) => i > 0 && !referentes.texto.includes(celdas(l)[1]));
    return { contribuciones: [...ls.slice(0, k), ls[k].replace(/^("\d+",")/, "$1'"), ...ls.slice(k + 1)].join('\n') };
  }, 'Documentos: Contribuciones, en su formato', /: el renglón \d+ lleva un apóstrofo que no protege nada$/],
  ['una celda sin sus comillas, al final de un acta', conElFinalDelActa((l) => l.replace(/"([0-9a-f]{64})"$/, '$1')), EN_SU_FORMATO, /el renglón 8 no lleva cada celda entre comillas y separada por una coma$/],
  ['un texto tras la última comilla de un acta', conElFinalDelActa((l) => `${l} Conforme.`), EN_SU_FORMATO, /el renglón 8 no lleva cada celda entre comillas y separada por una coma$/],
  ['una celda de más, al final de un acta', conElFinalDelActa((l) => `${l},"Conforme"`), EN_SU_FORMATO, /el renglón 8 lleva 9 celdas, y las columnas son 8$/],
  ['un índice de libertad de expresión con un suelo de más', ({ referentes }) => ({ referentes: referentes.texto.replace(
    /(el 95 % ha recibido al menos )(\d+)/, (_, antes, n) => `${antes}${Number(n) + 1}`) }),
  'Referentes: La visibilidad sale del libro', /^el 95 % de \d+ vigentes han recibido al menos \d+ visualizaci.*; la cabecera dice /]
];
for (const [que, tocar, regla, detalle] of SOLO_UNA) {
  test(`solo una regla delata ${que}`, () => {
    const r = verificar(concluido.documentos, { tocar: tocar(concluido.documentos) });
    assert.deepEqual([r.salida, r.fallan], [1, [regla]]);
    assert.match(r.de(regla).detalle, detalle);
  });
}

// Y lo que delatan también otras: un duelo repetido, uno en causa propia o uno
// firmado fuera del censo no salen del sorteo, por ejemplo, pero cada uno tiene
// su regla, que dice dónde. Los que cambian el primer duelo dejan al día su par
// y la cadena.
const conElPrimerDuelo = (comparaciones, cambiar) => conLasFilas(comparaciones.texto, (filas) => {
  const [duelo, voto] = filas;
  cambiar(duelo, voto, filas);
  voto[4] = duelo[4];
  voto[5] = duelo[5] = parPublicado(duelo[4], duelo[3], duelo[1], duelo[2]);
});
const elPrimerVoto = (accion) => ({ comparaciones }) => conLasFilas(comparaciones.texto, (filas) => { filas[1][3] = accion; });
const enLaCabecera = (antes, ahora) => ({ comparaciones }) => comparaciones.texto.replace(antes, ahora);
const TAMBIEN_OTRAS = [
  ['un duelo repetido', ({ comparaciones }) => conElPrimerDuelo(comparaciones, (duelo, voto, filas) => {
    const otro = filas.find((f, i) => i > 1 && f[4] === duelo[4] && / vs\. /.test(f[3]));
    duelo[3] = otro[3];
    voto[3] = `Gana ${otro[3].split(' vs. ')[0]}`;
  }), 'Ningún duelo repetido', /^1 duelo repetido: la fila \d+$/],
  ['un duelo en causa propia', ({ comparaciones, contribuciones }) => conElPrimerDuelo(comparaciones, (duelo) => {
    duelo[4] = new Map(lineas(contribuciones.texto).slice(1).map(celdas).map((c) => [c[0], c[2]])).get(duelo[3].split(' vs. ')[0]);
  }), 'Nadie juzgó la suya', /^1 duelo en causa propia: la fila 1$/],
  ['un duelo firmado fuera del censo', ({ comparaciones }) => conElPrimerDuelo(comparaciones, (duelo) => { duelo[4] = '999'; }),
    'Cada votante, en el censo', /^2 filas firmadas fuera del censo: 1, 2$/],
  // Con el techo agotado no se sirve ningún duelo, ni cuenta otro voto.
  ['un duelo y su voto de quien agotó su techo', ({ comparaciones }) => conLasFilas(comparaciones.texto, (filas) => {
    const { numero } = quienAgotoSuTecho(concluido.documentos, 20), [, dia, hora] = filas.at(-1);
    for (const [k, accion] of ['1 vs. 2', 'Gana 1'].entries()) filas.push([String(filas.length + 1), ...despues(dia, hora, 60 + 40 * k), accion, numero, 'abcdef012345678', `c0ffe${k}`.padEnd(32, '1'), '']);
  }), 'Nadie pasó del techo', /^1 voto por encima del techo: la fila \d+$/],
  ['un voto por una que no está en su duelo', elPrimerVoto('Gana 999'), 'Cada voto cierra su duelo', /^1 voto sin su duelo: la fila 2$/],
  ['un voto que no dice quién gana', elPrimerVoto('Empate'), 'Cada fila, en su orden y legible', /^1 fila no dice un emparejamiento, un voto ni una anulación: la 2$/],
  ['un libro que no dice su Votación, con sus sellos', enLaCabecera(/\n#,"la Votación se abrió[^\n]*/, ''), 'Igual desde la Votación', /^el libro no dice cuándo fue$/],
  ['un sello sin ningún acta', enLaCabecera(/llevaba \d+ actas al abrirse/, 'llevaba 0 actas al abrirse'), 'Igual desde la Votación', /^no cuenta ninguna acta, /],
  ['unas vigentes en la línea de la cadencia que no son las del techo', enLaCabecera('sale de 55 contribuciones vigentes', 'sale de 56 contribuciones vigentes'),
    'Los pesos se rehicieron cuando tocaba', /^sus vigentes o su techo no son los de la línea del techo$/]
];
for (const [que, tocar, regla, detalle] of TAMBIEN_OTRAS) {
  test(`se delata ${que}, también con su regla`, () => {
    const r = verificar(concluido.documentos, { tocar: { comparaciones: tocar(concluido.documentos) } });
    assert.deepEqual([r.salida, r.de(regla).estado], [1, 'falla']);
    assert.match(r.de(regla).detalle, detalle);
  });
}

// Un olvido que dice otra fila del libro, con el registro rehecho: ya desde la
// siguiente, el duelo que se sirvió tras él no sale del sorteo, y las que deja
// antes de él llevan una hora posterior a la de su acta.
test('un olvido que dice que se ejerció tras otra fila del libro, con el registro rehecho, se delata', () => {
  for (const [despues, regla] of [[1, 'Sorteo: Cada emparejamiento sale del sorteo'], [4, 'Libro de Comparaciones: Cada olvido, en su sitio del libro']]) {
    const r = verificar(conOlvido.documentos, { tocar: conLasActas(conOlvido.documentos, (actas) => {
      const acta = actas.find((a) => /^Ejerce el derecho al olvido \(número \d+ del censo, tras la fila \d+ del libro\)/.test(a[4]));
      acta[4] = acta[4].replace(/tras la fila (\d+) del libro/, (_, f) => `tras la fila ${Number(f) + despues} del libro`);
    }) });
    assert.ok(r.fallan.includes(regla), r.fallan.join('; '));
  }
});
// Quien tenía abierto un duelo con la contribución de quien se fue recibió
// otro, y ese ya no lo puede votar.
test('un voto añadido al duelo que un olvido dejó sin una de sus dos contribuciones, con la cadena rehecha, se delata', () => {
  const [retirada] = lineas(conOlvido.documentos.contribuciones.texto).map(celdas).find((c) => c[1] === '[Retirada por su autor]');
  const comparaciones = conLasFilas(conOlvido.documentos.comparaciones.texto, (filas) => {
    const duelo = filas.find((f) => f[3].split(' vs. ').includes(retirada) && filas.filter((g) => g[5] === f[5]).length === 1);
    filas.push([String(filas.length + 1), ...filas.at(-1).slice(1, 3), `Gana ${duelo[3].split(' vs. ').find((c) => c !== retirada)}`, duelo[4], duelo[5], 'c0ffee'.padEnd(32, '0'), '', '']);
  });
  assert.match(verificar(conOlvido.documentos, { tocar: { comparaciones } }).de('Cada voto cierra su duelo').detalle, /^1 voto sin su duelo: la fila \d+$/);
});
test('un duelo que sigue a nombre de quien ejerció el olvido, con su par y la cadena rehechos, se delata', () => {
  const comparaciones = conLasFilas(conOlvido.documentos.comparaciones.texto, (filas) => {
    const voto = filas[filas.length - 1], duelo = filas.find((f) => f[5] === voto[5]);
    voto[4] = duelo[4] = conOlvido.numero;
    voto[5] = duelo[5] = parPublicado(duelo[4], duelo[3], duelo[1], duelo[2]);
  });
  assert.match(verificar(conOlvido.documentos, { tocar: { comparaciones } }).de('Libro de Comparaciones: Cada anulada, con su olvido').detalle,
    /^2 filas siguen a nombre de un número que ejerció el olvido: \d+, \d+$/);
});

// Una cabecera que calla una cifra no la da por buena: sin el techo, ni el
// techo ni la ratio; sin el umbral, tampoco el umbral.
test('sin la línea del techo en el libro ni la del umbral en Referentes, sus reglas fallan', () => {
  const r = verificar(concluido.documentos, { tocar: {
    comparaciones: concluido.documentos.comparaciones.texto.replace(/\n#,"techo de votos por votante[^\n]*/, ''),
    referentes: concluido.documentos.referentes.texto.replace(/\n#,"umbral de participación[^\n]*/, '') } });
  for (const [regla, detalle] of [['Nadie pasó del techo', 'el libro no dice su techo'], ['El techo sale de la ratio', 'el libro no dice su techo'],
    ['La ratio, la de su configuración', 'el libro no dice su ratio con una cifra'], ['El umbral, el de su configuración', 'la cabecera no dice su umbral']]) {
    assert.deepEqual([r.de(regla).estado, r.de(regla).detalle], ['falla', detalle], regla);
  }
});

// Lo que una regla ha mirado, dicho como es: ni se atribuye al libro lo que no
// cita, ni al censo haber cambiado porque el libro calle su huella, ni se da
// por mirada la cuenta de quien vota sin estar en él.
test('con el libro a medias o un votante que no es de nadie, el informe no afirma lo que no ha mirado', () => {
  const libro = concluido.documentos.comparaciones.texto;
  const dice = (comparaciones, regla) => { const { estado, detalle } = verificar(concluido.documentos, { tocar: { comparaciones } }).de(regla); return `${estado}: ${detalle}`; };
  assert.equal(dice(libro.replace(/\n#,"huella de la lista congelada[^\n]*/, ''), 'Contribuciones: Cada contribución, con su número'),
    'sin comprobar: sin la semilla y la huella de la lista que da el libro');
  assert.match(dice(libro.replace(/\n#,"huella del censo congelado[^\n]*/, ''), 'Cada persona, con su número'), /^cumple: los \d+ salen del barajado/);
  assert.equal(dice(libro.replace(/(la Votación se abrió el )\d\d\/\d\d/, '$131/02'), 'El censo, el del registro'),
    'sin comprobar: el libro no dice cuándo se abrió la Votación');
  assert.match(dice(conLasFilas(libro, (filas) => { for (const f of filas.slice(-2)) f[4] = '9999'; }), 'Cada votante, con su cuenta activada'),
    /^cumple: \d+ votantes del censo, cada cual con el acta/);
});

// La sala no sirve un duelo cuya espera no quepa antes del cierre: uno así
// sumaría visualizaciones sin que nadie pudiera votarlo. El servido a treinta
// y un segundos cuadra; llevado a diez, sacado del mismo sorteo y con su par y
// la cadena rehechos, solo lo delata esa regla.
test('el último duelo que la sala sirve, a treinta y un segundos del cierre, cuadra; uno a diez segundos se delata', () => {
  const documentos = conElUltimoDuelo;
  const r = verificar(documentos);
  assert.equal(r.salida, 0, `sale con 0: ${r.fallan.join('; ')}`);
  assert.deepEqual([r.fallan, r.avisos, r.sinComprobar], [[], [], []], 'nada falla, ni avisa, ni queda sin comprobar');
  const tocado = conLasFilas(documentos.comparaciones.texto, (filas) => {
    const f = filas[filas.length - 1];
    assert.match(f[3], / vs\. /, 'la última fila es su emparejamiento');
    [f[1], f[2]] = despues(f[1], f[2], 21);
    f[5] = parPublicado(f[4], f[3], f[1], f[2]);
  });
  const t = verificar(documentos, { tocar: { comparaciones: tocado } });
  assert.equal(t.salida, 1, 'sale con 1');
  assert.deepEqual(t.fallan, ['Reglas de la Votación: Todo dentro de la Votación'], 'solo falla esa regla');
  assert.match(t.de('Todo dentro de la Votación').detalle,
    /^1 duelo servido a treinta segundos o menos del cierre: la fila \d+$/);
});

test('un olvido que retira una de tres contribuciones baja el techo a 0: la cabecera lo dice desde su acta, y cuadra', () => {
  const r = verificar(conBaja.documentos);
  assert.equal(r.salida, 0, `sale con 0: ${r.fallan.join('; ')}`);
  assert.equal(r.de('El techo sale de la ratio').detalle, '1, por debajo de la ratio de 20: quien firma, con 3 vigentes, solo tiene 1 duelo posible; '
    + `y con los olvidos anteriores al cierre que retiraron una contribución, baja a 0 desde el acta ${conBaja.acta}, con 2 vigentes`);
  assert.equal(r.de('Nadie pasó del techo').detalle, 'con el techo de 1, que bajó 1 vez');
});

// Esa baja, tocada en la cabecera: callada, desde otra acta o a otro techo.
const BAJAS_TOCADAS = [
  ['callada', (t) => t.replace(/\n#,"desde el acta [^\n]*/, ''), /^el olvido del acta \d+ retiró una contribución antes del cierre y deja el techo en 0, y el libro no lo dice$/],
  ['desde otra acta', (t) => t.replace(/desde el acta (\d+) /, (_, n) => `desde el acta ${Number(n) - 1} `), /^el libro lo baja desde el acta \d+ a 0, y el registro lo baja desde la \d+ /],
  ['a otro techo', (t) => t.replace('el techo baja a 0', 'el techo baja a 1'), /^el libro lo baja desde el acta \d+ a 1, y el registro lo baja desde la \d+ .*, a 0$/]
];
for (const [que, tocar, detalle] of BAJAS_TOCADAS) {
  test(`se delata la baja del techo ${que}`, () => {
    const texto = conBaja.documentos.comparaciones.texto, tocado = tocar(texto);
    assert.notEqual(tocado, texto, 'el libro ha cambiado');
    const r = verificar(conBaja.documentos, { tocar: { comparaciones: tocado } });
    assert.equal(r.salida, 1, 'sale con 1');
    const techo = r.de('El techo sale de la ratio');
    assert.equal(techo.estado, 'falla');
    assert.match(techo.detalle, detalle);
  });
}

// El registro tocado y rehecho entero, con los sellos del libro al día: sus
// hojas y su cadena cuadran, y lo delata lo que no se puede rehacer.
const REGISTROS_REHECHOS = [
  // Las dos últimas actas que no comparten su segundo, con la hora cambiada.
  ['una hora del registro anterior a la del acta previa', (actas) => {
    const k = actas.findLastIndex((a, i) => i > 0 && `${a[1]} ${a[2]}` !== `${actas[i - 1][1]} ${actas[i - 1][2]}`);
    [actas[k - 1][1], actas[k - 1][2], actas[k][1], actas[k][2]] = [actas[k][1], actas[k][2], actas[k - 1][1], actas[k - 1][2]];
  }],
  ['una hora del registro que no existe', (actas) => { actas[5][2] = sinHora(actas[5][2]); }],
  ['un acta con el ordinal de la siguiente', (actas) => { actas[5][0] = actas[6][0]; }],
  ['una sal repetida en el registro', (actas) => { actas[6][5] = actas[5][5]; }],
  ['una sal corta en el registro', (actas) => { actas[6][5] = actas[6][5].slice(1); }]
];
for (const [que, cambiar] of REGISTROS_REHECHOS) {
  test(`se delata ${que}, con su cadena y los sellos rehechos`, () => {
    const tocados = conLasActas(concluido.documentos, cambiar);
    const r = verificar(concluido.documentos, { tocar: tocados });
    assert.equal(r.salida, 1, 'sale con 1');
    assert.ok(r.fallan.includes('Registro administrativo: Cada acta, en su orden y con su sal'), r.fallan.join('; '));
    assert.ok(!r.fallan.some((f) => /Cadena sin romper|Ninguna acta cambió|Igual desde/.test(f)), `su cadena, sus hojas y sus sellos cuadran: ${r.fallan.join('; ')}`);
  });
}

// Un acta fechada antes de un hito y que su sello no cuenta: la DEMO la
// firma así si se vuelve atrás en el día con otro comicio de la casa en
// marcha, y también quien la cuele en el registro. Lo dice, sin fallar.
test('un acta que va antes de la apertura y del cierre, tras la última que cuentan sus sellos, se avisa', () => {
  const { administracion } = conLasActas(concluido.documentos, (actas) => {
    const ultima = actas[actas.length - 1], emite = actas.findLast((a) => a[4].startsWith('Emite código personal'));
    actas.push([String(actas.length + 1), ultima[1], ultima[2].replace(/^(\d{2})/, (h) => String(Number(h) + 1).padStart(2, '0')), emite[3], emite[4], 'c0ffee'.padEnd(32, '0'), '', '']);
  });
  const r = verificar(concluido.documentos, { tocar: { administracion } });
  assert.equal(r.salida, 0, `sale con 0: ${r.fallan.join('; ')}`);
  assert.deepEqual(r.avisos, ['Registro administrativo: Igual desde la Votación', 'Registro administrativo: Igual desde el cierre']);
  const apertura = enUTC(votacionDe(concluido.documentos).abre);
  assert.match(r.de('Igual desde la Votación').detalle, new RegExp(`^el acta 250 también va antes de la apertura \\(${apertura}\\), y el sello no la cuenta`));
});

// El calendario, en una zona que el Node que lo ejecuta no conoce, o que ha
// cambiado su horario desde que se hizo: el de un comicio de Ciudad de México en
// verano, con un Node de cuando adelantaba la hora. Se queda sin decidir, y no
// se acusa a nadie; solo se exige que el libro diga el cierre del acta.
test('un calendario que este Node no puede rehacer se avisa; con otro cierre en el libro, falla', () => {
  const { comparaciones } = concluido.documentos, EL_CALENDARIO = 'Registro administrativo: El calendario, de cuatro semanas';
  const unaHoraDespues = { ...comparaciones, texto: comparaciones.texto.replace(/( y se cerró el )(\S+) (\S+)/, (_, antes, dia, hora) => antes + despues(dia, hora, 3600).join(' ')) };
  const otraHora = (actas) => { actas[3][4] = actas[3][4].replace(/T(\d{2})(?=:00:00\.000Z$)/, (_, h) => `T${String(Number(h) + 1).padStart(2, '0')}`); };
  const deQue = (libro, cambiar) => {
    const documentos = { ...concluido.documentos, comparaciones: libro }, r = verificar(documentos, { tocar: conLasActas(documentos, cambiar) });
    return [r.salida, r.fallan, r.avisos, r.de(EL_CALENDARIO).detalle];
  };
  const conocida = deQue(unaHoraDespues, otraHora), desconocida = deQue(comparaciones, (actas) => { actas[3][4] = actas[3][4].replace('(Europe/Madrid)', '(Europe/Nueva)'); });
  assert.deepEqual([conocida.slice(0, 3), desconocida.slice(0, 3)], [[0, [], [EL_CALENDARIO]], [0, [], [EL_CALENDARIO]]]);
  assert.match(conocida[3], /^el acta 4 dice que cierra en UTC el .*, según las zonas horarias de este Node, el .*: o esa zona ha cambiado su horario desde que se hizo este Node, o se tocó el acta\. Lo dice uno más nuevo$/);
  assert.equal(desconocida[3], 'el acta 4 es de la zona «Europe/Nueva», que este Node no conoce: sus fechas las comprueba uno más nuevo');
  assert.deepEqual(deQue(comparaciones, otraHora).slice(0, 3), [1, ['Reglas de la Votación: La Votación, la del calendario'], [EL_CALENDARIO]]);
});

// Las cuentas, en el registro rehecho: vota y firma quien activó su cuenta
// antes, y con un rol de la casa desde entonces hasta el cierre.
const nombrarTecnico = (nombre) => (actas) => { actas.find((a) => a[4].startsWith('Asigna el rol Técnico a '))[4] = `Asigna el rol Técnico a ${nombre}`; };
// El Ateneo, con un acta más en el sello del cierre: la que se le añada en
// plena Votación.
const conUnActaMas = { ...concluido.documentos, comparaciones: { ...concluido.documentos.comparaciones,
  texto: concluido.documentos.comparaciones.texto.replace(/llevaba (\d+) actas al cerrarse/, (_, n) => `llevaba ${Number(n) + 1} actas al cerrarse`) } };
const CON_SU_CUENTA = 'Cada votante, con su cuenta activada';
const CUENTAS_TOCADAS = [
  ['la activación de quien votó, firmada por otra persona', concluido.documentos, (actas) => {
    const { nombre } = quienAgotoSuTecho(concluido.documentos, 20);
    actas.find((a) => a[3] === nombre && a[4] === 'Activa su cuenta con su código personal')[3] = 'Nadie Nuevo';
  }, CON_SU_CUENTA, /^1 número vota sin un acta que active su cuenta antes de su primera fila: \d+$/],
  // Con la cita de su olvido al día.
  ['quien votó sin activar su cuenta y se fue después', conOlvido.documentos, (actas) => {
    const suya = actas.find((a) => a[3] === 'Identidad olvidada' && a[4] === 'Activa su cuenta con su código personal'), olvido = actas.find((a) => a[4].startsWith('Ejerce '));
    suya[4] = 'Crea su cuenta de Participante';
    olvido[4] = olvido[4].replace(new RegExp(`(el acta ${suya[0]} \\(queda con la huella )[0-9a-f]{64}`), `$1${hojaDelActa(suya)}`);
  }, CON_SU_CUENTA, new RegExp(`^1 número vota sin un acta que active su cuenta antes de su primera fila: ${conOlvido.numero}$`)],
  ['quien votó, nombrado Técnico antes de votar', concluido.documentos, (actas) => nombrarTecnico(quienAgotoSuTecho(concluido.documentos, 20).nombre)(actas),
    CON_SU_CUENTA, /^1 número vota con un rol del servicio, que no es de la casa: \d+$/],
  ['quien votó, nombrado Técnico antes del cierre', conUnActaMas, (actas) => {
    const [dia, hora] = votacionDe(concluido.documentos).cierra, { nombre } = quienAgotoSuTecho(concluido.documentos, 20);
    actas.push([String(actas.length + 1), ...despues(dia, hora, -60), 'Dirección de Zovilop', `Asigna el rol Técnico a ${nombre}`, 'c0ffee'.padEnd(32, '0'), '', '']);
  }, CON_SU_CUENTA, /^1 número vota con un rol del servicio, que no es de la casa: \d+$/],
  ['quien firmó una contribución, nombrado Técnico', concluido.documentos, (actas) => {
    const votaron = new Set(delLibro(concluido.documentos.comparaciones).map((f) => f[4]));
    const firma = lineas(concluido.documentos.contribuciones.texto).slice(1).map((l) => celdas(l)[2]).find((n) => !votaron.has(n));
    nombrarTecnico(lineas(concluido.documentos.participantes.texto).map(celdas).find((f) => f[0] === firma)[1])(actas);
  }, 'Cada firma, de quien podía firmar', /^la contribución \d+ la firma el número \d+, que tenía un rol del servicio con la Votación abierta: el servicio no firma$/]
];
// Una prueba por caso. Lo que se toca en el registro, con sus hojas, su cadena
// y sus sellos rehechos, lo delata la regla que se dice, con ese detalle.
function delatan(casos) {
  for (const [que, documentos, cambiar, regla, detalle] of casos) {
    test(`se delata ${que}, con el registro y los sellos rehechos`, () => {
      const r = verificar(documentos, { tocar: conLasActas(documentos, cambiar) });
      assert.equal(r.salida, 1, 'sale con 1');
      const suya = r.de(regla);
      assert.equal(suya.estado, 'falla');
      assert.match(suya.detalle, detalle);
      assert.ok(!r.fallan.some((f) => /Cadena sin romper|Ninguna acta cambió|Igual desde/.test(f)), `su cadena, sus hojas y sus sellos cuadran: ${r.fallan.join('; ')}`);
    });
  }
}
delatan(CUENTAS_TOCADAS);

// Quién pudo firmar cada acta, en el registro de la Coral (`conBaja`): la gobierna
// Rosa Iglesias, Tomás Vela es su Gestor, Ismael Prat vota, Juan Bonito Bueno no
// ha usado su código, el alta de Berta Nogal está en la cola, y Miguel Serrano,
// que desplegó la casa, no es de ella. Las actas que se añaden van tras el
// cierre, donde ningún otro documento las recoge: solo las juzga esa regla.
const conMasActas = (nuevas) => conLasActas(conBaja.documentos, (actas) => {
  const [dia] = votacionDe(conBaja.documentos).cierra, esOlvido = (a) => a[4].startsWith('Ejerce ');
  const suyas = nuevas.map(([firma, accion], k) => [String(actas.length + k + 1), dia, `23:00:${String(k).padStart(2, '0')}`, firma, accion, String(k).padStart(32, 'c'), '', '']);
  // Las de quien se va con un olvido: tachadas, con otra sal y citadas. Si se
  // van dos, cada acta dice de quién es, del primer olvido, del segundo o de
  // los dos («12»).
  for (const [n, olvido] of suyas.filter(esOlvido).entries()) {
    const tachadas = suyas.filter((a, k) => !esOlvido(a) && `${a[3]} ${a[4]}`.includes('Identidad olvidada') && (nuevas[k][2] ?? '1').includes(String(n + 1)));
    for (const a of tachadas) a[6] = 'e'.repeat(64);
    if (tachadas.length) olvido[4] += `; cambia ${tachadas.map((a) => `el acta ${a[0]} (queda con la huella ${hojaDelActa(a)})`).join(', ').replace(/, (?=[^,]*$)/, ' y ')}`;
  }
  actas.push(...suyas);
});
const DIRECCION = 'Dirección de Zovilop', TECNICO = 'Miguel Serrano';
const RELEVO = 'Releva de la anfitrionía a Rosa Iglesias: Lo pide la junta', VISITA = 'Inicia la visita a «Coral de Torrecierzo»: Soporte';
test('una visita con su relevo, los cargos, un alta que va y vuelve, una corrección y el marco los firma quien podía', () => {
  const r = verificar(conBaja.documentos, { tocar: conMasActas([
    [TECNICO, VISITA], [TECNICO, RELEVO], [TECNICO, 'Asigna el rol Anfitrión a Tomás Vela'], [TECNICO, 'Finaliza la visita'],
    ['Tomás Vela', 'Asigna el rol Gestor a Ismael Prat'], ['Ismael Prat', 'Declina el alta de Berta Nogal: No consta en la lista'],
    ['Ismael Prat', 'Devuelve a la cola el alta de Berta Nogal'], ['Ismael Prat', 'Corrige el vínculo de Juan Bonito Bueno: General → Secretaría'],
    ['Juan Bonito Bueno', 'Agota los intentos de su código personal, que queda anulado: el alta vuelve a la cola'],
    ['Ismael Prat', 'Emite código personal para Juan Bonito Bueno'], ['Tomás Vela', 'Asigna el rol Participante a Ismael Prat'],
    ['Tomás Vela', 'Renueva la clave de alta'], [DIRECCION, 'Asigna el rol Técnico a Ismael Prat'],
    // Con la frase que escribe la aplicación, también para el precio y su
    // moneda.
    [DIRECCION, actaDelMarco(cambiosDelMarco(MARCO_POR_DEFECTO, { ...MARCO_POR_DEFECTO, umbralParticipacionMin: 55, precioMaxPorUsuario: 2.5, moneda: 'USD' }))]
  ]) });
  assert.deepEqual([r.salida, r.fallan], [0, []], r.informe.comprobaciones.find((c) => c.estado === 'falla')?.detalle);
});
// Cada acta que nadie pudo firmar así, con su porqué.
const CON_SU_CODIGO = [['Tomás Vela', 'Coteja el vínculo de Berta Nogal: General'], ['Tomás Vela', 'Emite código personal para Berta Nogal']];
const SIN_PODER_FIRMARSE = [
  ['un cotejo de quien no coteja', [['Ismael Prat', 'Coteja el vínculo de Berta Nogal: General']], 'la firma solo un Gestor o el Anfitrión, con su cuenta activada'],
  ['un vínculo que se leería como dos', [['Tomás Vela', 'Coteja el vínculo de Berta Nogal: Coro, Secretaría']], 'ese vínculo se leería como un ámbito'],
  ['un vínculo que se llama como toda la casa', [['Tomás Vela', 'Corrige el vínculo de Juan Bonito Bueno: General → Toda la Organizacion']], 'ese vínculo se leería como un ámbito'],
  ['un código de quien lo recibe', [['Tomás Vela', 'Emite código personal para Tomás Vela']], 'nadie la firma sobre su propia cuenta'],
  ['el cotejo de una cuenta que nadie creó', [['Tomás Vela', 'Coteja el vínculo de Nadie Nuevo: General']], 'esa cuenta no existía'],
  ['un segundo cotejo', [['Tomás Vela', 'Coteja el vínculo de Ismael Prat: General']], 'esa cuenta ya tenía un vínculo cotejado'],
  ['una corrección que parte de otro vínculo', [['Tomás Vela', 'Corrige el vínculo de Ismael Prat: Secretaría → General']], 'esa cuenta no tenía el vínculo que corrige'],
  ['un código sin cotejo', [['Tomás Vela', 'Emite código personal para Berta Nogal']], 'el vínculo de esa cuenta no estaba cotejado'],
  ['un código para una cuenta activada', [['Tomás Vela', 'Emite código personal para Ismael Prat']], 'esa cuenta estaba activada'],
  ['una activación sin código', [['Berta Nogal', 'Activa su cuenta con su código personal']], 'su cuenta no tenía un código sin usar'],
  ['un alta de quien ya la tenía', [['Ismael Prat', 'Crea su cuenta de Participante']], 'quien la firma ya tenía su cuenta'],
  ['un alta de la Dirección', [[DIRECCION, 'Crea su cuenta de Participante']], 'el servicio no tiene cuenta en ninguna casa'],
  ['un alta del servicio', [['Servicio Zovilop', 'Crea su cuenta de Participante']], 'el servicio no tiene cuenta en ninguna casa'],
  ['un alta declinada con su código', [...CON_SU_CODIGO, ['Tomás Vela', 'Declina el alta de Berta Nogal: No consta']], 'esa alta no estaba en la cola'],
  ['un alta declinada de quien tiene un cargo', [...CON_SU_CODIGO, ['Rosa Iglesias', 'Asigna el rol Gestor a Berta Nogal'],
    ['Berta Nogal', 'Agota los intentos de su código personal, que queda anulado: el alta vuelve a la cola'], ['Tomás Vela', 'Declina el alta de Berta Nogal: No consta']],
  'esa persona era Gestor, y antes se le releva de su cargo'],
  ['la vuelta a la cola de un alta que nadie declinó', [['Tomás Vela', 'Devuelve a la cola el alta de Berta Nogal']], 'esa alta no estaba declinada'],
  ['un Gestor nombrado por otro', [['Tomás Vela', 'Asigna el rol Gestor a Ismael Prat']], 'no le correspondía dar ese rol'],
  ['un rol para quien firma', [['Rosa Iglesias', 'Asigna el rol Gestor a Rosa Iglesias']], 'nadie se da un rol a sí mismo'],
  ['el rol que ya tenía', [['Rosa Iglesias', 'Asigna el rol Gestor a Tomás Vela']], 'esa persona ya tenía ese rol'],
  ['un rol que no existe', [[DIRECCION, 'Asigna el rol Presidente a Tomás Vela']], 'ese rol no lo da nadie'],
  ['un Gestor sin cotejar', [['Rosa Iglesias', 'Asigna el rol Gestor a Berta Nogal']], 'su cuenta no estaba cotejada'],
  ['un Técnico sin activar', [[DIRECCION, 'Asigna el rol Técnico a Juan Bonito Bueno']], 'su cuenta no estaba activada'],
  ['un segundo Anfitrión', [[DIRECCION, 'Asigna el rol Anfitrión a Tomás Vela']], 'al Anfitrión se le releva antes, con su acta'],
  ['un relevo sin su nombramiento', [[DIRECCION, RELEVO], [DIRECCION, 'Asigna el rol Gestor a Ismael Prat']], 'en el acta siguiente ha de nombrar Anfitrión a otra persona'],
  ['el relevo de quien no lo era', [[DIRECCION, RELEVO.replace('Rosa Iglesias', 'Tomás Vela')], [DIRECCION, 'Asigna el rol Anfitrión a Ismael Prat']], 'esa persona no era el Anfitrión'],
  ['el relevo de un Técnico que no está de visita', [[TECNICO, RELEVO], [TECNICO, 'Asigna el rol Anfitrión a Tomás Vela']], 'la firma solo la Dirección, o un Técnico de visita'],
  ['una visita de un miembro de la casa', [['Ismael Prat', VISITA]], 'la firma solo un Técnico'],
  ['una visita a otra casa', [[TECNICO, VISITA.replace('Coral de Torrecierzo', 'Ateneo de Valdebruma')]], 'la casa no se llamaba así'],
  ['una visita con otra abierta', [[TECNICO, VISITA], ['Irene Sanz', VISITA]], 'otra visita seguía abierta'],
  ['el fin de una visita que no empezó', [[TECNICO, 'Finaliza la visita']], 'quien la firma no estaba de visita'],
  ['la clave renovada por un Gestor', [['Tomás Vela', 'Renueva la clave de alta']], 'la firma solo el Anfitrión, con su cuenta activada'],
  ['el marco actualizado por el Anfitrión', [['Rosa Iglesias', 'Actualiza el marco del servicio: umbral mínimo de participación del 50 % al 55 %']], 'la firma solo la Dirección'],
  ['un ámbito de nacimiento sin su convocatoria', [['Rosa Iglesias', 'Declara su ámbito: Secretaría']], 'el ámbito con que nace un comicio va con su convocatoria'],
  ['el olvido de una Gestora a la que nadie relevó', [['Identidad olvidada', 'Crea su cuenta de Participante'], ['Tomás Vela', 'Coteja el vínculo de Identidad olvidada: General'],
    ['Tomás Vela', 'Emite código personal para Identidad olvidada'], ['Rosa Iglesias', 'Asigna el rol Gestor a Identidad olvidada'], ['Identidad olvidada', 'Ejerce el derecho al olvido']],
  'quien se fue era Gestor, y antes se le releva de su cargo'],
  ['un olvido que no cita ningún alta', [['Identidad olvidada', 'Ejerce el derecho al olvido']], 'no cita el alta de quien se fue'],
  ['un Técnico de la casa hecho Anfitrión en una visita', [[DIRECCION, 'Asigna el rol Técnico a Ismael Prat'], [TECNICO, VISITA], [TECNICO, RELEVO],
    [TECNICO, 'Asigna el rol Anfitrión a Ismael Prat']], 'no le correspondía dar ese rol'],
  ['un código para la identidad olvidada, que ningún olvido cita', [['Tomás Vela', 'Emite código personal para Identidad olvidada']], 'esa cuenta no existía'],
  ['un acta que la aplicación no escribe', [[DIRECCION, 'Da por buena la clasificación']], 'la aplicación no escribe ninguna acta así'],
  ['un marco que dice algo más', [[DIRECCION, 'Actualiza el marco del servicio y anula un voto']], 'la aplicación no escribe ninguna acta así'],
  ['un alta declinada sin motivo', [['Tomás Vela', 'Declina el alta de Berta Nogal: ']], 'empieza o acaba con un espacio'],
  ['un nombre que se lee como el de la Dirección', [['Dirección\u200B de Zovilop', VISITA]], 'lleva algo que no se ve'],
  ['un segundo despliegue', [[DIRECCION, 'Despliega la casa «Coral de Torrecierzo» y asigna el rol Anfitrión a Tomás Vela']],
    'el registro empieza con el despliegue de la casa, que se firma a la vez que el cotejo y el código de quien la funda, y una vez']
];
const QUIEN_FIRMA = 'Registro administrativo: Cada acto de la casa, de quien podía firmarlo';
for (const [que, nuevas, porque] of SIN_PODER_FIRMARSE) {
  test(`el registro delata ${que}, con sus hojas, su cadena y los sellos rehechos`, () => {
    const r = verificar(conBaja.documentos, { tocar: conMasActas(nuevas) });
    assert.deepEqual([r.salida, r.fallan], [1, [QUIEN_FIRMA]]);
    assert.ok(r.de(QUIEN_FIRMA).detalle.endsWith(`, no pudo firmarse: ${porque}`), porque);
  });
}
// Quien está en el censo publicado agota su código y vuelve a la cola, pero no se
// le declina: lo dice el censo, con el sello de la apertura.
test('el censo delata un alta declinada tras publicarse con ella, con el registro rehecho', () => {
  const r = verificar(conBaja.documentos, { tocar: conMasActas([['Juan Bonito Bueno', 'Agota los intentos de su código personal, que queda anulado: el alta vuelve a la cola'],
    ['Tomás Vela', 'Declina el alta de Juan Bonito Bueno: No consta']]) });
  assert.deepEqual([r.salida, r.fallan], [1, ['Censo: El censo, el del registro']]);
  assert.match(r.de('El censo, el del registro').detalle, /^«Juan Bonito Bueno» \(número \d+\) figura en el censo, y su alta se declinó después de publicarse: ya no se podía$/);
});
// Y las que van en su sitio, cambiadas ahí.
const FUERA_DE_SITIO = [
  ['una casa que despliega quien la gobierna', (actas) => { for (const a of actas.slice(0, 6)) if (a[3] === TECNICO) a[3] = 'Rosa Iglesias'; }, /: nadie funda una casa a su nombre$/],
  ['el ámbito de otro comicio', (actas) => { actas[8][4] = 'Declara el ámbito de «Junta de temporada»: Toda la organización'; }, /: el comicio no se llamaba así$/],
  ['un ámbito que mete a quien ya está dentro', (actas) => { actas[8][4] = 'Declara el ámbito de «Repertorio de temporada»: Toda la organización · dentro pese al ámbito: Ismael Prat'; },
    /: ese ámbito repite algo, o nombra a quien ya está dentro$/],
  ['un ámbito que deja fuera dos veces a alguien', (actas) => { actas[8][4] = 'Declara el ámbito de «Repertorio de temporada»: Toda la organización · fuera pese al ámbito: Berta Nogal, Berta Nogal'; },
    /: ese ámbito repite algo, o nombra a quien ya está dentro$/],
  ['un alta antes de abrirse el Registro', (actas) => { [actas[9][1], actas[9][2]] = despues(actas[8][1], actas[8][2], 1); }, /«Crea su cuenta de Participante».*: la casa no tenía ningún comicio en su Registro$/],
  ['un código antes que su cotejo', (actas) => { [actas[19][4], actas[20][4]] = [actas[20][4], actas[19][4]]; }, /«Emite código.*: el vínculo de esa cuenta no estaba cotejado$/]
];
for (const [que, cambiar, detalle] of FUERA_DE_SITIO) {
  test(`el registro delata ${que}, rehecho entero`, () => {
    const r = verificar(conBaja.documentos, { tocar: conLasActas(conBaja.documentos, cambiar) });
    assert.deepEqual([r.salida, r.fallan], [1, [QUIEN_FIRMA]]);
    assert.match(r.de(QUIEN_FIRMA).detalle, detalle);
  });
}

test('el registro delata a quien funda la casa si su cotejo lo firma otra persona, si su código va después o si se llama como el servicio', () => {
  const dice = (cambiar) => verificar(conBaja.documentos, { tocar: conLasActas(conBaja.documentos, cambiar) }).de(QUIEN_FIRMA).detalle;
  for (const cambiar of [(actas) => { actas[1][3] = 'Ismael Prat'; }, (actas) => { [actas[2][1], actas[2][2]] = despues(actas[2][1], actas[2][2], 1); }]) {
    assert.match(dice(cambiar), /: el registro empieza con el despliegue de la casa, que se firma a la vez que el cotejo /);
  }
  assert.match(dice((actas) => { for (const a of actas) for (const k of [3, 4]) a[k] = a[k].replace('Rosa Iglesias', 'Servicio Zovilop'); }),
    /: el nombre de quien la funda se leería como un ámbito o como el servicio$/);
});

// Se van dos personas a las que nombran las mismas actas: el Gestor que cotejó
// y alguien a quien cotejó. Ninguna acta dice cuál es cada una, pero solo de un
// modo pudieron firmarse. Si caben dos, se avisa, y desde ahí solo se delata lo
// que la aplicación no escribe.
test('el acta que tacharon dos olvidos se juzga con quien pudo firmarla; si no se sabe quién es quién, se avisa', () => {
  const YA_NO = 'Identidad olvidada', EL_CODIGO = 'Emite código personal para Identidad olvidada', ACTIVA = 'Activa su cuenta con su código personal';
  const elPrimero = [[YA_NO, 'Crea su cuenta de Participante', '1'], ['Tomás Vela', 'Coteja el vínculo de Identidad olvidada: General', '1'], ['Tomás Vela', EL_CODIGO, '1'],
    [YA_NO, ACTIVA, '1'], ['Rosa Iglesias', 'Asigna el rol Gestor a Identidad olvidada', '1']];
  const elSegundo = [[YA_NO, 'Crea su cuenta de Participante', '2'], [YA_NO, 'Coteja el vínculo de Identidad olvidada: General', '12'], [YA_NO, EL_CODIGO, '12'], [YA_NO, ACTIVA, '2']];
  const con = (entreMedias, alIrse = [['Rosa Iglesias', 'Asigna el rol Participante a Identidad olvidada', '1']]) => {
    const r = verificar(conBaja.documentos, { tocar: conMasActas([...elPrimero, ...elSegundo, ...entreMedias, ...alIrse, [YA_NO, 'Ejerce el derecho al olvido'], [YA_NO, 'Ejerce el derecho al olvido']]) });
    return [r.fallan, r.de(QUIEN_FIRMA).estado, r.de(QUIEN_FIRMA).detalle.replace(/^.*?(?:no pudo firmarse: |el registro)/, '')];
  };
  assert.deepEqual(con([]), [[], 'cumple', '']);
  assert.deepEqual(con([[YA_NO, 'Asigna el rol Técnico a Identidad olvidada', '12']]), [[QUIEN_FIRMA], 'falla', 'no le correspondía dar ese rol']);
  // Dos Gestores con el mismo vínculo: cualquiera pudo corregir el del otro.
  const dudosa = [['Rosa Iglesias', 'Asigna el rol Gestor a Identidad olvidada', '2'], [YA_NO, 'Corrige el vínculo de Identidad olvidada: General → Coro', '12'], [YA_NO, 'Renueva la clave de alta', '1']];
  const seVan = ['1', '2'].map((n) => ['Rosa Iglesias', 'Asigna el rol Participante a Identidad olvidada', n]);
  assert.deepEqual(con(dudosa, seVan).slice(0, 2), [[], 'aviso']);
  assert.match(con(dudosa, seVan)[2], /^; pero el acta \d+ nombra a varias personas que se fueron con un olvido, no se sabe quién es cada cual, y lo que hicieron después no se juzga$/);
  assert.deepEqual(con([...dudosa, [YA_NO, 'Da por buena la clasificación', '1']], seVan), [[QUIEN_FIRMA], 'falla', 'la aplicación no escribe ninguna acta así']);
});

test('tras un olvido, la contribución de quien se fue sigue firmada si se cambia de fila: se delata', () => {
  const ls = lineas(conOlvido.documentos.contribuciones.texto), filas = ls.slice(1).map(celdas);
  const retirada = filas.find((f) => f[1] === '[Retirada por su autor]'), otra = filas.find((f) => f !== retirada);
  [retirada[2], otra[2]] = [otra[2], retirada[2]];
  const r = verificar(conOlvido.documentos, { tocar: { contribuciones: [ls[0], ...filas.map(linea)].join('\n') } });
  assert.equal(r.salida, 1, 'sale con 1');
  const regla = r.de('Cada firma, de quien podía firmar');
  assert.equal(regla.estado, 'falla');
  assert.match(regla.detalle, /sigue firmada por el número \d+, que ejerció el olvido: se retira con él$/);
});

// Una contribución que nombra a otra persona, tan larga como admite el comicio,
// firmada en la Comisión. `seOlvida`, el olvido de alguien de la casa; `suHoja`,
// lo que guarda el dispositivo de quien la firmó, y `ajena`, otra persona, a la
// que no nombra ninguna.
const conUnaCita = () => {
  const s = fachada();
  const id = Object.values(s._comicios()).find((c) => c.nombre === 'Comisión de local y servicios').id;
  assert.equal(s.entrarConRol('Anfitrión', id), true);
  const cuentas = s.cuentasDe(s.casaActiva()), firmantes = new Set(s.comicio(id).contribuciones.map((c) => c.firmante));
  const [firma, nombrada, ajena] = s._censoNumerado().map((u) => u.nombre).filter((n) => cuentas[n]?.estado === 'VERIFICADA' && cuentas[n].rol === 'Participante' && !firmantes.has(n));
  s._sesion.set({ nombre: firma, puesto: 'Participante', comicio: id, modoParticipacion: false });
  s.abrirSalaDeFirma();
  s.saltarEsperaDeFirmaEnLaDemo();
  assert.equal(s.publicar(`Propongo que ${nombrada} coordine el grupo de trabajo`.padEnd(s.config().maxCaracteres, '.'), firma), 'ok');
  const { hoja, sal, texto } = s.comicio(id).contribuciones.find((c) => c.firmante === firma);
  const suHoja = ficheroDeComprobantes(comprobantesDe({ comicio: s.nombreDelComicio(), casa: s.nombreDeLaCasa(), persona: firma },
    { acuse: null, justificantes: null, testigo: null, hoja: { de: firma, comicio: id, hoja, sal, texto }, registro: null }));
  const seOlvida = (n) => {
    s._sesion.set({ nombre: n, puesto: 'Participante', comicio: id, modoParticipacion: false });
    assert.equal(s.ejercerElOlvido(), 'ok');
    assert.equal(s.entrarConRol('Anfitrión', id), true);
  };
  return { s, id, firma, nombrada, ajena, suHoja, seOlvida };
};
const CON_SU_FIRMA = 'Contribuciones: Cada texto, con su firma';

// El olvido de la nombrada, en plena Votación, la tacha y la cita con la huella
// de cómo queda. El de quien la firmó, tras el cierre, la retira. Transparencia
// la lee igual que el verificador. Antes de la Votación se fue otra persona, a
// la que no nombra ninguna.
test('la contribución que un olvido tachó cuadra, y también retirada después por otro; con otra firma, con el nombre de nuevo, sin su sal o con otro texto, no', () => {
  const { s, id, firma, nombrada, ajena, suHoja, seOlvida } = conUnaCita();
  const enLaSala = (d, contribuciones = d.contribuciones.texto) => {
    const { actaDeLaSemilla, sellos } = leerLibro(d.comparaciones.texto);
    return hojasQueNoSalen(leerLista(contribuciones), nombresDelCenso(d.participantes.texto), olvidosDelRegistro(d.administracion.texto),
      { tras: actaDeLaSemilla, hasta: sellos.votacion.actas });
  };
  seOlvida(ajena);
  while (s.faseDe(id) !== 'Votación') s.viajarDias(1);
  seOlvida(nombrada);
  concluir(s);
  const documentos = documentosDe(s), tachada = verificar(documentos, { comprobantes: suHoja });
  assert.deepEqual([tachada.salida, tachada.fallan, tachada.avisos], [0, [], ['Censo: El censo da su huella']]);
  assert.equal(tachada.de(CON_SU_FIRMA).detalle, '3 contribuciones, 1 que cambió un olvido');
  // Con la marca, más larga que el nombre, pasa del máximo con que se firmó.
  assert.match(tachada.de('Cada texto, en una línea, sin caracteres invisibles y dentro de su largo').detalle, /^3 textos, de 11 a 400 caracteres, el máximo de su configuración; sin medir, 1 que tachó un olvido$/);
  assert.equal(enLaSala(documentos), 0);
  // Quien la firmó, con lo que guardó, ve que solo cambió el nombre.
  const suya = `Comprobantes de ${firma}: Su hoja, como la firmó`;
  assert.match(tachada.de(suya).detalle, /^la \d, a su nombre, con su texto tachado por un olvido$/);
  // Atribuida a quien no firmó ninguna, o con el nombre de nuevo, no da la
  // huella que le puso el olvido. Ni vale sin su sal, como si la hubiera tachado
  // el de antes de que tuviera número.
  const ls = lineas(documentos.contribuciones.texto), k = ls.findIndex((l) => l.includes('Identidad olvidada coordine')), f = celdas(ls[k]);
  const conLaFila = (cambios) => [...ls.slice(0, k), linea(Object.assign([...f], cambios)), ...ls.slice(k + 1)].join('\n'), firman = new Set(ls.map((l) => celdas(l)[2]));
  const otra = lineas(documentos.participantes.texto).map(celdas).find(([n, nombre]) => n !== 'ID' && !firman.has(n) && nombre !== 'Identidad olvidada')[0];
  for (const cambios of [{ 2: otra }, { 1: f[1].replace('Identidad olvidada', nombrada) }, { 3: '' }]) {
    const contribuciones = conLaFila(cambios), r = verificar(documentos, { tocar: { contribuciones } });
    assert.ok(r.fallan.includes(CON_SU_FIRMA), r.fallan.join('; '));
    assert.equal(enLaSala(documentos, contribuciones), 1);
  }
  // Ni es la que firmó con otro principio, con otro final o con diez nombres
  // tachados, que se dice al momento: probar cada reparto no acabaría.
  for (const texto of [f[1].replace('Propongo', 'Pregunto'), `${f[1]} Y más.`, `Propongo que ${Array(10).fill('Identidad olvidada').join('.')}, y nada más.`]) {
    assert.equal(verificar(documentos, { tocar: { contribuciones: conLaFila({ 1: texto }) }, comprobantes: suHoja }).de(suya).detalle, `la lista no lleva su hoja a su nombre con lo que firmó${DE_ANTES}`);
  }
  // Reescrita con la cita del olvido al día y todo lo demás rehecho, solo lo
  // sabe quien la firmó.
  const texto = f[1].replace('coordine el grupo', 'disuelva el grupo');
  const reescrita = { ...conLasActas(documentos, (actas) => {
    const olvido = actas.find((a) => a[4].includes(`la contribución ${f[0]} (`));
    olvido[4] = olvido[4].replace(new RegExp(`(la contribución ${f[0]} \\(queda con la huella )[0-9a-f]{64}`), `$1${hojaDe([, texto, ...f.slice(2)], documentos)}`);
  }), contribuciones: conLaFila({ 1: texto }), referentes: documentos.referentes.texto.replace(f[1], texto) };
  assert.deepEqual(verificar(documentos, { tocar: reescrita }).fallan, []);
  assert.deepEqual(verificar(documentos, { tocar: reescrita, comprobantes: suHoja }).fallan, [suya]);
  seOlvida(firma);
  const retirada = documentosDe(s), r = verificar(retirada);
  assert.equal(r.salida, 0, `sale con 0: ${r.fallan.join('; ')}`);
  assert.equal(enLaSala(retirada), 0);
  assert.match(retirada.contribuciones.texto, /"\[Retirada por su autor\]","\d+","",/, 'y la suya va retirada');
});

// En la Publicación, la lista no tiene números, y el olvido no la cita.
test('la contribución que un olvido tachó antes de tener número se avisa, sin fallar, y la confirma quien la firmó', () => {
  const { s, firma, nombrada, suHoja, seOlvida } = conUnaCita();
  assert.equal(s.fase(), 'Publicación');
  seOlvida(nombrada);
  concluir(s);
  const r = verificar(documentosDe(s), { comprobantes: suHoja });
  assert.deepEqual([r.salida, r.fallan], [0, []]);
  assert.ok(r.avisos.includes(CON_SU_FIRMA), r.avisos.join('; '));
  assert.match(r.de(CON_SU_FIRMA).detalle, /^3 contribuciones, 1 que cambió un olvido; la \d lleva un nombre tachado antes de tener número, .*: quien la firmó confirma, con sus comprobantes, que solo cambió el nombre y que la firma es la suya$/);
  assert.match(r.de(`Comprobantes de ${firma}: Su hoja, como la firmó`).detalle, /, con su texto tachado por un olvido$/);
});

test('un nombre del comicio con algo que no se ve no vale, aunque el registro lo diga igual; con lo que admite la aplicación, sí', () => {
  const llamado = (nombre) => {
    const tocados = conLasActas(concluido.documentos, (actas) => {
      actas.find((a) => a[4] === 'Renombra el comicio «Primer comicio» como «Asamblea general»')[4] = `Renombra el comicio «Primer comicio» como «${nombre}»`;
    });
    tocados.comparaciones = tocados.comparaciones.replace('#,"comparaciones · Asamblea general · ', `#,"comparaciones · ${nombre} · `);
    const r = verificar(concluido.documentos, { tocar: tocados }), { estado, detalle } = r.de('De qué comicio y casa es');
    return [r.salida, estado, detalle];
  };
  assert.deepEqual(llamado('Asamblea\u200B general'), [1, 'falla', 'su primera línea lleva algo que no se ve']);
  // Un emoji unido, uno con su selector y uno pedido como signo, una tecla, una
  // bandera, el persa, el devanagari y un ideograma, cada uno con lo suyo.
  const admitido = '👩\u200D💻 ❤\uFE0F ©\uFE0E 8\uFE0F\u20E3 🏴\u{E0067}\u{E0062}\u{E0073}\u{E0063}\u{E0074}\u{E007F} می\u200Cخواهم क्\u200Dष 葛\u{E0100}城';
  assert.equal(enUnaLinea(admitido), admitido, 'la aplicación lo guarda tal cual');
  assert.deepEqual(llamado(admitido), [0, 'cumple', `«${admitido}», de «Ateneo de Valdebruma», como los llama hoy el registro`]);
});

// El ejercicio de la guía de auditoría («Un ejercicio: cambiar un voto», en
// `auditoria.md`), con los documentos que dice, los de Prioridades del barrio
// en su Clasificación: la primera fila «Gana …» del libro, del revés. La guía
// cuenta lo que sale con la siembra de hoy; si un cambio en los votos
// sembrados o en el verificador lo mueve, esta unitaria lo dice, y la guía se
// reescribe con ella.
test('el ejercicio de la guía de auditoría: un voto del revés rompe la cadena, el sorteo y la clasificación; rehechos los eslabones, siguen el sorteo, la clasificación y la huella anotada', () => {
  // Lo que cuenta la guía, con sus palabras.
  const guia = readFileSync(new URL('../../auditoria.md', import.meta.url), 'utf8').replace(/\s+/g, ' ');
  const ejercicio = guia.slice(guia.indexOf('## Un ejercicio: cambiar un voto'), guia.indexOf('## Lo que el libro deja ver'));
  for (const dice of ['`comparaciones-prioridades-del-barrio.csv`', 'En la primera fila «Gana …», cambia el número por el de la otra contribución de su duelo',
    'Guárdalo sin un salto de línea al final', '`nano -L`', '`:set nofixeol`', 'Fallan tres reglas.',
    'Si el editor añadió el salto de línea, falla además el formato del libro.',
    'la cadena vuelve a cuadrar, pero el sorteo y la clasificación siguen fallando', 'la huella del archivo ya no es la que se publicó al cierre']) {
    assert.ok(ejercicio.includes(dice), `la guía dice: ${dice}`);
  }
  assert.equal(deClasificacion.comparaciones.fichero, 'comparaciones-prioridades-del-barrio.csv', 'el libro es el que nombra la guía');
  const libro = deClasificacion.comparaciones.texto, ls = lineas(libro);
  const filas = ls.slice(ls.findIndex((l) => l.startsWith('"ID"')) + 1).map(celdas);
  // La primera fila «Gana …», y su duelo: la fila anterior, con el mismo «Par».
  const i = filas.findIndex((f) => f[3].startsWith('Gana ')), [voto, duelo] = [filas[i], filas[i - 1]];
  assert.deepEqual([voto[0], voto[3], duelo[3], duelo[5] === voto[5]], ['2', 'Gana 12', '7 vs. 12', true],
    'la primera fila «Gana …» es la 2, la del duelo de la fila anterior');
  const fallos = (r) => r.informe.comprobaciones.filter((c) => c.estado === 'falla').map((c) => `${c.grupo}: ${c.regla}: ${c.detalle}`);

  // Fallan tres reglas: la cadena se rompe en esa fila, un emparejamiento
  // posterior deja de salir del sorteo y la clasificación ya no sale del libro.
  const roto = verificar(deClasificacion, { tocar: { comparaciones: conUnVotoDelReves(libro) } });
  assert.equal(roto.salida, 1, 'sale con 1');
  assert.deepEqual(roto.fallan,
    ['Libro de Comparaciones: Cadena sin romper', 'Sorteo: Cada emparejamiento sale del sorteo', 'Referentes: La clasificación sale del libro'],
    'fallan las tres reglas que dice la guía, y ninguna más');
  const [cadena, sorteo, clasificacion] = fallos(roto);
  assert.match(cadena, /: 1 eslabón roto, el primero en la fila 2$/, 'la cadena se rompe en la fila del voto');
  const posterior = /: la fila (\d+) \(«\d+ vs\. \d+»\) no sale del sorteo/.exec(sorteo);
  assert.ok(posterior && Number(posterior[1]) > 2, `el emparejamiento que deja de salir es posterior: ${sorteo}`);
  assert.match(clasificacion, /: el puesto \d+ no es el que sale del libro: su «(Pts|Vis|ID|Contribución|Firma)» es «[^»]*», y del libro sale «[^»]*»$/,
    'y la clasificación publicada ya no sale del libro, con la columna que lo delata');

  // Con el salto de línea al final que añaden nano o vim si no se les dice que
  // no, falla además el formato del libro, y nada más.
  const conSalto = verificar(deClasificacion, { tocar: { comparaciones: `${conUnVotoDelReves(libro)}\n` } });
  assert.deepEqual(conSalto.fallan, ['Documentos: el libro de Comparaciones, en su formato', ...roto.fallan],
    'con el salto de línea, falla además el formato del libro, como dice la guía');
  assert.match(fallos(conSalto)[0], /acaba con un salto de línea/, 'y el informe dice por qué');

  // Rehechos los eslabones desde esa fila, la cadena cuadra, pero el sorteo y
  // la clasificación siguen fallando, y la huella del libro que se publicó al
  // cierre ya no es la del archivo.
  const rehecho = verificar(deClasificacion, { tocar: { comparaciones: conUnVotoDelReves(libro, { encadenar: true }) },
    opciones: ['--huella', sha256(libro)] });
  assert.equal(rehecho.salida, 1, 'sale con 1');
  assert.deepEqual(rehecho.fallan.map((f) => f.replace(/ [0-9a-f]{16}…$/, '')),
    ['Documentos: La huella anotada', 'Sorteo: Cada emparejamiento sale del sorteo', 'Referentes: La clasificación sale del libro'],
    'con la cadena rehecha, fallan el sorteo, la clasificación y la huella anotada al cierre');
  assert.deepEqual(fallos(rehecho).slice(1), [sorteo, clasificacion], 'el sorteo y la clasificación fallan donde fallaban');
});

test('cada texto cabe en el máximo de caracteres de la configuración del comicio; uno más largo, con su hoja rehecha, no', () => {
  const limpio = verificar(deClasificacion);
  assert.equal(limpio.salida, 0, `sale con 0: ${limpio.fallan.join('; ')}`);
  const de = (r) => r.de('Cada texto, en una línea, sin caracteres invisibles y dentro de su largo');
  assert.match(de(limpio).detalle, /, de 11 a 400 caracteres, el máximo de su configuración$/);
  const largo = conElTexto(deClasificacion, (x) => `${x} ${'Y lo repito: '.repeat(40)}`.trim());
  const r = verificar(deClasificacion, { tocar: { contribuciones: largo } });
  assert.equal(r.salida, 1, 'sale con 1');
  assert.equal(de(r).estado, 'falla');
  assert.match(de(r).detalle, /^el texto de la contribución \d+ tiene \d+ caracteres, y el comicio admitía 400$/);
});

// La configuración, en el registro rehecho: la que declara el comicio al
// nacer y cada cambio como lo escribe la aplicación, desde la cifra que tenía
// y a su tiempo; la ratio del libro y el umbral de Referentes, los que regían
// al abrirse la Votación. La de Puente Verde la declara el acta 6 y la cambia
// la 10: la ratio de 20 a 15 y el máximo de 500 a 400.
const CONFIGURACION = 'Actualiza la configuración del comicio: votos por participante de 20 a 15; máximo de caracteres de 500 a 400';
const configurada = (accion) => (actas) => { actas.find((a) => a[4] === CONFIGURACION)[4] = accion; };
const DECLARADA = 'Declara la configuración del comicio: 20 votos por participante, un máximo de 500 caracteres y un umbral de participación del 60 %';
const declarada = (accion) => (actas) => { actas.find((a) => a[4] === DECLARADA)[4] = accion; };
// Un acta que también firma la Dirección, en su sitio: nada la declara.
const SIN_DECLARAR = declarada('Actualiza el marco del servicio: umbral mínimo de participación del 50 % al 55 %');
// Un acta más al final del registro, tras el cierre de su Votación.
const otraActa = (accion, cuando) => (actas) => {
  actas.push([String(actas.length + 1), ...cuando, actas[actas.length - 1][3], accion, 'c0ffee'.padEnd(32, '0'), '', '']);
};
// Un día después del cierre de su Votación.
const trasElCierre = (documentos) => despues(...votacionDe(documentos).cierra, 24 * 3600);
const TRAS_EL_CIERRE_DEL_BARRIO = trasElCierre(deClasificacion), TRAS_EL_CIERRE_DEL_ATENEO = trasElCierre(concluido.documentos);
const CONFIGURACIONES_TOCADAS = [
  ['una cifra que no cambia', deClasificacion, configurada(`${CONFIGURACION}; umbral de participación del 60 % al 60 %`),
    'Cada cambio de la configuración, a su tiempo', /^el acta 10 dice que el umbral de participación pasa de 60 a 60, y sin cambio no hay acta$/],
  ['sus cifras en otro orden', deClasificacion, configurada('Actualiza la configuración del comicio: máximo de caracteres de 500 a 400; votos por participante de 20 a 15'),
    'Cada cambio de la configuración, a su tiempo', /^el acta 10 no escribe «votos por participante de 20 a 15» como la aplicación: /],
  ['un cambio que no parte de la cifra que dejó el anterior', deClasificacion, otraActa('Actualiza la configuración del comicio: votos por participante de 20 a 25', TRAS_EL_CIERRE_DEL_BARRIO),
    'Cada cambio de la configuración, a su tiempo', /^el acta \d+ cambia la ratio de votos por participante de 20, y el acta 10 la dejó en 15$/],
  ['un cambio de la ratio con la Votación abierta', deClasificacion, otraActa('Actualiza la configuración del comicio: votos por participante de 15 a 25', TRAS_EL_CIERRE_DEL_BARRIO),
    'Cada cambio de la configuración, a su tiempo', new RegExp(`^el acta 113 cambia la ratio de votos por participante el ${TRAS_EL_CIERRE_DEL_BARRIO.join(' a las ')} UTC, `
      + `con la Votación abierta desde el ${enUTC(votacionDe(deClasificacion).abre)}$`)],
  ['otra ratio en la configuración', deClasificacion, configurada(CONFIGURACION.replace('de 20 a 15', 'de 20 a 16')),
    'La ratio, la de su configuración', /^el libro dice 15, y el acta 10, de las \d+ que llevaba el registro al abrirse la Votación, la dejó en 16$/],
  ['otro umbral en la configuración', deClasificacion, configurada(`${CONFIGURACION}; umbral de participación del 60 % al 70 %`),
    'El umbral, el de su configuración', /^Referentes dice 60, y el acta 10, de las \d+ que llevaba el registro al abrirse la Votación, lo dejó en 70$/],
  ['un cambio del máximo con la sala de publicación abierta', deClasificacion, otraActa('Actualiza la configuración del comicio: máximo de caracteres de 400 a 450', TRAS_EL_CIERRE_DEL_BARRIO),
    'Cada cambio de la configuración, a su tiempo', /^el acta 113 cambia el máximo de caracteres el .* UTC, con la sala de publicación abierta desde el /],
  // El primer cambio parte de la cifra que declaró el comicio al nacer.
  ['un cambio que no parte de la cifra con que nació', concluido.documentos, otraActa('Actualiza la configuración del comicio: votos por participante de 19 a 25', TRAS_EL_CIERRE_DEL_ATENEO),
    'Cada cambio de la configuración, a su tiempo', /^el acta \d+ cambia la ratio de votos por participante de 19, y el acta 6 la dejó en 20$/],
  // El máximo no espera a la Votación: lo fija la sala de publicación.
  ['un cambio del máximo la víspera de la Votación', deClasificacion, otraActa('Actualiza la configuración del comicio: máximo de caracteres de 400 a 450', despues(...votacionDe(deClasificacion).abre, -24 * 3600)),
    'Cada cambio de la configuración, a su tiempo', /^el acta \d+ cambia el máximo de caracteres el .* UTC, con la sala de publicación abierta desde el /],
  // Y la declara una vez, al nacer, como la escribe la aplicación.
  ['que nada declara la de su nacimiento', concluido.documentos, SIN_DECLARAR,
    'La configuración, declarada al nacer', /^ninguna acta declara la configuración con que nace el comicio$/],
  ['la de su nacimiento declarada dos veces', concluido.documentos, otraActa(DECLARADA, TRAS_EL_CIERRE_DEL_ATENEO),
    'La configuración, declarada al nacer', /^la declaran 2 actas \(6, 250\), y un comicio nace una vez$/],
  ['la de su nacimiento sin una de sus cifras', concluido.documentos, declarada(DECLARADA.replace(' y un umbral de participación del 60 %', '')),
    'La configuración, declarada al nacer', /^el acta 6 no la escribe como la aplicación: «Declara la configuración del comicio: 20 votos por participante, un máximo de 5…»$/],
  ['la de su nacimiento declarada después', concluido.documentos, (actas) => { SIN_DECLARAR(actas); otraActa(DECLARADA, TRAS_EL_CIERRE_DEL_ATENEO)(actas); },
    'La configuración, declarada al nacer', /^el acta 250 no la declara al nacer el comicio: firmada con la de su calendario, tras la de su semilla$/],
  // Las otras actas del nacimiento: el calendario, que ha de cuadrar consigo
  // mismo, y la semilla, comprometida una vez. Y cada nombre, desde el que había.
  ['un calendario que cierra otro día', concluido.documentos, (actas) => { actas[3][4] = actas[3][4].replace(/cierra el (\S+)/, (_, dia) => `cierra el ${despues(dia, '12:00:00', 86_400)[0]}`); },
    'El calendario, de cuatro semanas', /^el acta 4 no cuadra: cierra el \S+, y cuatro semanas desde el \S+ acaban el \S+$/],
  ['un calendario con otro cierre en UTC', concluido.documentos, (actas) => { actas[3][4] = actas[3][4].replace(/T\d{2}:00:00\.000Z$/, 'T03:00:00.000Z'); },
    'El calendario, de cuatro semanas', /^el acta 4 no cuadra: dice que cierra en UTC el .*T03:00:00\.000Z, y las 12:00 del /],
  ['un segundo calendario', concluido.documentos, (actas) => { otraActa(actas[3][4], TRAS_EL_CIERRE_DEL_ATENEO)(actas); },
    'El calendario, de cuatro semanas', /^lo fijan 2 actas \(4, 250\), y un comicio nace una vez$/],
  ['un calendario del año 99', concluido.documentos, (actas) => { actas[3][4] = actas[3][4].replaceAll(/(\d{2}\/\d{2}\/)\d{4}/g, '$10099').replace(/UTC \d{4}/, 'UTC 0099'); },
    'El calendario, de cuatro semanas', /^el acta 4 no cuadra: una de sus fechas no existe$/],
  ['otra semilla comprometida al nacer', concluido.documentos, (actas) => { actas[4][4] = actas[4][4].replace(/[0-9a-f]{64}$/, '5'.repeat(64)); },
    'La semilla se fijó al convocar', /^el acta 5 del registro no es la única que la compromete, /],
  ['la semilla comprometida otra vez', concluido.documentos, (actas) => { otraActa(actas[4][4], TRAS_EL_CIERRE_DEL_ATENEO)(actas); },
    'La semilla se fijó al convocar', /^el acta 5 del registro no es la única que la compromete, /],
  ['un cambio de nombre que no parte del que había', concluido.documentos, (actas) => { actas[7][4] = actas[7][4].replace('«Primer comicio»', '«Segundo comicio»'); },
    'De qué comicio y casa es', /^el acta 8 del registro cambia un nombre que no era el que había$/],
  // Y a lo que se propone ya han respondido las contribuciones.
  ['un enunciado con la sala de publicación abierta', deClasificacion, otraActa('Fija el enunciado: «¿Qué va antes, el parque o la acera?»', TRAS_EL_CIERRE_DEL_BARRIO),
    'El ámbito y el enunciado, a su tiempo', new RegExp(`^el acta 113 cambia el enunciado el ${TRAS_EL_CIERRE_DEL_BARRIO.join(' a las ')} UTC, con la sala de publicación abierta desde el `)],
  ['otro ámbito con la sala de publicación abierta', deClasificacion, otraActa('Declara el ámbito de «Prioridades del barrio»: Archivo', TRAS_EL_CIERRE_DEL_BARRIO),
    'El ámbito y el enunciado, a su tiempo', /^el acta 113 cambia el ámbito el .* UTC, con la sala de publicación abierta desde el /]
];
delatan(CONFIGURACIONES_TOCADAS);

test('la ratio y el umbral salen de la configuración, cambiada o como la declaró el comicio al nacer, y el informe dice qué se cambió', () => {
  const cambiada = verificar(deClasificacion);
  assert.equal(cambiada.de('La configuración, declarada al nacer').detalle,
    'el acta 6, firmada con la del calendario: 20 votos por participante, un máximo de 500 caracteres y un umbral de participación del 60 %');
  // Dice qué cifras cambia cada acta, y en cuánto las deja; el umbral, que no
  // cambia ninguna, no lo nombra.
  assert.match(cambiada.de('Cada cambio de la configuración, a su tiempo').detalle, new RegExp('^1 acta la cambia: el acta 10, la ratio de votos por participante a 15 '
    + 'y el máximo de caracteres a 400\\. Cada cifra, desde la que tenía y a su tiempo: el máximo de caracteres, antes de abrirse la sala de publicación '
    + '\\(\\d\\d/\\d\\d/\\d{4} \\d\\d:\\d\\d:\\d\\d UTC\\), y la ratio, antes de abrirse la Votación \\(\\d\\d/\\d\\d/\\d{4} \\d\\d:\\d\\d:\\d\\d UTC\\)$'));
  assert.match(cambiada.de('La ratio, la de su configuración').detalle, /^15: el acta 10, de las \d+ que llevaba el registro al abrirse la Votación, la dejó en 15$/);
  assert.equal(cambiada.de('El umbral, el de su configuración').detalle, '60: el acta 6 lo declara en 60 al nacer el comicio, y ninguna lo cambia antes de abrirse la Votación');
  assert.match(cambiada.de('El ámbito y el enunciado, a su tiempo').detalle, /^el acta \d+ cambia el enunciado, antes de abrirse la sala de publicación \(.* UTC\)$/);
  const sinCambios = verificar(concluido.documentos);
  assert.equal(sinCambios.de('Cada cambio de la configuración, a su tiempo').detalle, 'ninguna acta cambia la configuración del comicio: rige la que declaró al nacer');
  assert.equal(sinCambios.de('La ratio, la de su configuración').detalle, '20: el acta 6 la declara en 20 al nacer el comicio, y ninguna la cambia antes de abrirse la Votación');
  assert.match(sinCambios.de('Cada texto, en una línea, sin caracteres invisibles y dentro de su largo').detalle, /, de 11 a 500 caracteres, el máximo de su configuración$/);
});

// Sin acta que lo cambie, el umbral es el que declaró el comicio al nacer: el
// de Referentes, subido con el veredicto que le toca, no pasa por bueno. Y sin
// esa acta, ni él ni la ratio se dan por comprobados.
test('el umbral de Referentes, cambiado con su veredicto, no es el que declaró el comicio al nacer', () => {
  const referentes = concluido.documentos.referentes.texto
    .replace('60 %, que la participación alcanza', '99 %, que la participación no alcanza');
  assert.notEqual(referentes, concluido.documentos.referentes.texto);
  const r = verificar(concluido.documentos, { tocar: { referentes } });
  assert.deepEqual([r.salida, r.fallan], [1, ['Referentes: El umbral, el de su configuración']]);
  assert.equal(r.de('El umbral, el de su configuración').detalle,
    'Referentes dice 99, y el acta 6 lo declara en 60 al nacer el comicio, y ninguna lo cambia antes de abrirse la Votación');
  const sinDeclarar = verificar(concluido.documentos, { tocar: { ...conLasActas(concluido.documentos, SIN_DECLARAR), referentes } });
  assert.deepEqual([sinDeclarar.salida, sinDeclarar.fallan], [1, ['Registro administrativo: La configuración, declarada al nacer']]);
  assert.deepEqual(['La ratio, la de su configuración', 'El umbral, el de su configuración'].map((regla) => sinDeclarar.de(regla).estado), ['sin comprobar', 'sin comprobar']);
  assert.equal(sinDeclarar.de('El umbral, el de su configuración').detalle,
    '99: el registro no dice el umbral de participación con que nace el comicio, y ninguna acta lo cambia antes de abrirse la Votación');
});

// Una fila de Referentes con otra firma o con otro texto da el mismo puesto,
// «Pts» y «Vis» que la del libro: el informe dice qué columna difiere, con lo
// que se publica y lo que sale del libro. Y de una fila de menos o de más,
// cuántas publica y cuántas salen.
test('una fila de Referentes con otra firma o con otro texto dice qué columna no sale del libro; una de menos o de más, cuántas', () => {
  const rs = lineas(concluido.documentos.referentes.texto), k = rs.findIndex((l) => l.startsWith('"1",'));
  const de = (r) => r.de('La clasificación sale del libro').detalle;
  const conLaFila = (cambiar) => {
    const fila = celdas(rs[k]);
    cambiar(fila);
    return verificar(concluido.documentos, { tocar: { referentes: [...rs.slice(0, k), linea(fila), ...rs.slice(k + 1)].join('\n') } });
  };
  const firma = celdas(rs[k])[5], otra = String(Number(firma) + 1);
  const conOtraFirma = conLaFila((f) => { f[5] = otra; });
  assert.deepEqual([conOtraFirma.salida, conOtraFirma.fallan], [1, ['Referentes: La clasificación sale del libro']]);
  assert.equal(de(conOtraFirma), `el puesto 1 no es el que sale del libro: su «Firma» es «${otra}», y del libro sale «${firma}»`);
  // El texto, largo, cambia al final: se cita desde poco antes del cambio.
  const conOtroFinal = conLaFila((f) => { f[4] = `${f[4]} Y algo más.`; });
  assert.deepEqual([conOtroFinal.salida, conOtroFinal.fallan], [1, ['Referentes: La clasificación sale del libro']]);
  assert.match(de(conOtroFinal), /^el puesto 1 no es el que sale del libro: su «Contribución» es «…[^»]{20} Y algo más\.», y del libro sale «…[^»]{20}»$/);
  const salen = rs.length - k;
  for (const [publica, referentes] of [[salen - 1, rs.slice(0, -1)], [salen + 1, [...rs, linea([String(salen + 1), ...celdas(rs.at(-1)).slice(1)])]]]) {
    const r = verificar(concluido.documentos, { tocar: { referentes: referentes.join('\n') } });
    assert.deepEqual([r.salida, r.fallan, de(r)], [1, ['Referentes: La clasificación sale del libro'], `publica ${publica}, y del libro salen ${salen}`]);
  }
});

// «Vis» cuenta algo, y desde las cinco cifras lleva punto de millares, como
// fija el README. Al libro se le añaden diez mil duelos sin votar de las dos
// que más ganan, que suben sus visualizaciones y dejan la clasificación como
// estaba.
test('diez mil visualizaciones van en «Vis» con su punto de millares, y así las esperan Transparencia y el verificador', () => {
  const { s, id } = enLaFase('Votación');
  const { contribuciones, libro } = s.comicio(id), { n } = libro.at(-1), duelo = libro.findLast((l) => l.tipo === 'emparejamiento');
  const gana = (c) => libro.filter((l) => l.tipo === 'voto' && l.gana === c.id).length;
  const contendientes = [...contribuciones].sort((a, b) => gana(b) - gana(a)).slice(0, 2).map((c) => c.id);
  const sinVotar = Array.from({ length: 10_000 }, (_, i) => ({ ...duelo, n: n + 1 + i, duelo: n + 1 + i, contendientes }));
  s.enComicio(id, (c) => ({ ...c, libro: [...libro, ...sinVotar] }));
  concluir(s);
  const documentos = documentosDe(s), { referentes, comparaciones, contribuciones: lista } = documentos;
  assert.match(leerReferentes(referentes.texto).filas[0][2], /^10\.\d{3}$/);
  assert.equal(cotejarReferentes(referentes.texto, leerLibro(comparaciones.texto).filas, leerLista(lista.texto), null).distinto, -1);
  assert.equal(verificar(documentos).de('La clasificación sale del libro').estado, 'cumple');
});

// Las cuentas con voto de Referentes, cambiadas (`cambiar`, sobre sus
// números), con su participación y su veredicto rehechos con ellas, como los
// rehará quien sepa lo que hace.
function conLasCuentasConVoto({ referentes, comparaciones }, cambiar) {
  const ls = lineas(referentes.texto), numeros = cambiar(/: ([\d, ]+)"$/.exec(ls[2])[1].split(', '));
  const votaron = new Set(lineas(comparaciones.texto).filter((l) => l.startsWith('"')).map(celdas).filter((f) => /^Gana /.test(f[3])).map((f) => f[4]));
  const votantes = numeros.filter((n) => votaron.has(n)).length, umbral = Number(/: (\d+) %/.exec(ls[1])[1]);
  ls[0] = `#,"participación: ${votantes} de ${numeros.length} cuentas con voto, el ${Math.floor(votantes * 100 / numeros.length)} %, truncado"`;
  ls[1] = ls[1].replace(/ %, .*$/, ` %, que la participación ${votantes * 100 >= umbral * numeros.length ? '' : 'no '}alcanza"`);
  ls[2] = `#,"cuentas con voto, por su número del censo: ${numeros.join(', ')}"`;
  return ls.join('\n');
}
// Con un número más, en su sitio.
const conUnaMas = (n) => (numeros) => [...numeros, n].sort((a, b) => a - b);
// En el Ateneo concluido, el 18 tiene su código sin activar la cuenta, y el 20
// es el Técnico; el 19 no votó.
const CUENTAS_CON_VOTO_TOCADAS = [
  ['quien no activó su cuenta', concluido.documentos, conUnaMas('18'), /^el número 18 no tenía su cuenta activada en las 249 actas que llevaba el registro al cerrarse la votación$/],
  ['el Técnico', concluido.documentos, conUnaMas('20'), /^el número 20 tenía un rol del servicio al cerrarse la votación, y el servicio no vota$/],
  ['un número que no es de nadie', concluido.documentos, conUnaMas('999'), /^el número 999 no es de nadie en el censo$/],
  ['quien votó, de menos', concluido.documentos, (numeros) => numeros.filter((n) => n !== '1'), /^el número 1 votó y no figura entre ellas$/],
  ['quien no votó, de menos', concluido.documentos, (numeros) => numeros.filter((n) => n !== '19'),
    /^1 número del censo tenía su cuenta activada y un rol de la casa al cerrarse la votación, y no figura: 19$/],
  ['dos números de sitio cambiado', concluido.documentos, ([a, b, ...resto]) => [b, a, ...resto], /^«2, 1, 3, .*» no va de menor a mayor, cada número una vez y escrito como el del censo$/],
  ['la fila tachada por un olvido', conOlvido.documentos, conUnaMas(conOlvido.numero), new RegExp(`^el número ${conOlvido.numero} es una fila tachada por un olvido, que se lleva su voto$`)]
];
for (const [que, documentos, cambiar, detalle] of CUENTAS_CON_VOTO_TOCADAS) {
  test(`las cuentas con voto delatan ${que}, con la participación rehecha`, () => {
    const r = verificar(documentos, { tocar: { referentes: conLasCuentasConVoto(documentos, cambiar) } });
    assert.equal(r.salida, 1, 'sale con 1');
    assert.deepEqual(r.fallan, ['Referentes: Las cuentas con voto, las del registro']);
    assert.match(r.de('Las cuentas con voto, las del registro').detalle, detalle);
  });
}

// La participación, justo en el umbral: 3 de 5 cuentas con voto alcanzan uno
// del 60 %, y sin ninguna solo se alcanza uno de cero. Cada cabecera, escrita a
// mano con el veredicto que le toca: con «más que» en vez de «al menos», la
// regla de la participación fallaría. Las cuentas, cambiadas, son otra regla.
test('la participación justo en el umbral lo alcanza, y sin cuentas con voto solo lo alcanza un umbral de cero', () => {
  const ls = lineas(concluido.documentos.referentes.texto);
  const votaron = new Set(lineas(concluido.documentos.comparaciones.texto).filter((l) => l.startsWith('"')).map(celdas)
    .filter((f) => /^Gana /.test(f[3])).map((f) => f[4]));
  const conVoto = /: ([\d, ]+)"$/.exec(ls[2])[1].split(', ');
  const si = conVoto.filter((n) => votaron.has(n)).slice(0, 3), no = conVoto.filter((n) => !votaron.has(n)).slice(0, 2);
  assert.deepEqual([si.length, no.length], [3, 2], 'tres que votaron y dos que no');
  const participacion = (cabecera) => verificar(concluido.documentos, { tocar: { referentes: [...cabecera, ...ls.slice(3)].join('\n') } })
    .de('La participación sale del libro');
  const umbral = (n, alcanza) => `#,"umbral de participación, fijado al abrirse la Votación: ${n} %, que la participación ${alcanza ? '' : 'no '}alcanza"`;
  const justa = participacion(['#,"participación: 3 de 5 cuentas con voto, el 60 %, truncado"', umbral(60, true),
    `#,"cuentas con voto, por su número del censo: ${[...si, ...no].sort((a, b) => a - b).join(', ')}"`]);
  assert.deepEqual([justa.estado, justa.detalle], ['cumple', '3 de 5 cuentas con voto votaron, el 60 %: alcanza el umbral del 60 %']);
  const ninguna = ['#,"participación: 0 de 0 cuentas con voto, el 0 %, truncado"', '#,"cuentas con voto, por su número del censo: ninguna"'];
  const deCero = participacion([ninguna[0], umbral(0, true), ninguna[1]]);
  assert.deepEqual([deCero.estado, deCero.detalle], ['cumple', '0 de 0 cuentas con voto votaron, el 0 %: alcanza el umbral del 0 %']);
  const deUno = participacion([ninguna[0], umbral(1, false), ninguna[1]]);
  assert.deepEqual([deUno.estado, deUno.detalle], ['cumple', '0 de 0 cuentas con voto votaron, el 0 %: no alcanza el umbral del 1 %']);
});

test('las cuentas con voto son las del registro', () => {
  assert.equal(verificar(concluido.documentos).de('Las cuentas con voto, las del registro').detalle,
    '58 cuentas: las del censo con su cuenta activada y un rol de la casa en las 249 actas que llevaba el registro al cerrarse la votación, y entre ellas cada votante');
});

// El censo, rehecho con el registro que selló la apertura: cada fila, una
// cuenta cotejada con el vínculo de su último cotejo, y ninguna de menos.
const personasDelCenso = () => lineas(concluido.documentos.participantes.texto).slice(1).map(celdas);
const CENSOS_DEL_REGISTRO = [
  ['un cotejo con otro vínculo', (actas) => {
    const [, nombre] = personasDelCenso()[0];
    actas.findLast((a) => a[4].startsWith(`Coteja el vínculo de ${nombre}: `) || a[4].startsWith(`Corrige el vínculo de ${nombre}: `))[4] = `Coteja el vínculo de ${nombre}: Otro vínculo`;
  }, /^el número \d+ lleva el vínculo «[^»]+», y su último cotejo al abrirse la Votación, «Otro vínculo»$/],
  ['una cuenta del censo, sin su código', (actas) => {
    const activadas = new Set(actas.filter((a) => a[4] === 'Activa su cuenta con su código personal').map((a) => a[3]));
    const [, nombre] = personasDelCenso().find(([, n]) => !activadas.has(n));
    actas.find((a) => a[4] === `Emite código personal para ${nombre}`)[4] = 'Emite código personal para Nadie Nuevo';
  }, /^«[^»]+» \(número \d+\) no tenía su cuenta cotejada, con su código, al abrirse la Votación: estaba en la cola$/],
  // Las dos últimas altas siguen en la cola: la segunda pasa a ser el código
  // de la primera.
  ['un código para quien seguía en la cola', (actas) => {
    const codigos = new Set(actas.flatMap((a) => /^Emite código personal para (.+)$/.exec(a[4])?.slice(1) ?? []));
    const enLaCola = (a) => a[4] === 'Crea su cuenta de Participante' && !codigos.has(a[3]);
    const primera = actas.findIndex(enLaCola), segunda = actas.findLastIndex(enLaCola);
    assert.ok(primera < segunda, 'dos altas en la cola');
    actas[segunda][4] = `Emite código personal para ${actas[primera][3]}`;
  }, /^«[^»]+» tenía su cuenta cotejada al abrirse la Votación de un comicio de toda la organización, y no está en el censo$/]
];
for (const [que, cambiar, detalle] of CENSOS_DEL_REGISTRO) {
  test(`el censo delata ${que}, con el registro rehecho`, () => {
    const r = verificar(concluido.documentos, { tocar: conLasActas(concluido.documentos, cambiar) });
    assert.equal(r.salida, 1, 'sale con 1');
    const regla = r.de('El censo, el del registro');
    assert.equal(regla.estado, 'falla');
    assert.match(regla.detalle, detalle);
    assert.ok(!r.fallan.some((f) => /Cadena sin romper|Ninguna acta cambió|Igual desde/.test(f)), `su cadena, sus hojas y sus sellos cuadran: ${r.fallan.join('; ')}`);
  });
}

test('tras un olvido, la fila tachada lleva una raya por vínculo', () => {
  const r = verificar(conOlvido.documentos, { tocar: { participantes: filaDelCenso(conOlvido.documentos.participantes.texto, conOlvido.numero, ([n, nombre]) => [n, nombre, 'Informática']) } });
  assert.equal(r.salida, 1, 'sale con 1');
  const regla = r.de('El censo, el del registro');
  assert.deepEqual([regla.estado, regla.detalle], ['falla', `la fila ${conOlvido.numero} lleva la identidad olvidada con el vínculo «Informática», y una fila tachada lleva una raya`]);
});

// La Comisión de local y servicios: convocada, no desplegada con su casa, y
// con su propio ámbito. Llevada al cierre, sin votos: su techo es 0.
const deConvocatoria = (() => {
  const s = fachada();
  const id = Object.values(s._comicios()).find((c) => c.nombre === 'Comisión de local y servicios').id;
  assert.equal(s.entrarConRol('Anfitrión', id), true);
  concluir(s);
  return documentosDe(s);
})();

test('un comicio convocado con su ámbito cuadra: nace con su convocatoria, y su censo es el que alcanza el ámbito', () => {
  const r = verificar(deConvocatoria);
  assert.equal(r.salida, 0, `sale con 0: ${r.fallan.join('; ')}`);
  assert.equal(r.de('De qué comicio y casa es').detalle, '«Comisión de local y servicios», de «Ateneo de Valdebruma», como los llama hoy el registro');
  assert.match(r.de('El censo, el del registro').detalle, /, y no falta ninguna de las que alcanza el ámbito que declaró el comicio \(«Mantenimiento, Informática, Biblioteca, Atención al socio»\)$/);
});
// Quien despliega una casa coteja a quien la funda, y a nadie más: el alta y el
// cotejo de otra persona, llevados a ese momento y firmados por él, se delatan.
test('el registro delata un cotejo de quien despliega la casa sobre quien no la funda, rehecho entero', () => {
  const r = verificar(deConvocatoria, { tocar: conLasActas(deConvocatoria, (actas) => {
    const [alta] = actas.splice(actas.findIndex((a) => a[4] === 'Crea su cuenta de Participante'), 1);
    const [cotejo] = actas.splice(actas.findIndex((a) => a[4].startsWith(`Coteja el vínculo de ${alta[3]}: `)), 1), [, dia, hora, despliega] = actas[0];
    actas.splice(3, 0, ['', dia, hora, ...alta.slice(3)], ['', dia, hora, despliega, ...cotejo.slice(4)]);
    actas.forEach((a, i) => { a[0] = String(i + 1); });
  }) });
  assert.deepEqual([r.salida, r.fallan], [1, [QUIEN_FIRMA]]);
  assert.match(r.de(QUIEN_FIRMA).detalle, /^el acta 5 .*: la firma solo un Gestor o el Anfitrión, con su cuenta activada$/);
});
// Ese ámbito, en los dos sentidos: cada cual entra por su vínculo, salvo quien
// nombra dentro o fuera, y nadie de más ni de menos.
const conElAmbito = (cambiar) => (actas) => {
  const acta = actas.find((a) => a[4] === 'Declara el ámbito de «Comisión de local y servicios»: Mantenimiento, Informática, Biblioteca, Atención al socio');
  acta[4] = cambiar(acta[4]);
};
const AMBITOS_TOCADOS = [
  ['con un vínculo menos', conElAmbito((x) => x.replace(', Atención al socio', '')),
    /^el número \d+, con el vínculo «Atención al socio», no entra en el ámbito que declaró el comicio: «Mantenimiento, Informática, Biblioteca»$/],
  ['que deja fuera a alguien del censo', conElAmbito((x) => `${x} · fuera pese al ámbito: Elena Ríos`),
    /^el número \d+ es «Elena Ríos», a quien deja fuera por su nombre el ámbito que declaró el comicio: «Mantenimiento, /],
  ['que nombra dentro a alguien que no está en el censo', conElAmbito((x) => `${x} · dentro pese al ámbito: Tomás Iriarte`),
    /^«Tomás Iriarte» tenía su cuenta cotejada al abrirse la Votación, y entra en el ámbito que declaró el comicio: «.*», y no está en el censo$/],
  ['que alcanza el vínculo de alguien que no está en el censo', (actas) => { actas.find((a) => a[4] === 'Coteja el vínculo de Tomás Iriarte: Archivo')[4] = 'Coteja el vínculo de Tomás Iriarte: Informática'; },
    /^«Tomás Iriarte» tenía su cuenta cotejada al abrirse la Votación, y entra en el ámbito que declaró el comicio: «.*», y no está en el censo$/]
];
for (const [que, cambiar, detalle] of AMBITOS_TOCADOS) {
  test(`el censo delata un ámbito ${que}, con el registro rehecho`, () => {
    const r = verificar(deConvocatoria, { tocar: conLasActas(deConvocatoria, cambiar) });
    assert.deepEqual([r.salida, r.fallan], [1, ['Censo: El censo, el del registro']]);
    assert.match(r.de('El censo, el del registro').detalle, detalle);
  });
}

// Quién falta en el censo cuando un olvido tachó un nombre en el ámbito o en un
// vínculo. En la Junta de temporada, Tomás Vela pasa al equipo de Nuria Cano,
// se declara un ámbito y, tras el cierre, se va ella, o ella e Ismael Prat. Que
// el ámbito dejara fuera a uno no excusa que falte el otro, y de dos vínculos
// que se leen igual solo se sabe que eran el mismo si hubo un único olvido.
const SU_EQUIPO = { vinculos: ['Equipo de Nuria Cano'], incluidos: [], excluidos: [] }, LOS_DOS = ['Nuria Cano', 'Ismael Prat'];
const FALTA_EN_EL_CENSO = [
  ['quien se fue, si el ámbito dejaba fuera a otro que también', LOS_DOS, { vinculos: null, incluidos: [], excluidos: ['Ismael Prat'] }, 'Identidad olvidada',
    /^falla: quien se fue con el olvido del acta \d+ tenía su cuenta cotejada al abrirse la Votación, y entra en el ámbito/],
  ['quien lleva un vínculo que tachó el único olvido', ['Nuria Cano'], SU_EQUIPO, 'Tomás Vela',
    /^falla: «Tomás Vela» tenía su cuenta cotejada al abrirse la Votación, y entra en el ámbito que declaró el comicio: «Equipo de Identidad olvidada», y no está en el censo$/],
  ['quien lleva un vínculo que tachó uno de dos olvidos', LOS_DOS, SU_EQUIPO, 'Tomás Vela',
    /^aviso: .*; pero de 1 cuenta cotejada que no está en el censo no se sabe si la alcanzaba: varios olvidos tacharon un nombre en el ámbito o en su vínculo$/]
];
for (const [que, seVan, ambito, falta, dice] of FALTA_EN_EL_CENSO) {
  test(`en el censo se echa en falta a ${que}`, () => {
    const { s, id } = enLaFase('Verificación');
    assert.deepEqual([s.cotejarVinculo('Tomás Vela', 'Equipo de Nuria Cano'), s.declararAmbito(id, ambito)], ['ok', 'ok']);
    concluir(s);
    for (const n of seVan) { participa(s, n, id); assert.equal(s.ejercerElOlvido(), 'ok'); }
    assert.equal(s.entrarConRol('Anfitrión', id), true);
    const documentos = documentosDe(s), del = (tocar) => { const r = verificar(documentos, { tocar }).de('El censo, el del registro'); return `${r.estado}: ${r.detalle}`; };
    assert.match(del({}), /^cumple: /);
    // Sin su fila y, si se fue, sin su número en el acta de su olvido.
    const sinEl = { participantes: lineas(documentos.participantes.texto).filter((l) => celdas(l)[1] !== falta).join('\n') };
    if (falta === 'Identidad olvidada') sinEl.administracion = documentos.administracion.texto.replace(/ \(número \d+ del censo[^)]*\)/, '');
    assert.match(del(sinEl), dice);
  });
}

// Los nombres y los vínculos son texto libre, y pueden llevar los signos con que
// las actas separan lo que dicen: los dos puntos tras un nombre, la flecha de
// una corrección y el punto que precede a las excepciones de un ámbito. Y las
// palabras de las actas que dan los nombres, que se leen con lo que el registro
// ya ha dicho: `» como «` en un cambio de nombre (y `» y hoy se llama «` en la
// cabecera del libro que lo cuenta tras el cierre), `» y asigna el rol
// Anfitrión a ` en el despliegue y `»: ` tras el nombre del comicio cuyo ámbito
// se declara. Con ellos, un comicio legítimo cuadra igual, y el registro sigue
// delatando lo que no cuadra: la fila de esa persona con otro vínculo, un
// ámbito que ya no la alcanza o un libro que no da los nombres del registro.
const conSignos = (preparar) => {
  const s = fachada();
  preparar(s);
  concluir(s);
  return documentosDe(s);
};
const numeroDe = ({ participantes }, nombre) => lineas(participantes.texto).map(celdas).find((f) => f[1] === nombre)[0];
const CON_SIGNOS = [
  ['un vínculo corregido a «Coro → Bajos» antes de la Votación', (s) => {
    assert.equal(s.entrarConRol('Gestor', s.comicioEnFase('Publicación')), true);
    assert.equal(s.cotejarVinculo('Ismael Prat', 'Coro → Bajos'), 'ok');
  }, (d) => ({ participantes: filaDelCenso(d.participantes.texto, numeroDe(d, 'Ismael Prat'), ([n, nombre]) => [n, nombre, 'Bajos']) }),
  /^el número \d+ lleva el vínculo «Bajos», y su último cotejo al abrirse la Votación, «Coro → Bajos»$/],
  ['un fundador que se llama «Ana: Ruiz»', (s) => {
    assert.equal(s.entrarConRol('Técnico'), true);
    assert.equal(s.desplegar('Casa de Prueba', 'Ana: Ruiz', s.iniciosConvocables('UTC', 0, 1)[0], 'Coro'), 'ok');
    assert.equal(s.entrarConRol('Anfitrión', Object.values(s._comicios()).find((c) => s._casas()[c.casa].nombre === 'Casa de Prueba').id), true);
  }, (d) => ({ participantes: filaDelCenso(d.participantes.texto, numeroDe(d, 'Ana: Ruiz'), ([n, nombre]) => [n, nombre, 'Ruiz: Coro']) }),
  /^el número 1 lleva el vínculo «Ruiz: Coro», y su último cotejo al abrirse la Votación, «Coro»$/],
  ['un ámbito con el vínculo «Coro · Bajos»', (s) => {
    const id = s.comicioEnFase('Registro');
    assert.equal(s.entrarConRol('Anfitrión', id), true);
    assert.equal(s.cotejarVinculo('Irene Sanz', 'Coro · Bajos'), 'ok');
    assert.equal(s.declararAmbito(id, { vinculos: ['Coro · Bajos', 'Refugio y rutas'], incluidos: [], excluidos: [] }), 'ok');
  }, (d) => conLasActas(d, (actas) => {
    const ambito = actas.find((a) => a[4].endsWith(': Coro · Bajos, Refugio y rutas'));
    ambito[4] = ambito[4].replace('Coro · Bajos, Refugio y rutas', 'Coro, Refugio y rutas');
  }), /^el número \d+, con el vínculo «Coro · Bajos», no entra en el ámbito que declaró el comicio: «Coro, Refugio y rutas»$/],
  ['un ámbito con alguien dentro y alguien fuera por su nombre', (s) => {
    const id = s.comicioEnFase('Registro');
    assert.equal(s.entrarConRol('Anfitrión', id), true);
    assert.equal(s.declararAmbito(id, { vinculos: ['Refugio y rutas'], incluidos: ['Irene Sanz'], excluidos: ['Marcos Belda'] }), 'ok');
  }, (d) => conLasActas(d, (actas) => {
    const ambito = actas.find((a) => a[4].endsWith(' · fuera pese al ámbito: Marcos Belda'));
    ambito[4] = ambito[4].replace(' · fuera pese al ámbito: Marcos Belda', '');
  }), /^«Marcos Belda» tenía su cuenta cotejada al abrirse la Votación, y entra en el ámbito .*, y no está en el censo$/],
  ['un ámbito declarado con el vínculo `Refugio»: Rutas`', (s) => {
    const id = s.comicioEnFase('Registro');
    assert.equal(s.entrarConRol('Anfitrión', id), true);
    assert.equal(s.cotejarVinculo('Irene Sanz', 'Refugio»: Rutas'), 'ok');
    assert.equal(s.declararAmbito(id, { vinculos: ['Refugio»: Rutas', 'Refugio y rutas'], incluidos: [], excluidos: [] }), 'ok');
  }, (d) => conLasActas(d, (actas) => {
    const ambito = actas.find((a) => a[4] === 'Declara el ámbito de «Programa de salidas»: Refugio»: Rutas, Refugio y rutas');
    ambito[4] = 'Declara el ámbito de «Programa de salidas»: Refugio y rutas';
  }), /^el número \d+, con el vínculo «Refugio»: Rutas», no entra en el ámbito que declaró el comicio: «Refugio y rutas»$/],
  ['un fundador que se llama `Ana» y asigna el rol Anfitrión a Rosa`', (s) => {
    assert.equal(s.entrarConRol('Técnico'), true);
    assert.equal(s.desplegar('Casa de Prueba', 'Ana» y asigna el rol Anfitrión a Rosa', s.iniciosConvocables('UTC', 0, 1)[0], 'Coro'), 'ok');
    assert.equal(s.entrarConRol('Anfitrión', Object.values(s._comicios()).find((c) => s._casas()[c.casa].nombre === 'Casa de Prueba').id), true);
  }, (d) => ({ comparaciones: d.comparaciones.texto.replace('#,"comparaciones · Primer comicio · Casa de Prueba"',
    '#,"comparaciones · Primer comicio · Casa de Prueba» y asigna el rol Anfitrión a Ana"') }),
  /^la primera línea dice «comparaciones · Primer comicio · Casa de Prueba» y asigna el rol Anfitrión a Ana», y el registro, que hoy se llaman «Primer comicio» y «Casa de Prueba»$/,
  'De qué comicio y casa es'],
  ['una casa renombrada `Vecinos» como «Otros` y su comicio, `Barrio» y hoy se llama «Plaza`, tras el cierre', (s) => {
    assert.equal(s.entrarConRol('Anfitrión', s.comicioEnFase('Clasificación')), true);
    assert.equal(s.renombrarCasa('Vecinos» como «Otros'), 'ok');
    assert.equal(s.renombrarComicio('Barrio» y hoy se llama «Plaza'), 'ok');
  }, (d) => ({ comparaciones: d.comparaciones.texto.replace('#,"comparaciones · Barrio» y hoy se llama «Plaza · Vecinos» como «Otros"',
    '#,"comparaciones · Barrio · Vecinos» como «Otros"') }),
  /^la primera línea dice «comparaciones · Barrio · Vecinos» como «Otros», y el registro, que hoy se llaman «Barrio» y hoy se llama «Plaza» y «Vecinos» como «Otros»$/,
  'De qué comicio y casa es']
];
for (const [que, preparar, tocar, detalle, delata = 'El censo, el del registro'] of CON_SIGNOS) {
  test(`el registro cuadra con ${que}, y sigue delatando lo que no cuadra`, () => {
    const documentos = conSignos(preparar);
    const r = verificar(documentos);
    assert.equal(r.salida, 0, `sale con 0: ${r.fallan.join('; ')}`);
    assert.deepEqual([r.fallan, r.avisos], [[], []], 'nada falla ni avisa');
    const tocado = verificar(documentos, { tocar: tocar(documentos) });
    assert.equal(tocado.salida, 1, 'tocado, sale con 1');
    const regla = tocado.de(delata);
    assert.equal(regla.estado, 'falla');
    assert.match(regla.detalle, detalle);
  });
}

// Cada olvido, en el registro rehecho: lo firma la identidad olvidada, y cita
// las actas que cambió, anteriores y de menor a mayor, con la huella de cómo
// queda cada una. El de la Votación cambia cuatro actas, y la identidad
// olvidada no firma ninguna otra que él no cite.
const HUELLA_EN_EL_OLVIDO = '\\(queda con la huella [0-9a-f]{64}\\)';
const ACTA_DEL_OLVIDO = new RegExp(`^Ejerce el derecho al olvido \\(número \\d+ del censo, tras la fila \\d+ del libro\\); cambia (?:el acta \\d+ ${HUELLA_EN_EL_OLVIDO}(?:, | y |$)){4}`);
// Las que cita: su alta, su cotejo, su código y su activación.
const [SU_ALTA, SU_COTEJO, , SU_ACTIVACION] = [...lineas(conOlvido.documentos.administracion.texto).map((l) => celdas(l)[4] ?? '').find((a) => ACTA_DEL_OLVIDO.test(a))
  .matchAll(/el acta (\d+) /g)].map((m) => m[1]);
const conElOlvido = (cambiar) => (actas) => cambiar(actas.find((a) => ACTA_DEL_OLVIDO.test(a[4])));
const OLVIDOS_TOCADOS = [
  ['que cita un acta posterior', conElOlvido((a) => { a[4] = a[4].replace(` y el acta ${SU_ACTIVACION} (`, ' y el acta 251 ('); }),
    /^el olvido del acta 250 no escribe lo que cambió como la aplicación: cada número, sin ceros delante; las actas, anteriores a él, y después las contribuciones, cada lista de menor a mayor y una vez$/],
  ['que cita sus actas en otro orden', conElOlvido((a) => {
    a[4] = a[4].replace(new RegExp(`el acta ${SU_ALTA} (${HUELLA_EN_EL_OLVIDO}), el acta ${SU_COTEJO} (${HUELLA_EN_EL_OLVIDO})`), `el acta ${SU_COTEJO} $2, el acta ${SU_ALTA} $1`);
  }), /^el olvido del acta 250 no escribe lo que cambió como la aplicación/],
  ['que cita un acta que sigue como se firmó', conElOlvido((a) => { a[4] = a[4].replace('; cambia ', `; cambia el acta 1 (queda con la huella ${'0'.repeat(64)}), `); }),
    /^el olvido del acta 250 dice que cambió el acta 1, y esa acta sigue dando su hoja$/],
  ['con el número de otro', (actas) => {
    conOtroOlvido(actas, actas.at(-1).slice(1, 3), (alta) => alta);
    actas.at(-1)[4] = actas.at(-1)[4].replace(';', ` (número ${conOlvido.numero} del censo, antes de la primera fila del libro);`);
  }, new RegExp(`^el olvido del acta 252 dice el número ${conOlvido.numero} del censo, que ya dijo otro: cada persona se va una vez$`)],
  ['que cita un acta en la que ya no quedaba nada que tachar', (actas) => conOtroOlvido(actas, actas.at(-1).slice(1, 3),
    (alta) => `el acta ${SU_ALTA} (queda con la huella ${hojaDelActa(actas[Number(SU_ALTA) - 1])}) y ${alta}`),
  new RegExp(`^el acta ${SU_ALTA} la citan 2 olvidos, y solo lleva una identidad olvidada$`)],
  ['escrito de otro modo', conElOlvido((a) => { a[4] = a[4].replace('; cambia ', '; altera '); }), /^el acta 250 no escribe su olvido como la aplicación: «Ejerce el derecho al olvido \(número /],
  ['con un cero delante de su número', conElOlvido((a) => { a[4] = a[4].replace('(número ', '(número 0'); }),
    /^el olvido del acta 250 no escribe como la aplicación su número del censo o su fila: sin ceros delante$/],
  ['que cita un acta de otra persona', (actas) => {
    const alta = actas[Number(SU_ALTA) - 1];
    alta[3] = 'Nadie Nuevo';
    conElOlvido((a) => { a[4] = a[4].replace(/(; cambia el acta \d+ \(queda con la huella )[0-9a-f]{64}/, `$1${hojaDelActa(alta)}`); })(actas);
  }, new RegExp(`^el olvido del acta 250 dice que cambió el acta ${SU_ALTA}, y esa acta no lleva la identidad olvidada$`)],
  ['que dice haber tachado una contribución intacta', conElOlvido((a) => {
    const intacta = lineas(conOlvido.documentos.contribuciones.texto).slice(1).map(celdas).find((c) => c[3])[0];
    a[4] = `${a[4].replace(' y el acta ', ', el acta ')} y la contribución ${intacta} (queda con la huella ${'0'.repeat(64)})`;
  }), /^1 hoja no sale de su firma y su texto: \d+ \(la que tachó un olvido ha de llevar la identidad olvidada y dar la huella que le pone el último que la cita\)$/, 'Cada texto, con su firma'],
  ['que cambia el acta de otro olvido', (actas) => {
    const otro = actas.find((a) => ACTA_DEL_OLVIDO.test(a[4]));
    [otro[4], otro[5]] = [otro[4].replace(/tras la fila \d+/, 'tras la fila 1'), '0c0'.padEnd(32, '0')];
    conOtroOlvido(actas, actas.at(-1).slice(1, 3), (alta) => `el acta ${otro[0]} (queda con la huella ${hojaDelActa(otro)}) y ${alta}`);
  }, /^el olvido del acta 252 dice que cambió el acta 250, y esa acta es la de otro olvido, que ninguno cambia$/],
  ['firmado por otra persona', conElOlvido((a) => { a[3] = 'María González'; }),
    /^el acta 250 ejerce un olvido y la firma «María González», y no la identidad olvidada$/],
  ['que no es suyo, firmado por la identidad olvidada', (actas) => {
    actas.find((a) => a[4].startsWith('Coteja el vínculo de '))[3] = 'Identidad olvidada';
  }, /^el acta \d+ la firma la identidad olvidada, y ningún olvido la cita: lo que cambia un olvido lo cita su acta$/]
];
for (const [que, cambiar, detalle, delata = 'Cada olvido, con las actas que cambió'] of OLVIDOS_TOCADOS) {
  test(`se delata un olvido ${que}, con el registro rehecho`, () => {
    const r = verificar(conOlvido.documentos, { tocar: conLasActas(conOlvido.documentos, cambiar) });
    assert.equal(r.salida, 1, 'sale con 1');
    const regla = r.de(delata);
    assert.equal(regla.estado, 'falla');
    assert.match(regla.detalle, detalle);
    assert.ok(!r.fallan.some((f) => /Cadena sin romper|Igual desde/.test(f)), `su cadena y sus sellos cuadran: ${r.fallan.join('; ')}`);
  });
}

test('una contribución tachada la explica el olvido que la cita con la huella de cómo queda; uno anterior al comicio, o uno posterior a la apertura que no la cita, no', () => {
  // La segunda contribución de la Comisión, que no es su referente, tachada:
  // con la identidad olvidada en su texto y su hoja, y con otra sal; o sin
  // ninguna, como la deja un olvido de antes de que tuviera número.
  const ls = lineas(deConvocatoria.contribuciones.texto), f = celdas(ls[2]);
  f[1] = f[1].replace(/^\S+/, 'Identidad olvidada');
  const con = (sal, texto = f[1]) => [...ls.slice(0, 2), linea([f[0], texto, f[2], sal, f[4]]), ...ls.slice(3)].join('\n');
  const OTRA_SAL = 'dec0de'.padEnd(32, '0'), [conOtra, contribuciones] = [con(OTRA_SAL), con('')];
  const de = (r) => r.de('Cada texto, con su firma');
  // Un olvido de antes de convocarse: el del Técnico, que no está en su censo.
  const antes = conLasActas(deConvocatoria, (actas) => {
    const tecnico = actas.find((a) => a[4].startsWith('Asigna el rol Técnico a '));
    [tecnico[3], tecnico[4]] = ['Identidad olvidada', 'Ejerce el derecho al olvido'];
  });
  const r = verificar(deConvocatoria, { tocar: { ...antes, contribuciones } });
  assert.equal(r.salida, 1, 'sale con 1');
  assert.deepEqual(r.fallan, [QUIEN_FIRMA, 'Contribuciones: Cada texto, con su firma']);
  assert.equal(de(r).detalle, '1 contribución perdió su sal sin un olvido que lo explique: 2 (la retirada, el de quien la firmó; la tachada, uno de antes de abrirse '
    + 'la Votación, cuando aún no tenía número: desde entonces, el olvido que la tacha le da otra sal y la cita)');
  // Uno de después del cierre que no la cita tampoco: con número, cada olvido
  // cita lo que tacha. Es el de quien solo había creado su cuenta, y cita su
  // alta y, si se le da, algo más.
  const conOlvidoQue = (yCita = '') => conLasActas(deConvocatoria, (actas) => conOtroOlvido(actas, trasElCierre(deConvocatoria), (alta) => alta + yCita));
  // Si la cita con la huella de cómo queda, la hoja que da con su sal nueva, la
  // ata: nada que avisar. Con otra huella, el texto no es el que dejó el olvido;
  // y sin sal, no la da.
  const cita = (texto, n = 2) => conOlvidoQue(` y la contribución ${n} (queda con la huella ${hojaDe([, texto, f[2], OTRA_SAL], deConvocatoria)})`);
  const atada = verificar(deConvocatoria, { tocar: { ...cita(f[1]), contribuciones: conOtra } });
  assert.deepEqual([atada.salida, atada.fallan, atada.avisos], [0, [], []]);
  assert.equal(de(atada).detalle, '2 contribuciones, 1 que cambió un olvido');
  const LA_HOJA = '1 hoja no sale de su firma y su texto: 2', SU_HUELLA = ' (la que tachó un olvido ha de llevar la identidad olvidada y dar la huella que le pone el último que la cita)';
  for (const [olvido, lista, detalle] of [[conOlvidoQue(), contribuciones, de(r).detalle], [conOlvidoQue(), conOtra, LA_HOJA], [cita('Otro texto.'), conOtra, LA_HOJA + SU_HUELLA],
    [cita(f[1]), contribuciones, de(r).detalle], [cita(f[1], 9), deConvocatoria.contribuciones.texto, 'un olvido dice haber tachado la contribución 9, y no está'],
    [cita(f[1]), deConvocatoria.contribuciones.texto, LA_HOJA + SU_HUELLA], [cita('Un texto sin marca.'), con(OTRA_SAL, 'Un texto sin marca.'), LA_HOJA + SU_HUELLA]]) {
    const mal = verificar(deConvocatoria, { tocar: { ...olvido, contribuciones: lista } });
    assert.deepEqual([mal.salida, mal.fallan, de(mal).detalle], [1, ['Contribuciones: Cada texto, con su firma'], detalle]);
  }
  // Ni la explica su sal: con ella, ninguna va retirada, aunque su hoja salga
  // de ese texto, que no firma nadie.
  const fingida = [f[0], '[Retirada por su autor]', f[2], OTRA_SAL];
  assert.equal(de(verificar(deConvocatoria, { tocar: { contribuciones: [...ls.slice(0, 2), linea([...fingida, hojaDe(fingida, deConvocatoria)]), ...ls.slice(3)].join('\n') } })).detalle,
    'la contribución 2 va retirada y conserva su sal: la que retira un olvido la pierde, y nadie firma ese texto');
  // Ni la cita uno de antes de la apertura, cuando ninguna tenía número: aquí,
  // el primero del registro, ejercido tras convocarse el comicio.
  const temprano = conLasActas(deConvocatoria, (actas) => {
    const alta = actas.findIndex((a, i) => i > actas.findIndex((x) => x[4].startsWith('Compromete la semilla')) && a[4].startsWith('Crea su cuenta'));
    Object.assign(actas[alta], { 3: 'Identidad olvidada', 4: `Ejerce el derecho al olvido; cambia la contribución 2 (queda con la huella ${hojaDe([, f[1], f[2], OTRA_SAL], deConvocatoria)})` });
  });
  assert.equal(de(verificar(deConvocatoria, { tocar: { ...temprano, contribuciones: conOtra } })).detalle, LA_HOJA);
  // Y una ya retirada, que no tiene nada que tachar, no la cita ninguno después.
  const [retirada] = lineas(conOlvido.documentos.contribuciones.texto).map(celdas).find((c) => c[1] === '[Retirada por su autor]');
  const laCita = conLasActas(conOlvido.documentos, (actas) => conOtroOlvido(actas, actas.at(-1).slice(1, 3), (alta) => `${alta} y la contribución ${retirada} (queda con la huella ${'0'.repeat(64)})`));
  assert.match(de(verificar(conOlvido.documentos, { tocar: laCita })).detalle, new RegExp(`^1 contribución perdió su sal sin un olvido que lo explique: ${retirada} `));
  // Sin el registro, que anota los olvidos, no se da por mala: no se comprueba.
  for (const lista of [contribuciones, conOtra]) {
    const sinRegistro = verificar(deConvocatoria, { tocar: { administracion: null, contribuciones: lista } });
    assert.deepEqual([sinRegistro.fallan, de(sinRegistro).estado, de(sinRegistro).detalle], [[], 'sin comprobar', 'falta el registro, que anota los olvidos']);
  }
});

test('lo que el informe copia de los documentos va a la vista: ni escapes de terminal ni texto del revés', () => {
  const carpeta = carpetaCon(concluido.documentos, { comparaciones: concluido.documentos.comparaciones.texto.replace('#,"comparaciones · ', '#,"comparaciones · \u001b[2K') });
  // Un fichero que no es del comicio, con un nombre que se lee del revés.
  writeFileSync(join(carpeta, 'nada\u202Evsc.csv'), '"A"');
  const texto = orden(carpeta);
  assert.equal(texto.status, 1, 'el libro ya no nombra al comicio como el registro: sale con 1');
  assert.ok(!/[\u001b\u202e]/.test(texto.stdout), 'ni el escape ni la inversión llegan a la terminal');
  assert.ok(texto.stdout.includes('comparaciones · \\u{1B}[2K'), 'el nombre del comicio, con el escape a la vista');
  assert.match(texto.stdout, /«nada\\u\{202E\}vsc\.csv» no tiene las columnas/);
  const json = orden(carpeta, '--json');
  assert.ok(!/[\u202e]/.test(json.stdout) && json.stdout.includes('\\u202e'), 'en el JSON, con su escape de JSON');
  assert.ok(JSON.parse(json.stdout).avisos.includes('«nada\u202Evsc.csv» no tiene las columnas de ningún documento del comicio'), 'que se lee igual');
});

// Con `--json` lo lee otro programa, por una tubería de la consola, donde caben
// 64 KB: más largo, llega entero, aunque tarde quien lo lee. Con `spawnSync` a
// secas, Node usa un socket, donde cabe más, y no se vería cortado.
test('un informe que no cabe en una tubería llega entero a quien lo lee despacio', () => {
  const comprobantes = Array.from({ length: 1000 }, (_, k) => `--comprobantes=${'no-existe-'.repeat(5)}${k}.json`);
  const { stdout } = spawnSync('sh', ['-c', '"$0" "$@" | { sleep 1; cat; }', NODE_DEL_VERIFICADOR, VERIFICADOR, carpetaCon(), '--json', ...comprobantes],
    { encoding: 'utf8', maxBuffer: 2 ** 22 });
  assert.ok(stdout.length > 2 ** 16, `son ${stdout.length} caracteres`);
  assert.equal(JSON.parse(stdout).avisos.length, 1000, 'con todos sus avisos');
});

// El comicio concluido, renombrado después, y su casa también: el libro ya no
// da la huella que se publicó al cierre, y lo dice.
const renombrado = (() => {
  const { s } = enLaFase('Votación');
  concluir(s);
  const alCierre = s.sellado('comparaciones').huella;
  assert.ok(s.renombrarComicio('Asamblea de otoño') === 'ok' && s.renombrarCasa('Ateneo Nuevo') === 'ok', 'renombra el comicio y la casa');
  return { documentos: documentosDe(s), alCierre };
})();

// Y el olvido, tras el cierre, de quien votó: sus filas se anulan.
const olvidoTrasElCierre = (() => {
  const { s, id } = enLaFase('Votación');
  concluir(s);
  const votantes = [...new Set(s.comicio(id).libro.filter((f) => f.tipo === 'voto').map((f) => f.votante))];
  const previa = s._sesion();
  assert.ok(votantes.some((v) => { s._sesion.set({ ...previa, nombre: v, puesto: 'Participante' }); return s.ejercerElOlvido() === 'ok'; }), 'alguien que votó se va');
  s.entrarConRol('Anfitrión', id);
  return { documentos: documentosDe(s) };
})();

test('tras el cierre, unos nombres nuevos dejan rehacer la huella que se publicó; un olvido que anula filas, no', () => {
  const r = verificar(renombrado.documentos);
  assert.equal(r.salida, 0, `sale con 0: ${r.fallan.join('; ')}`);
  assert.deepEqual([r.fallan, r.avisos], [[], []]);
  assert.equal(r.de('De qué comicio y casa es').detalle, '«Asamblea de otoño», de «Ateneo Nuevo», como los llama hoy el registro');
  assert.match(r.de('Lo que cambió tras el cierre').detalle,
    new RegExp(`^el nombre de la casa, de «.+» a «Ateneo Nuevo», el nombre del comicio, de «.+» a «Asamblea de otoño», como anota el registro; `
      + `con los nombres de entonces, da la huella que se publicó al cierre: ${renombrado.alCierre}$`));
  const o = verificar(olvidoTrasElCierre.documentos);
  assert.equal(o.salida, 0, `sale con 0: ${o.fallan.join('; ')}`);
  assert.deepEqual(o.fallan, []);
  assert.deepEqual(o.avisos.sort(), ['Censo: El censo da su huella', 'Libro de Comparaciones: Lo que cambió tras el cierre']);
  assert.match(o.de('Lo que cambió tras el cierre').detalle, /^\d+ filas anuladas, como anota el registro; sin el contenido de esas filas, la huella que se publicó al cierre, [0-9a-f]{16}…, no se rehace/);
});

// El olvido, tras el cierre, de quien no votó, pero da nombre al comicio: el
// libro lo dice, y el de entonces ya no se rehace; renombrado después, igual. Y
// el libro que lo dijera sin ese olvido en el registro no vale.
test('un nombre que un olvido tacha tras el cierre en el del comicio se explica, también renombrado después', () => {
  const { s, id } = enLaFase('Votación');
  const cuentas = s.cuentasDe(s.casaActiva()), conFilas = new Set(s.comicio(id).libro.map((f) => f.votante));
  const quien = Object.keys(cuentas).find((n) => cuentas[n].rol === 'Participante' && cuentas[n].estado === 'VERIFICADA' && !conFilas.has(n));
  assert.equal(s.renombrarComicio(`Homenaje a ${quien}`), 'ok');
  concluir(s);
  s._sesion.set({ nombre: quien, puesto: 'Participante', comicio: id, modoParticipacion: false });
  assert.equal(s.ejercerElOlvido(), 'ok');
  const de = (r) => r.de('Lo que cambió tras el cierre').detalle;
  for (const nombre of [null, 'Asamblea de invierno']) {
    assert.ok(s.entrarConRol('Anfitrión', id) && (!nombre || s.renombrarComicio(nombre) === 'ok'));
    const r = verificar(documentosDe(s));
    assert.equal(r.salida, 0, `sale con 0: ${r.fallan.join('; ')}`);
    assert.match(de(r), /^un nombre tachado en el de la casa o en el del comicio(, el nombre del comicio, de «.+» a «Asamblea de invierno»)?, como anota el registro; sin el nombre tachado, la huella/);
  }
  const { comparaciones } = renombrado.documentos;
  const fingido = verificar(renombrado.documentos, { tocar: { comparaciones: comparaciones.texto.replace('#,"lo que ha cambiado desde entonces:"', `$&\n#,"– ${NOMBRE_TACHADO_EN_EL_LIBRO}"`) } });
  assert.equal(fingido.salida, 1, 'sin el olvido, sale con 1');
  assert.equal(de(fingido), 'dice que un olvido tachó un nombre en el de la casa o en el del comicio, y ningún olvido posterior al cierre cambió el acta que se lo daba');
});

// Con el día de la DEMO movido atrás, un acta puede llevar una hora anterior a
// una apertura o a un cierre que ya pasaron. Lo que va antes y después lo dicen
// los sellos del registro, no la hora, y cada acto con plazo se decide con la
// hora con que se firma: ningún recorrido acaba en unos documentos que fallen.
// Cada uno, con la fase del comicio en que empieza, lo que se hace y lo que
// avisa el verificador al concluir. El reloj corre lo que diga `pasa`.
const SELLO_DE_LA_APERTURA = 'Registro administrativo: Igual desde la Votación';
const SELLO_DEL_CIERRE = 'Registro administrativo: Igual desde el cierre';
const LO_QUE_CAMBIA_UN_OLVIDO = ['Censo: El censo da su huella', 'Libro de Comparaciones: Lo que cambió tras el cierre'];
const DIA = 86_400_000, JUAN = 'Juan Bonito Bueno';
const vota = (s, id) => {
  const par = s.proponerComparacion();
  atrasarElDuelo(s, id);
  return par ? s.votar(par[0].id, par[1].id) : 'sin duelo';
};
const firma = (s, texto) => {
  s.abrirSalaDeFirma();
  s.saltarEsperaDeFirmaEnLaDemo();
  assert.equal(s.publicar(texto), 'ok');
};
const unVotante = (s, id) => s.comicio(id).libro.find((f) => f.tipo === 'voto' && s.cuentasDe(s.casaActiva())[f.votante].rol === 'Participante').votante;
const CON_EL_DIA_ATRAS = [
  ['el voto de quien dejó de ser Técnico en el segundo en que pidió su duelo', 'Votación', (s, id) => {
    const casa = s.casaActiva(), tecnico = Object.entries(s.cuentasDe(casa)).find(([, c]) => c.rol === 'Técnico')[0];
    s.viajarDias(1);
    assert.ok(s.renovarClave());
    s.volverAHoy();
    assert.equal(s.entrarConRol('Propietario'), true);
    assert.equal(s.nombrar(casa, tecnico, 'Participante'), 'ok');
    participa(s, tecnico, id);
    assert.equal(vota(s, id), 'ok');
  }, []],
  ['un cambio de nombre tras el cierre', 'Votación', (s) => {
    s.viajarDias(diasHastaElCierre(s));
    s.viajarDias(-3);
    assert.equal(s.renombrarCasa('Ateneo de la Ribera'), 'ok');
  }, [SELLO_DEL_CIERRE]],
  ['un voto con la fecha de ayer, tras activar hoy la cuenta', 'Votación', (s, id) => {
    participa(s, JUAN, id);
    assert.equal(s.activarConCodigo('123456'), 'ok');
    s.viajarDias(-1);
    assert.equal(vota(s, id), 'ok');
  }, []],
  ['un voto que llega tres días después, cuando su libro ya pasó el cierre,', 'Votación', (s, id, pasa) => {
    participa(s, JUAN, id);
    assert.equal(s.activarConCodigo('123456'), 'ok');
    s.viajarDias(-7);
    assert.equal(vota(s, id), 'ok');
    pasa(3 * DIA);
    assert.notEqual(vota(s, id), 'ok', 'no cabe');
  }, []],
  ['la configuración y un vínculo de un comicio que llegó a la Votación sin votos', 'Verificación', (s, id, pasa) => {
    pasa(12 * DIA);
    assert.ok(s.renovarClave() && s.fase() === 'Votación');
    s.viajarDias(-7);
    const { votosPorParticipante } = s.config();
    s.configurarComicio({ votosPorParticipante: votosPorParticipante + 5 });
    assert.equal(s.config().votosPorParticipante, votosPorParticipante, 'sigue siendo la ratio que fijó la apertura');
    assert.equal(s.cotejarVinculo('Ismael Prat', 'Cuerda grave'), 'ok', 'y el vínculo se corrige en la casa, no en el censo fijado');
  }, []],
  ['un duelo que pide quien activó su cuenta a diez segundos del cierre', 'Votación', (s, id, pasa) => {
    pasa(limiteDe(s.calendario(), 'finVotacion') - s.ahora() - 10_000);
    participa(s, JUAN, id);
    assert.equal(s.activarConCodigo('123456'), 'ok');
    s.viajarDias(-7);
    assert.equal(s.proponerComparacion(), null, 'se anotaría tras esa acta, sin tiempo para su espera');
  }, []],
  ['un olvido tras un cierre que solo alcanzó el día adelantado', 'Publicación', (s, id) => {
    participa(s, JUAN, id);
    assert.equal(s.activarConCodigo('123456'), 'ok');
    firma(s, 'Ensayar los martes en la sala grande.');
    while (s.fase() !== 'Clasificación') s.viajarDias(s.diasDeFase());
    s.volverAHoy();
    assert.equal(s.ejercerElOlvido(), 'ok');
  }, ['Censo: El censo da su huella', SELLO_DE_LA_APERTURA, SELLO_DEL_CIERRE]],
  ['un olvido con los documentos caducados, que al volver se publican otra vez,', 'Clasificación', (s, id) => {
    const votante = unVotante(s, id);
    s.viajarDias(200);
    assert.ok(s.documentosCaducados());
    participa(s, votante, id);
    assert.equal(s.ejercerElOlvido(), 'ok');
    s.volverAHoy();
  }, LO_QUE_CAMBIA_UN_OLVIDO],
  // Dos comicios de una casa, uno detrás de otro por un día. Con el día
  // adelantado se vota en el primero, y el segundo, sin duelos, vuelve a su
  // Publicación. El acta del olvido va tras ese voto: antes de escribirse, el
  // segundo abre su Votación, con el número de quien se va.
  ['un olvido que la casa firma más allá de la apertura de otro de sus comicios', 'Votación', (s) => {
    const inicio = (c) => limiteDe(c, 'inicio');
    const dos = [0, 1, 2, 3, 4, 5, 6].map((dia) => s.iniciosConvocables('UTC', dia, 1)[0]).sort((a, b) => inicio(a) - inicio(b)).slice(0, 2);
    const [primero, segundo] = dos.map((calendario, i) => {
      assert.equal(s.convocarComicio(`Reunión ${i}`, calendario), 'ok');
      return Object.values(s._comicios()).find((c) => c.nombre === `Reunión ${i}`).id;
    });
    const cuentas = s.cuentasDe(s.casaActiva());
    const [ana, ...otros] = Object.keys(cuentas).filter((n) => cuentas[n].estado === 'VERIFICADA' && cuentas[n].rol === 'Participante');
    const hasta = (fase) => { while (s.faseDe(segundo) !== fase) s.viajarDias(1); };
    hasta('Publicación');
    for (const c of [primero, segundo]) for (const n of [ana, ...otros.slice(0, 2)]) { participa(s, n, c); firma(s, `Que lo prepare ${ana}, o ${n}.`); }
    hasta('Votación');
    participa(s, otros[2], primero);
    assert.equal(vota(s, primero), 'ok');
    s.volverAHoy();
    assert.deepEqual([s.faseDe(primero), s.faseDe(segundo)], ['Votación', 'Publicación']);
    participa(s, ana, segundo);
    assert.equal(s.ejercerElOlvido(), 'ok');
    return segundo;
  }, ['Censo: El censo da su huella']],
  ['el cargo de Técnico de quien recibió un duelo con el día adelantado', 'Publicación', (s, id) => {
    const casa = s.casaActiva(), cuentas = s.cuentasDe(casa), firmantes = s.comicio(id).contribuciones.map((p) => p.firmante);
    const nuevo = Object.keys(cuentas).find((n) => cuentas[n].estado === 'VERIFICADA' && cuentas[n].rol === 'Participante' && !firmantes.includes(n));
    s.viajarDias(s.diasDeFase());
    participa(s, nuevo, id);
    assert.ok(s.proponerComparacion());
    s.volverAHoy();
    assert.equal(s.entrarConRol('Propietario'), true);
    assert.equal(s.nombrar(casa, nuevo, 'Técnico'), 'con-actividad-abierta', 'su duelo sigue en el libro');
  }, []],
  ['el cargo de Técnico de quien votó en un comicio concluido', 'Clasificación', (s, id) => {
    const casa = s.casaActiva(), votante = unVotante(s, id);
    s.viajarDias(-14);
    assert.equal(s.entrarConRol('Propietario'), true);
    assert.equal(s.nombrar(casa, votante, 'Técnico'), 'ok');
  }, [SELLO_DE_LA_APERTURA, SELLO_DEL_CIERRE]]
];
for (const [que, fase, recorre, avisos] of CON_EL_DIA_ATRAS) {
  test(`con el día de la DEMO movido atrás, ${que} no da ningún fallo`, () => {
    let ahora = Date.now();
    const { s, id } = enLaFase(fase, () => ahora);
    const visto = recorre(s, id, (ms) => { ahora += ms; }) ?? id;
    assert.equal(s.entrarConRol('Anfitrión', visto), true);
    if (s.fase() !== 'Clasificación') s.viajarDias(diasHastaElCierre(s));
    assert.equal(s.fase(), 'Clasificación');
    const r = verificar(documentosDe(s));
    assert.deepEqual(r.fallan.map((f) => `${f}: ${r.de(f).detalle}`), []);
    assert.deepEqual(r.avisos.sort(), [...avisos].sort());
    // Ni sin el libro, que da los sellos: la hora sola no dice qué fue antes.
    assert.deepEqual(verificar(documentosDe(s), { tocar: { comparaciones: null } }).fallan, []);
  });
}

// Si dos olvidos dejaran iguales dos nombres, el segundo lleva un número
// («… (2)»), y el registro escribe la marca sola: un cambio de nombre parte
// del numerado, y el censo publica así su vínculo, también en un ámbito.
test('un nombre que dos olvidos dejaron con número se cambia después, y su vínculo cuenta en el censo y en el ámbito', () => {
  const { s, id } = enLaFase('Votación');
  const otro = s.comiciosDeLaCasa().map((c) => c.id).find((c) => c !== id), cuentas = s.cuentasDe(s.casaActiva());
  const activadas = Object.keys(cuentas).filter((n) => n !== s.miNombre() && cuentas[n].estado === 'VERIFICADA');
  const [a, b] = activadas.filter((n) => cuentas[n].rol === 'Participante').slice(-2), [x, y] = activadas.filter((n) => n !== a && n !== b);
  assert.deepEqual([s.cotejarVinculo(x, `Equipo de ${a}`), s.cotejarVinculo(y, `Equipo de ${b}`), s.renombrarComicio(`Homenaje a ${a}`)], ['ok', 'ok', 'ok']);
  assert.equal(s.convocarComicio('Jornadas', s.iniciosConvocables('UTC', 0, 1)[0]), 'ok');
  const ids = s.comiciosDeLaCasa().map((c) => c.id), jornadas = ids.find((c) => c !== id && c !== otro);
  assert.equal(s.declararAmbito(jornadas, { vinculos: [`Equipo de ${b}`], incluidos: [], excluidos: [] }), 'ok');
  assert.ok(s.entrarConRol('Anfitrión', otro) && s.renombrarComicio(`Homenaje a ${b}`) === 'ok');
  for (const n of [a, b]) { s._sesion.set({ nombre: n, puesto: 'Participante', comicio: id, modoParticipacion: false }); assert.equal(s.ejercerElOlvido(), 'ok'); }
  const numerado = ids.find((c) => / \(2\)$/.test(s.comicio(c).nombre));
  assert.ok(s.entrarConRol('Anfitrión', numerado));
  // Con los comprobantes de entonces, que llevan ese número.
  const conNumero = ficheroDeComprobantes(comprobantesDeLaSesion(s));
  assert.equal(s.renombrarComicio('Comisión de fiestas'), 'ok', 'el comicio que quedó con número se renombra');
  assert.ok(s.entrarConRol('Anfitrión', jornadas));
  concluir(s);
  for (const c of [numerado, jornadas]) {
    assert.ok(s.entrarConRol('Anfitrión', c));
    const r = verificar(documentosDe(s), { comprobantes: c === numerado ? conNumero : null });
    assert.equal(r.salida, 0, `«${s.nombreDelComicio()}» sale con 0: ${r.fallan.join('; ')}`);
    if (c === numerado) assert.match(r.de('De qué comicio son').detalle, /«Homenaje a Identidad olvidada \(2\)».*, como los llamaba el registro hasta su acta \d+$/);
  }
  assert.match(s.sellado('participantes').csv, new RegExp(`"${y}","Equipo de Identidad olvidada \\(2\\)"`), 'y su censo lleva el vínculo con su número');
});
// Y quien se llevó sus comprobantes antes de que un olvido tachara a alguien en
// los nombres del comicio y de la casa los tiene con los de entonces.
test('los comprobantes de antes de que un olvido tachara un nombre en el del comicio y en el de la casa se comprueban igual', () => {
  const { s, id } = enLaFase('Votación');
  const votan = new Set(s.comicio(id).libro.map((f) => f.votante));
  const [seVa] = Object.entries(s.cuentasDe(s.casaActiva())).find(([n, c]) => c.rol === 'Participante' && c.estado === 'VERIFICADA' && !votan.has(n));
  assert.deepEqual([s.renombrarComicio(`Homenaje a ${seVa}`), s.renombrarCasa(`Casa de ${seVa}`)], ['ok', 'ok']);
  const comprobantes = ficheroDeComprobantes(comprobantesDeLaSesion(s));
  s._sesion.set({ nombre: seVa, puesto: 'Participante', comicio: id, modoParticipacion: false });
  assert.equal(s.ejercerElOlvido(), 'ok');
  assert.equal(s.entrarConRol('Anfitrión', id), true);
  concluir(s);
  const r = verificar(documentosDe(s), { comprobantes });
  assert.deepEqual([r.salida, r.fallan], [0, []]);
  assert.match(r.de('De qué comicio son').detalle, /, como se llamaban antes de que un olvido tachara un nombre$/);
  // Los de otro comicio, no: lo tachado ha de ser un nombre, y lo demás, igual.
  const otros = { ...comprobantes, contenido: comprobantes.contenido.replace('Homenaje a ', 'Despedida de ') };
  assert.match(verificar(documentosDe(s), { comprobantes: otros }).informe.avisos.join(), /el registro nunca los llamó así: no se comprueban$/);
});
// Y el vínculo que ya llevaba número y vuelve a chocar, dos.
test('un vínculo al que cuatro olvidos dejaron con dos números sigue siendo el que dice el registro', () => {
  const { s } = enLaFase('Votación');
  const [a, b, c, d, ...los] = Object.entries(s.cuentasDe(s.casaActiva())).flatMap(([n, u]) => (u.rol === 'Participante' && u.estado === 'VERIFICADA' ? [n] : [])).slice(-8);
  assert.deepEqual([[a, c], [b, c], [a, d], [b, d]].map(([x, y], i) => s.cotejarVinculo(los[i], `Mesa: ${x} y ${y}`)), ['ok', 'ok', 'ok', 'ok']);
  assert.equal(s.convocarComicio('Jornadas', s.iniciosConvocables('UTC', 0, 1)[0]), 'ok');
  const jornadas = s.comiciosDeLaCasa().find((x) => x.nombre === 'Jornadas').id;
  for (const n of [a, b, c, d]) { s._sesion.set({ nombre: n, puesto: 'Participante', comicio: jornadas, modoParticipacion: false }); assert.equal(s.ejercerElOlvido(), 'ok'); }
  assert.ok(s.entrarConRol('Anfitrión', jornadas));
  concluir(s);
  assert.match(s.sellado('participantes').csv, /"Mesa: Identidad olvidada y Identidad olvidada \(2\) \(2\)"/);
  const r = verificar(documentosDe(s));
  assert.deepEqual([r.salida, r.fallan], [0, []]);
});

// Lo que tacha un olvido ya no da su hoja, pero el acta del olvido cita cada
// contribución con número que tachó, con la huella de cómo queda: quien cambiara
// después otra, con la marca del olvido, no la haría pasar por tachada.
test('tras un olvido, el texto de un referente cambiado por otro con la marca del olvido, sin su sal, se delata', () => {
  const { contribuciones, referentes } = olvidoTrasElCierre.documentos;
  const rs = lineas(referentes.texto), k = rs.findIndex((l) => l.startsWith('"1",')), primero = celdas(rs[k]);
  const cs = lineas(contribuciones.texto), i = cs.findIndex((l, n) => n > 0 && celdas(l)[0] === primero[3]);
  const suya = celdas(cs[i]), otro = 'Que todo siga como está, dijo Identidad olvidada, y nada más.';
  [suya[1], suya[3], primero[4]] = [otro, '', otro];
  const tocar = { contribuciones: [...cs.slice(0, i), linea(suya), ...cs.slice(i + 1)].join('\n'),
    referentes: [...rs.slice(0, k), linea(primero), ...rs.slice(k + 1)].join('\n') };
  const r = verificar(olvidoTrasElCierre.documentos, { tocar });
  assert.equal(r.salida, 1, 'ninguna cadena se rompe, pero sale con 1');
  assert.ok(r.fallan.includes('Contribuciones: Cada texto, con su firma'), r.fallan.join('; '));
  assert.match(r.de('Cada texto, con su firma').detalle,
    new RegExp(`^1 contribución perdió su sal sin un olvido que lo explique: ${suya[0]} `));
});

test('un acta que un olvido tachó, reescrita como un cambio del umbral, se delata: ya no da la huella que le puso su olvido', () => {
  // La primera que tachó, el alta de quien se fue: ahora cambia el umbral, y
  // Referentes dice el veredicto que le toca.
  const tocados = conLasActas(olvidoTrasElCierre.documentos, (actas) => {
    const suya = actas.find((a) => a[3] === 'Identidad olvidada');
    assert.equal(suya[4], 'Crea su cuenta de Participante');
    suya[4] = 'Actualiza la configuración del comicio: umbral de participación del 60 % al 99 %';
  });
  const [, votaron, conVoto] = /participación: ([\d.]+) de ([\d.]+) cuentas con voto/.exec(olvidoTrasElCierre.documentos.referentes.texto).map((x) => Number(x));
  const veredicto = votaron * 100 >= 99 * conVoto ? 'que la participación alcanza' : 'que la participación no alcanza';
  const referentes = olvidoTrasElCierre.documentos.referentes.texto
    .replace(/(fijado al abrirse la Votación: )\d+ %, [^"]+/, `$199 %, ${veredicto}`);
  const r = verificar(olvidoTrasElCierre.documentos, { tocar: { ...tocados, referentes } });
  assert.equal(r.salida, 1, 'ninguna cadena se rompe, pero sale con 1');
  assert.ok(r.fallan.includes('Registro administrativo: Ninguna acta cambió'), r.fallan.join('; '));
  assert.match(r.de('Ninguna acta cambió').detalle, /^1 acta no da su hoja: \d+ \(la que cambió un olvido ha de dar la huella que le pone el último que la cita\)$/);
  // En un registro sin ningún olvido, no habla de ellos.
  const { texto } = concluido.documentos.administracion;
  const sinOlvidos = verificar(concluido.documentos, { tocar: { administracion: texto.replace('Crea su cuenta de Participante', 'Crea una cuenta') } });
  assert.match(sinOlvidos.de('Ninguna acta cambió').detalle, /^1 acta no da su hoja: \d+$/);
});

// El compromiso de la semilla lo firma el servicio. Firmado por quien convocó,
// aunque la cadena y los sellos se rehagan, no pasa por compromiso: un olvido
// podría cambiarlo.
test('el compromiso de la semilla, firmado por quien convocó, no pasa por comprometido', () => {
  const tocados = conLasActas(concluido.documentos, (actas) => {
    const i = actas.findIndex((a) => a[4].startsWith('Compromete la semilla del sorteo'));
    assert.equal(actas[i][3], 'Servicio Zovilop');
    actas[i][3] = actas[i - 1][3];
  });
  const r = verificar(concluido.documentos, { tocar: tocados });
  assert.deepEqual([r.salida, r.fallan], [1, [QUIEN_FIRMA, 'Semilla: La semilla se fijó al convocar']]);
});

// Si quien hizo nacer el comicio ejerce el olvido, cambian las actas que firmó
// al nacer, también la que declaró su configuración, y las ata el acta del
// olvido. La de la semilla, que firma el servicio, no la toca ninguno. Aquí, el
// de quien votó y se fue tras el cierre cita además las cinco del nacimiento
// que firmó una persona, con el registro rehecho. Con él pudo cambiar el
// umbral: se avisa.
test('si un olvido cambió las actas con que nació el comicio, la suya las ata; de la ratio y del umbral, que pudo cambiar con ellas, se avisa', () => {
  const tocados = conLasActas(olvidoTrasElCierre.documentos, (actas) => {
    const deUnaPersona = actas.slice(0, 6).filter((a) => a[3] !== 'Servicio Zovilop');
    assert.equal(deUnaPersona.length, 5, 'la de la semilla la firma el servicio');
    for (const a of deUnaPersona) [a[3], a[5]] = ['Identidad olvidada', a[0].padStart(32, 'd')];
    // El olvido las cita, cada una con la huella de cómo queda.
    const olvido = actas.find((a) => a[3] === 'Identidad olvidada' && a[4].startsWith('Ejerce el derecho al olvido'));
    const citas = deUnaPersona.map((a) => `el acta ${a[0]} (queda con la huella ${hojaDelActa(a)})`).join(', ');
    olvido[4] = olvido[4].includes('; cambia ') ? olvido[4].replace('; cambia ', `; cambia ${citas}, `) : `${olvido[4]}; cambia ${citas}`;
    assert.match(olvido[4], /; cambia el acta 1 \(queda con la huella [0-9a-f]{64}\), el acta 2 /);
  });
  const r = verificar(olvidoTrasElCierre.documentos, { tocar: tocados });
  assert.deepEqual([r.salida, r.fallan], [0, []], 'ninguna cadena se rompe: no falla');
  const suyas = ['Ninguna acta cambió', 'La configuración, declarada al nacer', 'La ratio, la de su configuración', 'El umbral, el de su configuración',
    'La semilla se fijó al convocar'];
  assert.deepEqual(suyas.map((regla) => r.de(regla).estado), ['cumple', 'cumple', 'aviso', 'aviso', 'cumple']);
  assert.equal(r.de('El umbral, el de su configuración').detalle, '60: el acta 6 lo declara en 60 al nacer el comicio, y ninguna lo cambia antes de abrirse '
    + 'la Votación; pero un olvido cambió esa acta, y si solo tachó un nombre lo sabe quien guardó el registro de antes');
  // Y reescrita después, la del calendario ya no da la huella que le puso su
  // olvido, aunque la cadena se rehaga.
  const reescrita = conLasActas({ comparaciones: { texto: tocados.comparaciones }, administracion: { texto: tocados.administracion } },
    (actas) => { actas[3][4] = actas[3][4].replace(/desde el (\d{2})/, (_, d) => `desde el ${d === '01' ? '02' : '01'}`); });
  const mal = verificar(olvidoTrasElCierre.documentos, { tocar: reescrita });
  assert.ok(mal.fallan.includes('Registro administrativo: Ninguna acta cambió'), mal.fallan.join('; '));
  assert.equal(mal.de('La semilla se fijó al convocar').detalle, 'el acta 5 o la del calendario no salen de su sal ni de la huella de su olvido');
});

// A las 12:00 de Kiritimati, en UTC aún es la víspera: el libro fecha así su
// cierre las dos veces que lo dice.
test('la huella publicada al cierre se fecha en UTC, como lo demás, en cualquier zona', () => {
  const s = fachada();
  assert.ok(s.entrarConRol('Anfitrión', s.comicioEnFase('Votación')));
  assert.equal(s.convocarComicio('Jornadas', s.iniciosConvocables('Pacific/Kiritimati', 0, 1)[0]), 'ok');
  assert.ok(s.entrarEnComicio(s.comiciosDeLaCasa().find((c) => c.nombre === 'Jornadas').id));
  s.viajarDias(diasHastaElCierre(s));
  s.alDia();
  assert.equal(s.renombrarComicio('Jornadas de otoño'), 'ok');
  const libro = s.sellado('comparaciones').csv, r = verificar(documentosDe(s));
  assert.equal(/publicada al cierre: [0-9a-f]{64} \((.{10})\)/.exec(libro)[1], /se cerró el (.{10})/.exec(libro)[1]);
  assert.deepEqual([r.salida, r.fallan], [0, []]);
});

// El libro renombrado, tocado en lo que dice tras el cierre.
const TRAS_EL_CIERRE_TOCADO = [
  ['otra huella publicada al cierre', (t) => t.replace(/publicada al cierre: [0-9a-f]{64}/, `publicada al cierre: ${'7'.repeat(64)}`),
    /^con los nombres de entonces, el libro da [0-9a-f]{64}, y no la que dice que se publicó al cierre$/],
  ['otro nombre de entonces', (t) => t.replace(/el comicio se llamaba «[^»]+»/, 'el comicio se llamaba «Asamblea de primavera»'),
    /^anota .*, y el registro anota tras el cierre /],
  ['que nada de lo que consta lo explica', (t) => t.replace(/#,"lo que ha cambiado desde entonces:"(\n#,"– [^\n]*)+/,
    '#,"y nada de lo que consta lo explica: ni filas anuladas por un derecho al olvido ni un cambio de nombre"'),
    /^dice que ya no da la huella que se publicó al cierre, y que nada de lo que consta lo explica$/],
  ['sin decir que cambió', (t) => t.replace(/\n#,"huella SHA-256 publicada al cierre[^]*?(?=\n"ID",)/, ''),
    /, y el libro no dice que ya no da la huella que se publicó al cierre \(uno descargado antes no lo dice\)$/],
  ['otra fecha del cierre', (t) => t.replace(/al cierre: ([0-9a-f]{64}) \((\d{2})\//, (_, h, d) => `al cierre: ${h} (${d === '01' ? '02' : '01'}/`),
    /^fecha el cierre el \d{2}\/\d{2}\/\d{4}, y la votación se cerró el \d{2}\/\d{2}\/\d{4}$/]
];
for (const [que, tocar, detalle] of TRAS_EL_CIERRE_TOCADO) {
  test(`tras el cierre, se delata ${que}`, () => {
    const texto = renombrado.documentos.comparaciones.texto, tocado = tocar(texto);
    assert.notEqual(tocado, texto, 'el libro ha cambiado');
    const r = verificar(renombrado.documentos, { tocar: { comparaciones: tocado } });
    assert.equal(r.salida, 1, 'sale con 1');
    const regla = r.de('Lo que cambió tras el cierre');
    assert.equal(regla?.estado, 'falla', r.fallan.join('; '));
    assert.match(regla.detalle, detalle);
  });
}

test('la cadena rehecha no salva la huella anotada', () => {
  const tocado = conUnVotoDelReves(concluido.documentos.comparaciones.texto, { encadenar: true });
  const r = verificar(concluido.documentos, { tocar: { comparaciones: tocado }, opciones: ['--huella', concluido.hashes[0]] });
  assert.equal(r.salida, 1);
  assert.ok(!r.fallan.includes('Libro de Comparaciones: Cadena sin romper'), 'la cadena cuadra');
  assert.ok(r.fallan.some((f) => f.startsWith('Documentos: La huella anotada')), 'pero la huella anotada ya no es la de ningún documento');
});

// Lo anotado aparte. Las huellas que citan los documentos: la de la lista y la
// del censo congelados, que cita el libro; el compromiso de la semilla, del
// registro, y la del libro publicada al cierre. Cada una, con lo que dice la
// regla que la rehace.
const citada = (texto, frase) => new RegExp(`${frase}[^"]*?([0-9a-f]{64})`).exec(texto)?.[1];
const anotadas = (r) => r.informe.comprobaciones.filter((c) => c.regla.startsWith('La huella anotada')).map((c) => `${c.estado}: ${c.detalle}`);
// El registro sigue creciendo: la huella que alguien anotó un día es la de sus
// primeras actas, y nadie las tocó.
test('la huella del registro que se anotó un día sigue siendo la suya con las actas de después; con una de antes cambiada, no', () => {
  const { administracion } = concluido.documentos, ls = lineas(administracion.texto), anotada = sha256(ls.slice(0, 11).join('\n'));
  const dice = (tocar = {}) => anotadas(verificar(concluido.documentos, { tocar, opciones: ['--huella', anotada] }));
  assert.deepEqual(dice(), ['cumple: es la del registro administrativo cuando llevaba 10 actas; las demás se añadieron después']);
  assert.deepEqual(dice({ administracion: [...ls.slice(0, 5), ls[5].replace(/"([0-9a-f]{64})"$/, `"${'0'.repeat(64)}"`), ...ls.slice(6)].join('\n') }),
    ['falla: no es la de ningún documento leído, ni ninguna de las que citan']);
});
test('una huella anotada de las que citan los documentos dice lo que dice la regla que la rehace', () => {
  const libro = concluido.documentos.comparaciones.texto, otra = 'f'.repeat(64);
  const [lista, censo, semilla] = ['huella de la lista congelada', 'huella del censo congelado', 'su huella SHA-256, comprometida'].map((f) => citada(libro, f));
  const acta = /comprometida al convocarse el comicio en el acta (\d+) del registro/.exec(libro)[1];
  // El censo de un comicio concluido sin olvidos es el congelado: su huella es
  // la de un documento leído, y basta.
  const r = verificar(concluido.documentos, { opciones: [lista, censo, semilla, otra].flatMap((h) => ['--huella', h]) });
  assert.equal(r.salida, 1);
  assert.deepEqual(r.fallan, [`Documentos: La huella anotada ${'f'.repeat(16)}…`]);
  assert.deepEqual(anotadas(r), ['cumple: es la huella de la lista congelada, que cita el libro: la dan los documentos («Contribuciones: La lista da su huella»)',
    `cumple: es la del censo, «${concluido.documentos.participantes.fichero}», y la huella del censo congelado, que cita el libro`,
    `cumple: es el compromiso de la semilla, que firmó el acta ${acta} del registro: la dan los documentos («Semilla: La semilla se fijó al convocar»)`,
    'falla: no es la de ningún documento leído, ni ninguna de las que citan']);
  // Sin el libro, el compromiso lo da el registro; y la que no sale puede ser la
  // del que falta: ninguna falla.
  const sinLibro = verificar(concluido.documentos, { tocar: { comparaciones: null }, opciones: [semilla, otra].flatMap((h) => ['--huella', h]) });
  assert.deepEqual([sinLibro.salida, sinLibro.fallan, anotadas(sinLibro)], [2, [],
    [`sin comprobar: es el compromiso de la semilla, que firmó el acta ${acta} del registro: falta con qué rehacerla («Semilla: La semilla se fijó al convocar»)`,
      'sin comprobar: no es la de ningún documento leído, y falta el libro de Comparaciones']]);
  // La del libro publicada al cierre: renombrados, la rehacen; tras un olvido
  // que anula filas, ya no, y avisa, como el censo, que tachó su fila.
  const publicada = (s) => citada(s.documentos.comparaciones.texto, 'huella SHA-256 publicada al cierre');
  assert.equal(publicada(renombrado), renombrado.alCierre);
  assert.deepEqual(anotadas(verificar(renombrado.documentos, { opciones: ['--huella', renombrado.alCierre] })),
    ['cumple: es la huella del libro publicada al cierre: la dan los documentos («Libro de Comparaciones: Lo que cambió tras el cierre»)']);
  const o = verificar(olvidoTrasElCierre.documentos, { opciones: ['--huella', publicada(olvidoTrasElCierre),
    '--huella', citada(olvidoTrasElCierre.documentos.comparaciones.texto, 'huella del censo congelado')] });
  assert.equal(o.salida, 0, 'lo que avisa no falla');
  assert.deepEqual(anotadas(o), ['aviso: es la huella del libro publicada al cierre: los documentos ya no la rehacen («Libro de Comparaciones: Lo que cambió tras el cierre»)',
    'aviso: es la huella del censo congelado, que cita el libro: los documentos ya no la rehacen («Censo: El censo da su huella»)']);
});

// Un testigo anotado, como el de los comprobantes, pero de cualquiera: cuántas
// filas tenía el libro, o actas el registro, y el eslabón de la última. Lo de
// después se añadió luego; lo de antes no se tocó.
test('un testigo anotado del libro o del registro: el documento pasa por él, aunque siga después; tocado antes, no', () => {
  const libro = concluido.documentos.comparaciones.texto, filas = lineas(libro).filter((l) => /^"\d+",/.test(l)).map(celdas), n = filas.length;
  const actas = lineas(concluido.documentos.administracion.texto).filter((l) => /^"\d+",/.test(l)).map(celdas);
  const [, sello, eslabon] = /llevaba (\d+) actas al cerrarse la votación; el eslabón de la última era ([0-9a-f]{64})/.exec(libro);
  const testigos = (r) => r.informe.comprobaciones.filter((c) => c.regla.startsWith('El testigo')).map((c) => `${c.estado}: ${c.detalle}`);
  const r = verificar(concluido.documentos, { opciones: ['--testigo', `10:${filas[9][8]}`, `--testigo=${n}:${filas[n - 1][8].toUpperCase()}`,
    '--testigo-del-registro', `${sello}:${eslabon}`, '--testigo', `${n + 1}:${'a'.repeat(64)}`, '--testigo-del-registro', `3:${eslabon}`] });
  assert.equal(r.salida, 1);
  assert.deepEqual(testigos(r), [`cumple: la fila 10 lleva ese eslabón, y tras ella hay ${n - 10} filas`, `cumple: la fila ${n} lleva ese eslabón, y es la última`,
    `cumple: el acta ${sello} lleva ese eslabón, y ${actas.length > Number(sello) ? `tras ella hay ${actas.length - Number(sello)} actas` : 'es la última'}`,
    `falla: anotó ${n + 1} filas, y el libro tiene ${n}`, 'falla: el acta 3 ya no lleva ese eslabón: se cambió algo de antes']);
  assert.equal(r.informe.comprobaciones.find((c) => c.estado === 'falla' && c.regla.startsWith('El testigo del libro')).regla, `El testigo del libro ${n + 1}:${'a'.repeat(16)}…`);
  // Un voto del revés, la segunda fila, con la cadena rehecha: la cadena
  // cuadra, y el libro pasa por el testigo de antes, pero no por el de después.
  const tocado = conUnVotoDelReves(libro, { encadenar: true });
  const t = verificar(concluido.documentos, { tocar: { comparaciones: tocado }, opciones: ['--testigo', `1:${filas[0][8]}`, '--testigo', `10:${filas[9][8]}`] });
  assert.ok(!t.fallan.includes('Libro de Comparaciones: Cadena sin romper'), 'la cadena cuadra');
  assert.deepEqual(testigos(t), [`cumple: la fila 1 lleva ese eslabón, y tras ella hay ${n - 1} filas`, 'falla: la fila 10 ya no lleva ese eslabón: se cambió algo de antes']);
  // Sin el libro, no hay con qué compararlo.
  const sin = verificar(concluido.documentos, { tocar: { comparaciones: null }, opciones: ['--testigo', `10:${filas[9][8]}`] });
  assert.deepEqual(testigos(sin), ['sin comprobar: falta el libro de Comparaciones']);
});

// El registro de antes del cierre, con el libro del cierre: el sello cuenta
// actas que ese registro aún no tenía, y el informe dice cuántas tiene.
test('un registro descargado antes del cierre no lleva las actas que cuenta el sello del cierre, y el informe lo dice', () => {
  const sello = verificar(concluido.documentos).de('Igual desde el cierre');
  const contadas = Number(/^(\d+) actas? antes del cierre/.exec(sello.detalle)?.[1]);
  assert.ok(contadas > 1, `el sello del cierre cuenta ${contadas} actas`);
  const registro = concluido.documentos.administracion.texto, ls = lineas(registro);
  const corto = ls.slice(0, 1 + contadas - 1).join('\n');
  const r = verificar(concluido.documentos, { tocar: { administracion: corto } });
  const roto = r.de('Igual desde el cierre');
  assert.equal(roto.estado, 'falla');
  assert.equal(roto.detalle, `cuenta ${contadas} actas, y el registro tiene ${contadas - 1}: uno descargado antes del cierre no lleva las que se firmaron después`);
});

// Y al revés: los cuatro que se guardaron al concluir, con el registro de
// después de un cambio de nombre o de un olvido, no cuadran con él, y el
// informe dice que pueden ser de antes.
test('los documentos guardados antes de un cambio de nombre o de un olvido no cuadran con el registro de después, y el informe dice por qué', () => {
  const { s, id } = enLaFase('Clasificación'), conElRegistroDeHoy = () => verificar({ ...deClasificacion, administracion: documentosDe(s).administracion });
  assert.equal(s.renombrarComicio('Prioridades del año'), 'ok');
  assert.match(conElRegistroDeHoy().de('Lo que cambió tras el cierre').detalle, /\(uno descargado antes no lo dice\)$/);
  const quien = s.comicio(id).libro.map((l) => l.votante).find((v) => s.cuentasDe(s.casaActiva())[v]?.rol === 'Participante');
  s._sesion.update((z) => ({ ...z, nombre: quien, puesto: 'Participante' }));
  assert.equal(s.ejercerElOlvido(), 'ok');
  assert.equal(s.entrarConRol('Anfitrión', id), true);
  assert.match(conElRegistroDeHoy().de('Cada anulada, con su olvido').detalle, /^\d+ filas siguen a nombre .* \(un libro descargado antes de ese olvido aún no las lleva anuladas\)$/);
});

// Un censo guardado en Latin-1 rompe las tildes de sus columnas: no se
// reconoce, y el aviso dice por qué.
test('un documento que no es UTF-8 no se reconoce, y el aviso dice por qué', () => {
  const { fichero, texto } = concluido.documentos.participantes;
  const r = verificar(concluido.documentos, { tocar: { participantes: Buffer.from(texto, 'latin1') } });
  assert.equal(r.salida, 2);
  assert.deepEqual(r.informe.avisos, [`«${fichero}» no tiene las columnas de ningún documento del comicio: no es UTF-8 válido`]);
  assert.deepEqual([r.informe.faltan, r.informe.resumen.avisos, r.informe.resumen.faltan], [['el censo'], 1, 1], 'y el recuento cuenta el aviso y el que falta');
});

// Un censo con los saltos en CRLF, como lo deja un editor: el informe lo dice
// una vez, con cuántos renglones, y no toma por texto añadido el retorno de
// carro que queda tras la última comilla de cada uno.
test('un documento con saltos CRLF lo dice una vez, y no anuncia nada tras sus celdas', () => {
  const { fichero, texto } = concluido.documentos.participantes;
  const formato = (tocado) => verificar(concluido.documentos, { tocar: { participantes: tocado } })
    .de('el censo, en su formato');
  const todos = formato(texto.replaceAll('\n', '\r\n'));
  assert.equal(todos.estado, 'falla');
  assert.equal(todos.detalle, `«${fichero}»: ${lineas(texto).length - 1} renglones acaban en CRLF, y no en LF`);
  assert.equal(formato(texto.replace('\n', '\r\n')).detalle, `«${fichero}»: 1 renglón acaba en CRLF, y no en LF`);
});

// Sin uno de los cinco, lo que no se pudo mirar queda sin comprobar: ni se da
// por bueno ni falla, tampoco con un olvido por medio, que explica una fila
// anulada, una contribución retirada o un duelo servido con otro abierto, y que
// no deja rehacer el número de cada persona. Y ese documento, suelto, tampoco
// falla por los otros cuatro.
const SIN_EL = [
  ['participantes', 'el censo', ['Cada votante, en el censo', 'Cada votante, con su cuenta activada', 'Los pesos se rehicieron cuando tocaba', 'Cada texto, con su firma',
    'Cada firma, de quien podía firmar', 'Las cuentas con voto, las del registro']],
  ['contribuciones', 'Contribuciones', ['Nadie juzgó la suya', 'El techo sale de la ratio', 'Un duelo abierto a la vez', 'Cada persona, con su número', 'Cada emparejamiento sale del sorteo',
    'La clasificación sale del libro', 'La visibilidad sale del libro']],
  ['comparaciones', 'el libro de Comparaciones', ['Cada firma, de quien podía firmar', 'La lista da su huella', 'Cada contribución, con su número', 'El censo da su huella', 'Cada persona, con su número',
    'Cada emparejamiento sale del sorteo', 'La clasificación sale del libro', 'La participación sale del libro', 'Las cuentas con voto, las del registro', 'La visibilidad sale del libro']],
  ['referentes', 'Referentes', ['Cada persona, con su número']],
  ['administracion', 'el registro administrativo', ['Cada anulada, con su olvido', 'Cada olvido, en su sitio del libro', 'De qué comicio y casa es', 'El techo sale de la ratio',
    'La ratio, la de su configuración', 'Un duelo abierto a la vez', 'La Votación, la del calendario', 'Cada votante, con su cuenta activada', 'La semilla se fijó al convocar',
    'Cada texto, con su firma', 'Cada firma, de quien podía firmar', 'Cada texto, en una línea, sin caracteres invisibles y dentro de su largo', 'El censo, el del registro', 'Cada fila tachada, con su olvido', 'El censo da su huella',
    'Cada persona, con su número', 'Cada emparejamiento sale del sorteo', 'El umbral, el de su configuración', 'Las cuentas con voto, las del registro']]
];
for (const [que, falta, sinComprobar] of SIN_EL) {
  test(`sin ${falta}, sale con 2, lo dice y no da por bueno ni por malo lo que no puede mirar`, () => {
    const r = verificar(conOlvido.documentos, { tocar: { [que]: null } });
    assert.deepEqual([r.salida, r.informe.avisos, r.informe.faltan, r.informe.resumen.faltan, r.fallan], [2, [], [falta], 1, []]);
    assert.deepEqual(r.sinComprobar.map((x) => x.replace(/^.*?: /, '')), sinComprobar);
    assert.deepEqual(verificar({ [que]: conOlvido.documentos[que] }).fallan, []);
  });
}

// La guía de auditoría cierra cada paso con lo que ha de verse: el recuento
// con que acaba el informe, con los cinco documentos de «Prioridades del
// barrio», y antes del cierre, con los tres de «Asamblea general» que se
// descargan mientras se vota (el censo, el registro y la lista congelada), que
// salen con 2 aunque nada falle. Los dos, con la siembra de hoy: si un cambio
// en el verificador o en ella los mueve, esta unitaria lo dice, y la guía se
// reescribe con ella.
test('la guía de auditoría da el recuento con que acaba el informe, concluido el comicio y antes del cierre', () => {
  const guia = readFileSync(new URL('../../auditoria.md', import.meta.url), 'utf8');
  const recuento = (desde, hasta) => {
    const trozo = guia.slice(guia.indexOf(desde), guia.indexOf(hasta, guia.indexOf(desde)));
    return /\n```text\n([^\n]+)\n```\n/.exec(trozo)?.[1];
  };
  const enTexto = (documentos) => {
    const { status, stdout } = orden(carpetaCon(documentos));
    return [status, stdout.trim().split('\n').at(-1)];
  };
  assert.deepEqual(enTexto(deClasificacion), [0, recuento('### 4. Ejecutar el verificador', '### 5. ')],
    'el paso 4 da el recuento de los cinco, y la orden sale con 0');
  const recorrido = guia.slice(guia.indexOf('## El recorrido, paso a paso'), guia.indexOf('## Antes del cierre'));
  assert.ok(Object.values(deClasificacion).every((d) => d.fichero.endsWith('-prioridades-del-barrio.csv') && recorrido.includes(`\`${d.fichero}\``)),
    'los de «Prioridades del barrio», que el recorrido nombra uno a uno');
  assert.ok(recorrido.includes('[como Anfitrión en la fase de Clasificación](https://polivoz.org/#/login?rol=Anfitrión&fase=Clasificación)'), 'y lleva a él');

  const { s } = enLaFase('Votación');
  const mientras = [s.sellado('participantes'), s.sellado('administracion')].map((d) => ({ fichero: d.fichero, texto: d.csv }))
    .concat({ fichero: s.ficheroDeLaListaCongelada(), texto: s.listaCongeladaCSV() });
  const antes = guia.slice(guia.indexOf('## Antes del cierre'));
  assert.ok(mientras.every((d) => antes.includes(`\`${d.fichero}\``)), '«Antes del cierre» nombra los tres');
  assert.ok(antes.includes('# los tres de mientras se vota\nnode verificar.mjs .'), 'y su orden les da su propia carpeta');
  assert.deepEqual(enTexto(mientras), [2, recuento('## Antes del cierre', '## El verificador')],
    '«Antes del cierre» da el recuento de los tres, y la orden sale con 2');
  // Y de lo que no puede comprobar nombra solo lo que falta.
  assert.equal(verificar(mientras).de('Cada emparejamiento sale del sorteo').detalle, 'faltan el libro de Comparaciones y Contribuciones');
});

// Y la guía avisa de lo que solo pasa en la DEMO: su siembra cuenta las fechas
// desde el día en que se abre, así que otro día el libro y el registro dan otra
// huella, y los otros tres, que no llevan fechas, la misma. Y la asamblea, que
// se vota, vuelve a estar a dos días de concluir.
test('abierta otro día, la DEMO da otra huella al libro y al registro, y la guía de auditoría lo dice', async () => {
  const ahora = Date.now, manana = () => ahora() + 86_400_000;
  const { modulos, fachada: deOtroDia } = await cargarLaFachada();
  Date.now = manana;
  try { modulos.set('./datos-demo', await import('../../src/services/datos-demo.ts?otro-dia')); } finally { Date.now = ahora; }
  const { s } = deOtroDia({ globales: { Date: class extends Date { static now() { return manana(); } } } });
  assert.equal(s.entrarConRol('Anfitrión', s.comicioEnFase('Clasificación')), true);
  const otros = documentosDe(s);
  assert.deepEqual(DOCUMENTOS.filter((d) => otros[d].texto !== deClasificacion[d].texto), ['comparaciones', 'administracion']);
  assert.equal(s.entrarConRol('Anfitrión', s.comicioEnFase('Votación')), true);
  const [ano, mes, dia] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(manana()).split('-').map(Number);
  const dosDespues = new Date(Date.UTC(ano, mes - 1, dia + 2)).toISOString().slice(0, 10).split('-').reverse().join('/');
  assert.deepEqual([s.nombreDelComicio(), s.momentoDelHito('finVotacion').slice(0, 10)], ['Asamblea general', dosDespues]);
  const guia = readFileSync(new URL('../../auditoria.md', import.meta.url), 'utf8').replace(/\s+/g, ' ');
  assert.match(guia, /Si la abres otro día, en una pestaña nueva, el libro y el registro de «Prioridades del barrio» llevan otras fechas y dan otra huella/);
  assert.match(guia, /En una pestaña nueva, otro día, vuelve a estar a dos días de concluir/);
});

// El informe dice cada cifra con su número, también con un solo voto o con
// ninguno: el comicio de la siembra en Publicación, llevado a la Votación y al
// cierre con los votos que se piden.
test('con un solo voto o con ninguno, el informe concuerda en número', () => {
  const conVotos = (cuantos) => {
    const { s, id } = coralEnVotacion();
    assert.equal(votanUnaVez(s, id, cuantos), cuantos);
    assert.equal(s.entrarConRol('Anfitrión', id), true);
    concluir(s);
    const r = verificar(documentosDe(s));
    assert.deepEqual(r.fallan, []);
    return (regla) => r.de(regla).detalle;
  };
  const uno = conVotos(1);
  assert.equal(uno('Cada fila, en su orden y legible'), '2 filas, del 1 al 2, en orden cronológico y cada una con su sal');
  assert.equal(uno('Cuenta sus filas'), '2 filas: 1 emparejamiento, 1 voto y 0 anuladas, 0 sin votar');
  assert.equal(uno('Cada duelo con su par'), '1 par, de la primera fila de su duelo');
  assert.match(uno('Cada emparejamiento sale del sorteo'), /^el único emparejamiento sale, con su lado, de la semilla/);
  assert.match(uno('Cada votante, con su cuenta activada'), /^el único votante, con el acta que activó su cuenta/);
  assert.match(uno('La participación sale del libro'), /^1 de \d+ cuentas con voto votó, /);
  const ninguno = conVotos(0);
  assert.deepEqual(['Cada fila, en su orden y legible', 'Cuenta sus filas', 'Cada duelo con su par', 'Cada emparejamiento sale del sorteo',
    'Cada votante, con su cuenta activada'].map(ninguno), ['sin filas', 'sin filas', 'sin duelos', 'sin emparejamientos que rehacer', 'nadie votó']);
});

// Y con una sola contribución, que nadie puede votar: la cadencia lleva sus
// topes, máx(1, V) y máx(2, N·T), y cada frase habla de la única.
test('con una sola contribución, el informe habla de una, también con la lista congelada', () => {
  const { s, id } = enLaFase('Registro');
  while (s.fase() !== 'Publicación') s.viajarDias(1);
  s._sesion.set({ nombre: 'Irene Sanz', puesto: 'Participante', comicio: id, modoParticipacion: false });
  s.abrirSalaDeFirma();
  s.saltarEsperaDeFirmaEnLaDemo();
  assert.equal(s.publicar('Que las salidas largas se avisen con un mes', 'Irene Sanz'), 'ok');
  assert.equal(s.entrarConRol('Anfitrión', id), true);
  concluir(s);
  const r = verificar({ ...documentosDe(s), congelada: { fichero: s.ficheroDeLaListaCongelada(), texto: s.listaCongeladaCSV() } });
  assert.deepEqual([r.salida, r.fallan], [0, []]);
  const reglas = ['Los pesos se rehicieron cuando tocaba', 'Cada texto, con su firma', 'Cada firma, de quien podía firmar', 'Cada contribución, con su número', 'Sus hojas, en su orden', 'Las hojas de Contribuciones'];
  assert.deepEqual(reglas.map((regla) => r.de(regla).detalle), ['1 / ln(2) = 1,44, que da 1', '1 contribución',
    '1 firma, con su cuenta activada antes de abrirse la Votación', 'el único sale del barajado de la lista con la semilla', '1 hoja, con su puesto', 'la única, y ninguna más']);
});

// Mientras se vota, sin el libro, el censo se compara igual con el registro: la
// apertura la fecha el acta del calendario. Es cuando aún se puede reclamar un
// vínculo cambiado, alguien sin cotejar o alguien que falta.
test('antes del cierre, el censo se compara con el registro: un vínculo cambiado, alguien que falta o alguien dos veces, falla', () => {
  const { s } = enLaFase('Votación');
  const mientras = {
    participantes: { fichero: s.sellado('participantes').fichero, texto: s.sellado('participantes').csv },
    administracion: { fichero: s.sellado('administracion').fichero, texto: s.sellado('administracion').csv },
    congelada: { fichero: s.ficheroDeLaListaCongelada(), texto: s.listaCongeladaCSV() }
  };
  const delRegistro = (r) => r.de('Censo: El censo, el del registro');
  const tal = verificar(mientras);
  assert.equal(delRegistro(tal).estado, 'cumple', delRegistro(tal).detalle);
  const [, numero, nombre, vinculo] = /\n"(\d+)","([^"]+)","([^"]+)"/.exec(mientras.participantes.texto);
  const otro = vinculo === 'Cafetería' ? 'Juventud' : 'Cafetería';
  const cambiado = verificar(mientras, { tocar: { participantes: mientras.participantes.texto.replace(`"${numero}","${nombre}","${vinculo}"`, `"${numero}","${nombre}","${otro}"`) } });
  assert.deepEqual([delRegistro(cambiado).estado, delRegistro(cambiado).detalle],
    ['falla', `el número ${numero} lleva el vínculo «${otro}», y su último cotejo al abrirse la Votación, «${vinculo}»`]);
  const sinEl = verificar(mientras, { tocar: { participantes: lineas(mientras.participantes.texto).filter((l) => celdas(l)[0] !== numero).join('\n') } });
  assert.deepEqual([delRegistro(sinEl).estado, delRegistro(sinEl).detalle],
    ['falla', `«${nombre}» tenía su cuenta cotejada al abrirse la Votación de un comicio de toda la organización, y no está en el censo`]);

  // Ni alguien dos veces, ni una hoja repetida o que no es una huella en la
  // lista congelada: ninguna otra regla lo ve hasta que concluye.
  const conLaFila = (texto, k, cambiar) => lineas(texto).map((l, i) => (i === k ? linea(cambiar(celdas(l))) : l)).join('\n');
  const repetido = verificar(mientras, { tocar: { participantes: conLaFila(mientras.participantes.texto, 2, ([n, , v]) => [n, nombre, v]) } });
  assert.deepEqual([repetido.fallan, delRegistro(repetido).detalle], [['Censo: El censo, el del registro', 'Censo: Cada persona, con su número'], `«${nombre}» va en dos filas, y cada persona tiene una`]);
  // Ni alguien sin cuenta, tampoco con el número de otra persona.
  const colado = verificar(mientras, { tocar: { participantes: conLaFila(mientras.participantes.texto, 1, ([, , v]) => [celdas(lineas(mientras.participantes.texto)[2])[0], 'Nadie Nuevo', v]) } });
  assert.match(delRegistro(colado).detalle, /^«Nadie Nuevo» \(número \d+\) no tenía su cuenta cotejada, con su código, al abrirse la Votación: estaba sin alta en el registro$/);
  // Ni dos personas con el número cambiado: el registro no lo dice, pero cada
  // número sale del propio censo.
  const [ids, una, otra, ...resto] = lineas(mientras.participantes.texto).map(celdas);
  const cambiadas = verificar(mientras, { tocar: { participantes: [ids, [una[0], otra[1], otra[2]], [otra[0], una[1], una[2]], ...resto].map(linea).join('\n') } });
  assert.deepEqual(cambiadas.fallan, ['Censo: Cada persona, con su número']);
  // Ni un registro en que el comicio nace sin comprometer su semilla o ya
  // empezado, ni un nombre que no parte del que había, que con el libro delatan
  // también otras reglas.
  const enUnaCifra = ([, dia, hora]) => dia.split('/').reverse().join('') + hora;
  for (const [tocar, porque] of [
    [(actas) => { [actas[4][3], actas[4][4]] = [DIRECCION, 'Actualiza el marco del servicio: umbral mínimo de participación del 50 % al 55 %']; }, 'en el acta siguiente el servicio ha de comprometer la semilla'],
    [(actas) => {
      const alEmpezar = ['', /semanas desde el (\S+) /.exec(actas[3][4])[1], '12:00:00'];
      for (const a of actas) if (enUnaCifra(a) < enUnaCifra(alEmpezar)) [, a[1], a[2]] = alEmpezar;
    }, 'el comicio ya había empezado'],
    [(actas) => { actas[7][4] = 'Renombra el comicio «Otro comicio» como «Asamblea general»'; }, 'el comicio no se llamaba así']
  ]) {
    const r = verificar(mientras, { tocar: { administracion: conLasActas({ ...mientras, comparaciones: { texto: '' } }, tocar).administracion } });
    assert.deepEqual([r.salida, r.fallan], [1, [QUIEN_FIRMA]]);
    assert.ok(r.de(QUIEN_FIRMA).detalle.endsWith(`, no pudo firmarse: ${porque}`), r.de(QUIEN_FIRMA).detalle);
  }
  const hojas = lineas(mientras.congelada.texto), ultima = hojas.length - 1;
  for (const hoja of [celdas(hojas[ultima - 1])[1], 'sin huella']) {
    const mala = verificar(mientras, { tocar: { congelada: conLaFila(mientras.congelada.texto, ultima, ([n]) => [n, hoja]) } });
    assert.deepEqual(mala.fallan, ['Lista congelada: Sus hojas, en su orden'], hoja);
    assert.match(mala.de('Sus hojas, en su orden').detalle, new RegExp(`: falla en la fila ${ultima}$`));
  }

  // Lo que se firma con el censo ya fijado y el día de la DEMO movido atrás va
  // fechado antes de la apertura, y el censo no lo recoge. Sin el sello, que da
  // el libro, no se distingue de alguien a quien se dejara fuera: se avisa.
  assert.equal(s.entrarConRol('Gestor', s.comicioActivo()), true);
  s.viajarDias(-7);
  const enLaCola = Object.entries(s.cuentasDe(s.casaActiva())).find(([, c]) => c.estado === 'PENDIENTE')[0], actas = s.registro().length;
  assert.ok(s.cotejarVinculo(enLaCola, 'Biblioteca') === 'ok' && s.emitirCodigo(enLaCola));
  const conMas = (r) => verificar({ ...mientras, administracion: { ...mientras.administracion, texto: s.sellado('administracion').csv } }, r);
  assert.equal(delRegistro(conMas()).estado, 'aviso');
  assert.match(delRegistro(conMas()).detalle, new RegExp(`^«${enLaCola}» tenía su cuenta cotejada al abrirse la Votación [^.]+, y no está en el censo\\. `
    + `El censo es el que daba el registro hasta el acta ${actas + 1}: la siguiente, también de antes de la apertura \\([^)]+\\), `
    + 'se firmó después, con el día de la DEMO movido atrás, o el censo no la recoge$'));
  // Lo demás sigue fallando: ese aviso no tapa un vínculo cambiado.
  const cambiadoYMas = conMas({ tocar: { participantes: mientras.participantes.texto.replace(`"${numero}","${nombre}","${vinculo}"`, `"${numero}","${nombre}","${otro}"`) } });
  assert.equal(delRegistro(cambiadoYMas).estado, 'falla');
});

// Con --estricto, lo que avisa o queda sin comprobar no se da por bueno: tras
// un olvido después del cierre, el libro y el censo ya no rehacen sus huellas,
// y sale con 2, y lo dice. Lo comprobado entero sigue saliendo con 0.
test('con --estricto, lo que avisa o queda sin comprobar sale con 2', () => {
  const o = verificar(olvidoTrasElCierre.documentos, { opciones: ['--estricto'] });
  assert.deepEqual([o.salida, o.fallan, o.informe.estricto], [2, [], true]);
  assert.equal(o.avisos.length, 2);
  const sinEstricto = verificar(olvidoTrasElCierre.documentos);
  assert.deepEqual([sinEstricto.salida, sinEstricto.informe.estricto], [0, false]);
  assert.equal(verificar(concluido.documentos, { opciones: ['--estricto'] }).salida, 0, 'lo comprobado entero');
  // Lo que falla sigue saliendo con 1.
  const tocado = verificar(concluido.documentos, { tocar: { comparaciones: conUnVotoDelReves(concluido.documentos.comparaciones.texto) }, opciones: ['--estricto'] });
  assert.equal(tocado.salida, 1);
  // Y en texto, la última línea lo explica.
  const carpeta = carpetaCon(olvidoTrasElCierre.documentos), enTexto = orden(carpeta, '--estricto');
  assert.equal(enTexto.status, 2);
  assert.match(enTexto.stdout, /\nCon --estricto, lo que avisa o queda sin comprobar no se da por bueno: sale con 2\.\n$/);
  assert.doesNotMatch(orden(carpeta).stdout, /--estricto/);
});

test('la orden que no encaja para con 2 antes de empezar', () => {
  assert.equal(orden().status, 2, 'sin documentos');
  assert.equal(orden('--ayuda').status, 0, 'la ayuda');
  // Sin escribir el informe: la carpeta no existe, y leerla también daría 2.
  const para = (...args) => { const o = orden('carpeta', ...args); return [o.status, o.stdout]; };
  assert.deepEqual(para('--tema'), [2, ''], 'una opción que no conoce');
  assert.deepEqual(para('--huella', 'abc'), [2, ''], 'una huella que no lo es');
  // Un testigo que no lo es: sin su eslabón, sin filas o con un eslabón corto.
  for (const [args, recibido] of [[['--testigo', '12'], '12'], [['--testigo', `0:${'a'.repeat(64)}`], `0:${'a'.repeat(64)}`],
    [[`--testigo-del-registro=12:${'a'.repeat(63)}`], `12:${'a'.repeat(63)}`], [['--testigo-del-registro'], '']]) {
    const o = orden('carpeta', ...args), libro = args[0].startsWith('--testigo-del-registro') ? 'actas tenía el registro' : 'filas tenía el libro';
    assert.equal(o.status, 2, args.join(' '));
    assert.equal(o.stderr, `${args[0].split('=')[0]} quiere cuántas ${libro}, dos puntos y el eslabón de la última (64 cifras hexadecimales), `
      + `y ha recibido «${recibido}».\n`);
  }
  // Dos documentos del mismo tipo: no elige uno al azar.
  const dos = orden(carpetaCon(concluido.documentos), carpetaCon(concluido.documentos));
  assert.equal(dos.status, 2);
  // La orden de ejemplo es la del fichero suelto, el que se descarga, y vale en
  // Windows, donde la consola no expande los comodines. Si son dos descargas
  // del mismo comicio, pide dejar solo la última.
  assert.match(dos.stderr, /^Hay más de un documento del mismo tipo: .*\nSi son de dos comicios, pon los cinco de uno en una carpeta nueva y dale esa carpeta: node verificar\.mjs carpeta\n/);
  assert.match(dos.stderr, /\nSi son dos descargas del mismo, deja en la carpeta solo la última: el navegador no sobrescribe la anterior, sino que guarda la nueva con otro nombre, como «… \(1\)\.csv»\.\n$/);
});

test('los comprobantes de quien votó y firmó cuadran con los documentos', () => {
  const { comprobantes: c } = conComprobantes;
  assert.ok(c.acuse && c.justificantes && c.testigo && c.hoja && c.registro, 'se lleva los cinco');
  assert.equal(comprobantesDe({ comicio: '', casa: '', persona: '' }, { acuse: null, justificantes: null, testigo: null, hoja: null, registro: null }), null,
    'y a quien su dispositivo no guarda ninguno no se le ofrecen, vacíos');
  // Las filas vienen del servicio, de otro contexto: se comparan por su texto.
  assert.equal(c.justificantes.filas.map((f) => f.accion.startsWith('Gana ') ? 'voto' : 'duelo').join(), 'duelo,voto,duelo,voto',
    'dos duelos y sus dos votos, con lo que vio en cada fila');
  assert.match(conComprobantes.fichero.nombre, /^comprobantes-[a-z0-9-]+\.json$/, 'junto a los documentos, con el nombre del comicio');
  const r = verificar(conComprobantes.documentos, { comprobantes: conComprobantes.fichero });
  assert.equal(r.salida, 0, `sale con 0: ${r.fallan.join('; ')} ${r.informe.avisos.join('; ')}`);
  assert.deepEqual([r.fallan, r.avisos, r.sinComprobar], [[], [], []]);
  const suyas = r.informe.comprobaciones.filter((x) => x.grupo === `Comprobantes de ${c.persona}`);
  assert.deepEqual(suyas.map((x) => `${x.regla}: ${x.estado}`), ['Su número del censo: cumple', 'Su acuse, en su fila: cumple',
    'Sus filas, como las vio: cumple', 'El libro acaba en su testigo: cumple', 'Su hoja, como la firmó: cumple',
    'El registro, igual que lo anotó su dispositivo: cumple']);
  assert.deepEqual(r.informe.comprobantes, [{ fichero: conComprobantes.fichero.nombre, persona: c.persona }]);
  // Y los de otro dispositivo suyo, que solo vio su última fila.
  const previas = c.justificantes.previas + 3, otros = enFichero({ ...c, justificantes: { previas, filas: c.justificantes.filas.slice(3) } });
  assert.equal(verificar(conComprobantes.documentos, { comprobantes: otros }).de('Sus filas, como las vio').detalle,
    `el libro le atribuye la única que vio, más ${previas} de antes, con lo que vio en ella, y ninguna más`);
});

// Los comprobantes tocados, con los mismos documentos: lo que se toca y lo que
// ha de fallar por ello.
const enFichero = (comprobantes) => ({ ...conComprobantes.fichero, contenido: JSON.stringify(comprobantes) });
const COMPROBANTES_TOCADOS = [
  // El servicio escribió del revés el último voto desde el principio y le dio
  // el eslabón de esa fila: el acuse cuadra, pero no lo que eligió.
  ['un voto escrito del revés desde el principio', (c) => ({ ...c, justificantes: { ...c.justificantes, filas: c.justificantes.filas.map((f, i, todas) => {
    if (i !== todas.length - 1) return f;
    const [a, b] = todas[i - 1].accion.split(' vs. ');
    return { ...f, accion: f.accion === `Gana ${a}` ? `Gana ${b}` : `Gana ${a}` };
  }) } }), ['Sus filas, como las vio'], ['Su acuse, en su fila']],
  ['un duelo enseñado en otro orden', (c) => ({ ...c, justificantes: { ...c.justificantes, filas: c.justificantes.filas.map((f, i) =>
    i === 0 ? { ...f, accion: f.accion.split(' vs. ').reverse().join(' vs. ') } : f) } }), ['Sus filas, como las vio'], []],
  ['un libro que acababa antes', (c) => ({ ...c, testigo: { ...c.testigo, filas: c.testigo.filas - 1 } }), ['El libro acaba en su testigo'], []],
  ['un acuse de otra fila', (c) => ({ ...c, acuse: { ...c.acuse, fila: c.acuse.fila - 1 } }), ['Su acuse, en su fila'], []],
  ['un registro que pasaba por otro eslabón', (c) => ({ ...c, registro: { ...c.registro, eslabon: 'e'.repeat(64) } }), ['El registro, igual que lo anotó su dispositivo'], []],
  ['un registro que llevaba más actas', (c) => ({ ...c, registro: { ...c.registro, actas: c.registro.actas + 1 } }), ['El registro, igual que lo anotó su dispositivo'], []],
  // Descargados tras su primer voto, antes del segundo: el acuse era el del
  // primero, y aún no había testigo del cierre.
  ['unos comprobantes descargados antes de su último voto', (c) => {
    const vistas = c.justificantes.filas.slice(0, 2), voto = vistas[1];
    return { ...c, acuse: { fila: voto.fila, eslabon: voto.eslabon }, justificantes: { ...c.justificantes, filas: vistas }, testigo: null };
  }, ['Sus filas, como las vio'], ['Su acuse, en su fila']]
];
test('de un acuse dice que es un voto suyo con ese eslabón, y no que sea el último', () => {
  const { documentos, fichero } = conComprobantes;
  assert.match(verificar(documentos, { comprobantes: fichero }).de('Su acuse, en su fila').detalle, /^la \d+, un voto suyo, lleva el eslabón que guardó al votar$/);
});
for (const [que, tocar, fallan, cumplen] of COMPROBANTES_TOCADOS) {
  test(`los comprobantes delatan ${que}`, () => {
    const c = conComprobantes.comprobantes;
    const r = verificar(conComprobantes.documentos, { comprobantes: enFichero(tocar(c)) });
    assert.equal(r.salida, 1, 'sale con 1');
    const grupo = `Comprobantes de ${c.persona}: `;
    assert.deepEqual(r.fallan, fallan.map((f) => grupo + f), 'falla eso, y nada de los documentos');
    for (const regla of cumplen) assert.equal(r.de(grupo + regla).estado, 'cumple', `y ${regla} sigue cumpliendo`);
  });
}

// La última fila con otra sal y su eslabón rehecho: ningún otro documento la
// cita, y solo lo sabe quien anotó cómo acababa el libro.
test('el libro con otra última fila, aunque lleve las mismas, no acaba en el testigo de quien vio cerrarse la votación', () => {
  const { documentos, comprobantes: c } = conComprobantes;
  const comparaciones = conLasFilas(documentos.comparaciones.texto, (filas) => { filas[filas.length - 1][6] = 'c0ffee'.padEnd(32, '0'); });
  assert.deepEqual(verificar(documentos, { tocar: { comparaciones } }).fallan, []);
  assert.deepEqual(verificar(documentos, { tocar: { comparaciones }, comprobantes: enFichero({ ...c, acuse: null, justificantes: null }) }).fallan,
    [`Comprobantes de ${c.persona}: El libro acaba en su testigo`]);
});

// Un olvido de verdad, y el operador del servicio lo aprovecha contra otra
// persona. En el comicio en Votación de la siembra votan tres más, una tras
// otra; la tercera sigue en la sesión hasta el cierre y se lleva sus
// comprobantes, y después se va la segunda. El voto de la primera es de los
// últimos, que no pesan en ningún sorteo, y el registro no tiene nada que
// decir: solo lo delata la cadena, que no se salta las filas anuladas.
const VOTO_AJENO = (() => {
  const { s, id } = enLaFase('Votación'), votan = [];
  const cuentas = s.cuentasDe(s.casaActiva());
  for (const n of Object.keys(cuentas)) {
    if (votan.length === 3 || cuentas[n].estado !== 'VERIFICADA' || cuentas[n].rol !== 'Participante') continue;
    participa(s, n, id);
    if (vota(s, id) === 'ok') votan.push(n);
  }
  assert.equal(votan.length, 3, 'votan tres, cada una su duelo');
  concluir(s);
  const comprobantes = ficheroDeComprobantes(comprobantesDeLaSesion(s)), alCierre = leerLibro(s.sellado('comparaciones').csv).filas;
  participa(s, votan[1], id);
  assert.equal(s.ejercerElOlvido(), 'ok');
  assert.equal(s.entrarConRol('Anfitrión', id), true);
  // Las dos filas de la primera, desde `suya`, como las deje `tocar`, y los
  // cinco documentos que el servicio rehace con ellas: hojas, eslabones y
  // Referentes.
  const { libro } = s.comicio(id), suya = libro.length - 6;
  assert.ok(libro[suya].votante === votan[0] && libro[suya + 1].votante === votan[0] && libro[suya + 2].tipo === 'anulado');
  const documentos = (tocar) => {
    s.enComicio(id, (c) => ({ ...c, libro: libro.map((f, i) => i === suya || i === suya + 1 ? tocar(f, i) : f) }));
    const rehechos = documentosDe(s);
    s.enComicio(id, (c) => ({ ...c, libro }));
    return rehechos;
  };
  // Y el libro con los eslabones que tenía al cierre desde la primera anulada:
  // los que no cambian si la cadena se la salta.
  const conLosDelCierre = ({ comparaciones }) => conLasFilas(comparaciones.texto, (filas) => {
    const anulada = filas.findIndex((f, i) => i >= suya && f[3] === ACTA_ANULADA);
    filas.forEach((f, i) => { if (i >= anulada) f[8] = alCierre[i].eslabon; });
  }, { encadenar: false });
  const opciones = ['--testigo', `${alCierre.length}:${alCierre.at(-1).eslabon}`];
  return { documentos, conLosDelCierre, con: { opciones, comprobantes }, casos: [
    ['dado por anulado de quien se fue', ({ n, duelo, fechada, escrita }, i) =>
      ({ n, duelo, fechada, escrita, tipo: 'anulado', fila: libro[suya + 2].fila, hoja: alCierre[i].hoja }), `2 eslabones rotos, el primero en la fila ${suya + 1}`],
    ['vuelto del revés', (f) => f.tipo === 'voto' ? { ...f, gana: libro[suya].contendientes.find((c) => c !== f.gana) } : f,
      `1 eslabón roto, el primero en la fila ${suya + 3}`]
  ] };
})();
test('un olvido tras el cierre no cambia ningún eslabón: el testigo y los comprobantes de quien votó después siguen cuadrando', () => {
  const r = verificar(VOTO_AJENO.documentos((f) => f), VOTO_AJENO.con);
  assert.deepEqual([r.salida, r.fallan], [0, []]);
});
for (const [que, tocar, rotos] of VOTO_AJENO.casos) {
  test(`tras el olvido de otra persona, un voto ${que} rompe la cadena en la primera fila anulada`, () => {
    const documentos = VOTO_AJENO.documentos(tocar), r = verificar(documentos, { ...VOTO_AJENO.con, tocar: { comparaciones: VOTO_AJENO.conLosDelCierre(documentos) } });
    assert.deepEqual([r.salida, r.fallan], [1, ['Libro de Comparaciones: Cadena sin romper']]);
    assert.equal(r.de('Libro de Comparaciones: Cadena sin romper').detalle, rotos);
  });
  test(`y con la cadena entera rehecha, a un voto ${que} lo delatan el testigo del cierre y los comprobantes de quien votó después`, () => {
    const r = verificar(VOTO_AJENO.documentos(tocar), VOTO_AJENO.con);
    assert.equal(r.salida, 1);
    assert.deepEqual(r.fallan.map((f) => f.replace(/^.*?: (El testigo del libro).*/, '$1').replace(/^Comprobantes de [^:]+: /, '')),
      ['El testigo del libro', 'Su acuse, en su fila', 'Sus filas, como las vio', 'El libro acaba en su testigo']);
  });
}

// Las filas que no vio, todas tras la última que guardó: el informe dice que
// unos comprobantes de antes no las llevan, y falla igual.
test('a unos comprobantes descargados antes de su último voto, el informe les dice por qué no ven sus últimas filas', () => {
  const c = conComprobantes.comprobantes, [d1, v1] = c.justificantes.filas;
  const r = verificar(conComprobantes.documentos, { comprobantes: enFichero({ ...c, acuse: { fila: v1.fila, eslabon: v1.eslabon },
    justificantes: { ...c.justificantes, filas: [d1, v1] }, testigo: null }) });
  const filas = r.de(`Comprobantes de ${c.persona}: Sus filas, como las vio`);
  assert.equal(filas.estado, 'falla');
  assert.equal(filas.detalle, 'le atribuye 2 filas que no vio, todas posteriores a la última que guardó (unos comprobantes descargados antes no las llevan)');
});

// Y la hoja de lo que firmó antes de cambiarlo, de unos comprobantes que aún no
// llevan nada de la Votación: falla, y dice por qué puede ser. Con sus votos,
// se descargaron con la lista ya congelada, y no lo dice.
test('a unos comprobantes descargados antes de volver a firmar, el informe les dice por qué no ven su hoja', () => {
  const { documentos, congelada, comprobantes: c } = conComprobantes, texto = `${c.hoja.texto} Y nada más.`, { sal } = c.hoja;
  const suyo = lineas(documentos.participantes.texto).map(celdas).find((p) => p[1] === c.persona)[0], otra = { hoja: hojaDe([, texto, suyo, sal], documentos), sal, texto };
  const detalles = (d) => verificar({ ...documentos, congelada }, { comprobantes: enFichero(d) }).informe.comprobaciones
    .filter((x) => x.estado === 'falla' && x.regla.startsWith('Su hoja')).map((x) => x.detalle);
  assert.deepEqual(detalles({ ...c, acuse: null, justificantes: null, testigo: null, hoja: otra }),
    [`la lista no lleva su hoja a su nombre con lo que firmó${DE_ANTES}`, `la lista congelada no lleva su hoja${DE_ANTES}`]);
  assert.deepEqual(detalles({ ...c, hoja: otra }), ['la lista no lleva su hoja a su nombre con lo que firmó', 'la lista congelada no lleva su hoja']);
});

// Su número es el que firma las filas que guardó: lo dan sus eslabones, sin
// preguntar por su nombre. Si el censo le da otro, porque cambió su fila por la
// de otra persona, o ninguno, eso falla, y lo demás se comprueba igual; sin
// censo, también.
test('el número de quien se llevó sus comprobantes es el que firma sus filas: el censo que da otro, o ninguno, falla aparte', () => {
  const { comprobantes: c, documentos } = conComprobantes;
  const [ids, ...personas] = lineas(documentos.participantes.texto).map(celdas);
  const suyo = personas.find((p) => p[1] === c.persona)[0], otra = personas.find((p) => p[1] !== c.persona);
  const conElNombre = (nombreDe) => [ids, ...personas.map(([n, nombre, vinculo]) => [n, nombreDe[n] ?? nombre, vinculo])].map(linea).join('\n');
  const reglas = (r) => r.informe.comprobaciones.filter((x) => x.grupo === `Comprobantes de ${c.persona}`).map((x) => `${x.regla}: ${x.estado}`);
  const todas = (numero) => [`Su número del censo: ${numero}`, 'Su acuse, en su fila: cumple', 'Sus filas, como las vio: cumple',
    'El libro acaba en su testigo: cumple', 'Su hoja, como la firmó: cumple', 'El registro, igual que lo anotó su dispositivo: cumple'];
  for (const [censo, detalle] of [
    [{ [suyo]: 'Nadie de Nada' }, `«${c.persona}» no está en el censo publicado; las filas que guardó las firma el ${suyo}, que el censo da a «Nadie de Nada»`],
    [{ [suyo]: otra[1], [otra[0]]: c.persona }, `el censo da a ${c.persona} el ${otra[0]}, y las filas que guardó las firma el ${suyo}`]]) {
    const r = verificar(documentos, { tocar: { participantes: conElNombre(censo) }, comprobantes: conComprobantes.fichero });
    assert.equal(r.salida, 1);
    assert.deepEqual(reglas(r), todas('falla'), 'falla su número, y lo demás se comprueba con el de sus filas');
    assert.equal(r.de('Su número del censo').detalle, detalle);
  }
  const sinCenso = verificar(documentos, { tocar: { participantes: null }, comprobantes: conComprobantes.fichero });
  assert.equal(sinCenso.salida, 2);
  assert.deepEqual(reglas(sinCenso), todas('sin comprobar'));
  assert.equal(sinCenso.de('Su número del censo').detalle,
    `falta el censo, que lo da; las filas que guardó las firma el ${suyo}`);
});

// Quien convoca un comicio cuyo ámbito no lo alcanza no está en su censo, y su
// dispositivo anota el registro igual: sin filas ni hoja, no necesita número.
test('los comprobantes de quien solo guardó testigos cuadran, aunque no esté en el censo', () => {
  const { s } = enLaFase('Votación');
  const censo = s.censoDeLaCasaDe(s.casaActiva()), suyo = censo.find((u) => u.nombre === s.miNombre()).vinculo;
  const antes = new Set(Object.keys(s._comicios()));
  assert.equal(s.convocarComicio('Comisión ajena', s.iniciosConvocables('UTC', 0, 1)[0]), 'ok');
  const ajena = Object.keys(s._comicios()).find((c) => !antes.has(c));
  assert.equal(s.declararAmbito(ajena, { vinculos: [censo.find((u) => u.vinculo !== suyo).vinculo], incluidos: [], excluidos: [] }), 'ok');
  assert.ok(s.entrarConRol('Anfitrión', ajena) && s.configurarComicio({ umbralParticipacion: 65 }) === 'ok');
  concluir(s);
  const c = comprobantesDeLaSesion(s);
  assert.ok(c.registro && !c.acuse && !c.justificantes && !c.hoja, 'solo testigos');
  const r = verificar(documentosDe(s), { comprobantes: ficheroDeComprobantes(c) });
  assert.equal(r.salida, 0, `sale con 0: ${r.fallan.join('; ')}`);
  assert.ok(!r.informe.comprobaciones.some((x) => x.regla === 'Su número del censo'), 'y nada que decir de su número');
});

test('la contribución atribuida a otro número: la lista cuadra, pero ni su hoja ni la que guardó quien la firmó', () => {
  const { comprobantes: c, documentos } = conComprobantes;
  const ls = lineas(documentos.contribuciones.texto);
  const i = ls.findIndex((l) => celdas(l)[4] === c.hoja.hoja);
  const fila = celdas(ls[i]), otra = celdas(ls[i === 1 ? 2 : 1]);
  fila[2] = otra[2];
  const tocada = [...ls.slice(0, i), linea(fila), ...ls.slice(i + 1)].join('\n');
  const r = verificar(documentos, { tocar: { contribuciones: tocada }, comprobantes: conComprobantes.fichero });
  assert.equal(r.salida, 1);
  assert.ok(r.fallan.includes(`Comprobantes de ${c.persona}: Su hoja, como la firmó`), r.fallan.join('; '));
  assert.ok(r.fallan.includes('Contribuciones: Cada texto, con su firma'), 'la hoja lleva el nombre de quien la firmó, y no sale del otro');
  assert.ok(!r.fallan.includes('Contribuciones: La lista da su huella'), 'pero la lista de hojas es la misma');
});

// El servicio cambia quién firmó las seis primeras actas del registro, las
// del nacimiento de la casa y de su primer comicio, salvo la de la semilla, que
// ha de firmar él, y rehace su cadena y los dos sellos que cita el libro: los
// documentos cuadran entre sí, y solo el testigo de quien lo vio lo delata.
// Luego, todo como estaba.
test('un registro rehecho con sus dos sellos cuadra con el libro, pero no con el testigo de quien lo vio', () => {
  const { servicio: s, comprobantes: c } = conComprobantes;
  const id = s.comicioActivo(), casa = s.casaActiva(), comicio = s.comicio(id), registro = s.casa(casa).registro;
  try {
    s.enCasa(casa, (x) => ({ ...x, registro: x.registro.map((a, i) => i < 6 && a.tipo !== 'semilla' ? { ...a, firma: `${a.firma} (cambiada)` } : a) }));
    const rehecho = s.actasDe(id), sello = (x) => ({ actas: x.actas, eslabon: rehecho[x.actas - 1].eslabon });
    s.enComicio(id, (x) => ({ ...x,
      congelacion: { ...x.congelacion, huellas: { ...x.congelacion.huellas, registro: sello(x.congelacion.huellas.registro) } },
      cierre: { ...x.cierre, huellas: { ...x.cierre.huellas, registro: sello(x.cierre.huellas.registro) } } }));
    // Y la huella del libro que se publicó al cierre, la del rehecho: si no,
    // el libro diría que ya no la da, y que nada de lo que consta lo explica.
    const libro = s.sellado('comparaciones').csv.replace(/\n#,"huella SHA-256 publicada al cierre[^]*?(?=\n"ID",)/, '');
    s.enComicio(id, (x) => ({ ...x, cierre: { ...x.cierre, huellas: { ...x.cierre.huellas, comparaciones: sha256(libro) } } }));
    assert.equal(s.sellado('comparaciones').csv, libro, 'el libro no dice que haya cambiado');
    const r = verificar(documentosDe(s), { comprobantes: conComprobantes.fichero });
    assert.equal(r.salida, 1);
    assert.deepEqual(r.fallan, [`Comprobantes de ${c.persona}: El registro, igual que lo anotó su dispositivo`], 'solo el testigo');
    assert.match(r.de('El registro, igual que lo anotó su dispositivo').detalle, /^el acta \d+ ya no lleva el eslabón que anotó: se cambió algo de antes$/);
  } finally {
    s.enCasa(casa, (x) => ({ ...x, registro }));
    s.enComicio(id, () => comicio);
  }
});

// Tras el cierre, el Anfitrión renombra el comicio y la casa: los comprobantes
// que se descargaron antes llevan los nombres de entonces, que el libro ya no
// dice, pero el registro sí. Se comprueban. Luego, todo como estaba.
test('unos comprobantes de antes de un cambio de nombre se comprueban con los nombres que les dio el registro', () => {
  const { servicio: s, comprobantes: c, fichero } = conComprobantes;
  const id = s.comicioActivo(), casa = s.casaActiva(), comicio = s.comicio(id), deLaCasa = s.casa(casa), sesion = s._sesion();
  try {
    assert.equal(s.entrarConRol('Anfitrión', id), true);
    assert.ok(s.renombrarComicio('Asamblea de otoño') === 'ok' && s.renombrarCasa('Ateneo Nuevo') === 'ok', 'renombra el comicio y la casa');
    const documentos = documentosDe(s), registro = lineas(documentos.administracion.texto).filter((l) => /^"\d+",/.test(l)).map(celdas);
    const delComicio = registro.findLast((a) => a[4].startsWith('Renombra el comicio'))[0];
    const r = verificar(documentos, { comprobantes: fichero });
    assert.equal(r.salida, 0, `sale con 0: ${[...r.fallan, ...r.informe.avisos].join('; ')}`);
    const suyas = r.informe.comprobaciones.filter((x) => x.grupo === `Comprobantes de ${c.persona}`);
    assert.deepEqual(suyas.map((x) => `${x.regla}: ${x.estado}`), ['De qué comicio son: cumple', 'Su número del censo: cumple', 'Su acuse, en su fila: cumple',
      'Sus filas, como las vio: cumple', 'El libro acaba en su testigo: cumple', 'Su hoja, como la firmó: cumple', 'El registro, igual que lo anotó su dispositivo: cumple']);
    assert.equal(suyas[0].detalle, `«${fichero.nombre}»: de «${c.comicio}», de «${c.casa}», como los llamaba el registro hasta su acta ${delComicio}`);
    // Entre los dos cambios, del mismo segundo, el comicio ya se llamaba como
    // hoy y la casa aún no: cada acta deja sus nombres.
    const deLaCasa = registro.findLast((a) => a[4].startsWith('Renombra la organización'))[0];
    const entre = verificar(documentos, { comprobantes: enFichero({ ...c, comicio: 'Asamblea de otoño' }) });
    assert.equal(entre.salida, 0, `sale con 0: ${[...entre.fallan, ...entre.informe.avisos].join('; ')}`);
    assert.equal(entre.de('De qué comicio son')?.detalle,
      `«${fichero.nombre}»: de «Asamblea de otoño», de «${c.casa}», como los llamaba el registro hasta su acta ${deLaCasa}`);
    // Con los de hoy, como el libro, no hay nada que decir; con otros que el
    // registro nunca les dio, no se comprueban.
    const hoy = verificar(documentos, { comprobantes: enFichero({ ...c, comicio: 'Asamblea de otoño', casa: 'Ateneo Nuevo' }) });
    assert.ok(!hoy.informe.comprobaciones.some((x) => x.regla === 'De qué comicio son'));
    // Con los de hoy y un libro que dice los de antes: los comprobantes son de
    // este comicio, como lo llama el registro, y el libro no.
    const viejo = documentos.comparaciones.texto.replace(/^#,"comparaciones · [^"]*"/, `#,"comparaciones · ${c.comicio} · ${c.casa}"`);
    const conElViejo = verificar(documentos, { tocar: { comparaciones: viejo }, comprobantes: enFichero({ ...c, comicio: 'Asamblea de otoño', casa: 'Ateneo Nuevo' }) });
    assert.ok(conElViejo.fallan.includes('Libro de Comparaciones: De qué comicio y casa es'), conElViejo.fallan.join('; '));
    assert.equal(conElViejo.de('De qué comicio son')?.detalle,
      `«${fichero.nombre}»: de «Asamblea de otoño», de «Ateneo Nuevo», como los llama hoy el registro, aunque el libro diga otra cosa`);
    const mezcla = verificar(documentos, { comprobantes: enFichero({ ...c, comicio: 'Asamblea de otoño', casa: 'Ateneo Viejo' }) });
    assert.equal(mezcla.salida, 2);
    assert.match(mezcla.informe.avisos.join(), /son de «Asamblea de otoño», de «Ateneo Viejo», y el libro dice «comparaciones · Asamblea de otoño · Ateneo Nuevo» y el registro nunca los llamó así: no se comprueban$/);
  } finally {
    s.enCasa(casa, () => deLaCasa);
    s.enComicio(id, () => comicio);
    s._sesion.set(sesion);
  }
  assert.equal(s.nombreDelComicio(), c.comicio, 'todo como estaba');
});

test('unos comprobantes de otro comicio, o dañados, no se comprueban: sale con 2 y lo dice', () => {
  const c = conComprobantes.comprobantes;
  const deOtro = verificar(conComprobantes.documentos, { comprobantes: enFichero({ ...c, comicio: `${c.comicio} bis` }) });
  assert.equal(deOtro.salida, 2);
  assert.deepEqual(deOtro.fallan, []);
  assert.match(deOtro.informe.avisos.join(), /son de «.* bis», de .*: no se comprueban/);
  const otroTexto = verificar(conComprobantes.documentos, { comprobantes: enFichero({ ...c, hoja: { ...c.hoja, texto: `${c.hoja.texto} ` } }) });
  assert.equal(otroTexto.salida, 2, 'una hoja que no sale de su sal, su nombre y su texto no acredita nada');
  assert.match(otroTexto.informe.avisos.join(), /no son unos comprobantes de la versión 1, enteros/);
  // Ni un testigo del registro sin actas, ni unos sin él.
  const { registro: _, ...sinRegistro } = c;
  for (const tocados of [{ ...c, registro: { actas: 0, eslabon: c.registro.eslabon } }, sinRegistro]) {
    assert.equal(verificar(conComprobantes.documentos, { comprobantes: enFichero(tocados) }).salida, 2);
  }
  const roto = verificar(conComprobantes.documentos, { comprobantes: { ...conComprobantes.fichero, contenido: '{' } });
  assert.equal(roto.salida, 2);
  assert.match(roto.informe.avisos.join(), /no se pueden leer como JSON/);
  const sinFichero = verificar(conComprobantes.documentos, { opciones: ['--comprobantes', 'no-existe.json'] });
  assert.deepEqual([sinFichero.salida, sinFichero.informe.avisos], [2, ['no se puede leer «no-existe.json»']]);
  const sinNombre = orden('carpeta', '--comprobantes');
  assert.deepEqual([sinNombre.status, sinNombre.stdout], [2, ''], 'sin fichero, para antes de empezar');
});

test('la lista congelada que se descargó en la Votación cuadra con los cinco y lleva la hoja de quien firmó; tocada, no', () => {
  const { documentos, fichero, congelada, comprobantes } = conComprobantes;
  const conLaLista = { ...documentos, congelada };
  assert.match(congelada.fichero, /^lista-congelada-[a-z0-9-]+\.csv$/);
  const bien = verificar(conLaLista, { comprobantes: fichero });
  assert.equal(bien.salida, 0, `todo cuadra: ${[...bien.fallan, ...bien.avisos, ...bien.sinComprobar].join('; ')}`);
  const reglas = bien.informe.comprobaciones.filter((c) => c.estado === 'cumple').map((c) => `${c.grupo}: ${c.regla}`);
  for (const r of ['Documentos: la lista congelada, en su formato', 'Lista congelada: Sus hojas, en su orden',
    'Lista congelada: Da la huella de la congelación', 'Lista congelada: Las hojas de Contribuciones',
    `Comprobantes de ${comprobantes.persona}: Su hoja, en la lista congelada`]) {
    assert.ok(reglas.includes(r), r);
  }
  assert.ok(bien.informe.documentos.some((d) => d.documento === 'congelada' && d.huella === sha256(congelada.texto)));
  // La lista congelada, que no es uno de los cinco, va tras ellos, y los
  // comprobantes, al final, como los cuenta la guía de auditoría.
  assert.deepEqual(bien.informe.comprobaciones.map((c) => c.grupo).filter((g, i, gs) => g !== gs[i - 1]).slice(-3),
    ['Referentes', 'Lista congelada', `Comprobantes de ${comprobantes.persona}`]);

  // Sin la hoja de quien firmó, con los puestos rehechos: ni la huella, ni las
  // hojas de Contribuciones, ni la suya.
  const sinLaSuya = [lineas(congelada.texto)[0], ...lineas(congelada.texto).slice(1).map(celdas)
    .filter((f) => f[1] !== comprobantes.hoja.hoja).map((f, k) => linea([String(k + 1), f[1]]))].join('\n');
  const fuera = verificar(conLaLista, { comprobantes: fichero, tocar: { congelada: sinLaSuya } });
  assert.equal(fuera.salida, 1);
  assert.deepEqual(fuera.fallan.sort(), ['Lista congelada: Da la huella de la congelación', 'Lista congelada: Las hojas de Contribuciones',
    `Comprobantes de ${comprobantes.persona}: Su hoja, en la lista congelada`].sort());

  // Una contribución reescrita tras la congelación, con su hoja al día: el
  // informe dice cuál, y por qué no comprueba los números.
  const reescrita = verificar(conLaLista, { tocar: { contribuciones: conElTexto(documentos, (x) => `${x.slice(0, -1)}, y cuanto antes.`) } });
  assert.match(reescrita.de('Las hojas de Contribuciones').detalle, /, y no son las mismas: solo en Contribuciones, la fila 1; solo en la lista congelada, la fila \d+$/);
  assert.equal(reescrita.de('Cada contribución, con su número').detalle, 'la lista no da la huella que cita el libro, de la que sale cada número');

  // Con los tres que se descargan mientras se vota, el registro dice de qué
  // comicio son los comprobantes, y se comprueba ya la hoja; lo que espera al
  // libro o a Contribuciones, no. Los de otro comicio siguen sin leerse.
  const mientras = { participantes: documentos.participantes, administracion: documentos.administracion, congelada };
  const suyas = (r) => r.informe.comprobaciones.filter((c) => c.grupo.startsWith('Comprobantes')).map((c) => `${c.estado}: ${c.regla}`);
  assert.deepEqual(suyas(verificar(mientras, { comprobantes: fichero })), ['cumple: De qué comicio son', 'cumple: Su número del censo', 'sin comprobar: Su acuse, en su fila',
    'sin comprobar: Sus filas, como las vio', 'sin comprobar: El libro acaba en su testigo', 'sin comprobar: Su hoja, como la firmó',
    'cumple: Su hoja, en la lista congelada', 'cumple: El registro, igual que lo anotó su dispositivo']);
  assert.deepEqual(verificar(mientras, { comprobantes: fichero, tocar: { congelada: sinLaSuya } }).fallan, [`Comprobantes de ${comprobantes.persona}: Su hoja, en la lista congelada`]);
  const deOtro = verificar(mientras, { comprobantes: enFichero({ ...comprobantes, comicio: 'Otro comicio' }) });
  assert.match(deOtro.informe.avisos.join(), /son de «Otro comicio», de .*, y el registro nunca los llamó así: no se comprueban$/);
  assert.match(verificar({ congelada }, { comprobantes: fichero }).informe.avisos.join(), /^sin el libro ni un registro que lo diga, no se sabe si los comprobantes /);

  // Con un salto de línea al final, las hojas siguen en su orden, pero los
  // octetos no son los mismos: fallan el formato y la huella.
  const conSalto = verificar(conLaLista, { tocar: { congelada: congelada.texto + '\n' } });
  assert.deepEqual(conSalto.fallan, ['Documentos: la lista congelada, en su formato', 'Lista congelada: Da la huella de la congelación']);
});

// Quien audita lo ejecuta con el Node que tenga. Con uno anterior al que pide,
// lo dice y sale con 2 antes de leer nada, en vez de fallar a medias. El Node
// de esta prueba se hace pasar por el 16.8.
test('con un Node anterior al que pide, lo dice y sale con 2', () => {
  const fingido = "data:text/javascript,Object.defineProperty(process, 'versions', { value: { ...process.versions, node: '16.8.0' } });";
  const r = spawnSync(process.execPath, ['--import', fingido, VERIFICADOR, '--ayuda'], { encoding: 'utf8' });
  assert.equal(r.status, 2);
  assert.equal(r.stderr, 'El verificador pide Node 16.9 o posterior, y este es el 16.8.0.\n');
  assert.equal(r.stdout, '');
});

// La consola clásica de Windows no tiene «✓» ni «✗» en su letra: los pintaría
// iguales, y no se vería qué falla. El Node de esta prueba se hace pasar por el
// de Windows, sin la variable que pone su terminal de ahora y con ella.
test('en la consola clásica de Windows, los signos de cumplir y de fallar son dos que sí tiene', () => {
  const carpeta = carpetaCon(concluido.documentos, { comparaciones: conUnVotoDelReves(concluido.documentos.comparaciones.texto) });
  const fingido = "data:text/javascript,Object.defineProperty(process, 'platform', { value: 'win32' });";
  const signos = (WT_SESSION) => {
    const { stdout } = spawnSync(process.execPath, ['--import', fingido, VERIFICADOR, carpeta], { encoding: 'utf8', env: { ...process.env, WT_SESSION } });
    return [...new Set(stdout.match(/^ {2}[√×✓✗](?= )/gm))].join('').replace(/\s/g, '');
  };
  assert.deepEqual([...signos(undefined)].sort(), ['×', '√']);
  assert.deepEqual([...signos('una')].sort(), ['✓', '✗']);
});

// El sorteo del verificador, sacado de su fuente y ejecutado aparte: importarlo
// haría el informe.
const sorteoDelVerificador = () => {
  const fuente = /^function sortearPar\(pesos, yaJuzgado, azar\) \{\n[\s\S]*?\n\}\n/m.exec(readFileSync(VERIFICADOR, 'utf8'))?.[0];
  assert.ok(fuente, 'el verificador lleva su sorteo');
  return new Function(`${fuente}\nreturn sortearPar;`)();
};

// Con los vectores de `nucleo`, todas las extracciones en 0,5, el resto llega
// justo a cero a mitad del bombo, en la extracción y en la reserva, y sale la
// que lo deja así, no la siguiente.
test('el sorteo del verificador, con el resto justo en cero, saca la que lo deja así, en la extracción y en la reserva', () => {
  const sortearPar = sorteoDelVerificador(), mitad = () => 0.5;
  assert.deepEqual(sortearPar([1, 1], () => false, mitad), [1, 0]);
  const juzgado = (i, j) => Math.min(i, j) === 0 && Math.max(i, j) === 1;
  assert.deepEqual(sortearPar([1, 1, 1], juzgado, mitad), [2, 0]);
});

// Con pesos desiguales, la reserva reparte por el peso de cada pareja, que suma
// los dos órdenes en que puede salir. Quedan libres dos, la primera con la
// segunda y la tercera con la cuarta. Cien intentos en vano gastan doscientas
// extracciones en 0,5, y la siguiente, en 0,7, cae en la pareja del peso
// grande. Con el producto de los dos pesos o con un solo orden caería en la
// otra. Son también vectores de `nucleo`.
test('la reserva del verificador reparte por el peso de cada pareja, con los dos órdenes en que puede salir', () => {
  const sortearPar = sorteoDelVerificador();
  const juzgado = (i, j) => Math.floor(i / 2) !== Math.floor(j / 2);
  for (const pesos of [[100, 0.01, 1, 1], [0.01, 100, 1, 1]]) {
    let extracciones = 0;
    const par = sortearPar(pesos, juzgado, () => (++extracciones === 201 ? 0.7 : 0.5));
    assert.deepEqual([par, extracciones], [[1, 0], 202], `con pesos ${pesos.join(', ')}`);
  }
});

// Con muchos votos anulados, los sentidos posibles pueden ser demasiados: el
// sorteo no se decide, y el informe avisa desde dónde ya no respalda ningún voto.
// Aquí, con un tope de un sorteo menos que los duelos del libro.
test('si los sentidos posibles de los votos anulados no caben en el tope de sorteos, avisa y dice desde qué fila no delata un voto cambiado', () => {
  const duelos = delLibro(conOlvido.documentos.comparaciones).filter((f) => f[3].includes(' vs. ')).length + conOlvido.anuladas / 2;
  const guion = readFileSync(VERIFICADOR, 'utf8'), conPocos = guion.replace('LIMITE_DE_SORTEOS = 3_000_000', `LIMITE_DE_SORTEOS = ${duelos - 1}`);
  assert.notEqual(conPocos, guion);
  const carpeta = carpetaCon(conOlvido.documentos), copia = join(carpeta, 'verificar.mjs');
  writeFileSync(copia, conPocos);
  const { status, stdout } = spawnSync(NODE_DEL_VERIFICADOR, [copia, carpeta], { encoding: 'utf8' });
  assert.equal(status, 0);
  assert.match(stdout, /\n  ! Cada emparejamiento sale del sorteo: tras \d+ sorteos, los sentidos posibles de los votos anulados no dejan decidir; la rama que más llegó, hasta la fila \d+: desde ella, el sorteo no delata un voto cambiado\n/);
});

// Un comicio a la escala del diseño, que reconoce el derecho a auditarlo «con
// cómputo doméstico» (§9.1): Puente Verde, concluido, con 1334 vecinos, mil
// contribuciones y veinte mil votos (`puenteVerdeAEscala`), sellado por la
// fachada. El verificador lo audita entero, con cada emparejamiento rehecho del
// sorteo, y en menos de un minuto: en una máquina corriente tarda unos pocos
// segundos.
test('mil contribuciones y veinte mil votos cuadran, y el verificador los audita en menos de un minuto', () => {
  const s = fachada();
  const { casa, comicio } = puenteVerdeAEscala(1334, 1000, 20000);
  s._casas.update((casas) => ({ ...casas, [casa.id]: casa }));
  s._comicios.update((comicios) => ({ ...comicios, [comicio.id]: comicio }));
  assert.equal(s.entrarConRol('Anfitrión', comicio.id), true);
  s.alDia();
  const documentos = documentosDe(s);
  const desde = performance.now();
  const r = verificar(documentos);
  const segundos = (performance.now() - desde) / 1000;
  assert.deepEqual({ salida: r.salida, fallan: r.fallan, avisos: r.avisos, sinComprobar: r.sinComprobar },
    { salida: 0, fallan: [], avisos: [], sinComprobar: [] });
  // Y lo ha contado todo: las filas del libro y cada emparejamiento del sorteo.
  const detalle = (regla) => r.de(regla)?.detalle ?? '';
  assert.match(detalle('Cuenta sus filas'), /^40\.000 filas: 20\.000 emparejamientos, 20\.000 votos/);
  assert.match(detalle('Cada emparejamiento sale del sorteo'), /los 20\.000 emparejamientos salen/);
  assert.match(detalle('Cada texto, con su firma'), /^1000 contribuciones/);
  assert.ok(segundos < 60, `el verificador tardó ${segundos.toFixed(1)} s`);
});

// El guion se copia suelto, sin los módulos de la aplicación: su ayuda dice
// dónde está lo que aplica, la guía de auditoría, con la dirección de
// `direcciones.ts`. Ni la ayuda ni el informe remiten a ningún sitio donde
// contar lo que no cuadra: nadie lo atiende.
test('la ayuda dice dónde está lo que aplica, y nada remite a contar lo que no cuadra', async () => {
  const { CODIGO_DE_LA_DEMO, enElRepositorio } = await import('../../src/components/ui/direcciones.ts');
  const raiz = fileURLToPath(new URL('../../../', import.meta.url));
  const guia = enElRepositorio('auditoria.md', 'zovilop/');
  assert.ok(readFileSync(join(raiz, 'zovilop', 'auditoria.md'), 'utf8').startsWith('# Guía para auditar un comicio\n'), 'la guía está donde dice');
  const ayuda = orden('--ayuda').stdout;
  assert.ok(ayuda.endsWith(`\n  ${guia}\n`), `la ayuda acaba en ${guia}`);
  // Quien la lee tiene el fichero suelto que descargó, sin el repositorio.
  assert.ok(ayuda.startsWith('Uso: node verificar.mjs '), `la ayuda da la orden del fichero suelto: ${ayuda.split('\n')[0]}`);
  const otras = (texto) => texto.split(CODIGO_DE_LA_DEMO).length - 1;
  assert.equal(otras(ayuda), 1, 'y no da otra dirección del repositorio');

  const falla = orden(carpetaCon(concluido.documentos, { comparaciones: conUnVotoDelReves(concluido.documentos.comparaciones.texto) }));
  assert.equal(falla.status, 1);
  assert.equal(otras(falla.stdout), 0, falla.stdout.slice(-400));
  assert.ok(/^\d+ en verde, \d+ fallan?, /.test(falla.stdout.trim().split('\n').at(-1)), 'el informe que falla acaba en su recuento');
});
