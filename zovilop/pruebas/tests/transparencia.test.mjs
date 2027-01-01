import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
// Lo que la sala de Transparencia da por bueno: las reglas que recuenta con los
// documentos publicados (`ComprobacionesPublicadas`), que leen el sello de cada
// uno y la cabecera de la sala. Los documentos los sirve la fachada de verdad, y
// cada caso cambia lo que guarda como podría hacerlo quien lo guarda: con cada
// cadena y cada huella que sale de ello rehechas. La lectura de cada documento
// se prueba aparte (`libro-publicado`, `lista-publicada`…).
import { hojaDeLaFila, sha256 } from '../../src/services/nucleo.ts';
import { filaFueraDelSorteo } from '../../src/components/transparencia/sorteo-publicado.ts';
import { angularFingido, cargar, cargarLaFachada, diasHastaElCierre, susModulos } from './arnes.mjs';

const COMPROBACIONES = 'src/components/transparencia/comprobaciones.ts';
const { fachada } = await cargarLaFachada(), modulos = await susModulos(COMPROBACIONES);
const comprobaciones = (s) => new (cargar(COMPROBACIONES, (nombre) => nombre === '@angular/core' ? angularFingido({ inject: () => s })
  : nombre.endsWith('/polivoz.service') ? {} : modulos.get(nombre)).ComprobacionesPublicadas)();

// La sala de un comicio, como la lee la Gestora de su casa: su dispositivo no
// guardó nada de él, y con lo que guardó el de otra persona fallarían además sus
// reglas. Y lo que falla en su cabecera, por documento, sin el número de la fila
// que no sale del sorteo.
const sala = (s, id) => {
  assert.equal(s.entrarConRol('Gestor', id), true);
  return comprobaciones(s);
};
const fallan = (c) => Object.fromEntries(c.veredicto().fallan.map((d) => [d.rotulo, d.dicho.replace(/la fila \d+/, 'una fila')]));

// ---- Tras el cierre ----
//
// El comicio sembrado que vota, ya concluido. Lo que guarda vuelve a como estaba
// antes de cada caso.
const { s } = fachada();
const ID = s.comicioEnFase('Votación');
s.entrarConRol('Anfitrión', ID);
s.viajarDias(diasHastaElCierre(s));
s.alDia();
const COMO_ESTABA = [s._comicios(), s._casas(), s._sesion()];
beforeEach(() => [s._comicios, s._casas, s._sesion].forEach((donde, i) => donde.set(COMO_ESTABA[i])));
const enComicio = (cambio) => s.enComicio(ID, (c) => ({ ...c, ...cambio(c) }));

// Los participantes de un comicio que han votado, de menos votos a más: con
// pocos anulados, sus sentidos posibles también son pocos.
const votantes = (s, id) => {
  const votos = s.comicio(id).libro.filter((f) => f.tipo === 'voto').map((f) => f.votante), cuentas = s.cuentasDe(s.casaDelComicio(id));
  const cuantos = (n) => votos.filter((v) => v === n).length;
  return [...new Set(votos)].filter((n) => cuentas[n].rol === 'Participante').sort((a, b) => cuantos(a) - cuantos(b));
};

// Lo que se puede cambiar tras el cierre, y quién lo hace.
const [votante] = votantes(s, ID);
const olvidar = (nombre = votante) => {
  s._sesion.set({ ...COMO_ESTABA[2], nombre, puesto: 'Participante' });
  assert.equal(s.ejercerElOlvido(), 'ok');
};
const ultimoVotoDelReves = () => enComicio(({ libro }) => {
  const voto = libro.findLast((f) => f.tipo === 'voto'), { contendientes } = libro.find((f) => f.n === voto.duelo);
  return { libro: libro.map((f) => f === voto ? { ...f, gana: contendientes.find((x) => x !== voto.gana) } : f) };
});
const deOtroFirmante = () => enComicio(({ contribuciones }) => {
  const firman = contribuciones.map((p) => p.firmante), firmante = s.censoDe(ID).find((u) => !firman.includes(u.nombre)).nombre;
  return { contribuciones: contribuciones.map((p, i) => i ? p : { ...p, firmante }) };
});
const otroVinculo = () => enComicio(({ congelacion }) => ({ congelacion: { ...congelacion,
  censo: congelacion.censo.map((f, i) => i ? f : { ...f, vinculo: 'Otro' }) } }));
