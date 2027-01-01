// El calendario del comicio, sin navegador: los inicios que se ofrecen, la fase
// que rige en cada instante y cuánto falta para la siguiente, también con un
// cambio de hora por medio y en cualquier zona. Una frontera corrida una hora
// cerraría la Votación a quien aún podía votar.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { FRONTERAS, instanteDelOlvidoDe, crearCalendario, restaurarCalendario, calendarioValido, cierreDeLaFase, faseDelCalendario, cabeActoEnCalendario, resumenDelCalendario, dentroDe, fechaDelLimite, iniciosPosibles, fechaEnZona, instanteEnZona, actaDelCalendario, leerActaDelCalendario, fechaMasDias, diasEntre, DIA_MS, semanaConCambioDeHora, esFecha, fechaCorta, fechaCortaConDia, diaDeLaSemana, horaEnZona, INICIOS_CONVOCABLES, ANTELACION_DEL_INICIO_PROPUESTO_MS, inicioPropuesto, DIA_DE_CIERRE_PROPUESTO, zonasOfrecidas, horaDeLaZona } from '../../src/services/calendario.ts';
import { calendarioConvocable } from '../../src/services/comicios.ts';
import { diferenciaConUTC, diferenciaEnLasHoras, horasEnUTC } from '../../src/components/transparencia/horas-en-utc.ts';

const fechas = calendarios => calendarios.map(c => c.fecha);
const crear = (fecha = '2026-03-22', huso = 'Europe/Madrid', diaDeCierre = 0) => crearCalendario({ fecha, huso, diaDeCierre });
// Lo que escribe un trozo de código que usa el calendario (`C`) en un Node
// aparte, con la zona horaria que se le dé.
const enElHuso = (TZ, codigo) => {
  const modulo = new URL('../../src/services/calendario.ts', import.meta.url).href;
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', `import * as C from ${JSON.stringify(modulo)};\n${codigo}`],
    { env: { ...process.env, TZ }, encoding: 'utf8', timeout: 10000 });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout;
};

test('los inicios posibles caen en el día elegido y excluyen el mediodía ya alcanzado', () => {
  const antes = iniciosPosibles('Europe/Madrid', 0, Date.parse('2030-03-03T10:59:59.999Z'), 3);
  assert.deepEqual(fechas(antes), ['2030-03-03', '2030-03-10', '2030-03-17']);
  assert.ok(antes.every(c => c.huso === 'Europe/Madrid' && c.diaDeCierre === 0 && Object.isFrozen(c)));
  assert.deepEqual(fechas(iniciosPosibles('Europe/Madrid', 0, Date.parse('2030-03-03T11:00:00Z'), 2)),
    ['2030-03-10', '2030-03-17']);
  assert.deepEqual(fechas(iniciosPosibles('UTC', 3, Date.parse('2030-03-03T11:00:00Z'), 2)),
    ['2030-03-06', '2030-03-13']);
  assert.equal(iniciosPosibles('UTC', 0, Date.parse('2030-03-03T00:00:00Z')).length, INICIOS_CONVOCABLES);
});

test('se convocan los doce inicios que se ofrecen, y ninguno más lejano', () => {
  assert.equal(INICIOS_CONVOCABLES, 12);
  // Desde cualquier hora, se admite el duodécimo inicio y no el decimotercero:
  // la regla del servicio es la lista del formulario. También con un cambio de
  // hora por medio, que alarga o acorta una hora las doce semanas: en Madrid, a
  // los dos lados del mediodía del 29 de agosto de 2027 y del 3 de marzo de 2030.
  for (const ahora of ['2030-03-03T00:00:00Z', '2030-03-03T10:59:59Z', '2030-03-03T11:00:00Z', '2030-03-06T12:00:00Z', '2030-03-09T23:00:00Z',
    '2027-08-29T09:59:59Z', '2027-08-29T10:00:00Z', '2027-08-29T10:30:00Z'].map(Date.parse)) {
    const trece = iniciosPosibles('Europe/Madrid', 0, ahora, INICIOS_CONVOCABLES + 1);
    assert.deepEqual(trece.map(c => calendarioConvocable(c, ahora)), [...trece.slice(0, -1), 'calendario-lejano'], new Date(ahora).toISOString());
  }
});

test('se propone el primer inicio con dos días de antelación, y sin él, el primero', () => {
  assert.equal(ANTELACION_DEL_INICIO_PROPUESTO_MS, 48 * 3600 * 1000);
  assert.equal(DIA_DE_CIERRE_PROPUESTO, 0);
  // El domingo a las 10:00 UTC, el de hoy abre a las 12:00: falta poco.
  const hoy = Date.parse('2030-03-03T10:00:00Z');
  const opciones = iniciosPosibles('UTC', 0, hoy, 3);
  assert.equal(opciones[0].fecha, '2030-03-03');
  assert.equal(inicioPropuesto(opciones, hoy).fecha, '2030-03-10');
  // Con más de dos días por delante, el primero.
  const jueves = Date.parse('2030-02-28T10:00:00Z');
  assert.equal(inicioPropuesto(iniciosPosibles('UTC', 0, jueves, 3), jueves).fecha, '2030-03-03');
  // Justo en la frontera, cuenta como antelación suficiente.
  const justo = Date.parse('2030-03-03T12:00:00Z') - ANTELACION_DEL_INICIO_PROPUESTO_MS;
  assert.equal(inicioPropuesto(iniciosPosibles('UTC', 0, justo, 3), justo).fecha, '2030-03-03');
  // Si ninguno la tiene, el primero; sin ninguno, nada.
  assert.equal(inicioPropuesto(opciones.slice(0, 1), hoy).fecha, '2030-03-03');
  assert.equal(inicioPropuesto([], hoy), null);
});

test('los inicios se cuentan desde la fecha local de la zona del comicio', () => {
  const ahora = Date.parse('2030-03-03T12:30:00Z');
  // En Kiritimati ya es lunes; en Midway aún es la madrugada del domingo.
  assert.equal(iniciosPosibles('Pacific/Kiritimati', 0, ahora, 1)[0].fecha, '2030-03-10');
  assert.equal(iniciosPosibles('Pacific/Midway', 0, ahora, 1)[0].fecha, '2030-03-03');
});

