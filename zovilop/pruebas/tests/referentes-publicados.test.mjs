import { test } from 'node:test';
import assert from 'node:assert/strict';
// Referentes como lo lee Transparencia: del archivo que ofrece descargar,
// rehecho con el libro de Comparaciones, Contribuciones y el censo publicados.
// Los documentos los fabrica la fachada de verdad, cargada como en
// `fachada.test.mjs`: los de un comicio concluido y los de uno con un olvido en
// plena Votación. Y luego se tocan, uno a uno, como los tocaría quien quisiera
// colar otra clasificación u otra participación.
import * as R from '../../src/components/transparencia/referentes-publicados.ts';
import { censoPublicado, leerDocumento, leerLibro } from '../../src/components/transparencia/libro-publicado.ts';
import { leerLista } from '../../src/components/transparencia/lista-publicada.ts';
import { EN_REFERENTES, lineaDeLasCuentasConVoto, lineaDeLaParticipacion, lineaDelUmbral, lineaDeLaVisibilidad } from '../../src/services/cabecera.ts';
import { csvDe, lineaDeCabecera } from '../../src/services/nucleo.ts';
import { participacionDe } from '../../src/services/reglas.ts';
import { cargarLaFachada, diasHastaElCierre } from './arnes.mjs';

const { fachada } = await cargarLaFachada();

// Los cuatro documentos que entran en la comparación.
const documentosDe = (s) => ({ referentes: s.sellado('referentes').csv, libro: s.sellado('comparaciones').csv,
  contribuciones: s.sellado('contribuciones').csv, censo: s.sellado('participantes').csv });
const cotejar = (d, referentes = d.referentes) => R.cotejarReferentes(referentes, leerLibro(d.libro).filas,
  leerLista(d.contribuciones), censoPublicado(d.censo).numeros);

// El comicio en Votación de la siembra, concluido.
const concluido = (() => {
  const { s } = fachada();
  s.entrarConRol('Anfitrión', s.comicioEnFase('Votación'));
  s.viajarDias(diasHastaElCierre(s));
  s.alDia();
  return documentosDe(s);
})();

// El mismo, con el olvido de alguien que votó: en plena Votación, que anula
// sus filas antes del cierre, o ya concluida, que además lo quita de las
// cuentas con voto de la cabecera.
const olvidoDeUnVotante = (despuesDelCierre) => {
  const { s } = fachada();
  const id = s.comicioEnFase('Votación');
  assert.equal(s.entrarConRol('Anfitrión', id), true);
  const alCierre = () => { s.viajarDias(diasHastaElCierre(s)); s.alDia(); };
  if (despuesDelCierre) alCierre();
  const votantes = [...new Set(s.comicio(id).libro.filter((l) => l.tipo === 'voto').map((l) => l.votante))].sort();
  const previa = s._sesion();
  const seVa = votantes.find((v) => { s._sesion.set({ ...previa, nombre: v, puesto: 'Participante' }); return s.ejercerElOlvido() === 'ok'; });
  assert.ok(seVa, 'alguien que votó ejerce su derecho al olvido');
  assert.equal(s.entrarConRol('Anfitrión', id), true);
  if (!despuesDelCierre) alCierre();
  assert.equal(s.fase(), 'Clasificación');
  return documentosDe(s);
};
const enPlenaVotacion = olvidoDeUnVotante(false), trasElCierre = olvidoDeUnVotante(true);

// Referentes con sus filas cambiadas, la cabecera intacta.
const conFilas = (csv, cambiar) => {
  const { cabecera, columnas, filas } = leerDocumento(csv);
  return [...cabecera.map(lineaDeCabecera), csvDe(columnas, cambiar(filas))].join('\n');
};
// Y con una línea de la cabecera cambiada.
const conLinea = (csv, frase, nueva) => {
  const { cabecera, columnas, filas } = leerDocumento(csv);
  return [...cabecera.map((l) => frase.test(l) ? nueva : l).map(lineaDeCabecera), csvDe(columnas, filas)].join('\n');
};