// El número de alguien que ni firmó ni votó, tras el último: ningún otro
// documento lo cita.
const otroNumero = () => enComicio(({ congelacion, contribuciones, libro }) => {
  const { id } = s.censoDe(ID).find(({ nombre }) => nombre !== 'Identidad olvidada' && !contribuciones.some((p) => p.firmante === nombre) && !libro.some((f) => f.votante === nombre));
  return { congelacion: { ...congelacion, censo: congelacion.censo.map((f) => f.fila === id ? { ...f, numero: congelacion.censo.length + 1 } : f) } };
});
const nombreTachado = () => enComicio(({ cierre }) => ({ cierre: { ...cierre, nombreTachado: true } }));
const otroNombre = () => {
  s.entrarConRol('Anfitrión', ID);
  assert.equal(s.renombrarComicio('Otra asamblea'), 'ok');
};

test('sin tocar nada, los cinco documentos cuadran, cada uno igual que se publicó', () => {
  const c = sala(s, ID);
  assert.deepEqual(fallan(c), {});
  for (const reglas of [c.delCenso(), c.deLaLista().reglas, c.delLibro().reglas, c.deReferentes().reglas]) assert.equal(reglas[0].regla, 'Igual que se publicó');
});

test('las tablas leen su archivo, y sus filas son las que da el servicio, también tras un olvido', () => {
  const sonIguales = (c) => {
    assert.equal(JSON.stringify(c.censo()), JSON.stringify(s.participantes().map(({ fila, ...persona }) => persona)));
    assert.equal(JSON.stringify(c.actas().map(({ n, actor, accion, materia }) => [String(n), actor, accion, materia])),
      JSON.stringify(s.registro().map(({ id, actor, accion, materia }) => [id, actor, accion, materia])));
  };
  sonIguales(sala(s, ID));
  olvidar();
  sonIguales(sala(s, ID));
});

// El sello del cierre, puesto de forma que cuente las primeras actas o, sin
// decir cuántas, todas, también las de después.
const elSelloCuenta = (cuantas) => () => enComicio(({ cierre }) => {
  const actas = s.actasDe(ID).slice(0, cuantas);
  return { cierre: { ...cierre, huellas: { ...cierre.huellas, registro: { actas: actas.length, eslabon: actas.at(-1).eslabon } } } };
});

// Cada caso, con lo que ha de fallar y nada más. Un cambio de nombre no tapa
// otro cambio, ni un olvido anterior explica uno de después del cierre.
const SIN_EXPLICACION = 'cambió sin explicación';
for (const [que, cambios, esperado] of [
  ['el último voto, del revés', [ultimoVotoDelReves], { Comparaciones: SIN_EXPLICACION, Referentes: SIN_EXPLICACION }],
  ['el último voto, del revés, y otro nombre del comicio', [ultimoVotoDelReves, otroNombre], { Comparaciones: SIN_EXPLICACION, Referentes: SIN_EXPLICACION }],
  ['el último voto, del revés, y un nombre que el sello da por tachado, sin ningún olvido', [ultimoVotoDelReves, nombreTachado],
    { Comparaciones: SIN_EXPLICACION, Referentes: SIN_EXPLICACION }],
  ['lo mismo, con el olvido de alguien de fuera, que no tachó ninguno', [() => olvidar(alguien(s, ID, 'PENDIENTE')), ultimoVotoDelReves, nombreTachado],
    { Comparaciones: SIN_EXPLICACION, Referentes: SIN_EXPLICACION }],
  ['la firma de una contribución', [deOtroFirmante], { Contribuciones: `${SIN_EXPLICACION} y 1 texto cambiado o con otra firma`,
    Comparaciones: 'una fila no sale del sorteo' }],
  ['el vínculo de una persona', [otroVinculo], { Participantes: `${SIN_EXPLICACION} y el censo no es el del registro` }],
  ['el número de una persona, tras un olvido', [olvidar, otroNumero], { Participantes: SIN_EXPLICACION }],
  ['el sello del cierre, con menos actas que el de la apertura', [elSelloCuenta(1)],
    { Comparaciones: `${SIN_EXPLICACION} y el registro que cita no es el publicado`, 'Registro administrativo': 'cambió tras cerrarse la votación' }],
  ['lo que tacha un olvido que el cierre ya contaba', [olvidar, elSelloCuenta()],
    { Contribuciones: SIN_EXPLICACION, Comparaciones: 'el registro que cita no es el publicado', Referentes: SIN_EXPLICACION,
      'Registro administrativo': 'cambió tras cerrarse la votación' }]
]) {
  test(`cambiado tras el cierre, ${que}: la cabecera dice en qué documento`, () => {
    for (const cambia of cambios) cambia();
    assert.deepEqual(fallan(sala(s, ID)), esperado);
  });
}