test('una fecha sin compromiso posible no se ofrece: se salta a la siguiente', () => {
  // Samoa se saltó el viernes 30 de diciembre de 2011: toda convocatoria con
  // alguna de sus cinco fronteras en ese día se omite, como se rechazaría al
  // convocarla.
  assert.deepEqual(fechas(iniciosPosibles('Pacific/Apia', 5, Date.parse('2011-12-01T00:00:00Z'), 2)),
    ['2012-01-06', '2012-01-13']);
});

test('los inicios posibles rechazan zonas, días, cantidades e instantes inválidos', () => {
  const ahora = Date.parse('2030-03-03T00:00:00Z');
  for (const huso of ['', '+01:00', 'Inventada/Zona']) assert.throws(() => iniciosPosibles(huso, 0, ahora), RangeError);
  for (const dia of [-1, 7, 0.5, NaN]) assert.throws(() => iniciosPosibles('UTC', dia, ahora), RangeError);
  for (const cuantos of [0, -1, 1.5, 521]) assert.throws(() => iniciosPosibles('UTC', 0, ahora, cuantos), RangeError);
  assert.throws(() => iniciosPosibles('UTC', 0, NaN), RangeError);
});

test('la fecha de cada frontera es la comprometida, aunque en UTC sea la víspera', () => {
  const c = crear();
  assert.deepEqual(FRONTERAS.map(f => fechaDelLimite(c, f)),
    ['2026-03-22', '2026-03-29', '2026-04-05', '2026-04-12', '2026-04-19']);
  // Kiritimati va catorce horas por delante: su mediodía es la víspera en UTC.
  const k = crear('2026-03-22', 'Pacific/Kiritimati');
  assert.equal(k.limites[0], '2026-03-21T22:00:00.000Z');
  assert.equal(fechaDelLimite(k, 'inicio'), '2026-03-22');
  for (const frontera of ['fin', 0, 4, undefined]) assert.throws(() => fechaDelLimite(c, frontera), RangeError);
});

test('el resumen expresa el tiempo real restante durante los cambios de hora', () => {
  const marzo = crear();
  assert.equal(resumenDelCalendario(marzo, Date.parse(marzo.limites[0])),
    'se cerrará el alta de cuentas el 29/03/2026 a las 12:00, hora de Madrid, dentro de 6 días y 23 horas');
  const octubre = crear('2026-10-18');
  assert.equal(resumenDelCalendario(octubre, Date.parse(octubre.limites[0])),
    'se cerrará el alta de cuentas el 25/10/2026 a las 12:00, hora de Madrid, dentro de 7 días y 1 hora');
});

test('el resumen distingue minutos, singular y el último minuto sin prometer un día', () => {
  const c = crear();
  const fin = Date.parse(c.limites[4]);
  for (const [ms, texto] of [[86400000, 'dentro de 1 día'], [3600000, 'dentro de 1 hora'],
    [3660000, 'dentro de 1 hora y 1 minuto'], [120000, 'dentro de 2 minutos'],
    [60000, 'dentro de 1 minuto'], [59999, 'en menos de un minuto'], [1, 'en menos de un minuto'],
    // Un número que empieza por 1 no es singular.
    [43200000, 'dentro de 12 horas'], [600000, 'dentro de 10 minutos'],
    // Con días, los minutos sueltos no se cuentan: el reloj real casi nunca cae
    // en una hora en punto.
    [86400000 + 1800000, 'dentro de 1 día'], [2 * 86400000 + 3 * 3600000 + 27 * 60000, 'dentro de 2 días y 3 horas']]) {
    assert.equal(resumenDelCalendario(c, fin - ms),
      `se cerrará la sala de votación el 19/04/2026 a las 12:00, hora de Madrid, ${texto}`);
    assert.equal(dentroDe(fin, fin - ms), texto);
  }
  // Diez días antes el resumen ya habla de otra frontera; la cuenta, igual.
  assert.equal(dentroDe(fin, fin - 10 * 86400000), 'dentro de 10 días');
});

test('el resumen pasa de apertura a cierre y desaparece al publicarse los resultados', () => {
  const c = crear();
  assert.equal(resumenDelCalendario(c, Date.parse(c.limites[0]) - 1),
    'el Registro se abrirá el 22/03/2026 a las 12:00, hora de Madrid, en menos de un minuto');
  // Lo que se anuncia en cada frontera, que no siempre es un cierre: tras
  // la Verificación se abre la sala de publicación, y el cotejo sigue.
  const anuncios = ['se cerrará el alta de cuentas', 'se abrirá la sala de publicación', 'se cerrará la sala de publicación', 'se cerrará la sala de votación'];
  for (let i = 0; i < 4; i++) {
    const t = Date.parse(c.limites[i]);
    assert.match(resumenDelCalendario(c, t), new RegExp(`^${anuncios[i]} el `));
    assert.doesNotMatch(resumenDelCalendario(c, t), /menos de un minuto/);
  }
  assert.equal(resumenDelCalendario(c, Date.parse(c.limites[4])), null);
  assert.equal(resumenDelCalendario(c, Date.parse(c.limites[4]) + 1), null);
  assert.throws(() => resumenDelCalendario(c, NaN), RangeError);
});

test('con el reloj retenido en un límite, el hito es el siguiente y lo que queda se cuenta desde el instante de verdad', () => {
  const c = crear();
  // Retenido en la apertura de la Votación, dos días antes de ella.
  const apertura = Date.parse(c.limites[3]);
  assert.equal(resumenDelCalendario(c, apertura, apertura - 2 * 86400000),
    'se cerrará la sala de votación el 19/04/2026 a las 12:00, hora de Madrid, dentro de 9 días');
  assert.equal(resumenDelCalendario(c, apertura), resumenDelCalendario(c, apertura, apertura));
  assert.throws(() => resumenDelCalendario(c, apertura, NaN), RangeError);
});

