// La fachada de verdad (`polivoz.service.ts`), cargada en Node: sin navegador,
// sin documento, sin ventana, sin dirección y sin enrutador.
//
// Las comprobaciones con navegador la conducen entera, y las unitarias de las
// pantallas la sustituyen por un doble. Lo que decide sin un módulo puro (abrir
// y cerrar la sesión, mover el día, guardar, reponer y descartar lo guardado,
// el latido de la medianoche) solo lo vería una comprobación con navegador;
// aquí se prueba en segundos. Se finge lo que pide un inyector (`Injectable`,
// `effect`); las señales son las de Angular, que funcionan en Node, y los
// módulos puros, los de verdad. El almacén se finge en un solo sitio, el que
// lee `sesion.ts`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isSignal } from '@angular/core';
import { cargarLaFachada, conPestana, diasHastaElCierre, nombresConfirmados, pestana } from './arnes.mjs';
// El registro como lo lee Transparencia, del archivo que ofrece descargar.
import { cotejarLaSemilla, cuadraElSello, eslabonesRotos, hojasQueNoSalen, leerRegistro } from '../../src/components/transparencia/registro-publicado.ts';
// Y el libro y la lista, con las actas del olvido de ese registro.
import * as Libro from '../../src/components/transparencia/libro-publicado.ts';
import * as Lista from '../../src/components/transparencia/lista-publicada.ts';

// Los módulos que importa, los de verdad.
const { modulos: MODULOS, fachada: nueva } = await cargarLaFachada();
const sesion = MODULOS.get('./sesion');
const { hojaDeLaFila } = MODULOS.get('./nucleo');
const { DIAS_DE_OLVIDO } = MODULOS.get('./reglas');

// Una fachada nueva (`cargarLaFachada`, del arnés), con una pestaña o ninguna
// (`null`, un navegador que no deja guardar). Sin `setInterval` no hay latido;
// con `latir`, lo da la prueba.
function fachada({ almacen = null, latir = false } = {}) {
  const latidos = [];
  const globales = latir ? { setInterval: (fn) => { latidos.push(fn); return latidos.length; } } : {};
  return { ...nueva({ almacen, globales }), latido: () => { for (const fn of latidos) fn(); }, conLatido: latidos.length > 0 };
}
// Una con la sesión de la Dirección ya guardada en su pestaña.
function guardada() {
  const almacen = pestana(), f = fachada({ almacen });
  f.s.entrarConRol('Propietario');
  conPestana(almacen, f.despertar);
  return { ...f, almacen };
}
// El comicio de la sesión, llevado a su cierre: se cierra la votación.
const concluir = (s) => { s.viajarDias(diasHastaElCierre(s)); s.alDia(); };

test('arranca sin navegador: sin documento, ventana, dirección ni enrutador', () => {
  const { s } = fachada();
  assert.equal(s.haySesion(), false);
  assert.equal(s.soloEnMemoria, true, 'sin almacén, en memoria');
  assert.equal(s.sesionDescartada(), false, 'y no había nada que descartar');
  assert.equal(s.fase(), null, 'sin sesión, ningún comicio');
});

test('abre y cierra la sesión, y cuenta cada cierre', () => {
  const { s } = fachada();
  const id = s.comicioEnFase('Votación');
  assert.ok(id, 'la siembra trae un comicio en la Votación');
  assert.equal(s.entrarConRol('Gestor', id), true);
  assert.equal(s.miRol(), 'Gestor');
  assert.equal(s.comicioActivo(), id);
  assert.equal(s.fase(), 'Votación');
  s.cerrarSesion();
  assert.equal(s.haySesion(), false);
  assert.equal(s.cierresDeSesion(), 1, 'la raíz lleva a la portada con cada cierre');
  assert.equal(s.entrarConRol('Propietario'), true);
  s.cerrarSesion();
  assert.equal(s.cierresDeSesion(), 2);
});

// Lo que alguien dejó a medias sigue en la pestaña hasta que cierra su propia
// sesión, aunque antes entre otra persona y cierre la suya.
test('cerrar la sesión descarta lo que dejó a medias quien la cierra, y nada de otra persona', () => {
  const { s } = fachada();
  const id = s.comicioEnFase('Publicación');
  const aMedias = (rol) => { s.entrarConRol(rol, id); return [...s.borradoresQueSeDescartan()]; };
  const deja = (rol) => {
    s.entrarConRol(rol, id);
    s.guardarBorradorPropio('Propongo abrir la sala también los domingos.', null);
    s.guardarBorradorDeMensaje('Berta Nogal', '¿Vienes al ensayo?');
    s.guardarBorradorDeFormulario('aviso', { cuerpo: 'Mañana se ensaya' });
    return aMedias(rol);
  };
  const delAnfitrion = deja('Anfitrión');
  assert.equal(delAnfitrion.length, 3, 'una contribución, un mensaje y un formulario');
  deja('Gestor');
  s.cerrarSesion();
  assert.deepEqual(aMedias('Gestor'), [], 'quien la cerró ya no tiene nada a medias');
  assert.deepEqual(aMedias('Anfitrión'), delAnfitrion, 'y lo de la otra persona sigue');
  // La pantalla sigue montada un momento tras el cierre: lo que anote entonces
  // no es de nadie.
  s.cerrarSesion();
  s.guardarBorradorPropio('Lo que escribía', null);
  s.guardarBorradorDeMensaje('María González', 'Lo que escribía');
  s.guardarBorradorDeFormulario('comicio', { comicio: 'Otro nombre' });
  assert.deepEqual(['borradores', 'mensajes', 'formularios'].filter(que => s.aparte[que]().some(b => !b.de)), [], 'y sin sesión no se guarda nada');
});

// Quien tiene cuenta en varias casas puede dejar un mensaje a medias en otra, y
// en el directorio de esta no lo encontraría: el aviso dice en cuál está.
test('al cerrar la sesión, el mensaje a medias de otra casa dice de cuál es', () => {
  const { s } = fachada();
  s.crearCuenta('', '2');   // en la Coral
  const casa = s.nombreDeLaCasa();
  s.guardarBorradorDeMensaje('Tomás Vela', '¿Vienes al ensayo?');
  assert.deepEqual([...s.borradoresQueSeDescartan()], ['tu mensaje sin enviar a Tomás Vela']);
  s.crearCuenta('', '1');   // y en el Ateneo
  assert.deepEqual([...s.borradoresQueSeDescartan()], [`tu mensaje sin enviar a Tomás Vela en «${casa}»`]);
});

// Lo que se cambia después de firmar no entra en la votación si no se vuelve a
// firmar: cuenta como pendiente en su comicio, en los demás y al cerrar la
// sesión, sin confundirse con lo firmado. Repetir lo firmado no deja nada.
test('los cambios sin firmar de lo ya firmado se dicen en el comicio, en los demás y al cerrar la sesión', () => {
  const { s } = fachada();
  const id = '5', otro = '1', comicio = s.comicio(id).nombre;   // la comisión y la asamblea del Ateneo
  const firmado = 'Que el local abra los domingos.';
  s.entrarConRol('Anfitrión', id);
  const deja = (texto) => {
    s.entrarEnComicio(id); s.guardarBorradorPropio(texto, null);
    const aqui = [s.actividadPropia().firmadas, s.conBorradorPropio(), s.actoPendiente()];
    s.entrarEnComicio(otro);
    return [...aqui, s.comiciosDeLaCasa().find(c => c.id === id).pendiente, [...s.borradoresQueSeDescartan()].join()];
  };
  assert.deepEqual(deja(null), [0, false, 'firmar', '', ''], 'sin nada escrito, solo queda firmar, que es libre');
  assert.deepEqual(deja(firmado), [0, true, 'firmar', 'Borrador sin firmar', `tu contribución sin firmar en «${comicio}»`]);
  s.entrarEnComicio(id);
  s.abrirSalaDeFirma(); s.saltarEsperaDeFirmaEnLaDemo();
  assert.equal(s.publicar(firmado), 'ok');
  assert.deepEqual(deja(` ${firmado} `), [1, false, null, '', ''], 'lo firmado, aunque lleve blancos de más, no está pendiente');
  assert.deepEqual(deja(`${firmado} Y los sábados.`), [1, true, 'firmar', 'Cambios sin firmar', `los cambios sin firmar de tu contribución en «${comicio}»`]);
  // Y la configuración de cada comicio, por su nombre: pueden ser varias.
  for (const c of [id, otro]) { s.entrarEnComicio(c); s.guardarBorradorDeFormulario('comicio', { comicio: 'Otro nombre' }); }
  assert.deepEqual([...s.borradoresQueSeDescartan()].slice(1), [id, otro].map(c => `la configuración sin guardar de «${s.comicio(c).nombre}»`));
});

// El olvido no se lleva lo que otros dejaron a medias, y el nombre se tacha de
// ello como de lo que ya firmaron o enviaron. El formulario del comicio queda
// como el comicio: con el nombre de antes, guardarlo lo devolvería a la casa.
test('el olvido tacha el nombre en lo que otros dejaron a medias en esa casa, y no les quita nada', () => {
  const { s } = fachada();
  const quien = 'Juan Bonito Bueno', id = '6';
  // Su cuenta en otra casa sigue, y lo que allí le escriben.
  const enOtraCasa = () => {
    s.entrarConRol('Gestor', '1');
    return JSON.stringify([s.borradorDeMensaje(quien), s.borradorPropio()?.contenido, s.borradorDeFormulario('comicio'), s.borradorDeFormulario('aviso')]);
  };
  enOtraCasa();
  s.guardarBorradorDeMensaje(quien, `${quien}, trae tu documento.`);
  s.guardarBorradorPropio(`Que abra ${quien}.`, null);
  s.guardarBorradorDeFormulario('comicio', { ambito: { incluidos: [quien] } });
  s.guardarBorradorDeFormulario('aviso', `Abre ${quien}.`);
  const alli = enOtraCasa();
  assert.equal(alli.split(quien).length, 5);
  // El de la Dirección a un Técnico no es de la casa de su fila, y se tacha.
  s.entrarConRol('Propietario');
  s.guardarBorradorDeMensaje('Miguel Serrano', `Revisa la queja de ${quien}.`, '1');
  // Tachado, el nombre de su comicio chocará con el de otro.
  s.entrarConRol('Anfitrión', '2');
  assert.equal(s.renombrarComicio('Homenaje a Identidad olvidada'), 'ok');
  s.entrarConRol('Anfitrión', id);
  // Un vínculo que se escribe como su nombre no es una excepción: se tacha, y
  // quien lo tiene sigue dentro. Y el que se escribe como el comicio queda como
  // los vínculos, y no con el número que se le pone al comicio.
  assert.deepEqual([s.renombrarComicio(`Homenaje a ${quien}`), s.enunciarComicio(`¿Quién releva a ${quien}?`), s.cotejarVinculo('Nuria Cano', quien),
    s.cotejarVinculo('Ismael Prat', `Homenaje a ${quien}`),
    s.declararAmbito(id, { vinculos: [quien, 'Secretaría', `Homenaje a ${quien}`], incluidos: [], excluidos: [quien, 'Tomás Vela'] })], ['ok', 'ok', 'ok', 'ok', 'ok']);
  const elComicio = () => ({ comicio: s.nombreDelComicio(), enunciado: s.enunciadoDelComicio(), ambito: s.ambitoDe(id) });
  s.guardarBorradorDeFormulario('comicio', { ...elComicio(), umbralParticipacion: 40 });
  s.guardarBorradorDeFormulario('aviso', `Las llaves las tiene ${quien}.`);
  s.guardarBorradorDeMensaje(quien, `${quien}, ¿vienes al ensayo?`);
  s.guardarBorradorPropio(`Que lo coordine ${quien}.`, null);
  assert.equal(s.crearCuenta('', id), 'ok');
  assert.equal(s.ejercerElOlvido(), 'ok');
  s.entrarConRol('Anfitrión', id);
  // Por JSON: los objetos de la fachada nacen en otro contexto.
  const queda = JSON.parse(JSON.stringify({ mensajes: s.aparte.mensajes().map(m => [m.para, m.texto]), formulario: s.borradorDeFormulario('comicio'),
    aviso: s.borradorDeFormulario('aviso'), borrador: s.borradorPropio()?.contenido, comicio: elComicio() }));
  assert.deepEqual(queda, {
    mensajes: [[quien, `${quien}, trae tu documento.`], ['Miguel Serrano', 'Revisa la queja de Identidad olvidada.'],
      ['Identidad olvidada', 'Identidad olvidada, ¿vienes al ensayo?']],
    formulario: { ...queda.comicio, umbralParticipacion: 40 },
    aviso: 'Las llaves las tiene Identidad olvidada.', borrador: 'Que lo coordine Identidad olvidada.',
    comicio: { comicio: 'Homenaje a Identidad olvidada (2)', enunciado: '¿Quién releva a Identidad olvidada?',
      ambito: { vinculos: ['Identidad olvidada', 'Secretaría', 'Homenaje a Identidad olvidada'], incluidos: [], excluidos: ['Tomás Vela'] } }
  });
  assert.equal(enOtraCasa(), alli, 'y en otra casa, donde sigue, nada cambia');
});