test('lo que consta explica el cambio: otro nombre, que deja rehacer el libro de entonces, o un olvido posterior al cierre', () => {
  otroNombre();
  let c = sala(s, ID);
  assert.deepEqual(fallan(c), {});
  assert.deepEqual([c.delLibro().reglas[0].regla, c.soloNombresEnElLibro(), c.cambiosDelLibro().length], ['Cambió, y consta por qué', true, 1]);
  olvidar();
  c = sala(s, ID);
  assert.deepEqual(fallan(c), {});
  assert.deepEqual([c.soloNombresEnElLibro(), c.cambiosDelLibro().length], [false, 2], 'el nombre y las filas anuladas');
  assert.equal(c.fueraDelSorteo(), 0, 'el sorteo sale con alguno de los sentidos de cada voto anulado');
  const antes = Object.assign(sala(s, ID), { olvidos: () => c.olvidos().map((o) => ({ ...o, fila: o.fila - 1 })) });
  assert.deepEqual([...antes.delLibro().reglas.filter((r) => !r.cumple).map((r) => r.falla)], ['1 olvido fuera de su sitio'],
    'su acta no puede decir una fila anterior: la siguiente lleva una hora de antes');
  assert.deepEqual(['participantes', 'contribuciones', 'referentes'].map((d) => s.sellado(d).alterado && c.porQueCambio(d)), ['olvido', 'olvido', 'olvido']);
});

test('quien mira se busca en el censo publicado, aunque el servicio niegue su número, y un censo sin una columna no rompe la sala', (t) => {
  // Lo que vio quien votó, menos su última fila.
  const numero = String(s.numeroEnElCenso({ nombre: votante })), suyas = sala(s, ID).libroLeido().filas.filter((f) => f.votante === numero);
  s._sesion.set({ ...COMO_ESTABA[2], nombre: votante, puesto: 'Participante' });
  s.aparte.justificantes.set([{ de: votante, comicio: ID, previas: 0, filas: suyas.slice(0, -1).map((f) => ({ fila: f.id, accion: f.celdas[2], eslabon: f.eslabon })) }]);
  t.after(() => s.aparte.justificantes.set([]));
  t.mock.method(s, 'numeroEnElCenso', () => 0);
  assert.deepEqual(fallan(comprobaciones(s)), { Comparaciones: '1 fila tuya que no viste' });
  const sellado = s.sellado.bind(s), sinVinculo = (csv) => csv.replace(/,"[^"]*"$/gm, '');
  t.mock.method(s, 'sellado', (d) => d === 'participantes' ? { ...sellado(d), csv: sinVinculo(sellado(d).csv) } : sellado(d));
  assert.match(fallan(comprobaciones(s)).Participantes, /^el censo no es el del registro y \d+ números que no salen del barajado$/);
});