test('el resumen conserva la fecha comprometida aunque cambien las reglas horarias', () => {
  const c = JSON.parse(JSON.stringify(crear('2026-10-18')));
  c.desfases[1] = 7200;
  c.limites[1] = '2026-10-25T10:00:00.000Z';
  const restaurado = restaurarCalendario(c);
  assert.equal(resumenDelCalendario(restaurado, Date.parse('2026-10-25T09:00:00Z')),
    'se cerrará el alta de cuentas el 25/10/2026 a las 12:00, hora de Madrid, dentro de 1 hora');
});

test('las cuatro semanas conservan el mediodía: con un cambio de hora, la suya tiene 167 horas en marzo y 169 en octubre', () => {
  const marzo = crear(), octubre = crear('2026-10-18');
  assert.deepEqual(marzo.limites, ['2026-03-22T11:00:00.000Z', '2026-03-29T10:00:00.000Z',
    '2026-04-05T10:00:00.000Z', '2026-04-12T10:00:00.000Z', '2026-04-19T10:00:00.000Z']);
  assert.deepEqual(octubre.limites.slice(0, 2), ['2026-10-18T10:00:00.000Z', '2026-10-25T11:00:00.000Z']);
  assert.deepEqual([marzo, octubre].map(({ limites: [a, b] }) => (Date.parse(b) - Date.parse(a)) / 3600000), [167, 169]);
});

test('la convocatoria nombra la semana que cruza un cambio de hora, con sus horas', () => {
  for (const [fase, horas, ...inicio] of [['Registro', 167, '2026-03-22'], ['Verificación', 167, '2026-03-15'], ['Publicación', 167, '2026-03-08'],
    ['Votación', 167, '2026-03-01'], ['Registro', 169, '2026-10-18'], ['Registro', 168.5, '2026-03-29', 'Australia/Lord_Howe']]) {
    assert.deepEqual(semanaConCambioDeHora(crear(...inicio)), { fase, horas }, inicio.join());
  }
  assert.equal(semanaConCambioDeHora(crear('2026-05-03')), null);
  assert.equal(semanaConCambioDeHora(crear('2026-03-22', 'UTC')), null);
});

test('cambios de media hora y zonas con cuartos de hora', () => {
  const c = crear('2026-03-29', 'Australia/Lord_Howe');
  assert.equal(c.limites[0], '2026-03-29T01:00:00.000Z');
  assert.equal(c.limites[1], '2026-04-05T01:30:00.000Z');
  assert.equal(crear('2026-03-22', 'Asia/Kathmandu').limites[0], '2026-03-22T06:15:00.000Z');
});

// Y la inversa, con la que se mide el viaje de la DEMO: los días entre dos
// fechas, enteros aunque un cambio de hora quede en medio.
test('una fecha más N días cruza meses, años y bisiestos, en los dos sentidos, y los días entre las dos son N', () => {
  assert.equal(DIA_MS, 24 * 60 * 60 * 1000);
  for (const [desde, dias, hasta] of [['2026-10-09', 0, '2026-10-09'], ['2026-10-31', 1, '2026-11-01'], ['2026-12-31', 1, '2027-01-01'],
    ['2024-02-28', 1, '2024-02-29'], ['2025-02-28', 1, '2025-03-01'], ['2024-01-01', 366, '2025-01-01'], ['2026-03-01', -1, '2026-02-28'],
    ['2026-01-01', -365, '2025-01-01'],
    // Los cambios de hora no le restan ni le suman un día: se suma sobre la fecha.
    ['2026-03-28', 1, '2026-03-29'], ['2026-03-29', -1, '2026-03-28'], ['2026-10-24', 2, '2026-10-26']]) {
    assert.equal(fechaMasDias(desde, dias), hasta, `${desde} más ${dias}`);
    assert.equal(diasEntre(desde, hasta), dias, `de ${desde} a ${hasta}`);
  }
  assert.throws(() => fechaMasDias('2026-10-09', 1.5), RangeError);
  assert.throws(() => fechaMasDias('2026-02-30', 1), RangeError);
  assert.throws(() => diasEntre('2026-02-30', '2026-03-01'), RangeError);
});

test('día configurable, año nuevo y año bisiesto', () => {
  const c = crear('2026-12-25', 'UTC', 5);
  assert.equal(c.limites[4], '2027-01-22T12:00:00.000Z');
  assert.equal(crear('2024-02-25', 'UTC').limites[1], '2024-03-03T12:00:00.000Z');
});

test('antes del inicio y cada frontera al milisegundo', () => {
  const c = crear();
  const fases = ['Programado', 'Registro', 'Verificación', 'Publicación', 'Votación', 'Clasificación'];
  c.limites.forEach((limite, i) => {
    const t = Date.parse(limite);
    assert.equal(faseDelCalendario(c, t - 1), fases[i]);
    assert.equal(faseDelCalendario(c, t), fases[i + 1]);
    assert.equal(faseDelCalendario(c, t + 1), fases[i + 1]);
    assert.equal(cierreDeLaFase(c, fases[i]), t, 'cada fase se cierra en la frontera que abre la siguiente');
  });
  assert.equal(cierreDeLaFase(c, 'Clasificación'), null, 'y la Clasificación no se cierra');
});

test('las esperas no prometen un voto ni una firma a la hora del cierre', () => {
  const c = crear();
  for (const [fase, indice, espera] of [['Publicación', 3, 300000], ['Votación', 4, 30000]]) {
    const fin = Date.parse(c.limites[indice]);
    assert.equal(cabeActoEnCalendario(c, fase, fin - espera - 1, espera), true);
    assert.equal(cabeActoEnCalendario(c, fase, fin - espera, espera), false);
    assert.equal(cabeActoEnCalendario(c, fase, fin, espera), false);
    assert.equal(cabeActoEnCalendario(c, fase, Date.parse(c.limites[0]), espera), false);
  }
});