// Lo propio de quien mira, que leen las pantallas: su contribución vigente y su
// cuenta. Siguen a la sesión: al cambiar de persona, son las de la nueva.
test('la contribución y la cuenta propias son las de la sesión', () => {
  const { s } = fachada();
  // En la Clasificación se sirve la lista entera: la contribución propia del
  // Anfitrión de la siembra es la única suya, y la de su puesto.
  const id = s.comicioEnFase('Clasificación');
  s.entrarConRol('Anfitrión', id);
  const mia = s.miContribucion();
  assert.ok(mia, 'el Anfitrión de la siembra firmó una');
  assert.equal(mia.firmante, s.miNombre());
  assert.equal(mia.retirada, false);
  assert.deepEqual(s.contribuciones().filter(p => p.firmante === s.miNombre()), [mia], 'y es la única suya');
  assert.equal(s.miPuesto()?.id, mia.id, 'la misma que la de su puesto');
  for (const lista of [s.contribuciones(), s.clasificacion(), s.referentes()]) {
    assert.ok(lista.length > 0 && !lista.some(p => 'estable' in p), 'y ninguna dice en qué orden se firmó');
  }
  assert.deepEqual(s.miCuenta(), s.estadoDeLaCuenta(s.miNombre()));
  assert.equal(s.miCuentaActivada(), true, 'con la cuenta activada');
  // El Gestor de la misma casa no firmó ninguna.
  const anfitrion = s.miNombre();
  s.cerrarSesion();
  s.entrarConRol('Gestor', id);
  assert.notEqual(s.miNombre(), anfitrion);
  assert.equal(s.miContribucion(), null, 'quien no firmó no tiene');
  assert.deepEqual(s.miCuenta(), s.estadoDeLaCuenta(s.miNombre()), 'y la cuenta es la suya');
  // En la Publicación, la suya va sin número: la lista no se ha congelado.
  s.cerrarSesion();
  s.entrarConRol('Gestor', s.comicioEnFase('Publicación'));
  assert.equal(s.miContribucion()?.firmante, s.miNombre());
  assert.equal(s.miContribucion()?.id, '', 'sin el número provisional');
});

test('a quien no vota ningún comicio le da nada por hacer, aunque figure en su censo: el Técnico de visita y quien no ha activado su cuenta', () => {
  const { s } = fachada();
  const algoEspera = () => s.comiciosDeLaCasa().some(c => c.pendiente);
  assert.equal(s.crearCuenta('', s.comicioEnFase('Votación')), 'ok');
  assert.equal(algoEspera(), false);
  activada(s);
  assert.equal(algoEspera(), true, 'activada, sí: sus duelos por juzgar');
  s.entrarConRol('Técnico');
  assert.equal(s.visitarComicio(s.comicioEnFase('Votación'), 'Relevar al Anfitrión'), 'ok');
  assert.ok(s.comiciosDeLaCasa().some(c => c.delCenso && c.fase === 'Votación'), 'está en el censo de uno que vota');
  assert.equal(algoEspera(), false, 'y nada le espera: no vota');
  // Lo que deja a medias para la Dirección tampoco es de la casa que visita.
  s.guardarBorradorDeMensaje('Dirección de Zovilop', 'Falta un Gestor.');
  assert.equal(s.terminarVisita(), 'ok');
  assert.equal(s.borradorDeMensaje('Dirección de Zovilop'), 'Falta un Gestor.');
});

test('mover el día cambia la fase y volver la repone', () => {
  const { s } = fachada();
  s.entrarConRol('Gestor', s.comicioEnFase('Registro'));
  const hoy = s.hoy();
  const dias = s.diasDeFase();
  assert.ok(dias > 0, 'el Registro cierra algún día');
  s.viajarDias(dias);
  assert.equal(s.diaFijado(), true);
  assert.notEqual(s.hoy(), hoy);
  assert.equal(s.fase(), 'Verificación', 'al día de su cierre, la fase siguiente');
  s.volverAHoy();
  assert.equal(s.diaFijado(), false);
  assert.equal(s.hoy(), hoy);
  assert.equal(s.fase(), 'Registro', 'sin nada hecho, volver devuelve la fase');
  // De vuelta con los botones, tampoco queda viaje.
  for (const ida of [1, -7]) {
    s.viajarDias(ida);
    s.viajarDias(-ida);
    assert.deepEqual([s.hoy(), s.diaFijado()], [hoy, false], `${ida} y ${-ida}`);
  }
});

test('guarda en la pestaña, y otra carga lo recupera con su día', () => {
  const almacen = pestana();
  const una = fachada({ almacen });
  const id = una.s.comicioEnFase('Votación');
  una.s.entrarConRol('Anfitrión', id);
  una.s.viajarDias(-1);
  conPestana(almacen, una.despertar);
  assert.ok(almacen.datos.has(sesion.CLAVE_ESTADO), 'lo guarda en su clave');
  const otra = fachada({ almacen });
  assert.equal(otra.s.sesionDescartada(), false);
  assert.equal(otra.s.miRol(), 'Anfitrión');
  assert.equal(otra.s.comicioActivo(), id);
  assert.equal(otra.s.diaFijado(), true, 'el día movido vuelve como desfase');
  assert.equal(otra.s.hoy(), una.s.hoy());
});

test('un mensaje sin abrir sigue nuevo aunque la sesión se siga semanas después, y el correo sembrado llega leído', () => {
  const { s } = fachada();
  const id = s.comicioEnFase('Votación'), MES = 30 * 86_400_000;
  s.entrarConRol('Gestor', id);
  assert.ok(s.buzonRecibido().length > 0);
  assert.equal(s.mensajesNuevos(), 0);
  assert.equal(s.enviar('Lucía Méndez', 'Quedan dos altas por cotejar.', 'anfitrion'), 'ok');
  // Como lo trae un fichero de hace un mes: con sus horas de entonces.
  s.enCasa('1', (c) => ({ ...c, correo: c.correo.map((m) => ({ ...m, enviado: m.enviado - MES, ...(m.escrita ? { escrita: m.escrita - MES } : {}) })) }));
  s.entrarConRol('Anfitrión', id);
  assert.equal(s.mensajesNuevos(), 1);
  s.marcarBuzonLeido();
  assert.equal(s.mensajesNuevos(), 0);
});

test('quien cambia de cargo no vuelve a ver como nuevo el correo que ya leyó', () => {
  const { s } = fachada();
  s.entrarConRol('Propietario');
  assert.equal(s.enviar('Tomás Vela', 'Gracias por atender las altas.', 'gestores', '2'), 'ok');
  s.entrarConRol('Gestor', '2');
  assert.equal(s.mensajesNuevos(), 1);
  s.marcarBuzonLeido();
  s.entrarConRol('Propietario');
  assert.equal(s.nombrar('2', 'Tomás Vela', 'Anfitrión', 'La Anfitriona se marcha'), 'ok');
  s.entrarConRol('Anfitrión', '2');
  assert.equal(s.miNombre(), 'Tomás Vela');
  assert.equal(s.buzonRecibido().filter((m) => m.escrita !== undefined).length, 1, 'el mensaje sigue en su buzón');
  assert.equal(s.mensajesNuevos(), 0);
});

// Las pruebas que el dispositivo guardaba de un estado, una de cada, con la
// forma que se lee: comparadas con otro, acusarían de manipularlo.
const HUELLA = 'a'.repeat(64), SAL = 'b'.repeat(32), FIRMADO = 'Abrir la sala a las ocho.';
const PRUEBAS = {
  [sesion.CLAVE_ACUSES]: [{ de: 'Ana', comicio: '1', fila: 3, eslabon: HUELLA }],
  [sesion.CLAVE_HOJAS]: [{ de: 'Ana', comicio: '1', hoja: hojaDeLaFila(SAL, ['Ana', FIRMADO]), sal: SAL, texto: FIRMADO }],
  [sesion.CLAVE_TESTIGOS]: [{ de: 'Ana', comicio: '1', filas: 3, eslabon: HUELLA }],
  [sesion.CLAVE_JUSTIFICANTES]: [{ de: 'Ana', comicio: '1', previas: 0, filas: [{ fila: 2, accion: 'Gana 1', eslabon: HUELLA }] }],
  [sesion.CLAVE_TESTIGOS_DEL_REGISTRO]: [{ de: 'Ana', comicio: '1', actas: 7, eslabon: HUELLA }]
};
const BORRADOR = [{ de: 'Ana', comicio: '1', contenido: 'A medio escribir', firma: null }];
const cuantas = ({ aparte: a }) => [a.acuses(), a.hojas(), a.testigos(), a.justificantes(), a.testigosDelRegistro()].map(l => l.length);