test('un texto cambiado con su hoja y la huella de la congelación lo delata la que cita el libro, y otro censo, también', () => {
  const libro = sala(s, ID).libroLeido(), texto = 'Que la Junta lo decida sola, sin votar.';
  enComicio(({ contribuciones: [una, ...resto] }) => ({ contribuciones: [{ ...una, texto, hoja: hojaDeLaFila(una.sal, [una.firmante, texto]) }, ...resto] }));
  const { huella } = sala(s, ID).deLaLista();
  enComicio(({ congelacion }) => ({ congelacion: { ...congelacion, huellas: { ...congelacion.huellas, lista: huella } } }));
  assert.equal(sala(s, ID).deLaLista().cuadra, true, 'con otro libro, que cite la nueva, cuadraría');
  assert.equal(Object.assign(sala(s, ID), { libroLeido: () => libro }).deLaLista().cuadra, false);
  const [regla] = Object.assign(sala(s, ID), { libroLeido: () => ({ ...libro, censo: 'f'.repeat(64) }) }).delCenso();
  assert.deepEqual([regla.falla, regla.cumple], ['El libro cita otra huella del censo', false]);
});

test('si un olvido deja demasiados sentidos que probar, la cabecera dice que falta rehacer el sorteo', () => {
  olvidar(votantes(s, ID).at(-1));
  const c = sala(s, ID), { cuadra, sorteoSinDecidir, corto, titular } = c.veredicto();
  assert.deepEqual([c.fueraDelSorteo(), cuadra, sorteoSinDecidir, corto], [null, true, true, 'Falta rehacer el sorteo, con el verificador.']);
  assert.match(titular, /^Los cinco documentos cumplen las \d+ reglas .*, pero falta rehacer el sorteo: /);
  otroVinculo();
  assert.match(sala(s, ID).veredicto().titular, /^Falla 1 de las \d+ reglas recontadas, con el sorteo sin rehacer:$/);
});

// ---- Antes de publicarse ----
//
// Lo que se cambia antes de que salga cada documento va ya en su huella: solo lo
// delatan los demás. En un comicio que aún no ha llegado ahí, el cambio y, tras
// él, el cierre.
const desdeElPrincipio = (fase, cambia) => {
  const { s } = fachada(), id = s.comicioEnFase(fase);
  s.entrarConRol('Anfitrión', id);
  cambia(s, id);
  s.viajarDias(diasHastaElCierre(s));
  s.alDia();
  return sala(s, id);
};
// Alguien de la casa con su alta en ese estado y sin firmar en el comicio.
const alguien = (s, id, estado) => Object.entries(s.cuentasDe(s.casaDelComicio(id))).find(([nombre, cuenta]) => cuenta.rol === 'Participante'
  && cuenta.estado === estado && !s.comicio(id).contribuciones.some((p) => p.firmante === nombre))[0];

test('una persona quitada del censo o añadida a él la delata el registro, y la sala dice quién es, también si después ejerce el olvido', () => {
  let quien;
  // Lo que falla, con su nombre y, tras su olvido, por el acta en que lo
  // ejerció.
  const delata = (c, dice) => {
    const s = c.servicio, id = s.comicioActivo(), falla = { Participantes: 'el censo no es el del registro' };
    assert.deepEqual([fallan(c), ...c.descuadresDelCenso()], [falla, `${dice}: ${quien}.`]);
    s._sesion.set({ ...s._sesion(), nombre: quien, puesto: 'Participante' });
    assert.equal(s.ejercerElOlvido(), 'ok');
    const despues = sala(s, id);
    assert.deepEqual([fallan(despues), ...despues.descuadresDelCenso()], [falla, `${dice}: quien se fue con el olvido del acta ${s.actasDe(id).length}.`]);
  };
  const sinElla = desdeElPrincipio('Publicación', (s, id) => {
    quien = alguien(s, id, 'VERIFICADA');
    s.enComicio(id, (c) => ({ ...c, ambito: { ...c.ambito, excluidos: [quien] } }));
  });
  delata(sinElla, 'Con la cuenta cotejada entonces y dentro del ámbito, pero sin su fila');
  const deMas = desdeElPrincipio('Publicación', (s, id) => {
    quien = alguien(s, id, 'PENDIENTE');
    s.enCasa(s.casaDelComicio(id), (c) => ({ ...c, miembros: c.miembros.map((m) => m.nombre !== quien ? m
      : { ...m, vinculo: 'Coro', alta: { estado: 'VERIFICADA', cotejadaPor: 'Rosa Iglesias', activada: Date.now() } }) }));
  });
  delata(deMas, 'Sin la cuenta cotejada al abrirse la Votación, o fuera del ámbito del comicio');
});