test('rechaza fechas, zonas, días e instantes inválidos', () => {
  for (const fecha of ['2026-02-30', '2026-2-01', '0000-01-01', '9999-12-31', 'no']) {
    assert.throws(() => crear(fecha), RangeError);
  }
  for (const huso of ['', '+01:00', 'Inventada/Zona']) assert.throws(() => crear(undefined, huso), RangeError);
  for (const dia of [-1, 7, 0.5, NaN, 1]) assert.throws(() => crear(undefined, undefined, dia), RangeError);
  assert.throws(() => faseDelCalendario(crear(), NaN), RangeError);
  assert.throws(() => cabeActoEnCalendario(crear(), 'Votación', 0, -1), RangeError);
});

// Cada borde que el calendario promete, junto a su vecino que no: un rechazo de
// más cerraría fechas, días u horas que sí se pueden convocar.
test('los extremos se admiten, y lo que pasa de ellos no', () => {
  // El primer domingo del año 1 y el último del 9998; los del 0 y el 9999, no.
  assert.equal(crear('0001-01-07', 'UTC').limites[0], '0001-01-07T12:00:00.000Z');
  assert.equal(crear('9998-12-27', 'UTC').limites[4], '9999-01-24T12:00:00.000Z');
  for (const fecha of ['0000-12-31', '9999-01-03']) assert.throws(() => crear(fecha, 'UTC'), /fuera del intervalo/, fecha);
  // El sábado es un día de cierre como cualquier otro: se convoca, se guarda y
  // se ofrece.
  const sabado = crear('2026-03-28', 'UTC', 6);
  assert.equal(restaurarCalendario(JSON.parse(JSON.stringify(sabado))).diaDeCierre, 6);
  assert.deepEqual(fechas(iniciosPosibles('UTC', 6, Date.parse('2026-03-28T00:00:00Z'), 1)), ['2026-03-28']);
  // La última hora del día, la mayor cantidad de inicios y una espera nula.
  assert.equal(instanteEnZona('UTC', '2030-03-03', '23:59:59'), Date.parse('2030-03-03T23:59:59Z'));
  assert.equal(iniciosPosibles('UTC', 0, Date.parse('2030-03-03T00:00:00Z'), 520).length, 520);
  const c = crear();
  assert.equal(cabeActoEnCalendario(c, 'Votación', Date.parse(c.limites[3]), 0), true);
});

// Cada rechazo, por su motivo: sin la guarda, lo que salta después
// (`Invalid time value`, la zona que Intl no conoce) también es un RangeError,
// y una prueba que mirara solo el tipo seguiría en verde.
test('cada rechazo dice su motivo, no el del error que saltaría después', () => {
  for (const fecha of ['2026-3-22', '22/03/2026', ' 2026-03-22']) assert.throws(() => crear(fecha), /AAAA-MM-DD/, fecha);
  for (const huso of ['', '+01:00']) assert.throws(() => crear(undefined, huso), /zona horaria IANA/, huso);
  for (const frontera of ['fin', 4]) assert.throws(() => fechaDelLimite(crear(), frontera), /Frontera inexistente/);
  for (const ahora of [NaN, Infinity, 8.64e15 + 1]) assert.throws(() => faseDelCalendario(crear(), ahora), /marca de tiempo/);
});

test('rechaza un día que la zona se salta, también si cae en una frontera posterior', () => {
  assert.throws(() => crear('2011-12-30', 'Pacific/Apia', 5), RangeError);
  assert.throws(() => crear('2011-12-23', 'Pacific/Apia', 5), RangeError);
});

test('el calendario guarda la zona como la resuelve Intl, no como llega', () => {
  // El formulario admite cualquier escritura que `Intl` acepte; lo guardado se
  // compara después con la zona del navegador, que da `resolvedOptions`.
  assert.equal(crear('2026-03-22', 'europe/madrid').huso, 'Europe/Madrid');
  // El nombre de alguna depende de la versión de ICU (Asia/Calcutta o
  // Asia/Kolkata): se exige el que dé `Intl`, sin fijarlo.
  for (const huso of ['Asia/Kolkata', 'asia/kathmandu']) {
    const resuelta = new Intl.DateTimeFormat('en', { timeZone: huso }).resolvedOptions().timeZone;
    assert.equal(crear('2026-03-22', huso).huso, resuelta, huso);
  }
});

// Chromium no trae UTC en `Intl.supportedValuesOf('timeZone')`; Firefox y
// Safari, sí: la lista la lleva delante, una vez, la traiga el navegador o no.
test('las zonas que se ofrecen llevan UTC una vez, la traiga el navegador o no', () => {
  assert.deepEqual(zonasOfrecidas(['America/Lima', 'Europe/Madrid']), ['UTC', 'America/Lima', 'Europe/Madrid']);
  assert.deepEqual(zonasOfrecidas(['Africa/Abidjan', 'UTC', 'Europe/Madrid']), ['UTC', 'Africa/Abidjan', 'Europe/Madrid']);
  assert.deepEqual(zonasOfrecidas([]), ['UTC']);
  const deEsteMotor = zonasOfrecidas(Intl.supportedValuesOf('timeZone'));
  assert.equal(deEsteMotor.filter(z => z === 'UTC').length, 1);
  assert.equal(new Set(deEsteMotor).size, deEsteMotor.length);
});

test('el calendario comprometido no cambia al modificar los valores por defecto', () => {
  const inicio = { fecha: '2026-03-22', huso: 'Europe/Madrid', diaDeCierre: 0 };
  const c = crearCalendario(inicio);
  inicio.huso = 'UTC';
  assert.equal(c.huso, 'Europe/Madrid');
  assert.equal(c.limites[0], '2026-03-22T11:00:00.000Z');
  assert.throws(() => { c.limites[0] = 'otro'; }, TypeError);
  assert.throws(() => { c.huso = 'UTC'; }, TypeError);
});