test('lo guardado roto, o de otra versión, se descarta y se avisa', () => {
  const rota = pestana();
  rota.datos.set(sesion.CLAVE_ESTADO, '{no es una sesión');
  for (const [clave, lista] of Object.entries(PRUEBAS)) rota.datos.set(clave, JSON.stringify(lista));
  rota.datos.set(sesion.CLAVE_BORRADORES, JSON.stringify(BORRADOR));
  const { s } = fachada({ almacen: rota });
  assert.equal(s.sesionDescartada(), true);
  assert.equal(s.descartadaDeOtraVersion(), false, 'lo roto no es de otra versión: el aviso lo da por dañado');
  assert.equal(s.haySesion(), false, 'y arranca de la siembra');
  // Lo primero que se guarda después es la siembra, entera: lo roto ya no está.
  assert.doesNotThrow(() => sesion.restaurarEstado(JSON.parse(rota.datos.get(sesion.CLAVE_ESTADO))),
    'lo roto se tira, y lo que se guarda después es la siembra');
  // Con él se van las pruebas que el dispositivo guardaba de ese estado, de la
  // pestaña y de la memoria; los borradores valen con cualquiera, y se quedan.
  assert.deepEqual(Object.keys(PRUEBAS).filter(clave => rota.datos.has(clave)), [], 'sus pruebas se van de la pestaña');
  assert.deepEqual(cuantas(s), [0, 0, 0, 0, 0], 'y de la memoria, donde ya estaban al arrancar');
  assert.deepEqual(JSON.parse(rota.datos.get(sesion.CLAVE_BORRADORES)), BORRADOR, 'y el borrador se queda');
  // Y si el estado se lee, sus pruebas siguen.
  const { almacen: buena } = guardada();
  for (const [clave, lista] of Object.entries(PRUEBAS)) buena.datos.set(clave, JSON.stringify(lista));
  const releida = fachada({ almacen: buena }).s;
  assert.equal(releida.sesionDescartada(), false);
  assert.deepEqual(Object.keys(PRUEBAS).filter(clave => !buena.datos.has(clave)), [], 'con el estado leído, sus pruebas se quedan');
  assert.deepEqual(cuantas(releida), [1, 1, 1, 1, 1], 'y se leen todas');
  // Uno de otra versión, aunque por lo demás valga, tampoco se lee.
  const { almacen: vieja } = guardada();
  const estado = JSON.parse(vieja.datos.get(sesion.CLAVE_ESTADO));
  vieja.datos.set(sesion.CLAVE_ESTADO, JSON.stringify({ ...estado, version: sesion.VERSION_DEL_ESTADO - 1 }));
  const otra = fachada({ almacen: vieja }).s;
  assert.equal(otra.sesionDescartada(), true, 'uno de otra versión, también');
  assert.equal(otra.descartadaDeOtraVersion(), true, 'y el aviso dice que es de otra versión');
  assert.equal(otra.haySesion(), false, 'y arranca de la siembra');
  assert.equal(fachada({ almacen: pestana() }).s.sesionDescartada(), false, 'en una pestaña nueva no hay nada que avisar');
});

test('reiniciar borra lo guardado y no vuelve a escribirlo antes de recargar', () => {
  const { s, despertar, almacen } = guardada();
  assert.ok(almacen.datos.has(sesion.CLAVE_ESTADO));
  assert.equal(conPestana(almacen, () => s.reiniciarDemo()), true, 'dice que pudo: quien lo pide recarga');
  assert.equal(almacen.datos.has(sesion.CLAVE_ESTADO), false);
  s.entrarConRol('Técnico');
  conPestana(almacen, despertar);
  assert.equal(almacen.datos.has(sesion.CLAVE_ESTADO), false, 'lo que cambie hasta la recarga ya no se guarda');
});

test('seguir una sesión de un fichero la deja en la pestaña, y la carga siguiente dice de dónde viene', () => {
  const origen = fachada();
  origen.s.entrarConRol('Gestor', origen.s.comicioEnFase('Publicación'));
  const texto = origen.s.ficheroDeLaSesion().contenido;
  const almacen = pestana();
  const aqui = fachada({ almacen });
  assert.equal(aqui.s.motivoSinCargar('no es json'), 'no-es-sesion');
  assert.equal(aqui.s.motivoSinCargar('{"no": "es una sesión"}'), 'no-es-sesion', 'sin lo que guarda el servicio, tampoco lo es');
  const leida = JSON.parse(texto);
  assert.equal(aqui.s.motivoSinCargar(JSON.stringify({ ...leida, version: sesion.VERSION_DEL_ESTADO - 1 })), 'otra-version');
  const { version, ...sinVersion } = leida;
  assert.equal(aqui.s.motivoSinCargar(JSON.stringify(sinVersion)), 'otra-version', 'también la que no lleva versión');
  assert.equal(aqui.s.motivoSinCargar(JSON.stringify({ ...leida, servicio: { ...leida.servicio, casas: 7 } })), 'danada', 'y la de esta versión que no cuadra, dañada');
  assert.equal(aqui.s.motivoSinCargar(texto), null, 'la buena se carga');
  assert.equal(conPestana(almacen, () => aqui.s.cargarSesion(texto, 'mía.json')), 'ok', 'cargada: quien lo pidió recarga');
  const recargada = fachada({ almacen });
  assert.equal(recargada.s.sesionSeguida(), 'mía.json');
  assert.equal(recargada.s.miRol(), 'Gestor');
  assert.equal(fachada({ almacen }).s.sesionSeguida(), null, 'y lo dice una sola vez');
});

test('sin almacén, salir pregunta en cuanto hay algo que perder', () => {
  const { s, despertar } = fachada();
  assert.equal(s.salirPierdeAlgo(), false, 'recién cargada, nada');
  s.entrarConRol('Propietario');
  despertar();
  assert.equal(s.salirPierdeAlgo(), true);
  assert.equal(s.reiniciarDemo(), true);
  assert.equal(s.salirPierdeAlgo(), false, 'y al reiniciar, no: la decisión ya está tomada');
});

// Lo que se escribe sin firmar también se guarda, y si no cabe se avisa.
test('un borrador que no cabe se avisa, y se guarda en cuanto cabe', () => {
  const almacen = pestana(), { s, despertar } = fachada({ almacen });
  const TEXTO = 'Propongo abrir la sala también los domingos por la tarde.';
  conPestana(almacen, () => {
    s.entrarConRol('Anfitrión', s.comicioEnFase('Publicación'));
    despertar();
    const alRecargar = () => fachada({ almacen: pestana({ datos: new Map(almacen.datos) }) }).s.borradorPropio()?.contenido ?? null;
    const como = () => [s.guardadoFallido(), s.recargarPierdeAlgo(), alRecargar()];
    const escribe = (texto) => s.guardarBorradorPropio(texto, null);
    almacen.tope = almacen.peso() + 120;
    escribe(TEXTO);
    assert.deepEqual(como(), [true, true, null], 'el aviso general lo dice, y recargar lo perdería');
    escribe('Propongo');
    assert.deepEqual(como(), [false, false, 'Propongo'], 'acortado, cabe');
    escribe(TEXTO);
    almacen.tope = Infinity;
    assert.equal(s.guardarYa(), true, '«Reintentar guardado» lo guarda');
    assert.deepEqual(como(), [false, false, TEXTO]);
    // El aviso de un acto que no cupo no se va con un borrador que sí cabe.
    almacen.tope = almacen.peso();
    assert.equal(s.renombrarComicio('Asamblea de otoño y de invierno'), 'sin-guardar');
    escribe('Propongo');
    assert.deepEqual(como(), [true, false, 'Propongo']);
  });
});

// Un acto que firma o que da algo solo se da por hecho guardado. Con la pestaña
// llena, responde `'sin-guardar'` (o nada, el que da un código, una clave o un
// duelo) y deja como estaban el estado y lo que guarda el dispositivo; con
// sitio, se hace, y una recarga lo encuentra sin esperar al `effect`. De cada
// acto: quién lo hace y en qué fase, el acto y, si hace falta, lo que lo
// prepara.
const TODA_LA_CASA = { vinculos: null, incluidos: [], excluidos: [] };
const activada = (s) => s.activarConCodigo('123456');
const conSalaAbierta = (s) => {
  activada(s);
  const abierta = s.abrirSalaDeFirma();
  s.enComicio(s.comicioActivo(), (c) => ({ ...c, salasDeFirma: { [s.miNombre()]: abierta - 301_000 } }));
};
const firma = (s) => s.publicar('Ensayar un día más antes del concierto de invierno.');
const despliega = (s) => s.desplegar('Casa de las Eras', 'Nieves Arribas', s.iniciosConvocables('UTC', 0, 1, false)[0]);
const declina = (s) => s.rechazarAlta('Sofía Navarro', 'No consta en la casa');
const visita = (s) => s.visitarComicio('1', 'Sin Gestor');
const convoca = (s) => s.convocarComicio('Coro de cámara', s.iniciosConvocables('UTC', 0, 1)[0]);
const pareja = (s) => s.proponerComparacion().map(p => p.id);
const conDueloCumplido = (s) => {
  activada(s);
  s.proponerComparacion();
  s.enComicio(s.comicioActivo(), (c) => ({ ...c, libro: c.libro.map((f, i) => i < c.libro.length - 1 ? f : { ...f, escrita: f.escrita - 31_000 }) }));
};
const ACTOS = {
  declararAmbito: ['Anfitrión', 'Registro', (s) => s.declararAmbito(s.comicioActivo(), { ...TODA_LA_CASA, vinculos: ['Secretaría'] })],
  renombrarComicio: ['Anfitrión', 'Votación', (s) => s.renombrarComicio('Asamblea de otoño')],
  enunciarComicio: ['Anfitrión', 'Registro', (s) => s.enunciarComicio('¿Qué cumbre abre la temporada?')],
  convocarComicio: ['Anfitrión', 'Votación', convoca],
  configurarComicio: ['Anfitrión', 'Registro', (s) => s.configurarComicio({ votosPorParticipante: 12 })],
  renombrarCasa: ['Anfitrión', 'Votación', (s) => s.renombrarCasa('Ateneo de la Ribera')],
  renovarClave: ['Anfitrión', 'Votación', (s) => s.renovarClave()],
  avisar: ['Anfitrión', 'Votación', (s) => s.avisar('La sala abre a las ocho.', 'casa')],
  cotejarVinculo: ['Gestor', 'Votación', (s) => s.cotejarVinculo('Sofía Navarro', 'Comunicación')],
  emitirCodigo: ['Gestor', 'Votación', (s) => s.emitirCodigo('Sofía Navarro')],
  rechazarAlta: ['Gestor', 'Votación', declina],
  deshacerRechazo: ['Gestor', 'Votación', (s) => s.deshacerRechazo('Sofía Navarro'), declina],
  enviar: ['Gestor', 'Votación', (s) => s.enviar('Lucía Méndez', 'Quedan dos altas por cotejar.', 'anfitrion')],
  configurarServicio: ['Propietario', null, (s) => s.configurarServicio({ votosMax: 40 })],
  nombrar: ['Propietario', null, (s) => s.nombrar('1', 'María González', 'Participante')],
  desplegar: ['Técnico', null, despliega],
  reemitirAlFundador: ['Técnico', null, (s) => s.reemitirAlFundador('5'), despliega],
  visitarComicio: ['Técnico', null, visita],
  terminarVisita: ['Técnico', null, (s) => s.terminarVisita(), visita],
  crearCuenta: [null, null, (s) => s.crearCuenta('Secretaría', '3', 'H4PDW6')],
  activarConCodigo: ['Participante', 'Votación', activada],
  publicar: ['Participante', 'Publicación', firma, conSalaAbierta],
  retirar: ['Participante', 'Publicación', (s) => s.retirar(), (s) => { conSalaAbierta(s); firma(s); }],
  proponerComparacion: ['Participante', 'Votación', (s) => s.proponerComparacion(), activada],
  votar: ['Participante', 'Votación', (s) => s.votar(...pareja(s)), conDueloCumplido],
  // Lo que otra persona dejó a medias pesa más tachado.
  ejercerElOlvido: ['Participante', 'Votación', (s) => s.ejercerElOlvido(), (s) => {
    conDueloCumplido(s);
    s.guardarBorradorDeMensaje('María González', 'A medias');
    const suya = s._sesion();
    s.entrarConRol('Gestor', suya.comicio);
    s.guardarBorradorDeFormulario('aviso', `${suya.nombre} `.repeat(900));
    s._sesion.set(suya);
  }]
};
const SIN_GUARDAR = { emitirCodigo: '', reemitirAlFundador: '', renovarClave: '', proponerComparacion: null };
// Sin sitio de tres maneras, por los caracteres que caben. Ninguno (`negado`):
// no se escribe nada. Los que ya hay (`lleno`), como pasa de verdad: cabe lo de
// antes del acto, y volver a escribirlo no ha de apagar el aviso general. Y uno
// menos de los que pesa el acto hecho (`justo`): cabe el estado, y no la prueba
// de quien lo hace o lo que un olvido tacha en lo de otros. Cabe, y se salta,
// el que quita más de lo que anota, como retirar.
const SIN_SITIO = { negado: () => 0, lleno: (antes) => antes, justo: (antes, hecho) => hecho - 1 };
// Los que no se pueden negar o no firman nada no esperan (`#actoGuardado`).
const SIN_ESPERAR = ['abrirSalaDeFirma', 'alternarAvisosPorCorreo', 'cerrarSesion', 'ponerEnHora', 'saltarEsperaDeFirmaEnLaDemo', 'viajarDias', 'volverAHoy'];