test('la cabecera de Referentes se lee con las frases con que se escribe', () => {
  const csv = [lineaDeLaParticipacion(1234, 2000, 61), lineaDelUmbral(50, true), lineaDeLasCuentasConVoto([3, 5, 12])]
    .map(lineaDeCabecera).join('\n') + '\n' + csvDe(['#', 'Pts', 'Vis', 'ID', 'Contribución', 'Firma'], []);
  assert.deepEqual(R.leerReferentes(csv).participacion,
    { votantes: 1234, verificados: 2000, pct: 61, umbral: 50, alcanzado: true, conVoto: ['3', '5', '12'] });
  const nadie = [lineaDeLaParticipacion(0, 0, 0), lineaDelUmbral(0, false), lineaDeLasCuentasConVoto([])];
  assert.deepEqual(nadie.map((l) => [EN_REFERENTES.participacion, EN_REFERENTES.umbral, EN_REFERENTES.conVoto].some((f) => f.test(l))),
    [true, true, true], 'también sin nadie con voto');
  assert.equal(R.leerReferentes(csvDe(['#'], [])).participacion, null, 'sin sus líneas, no dice ninguna participación');
});

for (const [que, d] of [['de un comicio concluido', concluido], ['con un olvido en plena Votación', enPlenaVotacion],
  ['con un olvido tras el cierre', trasElCierre]]) {
  test(`Referentes ${que} sale del libro: su clasificación, su participación y su visibilidad`, () => {
    const c = cotejar(d);
    assert.ok(c.publicadas > 0, 'publica algún referente');
    assert.equal(c.esperadas.length, c.publicadas);
    assert.equal(c.distinto, -1, 'cada puesto, el que sale del libro');
    assert.ok(c.participacion?.cuadra, 'y la participación de la cabecera, la que sale del libro');
    assert.equal(c.participacion.fueraDelCenso, 0);
    assert.ok(c.visibilidad.dicha && c.visibilidad.cuadra, 'y la visibilidad de la cabecera, la que sale del libro');
  });
}

test('una visibilidad que no sale del libro se delata, y sin su línea no se da por dicha', () => {
  const { visibilidad: v } = cotejar(concluido);
  assert.deepEqual(R.leerReferentes(concluido.referentes).visibilidad, { vigentes: v.vigentes, suelo: v.suelo, apartadas: v.apartadas, minimo: v.minimo });
  for (const [que, linea] of [['un suelo de más', lineaDeLaVisibilidad(v.vigentes, v.suelo + 1, v.apartadas, v.minimo)],
    ['una apartada de más', lineaDeLaVisibilidad(v.vigentes, v.suelo, v.apartadas + 1, v.minimo)],
    ['un mínimo de menos', lineaDeLaVisibilidad(v.vigentes, v.suelo, v.apartadas, v.minimo - 1)]]) {
    const c = cotejar(concluido, conLinea(concluido.referentes, EN_REFERENTES.visibilidad, linea)).visibilidad;
    assert.deepEqual([c.dicha, c.cuadra], [true, false], que);
  }
  const { cabecera, columnas, filas } = leerDocumento(concluido.referentes);
  const sinLinea = cotejar(concluido, [...cabecera.filter((l) => !EN_REFERENTES.visibilidad.test(l)).map(lineaDeCabecera), csvDe(columnas, filas)].join('\n'));
  assert.deepEqual([sinLinea.visibilidad.dicha, sinLinea.visibilidad.cuadra], [false, false]);
});

test('un puesto, una puntuación, unas visualizaciones o un número que no salen del libro se delatan', () => {
  const { esperadas } = cotejar(concluido);
  const toca = (k, columna, valor) => cotejar(concluido, conFilas(concluido.referentes, (filas) =>
    filas.map((f, i) => i === k ? f.map((celda, j) => j === columna ? valor : celda) : f)));
  assert.equal(toca(0, 1, '9,99').distinto, 0, 'otra puntuación');
  assert.equal(toca(esperadas.length - 1, 2, '999').distinto, esperadas.length - 1, 'otras visualizaciones');
  assert.equal(toca(0, 3, '999').distinto, 0, 'otro número');
  assert.equal(toca(0, 5, '999').distinto, 0, 'otra firma');
  if (esperadas.length > 1) {
    const cambiadas = cotejar(concluido, conFilas(concluido.referentes, (filas) =>
      [[filas[0][0], ...filas[1].slice(1)], [filas[1][0], ...filas[0].slice(1)], ...filas.slice(2)]));
    assert.equal(cambiadas.distinto, 0, 'dos referentes cambiados de puesto');
  }
  const sinLaUltima = cotejar(concluido, conFilas(concluido.referentes, (filas) => filas.slice(0, -1)));
  assert.equal(sinLaUltima.distinto, esperadas.length - 1, 'una de menos: falta la última');
  const unaDeMas = cotejar(concluido, conFilas(concluido.referentes, (filas) => [...filas, [String(filas.length + 1), '1,00', '0', '1', 'Otra', '1']]));
  assert.equal(unaDeMas.distinto, esperadas.length, 'una de más');
});