test('el huso del proceso no cambia el calendario ni la fase', () => {
  const salidas = ['UTC', 'Europe/Madrid', 'Pacific/Kiritimati', 'Pacific/Midway'].map(TZ => enElHuso(TZ, `
    const c = C.crearCalendario({ fecha: '2026-03-22', huso: 'Europe/Madrid', diaDeCierre: 0 });
    console.log(JSON.stringify([c, C.faseDelCalendario(c, Date.parse('2026-03-29T10:00:00Z'))]));`));
  assert.equal(new Set(salidas).size, 1);
});

test('el viaje de la DEMO mueve días naturales: un cambio de hora por medio no corre la hora ni el día', () => {
  // En la zona de quien mira, que en Node es la del proceso: se pide la de
  // Madrid, donde el 25/10/2026 los relojes vuelven de las 03:00 a las 02:00.
  const d = JSON.parse(enElHuso('Europe/Madrid', `
    const local = (t) => new Date(t).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' });
    const tras = (iso, dias) => local(C.masDiasNaturales(Date.parse(iso), dias));
    const hasta = (iso) => C.diasNaturalesHasta(Date.parse('2026-10-20T15:32:00Z'), Date.parse(iso));
    console.log(JSON.stringify({
      tarde: tras('2026-10-20T15:32:00Z', 7),
      medianoche: tras('2026-10-19T22:30:00Z', 7),
      atras: tras('2026-10-30T22:30:00Z', -7),
      primavera: tras('2026-03-28T11:00:00Z', 1),
      // Del martes 20 a las 17:32 al jueves 29 a las 12:00: nueve días
      // naturales, aunque en jornadas de 24 horas fueran ocho y pico, y de las
      // 17:32 del día 29 no se pasa al 30.
      hasta: hasta('2026-10-29T11:00:00Z'), justo: hasta('2026-10-27T16:32:00Z'), yaPasado: hasta('2026-10-20T15:00:00Z'),
      // De las 2:30 a las 2:00 de la misma madrugada, con la hora ya atrasada.
      repetida: C.diasNaturalesHasta(Date.parse('2026-10-25T01:30:00Z'), Date.parse('2026-10-25T01:00:00Z'))
    }));`));
  // Con jornadas de 24 horas serían las 16:32, las 23:30 del lunes y las 00:30
  // del sábado.
  assert.equal(d.tarde, '27/10/26, 17:32', 'el martes a las 17:32, tras +7, el martes siguiente a las 17:32');
  assert.equal(d.medianoche, '27/10/26, 0:30', 'a las 00:30, tras +7, sigue en martes');
  assert.equal(d.atras, '23/10/26, 23:30', 'y hacia atrás, el viernes a las 23:30 sigue en viernes');
  assert.equal(d.primavera, '29/3/26, 12:00', 'y en primavera, el día de 23 horas también conserva la hora');
  assert.equal(d.hasta, 9);
  assert.equal(d.justo, 7, 'el límite exacto se alcanza con los días justos');
  assert.equal(d.yaPasado, 0);
  assert.equal(d.repetida, 0, 'tampoco falta ninguno en la hora que se repite al atrasar los relojes');
});

test('el compromiso sobrevive a JSON con sus fronteras y desplazamientos exactos', () => {
  for (const [fecha, huso] of [['2026-03-22', 'Europe/Madrid'], ['2026-03-29', 'Australia/Lord_Howe'],
    ['2026-10-18', 'Europe/Madrid'], ['2026-03-22', 'Pacific/Kiritimati'], ['2026-03-22', 'Pacific/Midway']]) {
    const original = crear(fecha, huso);
    const json = JSON.parse(JSON.stringify(original));
    assert.equal(calendarioValido(json), true);
    const copia = restaurarCalendario(json);
    assert.deepEqual(copia, original);
    assert.notEqual(copia.limites, json.limites);
    assert.notEqual(copia.desfases, json.desfases);
    assert.equal(Object.isFrozen(copia.desfases), true);
    json.limites[0] = 'alterado';
    assert.deepEqual(copia, original);
  }
});

test('un cambio de las reglas horarias no reinterpreta una convocatoria', () => {
  const guardado = JSON.parse(JSON.stringify(crear('2026-10-18')));
  // Simula un compromiso emitido bajo reglas que mantenían UTC+2 en octubre.
  // Hoy tzdata dice UTC+1 después del día 25. El documento conserva lo anunciado.
  for (let i = 1; i < 5; i++) {
    guardado.desfases[i] = 7200;
    guardado.limites[i] = new Date(Date.parse(guardado.limites[i]) - 3600000).toISOString();
  }
  const copia = restaurarCalendario(guardado);
  assert.deepEqual(copia, guardado);
  assert.equal(faseDelCalendario(copia, Date.parse('2026-10-25T10:00:00Z')), 'Verificación');
});

// Mueve la frontera i a la hora UTC que corresponde a un desfase dado: lo que
// haría un compromiso emitido con esas reglas horarias.
const desplazar = (c, i, desfase) => {
  c.desfases[i] = desfase;
  c.limites[i] = new Date(Date.parse(c.fecha + 'T12:00:00.000Z') + i * 7 * 86_400_000 - desfase * 1000).toISOString();
};