test('cada acto del servicio está en la tabla de los que esperan a guardarse, o entre los que no', () => {
  const fuente = readFileSync(new URL('../../src/services/polivoz.service.ts', import.meta.url), 'utf8');
  const actos = [...fuente.matchAll(/^ {2}readonly (\w+) = this\.#acto\w*\(/gm)].map(m => m[1]);
  assert.deepEqual(actos.sort(), [...Object.keys(ACTOS), ...SIN_ESPERAR].sort());
});

for (const [acto, [rol, fase, hacer, preparar]] of Object.entries(ACTOS)) {
  test(`${acto}: sin poder guardarse no se hace, y guardado sobrevive a la recarga`, () => {
    const almacen = pestana();
    const { s, despertar } = fachada({ almacen });
    conPestana(almacen, () => {
      const id = fase && s.comicioEnFase(fase);
      if (rol === 'Participante') s.crearCuenta('', id); else if (rol) s.entrarConRol(rol, id);
      preparar?.(s);
      s.guardarYa();
      const loQueHay = () => JSON.stringify([s.estadoEntero(), Object.values(s.aparte).map(lista => lista()), [...almacen.datos].sort(), s.cierresDeSesion()]);
      const antes = loQueHay(), pesaba = almacen.peso();
      // Lo que pesa hecho, en una copia de la pestaña.
      const copia = pestana({ datos: new Map(almacen.datos) });
      conPestana(copia, () => hacer(fachada({ almacen: copia }).s));
      for (const [como, tope] of Object.entries(SIN_SITIO)) {
        almacen.tope = tope(pesaba, copia.peso());
        if (como !== 'negado' && copia.peso() <= pesaba) continue;
        // Lleno, además, con la sesión por guardar, como recién entrada.
        if (como === 'lleno') s._sesion.update(z => z && { ...z });
        assert.equal(hacer(s), acto in SIN_GUARDAR ? SIN_GUARDAR[acto] : 'sin-guardar', como);
        despertar();
        assert.equal(loQueHay(), antes, `${como}, nada a medias: ni en el servicio, ni en la sesión, ni en el dispositivo`);
        assert.deepEqual([s.guardadoFallido(), s.recargarPierdeAlgo()], [true, false], `${como}, el aviso general lo dice, y sigue ahí; recargar no pierde nada`);
        assert.deepEqual([s.guardarYa(), s.guardadoFallido()], [como !== 'negado', como === 'negado'], `${como}, «Reintentar guardado» dice si ya se puede`);
        assert.equal(loQueHay(), antes, 'y no hace el acto, que se repite');
      }
      almacen.tope = Infinity;
      const hecho = hacer(s);
      assert.ok(acto in SIN_GUARDAR ? hecho : hecho === 'ok', `con sitio, se hace: ${JSON.stringify(hecho)}`);
      assert.notEqual(loQueHay(), antes);
      assert.equal(JSON.stringify(fachada({ almacen }).s.estadoEntero()), JSON.stringify(s.estadoEntero()), 'y la recarga lo encuentra');
    });
  });
}

// Y cada acto se niega si su regla da un motivo, lo pida quien lo pida: lo
// responde y no cambia nada. De cada uno, un caso, casi siempre el de alguien que
// no lo tiene entre los suyos. Los demás los recorre `cerrojos`, en el navegador.
const QUIEN_NO_PUEDE = { 'Anfitrión': 'Gestor', 'Gestor': 'Participante', 'Participante': 'Participante', 'Técnico': 'Gestor', 'Propietario': 'Gestor' };
const SE_NIEGA = {
  enviar: ['Gestor', 'Votación', (s) => s.enviar('Nadie de la casa', 'Quedan dos altas por cotejar.', 'anfitrion')],
  crearCuenta: [null, null, (s) => s.crearCuenta('Secretaría', '3', 'CLAVEX')],
  activarConCodigo: ['Participante', 'Votación', activada, activada],
  reemitirAlFundador: ['Gestor', 'Votación', (s) => s.reemitirAlFundador(s.casaActiva())],
  // Con la lista ya congelada.
  retirar: ['Participante', 'Publicación', (s) => s.retirar(), (s) => { conSalaAbierta(s); firma(s); s.viajarDias(s.diasDeFase()); }],
  // Antes de los treinta segundos.
  votar: ['Participante', 'Votación', (s) => s.votar(...pareja(s)), (s) => { activada(s); s.proponerComparacion(); }],
  ejercerElOlvido: ['Gestor', 'Votación', (s) => s.ejercerElOlvido()]
};
test('cada acto se niega si su regla da un motivo, y no cambia nada', () => {
  for (const [acto, [suRol, suFase, suyo]] of Object.entries(ACTOS)) {
    const [rol, fase, hacer, preparar] = SE_NIEGA[acto] ?? [QUIEN_NO_PUEDE[suRol], suFase ?? 'Votación', suyo];
    const { s } = fachada(), id = fase && s.comicioEnFase(fase);
    if (rol === 'Participante') s.crearCuenta('', id); else if (rol) s.entrarConRol(rol, id);
    preparar?.(s);
    const loQueHay = () => JSON.stringify([s.estadoEntero(), Object.values(s.aparte).map(lista => lista())]), antes = loQueHay();
    const responde = hacer(s);
    assert.ok(acto in SIN_GUARDAR ? responde === SIN_GUARDAR[acto] : typeof responde === 'string' && !['ok', 'sin-guardar'].includes(responde), `${acto}: ${responde}`);
    assert.equal(loQueHay(), antes, `${acto}, negado, cambia algo`);
  }
});

// La cuenta lleva las contribuciones, los votos y el precio de cada comicio.
test('el precio de un comicio concluido lo lee la Dirección, y nadie de su casa', () => {
  const { s } = fachada();
  const id = s.comicioEnFase('Clasificación');
  // Las lecturas públicas que dan un precio, a cualquier profundidad.
  const conPrecio = () => Object.entries(s).filter(([nombre, leer]) => !nombre.startsWith('_') && isSignal(leer)
    && /"precio":[1-9]/.test(JSON.stringify(leer()) ?? '')).map(([nombre]) => nombre);
  for (const rol of ['Participante', 'Gestor', 'Anfitrión']) {
    assert.equal(s.entrarConRol(rol, id) || s.crearCuenta('', id) === 'ok', true, rol);
    assert.deepEqual(conPrecio(), [], rol);
  }
  s.entrarConRol('Propietario');
  assert.deepEqual(conPrecio(), ['estadoServicio']);
});

// Y su techo de votos es el último que rigió, el que dice la cabecera del
// libro: si un olvido lo bajó a mitad de la Votación, con las que quedaron. El
// de la apertura (`limite`) no se mueve: con él se pudo votar.
test('el techo de un comicio concluido es el que dejó el último olvido de su Votación', () => {
  const { s } = fachada();
  s.entrarConRol('Anfitrión', '2');
  s.viajarDias(s.diasDeFase());
  assert.deepEqual([s.contribucionesVivas(), s.limiteEfectivo(), s.techoAlCerrar()], [3, 1, null], 'mientras se vota, aún puede bajar');
  const suya = s._sesion();
  assert.ok(s.comicio('2').contribuciones.some(({ firmante }) => {
    s._sesion.set({ ...suya, nombre: firmante, puesto: 'Participante' });
    return s.ejercerElOlvido() === 'ok';
  }), 'se va quien firmó una');
  s._sesion.set(suya);
  concluir(s);
  assert.deepEqual({ ...s.techoAlCerrar() }, { limite: 1, techo: 0, vigentes: 2 });
});

// Lo que solo cambia la sesión no espera, como entrar: retomar una cuenta y
// seguir la visita en otro comicio de la misma casa.
test('retomar una cuenta o seguir la visita en otro comicio no esperan a guardarse', () => {
  const llena = pestana({ tope: 0 });
  const { s } = fachada({ almacen: llena });
  conPestana(llena, () => {
    assert.equal(s.crearCuenta('', '1'), 'ok');
    assert.equal(s.miRol(), 'Participante');
  });
  const almacen = pestana();
  const otra = fachada({ almacen }).s;
  conPestana(almacen, () => {
    otra.entrarConRol('Técnico');
    visita(otra);
    assert.deepEqual(['1', '5', '3'].map(c => otra.trasladaLaVisita(c)), [false, true, false], 'solo a otro comicio de la casa que visita');
    almacen.tope = 0;
    assert.equal(otra.visitarComicio('5'), 'ok');
    assert.equal(otra.comicioActivo(), '5');
  });
});

test('la casa desplegada con el día atrasado pasa delante de las sembradas en la puerta de su fase', () => {
  const { s } = fachada();
  s.entrarConRol('Técnico');
  s.viajarDias(-7);
  assert.equal(despliega(s), 'ok');
  s.volverAHoy();
  assert.equal(s.comicioEnFase(s.faseDe('7')), '7');
});

// El acceso sugiere la Votación a quien llega, sin sesión. Con el día movido,
// por ella se entra en comicios donde la cuenta de la DEMO no vota: la comisión
// del Ateneo, que no la incluye, y los que no reúnen tres contribuciones.
test('a la cuenta de la DEMO le quedan duelos solo donde, una vez dentro, vota', () => {
  const { s } = fachada(), vistos = {};
  for (let dia = 0; dia < 28; dia++, s.viajarDias(1)) {
    const id = s.comicioEnFase('Votación');
    if (!id || id in vistos) continue;
    vistos[id] = s.leQuedanDuelos(id);
    const vota = s.crearCuenta('', id) === 'ok' && !s.porQueFueraDelCenso() && s.comparacionesPorJuzgar() > 0;
    s.cerrarSesion();
    assert.equal(vistos[id], vota, s.comicio(id).nombre);
  }
  assert.deepEqual([vistos['1'], vistos['5']], [true, false], 'en la asamblea, sí, y en la comisión que la sigue, no');
});
test('el latido de la medianoche mueve el día con la fecha real', () => {
  const { s, latido, conLatido } = fachada({ latir: true });
  assert.ok(conLatido, 'con `setInterval`, late');
  s.entrarConRol('Gestor', s.comicioEnFase('Votación'));
  const hoy = s.hoy();
  const ayer = new Date(Date.parse(hoy) - 86_400_000).toISOString().slice(0, 10);
  // Sin el día movido, la medianoche deja el de hoy.
  s._hoyReal.set(ayer);
  latido();
  assert.equal(s._hoyReal(), hoy);
  assert.equal(s.hoy(), hoy);
  assert.equal(s.diaFijado(), false);
  // Con el día movido, el viaje es de N días: avanza con la fecha real.
  s.viajarDias(-3);
  s._hoyReal.set(ayer);
  const antes = s.hoy();
  latido();
  assert.equal(s.diaFijado(), true);
  assert.equal(s.hoy(), new Date(Date.parse(antes) + 86_400_000).toISOString().slice(0, 10),
    'un día más, como la fecha real');
});

test('abrir la sala de publicación no rehace el registro, que no ha cambiado', () => {
  const { s } = fachada();
  s.entrarConRol('Gestor', s.comicioEnFase('Publicación'));
  const id = s.comicioActivo(), antes = s.actasDe(id);
  assert.ok(antes.length > 0 && s.abrirSalaDeFirma() !== null);
  assert.equal(s.actasDe(id), antes, 'la misma lista, con sus huellas ya calculadas');
});

// Recargar no es entrar, y la medianoche tampoco: solo el viaje y la vuelta,
// que mueven el día a la vista de quien firma, rearman la sala (`reposo`).
test('con la sala de publicación a la vista, la medianoche no reinicia la espera, y el viaje sí', () => {
  const { s, latido } = fachada({ latir: true });
  const id = s.comicioEnFase('Publicación');
  assert.equal(s.crearCuenta('', id), 'ok', 'la cuenta de la DEMO retoma la suya');
  assert.equal(s.activarConCodigo('123456'), 'ok');
  const abierta = s.abrirSalaDeFirma();
  assert.ok(abierta !== null, 'activada, en la Publicación, la sala abre su reloj');
  // Abierta hace diez segundos: un rearme la pondría ahora.
  const yo = s.miNombre();
  s.enComicio(id, (c) => ({ ...c, salasDeFirma: { ...c.salasDeFirma, [yo]: abierta - 10_000 } }));
  s._hoyReal.set(new Date(Date.parse(s.hoy()) - 86_400_000).toISOString().slice(0, 10));
  latido();
  assert.equal(s.salaDeFirmaAbiertaEn(), abierta - 10_000, 'la medianoche deja la espera donde iba');
  s.viajarDias(-1);
  assert.ok(s.salaDeFirmaAbiertaEn() >= abierta, 'y el viaje, a la vista de quien firma, la rearma');
});

// El acta del calendario la firma quien convoca, y su frase es la de ese
// calendario. Si después se le releva y ejerce el olvido, su firma se tacha y
// el acta guarda la hoja que el registro publicaba, y el acta del olvido la cita
// con la huella de cómo queda. Si se calculara con otra frase, cambiarían su
// eslabón, los de todas las actas posteriores y los dos sellos del comicio, y
// Transparencia daría por manipulado un derecho.
test('el olvido de quien convocó deja la cadena del registro y sus dos sellos como estaban', () => {
  const { s } = fachada();
  const id = '5';
  assert.equal(s.entrarConRol('Anfitrión', id), true);
  const convoca = s.miNombre(), casa = s.casaActiva();
  const calendario = (actas) => actas.find(a => a.accion.startsWith('Fija el calendario'));
  assert.equal(calendario(s.actasDe(id))?.actor, convoca, 'su Anfitrión firmó su calendario');
  // Concluido: la congelación y el cierre han sellado el registro.
  concluir(s);
  assert.equal(s.faseDe(id), 'Clasificación');
  const antes = s.actasDe(id);
  const sellos = { votacion: s.comicio(id).congelacion.huellas.registro, cierre: s.comicio(id).cierre.huellas.registro };
  assert.ok(sellos.votacion.actas > 0 && sellos.cierre.actas >= sellos.votacion.actas, 'con sus dos sellos');
  // La semilla publicada con el libro, ante el acta que cita su cabecera.
  const semilla = () => {
    const l = Libro.leerLibro(s.sellado('comparaciones').csv);
    return cotejarLaSemilla(leerRegistro(s.sellado('administracion').csv), l.semilla,
      { ordinal: l.actaDeLaSemilla, instante: l.instanteDeLaSemilla, huella: l.huellaDeLaSemilla });
  };
  assert.equal(semilla(), 'comprometida', 'la semilla publicada es la que se comprometió al nacer');
  // La Dirección lo releva, y como Participante ejerce el olvido.
  s.cerrarSesion();
  assert.equal(s.entrarConRol('Gestor', id), true);
  const releva = s.miNombre();
  s.cerrarSesion();
  s.entrarConRol('Propietario');
  assert.equal(s.nombrar(casa, releva, 'Anfitrión', 'Lo pide la junta'), 'ok');
  s.cerrarSesion();
  s._sesion.set({ nombre: convoca, puesto: 'Participante', comicio: id });
  assert.equal(s.ejercerElOlvido(), 'ok');
  assert.equal(s.entrarConRol('Anfitrión', id), true);
  const despues = s.actasDe(id);
  const suya = calendario(despues);
  assert.equal(suya.actor, 'Identidad olvidada', 'su firma se tacha');
  assert.notEqual(suya.sal, calendario(antes).sal, 'y el acta cambia de sal');
  assert.equal(suya.hoja, calendario(antes).hoja, 'pero conserva la hoja que publicaba');
  assert.deepEqual(despues.slice(0, antes.length).map(a => a.eslabon), antes.map(a => a.eslabon),
    'y ningún eslabón cambia');
  const publicadas = leerRegistro(s.sellado('administracion').csv);
  assert.equal(hojasQueNoSalen(publicadas), 0);
  assert.equal(eslabonesRotos(publicadas), 0);
  assert.ok(cuadraElSello(publicadas, sellos.votacion), 'el sello de la Votación cuadra');
  assert.ok(cuadraElSello(publicadas, sellos.cierre), 'y el del cierre');
  // El acta de la semilla la firma el servicio y no cambia, y la del calendario
  // la ata el acta del olvido, con la huella de cómo queda: el registro sigue
  // confirmando el compromiso.
  const olvido = despues.find(a => a.accion.startsWith('Ejerce el derecho al olvido'));
  assert.match(olvido.accion, new RegExp(`cambia (?:.*)?el acta ${despues.indexOf(suya) + 1} \\(queda con la huella [0-9a-f]{64}\\)`));
  assert.equal(semilla(), 'comprometida', 'su compromiso sigue confirmado por el registro');
});

// El testigo del registro (`TestigoDelRegistro`): lo anota el dispositivo de
// quien firma un acta, tras ella, y el de quien está en la sesión cuando el
// comicio se sella. Si el servicio cambia después un acta de antes y rehace la
// cadena y sus sellos, solo él lo nota; y el dispositivo no lo sustituye por
// uno del registro cambiado.
test('el dispositivo anota por dónde pasa el registro al firmar un acta y al sellarse el comicio, y no suelta el que ya no está', () => {
  const { s } = fachada();
  const id = s.comicioEnFase('Votación');
  assert.equal(s.entrarConRol('Anfitrión', id), true);
  const yo = s.miNombre(), casa = s.casaActiva(), nombre = s.nombreDelComicio();
  // Copiado aquí: el de la fachada nace en su contexto, con su prototipo.
  const testigo = () => { const t = s.miTestigoDelRegistro(); return t && { ...t }; };
  assert.equal(testigo(), null, 'sin firmar nada ni ver sellarse el comicio, ninguno');
  assert.equal(s.renombrarComicio(nombre + ' de otoño'), 'ok');
  const hastaSuActa = s.actasDe(id);
  assert.deepEqual(testigo(), { de: yo, comicio: id, actas: hastaSuActa.length, eslabon: hastaSuActa.at(-1).eslabon },
    'al firmar un acta, el registro hasta ella');
  // Un acta que no se guarda no deja testigo: el almacén se llena.
  const lleno = s.guardarYa;
  s.guardarYa = () => false;
  assert.equal(s.renombrarComicio(nombre + ' de invierno'), 'sin-guardar');
  s.guardarYa = lleno;
  assert.equal(s.actasDe(id).length, hastaSuActa.length, 'el acta no se guardó');
  assert.equal(testigo()?.actas, hastaSuActa.length, 'y su testigo tampoco');

  // Quien está en la sesión al cerrarse la votación, aunque no firme nada.
  const cuentas = s.cuentasDe(casa);
  const otra = Object.keys(cuentas).find(n => n !== yo && cuentas[n].estado === 'VERIFICADA');
  s._sesion.update(z => ({ ...z, nombre: otra, puesto: 'Participante' }));
  assert.equal(testigo(), null);
  concluir(s);
  const alConcluir = s.actasDe(id);
  assert.equal(s.faseDe(id), 'Clasificación');
  assert.deepEqual(testigo(), { de: otra, comicio: id, actas: alConcluir.length, eslabon: alConcluir.at(-1).eslabon },
    'al concluir, el registro como se sirve en ese momento');
  const suyo = testigo();

  // El servicio cambia la firma de la primera acta y rehace la cadena desde
  // ella, y los dos sellos con la cadena nueva: las hojas, la cadena y los
  // sellos cuadran; el testigo, no.
  const n = s.casa(casa).registro[0].n;
  s.enCasa(casa, c => ({ ...c, registro: c.registro.map(a => a.n === n ? { ...a, firma: `${a.firma} (cambiada)` } : a) }));
  const rehecho = s.actasDe(id), sello = (x) => ({ actas: x.actas, eslabon: rehecho[x.actas - 1].eslabon });
  s.enComicio(id, c => ({ ...c,
    congelacion: { ...c.congelacion, huellas: { ...c.congelacion.huellas, registro: sello(c.congelacion.huellas.registro) } },
    cierre: { ...c.cierre, huellas: { ...c.cierre.huellas, registro: sello(c.cierre.huellas.registro) } } }));
  const publicadas = leerRegistro(s.sellado('administracion').csv);
  assert.equal(hojasQueNoSalen(publicadas) + eslabonesRotos(publicadas), 0, 'cada hoja y cada eslabón cuadran');
  const { votacion, cierre } = s.sellosDelRegistro();
  assert.ok(cuadraElSello(publicadas, votacion) && cuadraElSello(publicadas, cierre), 'y los dos sellos, rehechos');
  assert.equal(cuadraElSello(publicadas, suyo), false, 'pero el registro ya no pasa por el testigo');
  // Y lo que anote después no lo sustituye: el que guarda es la prueba.
  s._sesion.update(z => ({ ...z, nombre: yo, puesto: 'Anfitrión' }));
  assert.equal(s.renombrarComicio(nombre), 'ok');
  s._sesion.update(z => ({ ...z, nombre: otra, puesto: 'Participante' }));
  assert.deepEqual(testigo(), suyo, 'el de quien no firmó, intacto');
  s._sesion.update(z => ({ ...z, nombre: yo, puesto: 'Anfitrión' }));
  assert.equal(testigo()?.actas, hastaSuActa.length, 'y el de quien firmó, el de antes del cambio');
});

// Cerrada la votación, el dispositivo toma dos testigos, cómo acaba el libro
// y por dónde pasa el registro, y se guardan con el cierre o no se guardan. Si
// el almacén se niega, o solo le caben ellos, al recargar la votación sigue
// abierta, y no queda la prueba de un cierre que se perdió.
test('los testigos del cierre y del registro se guardan con el cierre, o ninguno', () => {
  const almacen = pestana();
  const { s, despertar } = fachada({ almacen });
  const id = s.comicioEnFase('Votación');
  const alRecargar = () => {
    const r = fachada({ almacen: pestana({ datos: new Map(almacen.datos) }) }).s;
    return [r.fase(), r.miTestigo()?.filas, r.miTestigoDelRegistro()?.eslabon];
  };
  conPestana(almacen, () => {
    assert.equal(s.entrarConRol('Anfitrión', id), true);
    despertar();
    for (const tope of [0, almacen.peso() + 400]) {
      almacen.tope = tope;
      s.viajarDias(diasHastaElCierre(s));
      assert.equal(s.fase(), 'Clasificación', 'el comicio concluye');
      assert.equal(s.guardadoFallido() && s.recargarPierdeAlgo(), true, 'pero su cierre no se guarda');
      assert.deepEqual(alRecargar(), ['Votación', undefined, undefined], `y no deja testigos, con sitio para ${tope} caracteres`);
      assert.deepEqual([s.renovarClave(), s.recargarPierdeAlgo()], ['', true], 'un acto que tampoco se guarda se deshace, y el cierre sigue por guardar');
    }
    almacen.tope = Infinity;
    despertar();
    assert.equal(s.guardadoFallido(), false);
  });
  assert.deepEqual(alRecargar(), ['Clasificación', s.comicio(id).libro.length, s.actasDe(id).at(-1).eslabon],
    'guardado, sí, sin que los actos deshechos se los hayan llevado');
});

// El olvido se lleva las pruebas de quien se va, también el testigo que su
// dispositivo acaba de anotar: el del cierre que vio escribir con su sesión
// abierta (en el `alDia` del propio olvido, si no antes).
test('el olvido se lleva también el testigo del registro que se acaba de anotar', () => {
  const { s } = fachada();
  const id = s.comicioEnFase('Votación');
  assert.equal(s.entrarConRol('Anfitrión', id), true);
  const casa = s.casaActiva(), cuentas = s.cuentasDe(casa);
  const seVa = Object.keys(cuentas).find(n => cuentas[n].estado === 'VERIFICADA' && cuentas[n].rol === 'Participante');
  s._sesion.update(z => ({ ...z, nombre: seVa, puesto: 'Participante' }));
  concluir(s);
  assert.equal(s.faseDe(id), 'Clasificación', 'concluye con su sesión abierta');
  assert.equal(s.aparte.testigosDelRegistro().filter(t => t.de === seVa).length, 1);
  assert.equal(s.ejercerElOlvido(), 'ok', 'y se olvida');
  assert.equal(s.aparte.testigosDelRegistro().filter(t => t.de === seVa).length, 0, 'no queda testigo suyo');
});

// Cada fila del libro guarda ya hecho su eslabón, y no lo rehace con cada voto:
// solo si cambia aquello de lo que sale.
test('la cadena del libro se rehace entera si parte de otra huella', () => {
  const { s } = fachada();
  const id = s.comicioEnFase('Clasificación');
  s.entrarConRol('Anfitrión', id);
  const eslabones = () => s.sellado('comparaciones').csv.split('\n').filter(l => /^"\d/.test(l)).map(l => l.split(',').at(-1));
  const antes = eslabones(), { huellas } = s.comicio(id).congelacion;
  const partir = (lista) => s.enComicio(id, c => ({ ...c, congelacion: { ...c.congelacion, huellas: { ...huellas, lista } } }));
  partir('0'.repeat(64));
  const otros = eslabones();
  assert.ok(antes.length > 100 && antes.every((eslabon, i) => eslabon !== otros[i]), 'los de sus filas, todos');
  partir(huellas.lista);
  assert.deepEqual(eslabones(), antes, 'y con la suya, los de antes');
});

// El Anfitrión de un comicio en Votación, que convoca otro en su casa (`nuevo`).
const conOtroConvocado = () => {
  const { s } = fachada(), id = s.comicioEnFase('Votación');
  assert.equal(s.entrarConRol('Anfitrión', id), true);
  const antes = Object.keys(s._comicios());
  assert.equal(s.aparte.testigosDelRegistro().length, 0, 'sin firmar nada, ningún testigo');
  assert.equal(convoca(s), 'ok');
  const nuevo = Object.keys(s._comicios()).find(c => !antes.includes(c));
  assert.ok(nuevo, 'nace un comicio');
  return { s, id, nuevo };
};

// Convocar también es firmar: la convocatoria, que es de la casa y la lee
// también el comicio de la sesión, y las actas del que nace, que lee el suyo.
// El dispositivo de quien convoca anota los dos registros.
test('quien convoca anota por dónde pasa el registro del comicio de su sesión y el del que nace', () => {
  const { s, id, nuevo } = conOtroConvocado();
  const yo = s.miNombre();
  for (const c of [id, nuevo]) {
    const registro = s.actasDe(c);
    assert.equal(registro.at(-1).actor, yo);
    assert.deepEqual({ ...s.aparte.testigosDelRegistro().find(t => t.de === yo && t.comicio === c) }, { de: yo, comicio: c, actas: registro.length, eslabon: registro.at(-1).eslabon },
      `el del comicio ${c}, hasta lo que firmó`);
  }
});

// Cada comicio publica su vista del registro de su casa (`actasDelComicio`),
// con su numeración y su cadena. Las actas de la casa salen en todas, en el
// mismo orden y con la misma sal y la misma hoja, salvo la de un olvido, cuya
// frase da el número del censo de cada comicio y el de cada acta que cambió en
// ese registro. Es lo que el README da para comparar dos registros de la misma
// casa.
test('dos registros de la misma casa llevan sus actas en el mismo orden, con la misma sal y la misma hoja salvo el olvido', () => {
  const { s, id, nuevo } = conOtroConvocado(), casa = s.casaActiva();
  // Alguien sin rol de confianza se olvida: su nombre se tacha en las actas
  // que lo llevaban, que cambian de sal y guardan la hoja.
  const cuentas = s.cuentasDe(casa), previa = s._sesion();
  const seVa = Object.keys(cuentas).filter(n => cuentas[n].estado === 'VERIFICADA' && cuentas[n].rol === 'Participante')
    .find(v => { s._sesion.set({ ...previa, nombre: v, puesto: 'Participante' }); return s.ejercerElOlvido() === 'ok'; });
  assert.ok(seVa, 'alguien sin rol de confianza se olvida');
  assert.equal(s.entrarConRol('Anfitrión', id), true);

  // Cada acta de la casa, por su sal.
  const deLaCasa = s.casa(casa).registro.filter(a => !('comicio' in a) && a.tipo !== 'marco');
  const [a, b] = [id, nuevo].map(c => s.actasDe(c));
  const [enA, enB] = [a, b].map(registro => new Map(registro.map((x, i) => [x.sal, i])));
  const donde = deLaCasa.map(({ sal }) => [enA.get(sal), enB.get(sal)]);
  assert.ok(deLaCasa.length > 0 && donde.every(([i, j]) => i !== undefined && j !== undefined),
    `las ${deLaCasa.length} actas de la casa, en los dos registros`);
  assert.ok(donde.every(([i, j], k) => k === 0 || (i > donde[k - 1][0] && j > donde[k - 1][1])), 'en el mismo orden');
  assert.ok(a.some(x => !enB.has(x.sal)) && b.some(x => !enA.has(x.sal)), 'cada uno con lo suyo, que el otro no lee');
  let olvidos = 0;
  for (const [i, j] of donde) {
    const [x, y] = [a[i], b[j]];
    const olvido = /^Ejerce el derecho al olvido/.test(x.accion);
    assert.ok(olvido || (x.hoja === y.hoja && x.accion === y.accion && x.actor === y.actor && x.fechada === y.fechada),
      `la misma acta, con la misma hoja: ${x.accion}`);
    if (olvido && x.hoja !== y.hoja) olvidos++;
  }
  assert.ok(olvidos > 0 && deLaCasa.some(acta => acta.hoja), 'salvo el olvido, que dice otra cosa en cada uno, y con actas que cambió');
});

// Lo que anula y retira un olvido en los documentos lo comprueban las
// unitarias `verificar` y `transparencia`.
test('tras el olvido de quien está en un censo publicado, su fila sigue en él, y todos la cuentan', () => {
  const { s } = fachada();
  const id = s.comicioEnFase('Votación');
  assert.equal(s.entrarConRol('Anfitrión', id), true);
  const previa = s._sesion(), cuantas = s.participantes().length;
  assert.ok(s.participantes().some(({ nombre }) => { s._sesion.set({ ...previa, nombre, puesto: 'Participante' }); return s.ejercerElOlvido() === 'ok'; }), 'alguien se olvida');
  assert.equal(s.entrarConRol('Anfitrión', id), true);
  assert.deepEqual([s.participantes().length, s.comiciosDeLaCasa().find(c => c.id === id).censo, s.filasDelCenso(id), s.sellado('participantes').csv.trimEnd().split('\n').length - 1],
    Array(4).fill(cuantas), 'una sola cifra en el Inicio, en Espacios, en Transparencia y en el documento');
});

// Dos olvidos pueden tachar la misma fila: el acta que firmó una persona sobre
// otra, o la contribución que nombra a las dos. La huella con que la cita el
// primero sigue en el registro, y con ella nadie ha de confirmar a quien se fue
// después, aunque pruebe todos los nombres de la casa.
test('las huellas de varios olvidos que tachan la misma acta y la misma contribución no confirman ningún nombre', () => {
  const { s } = fachada();
  // María González, que era Gestora, cotejó a Pedro Gómez, y la contribución de
  // Elena Ríos nombra a los dos.
  const id = '5', casa = s.casaDelComicio(id), nombres = Object.keys(s.cuentasDe(casa)), texto = 'Que María González y Pedro Gómez lleven el archivo.';
  const suya = () => s.comicio(id).contribuciones.find(p => p.id === '1');
  assert.ok(s.entrarConRol('Anfitrión', id) && s.nombrar(casa, 'María González', 'Participante') === 'ok' && suya().firmante === 'Elena Ríos');
  s.enComicio(id, c => ({ ...c, contribuciones: c.contribuciones.map(p => p.id === '1' ? { ...p, texto, hoja: hojaDeLaFila(p.sal, [p.firmante, texto]) } : p) }));
  s.viajarDias(s.diasDeFase());
  s.alDia();
  const seVa = (nombre) => {
    s._sesion.set({ nombre, puesto: 'Participante', comicio: id, modoParticipacion: false });
    assert.equal(s.ejercerElOlvido(), 'ok');
    s.entrarConRol('Anfitrión', id);
    return s.registro().at(-1).accion.match(/(?:el acta|la contribución) \d+/g);
  };
  const citas = ['María González', 'Pedro Gómez'].map(seVa), { texto: tachado } = suya();
  assert.match(citas[0].filter(c => citas[1].includes(c)).join(), /el acta.*la contribución/, 'los dos tachan algún acta y la contribución');
  // En plena Votación se lee el acta de cada olvido, pero no la sal con que cita
  // la contribución: quien la tiene delante en un duelo no prueba la firma.
  const publicado = () => ['administracion', 'participantes', 'contribuciones', 'comparaciones'].map(d => s.sellado(d).csv).join() + s.listaCongeladaCSV();
  assert.ok(s.fase() === 'Votación' && !publicado().includes(suya().sal));
  assert.deepEqual(nombresConfirmados(s, nombres), []);
  // Al concluir se publica, con las firmas. Y si después se va quien la firmó,
  // tampoco queda con qué probar que fue ella.
  s.viajarDias(diasHastaElCierre(s));
  s.alDia();
  assert.ok(publicado().includes(suya().sal));
  assert.deepEqual(nombresConfirmados(s, nombres), []);
  assert.equal(hojasQueNoSalen(leerRegistro(s.sellado('administracion').csv)) + Lista.hojasQueNoSalen(Lista.leerLista(s.sellado('contribuciones').csv),
    Libro.nombresDelCenso(s.sellado('participantes').csv), Libro.olvidosDelRegistro(s.sellado('administracion').csv)), 0, 'y todo cuadra');
  seVa('Elena Ríos');
  const huellas = new Set(publicado().match(/\b[0-9a-f]{64}\b/g)), sales = ['', s.comicio(id).semilla, ...publicado().match(/\b[0-9a-f]{32}\b/g)];
  assert.deepEqual([...nombresConfirmados(s, nombres), ...sales.filter(sal => huellas.has(hojaDeLaFila(sal, ['Elena Ríos', tachado])))], []);
});

// El acta de un olvido cita la contribución que tacha, con la huella de cómo
// queda (`filasCitadas`, en `sesion.ts`): si el validador no la
// leyera, recargar perdería la sesión entera.
test('la sesión se recupera tras un olvido que tacha un nombre en la contribución congelada de otra persona', () => {
  const almacen = pestana();
  const { s } = fachada({ almacen });
  const id = s.comicioEnFase('Publicación'), texto = 'Que Nuria Cano dirija el ensayo general.';
  conPestana(almacen, () => {
    s.entrarConRol('Anfitrión', id);
    s.enComicio(id, c => ({ ...c, contribuciones: c.contribuciones.map((p, i) => i ? p : { ...p, texto, hoja: hojaDeLaFila(p.sal, [p.firmante, texto]) }) }));
    s.viajarDias(s.diasDeFase());
    s.alDia();
    assert.equal(s.fase(), 'Votación');
    s._sesion.set({ nombre: 'Nuria Cano', puesto: 'Participante', comicio: id });
    assert.equal(s.ejercerElOlvido(), 'ok');
    assert.equal(s.casa(s.casaDelComicio(id)).registro.at(-1).contribuciones[id].length, 1, 'el acta cita la contribución tachada');
    s.guardarYa();
  });
  const otra = fachada({ almacen }).s;
  assert.equal(otra.sesionDescartada(), false);
  assert.equal(JSON.stringify(otra.estadoEntero()), JSON.stringify(s.estadoEntero()));
});

test('la cola pregunta si cabe declinar sin dar el motivo, y al firmar se exige', () => {
  const { s } = fachada();
  s.entrarConRol('Gestor', s.comicioEnFase('Votación'));
  const una = s.censoDeLaCasa().find(u => u.cuenta.estado === 'PENDIENTE').nombre;
  assert.equal(s.motivoSinDeclinar(una), null);
  assert.equal(s.motivoSinDeclinar(una, ' '), 'vacio');
  assert.equal(s.rechazarAlta(una, ''), 'vacio');
  assert.equal(s.motivoSinDeclinar(s.miNombre()), 'propio');
  assert.equal(s.motivoSinDeclinar(s.censoDeLaCasa().find(u => u.cuenta.estado === 'VERIFICADA' && u.nombre !== s.miNombre()).nombre), 'no-pendiente');
});

// Lo que guarda el dispositivo es de una cuenta en una casa, y cada prueba, de
// un comicio: lo usan varias personas, y ninguna toca lo de otra.
test('el olvido se lleva del dispositivo lo de quien se va en esa casa, y nada más; sin censo publicado, no deja fila', () => {
  const { s } = fachada();
  const id = '6', casa = s.casaDelComicio(id), seVa = 'Nuria Cano';
  const marca = (de, casa) => ({ de, casa, hasta: 1 }), leida = (de, alcance) => ({ de, puesto: 'Participante', alcance, hasta: 1 });
  const listas = {
    leido: [leida(seVa, casa), leida(seVa, '1'), leida('Ismael Prat', casa)],
    ...Object.fromEntries(['enterados', 'avisosLeidos'].map(que => [que, [marca(seVa, casa), marca(seVa, '1'), marca('Ismael Prat', casa)]])),
    ...Object.fromEntries(sesion.PRUEBAS_DEL_ESTADO.map(que => [que,
      [{ de: seVa, comicio: id }, { de: seVa, comicio: '1' }, { de: 'Ismael Prat', comicio: id }]]))
  };
  s._sesion.set({ nombre: seVa, puesto: 'Participante', comicio: id });
  for (const [que, lista] of Object.entries(listas)) s.aparte[que].set(lista);
  const apagado = (nombre, casa) => ({ casa, nombre });
  s._avisosApagados.set([apagado(seVa, casa), apagado(seVa, '1'), apagado('Ismael Prat', casa)]);
  const miembros = s.casa(casa).miembros.length;
  assert.equal(s.ejercerElOlvido(), 'ok');
  for (const [que, lista] of Object.entries(listas)) assert.deepEqual([...s.aparte[que]()], lista.slice(1), que);
  assert.deepEqual([...s._avisosApagados()], [apagado(seVa, '1'), apagado('Ismael Prat', casa)]);
  assert.equal(s.casa(casa).miembros.length, miembros - 1);
  assert.ok(!s.casa(casa).miembros.some(m => m.olvidado), 'ningún censo publicado la cita: se va sin rastro');
});

test('un documento que no se sirve, salvo el censo, va vacío y sin huella, y no se da por cambiado', () => {
  const { s } = fachada(), VACIO = ['', '', '', false];
  const sellados = (...documentos) => documentos.map((d) => { const { csv, huella, publicada, alterado } = s.sellado(d); return [csv, huella, publicada, alterado]; });
  const losDelCierre = () => sellados('contribuciones', 'comparaciones', 'referentes');
  assert.ok(s.entrarConRol('Gestor', s.comicioEnFase('Votación')));
  assert.deepEqual(losDelCierre(), [VACIO, VACIO, VACIO], 'antes del cierre');
  assert.ok(s.entrarConRol('Gestor', s.comicioEnFase('Clasificación')) && losDelCierre().every(([csv]) => csv));
  s.viajarDias(200);
  assert.deepEqual(losDelCierre(), [VACIO, VACIO, VACIO], 'cumplido el olvido programado');
  s.cerrarSesion();
  assert.deepEqual(sellados('administracion'), [VACIO], 'a quien no lee la casa');
});

test('un aviso responde a los Referentes solo mientras su clasificación se publica', () => {
  const { s } = fachada();
  s.entrarConRol('Anfitrión', s.comicioEnFase('Clasificación'));
  const motivos = () => ['casa', 'comicio', 'referentes'].map(alcance => s.motivoSinAvisar('Gracias a quienes votasteis.', alcance));
  assert.deepEqual([s.resultadosPublicos(), ...motivos()], [true, null, null, null]);
  s.viajarDias(DIAS_DE_OLVIDO);
  assert.deepEqual([s.resultadosPublicos(), ...motivos()], [false, null, null, 'sin-clasificacion']);
  assert.equal(s.avisar('Gracias a quienes votasteis.', 'referentes'), 'sin-clasificacion');
});

// Si hubo clasificación lo dice el cierre, y no lo que queda hoy. Los dos que
// firmaron en la comisión del Ateneo se van, y el otro comicio de la casa
// concluyó sin contribuciones.
test('un olvido tras el cierre ni borra la clasificación que se publicó ni da por publicada la que no hubo', () => {
  const { s } = fachada();
  s.entrarConRol('Anfitrión', '5');
  const anfitriona = s._sesion();
  assert.equal(convoca(s), 'ok');
  while (s.faseDe('7') !== 'Clasificación') s.viajarDias(7);
  const mira = () => ['5', '7'].map((comicio) => {
    s._sesion.set({ ...anfitriona, comicio });
    return [s.sinClasificacion(), s.referentes().length, s.referentesAlConcluir().length, s.motivoSinAvisar('Gracias.', 'referentes')];
  });
  assert.deepEqual(mira(), [[false, 1, 0, null], [true, 0, 0, 'sin-clasificacion']]);
  for (const nombre of ['Elena Ríos', 'Pedro Gómez']) {
    s._sesion.set({ ...anfitriona, nombre, puesto: 'Participante' });
    assert.equal(s.ejercerElOlvido(), 'ok');
  }
  assert.deepEqual(mira(), [[false, 0, 1, null], [true, 0, 0, 'sin-clasificacion']]);
});

test('cada prueba que anota el dispositivo sustituye a la suya, y no a la de otra persona ni a la de otro comicio', () => {
  for (const [fase, hacer, suyas] of [
    ['Publicación', (s) => { conSalaAbierta(s); firma(s); }, ['hojas']],
    ['Publicación', (s) => { conSalaAbierta(s); firma(s); s.retirar(); }, []],
    ['Votación', (s) => { conDueloCumplido(s); s.votar(...pareja(s)); s.viajarDias(diasHastaElCierre(s)); s.alDia(); }, ['acuses', 'testigos', 'justificantes']]
  ]) {
    const { s } = fachada();
    assert.equal(s.crearCuenta('', s.comicioEnFase(fase)), 'ok');
    const ajenas = [{ de: 'Berta Nogal', comicio: s.comicioActivo() }, { de: s.miNombre(), comicio: 'otro' }];
    for (const que of sesion.PRUEBAS_DEL_ESTADO) s.aparte[que].set(ajenas);
    hacer(s);
    for (const que of sesion.PRUEBAS_DEL_ESTADO) assert.deepEqual([...s.aparte[que]()].slice(0, 2), ajenas, que);
    // Activar la cuenta firma un acta: con ella va siempre el testigo del registro.
    assert.deepEqual(sesion.PRUEBAS_DEL_ESTADO.filter(que => s.aparte[que]().length > 2), [...suyas, 'testigosDelRegistro']);
  }
});

test('el código personal no caduca: dos meses después del cierre de la votación aún activa la cuenta', () => {
  const { s } = fachada();
  assert.equal(s.crearCuenta('', s.comicioEnFase('Votación')), 'ok');
  assert.equal(s.miCuenta().estado, 'CODIGO_EMITIDO', 'la cuenta de la DEMO tiene su código sin usar');
  concluir(s);
  s.viajarDias(60);
  assert.equal(s.fase(), 'Clasificación');
  assert.equal(s.activarConCodigo('123456'), 'ok');
});

test('cuántas altas entrarían en un ámbito se responde solo al Anfitrión, y cómo va el código de un fundador, al personal del servicio', () => {
  const { s } = fachada();
  const id = s.comicioEnFase('Votación');
  s.entrarConRol('Anfitrión', id);
  assert.ok(s.pendientesConAmbito(TODA_LA_CASA).declaran > 0);
  s.entrarConRol('Gestor', id);
  assert.deepEqual({ ...s.pendientesConAmbito(TODA_LA_CASA) }, { total: 0, declaran: 0 }, 'el Gestor coteja, pero no declara ámbitos');
  s.entrarConRol('Técnico');
  assert.equal(despliega(s), 'ok');
  assert.equal(s.codigoDelFundador('5'), 'sin-usar');
  s.entrarConRol('Anfitrión', id);
  assert.equal(s.codigoDelFundador('5'), null, 'quien no es del servicio no sabe cómo va el de otra casa');
});

test('la casa que funda la cuenta de la DEMO la guarda con su nombre, se escriba como se escriba, y no le abre otra', () => {
  for (const [escrito, guardado, puerta] of [['juan bonito bueno', 'Juan Bonito Bueno', 'activar'], [' JUAN  Bonito Buéno ', 'Juan Bonito Bueno', 'activar'],
    [' Juan  Bonito Buena', 'Juan Bonito Buena', 'cerrado']]) {
    const { s } = fachada();
    s.entrarConRol('Técnico');
    assert.equal(s.desplegar('Casa de las Eras', escrito, s.iniciosConvocables('UTC', 0, 1, false)[0]), 'ok');
    const casa = s.casaDelComicio('7');
    assert.deepEqual([...s.casa(casa).miembros.map(m => m.nombre), s.accesoParticipante(casa)], [guardado, puerta], escrito);
  }
});

test('de varios comicios convocados, el próximo Registro es el que abre antes, y las altas cierran con el último', () => {
  // Se convoquen en el orden en que se convoquen.
  for (const nombres of [['Coro de cámara', 'Coro de otoño'], ['Coro de otoño', 'Coro de cámara']]) {
    const { s } = fachada();
    s.entrarConRol('Anfitrión', s.comicioEnFase('Votación'));
    // Con otro día de cierre, sus Registros coinciden unos días.
    const [antes, despues] = [0, 3].map(dia => s.iniciosConvocables('UTC', dia, 1)[0]).sort((a, b) => a.fecha.localeCompare(b.fecha));
    const inicio = { 'Coro de cámara': antes, 'Coro de otoño': despues };
    for (const nombre of nombres) assert.equal(s.convocarComicio(nombre, inicio[nombre]), 'ok');
    assert.equal(s.proximoRegistro()?.comicio, 'Coro de cámara');
    // Desde fuera se sabe cuándo abre, y no cómo se llama.
    const casa = s.casaActiva(), dentro = s._sesion();
    s.cerrarSesion();
    assert.deepEqual([s.proximoRegistro(casa).comicio, !!s.proximoRegistro(casa).momento], ['', true]);
    s._sesion.set(dentro);
    // Dos días después, con cualquier huso, el segundo ha abierto y el primero no ha cerrado.
    s.viajarDias((Date.parse(despues.fecha) - Date.parse(s.hoy())) / 86_400_000 + 2);
    const id = (nombre) => Object.values(s._comicios()).find(c => c.nombre === nombre).id;
    assert.deepEqual(nombres.map(n => s.faseDe(id(n))), ['Registro', 'Registro']);
    assert.equal(s.cierreDeLasAltas(), s.momentoDelHito('finRegistro', false, id('Coro de otoño')));
    assert.notEqual(s.cierreDeLasAltas(), s.momentoDelHito('finRegistro', false, id('Coro de cámara')));
  }
});

test('si el Registro de otro comicio se abre antes de que acabe el que corre, o justo entonces, las altas cierran con el suyo', () => {
  const { s } = fachada();
  s.entrarConRol('Anfitrión', s.comicioEnFase('Registro'));
  const abierto = s.comicioActivo(), cierre = () => s.momentoDelHito('finRegistro', false, abierto);
  assert.equal(s.cierreDeLasAltas(), cierre());
  // Con la zona y el día de la casa, uno de los inicios que se ofrecen es el
  // instante en que se cierra el Registro abierto.
  const { huso, diaDeCierre } = s.preferenciasDeCalendario();
  const inicios = s.iniciosConvocables(huso, diaDeCierre);
  const enlaza = inicios.findIndex(c => c.limites[0] === s.calendarioDe(abierto).limites[1]);
  assert.ok(enlaza >= 0, 'el formulario ofrece un Registro que empieza cuando se cierra el abierto');
  const id = (nombre) => Object.values(s._comicios()).find(c => c.nombre === nombre).id;
  // Uno suelto, que deja una semana sin altas, no las alarga.
  assert.equal(s.convocarComicio('Suelto', inicios[enlaza + 2]), 'ok');
  assert.equal(s.cierreDeLasAltas(), cierre());
  // El que enlaza, sí; y con él, otro que enlaza con el suyo, y el suelto
  // detrás.
  assert.equal(s.convocarComicio('Enlazado', inicios[enlaza]), 'ok');
  assert.equal(s.cierreDeLasAltas(), s.momentoDelHito('finRegistro', false, id('Enlazado')));
  assert.equal(s.convocarComicio('Entre los dos', inicios[enlaza + 1]), 'ok');
  assert.equal(s.cierreDeLasAltas(), s.momentoDelHito('finRegistro', false, id('Suelto')));
  // Y es verdad: pasado el cierre del abierto, la casa las sigue admitiendo.
  s.viajarDias(8);
  assert.equal(s.faseDe(abierto), 'Verificación');
  assert.equal(s.accesoParticipante(s.casaActiva()), 'crear');
});

// A la Gestora del Ateneo la alcanza la asamblea, y la comisión, no.
test('la agenda sabe si el comicio deja sin sala a quien la descarga', () => {
  const { s } = fachada();
  assert.deepEqual(['1', '5'].map(id => { s.entrarConRol('Gestor', id); return s.datosDeLaAgenda().sinSala; }), [false, true]);
  // Un alta en la cola aún puede entrar en el censo; declinada, no.
  s.crearCuenta('General', '3', 'H4PDW6');
  const quien = s.miNombre(), enLaCola = s.datosDeLaAgenda().sinSala;
  s.entrarConRol('Gestor', '3');
  assert.equal(s.rechazarAlta(quien, 'No figura en el libro de socios'), 'ok');
  s.crearCuenta('', '3');
  assert.deepEqual([enLaCola, s.datosDeLaAgenda().sinSala], [false, true]);
});

test('a quien vuelve a Participante se le dice qué cargo deja', () => {
  const { s } = fachada();
  const id = s.comicioEnFase('Votación');
  s.entrarConRol('Anfitrión', id);
  for (const rol of ['Gestor', 'Participante']) assert.equal(s.nombrar(s.casaActiva(), 'Elena Ríos', rol), 'ok');
  s._sesion.set({ nombre: 'Elena Ríos', puesto: 'Participante', comicio: id });
  assert.deepEqual(s.actasQueMeConciernen().map(a => [a.acta.rol, a.cargoQueDeja]), [['Gestor', undefined], ['Participante', 'Gestor']]);
});

test('de cada acta que concierne a quien mira se sabe si la lleva el registro de su comicio', () => {
  const { s } = fachada();
  const desde = (nombre, puesto, comicio) => {
    s._sesion.set({ nombre, puesto, comicio });
    return s.actasQueMeConciernen().map(a => `${a.acta.tipo} ${a.enEsteRegistro}`);
  };
  // La del ámbito de la junta solo está en el suyo; la del vínculo, en los dos.
  s.entrarConRol('Anfitrión', '6');
  const anfitriona = s.miNombre(), votos = s.comicio('6').config.votosPorParticipante;
  assert.equal(s.declararAmbito('6', { vinculos: null, incluidos: [], excluidos: ['Ismael Prat'] }), 'ok');
  assert.equal(s.cotejarVinculo('Ismael Prat', 'Cuerda de tenores'), 'ok');
  assert.deepEqual(['6', '2'].map(c => desde('Ismael Prat', 'Participante', c)), [['ambito true', 'cotejo true'], ['ambito false', 'cotejo true']]);
  // Y la de un marco no está en el de un comicio convocado después.
  s.entrarConRol('Propietario');
  assert.equal(s.configurarServicio({ votosMax: votos - 1 }), 'ok');
  s.entrarConRol('Anfitrión', '6');
  const { huso, diaDeCierre } = s.preferenciasDeCalendario();
  assert.equal(s.convocarComicio('Gala de verano', s.iniciosConvocables(huso, diaDeCierre)[0]), 'ok');
  const gala = Object.values(s._comicios()).find(c => c.nombre === 'Gala de verano').id;
  assert.deepEqual(['6', gala].map(c => desde(anfitriona, 'Anfitrión', c)), [['marco true'], ['marco false']]);
});

test('de un acta del servicio se escribe a la Dirección, siga o no en su puesto quien la firmó', () => {
  const { s } = fachada();
  // El Técnico, que tiene su cuenta en el Ateneo, releva allí y en la Coral.
  s.entrarConRol('Técnico');
  const tecnico = s.miNombre(), relevadas = [];
  for (const [comicio, casa, nombre] of [['1', '1', 'María González'], ['6', '2', 'Tomás Vela']]) {
    assert.equal(s.visitarComicio(comicio, 'Revisión de soporte'), 'ok');
    relevadas.push([s.anfitrionDe(casa), comicio]);
    assert.equal(s.nombrar(casa, nombre, 'Anfitrión', 'No contesta desde hace un mes'), 'ok');
    assert.equal(s.terminarVisita(), 'ok');
  }
  // Y en Puente Verde, un Gestor corrige un vínculo antes de ser Técnico.
  s.entrarConRol('Gestor', '4');
  const gestor = s.miNombre(), [vecina] = s.censoDeLaCasa().filter(u => u.cuenta.rol === 'Participante' && u.vinculo).map(u => u.nombre);
  assert.equal(s.cotejarVinculo(vecina, 'Escalera nueva'), 'ok');
  const destinos = () => [...relevadas, [vecina, '4']].map(([nombre, comicio]) => {
    s._sesion.set({ nombre, puesto: 'Participante', comicio });
    return s.actasQueMeConciernen().map(a => `${a.acta.tipo}: ${a.escribir?.para}`);
  });
  const alServicio = ['relevo: Dirección de Zovilop', 'visita: Dirección de Zovilop'];
  assert.deepEqual(destinos(), [alServicio, alServicio, [`cotejo: ${gestor}`]]);
  s.entrarConRol('Propietario');
  assert.equal(s.nombrar('1', tecnico, 'Participante'), 'ok');
  assert.equal(s.nombrar('4', gestor, 'Técnico'), 'ok');
  assert.deepEqual(destinos(), [alServicio, alServicio, ['cotejo: Dirección de Zovilop']]);
});