test('mientras se vota, el sello de la apertura no puede contar un acta de después: con él se rehace el censo', () => {
  const { s } = fachada(), id = s.comicioEnFase('Votación');
  s.entrarConRol('Gestor', id);
  const { corto, titular } = sala(s, id).veredicto();
  assert.match(`${corto} ${titular}`, /^Lo publicado cuadra\. El censo, la lista congelada y el registro administrativo cuadran: cumplen las \d+ reglas /, 'sin dar por publicadas las contribuciones');
  assert.deepEqual(fallan(sala(s, id)), {});
  assert.equal(s.cotejarVinculo(alguien(s, id, 'PENDIENTE'), 'Coro'), 'ok');
  const actas = s.actasDe(id), registro = { actas: actas.length, eslabon: actas.at(-1).eslabon };
  s.enComicio(id, (c) => ({ ...c, congelacion: { ...c.congelacion, huellas: { ...c.congelacion.huellas, registro } } }));
  assert.deepEqual(fallan(sala(s, id)), { 'Registro administrativo': 'cambió tras abrirse la Votación' });
});

test('ni un número puesto a dedo: el de cada contribución y el de cada persona salen de su barajado', () => {
  // Los dos primeros, cambiados entre sí en la congelación, con la huella del
  // censo que queda, como si se hubiera publicado así.
  const cambia = (numeros) => Object.fromEntries(Object.entries(numeros).map(([de, n]) => [de, n === 1 ? 2 : n === 2 ? 1 : n]));
  const c = desdeElPrincipio('Votación', (s, id) => {
    const congela = (cambio) => s.enComicio(id, (c) => ({ ...c, congelacion: { ...c.congelacion, ...cambio(c.congelacion) } }));
    congela(({ contribuciones, censo }) => ({ contribuciones: cambia(contribuciones), censo: censo.map((f) => ({ ...f, numero: cambia({ n: f.numero }).n })) }));
    congela(({ huellas }) => ({ huellas: { ...huellas, censo: sha256(s.sellado('participantes').csv) } }));
  });
  const NUMEROS = '2 números que no salen del barajado';
  assert.deepEqual(fallan(c), { Participantes: NUMEROS, Contribuciones: NUMEROS, Comparaciones: 'una fila no sale del sorteo' });
});

test('un sorteo amañado mientras se vota solo lo delata rehacerlo', () => {
  // La pareja, del otro lado: ni la huella, ni la cadena, ni el recuento cambian.
  const c = desdeElPrincipio('Votación', (s, id) => s.enComicio(id, (c) => {
    const cual = c.libro.findIndex((f, i) => i > c.libro.length / 2 && f.tipo === 'emparejamiento');
    return { ...c, libro: c.libro.map((f, i) => i === cual ? { ...f, contendientes: [f.contendientes[1], f.contendientes[0]] } : f) };
  }));
  assert.deepEqual(fallan(c), { Comparaciones: 'una fila no sale del sorteo' });
  c.sinSorteo.set(true);
  assert.deepEqual([fallan(c), c.fueraDelSorteo()], [{}, undefined], 'y mientras la sala no lo ha rehecho, no lo da por bueno: no lo dice');
});