test('rechaza datos incompletos, fechas normalizadas y fronteras incoherentes', () => {
  for (const basura of [null, undefined, [], 1, 'calendario', true]) {
    assert.equal(calendarioValido(basura), false);
    assert.throws(() => restaurarCalendario(basura), RangeError);
  }
  const romper = [
    c => { delete c.fecha; }, c => { c.version = 2; }, c => { c.extra = true; },
    c => { c.fecha = '2026-02-30'; }, c => { c.diaDeCierre = 1; },
    c => { c.huso = 'No/Existe'; }, c => { c.huso = '+02:00'; },
    c => { c.limites.pop(); }, c => { c.desfases.pop(); },
    c => { c.limites[1] = c.limites[0]; },
    c => { c.limites[1] = '2026-03-29T10:00:00Z'; },
    c => { c.limites[1] = '2026-03-29T11:00:00.000Z'; },
    c => { c.limites[1] = '2026-02-30T10:00:00.000Z'; },
    c => { c.desfases[1] = 86400; }, c => { c.desfases[1] = NaN; },
    c => { c.desfases[1] = 3600.5; }, c => { c.desfases[1] = '7200'; },
    c => { delete c.limites[2]; }, c => { delete c.desfases[2]; },
    // De más también es incompatible, aunque las cinco primeras cuadren.
    c => { c.limites.push(c.limites[4]); }, c => { c.desfases.push(c.desfases[4]); },
    // Un día entero de desfase no es una zona, aunque la frontera cuadre con él.
    c => { desplazar(c, 1, 86400); }, c => { desplazar(c, 1, -86400); }
  ];
  for (const mutar of romper) {
    const c = JSON.parse(JSON.stringify(crear()));
    mutar(c);
    assert.equal(calendarioValido(c), false, mutar.toString());
    assert.throws(() => restaurarCalendario(c), RangeError, mutar.toString());
  }
  // Con un desfase que existe (catorce horas, Kiritimati) sí entra: lo que
  // tumba los de arriba es el día entero.
  const posible = JSON.parse(JSON.stringify(crear()));
  desplazar(posible, 1, 50400);
  assert.equal(calendarioValido(posible), true);
});

test('una fecha guardada vale si existe, y un calendario, si también se sabe escribir el día en que caduca', () => {
  for (const fecha of ['2020-02-29', '0001-01-01', '9998-12-31']) assert.equal(esFecha(fecha), true, fecha);
  for (const fecha of ['2020-02-30', '2020-99-99', '9999-01-01', '2020-2-9', '', null, 20200229]) assert.equal(esFecha(fecha), false, String(fecha));
  // Los 180 días de publicación llevan el segundo al año 9999.
  assert.deepEqual(['9998-05-31', '9998-06-07'].map(fecha => calendarioValido(crear(fecha))), [true, false]);
});

test('una hora local se resuelve en la zona del comicio, y la que no existe o se repite se rechaza', () => {
  assert.equal(instanteEnZona('Europe/Madrid', '2030-03-03', '09:14:30'), Date.parse('2030-03-03T08:14:30Z'));
  assert.equal(instanteEnZona('Europe/Madrid', '2030-07-03', '09:14:30'), Date.parse('2030-07-03T07:14:30Z'));
  assert.equal(instanteEnZona('Pacific/Kiritimati', '2030-03-04', '02:30:00'), Date.parse('2030-03-03T12:30:00Z'));
  // Las 02:30 del último domingo de marzo no existen en Madrid; las de octubre
  // se viven dos veces. Ninguna de las dos se desplaza sin decirlo.
  assert.throws(() => instanteEnZona('Europe/Madrid', '2030-03-31', '02:30:00'), RangeError);
  assert.throws(() => instanteEnZona('Europe/Madrid', '2030-10-27', '02:30:00'), RangeError);
  // Cada campo, en su frontera: las 24, el minuto 60 y el segundo 60.
  for (const hora of ['9:14:30', '24:00:00', '12:60:00', '12:00:60', '12:00:61', '12:00', 1200, undefined]) {
    assert.throws(() => instanteEnZona('UTC', '2030-03-03', hora), RangeError, String(hora));
  }
  assert.throws(() => instanteEnZona('+01:00', '2030-03-03', '12:00:00'), RangeError);
  assert.throws(() => instanteEnZona('UTC', '2030-02-30', '12:00:00'), RangeError);
});

test('la fecha de un instante es la de su zona, no la del proceso', () => {
  const ahora = Date.parse('2030-03-03T12:30:00Z');
  assert.equal(fechaEnZona('Pacific/Kiritimati', ahora), '2030-03-04');
  assert.equal(fechaEnZona('Pacific/Midway', ahora), '2030-03-03');
  assert.equal(fechaEnZona('Europe/Madrid', Date.parse('2030-03-03T23:30:00Z')), '2030-03-04');
  assert.throws(() => fechaEnZona('UTC', NaN), RangeError);
  assert.throws(() => fechaEnZona('Inventada/Zona', ahora), RangeError);
});

// Construir el formateador de una zona es lento y la siembra pide cientos de
// horas al arrancar: se guarda uno por zona. Ninguna otra prueba del fichero usa
// esta zona, para que el primero se construya aquí y se pueda contar.
test('una zona se lee con un solo formateador, por muchas horas que se pregunten', () => {
  const Original = Intl.DateTimeFormat;
  let construidos = 0;
  Intl.DateTimeFormat = new Proxy(Original, {
    construct: (clase, argumentos, nueva) => { construidos++; return Reflect.construct(clase, argumentos, nueva); }
  });
  try {
    for (let dia = 1; dia <= 28; dia++) {
      for (const hora of ['09:00:00', '12:00:00', '18:30:00']) {
        instanteEnZona('Atlantic/Azores', `2030-06-${String(dia).padStart(2, '0')}`, hora);
      }
    }
    assert.equal(fechaEnZona('Atlantic/Azores', Date.parse('2030-06-15T00:30:00Z')), '2030-06-15');
    assert.equal(instanteEnZona('Atlantic/Azores', '2030-06-15', '12:00:00'), Date.parse('2030-06-15T12:00:00Z'));
  } finally {
    Intl.DateTimeFormat = Original;
  }
  assert.equal(construidos, 1);
});

// El instante va dicho: suelto tras la hora, «12:00, 2026-04-12T10:00:00.000Z»
// se leería como una errata, y quien no sabe qué es la «Z» no sabría de qué
// zona es.
test('el acta del compromiso dice las fechas anunciadas y el cierre como instante en UTC', () => {
  assert.equal(actaDelCalendario(crear('2026-03-15')), 'Fija el calendario: cuatro semanas desde el 15/03/2026 a las 12:00 '
    + '(Europe/Madrid); la votación cierra el 12/04/2026 a las 12:00, en UTC 2026-04-12T10:00:00.000Z');
});