test('una participación que no sale del libro, o una cuenta con voto fuera del censo, se delatan', () => {
  const { participacion: p } = cotejar(concluido);
  for (const [que, linea] of [['un votante de más', lineaDeLaParticipacion(p.votantes + 1, p.verificados, p.pct)],
    ['una cuenta con voto de más', lineaDeLaParticipacion(p.votantes, p.verificados + 1, p.pct)],
    ['otro porcentaje', lineaDeLaParticipacion(p.votantes, p.verificados, p.pct + 1)]]) {
    assert.equal(cotejar(concluido, conLinea(concluido.referentes, EN_REFERENTES.participacion, linea)).participacion.cuadra, false, que);
  }
  const conUmbral = (cifra, alcanzado) =>
    cotejar(concluido, conLinea(concluido.referentes, EN_REFERENTES.umbral, lineaDelUmbral(cifra, alcanzado))).participacion.cuadra;
  assert.equal(conUmbral(0, true), true, 'cualquier participación alcanza un umbral de cero');
  assert.equal(conUmbral(0, false), false, 'y decir que no lo alcanza no cuadra');
  assert.equal(conUmbral(101, true), false, 'ni decir que alcanza uno de más del cien por cien');
  const { participacion: dicha } = R.leerReferentes(concluido.referentes);
  const fuera = cotejar(concluido, conLinea(concluido.referentes, EN_REFERENTES.conVoto,
    lineaDeLasCuentasConVoto([...dicha.conVoto.map(Number), 99999])));
  assert.equal(fuera.participacion.fueraDelCenso, 1, 'el 99999 no está en el censo');
  assert.equal(fuera.participacion.cuadra, false);
  // Si se pone en lugar de una que no votó, las cifras no cambian: solo la
  // delata el censo.
  const filasDelLibro = leerLibro(concluido.libro).filas, votaron = new Set(filasDelLibro.filter((f) => f.tipo === 'voto').map((f) => f.votante));
  const sinVotar = dicha.conVoto.find((n) => !votaron.has(n));
  const cambiada = cotejar(concluido, conLinea(concluido.referentes, EN_REFERENTES.conVoto,
    lineaDeLasCuentasConVoto(dicha.conVoto.map((n) => n === sinVotar ? 99999 : Number(n))))).participacion;
  assert.deepEqual([cambiada.cifras, cambiada.fueraDelCenso, cambiada.cuadra], [true, 1, false]);
  // Y quien votó en el libro ha de estar entre ellas, aunque las cifras se
  // rehagan sin su cuenta.
  const [callado] = votaron, sinSuCuenta = dicha.conVoto.filter((n) => n !== callado).map(Number);
  const { votantes, verificados, pct } = participacionDe(sinSuCuenta.length, votaron.size - 1);
  const callada = cotejar(concluido, conLinea(conLinea(concluido.referentes, EN_REFERENTES.conVoto, lineaDeLasCuentasConVoto(sinSuCuenta)),
    EN_REFERENTES.participacion, lineaDeLaParticipacion(votantes, verificados, pct))).participacion;
  assert.deepEqual([callada.cifras, callada.sinVoto, callada.cuadra], [true, [callado], false]);
  // Y quien recibió sus duelos y no votó ninguno no cuenta como votante.
  const sinSusVotos = filasDelLibro.filter((f) => f.tipo !== 'voto' || f.votante !== callado);
  assert.equal(R.cotejarReferentes(concluido.referentes, sinSusVotos, leerLista(concluido.contribuciones), null).participacion.votantes, p.votantes - 1);
  const { columnas, filas } = leerDocumento(concluido.referentes);
  const sinCabecera = cotejar(concluido, csvDe(columnas, filas));
  assert.equal(sinCabecera.participacion, null, 'sin cabecera, no hay participación que comprobar');
  assert.equal(sinCabecera.distinto, -1, 'y la clasificación se compara igual');
});