test('tras un olvido en plena Votación, lo que se sirve ya no cuenta sus votos ni su contribución', () => {
  const c = desdeElPrincipio('Votación', (s, id) => {
    const sesion = s._sesion(), firman = s.comicio(id).contribuciones.map((p) => p.firmante);
    const como = (nombre) => s._sesion.set({ ...sesion, nombre, puesto: 'Participante' });
    const seVa = votantes(s, id).find((n) => firman.includes(n));
    como(seVa);
    assert.equal(s.ejercerElOlvido(), 'ok');
    // Y votan los demás, cada uno con su espera cumplida: tres bloques. Empieza
    // alguien a quien le tocaría otro duelo si los votos anulados aún pesaran.
    let votos = 0;
    for (const nombre of votantes(s, id).reverse()) {
      if (votos === 24) break;
      como(nombre);
      const par = s.proponerComparacion();
      if (!par) continue;
      s.enComicio(id, (c) => ({ ...c, libro: c.libro.map((f, i) => i < c.libro.length - 1 ? f : { ...f, escrita: f.escrita - 31_000 }) }));
      if (s.votar(par[0].id, par[1].id) === 'ok') votos++;
    }
    assert.equal(votos, 24);
  });
  assert.deepEqual([fallan(c), c.fueraDelSorteo()], [{}, 0]);
});

test('una semilla que no es la que se fijó al convocar, o que nada lo prueba, no pasa por buena', () => {
  const { Comparaciones: otra } = fallan(desdeElPrincipio('Votación', (s, id) => s.enComicio(id, (c) => ({ ...c, semilla: 'a'.repeat(64) }))));
  assert.equal(otra, 'la semilla no es la que se fijó al convocar y una fila no sale del sorteo');
  // El acta que la compromete, firmada por una persona: pudo añadirla después.
  const { Comparaciones: sinPrueba } = fallan(desdeElPrincipio('Publicación', (s, id) => s.enCasa(s.casaDelComicio(id), (c) => ({ ...c,
    registro: c.registro.map((a) => a.tipo === 'semilla' && a.comicio === id ? { ...a, firma: 'Rosa Iglesias' } : a) }))));
  assert.equal(sinPrueba, 'nada prueba que la semilla se fijara al convocar');
});

test('cada regla del libro dice que no cuando toca, y cuánto', () => {
  // El libro de verdad con filas de más, sin encadenar y a un segundo una de
  // otra, con su primer voto tocado o con otra cabecera.
  const c = sala(s, ID), libro = c.libroLeido(), { filas } = libro, ultima = filas.at(-1).instante;
  const duelo = (...contendientes) => ({ tipo: 'emparejamiento', contendientes }), gana = (cual) => ({ tipo: 'voto', gana: cual });
  const con = (...mas) => ({ filas: [...filas, ...mas.map(([votante, par, acto, instante = null], k) => ({ ...acto, votante, par, hoja: '', eslabon: '', celdas: Array(6).fill(''),
    id: filas.length + k + 1, instante: instante ?? ultima + (k + 1) * 1000 }))] });
  const { votante: yo, contendientes: [una, otra] } = filas[0], voto = filas.findIndex((f) => f.tipo === 'voto');
  const enElVoto = (cambio, celdas) => ({ filas: filas.map((f, k) => k !== voto ? f : { ...f, ...cambio, celdas: f.celdas.map((x, j) => celdas[j] ?? x) }) });
  const votos = (n) => filas.filter((f) => f.tipo === 'voto' && f.votante === n).length, agotado = filas.find((f) => votos(f.votante) === libro.techos[0].techo).votante;
  const { id: propia, firma } = c.lista()[0], fallas = (cambio) => c.revisaElLibro({ ...libro, ...cambio }).reglas.filter((r) => !r.cumple).map((r) => r.falla);
  assert.equal(fallas({}).length, 0);
  for (const [falla, cambio] of [
    ['1 duelo repetido', con([yo, 'a', duelo(otra, una)], [yo, 'a', gana(una)])],
    ['1 duelo en causa propia', con([firma, 'a', duelo(propia, propia === '1' ? '2' : '1')])],
    ['1 voto por encima del techo', con([agotado, 'a', duelo('1', '2')], [agotado, 'a', gana('1')])],
    ['1 duelo servido con el techo agotado', con([agotado, 'a', duelo('1', '2')])],
    ['El libro no dice su techo', { techos: [] }],
    ['1 duelo servido con otro abierto', con([yo, 'a', duelo('3', '4')], [yo, 'b', duelo('5', '6')])],
    ['1 voto sin su duelo', con([yo, 'a', gana(una)])],
    ['1 voto antes de treinta segundos', con([yo, 'a', duelo('7', '8')], [yo, 'a', gana('7')])],
    ['1 fila fuera de la Votación', { votacion: { ...libro.votacion, cierra: ultima } }],
    ['1 duelo servido a treinta segundos o menos del cierre', con([yo, 'a', duelo('7', '8'), libro.votacion.cierra - 10_000])],
    ['El libro no dice su Votación', { votacion: null }],
    ['1 fila firmada fuera del censo', con(['99999', 'a', duelo('1', '2')])],
    ['Los pesos no se rehicieron cuando tocaba', { m: libro.m + 1 }],
    ['2 eslabones rotos', con([yo, 'a', duelo('7', '8')], [yo, 'a', gana('7')])],
    ['1 eslabón roto', enElVoto({ gana: '0' }, { 2: 'Gana 0' })],
    ['1 fila anulada sin su olvido', enElVoto({ tipo: 'anulado' }, { 2: 'Anulado por derecho al olvido', 5: '' })],
    ['El registro que cita no es el publicado', { sellos: { ...libro.sellos, cierre: { ...libro.sellos.cierre, eslabon: 'f'.repeat(64) } } }]
  ]) assert.ok(fallas(cambio).includes(falla), `${falla}: ${fallas(cambio)}`);
});