// Quien descarga el registro lee del acta cuándo se abría el Registro: lo que
// se firmó al nacer el comicio ha de ser anterior (`cotejarLaSemilla`).
test('el acta del calendario se lee de su prosa: el inicio que fija, en su zona', () => {
  for (const [fecha, huso] of [['2026-03-15', 'Europe/Madrid'], ['2026-03-29', 'Europe/Madrid'], ['2030-03-03', 'America/New_York'],
    ['2030-03-06', 'UTC'], ['2030-03-07', 'Asia/Kolkata']]) {
    const c = crear(fecha, huso, new Date(fecha + 'T12:00:00Z').getUTCDay());
    assert.deepEqual(leerActaDelCalendario(actaDelCalendario(c)), { inicio: Date.parse(c.limites[0]) }, `${fecha} en ${huso}`);
  }
  assert.equal(leerActaDelCalendario('Fija el calendario'), null, 'otra frase no se lee');
  const sinZona = leerActaDelCalendario('Fija el calendario: cuatro semanas desde el 15/03/2026 a las 12:00 (Marte/Olimpo); '
    + 'la votación cierra el 12/04/2026 a las 12:00, en UTC 2026-04-12T10:00:00.000Z');
  assert.ok(Number.isNaN(sinZona.inicio), 'con una zona que no existe, el inicio no se sabe');
});

test('la hora local de un instante es la de su zona, con su cambio de hora', () => {
  // Un cierre a las 12:00 de Madrid en octubre, y días de 24 horas después: con
  // el cambio de hora por medio, la misma hora UTC es otra en Madrid.
  const cierre = Date.parse('2026-10-15T10:00:00Z');
  assert.equal(horaEnZona('Europe/Madrid', cierre), '12:00');
  assert.equal(horaEnZona('Europe/Madrid', cierre + 30 * DIA_MS), '11:00');
  assert.equal(horaEnZona('Europe/Madrid', cierre + 180 * DIA_MS), '12:00');
  assert.equal(horaEnZona('UTC', cierre), '10:00');
  assert.equal(horaEnZona('Asia/Kolkata', cierre), '15:30');
  assert.throws(() => horaEnZona('+02:00', cierre), RangeError);
});

// Los documentos dejan de publicarse a los 180 días naturales del cierre, a
// las 12:00 de la zona del comicio, como cada frontera: con jornadas de 24
// horas, un cambio de hora por medio los dejaría a las 11:00 o a las 13:00.
test('el olvido programado cae a las 12:00 del día 180, también con un cambio de hora por medio', () => {
  const olvido = (fecha, huso) => {
    const c = crear(fecha, huso, new Date(fecha + 'T12:00:00Z').getUTCDay());
    const instante = instanteDelOlvidoDe(c);
    return { cierre: fechaDelLimite(c, 'finVotacion'), dia: fechaEnZona(huso, instante), hora: horaEnZona(huso, instante),
      jornadas: (instante - Date.parse(c.limites[4])) / DIA_MS };
  };
  // Cierra en invierno y olvida en verano: 179 jornadas y 23 horas.
  const enero = olvido('2026-12-20', 'Europe/Madrid');
  assert.deepEqual([enero.cierre, enero.dia, enero.hora], ['2027-01-17', '2027-07-16', '12:00']);
  assert.equal(enero.jornadas, 180 - 1 / 24);
  // Y al revés: 180 jornadas y una hora.
  const julio = olvido('2027-06-06', 'Europe/Madrid');
  assert.deepEqual([julio.cierre, julio.dia, julio.hora], ['2027-07-04', '2027-12-31', '12:00']);
  assert.equal(julio.jornadas, 180 + 1 / 24);
  // Sin cambio de hora, son las 180 jornadas justas.
  const utc = olvido('2027-06-06', 'UTC');
  assert.deepEqual([utc.dia, utc.hora, utc.jornadas], ['2027-12-31', '12:00', 180]);
  // El día 180 que la zona se salta (Apia, 30/12/2011) cuenta jornadas de 24
  // horas, sin dar error: el olvido llega igual.
  const apia = olvido('2011-06-05', 'Pacific/Apia');
  assert.deepEqual([apia.cierre, apia.jornadas], ['2011-07-03', 180]);
  assert.deepEqual([apia.dia, apia.hora], ['2011-12-31', '13:00']);
});

// «Clasificación, desde el jue, 15/10», leído en mayo, parecería del octubre
// que viene: una fecha corta de otro año lleva el suyo.
test('una fecha corta lleva su año solo si no es el de hoy', () => {
  assert.equal(fechaCorta('2026-10-15', '2026-10-19'), '15/10');
  assert.equal(fechaCorta('2026-10-15', '2027-05-14'), '15/10/2026');
  assert.equal(fechaCorta('2027-01-13', '2026-12-20'), '13/01/2027');
  assert.equal(fechaCorta('2026-10-15'), '15/10');
});

test('una fecha corta con su día se escribe como la chapa de la barra, en cualquier huso', () => {
  assert.equal(diaDeLaSemana('2026-10-14'), 'mié');
  assert.equal(fechaCortaConDia('2026-10-14', '2026-10-19'), 'mié, 14/10');
  assert.equal(fechaCortaConDia('2027-01-13', '2026-12-20'), 'mié, 13/01/2027');
  // Con su propia tabla de días, da lo mismo que `Intl`, un año entero.
  const chapa = new Intl.DateTimeFormat('es-ES', { weekday: 'short', day: '2-digit', month: '2-digit', timeZone: 'UTC' });
  for (let t = Date.UTC(2026, 0, 1, 12); t < Date.UTC(2027, 0, 1); t += DIA_MS) {
    const iso = new Date(t).toISOString().slice(0, 10);
    assert.equal(fechaCortaConDia(iso, iso), chapa.format(t));
  }
  // Es una fecha sin hora: un huso a cada lado de la línea de cambio de fecha
  // no la lleva a la víspera ni al día siguiente.
  const original = process.env.TZ;
  try {
    for (const huso of ['Pacific/Kiritimati', 'Pacific/Midway']) {
      process.env.TZ = huso;
      assert.equal(fechaCortaConDia('2026-10-14'), 'mié, 14/10');
    }
  } finally {
    if (original === undefined) delete process.env.TZ; else process.env.TZ = original;
  }
});