test('el reparto se rehace fila a fila, y dice la primera que no sale', () => {
  const c = sala(s, ID), { filas, ...libro } = c.libroLeido();
  const con = (r, cambio, olvidos = [], tope) => filaFueraDelSorteo({ ...libro, filas: filas.map((f, i) => i === r ? { ...f, ...cambio(f) } : f) }, c.lista(), olvidos, tope);
  const pareja = filas.findIndex((f, r) => r > filas.length / 2 && f.tipo === 'emparejamiento'), voto = filas.findIndex((f) => f.tipo === 'voto');
  const otra = c.lista().find((p) => p.firma !== filas[pareja].votante && !filas[pareja].contendientes.includes(p.id)).id;
  const delReves = (f) => ({ gana: filas.find((g) => g.par === f.par).contendientes.find((x) => x !== f.gana) });
  assert.equal(con(-1), 0);
  assert.equal(con(pareja, (f) => ({ contendientes: f.contendientes.toReversed() })), pareja + 1, 'del otro lado');
  assert.equal(con(pareja, (f) => ({ contendientes: [f.contendientes[0], otra] })), pareja + 1, 'una pareja escogida');
  assert.ok(con(voto, delReves) > voto + 1, 'lo que sigue a un voto del revés');
  assert.equal(con(voto, () => ({ par: 'otro' })), voto + 1, 'un voto sin su emparejamiento');
  const { votante: seFue } = filas[pareja], primera = filas.findIndex((f) => f.votante === seFue);
  assert.equal(con(-1, null, [{ numero: seFue, fila: primera }]), primera + 1, 'un duelo para quien ya se había ido');
  // El tope cuenta solo lo que se prueba de más, y corta también los sentidos
  // que quedan por probar: los de veinticuatro votos anulados en un bloque, el
  // primero, son dieciséis millones.
  assert.equal(con(-1, null, [], 0), 0, 'sin votos anulados, el tope no cuenta');
  const primeros = filas.filter((f) => f.tipo === 'voto').slice(0, 24).map((f) => f.votante);
  let leidas = 0;
  const anuladas = filas.map((f) => ({ ...f, get tipo() {
    assert.ok(++leidas < 1e6, 'el tope no corta la búsqueda');
    return primeros.includes(f.votante) ? 'anulado' : f.tipo;
  } }));
  assert.equal(filaFueraDelSorteo({ ...libro, m: 24, filas: anuladas }, c.lista(), primeros.map((numero) => ({ numero, fila: filas.length })), 10), null,
    'y con un tope que no alcanza, no lo dice');
});