// En la prosa, la zona va con su nombre corriente: el identificador queda
// para lo que se reproduce en otro sitio. Las zonas sin lugar, que `Intl`
// admite aunque no salgan entre las sugerencias, no se leen como una ciudad:
// la de desfase fijo, por su desfase con el signo cierto (el de `Etc/GMT` va al
// revés), y las demás, tal cual.
test('la zona del comicio, con su nombre corriente', () => {
  for (const [dicha, ...zonas] of [['de Madrid', 'Europe/Madrid'], ['de Buenos Aires', 'America/Argentina/Buenos_Aires'],
    // Los lugares que el identificador escribe de otro modo, en español, con el
    // tramo que dé cada navegador; los que no están en la lista, como los escribe.
    ['de Canarias', 'Atlantic/Canary'], ['de Ciudad de México', 'America/Mexico_City'], ['de Córdoba', 'America/Cordoba', 'America/Argentina/Cordoba'],
    ['de Isla de Pascua', 'Pacific/Easter'], ['de Londres', 'Europe/London'], ['de Nueva York', 'America/New_York'], ['de Helsinki', 'Europe/Helsinki'],
    ['UTC', 'UTC', 'Etc/UTC', 'Etc/GMT', 'GMT', 'Etc/GMT+0'], ['UTC−3', 'Etc/GMT+3'], ['UTC+14', 'Etc/GMT-14'], ['EST5EDT', 'EST5EDT'], ['CET', 'CET']]) {
    for (const zona of zonas) assert.equal(horaDeLaZona(zona), 'hora ' + dicha, zona);
  }
  // `Intl` admite la de desfase fijo, y su signo es el contrario del de UTC.
  assert.equal(horaEnZona('Etc/GMT+3', Date.parse('2026-10-14T12:00:00Z')), '09:00');
});

test('la nota de las tablas dice cuánto separa la hora UTC de la del comicio, y las dos si cruza un cambio de hora', () => {
  for (const [fecha, huso, nota] of [
    // Madrid en invierno, una hora por delante de UTC; en verano, dos.
    ['2026-11-29', 'Europe/Madrid', 'una menos que la del comicio'],
    ['2026-06-07', 'Europe/Madrid', 'dos menos que la del comicio'],
    // El cambio de marzo de 2030, el domingo 31: el primer día con dos horas.
    ['2030-03-03', 'Europe/Madrid', 'una menos que la del comicio hasta el 31/03/2030, y dos menos desde entonces'],
    // Al oeste de UTC, más; con media hora, en horas y minutos; en UTC, la misma.
    ['2026-12-06', 'America/Mexico_City', 'seis más que la del comicio'],
    ['2026-12-06', 'Asia/Kolkata', 'cinco horas y treinta minutos menos que la del comicio'],
    ['2026-12-06', 'UTC', 'la misma que la del comicio'],
    // Londres pasa de UTC a una hora por delante a finales de marzo.
    ['2027-03-07', 'Europe/London', 'la misma que la del comicio hasta el 28/03/2027, y una menos desde entonces']
  ]) assert.equal(diferenciaConUTC(crear(fecha, huso)), nota, `${fecha} en ${huso}`);
});

// El registro lleva las actas de la casa desde su despliegue, y no cabe en el
// calendario del comicio: su nota se mide en las horas de sus actas, con todos
// los cambios de hora que crucen. Un comicio de abril de 2027, en Madrid, con
// el registro de una casa desplegada en noviembre de 2026: el calendario solo
// ve el verano, y las actas, el invierno de antes.
test('la nota del registro se mide en las horas de sus actas, que pueden cruzar cambios de hora que el comicio no cruza', () => {
  const abril = crear('2027-04-04');
  const horas = ['2026-11-14T08:00:00Z', '2026-12-01T10:30:15Z', '2027-03-27T23:59:59Z', '2027-04-04T10:00:00Z'].map(Date.parse);
  assert.equal(diferenciaConUTC(abril), 'dos menos que la del comicio');
  assert.equal(diferenciaEnLasHoras(abril.huso, horas),
    'una menos que la del comicio hasta el 28/03/2027, y dos menos desde entonces');
  assert.equal(horasEnUTC(abril, horas), ' Horas en UTC: una menos que la del comicio hasta el 28/03/2027, y dos menos desde entonces.');
  // En cualquier orden, y con las dos actas del cambio a un segundo: la de las
  // 00:59:59 UTC aún es de invierno; la de la 01:00:00, ya de verano.
  assert.equal(diferenciaEnLasHoras('Europe/Madrid', [Date.parse('2027-03-28T01:00:00Z'), Date.parse('2027-03-28T00:59:59Z')]),
    'una menos que la del comicio hasta el 28/03/2027, y dos menos desde entonces');
  // Con dos cambios, cada diferencia hasta el día del siguiente.
  assert.equal(diferenciaEnLasHoras('Europe/Madrid', ['2026-10-01T10:00:00Z', '2026-12-01T10:00:00Z', '2027-04-01T10:00:00Z'].map(Date.parse)),
    'dos menos que la del comicio hasta el 25/10/2026, una menos hasta el 28/03/2027, y dos menos desde entonces');
  assert.equal(diferenciaEnLasHoras('Europe/London', ['2026-10-01T10:00:00Z', '2026-12-01T10:00:00Z', '2027-04-01T10:00:00Z'].map(Date.parse)),
    'una menos que la del comicio hasta el 25/10/2026, la misma hasta el 28/03/2027, y una menos desde entonces');
  // Sin cambio entre sus actas, una sola, aunque el calendario cruce uno; y sin
  // actas, la del calendario.
  const marzo = crear('2030-03-03');
  assert.equal(diferenciaEnLasHoras(marzo.huso, [Date.parse('2030-04-01T10:00:00Z')]), 'dos menos que la del comicio');
  assert.equal(horasEnUTC(marzo, []), ` Horas en UTC: ${diferenciaConUTC(marzo)}.`);
  assert.equal(horasEnUTC(null, horas), '');
});
