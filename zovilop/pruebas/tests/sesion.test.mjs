// El validador del estado guardado, que es la única entrada del servicio.
//
// Lo que la DEMO recuerda vuelve de `sessionStorage` como JSON sin tipos, y
// alimenta documentos que se publican con su huella; `sesion.ts` separa un
// estado guardado de uno inventado. Se ejecuta sin navegador, en cada subida.
//
// Se comprueba que el validador acepta lo que debe y rechaza lo demás, claves
// desconocidas incluidas, y que reclama cada campo de lo que el servicio
// guarda: las tres capas de `Estado`, cada casa y cada comicio (`tipos.ts`).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { conPestana, pestana } from './arnes.mjs';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import {
  sesionValida, motivoDeRechazo, restaurarEstado,
  CLAVE_ESTADO, VERSION_DEL_ESTADO, CLAVE_BORRADORES, CLAVE_MENSAJES, CLAVE_FORMULARIOS, CLAVE_LEIDO, CLAVE_ACUSES, CLAVE_SALA_MONTADA, CLAVE_SEGUIDA,
  leerGuardado, guardarEn, guardarJuntas, sustituirLaSesion, estadoGuardado, descartarEstado, tomarSesionSeguida,
  revisarBorradores, revisarMensajes, revisarFormularios, revisarLeido, revisarAcuses, revisarHojas, revisarTestigos, revisarJustificantes, revisarTestigosDelRegistro,
  revisarAparte
} from '../../src/services/sesion.ts';
import { crearCalendario } from '../../src/services/calendario.ts';
import { liquidar } from '../../src/services/factura.ts';

// Un estado válido, nuevo en cada llamada, para que un caso no contamine otro:
// una casa con una persona, un comicio suyo y ella dentro, como Participante.
const HORA = Date.UTC(2026, 0, 1);
// La semilla del comicio y su huella, la que compromete su acta.
const SEMILLA = '0123456789abcdef'.repeat(4);
const HUELLA = createHash('sha256').update(SEMILLA).digest('hex');
// La configuración con que nace el comicio, como la dice su acta.
const CIFRAS = '20 votos por participante, un máximo de 500 caracteres y un umbral de participación del 50 %';
// El alta de quien ya activó su cuenta, y en cada otro estado, con lo que firma
// el acto que la deja así y nada de los demás. Cada «cuándo» del alta es un
// instante: la hora de su acta.
const COTEJADA = { cotejadaPor: 'Bea', activada: Date.UTC(2025, 11, 1, 10) };
const EMITIDO = { emitidoPor: 'Tomás', emitido: Date.UTC(2026, 0, 1, 10) };
const ACTIVADA = { estado: 'VERIFICADA', ...COTEJADA };
const EN_LA_COLA = { estado: 'PENDIENTE' };
const CON_CODIGO = { estado: 'CODIGO_EMITIDO', codigo: '123456', ...EMITIDO };
const DECLINADA = { estado: 'RECHAZADA', declinadaPor: 'Tomás', declinada: Date.UTC(2026, 0, 2, 10), motivo: 'No consta' };
// Un miembro de una casa: su fila, su nombre, su vínculo, su rol y su alta.
const miembro = (id, nombre, mas = {}) => ({ id, nombre, vinculo: '', rol: 'Participante', alta: { ...ACTIVADA }, ...mas });
const tecnico = () => miembro(2, 'Teo', { rol: 'Técnico' });
// Una contribución vigente y una retirada; y del libro, un voto y una fila
// anulada.
const VIGENTE = { id: '1', firmada: 0, estado: 'vigente', firmante: 'Ana', texto: 'texto', sal: '0f'.repeat(16), hoja: 'ab'.repeat(32) };
const RETIRADA = { id: '1', firmada: 0, estado: 'retirada', hoja: 'ab'.repeat(32) };
const VOTO = { n: 2, duelo: 1, votante: 'Ana', fechada: HORA, tipo: 'voto', gana: '2', sal: '0f'.repeat(16) };
const ANULADA = { n: 1, duelo: 1, fechada: HORA, tipo: 'anulado' };
// Un acta del registro, que es de la casa: su ordinal, su tipo y lo que dice. Y
// las tres con que nace un comicio: su calendario, su semilla y su
// configuración.
const acta = (n, tipo, mas = {}) => ({ n, fechada: HORA, firma: 'Ana', tipo, ...mas });
const alNacer = (n, comicio) => [acta(n, 'calendario', { comicio }), acta(n + 1, 'semilla', { comicio, huella: HUELLA }),
  acta(n + 2, 'configuracion-al-nacer', { comicio, cifras: CIFRAS })];
const valida = () => ({
  version: VERSION_DEL_ESTADO,
  servicio: {
    marco: {
      precioMaxPorUsuario: 1, umbralParticipacionMin: 50, votosMin: 10, votosMax: 30,
      caracteresMin: 100, caracteresMax: 1000, moneda: 'EUR'
    },
    casas: {
      o1: {
        id: 'o1', nombre: 'Casa', claveDeAlta: 'K7MQ4R',
        miembros: [miembro(1, 'Ana')],
        visita: null, correo: [], avisos: [],
        registro: [acta(1, 'alta'), ...alNacer(2, 's1')]
      }
    },
    comicios: {
      s1: {
        id: 's1', casa: 'o1', nombre: 'Comicio', enunciado: '', convocado: 0,
        // Releído como de `sessionStorage`, no congelado, para poder torcerlo.
        calendario: JSON.parse(JSON.stringify(crearCalendario({ fecha: '2025-12-07', huso: 'Europe/Madrid', diaDeCierre: 0 }))),
        config: { votosPorParticipante: 20, maxCaracteres: 500, umbralParticipacion: 50 },
        ambito: { vinculos: null, incluidos: [], excluidos: [] },
        salasDeFirma: {},
        contribuciones: [{ ...VIGENTE }],
        libro: [{ n: 1, duelo: 1, votante: 'Ana', fechada: HORA, tipo: 'emparejamiento', contendientes: ['1', '2'], sal: '0f'.repeat(16) }],
        semilla: SEMILLA,
        extracciones: {},
        congelacion: null, cierre: null
      }
    },
    correo: [],
    avisosApagados: [{ casa: 'o1', nombre: 'Ana' }]
  },
  sesion: { nombre: 'Ana', puesto: 'Participante', comicio: 's1', modoParticipacion: false },
  demo: { desfaseDias: null, conEfectos: false }
});
// La casa y el comicio de ese estado, y los caminos con que el validador los
// nombra. Y Ana, su único miembro.
const casa = (s, id = 'o1') => s.servicio.casas[id];
const ana = (s) => casa(s).miembros[0];
const comicio = (s, id = 's1') => s.servicio.comicios[id];
const EN_LA_CASA = 'forma: servicio.casas.o1.';
const EN_EL_COMICIO = 'forma: servicio.comicios.s1.';

// Un mensaje bien formado, entre dos miembros de la casa, y otro entre dos del
// personal, que guarda el servicio, para ponerles o torcerles un campo.
const MENSAJE = { id: 'm1', de: { miembro: 'Ana' }, para: { miembro: 'Bea' }, grupo: 'gestores', cuerpo: 'Hola', enviado: 0 };
const DEL_PERSONAL = { ...MENSAJE, de: { personal: 'Ana' }, para: { personal: 'Bea' } };
// La sesión de la Dirección, que no entra en ningún comicio.
const LA_DIRECCION = { nombre: 'Dirección de Zovilop', puesto: 'Propietario', comicio: null };
// Un aviso de la casa, a toda ella, como lo sembraría la DEMO: sin la hora
// real en que se escribió.
const AVISO = { id: 'a1', firma: 'Ana', enviado: 0, cuerpo: 'Mañana, ensayo general.', comicio: null, referentes: false };

// La congelación de un comicio que ya vota y el cierre de uno concluido, con
// lo que cada caso quiera cambiarles.
const congelada = (cambios = {}) => ({
  censo: [{ fila: 1, vinculo: '', numero: 1 }], contribuciones: { 1: 1 },
  huellas: { lista: 'abc', censo: 'def', registro: { actas: 2, eslabon: 'ab'.repeat(32) } }, candidatos: 21, encuentros: 375, ratio: 15, umbral: 60, ...cambios
});
const liquidada = (cambios = {}) => ({
  usuarios: 1, publicaciones: 1, votos: 1, limite: 1,
  expresion: 1, juicio: 1, media: 1, precioMaxPorUsuario: 1, precio: 1, ...cambios
});
const cerrado = (cambios = {}) => ({
  liquidacion: liquidada(), participacion: { conVoto: [1], votaron: [1] },
  huellas: { comparaciones: 'abc', contribuciones: 'def', referentes: 'ghi', registro: { actas: 2, eslabon: 'ab'.repeat(32) } },
  casa: 'Casa', comicio: 'Comicio', anuladas: 0, referentes: [{ estable: 'c1', aFavor: 3, enContra: 1, vistas: 4 }], ...cambios
});

// Otro comicio, en la misma casa o en una segunda, con una persona suya, y
// con su acta de nacimiento en el registro de su casa.
const conOtroComicio = (s, { casa: de = 'o1', config = {}, publicaciones = [] } = {}) => {
  if (de !== 'o1') {
    s.servicio.casas[de] = { id: de, nombre: 'Otra casa', claveDeAlta: 'K7MQ4S',
      miembros: [miembro(1, 'Berta')], visita: null, correo: [], avisos: [], registro: [] };
  }
  s.servicio.comicios.s2 = { ...JSON.parse(JSON.stringify(comicio(s))), id: 's2', casa: de,
    config: { ...comicio(s).config, ...config }, contribuciones: publicaciones, libro: [] };
  const registro = s.servicio.casas[de].registro;
  registro.push(...alNacer(registro.length + 1, 's2'));
};

// Lo que más se tuerce, con lo que cambie cada caso: la primera acta, otra al
// final o todas las de un tipo, la congelación y el cierre. Y lo mismo sin un
// campo.
const conActa = (tipo, mas) => s => { casa(s).registro[0] = acta(1, tipo, mas); };
const conOtraActa = (tipo, mas) => s => { casa(s).registro.push(acta(5, tipo, mas)); };
const sinActas = (tipo) => s => { casa(s).registro = casa(s).registro.filter(a => a.tipo !== tipo); };
const congelar = (cambios) => s => { comicio(s).congelacion = congelada(cambios); };
const cerrar = (cambios) => s => { comicio(s).cierre = cerrado(cambios); };
const sin = (campo, { [campo]: _, ...resto }) => resto;
// El acta de un olvido, que cita las que cambió con la huella de cada una.
const olvidoQueCita = (...cita) => conOtraActa('olvido', { firma: 'Identidad olvidada', numeros: {}, filas: {},
  actas: cita.map(numero => ({ numero, huella: 'cd'.repeat(32) })) });

// Que el validador rechace `s`, y por la regla que se espera: un caso con una
// sola cosa torcida podría aprobar por otra regla que la que nombra, y quitar
// la suya no lo haría fallar. El motivo es el camino del campo sin su forma, o
// la regla que incumple (`motivoDeRechazo`).
const rechaza = (s, motivo, que) => {
  assert.equal(sesionValida(s), false, `${que} debería tumbarlo`);
  assert.equal(motivoDeRechazo(s), motivo, `${que}: lo tumba otra regla que la suya`);
};
// Cada caso de una tabla: torcer un estado válido y ver por qué cae.
const cadaUnoCae = (casos) => {
  for (const [que, [romper, motivo]] of Object.entries(casos)) {
    const s = valida();
    romper(s);
    rechaza(s, motivo, que);
  }
};
const cadaUnoEntra = (casos) => {
  for (const [que, poner] of Object.entries(casos)) {
    const s = valida();
    poner(s);
    assert.equal(motivoDeRechazo(s), null, `${que} debería seguir entrando`);
  }
};

test('el estado bien formado se acepta', () => {
  assert.equal(sesionValida(valida()), true);
  assert.equal(motivoDeRechazo(valida()), null);
});

// `JSON.parse` puede devolver cualquier cosa.
test('lo que no es un objeto no pasa', () => {
  for (const basura of [null, undefined, 42, 'estado', [], true]) {
    assert.equal(sesionValida(basura), false, `debería rechazar ${JSON.stringify(basura)}`);
  }
});

// Lo que cierra `forma`: una clave no listada, en cada nivel.
test('una clave que el validador no conoce tumba la restauración, en cualquier nivel', () => {
  cadaUnoCae({
    'la raíz': [s => { s.campoQueNadieLista = true; }, 'forma: campoQueNadieLista (de más)'],
    'lo del servicio': [s => { s.servicio.campoQueNadieLista = true; }, 'forma: servicio.campoQueNadieLista (de más)'],
    'una contribución': [s => { comicio(s).contribuciones[0].pesoFalso = 99; }, EN_EL_COMICIO + 'contribuciones.0.pesoFalso (de más)'],
    'una fila del libro': [s => { comicio(s).libro[0].gananciaExtra = 1; }, EN_EL_COMICIO + 'libro.0.gananciaExtra (de más)'],
    'un acta': [s => { casa(s).registro[0].sujeto = 'Berta'; }, EN_LA_CASA + 'registro.0.sujeto (de más)'],
    'un miembro': [s => { ana(s).rolOculto = 'Propietario'; }, EN_LA_CASA + 'miembros.0.rolOculto (de más)'],
    'su alta': [s => { ana(s).alta.verificadaPorMi = true; }, EN_LA_CASA + 'miembros.0.alta.verificadaPorMi (de más)'],
    'una casa': [s => { casa(s).tarifaPropia = 0; }, EN_LA_CASA + 'tarifaPropia (de más)'],
    'la configuración del comicio': [s => { comicio(s).config.plazoSecreto = 1; }, EN_EL_COMICIO + 'config.plazoSecreto (de más)'],
    'el marco del servicio': [s => { s.servicio.marco.precioSecreto = -1; }, 'forma: servicio.marco.precioSecreto (de más)'],
    'un comicio': [s => { comicio(s).fasePropia = 'Votación'; }, EN_EL_COMICIO + 'fasePropia (de más)'],
    'la sesión': [s => { s.sesion.deIncognito = true; }, 'forma: sesion.deIncognito (de más)'],
    'el reloj de la DEMO': [s => { s.demo.horaFija = '12:00'; }, 'forma: demo.horaFija (de más)'],
    // Lo que se deriva no se guarda: fase y fechas salen del calendario, el
    // plazo del olvido es una constante, y el Anfitrión de un comicio es el de
    // su casa.
    'las fechas, copiadas en la configuración': [s => { comicio(s).config.finVotacion = '2026-01-04'; }, EN_EL_COMICIO + 'config.finVotacion (de más)'],
    'el plazo del olvido, copiado en la configuración': [s => { comicio(s).config.diasOlvido = 180; }, EN_EL_COMICIO + 'config.diasOlvido (de más)'],
    'el plazo del olvido en otro comicio': [s => { conOtroComicio(s, { config: { diasOlvido: 180 } }); }, 'forma: servicio.comicios.s2.config.diasOlvido (de más)'],
    'la fase escrita en el comicio': [s => { comicio(s).fase = 'Votación'; }, EN_EL_COMICIO + 'fase (de más)'],
    'el Anfitrión escrito en el comicio': [s => { comicio(s).anfitrion = 'Ana'; }, EN_EL_COMICIO + 'anfitrion (de más)'],
    'el ámbito de un comicio': [s => { comicio(s).ambito.todos = true; }, EN_EL_COMICIO + 'ambito.todos (de más)'],
    // La visita la dice su comicio, y el día fijado, el desfase.
    'la visita, escrita en la sesión del Técnico': [s => { s.sesion.soporteConectado = true; }, 'forma: sesion.soporteConectado (de más)'],
    'el día fijado, que ya dice el desfase': [s => { s.demo.diaFijado = true; }, 'forma: demo.diaFijado (de más)'],
    // Ni un guion bajo, ni lo que todo objeto hereda, ni un «__proto__» propio
    // como lo deja `JSON.parse`.
    'una clave con guion bajo': [s => { s._sinListar = 1; }, 'forma: _sinListar (de más)'],
    'una clave que se llama como lo que todo objeto hereda': [s => { s.constructor = 1; }, 'forma: constructor (de más)'],
    'un «__proto__» propio': [s => { Object.defineProperty(s, '__proto__', { value: {}, enumerable: true }); }, 'forma: __proto__ (de más)']
  });
});

// Los opcionales listados siguen entrando: rechazar de más borraría el estado
// de quien ejerció el derecho al olvido o declaró un vínculo.
test('los campos opcionales listados siguen entrando', () => {
  cadaUnoEntra({
    'una contribución retirada': s => { comicio(s).contribuciones[0] = { ...RETIRADA }; },
    'con su fila del censo': s => { comicio(s).contribuciones[0] = { ...RETIRADA, fila: 7 }; },
    'una vigente que perdió su sal por un olvido de antes de congelarse la lista': s => { delete comicio(s).contribuciones[0].sal; },
    'un voto en el libro, con el duelo de su emparejamiento': s => { comicio(s).libro.push({ ...VOTO }); },
    'un vínculo declarado': s => { ana(s).vinculoDeclarado = 'Coro'; },
    'una fila de libro anulada': s => { comicio(s).libro[0] = { ...ANULADA }; },
    'con su fila del censo y la hora en que se sirvió': s => { comicio(s).libro[0] = { ...ANULADA, fila: 2, escrita: HORA }; },
    'con la hoja que tenía la fila': s => { comicio(s).libro[0] = { ...ANULADA, fila: 2, hoja: 'ab'.repeat(32) }; },
    'una fila de libro con la hora real en que se escribió': s => { comicio(s).libro[0].escrita = HORA; },
    'un acta con la hora real en que se escribió': s => { casa(s).registro[0].escrita = HORA; },
    // Cada tipo de acta, con lo que dice y nada más; las que llevan un dato
    // optativo, con él y sin él.
    'un acta de cada tipo': s => {
      casa(s).registro = [
        { tipo: 'despliegue', casa: 'Coral', fundador: 'Ana' }, { tipo: 'alta' },
        { tipo: 'cotejo', sujeto: 'Ana', vinculo: 'Coro' }, { tipo: 'cotejo', sujeto: 'Ana', vinculo: 'Junta', anterior: 'Coro' },
        { tipo: 'codigo', sujeto: 'Ana' }, { tipo: 'activacion' }, { tipo: 'codigo-agotado' },
        { tipo: 'declinacion', sujeto: 'Ana', motivo: 'Sin vínculo' }, { tipo: 'vuelta-a-la-cola', sujeto: 'Ana' },
        { tipo: 'cargo', sujeto: 'Ana', rol: 'Gestor' }, { tipo: 'relevo', sujeto: 'Ana', motivo: '' }, { tipo: 'clave' },
        { tipo: 'nombre-de-la-casa', antes: 'Coral', ahora: 'Coro' }, { tipo: 'visita', casa: 'Coral', motivo: 'Sin Anfitrión' }, { tipo: 'visita' },
        { tipo: 'olvido', numeros: {}, filas: {} }, { tipo: 'olvido', numeros: { s1: 7 }, filas: { s1: 12 } }, { tipo: 'convocatoria', nombre: 'Presupuesto' },
        { tipo: 'ambito', comicio: 's1', descripcion: 'Toda la organización' }, { tipo: 'ambito', comicio: 's1', descripcion: 'Coro', nombre: 'Presupuesto' },
        { tipo: 'nombre-del-comicio', comicio: 's1', antes: 'Primer comicio', ahora: 'Asamblea' }, { tipo: 'configuracion', comicio: 's1', cambios: 'umbral de participación del 60 % al 50 %' },
        { tipo: 'enunciado', comicio: 's1', texto: '¿Qué cambiamos?' }, { tipo: 'enunciado', comicio: 's1', texto: '' },
        { tipo: 'calendario', comicio: 's1' }, { tipo: 'semilla', comicio: 's1', huella: HUELLA },
        { tipo: 'configuracion-al-nacer', comicio: 's1', cifras: CIFRAS }, { tipo: 'marco', cambios: 'precio máximo de 1 € a 2 €' }
      ].map(({ tipo, ...datos }, i) => acta(i + 1, tipo, datos));
    },
    'un comicio congelado, con el vínculo y el número de cada fila y la cadencia del sorteo': congelar(),
    'un código emitido': s => { ana(s).alta = { ...CON_CODIGO }; },
    'un comicio concluido, con su cuenta, su participación y sus huellas': cerrar(),
    'una cuenta rechazada, con quién, cuándo y por qué': s => { ana(s).alta = { ...DECLINADA }; },
    'un cierre con las filas del libro que ya iban anuladas': cerrar({ anuladas: 8 }),
    'un código con intentos fallidos': s => { ana(s).alta = { ...CON_CODIGO, fallos: 3 }; },
    'un alta en la cola, sin más que su puesto': s => { ana(s).alta = { ...EN_LA_COLA }; },
    'un alta devuelta a la cola por agotar los intentos': s => { ana(s).alta = { ...EN_LA_COLA, codigoAnulado: Date.UTC(2026, 0, 3, 10) }; },
    'una declinada a la que antes se le anuló un código': s => { ana(s).alta = { ...DECLINADA, codigoAnulado: Date.UTC(2026, 0, 1, 10) }; },
    // La visita es de la casa: sigue anunciada aunque su Técnico no esté en
    // sesión, porque cambió de puesto sin cerrarla.
    'una visita de soporte anunciada en la casa': s => {
      casa(s).miembros.push(tecnico());
      casa(s).visita = { tecnico: 'Teo', desde: 0, motivo: 'Sin Anfitrión' };
    },
    'una sala de publicación abierta, con su hora': s => { comicio(s).salasDeFirma = { Ana: HORA }; },
    'un mensaje que escribe el servicio, en respuesta a otro': s => {
      casa(s).correo = [{ ...MENSAJE, id: 'm0' }, { ...MENSAJE, id: 'm1', de: { personal: 'Tomás' }, respondeA: 'm0' }];
    },
    'un mensaje con la hora real en que se escribió': s => { casa(s).correo = [{ ...MENSAJE, escrita: HORA }]; },
    'un mensaje al servicio': s => { casa(s).correo = [{ ...MENSAJE, para: { personal: 'Tomás' } }]; },
    'un mensaje entre el personal, que guarda el servicio': s => { s.servicio.correo = [{ ...DEL_PERSONAL }]; },
    // Los avisos de la casa: a toda ella, de uno de sus comicios y la
    // respuesta a sus Referentes; el escrito en la DEMO, con su hora real.
    'los avisos de la casa, de ella, de su comicio y a sus Referentes': s => {
      casa(s).avisos = [{ ...AVISO }, { ...AVISO, id: 'a2', comicio: 's1', escrita: HORA }, { ...AVISO, id: 'a3', comicio: 's1', referentes: true, cuerpo: 'Gracias.\nLo haremos.' }];
    },
    'el día de la DEMO movido, con rastro': s => { s.demo = { desfaseDias: 3, conEfectos: true }; },
    'el día de la DEMO fijado en hoy': s => { s.demo.desfaseDias = 0; }
  });
});

// Lo que escribe `liquidar` al concluir un comicio pasa el validador, con cada
// tarifa (también sin declarar): un campo nuevo sin listar descartaría toda
// sesión con un comicio concluido.
test('la cuenta que cierra la factura vuelve de la pestaña', () => {
  const actividades = [{ usuarios: 3, publicaciones: 2, votos: 4, limite: 2 }, { usuarios: 0, publicaciones: 0, votos: 0, limite: 0 }];
  for (const actividad of actividades) {
    for (const tarifa of [1, 0.35, 0, NaN, undefined]) {
      const s = valida();
      cerrar({ liquidacion: JSON.parse(JSON.stringify(liquidar(actividad, tarifa))) })(s);
      assert.equal(sesionValida(s), true, `con ${actividad.usuarios} asientos y la tarifa ${tarifa}`);
    }
  }
});

// Las formas, no solo los nombres.
test('un campo listado con el tipo cambiado no pasa', () => {
  cadaUnoCae({
    'un estado de contribución que no existe': [s => { comicio(s).contribuciones[0].estado = 'borrada'; }, EN_EL_COMICIO + 'contribuciones.0.estado'],
    'una contribución retirada que conserva el texto': [s => { comicio(s).contribuciones[0] = { ...RETIRADA, texto: 'texto' }; }, EN_EL_COMICIO + 'contribuciones.0.texto (de más)'],
    'una contribución retirada que conserva la firma': [s => { comicio(s).contribuciones[0] = { ...RETIRADA, firmante: 'Ana' }; }, EN_EL_COMICIO + 'contribuciones.0.firmante (de más)'],
    'una contribución vigente sin texto': [s => { delete comicio(s).contribuciones[0].texto; }, EN_EL_COMICIO + 'contribuciones.0.texto (falta)'],
    'un acto del libro que no existe': [s => { comicio(s).libro[0].tipo = 'empate'; }, EN_EL_COMICIO + 'libro.0.tipo'],
    'un tipo de acta que no existe': [s => { casa(s).registro[0].tipo = 'acceso'; }, EN_LA_CASA + 'registro.0.tipo'],
    'un acta sin tipo': [s => { delete casa(s).registro[0].tipo; }, EN_LA_CASA + 'registro.0.tipo'],
    'un acta sin quien la firma': [s => { delete casa(s).registro[0].firma; }, EN_LA_CASA + 'registro.0.firma (falta)'],
    'un cotejo sin vínculo': [conActa('cotejo', { sujeto: 'Berta' }), EN_LA_CASA + 'registro.0.vinculo (falta)'],
    'un nombramiento con un rol que no existe': [conActa('cargo', { sujeto: 'Berta', rol: 'Jefe' }), EN_LA_CASA + 'registro.0.rol'],
    'un olvido con el número cero': [conActa('olvido', { numeros: { s1: 0 }, filas: { s1: 0 } }), EN_LA_CASA + 'registro.0.numeros.s1'],
    'un olvido sin sus números, ni siquiera vacíos': [conActa('olvido', { filas: {} }), EN_LA_CASA + 'registro.0.numeros (falta)'],
    'un olvido con un número suelto, además de los de cada comicio': [conActa('olvido', { numeros: {}, filas: {}, numero: 7 }), EN_LA_CASA + 'registro.0.numero (de más)'],
    'un olvido sin la fila del libro de un comicio en que tenía número': [conActa('olvido', { numeros: { s1: 7 }, filas: {} }), EN_LA_CASA + 'registro.0.filas'],
    'una visita que empieza sin su motivo': [conActa('visita', { casa: 'Coral' }), EN_LA_CASA + 'registro.0.motivo'],
    'una configuración que no dice qué cambia': [conActa('configuracion', { comicio: 's1', cambios: '' }), EN_LA_CASA + 'registro.0.cambios'],
    'un ámbito sin ningún vínculo': [s => { comicio(s).ambito.vinculos = []; }, EN_EL_COMICIO + 'ambito.vinculos.(ninguno)'],
    'un olvido con una fila negativa': [conActa('olvido', { numeros: { s1: 7 }, filas: { s1: -1 } }), EN_LA_CASA + 'registro.0.filas.s1'],
    'un olvido que cita un acta sin su huella': [conActa('olvido', { numeros: {}, filas: {}, actas: [{ numero: 3 }] }), EN_LA_CASA + 'registro.0.actas'],
    'un olvido con una contribución tachada sin huella': [conActa('olvido', { numeros: {}, filas: {}, contribuciones: { s1: [{ numero: 3, huella: 'x' }] } }),
      EN_LA_CASA + 'registro.0.contribuciones.s1'],
    'un acta del calendario que copia sus fechas': [s => { casa(s).registro[1].compromiso = 'Fija el calendario'; }, EN_LA_CASA + 'registro.1.compromiso (de más)'],
    'un acta de un comicio que no dice de cuál': [s => { delete casa(s).registro[1].comicio; }, EN_LA_CASA + 'registro.1.comicio (falta)'],
    // La huella de la semilla, como la escribe `sha256`: otra forma no casaría
    // con ninguna semilla.
    'el acta de la semilla sin su huella': [s => { delete casa(s).registro[2].huella; }, EN_LA_CASA + 'registro.2.huella (falta)'],
    'el acta de la semilla con la huella en mayúsculas': [s => { casa(s).registro[2].huella = HUELLA.toUpperCase(); }, EN_LA_CASA + 'registro.2.huella'],
    'el acta de la semilla con un dígito de más en su huella': [s => { casa(s).registro[2].huella = HUELLA + '0'; }, EN_LA_CASA + 'registro.2.huella'],
    'un acta de la casa que nombra un comicio': [s => { casa(s).registro[0].comicio = 's1'; }, EN_LA_CASA + 'registro.0.comicio (de más)'],
    'un olvido con el número en un comicio y la fila en otro': [s => {
      casa(s).registro[0] = { n: 1, fechada: HORA, firma: 'Ana', tipo: 'olvido', numeros: { s1: 7 }, filas: { s2: 0 } };
    }, EN_LA_CASA + 'registro.0.filas'],
    'un olvido que tacha dos veces la misma contribución': [s => {
      casa(s).registro[0] = { n: 1, fechada: HORA, firma: 'Ana', tipo: 'olvido', numeros: {}, filas: {},
        contribuciones: { s1: [{ numero: 3, huella: HUELLA }, { numero: 3, huella: HUELLA }] } };
    }, EN_LA_CASA + 'registro.0.contribuciones.s1'],
    'un sello del registro con actas y sin eslabón': [s => { comicio(s).congelacion = congelada(); comicio(s).congelacion.huellas.registro.eslabon = ''; },
      EN_EL_COMICIO + 'congelacion.huellas.registro.eslabon'],
    'un sello del registro sin ninguna acta': [s => { comicio(s).congelacion = congelada(); comicio(s).congelacion.huellas.registro.actas = 0; },
      EN_EL_COMICIO + 'congelacion.huellas.registro.actas'],
    'un miembro con una fila negativa': [s => { ana(s).id = -1; }, EN_LA_CASA + 'miembros.0.id'],
    'un alta que cotejó un número, y no un nombre': [s => { ana(s).alta.cotejadaPor = 7; }, EN_LA_CASA + 'miembros.0.alta.cotejadaPor'],
    'un emparejamiento de tres': [s => { comicio(s).libro[0].contendientes = ['1', '2', '3']; }, EN_EL_COMICIO + 'libro.0.contendientes'],
    'un emparejamiento con un contendiente que no es un identificador': [s => { comicio(s).libro[0].contendientes = ['1', '2 3']; }, EN_EL_COMICIO + 'libro.0.contendientes.1'],
    'un voto sin ganador': [s => { comicio(s).libro.push(sin('gana', VOTO)); }, EN_EL_COMICIO + 'libro.1.gana (falta)'],
    'una fila anulada que conserva quién ganó': [s => { comicio(s).libro[0] = { ...ANULADA, gana: '2' }; }, EN_EL_COMICIO + 'libro.0.gana (de más)'],
    'una fila anulada que conserva la firma': [s => { comicio(s).libro[0] = { ...ANULADA, votante: 'Ana' }; }, EN_EL_COMICIO + 'libro.0.votante (de más)'],
    'un emparejamiento sin quien lo tuvo delante': [s => { delete comicio(s).libro[0].votante; }, EN_EL_COMICIO + 'libro.0.votante (falta)'],
    'un emparejamiento con la fila del censo de una anulada': [s => { comicio(s).libro[0].fila = 2; }, EN_EL_COMICIO + 'libro.0.fila (de más)'],
    'una fila anulada con la fila del censo en decimales': [s => { comicio(s).libro[0] = { ...ANULADA, fila: 2.5 }; }, EN_EL_COMICIO + 'libro.0.fila'],
    'una fila anulada con una hoja que no es una huella': [s => { comicio(s).libro[0] = { ...ANULADA, hoja: 'AB'.repeat(32) }; }, EN_EL_COMICIO + 'libro.0.hoja'],
    'un emparejamiento con su hoja guardada': [s => { comicio(s).libro[0].hoja = 'ab'.repeat(32); }, EN_EL_COMICIO + 'libro.0.hoja (de más)'],
    'un emparejamiento sin su sal': [s => { delete comicio(s).libro[0].sal; }, EN_EL_COMICIO + 'libro.0.sal (falta)'],
    'una sal de 64 dígitos': [s => { comicio(s).libro[0].sal = 'ab'.repeat(32); }, EN_EL_COMICIO + 'libro.0.sal'],
    'una fila anulada que conserva su sal': [s => { comicio(s).libro[0] = { ...ANULADA, sal: '0f'.repeat(16) }; }, EN_EL_COMICIO + 'libro.0.sal (de más)'],
    'un duelo que no es un ordinal': [s => { comicio(s).libro[0].duelo = 'p1'; }, EN_EL_COMICIO + 'libro.0.duelo'],
    'un puesto inventado': [s => { s.sesion.puesto = 'Emperador'; }, 'forma: sesion.puesto'],
    'una moneda inventada': [s => { s.servicio.marco.moneda = 'XXX'; }, 'forma: servicio.marco.moneda'],
    'un recuento de sorteos negativo': [s => { comicio(s).extracciones = { 3: -1 }; }, EN_EL_COMICIO + 'extracciones.3'],
    'un recuento de sorteos en un solo número': [s => { comicio(s).extracciones = 12; }, EN_EL_COMICIO + 'extracciones'],
    // La semilla, con su forma: con otra, la huella que se publicó al nacer el
    // comicio no casaría con ninguna, y el sorteo dejaría de rehacerse.
    'un comicio sin semilla del sorteo': [s => { delete comicio(s).semilla; }, EN_EL_COMICIO + 'semilla (falta)'],
    'una semilla que es un número': [s => { comicio(s).semilla = 19; }, EN_EL_COMICIO + 'semilla'],
    'una semilla corta': [s => { comicio(s).semilla = 'abc'; }, EN_EL_COMICIO + 'semilla'],
    'una semilla en mayúsculas': [s => { comicio(s).semilla = 'ABCDEF0123456789'.repeat(4); }, EN_EL_COMICIO + 'semilla'],
    'un censo congelado con nombres en vez de filas': [congelar({ censo: [{ fila: 'Ana', vinculo: '', numero: 1 }] }), EN_EL_COMICIO + 'congelacion.censo.0.fila'],
    'un vínculo congelado que no es texto': [congelar({ censo: [{ fila: 1, vinculo: 3, numero: 1 }] }), EN_EL_COMICIO + 'congelacion.censo.0.vinculo'],
    'una fila congelada sin su vínculo': [congelar({ censo: [{ fila: 1, numero: 1 }] }), EN_EL_COMICIO + 'congelacion.censo.0.vinculo (falta)'],
    'un número público que no es un puesto': [congelar({ contribuciones: { 1: 'primero' } }), EN_EL_COMICIO + 'congelacion.contribuciones.1'],
    'un número público cero': [congelar({ censo: [{ fila: 1, vinculo: '', numero: 0 }] }), EN_EL_COMICIO + 'congelacion.censo.0.numero'],
    'una participación al cierre con nombres': [cerrar({ participacion: { conVoto: ['Ana'], votaron: [] } }), EN_EL_COMICIO + 'cierre.participacion.conVoto.0'],
    'un estado de cuenta que el alta no conoce': [s => { ana(s).alta.estado = 'BORRADA'; }, EN_LA_CASA + 'miembros.0.alta.estado'],
    'un código emitido en el año 10000': [s => { ana(s).alta = { ...CON_CODIGO, emitido: Date.UTC(10000, 0, 1) }; }, EN_LA_CASA + 'miembros.0.alta.emitido'],
    // Un día en vez de la hora: el día lo pone quien lo pinta, en su zona.
    'una cuenta activada con el día del cotejo en vez de su hora': [s => { ana(s).alta.activada = '2025-12-01'; }, EN_LA_CASA + 'miembros.0.alta.activada'],
    'una cuenta activada en el año 10000': [s => { ana(s).alta.activada = Date.UTC(10000, 0, 1); }, EN_LA_CASA + 'miembros.0.alta.activada'],
    'una declinada en el año 10000': [s => { ana(s).alta = { ...DECLINADA, declinada: Date.UTC(10000, 0, 1) }; }, EN_LA_CASA + 'miembros.0.alta.declinada'],
    'una cuenta sin estado': [s => { delete ana(s).alta.estado; }, EN_LA_CASA + 'miembros.0.alta.estado'],
    'una cuenta con un rol que no existe': [s => { ana(s).rol = 'Portero'; }, EN_LA_CASA + 'miembros.0.rol'],
    'una visita de soporte en el año 10000': [s => { casa(s).visita = { tecnico: 'Tomás', desde: Date.UTC(10000, 0, 1), motivo: 'Sin Anfitrión' }; }, EN_LA_CASA + 'visita.desde'],
    'una visita de soporte sin motivo': [s => { casa(s).visita = { tecnico: 'Tomás', desde: 0 }; }, EN_LA_CASA + 'visita.motivo (falta)'],
    // El enunciado va en una línea, como lo deja `enunciarComicio`, y siempre:
    // en blanco, sin él.
    'un comicio sin enunciado, ni siquiera en blanco': [s => { delete comicio(s).enunciado; }, EN_EL_COMICIO + 'enunciado (falta)'],
    'un enunciado en dos renglones': [s => { comicio(s).enunciado = '¿Qué\ncambiamos?'; }, EN_EL_COMICIO + 'enunciado'],
    'el acta de un enunciado sin texto': [s => { casa(s).registro[1] = acta(2, 'enunciado', { comicio: 's1' }); }, EN_LA_CASA + 'registro.1.texto (falta)'],
    'una fila de libro escrita en el año 10000': [s => { comicio(s).libro[0].escrita = Date.UTC(10000, 0, 1); }, EN_EL_COMICIO + 'libro.0.escrita'],
    'un acta escrita en el año 10000': [s => { casa(s).registro[0].escrita = Date.UTC(10000, 0, 1); }, EN_LA_CASA + 'registro.0.escrita'],
    'una cadencia con decimales': [congelar({ candidatos: 2.5 }), EN_EL_COMICIO + 'congelacion.candidatos'],
    // Un ordinal es un entero seguro.
    'una fila del censo con decimales': [s => { comicio(s).contribuciones[0] = { ...RETIRADA, fila: 1.5 }; }, EN_EL_COMICIO + 'contribuciones.0.fila'],
    'un número público con decimales': [congelar({ contribuciones: { 1: 0.5 } }), EN_EL_COMICIO + 'congelacion.contribuciones.1'],
    'una fila congelada con decimales': [congelar({ censo: [{ fila: 1.5, vinculo: '', numero: 1 }] }), EN_EL_COMICIO + 'congelacion.censo.0.fila'],
    'un recuento de sorteos que JSON confunde con el siguiente': [s => { comicio(s).extracciones = { 3: Number.MAX_SAFE_INTEGER + 1 }; }, EN_EL_COMICIO + 'extracciones.3'],
    // `JSON.parse` lee «1e999» como infinito.
    'una liquidación con un precio infinito': [cerrar({ liquidacion: liquidada({ precio: JSON.parse('1e999') }) }), EN_EL_COMICIO + 'cierre.liquidacion.precio'],
    // Cada casa y cada comicio se guardan enteros.
    'una casa sin sus miembros': [s => { delete casa(s).miembros; }, EN_LA_CASA + 'miembros (falta)'],
    'otra casa sin los suyos': [s => { conOtroComicio(s, { casa: 'o2' }); delete casa(s, 'o2').miembros; }, 'forma: servicio.casas.o2.miembros (falta)'],
    'una casa con sus miembros nulos': [s => { casa(s).miembros = null; }, EN_LA_CASA + 'miembros'],
    'otra casa con los suyos sin ser una lista': [s => { conOtroComicio(s, { casa: 'o2' }); casa(s, 'o2').miembros = {}; }, 'forma: servicio.casas.o2.miembros'],
    // Y cada miembro: su fila en el censo y su cuenta son una sola cosa, y a
    // nadie le falta una de las dos.
    'un miembro sin su alta': [s => { delete ana(s).alta; }, EN_LA_CASA + 'miembros.0.alta (falta)'],
    'un miembro sin su rol': [s => { delete ana(s).rol; }, EN_LA_CASA + 'miembros.0.rol (falta)'],
    'un miembro sin su fila': [s => { delete ana(s).id; }, EN_LA_CASA + 'miembros.0.id (falta)'],
    'un miembro sin vínculo, ni vacío': [s => { delete ana(s).vinculo; }, EN_LA_CASA + 'miembros.0.vinculo (falta)'],
    'en otra casa, un miembro sin su alta': [s => {
      conOtroComicio(s, { casa: 'o2' });
      delete casa(s, 'o2').miembros[0].alta;
    }, 'forma: servicio.casas.o2.miembros.0.alta (falta)'],
    // La fila que deja un olvido no lleva nada de quien se fue.
    'una fila olvidada que conserva el nombre': [s => { casa(s).miembros.push({ id: 2, olvidado: true, nombre: 'Berta' }); }, EN_LA_CASA + 'miembros.1.nombre (de más)'],
    'una fila olvidada que conserva el alta': [s => { casa(s).miembros.push({ id: 2, olvidado: true, alta: { ...ACTIVADA } }); }, EN_LA_CASA + 'miembros.1.alta (de más)'],
    'una fila olvidada a medias': [s => { casa(s).miembros.push({ id: 2, olvidado: false }); }, EN_LA_CASA + 'miembros.1.olvidado'],
    'un miembro que además se da por olvidado': [s => { ana(s).olvidado = true; }, EN_LA_CASA + 'miembros.0.nombre (de más)'],
    'un comicio sin su libro': [s => { delete comicio(s).libro; }, EN_EL_COMICIO + 'libro (falta)'],
    'una contribución retirada sin su hoja': [s => {
      comicio(s).contribuciones[0] = { id: '1', firmada: 0, estado: 'retirada' };
    }, EN_EL_COMICIO + 'contribuciones.0.hoja (falta)'],
    'una contribución retirada con la fila del censo negativa': [s => {
      comicio(s).contribuciones[0] = { id: '1', firmada: 0, estado: 'retirada', hoja: 'ab'.repeat(32), fila: -3 };
    }, EN_EL_COMICIO + 'contribuciones.0.fila'],
    'un cierre con el nombre de su casa en una cifra': [s => { comicio(s).cierre = cerrado({ casa: 7 }); }, EN_EL_COMICIO + 'cierre.casa'],
    'una casa sin su registro': [s => { delete casa(s).registro; }, EN_LA_CASA + 'registro (falta)'],
    // Todo comicio tiene su casa y su calendario, del que salen fase, plazos y
    // fechas.
    'un comicio sin calendario': [s => { delete comicio(s).calendario; }, EN_EL_COMICIO + 'calendario (falta)'],
    'un comicio con el calendario alterado': [s => { comicio(s).calendario.limites[0] = 'alterado'; }, EN_EL_COMICIO + 'calendario'],
    'un comicio sin casa': [s => { delete comicio(s).casa; }, EN_EL_COMICIO + 'casa (falta)'],
    'una hora de sala que no es hora': [s => { comicio(s).salasDeFirma = { Ana: 'ayer' }; }, EN_EL_COMICIO + 'salasDeFirma.Ana'],
    // Ni negativa ni fuera del rango de Date.
    'una hora de sala negativa': [s => { comicio(s).salasDeFirma = { Ana: -1 }; }, EN_EL_COMICIO + 'salasDeFirma.Ana'],
    'una hora de sala fuera del calendario': [s => { comicio(s).salasDeFirma = { Ana: 8.64e15 + 1 }; }, EN_EL_COMICIO + 'salasDeFirma.Ana'],
    // Dentro de Date, pero sin sitio para el acto siguiente o con el año en
    // más de cuatro cifras, que el día de la DEMO no sabe escribir.
    'una hora de sala en el último instante de Date': [s => { comicio(s).salasDeFirma = { Ana: 8.64e15 }; }, EN_EL_COMICIO + 'salasDeFirma.Ana'],
    'una hora de sala en el año 10000': [s => { comicio(s).salasDeFirma = { Ana: Date.UTC(10000, 0, 1) }; }, EN_EL_COMICIO + 'salasDeFirma.Ana'],
    'una fila del libro en el último instante de Date': [s => { comicio(s).libro[0].fechada = 8.64e15; }, EN_EL_COMICIO + 'libro.0.fechada'],
    'un acta en el año 10000': [s => { casa(s).registro[0].fechada = Date.UTC(10000, 0, 1); }, EN_LA_CASA + 'registro.0.fechada'],
    'un comicio convocado en el año 10000': [s => { comicio(s).convocado = Date.UTC(10000, 0, 1); }, EN_EL_COMICIO + 'convocado'],
    'una contribución firmada fuera del calendario': [s => { comicio(s).contribuciones[0].firmada = 1e30; }, EN_EL_COMICIO + 'contribuciones.0.firmada'],
    // Un instante es un número: ni la fecha que JSON escribe como texto ni
    // otra cosa.
    'una fila del libro con la hora en texto': [s => { comicio(s).libro[0].fechada = '2026-01-01T00:00:00.000Z'; }, EN_EL_COMICIO + 'libro.0.fechada'],
    'un acta con la hora en texto': [s => { casa(s).registro[0].fechada = '2026-01-01T00:00:00.000Z'; }, EN_LA_CASA + 'registro.0.fechada'],
    'una fila del libro sin hora': [s => { delete comicio(s).libro[0].fechada; }, EN_EL_COMICIO + 'libro.0.fechada (falta)'],
    'un mensaje en el año 10000': [s => { casa(s).correo = [{ ...MENSAJE, enviado: Date.UTC(10000, 0, 1) }]; }, EN_LA_CASA + 'correo.0.enviado'],
    'un mensaje del personal en el año 10000': [s => { s.servicio.correo = [{ ...DEL_PERSONAL, enviado: Date.UTC(10000, 0, 1) }]; }, 'forma: servicio.correo.0.enviado'],
    'un rastro del viaje que no es booleano': [s => { s.demo.conEfectos = 1; }, 'forma: demo.conEfectos'],
    'un día fijado sin decir cuántos días': [s => { s.demo.desfaseDias = true; }, 'forma: demo.desfaseDias'],
    'un desfase de la DEMO de día y medio': [s => { s.demo.desfaseDias = -1.5; }, 'forma: demo.desfaseDias'],
    // Cien millones de días desbordan Date; tres millones sacan el año de las
    // cuatro cifras, y treinta mil atrás llevan el día antes de 1970.
    'un desfase que desborda Date': [s => { s.demo.desfaseDias = 100_000_000; }, 'forma: demo.desfaseDias'],
    'un desfase que saca el día de las cuatro cifras': [s => { s.demo.desfaseDias = 3_000_000; }, 'forma: demo.desfaseDias'],
    'un desfase que lleva el día antes de 1970': [s => { s.demo.desfaseDias = -30_000; }, 'forma: demo.desfaseDias'],
    // La sesión de una cuenta de casa lleva su comicio y su modo; la del
    // personal no lleva modo, y la de la Dirección, tampoco comicio.
    'una sesión de casa sin comicio': [s => { s.sesion.comicio = null; }, 'forma: sesion.comicio'],
    'una sesión de casa sin su modo': [s => { delete s.sesion.modoParticipacion; }, 'forma: sesion.modoParticipacion (falta)'],
    'una sesión del personal con modo participación': [s => { s.sesion = { ...LA_DIRECCION, modoParticipacion: false }; }, 'forma: sesion.modoParticipacion (de más)'],
    'una sesión que no es un objeto': [s => { s.sesion = 'Ana'; }, 'forma: sesion'],
    // Cada parte de un mensaje es una cosa o la otra, miembro de la casa o
    // personal del servicio, y lleva su nombre. El que se cruzan dos del
    // personal lo guarda el servicio, y solo ese.
    'un mensaje de quien es las dos cosas': [s => { casa(s).correo = [{ ...MENSAJE, de: { miembro: 'Ana', personal: 'Ana' } }]; }, EN_LA_CASA + 'correo.0.de.miembro (de más)'],
    'un mensaje de nadie': [s => { casa(s).correo = [{ ...MENSAJE, de: {} }]; }, EN_LA_CASA + 'correo.0.de.miembro (falta)'],
    'un mensaje a un nombre que no es texto': [s => { casa(s).correo = [{ ...MENSAJE, para: { personal: 7 } }]; }, EN_LA_CASA + 'correo.0.para.personal'],
    'un mensaje con el nombre suelto': [s => { casa(s).correo = [{ ...MENSAJE, de: 'Ana' }]; }, EN_LA_CASA + 'correo.0.de'],
    'un mensaje sin remitente': [s => { casa(s).correo = [sin('de', MENSAJE)]; }, EN_LA_CASA + 'correo.0.de (falta)'],
    'un mensaje con una marca que nadie lista': [s => { casa(s).correo = [{ ...MENSAJE, urgente: true }]; }, EN_LA_CASA + 'correo.0.urgente (de más)'],
    'un mensaje entre el personal, en el correo de una casa': [s => { casa(s).correo = [{ ...DEL_PERSONAL }]; }, EN_LA_CASA + 'correo.0.(entre el personal)'],
    'un mensaje de un miembro, en el correo del servicio': [s => { s.servicio.correo = [{ ...DEL_PERSONAL, de: { miembro: 'Ana' } }]; }, 'forma: servicio.correo.0.de.personal (falta)'],
    'un mensaje a un miembro, en el correo del servicio': [s => { s.servicio.correo = [{ ...DEL_PERSONAL, para: { miembro: 'Bea' } }]; }, 'forma: servicio.correo.0.para.personal (falta)'],
    // Los opcionales, cada uno con otro tipo: si se relajaran (a texto, a
    // número, a booleano), todo lo demás seguiría pasando.
    'un mensaje por un grupo que no existe': [s => { casa(s).correo = [{ ...MENSAJE, grupo: 'directo' }]; }, EN_LA_CASA + 'correo.0.grupo'],
    'un mensaje del personal por un grupo que no existe': [s => { s.servicio.correo = [{ ...DEL_PERSONAL, grupo: '' }]; }, 'forma: servicio.correo.0.grupo'],
    'un mensaje escrito en el año 10000': [s => { casa(s).correo = [{ ...MENSAJE, escrita: Date.UTC(10000, 0, 1) }]; }, EN_LA_CASA + 'correo.0.escrita'],
    'una respuesta a un número': [s => { casa(s).correo = [{ ...MENSAJE, respondeA: 7 }]; }, EN_LA_CASA + 'correo.0.respondeA'],
    'una respuesta a algo que no es un identificador': [s => { casa(s).correo = [{ ...MENSAJE, respondeA: 'el de ayer' }]; }, EN_LA_CASA + 'correo.0.respondeA'],
    'un cierre con filas anuladas a medias': [cerrar({ anuladas: 1.5 }), EN_EL_COMICIO + 'cierre.anuladas'],
    'un cierre con las anuladas escritas en texto': [cerrar({ anuladas: '8' }), EN_EL_COMICIO + 'cierre.anuladas'],
    // Cada frontera se escribe entera, de una vez.
    'un cierre sin el nombre de su comicio': [s => { comicio(s).cierre = sin('comicio', cerrado()); }, EN_EL_COMICIO + 'cierre.comicio (falta)'],
    'un cierre sin la huella de sus Referentes': [cerrar({ huellas: { comparaciones: 'abc', contribuciones: 'def' } }), EN_EL_COMICIO + 'cierre.huellas.referentes (falta)'],
    'una congelación sin la cadencia del sorteo': [s => { comicio(s).congelacion = sin('candidatos', congelada()); }, EN_EL_COMICIO + 'congelacion.candidatos (falta)'],
    // Las cifras que fija: sin ellas, el techo y el veredicto saldrían de la
    // configuración de hoy.
    'una congelación sin la ratio que fijó': [s => { comicio(s).congelacion = sin('ratio', congelada()); }, EN_EL_COMICIO + 'congelacion.ratio (falta)'],
    'una congelación sin el umbral que fijó': [s => { comicio(s).congelacion = sin('umbral', congelada()); }, EN_EL_COMICIO + 'congelacion.umbral (falta)'],
    'una congelación sin la huella del censo': [congelar({ huellas: { lista: 'abc' } }), EN_EL_COMICIO + 'congelacion.huellas.censo (falta)'],
    'un cierre sin su participación': [s => { comicio(s).cierre = sin('participacion', cerrado()); }, EN_EL_COMICIO + 'cierre.participacion (falta)'],
    'la fecha en la liquidación, que es la del calendario': [cerrar({ liquidacion: liquidada({ fecha: '2026-01-05' }) }), EN_EL_COMICIO + 'cierre.liquidacion.fecha (de más)'],
    'unos intentos fallidos en texto': [s => { ana(s).alta = { ...CON_CODIGO, fallos: '3' }; }, EN_LA_CASA + 'miembros.0.alta.fallos'],
    'unos intentos fallidos a medias': [s => { ana(s).alta = { ...CON_CODIGO, fallos: 2.5 }; }, EN_LA_CASA + 'miembros.0.alta.fallos'],
    'un código anulado en el año 10000': [s => { ana(s).alta = { ...EN_LA_COLA, codigoAnulado: Date.UTC(10000, 0, 1) }; }, EN_LA_CASA + 'miembros.0.alta.codigoAnulado'],
    'un código anulado en el año 10000, de una declinada': [s => { ana(s).alta = { ...DECLINADA, codigoAnulado: Date.UTC(10000, 0, 1) }; }, EN_LA_CASA + 'miembros.0.alta.codigoAnulado'],
    'un código anulado con el día en vez de la hora': [s => { ana(s).alta = { ...EN_LA_COLA, codigoAnulado: '2026-01-03' }; }, EN_LA_CASA + 'miembros.0.alta.codigoAnulado'],
    // Una cuenta solo lleva lo que firmó el acto que la dejó en su estado: lo
    // que firma otro está de más, y un fichero editado a mano no lo cuela.
    'una cuenta activada que conserva su código': [s => { ana(s).alta.codigo = '123456'; }, EN_LA_CASA + 'miembros.0.alta.codigo (de más)'],
    'una cuenta activada que repite quién emitió su código': [s => { Object.assign(ana(s).alta, EMITIDO); }, EN_LA_CASA + 'miembros.0.alta.emitidoPor (de más)'],
    'una cuenta activada con intentos fallidos': [s => { ana(s).alta.fallos = 2; }, EN_LA_CASA + 'miembros.0.alta.fallos (de más)'],
    'una cuenta activada con un motivo': [s => { ana(s).alta.motivo = 'No consta'; }, EN_LA_CASA + 'miembros.0.alta.motivo (de más)'],
    'una cuenta en la cola con quien la cotejó': [s => { ana(s).alta = { ...EN_LA_COLA, ...COTEJADA }; }, EN_LA_CASA + 'miembros.0.alta.cotejadaPor (de más)'],
    'una cuenta en la cola con un código': [s => { ana(s).alta = { ...EN_LA_COLA, codigo: '123456' }; }, EN_LA_CASA + 'miembros.0.alta.codigo (de más)'],
    'un código emitido sobre una cuenta ya activada': [s => { ana(s).alta = { ...CON_CODIGO, ...COTEJADA }; }, EN_LA_CASA + 'miembros.0.alta.cotejadaPor (de más)'],
    'un código emitido con el rastro del que se anuló': [s => { ana(s).alta = { ...CON_CODIGO, codigoAnulado: Date.UTC(2025, 11, 30, 10) }; },
      EN_LA_CASA + 'miembros.0.alta.codigoAnulado (de más)'],
    'una declinada que conserva un código': [s => { ana(s).alta = { ...DECLINADA, codigo: '123456', ...EMITIDO }; }, EN_LA_CASA + 'miembros.0.alta.codigo (de más)']
  });
});

// El día de la DEMO se mueve por años sin salirse de lo que sabe escribir.
test('un desfase de la DEMO de años, hacia atrás o hacia delante, sigue valiendo', () => {
  for (const dias of [-3650, -400, 0, 400, 36_500]) {
    const s = valida();
    s.demo.desfaseDias = dias;
    assert.equal(sesionValida(s), true, `un desfase de ${dias} días`);
  }
  // Y lo que los casos de arriba tuercen vale con una hora que sabe escribir.
  const s = valida();
  casa(s).correo = [{ ...MENSAJE, enviado: Date.UTC(2026, 0, 1) }];
  comicio(s).salasDeFirma = { Ana: Date.UTC(9998, 0, 1) };
  assert.equal(sesionValida(s), true, 'un mensaje de 2026 y una sala abierta en 9998');
});

// La versión va dentro del estado, lo primero: sin ella, o con otra, no se mira
// nada más.
test('el estado de otra versión, o sin versión, no pasa', () => {
  for (const [que, version] of [['la anterior', VERSION_DEL_ESTADO - 1], ['la siguiente', VERSION_DEL_ESTADO + 1],
    ['la versión en texto', String(VERSION_DEL_ESTADO)], ['una nula', null]]) {
    rechaza({ ...valida(), version }, 'es de otra versión', que);
  }
  const { version: _, ...sinVersion } = valida();
  rechaza(sinVersion, 'es de otra versión', 'un estado sin versión');
});

// Cada entidad, entera y en un solo sitio, bajo su identificador; y lo que una
// cita de otra, que exista.
test('las referencias entre la sesión, los comicios y las casas tienen que cerrar', () => {
  cadaUnoCae({
    'la sesión, en un comicio que no existe': [s => { s.sesion.comicio = 's9'; }, 'una sesión en un comicio que no existe'],
    'un comicio apunta a una casa que no existe': [s => { comicio(s).casa = 'o9'; }, 'un comicio de una casa que no existe (s1)'],
    'otro comicio apunta a una casa que no existe': [s => { conOtroComicio(s); comicio(s, 's2').casa = 'o9'; }, 'un comicio de una casa que no existe (s2)'],
    'una casa guardada bajo el identificador de otra': [s => { s.servicio.casas.o9 = JSON.parse(JSON.stringify(casa(s))); }, 'una casa guardada con el identificador de otra (o9)'],
    'un comicio guardado bajo el identificador de otro': [s => { s.servicio.comicios.s9 = JSON.parse(JSON.stringify(comicio(s))); }, 'un comicio guardado con el identificador de otro (s9)'],
    'las casas, en una lista': [s => { s.servicio.casas = [casa(s)]; }, 'forma: servicio.casas'],
    'los comicios, en una lista': [s => { s.servicio.comicios = [comicio(s)]; }, 'forma: servicio.comicios']
  });
  // Con dos casas y un comicio en cada una, la sesión vale en la suya.
  const dos = valida();
  conOtroComicio(dos, { casa: 'o2' });
  assert.equal(motivoDeRechazo(dos), null, 'dos casas, cada una con su comicio');
  dos.sesion = { nombre: 'Berta', puesto: 'Participante', comicio: 's2', modoParticipacion: false };
  assert.equal(motivoDeRechazo(dos), null, 'y la sesión de quien es de la segunda, en el suyo');
  dos.sesion.comicio = 's1';
  rechaza(dos, 'una sesión de Participante sin cuenta en la casa', 'la de quien es de una casa, en el comicio de la otra');
});

// Libro, actas y correo se citan por número: en cada colección, cada
// identificador una vez. Entre colecciones se repiten (en `valida`, todos son
// el «1»).
test('en cada colección, cada identificador una vez', () => {
  const m = { ...MENSAJE }, p = { ...DEL_PERSONAL };
  cadaUnoCae({
    'el libro': [s => { comicio(s).libro.push({ ...comicio(s).libro[0] }); }, EN_EL_COMICIO + 'libro.(ordinal repetido)'],
    'las actas': [s => { casa(s).registro.push({ ...casa(s).registro[0] }); }, EN_LA_CASA + 'registro.(ordinal repetido)'],
    'el correo de una casa': [s => { casa(s).correo.push(m, { ...m }); }, EN_LA_CASA + 'correo.(identificador repetido)'],
    'el correo del personal': [s => { s.servicio.correo.push(p, { ...p }); }, 'forma: servicio.correo.(identificador repetido)'],
    'el censo': [s => { casa(s).miembros.push(miembro(1, 'Berta')); }, EN_LA_CASA + 'miembros.(identificador repetido)'],
    'las contribuciones retiradas': [s => { comicio(s).contribuciones.push({ ...RETIRADA, id: '2' }, { ...RETIRADA, id: '2' }); }, EN_EL_COMICIO + 'contribuciones.(identificador repetido)']
  });
  assert.equal(sesionValida(valida()), true, 'y repetido entre colecciones, no');
});

// El olvido que cita bien lo que cambió: un acta anterior, con otra sal y con la
// hoja que tenía.
test('un olvido que cita las actas que cambió se guarda y se repone', () => {
  const s = valida();
  Object.assign(casa(s).registro[0], { firma: 'Identidad olvidada', sal: '0f'.repeat(16), hoja: 'ab'.repeat(32) });
  olvidoQueCita(1)(s);
  assert.equal(motivoDeRechazo(s), null);
});

// La forma no basta: un fichero editado a mano puede traer cifras y firmas que
// ningún acto produce. Un marco del revés bloquearía a todos los Anfitriones;
// una firma inventada saldría en un documento sellado.
test('una sesión con la forma pero sin coherencia no pasa', () => {
  cadaUnoCae({
    'un marco con los votos del revés': [s => { Object.assign(s.servicio.marco, { votosMin: 30, votosMax: 10 }); }, 'el marco del servicio no es coherente'],
    'una tarifa que desbordaría la liquidación': [s => { s.servicio.marco.precioMaxPorUsuario = 4e306; }, 'el marco del servicio no es coherente'],
    'un comicio con cero votos por persona': [s => { comicio(s).config.votosPorParticipante = 0; }, 'la configuración de un comicio no es posible (s1)'],
    'un comicio con un umbral de más del 100 %': [s => { comicio(s).config.umbralParticipacion = 101; }, 'la configuración de un comicio no es posible (s1)'],
    'otro comicio, con cero votos por persona': [s => { conOtroComicio(s, { config: { votosPorParticipante: 0 } }); }, 'la configuración de un comicio no es posible (s2)'],
    // En una congelación, cada fila y cada número, una vez.
    'dos filas congeladas con el mismo número': [congelar({ censo: [{ fila: 1, vinculo: '', numero: 1 }, { fila: 2, vinculo: '', numero: 1 }] }),
      'una congelación con una fila o un número repetidos (s1)'],
    'una fila congelada dos veces': [congelar({ censo: [{ fila: 1, vinculo: '', numero: 1 }, { fila: 1, vinculo: '', numero: 2 }] }),
      'una congelación con una fila o un número repetidos (s1)'],
    'dos contribuciones con el mismo número': [congelar({ contribuciones: { 1: 1, 2: 1 } }), 'una congelación con una fila o un número repetidos (s1)'],
    'una contribución sin el suyo': [congelar({ contribuciones: { 2: 1 } }), 'una congelación sin el número de una contribución (s1)'],
    'una contribución de alguien que no está en el censo': [s => { comicio(s).contribuciones[0].firmante = 'Nadie'; }, 'una contribución de quien no está en el censo de su casa (s1)'],
    'dos contribuciones vigentes de la misma persona': [s => { comicio(s).contribuciones.push({ ...comicio(s).contribuciones[0], id: '2' }); }, 'dos contribuciones vigentes de la misma persona (s1)'],
    'una vigente con la etiqueta del olvido': [s => { comicio(s).contribuciones[0].firmante = 'Identidad olvidada'; }, 'una contribución vigente con la etiqueta del olvido (s1)'],
    // La etiqueta está en el censo (una fila por olvido), pero no firma.
    'una vigente con la etiqueta, aunque el censo tenga filas olvidadas': [s => {
      casa(s).miembros.push({ id: 2, olvidado: true });
      comicio(s).contribuciones[0].firmante = 'Identidad olvidada';
    }, 'una contribución vigente con la etiqueta del olvido (s1)'],
    // El registro de una casa habla de sus comicios, y cada uno nace en él con
    // el acta de su calendario.
    'un acta de un comicio que no existe': [conOtraActa('enunciado', { comicio: 's9', texto: '' }), 'un acta de un comicio que no es de su casa (o1)'],
    'un acta de un comicio de otra casa': [s => {
      conOtroComicio(s, { casa: 'o2' });
      conOtraActa('enunciado', { comicio: 's2', texto: '' })(s);
    }, 'un acta de un comicio que no es de su casa (o1)'],
    // Un aviso trata de un comicio de su casa, y el que responde a unos
    // Referentes dice de cuál.
    'un aviso sobre un comicio que no existe': [s => { casa(s).avisos.push({ ...AVISO, comicio: 's9' }); }, 'un aviso sobre un comicio que no es de su casa'],
    'un aviso sobre un comicio de otra casa': [s => {
      conOtroComicio(s, { casa: 'o2' });
      casa(s).avisos.push({ ...AVISO, comicio: 's2' });
    }, 'un aviso sobre un comicio que no es de su casa'],
    'una respuesta a unos Referentes sin su comicio': [s => { casa(s).avisos.push({ ...AVISO, referentes: true }); },
      'un aviso que responde a unos Referentes sin decir de qué comicio'],
    'un olvido con el número de un comicio de otra casa': [s => {
      conOtroComicio(s, { casa: 'o2' });
      conOtraActa('olvido', { firma: 'Identidad olvidada', numeros: { s1: 1, s2: 4 }, filas: { s1: 0, s2: 0 } })(s);
    }, 'un acta de un comicio que no es de su casa (o1)'],
    // Lo que cita un olvido es un acta anterior de su casa que cambió, y guarda
    // la hoja que tenía: si no, la cita daría por buena otra cualquiera.
    'un olvido que cita un acta como se firmó': [s => {
      casa(s).registro[0].sal = '0f'.repeat(16);
      olvidoQueCita(1)(s);
    }, 'un acta del olvido que cita otra que no cambió (o1)'],
    'un olvido que cita un acta posterior': [s => {
      olvidoQueCita(6)(s);
      casa(s).registro.push(acta(6, 'alta', { firma: 'Identidad olvidada', hoja: 'ab'.repeat(32) }));
    }, 'un acta del olvido que cita otra que no cambió (o1)'],
    'un olvido que cita un acta que no existe': [olvidoQueCita(9), 'un acta del olvido que cita otra que no cambió (o1)'],
    'un olvido que cita dos veces la misma': [olvidoQueCita(1, 1), EN_LA_CASA + 'registro.4.actas'],
    'un comicio sin el acta de su calendario': [sinActas('calendario'), 'un comicio sin el acta de su calendario, o con dos (o1)'],
    'un comicio con dos actas de su calendario': [conOtraActa('calendario', { comicio: 's1' }), 'un comicio sin el acta de su calendario, o con dos (o1)'],
    'dos comicios de una casa, y el acta del calendario de uno solo, dos veces': [s => {
      conOtroComicio(s);
      casa(s).registro.find(a => a.tipo === 'calendario' && a.comicio === 's2').comicio = 's1';
    }, 'un comicio sin el acta de su calendario, o con dos (o1)'],
    // Y la de su semilla: sin ella, o con la huella de otra, la semilla que
    // publique al concluir no daría la huella que comprometió.
    'un comicio sin el acta de su semilla': [sinActas('semilla'), 'un comicio sin el acta de su semilla, con dos o con la huella de otra (o1)'],
    'un comicio con dos actas de su semilla': [conOtraActa('semilla', { comicio: 's1', huella: HUELLA }), 'un comicio sin el acta de su semilla, con dos o con la huella de otra (o1)'],
    'el acta de la semilla con la huella de otra': [s => { casa(s).registro[2].huella = 'f'.repeat(64); }, 'un comicio sin el acta de su semilla, con dos o con la huella de otra (o1)'],
    'una semilla que no es la que comprometió su acta': [s => { comicio(s).semilla = 'fedcba9876543210'.repeat(4); },
      'un comicio sin el acta de su semilla, con dos o con la huella de otra (o1)'],
    // Y la de la configuración con que nace: de ella parte cada cambio.
    'un comicio sin el acta de la configuración con que nace': [sinActas('configuracion-al-nacer'), 'un comicio sin el acta de la configuración con que nace, o con dos (o1)'],
    'un comicio con dos actas de la configuración con que nace': [conOtraActa('configuracion-al-nacer', { comicio: 's1', cifras: CIFRAS }),
      'un comicio sin el acta de la configuración con que nace, o con dos (o1)'],
    // Ni vota: la fila de quien se fue queda anulada, sin firma.
    'un emparejamiento firmado con la etiqueta del olvido': [s => { comicio(s).libro[0].votante = 'Identidad olvidada'; }, 'una fila del libro firmada con la etiqueta del olvido (s1)'],
    'un voto firmado con la etiqueta del olvido': [s => { comicio(s).libro.push({ ...VOTO, votante: 'Identidad olvidada' }); },
      'una fila del libro firmada con la etiqueta del olvido (s1)'],
    'en otro comicio, una contribución de alguien de otra casa': [s => { conOtroComicio(s, { casa: 'o2', publicaciones: [{ ...VIGENTE }] }); },
      'una contribución de quien no está en el censo de su casa (s2)'],
    // El `UID` del calendario ICS copia el identificador del comicio tal cual.
    'un comicio con un salto de línea en su identificador': [s => {
      const nuevo = 's1\r\nUID:inventado';
      s.servicio.comicios = { [nuevo]: { ...comicio(s), id: nuevo } };
      s.sesion.comicio = nuevo;
    }, 'forma: servicio.comicios.s1\r\nUID:inventado.id'],
    'una casa con un espacio en su identificador': [s => { s.servicio.casas = { 'o 1': { ...casa(s), id: 'o 1' } }; }, 'forma: servicio.casas.o 1.id'],
    'una contribución con un salto de línea en su identificador': [s => { comicio(s).contribuciones[0].id = '1\n2'; }, EN_EL_COMICIO + 'contribuciones.0.id'],
    'una contribución sin identificador': [s => { comicio(s).contribuciones[0].id = ''; }, EN_EL_COMICIO + 'contribuciones.0.id'],
    'una fila del libro con el ordinal en texto': [s => { comicio(s).libro[0].n = '1'; }, EN_EL_COMICIO + 'libro.0.n'],
    'una fila del libro con el ordinal cero': [s => { comicio(s).libro[0].n = 0; }, EN_EL_COMICIO + 'libro.0.n'],
    'un acta con un ordinal con decimales': [s => { casa(s).registro[0].n = 1.2; }, EN_LA_CASA + 'registro.0.n'],
    'un acta con el ordinal en texto': [s => { casa(s).registro[0].n = '1'; }, EN_LA_CASA + 'registro.0.n'],
    // La sesión de quien no tiene ese puesto, o donde no puede tenerlo.
    'la Dirección con otro nombre': [s => { s.sesion = { nombre: 'Miguel', puesto: 'Propietario', comicio: null }; }, 'la Dirección con otro nombre'],
    'la Dirección dentro de un comicio': [s => { s.sesion = { ...LA_DIRECCION, comicio: 's1' }; }, 'la Dirección dentro de un comicio'],
    'una Anfitriona que es Participante en su casa': [s => { s.sesion.puesto = 'Anfitrión'; }, 'una sesión de Anfitrión con una cuenta de Participante'],
    'una Gestora sin cuenta en la casa': [s => { Object.assign(s.sesion, { nombre: 'Persona Inventada', puesto: 'Gestor' }); }, 'una sesión de Gestor sin cuenta en la casa'],
    'un Técnico que no lo es en ninguna casa': [s => { s.sesion = { nombre: 'Ana', puesto: 'Técnico', comicio: null }; }, 'un Técnico sin cuenta de Técnico en ninguna casa'],
    'una visita a nombre de una Participante': [s => { casa(s).visita = { tecnico: 'Ana', desde: 0, motivo: 'Sin Anfitrión' }; }, 'una visita a nombre de quien no es Técnico'],
    // De visita, la casa lo anuncia: sin el anuncio, entraría sin que se viera.
    'un Técnico en un comicio sin su visita anunciada': [s => {
      casa(s).miembros.push(tecnico());
      s.sesion = { nombre: 'Teo', puesto: 'Técnico', comicio: 's1' };
    }, 'un Técnico en un comicio sin su visita anunciada'],
    'un Técnico en un comicio con la visita anunciada de otro': [s => {
      casa(s).miembros.push(tecnico());
      casa(s).visita = { tecnico: 'Tomás', desde: 0, motivo: 'Sin Anfitrión' };
      s.sesion = { nombre: 'Teo', puesto: 'Técnico', comicio: 's1' };
    }, 'un Técnico en un comicio sin su visita anunciada'],
    // Quien participa, con cuenta en la casa: el caso de arriba es de una
    // Gestora, y sin esta regla un Participante sin cuenta entraría.
    'un Participante sin cuenta en la casa': [s => { s.sesion.nombre = 'Zoe'; }, 'una sesión de Participante sin cuenta en la casa'],
    // La cuenta dada por activada sin acta: lo que firma cada paso es parte de
    // la forma de su estado.
    'una cuenta activada sin quién ni cuándo': [s => { ana(s).alta = { estado: 'VERIFICADA' }; }, EN_LA_CASA + 'miembros.0.alta.cotejadaPor (falta)'],
    'un código emitido sin quién lo emitió': [s => { ana(s).alta = { estado: 'CODIGO_EMITIDO', codigo: '123456', emitido: Date.UTC(2025, 11, 1, 10) }; }, EN_LA_CASA + 'miembros.0.alta.emitidoPor (falta)'],
    'una declinación sin motivo': [s => { ana(s).alta = { estado: 'RECHAZADA', declinadaPor: 'Bea', declinada: Date.UTC(2025, 11, 1, 10) }; }, EN_LA_CASA + 'miembros.0.alta.motivo (falta)'],
    // Lo que se aceptaría y luego no se podría escribir en su campo: la clave y
    // el código, sin la forma en que se generan; y nombres que ningún acto deja.
    'una clave de alta en minúsculas': [s => { casa(s).claveDeAlta = 'k7mq4r'; }, EN_LA_CASA + 'claveDeAlta'],
    'una clave de alta con guion': [s => { casa(s).claveDeAlta = 'K7M-Q4R'; }, EN_LA_CASA + 'claveDeAlta'],
    'una clave de alta vacía': [s => { casa(s).claveDeAlta = ''; }, EN_LA_CASA + 'claveDeAlta'],
    'una clave de alta con letras que el alfabeto evita': [s => { casa(s).claveDeAlta = 'K7MQ0O'; }, EN_LA_CASA + 'claveDeAlta'],
    'un código de cinco cifras': [s => { ana(s).alta = { ...CON_CODIGO, codigo: '12345' }; }, EN_LA_CASA + 'miembros.0.alta.codigo'],
    'un código con letras': [s => { ana(s).alta = { ...CON_CODIGO, codigo: 'ABC123' }; }, EN_LA_CASA + 'miembros.0.alta.codigo'],
    'un código que empieza por cero': [s => { ana(s).alta = { ...CON_CODIGO, codigo: '012345' }; }, EN_LA_CASA + 'miembros.0.alta.codigo'],
    'una casa sin nombre': [s => { casa(s).nombre = ''; }, EN_LA_CASA + 'nombre'],
    'una casa con blancos alrededor del nombre': [s => { casa(s).nombre = ' Casa '; }, EN_LA_CASA + 'nombre'],
    'un comicio sin nombre': [s => { comicio(s).nombre = '  '; }, EN_EL_COMICIO + 'nombre'],
    // Lo mismo en el censo, en lo que se firma y en el correo: ningún acto deja
    // un nombre en dos líneas ni una contribución vacía, y la pantalla los
    // pintaría distinto que el documento con huella.
    'una persona del censo con un salto de línea': [s => { casa(s).miembros.push(miembro(2, 'Berta\nRuiz')); }, EN_LA_CASA + 'miembros.1.nombre'],
    'una persona del censo sin nombre': [s => { casa(s).miembros.push(miembro(2, '')); }, EN_LA_CASA + 'miembros.1.nombre'],
    'un vínculo en dos líneas': [s => { ana(s).vinculo = 'Equipo\nde sala'; }, EN_LA_CASA + 'miembros.0.vinculo'],
    'un vínculo declarado con blancos alrededor': [s => { ana(s).vinculoDeclarado = ' General '; }, EN_LA_CASA + 'miembros.0.vinculoDeclarado'],
    'una sesión a nombre de alguien con un salto de línea': [s => { s.sesion.nombre = 'Ana\n'; }, 'forma: sesion.nombre'],
    'una sesión a nombre de nadie': [s => { s.sesion.nombre = ''; }, 'forma: sesion.nombre'],
    'una contribución vacía': [s => { comicio(s).contribuciones[0].texto = ''; }, EN_EL_COMICIO + 'contribuciones.0.texto'],
    'una contribución en dos líneas': [s => { comicio(s).contribuciones[0].texto = 'Una idea\ny otra'; }, EN_EL_COMICIO + 'contribuciones.0.texto'],
    'un mensaje vacío': [s => { casa(s).correo.push({ ...MENSAJE, cuerpo: '' }); }, EN_LA_CASA + 'correo.0.cuerpo'],
    'un mensaje solo con blancos': [s => { casa(s).correo.push({ ...MENSAJE, cuerpo: ' \n ' }); }, EN_LA_CASA + 'correo.0.cuerpo'],
    'un mensaje solo con lo que no se ve': [s => { casa(s).correo.push({ ...MENSAJE, cuerpo: '\u200B\u2060' }); }, EN_LA_CASA + 'correo.0.cuerpo'],
    // Lo que el envío no deja: un cuerpo con blancos alrededor, con lo que no
    // se ve o con un control, que en el buzón se pintaría como una caja o
    // movería la terminal de quien lo lea en el fichero.
    'un mensaje con blancos alrededor': [s => { casa(s).correo.push({ ...MENSAJE, cuerpo: ' Hola\n' }); }, EN_LA_CASA + 'correo.0.cuerpo'],
    'un aviso de la casa vacío': [s => { casa(s).avisos.push({ ...AVISO, cuerpo: ' ' }); }, EN_LA_CASA + 'avisos.0.cuerpo'],
    'un aviso de la casa sin firma': [s => { casa(s).avisos.push({ ...AVISO, firma: '' }); }, EN_LA_CASA + 'avisos.0.firma'],
    'un aviso en el año 10000': [s => { casa(s).avisos.push({ ...AVISO, enviado: Date.UTC(10000, 0, 1) }); }, EN_LA_CASA + 'avisos.0.enviado'],
    'un aviso escrito en el año 10000': [s => { casa(s).avisos.push({ ...AVISO, escrita: Date.UTC(10000, 0, 1) }); }, EN_LA_CASA + 'avisos.0.escrita'],
    'un aviso con la respuesta en texto': [s => { casa(s).avisos.push({ ...AVISO, referentes: 'no' }); }, EN_LA_CASA + 'avisos.0.referentes'],
    'un mensaje con un espacio de anchura cero dentro': [s => { casa(s).correo.push({ ...MENSAJE, cuerpo: 'Ho\u200Bla' }); }, EN_LA_CASA + 'correo.0.cuerpo'],
    'un mensaje con una secuencia de escape': [s => { casa(s).correo.push({ ...MENSAJE, cuerpo: 'Hola\u001B[2J' }); }, EN_LA_CASA + 'correo.0.cuerpo'],
    // Y en una línea, lo mismo: un nombre con un control que no pinta nada se
    // leería como el de otra persona.
    'una persona del censo con un DEL al final': [s => { casa(s).miembros.push(miembro(2, 'Berta Ruiz\u007F')); }, EN_LA_CASA + 'miembros.1.nombre'],
    'una contribución de blancos del braille': [s => { comicio(s).contribuciones[0].texto = '\u2800'.repeat(11); }, EN_EL_COMICIO + 'contribuciones.0.texto']
  });
});

// Cada firma del alta, una a una, en una casa y en otra: quitar una sola basta
// para tumbar el estado, y por su campo. Sin estos casos, nada fallaría si
// cinco de las ocho se dieran por opcionales («un código emitido en el año
// 10000», arriba, cae por lo que trae y no por lo que le falta) o si todas se
// exigieran en una sola casa.
test('cada firma que deja el alta se exige por separado, en cada casa', () => {
  for (const { estado, ...firma } of [CON_CODIGO, ACTIVADA, DECLINADA]) {
    const entera = valida();
    ana(entera).alta = { estado, ...firma };
    assert.equal(motivoDeRechazo(entera), null, `una cuenta ${estado} con todas sus firmas entra`);
    for (const falta of Object.keys(firma)) {
      const resto = sin(falta, firma);
      const propia = valida();
      ana(propia).alta = { estado, ...resto };
      rechaza(propia, `${EN_LA_CASA}miembros.0.alta.${falta} (falta)`, `en la casa de la sesión, una cuenta ${estado} sin ${falta}`);
      const ajena = valida();
      conOtroComicio(ajena, { casa: 'o2' });
      casa(ajena, 'o2').miembros[0].alta = { estado, ...resto };
      rechaza(ajena, `forma: servicio.casas.o2.miembros.0.alta.${falta} (falta)`, `en otra casa, una cuenta ${estado} sin ${falta}`);
      // Vacía tampoco es una firma: un fichero editado a mano puede traer la
      // clave sin nadie que firme, ni fecha, ni código.
      const vacia = valida();
      ana(vacia).alta = { estado, ...firma, [falta]: '' };
      rechaza(vacia, `${EN_LA_CASA}miembros.0.alta.${falta}`, `una cuenta ${estado} con ${falta} vacío`);
    }
  }
});

// Lo que parece raro y es legítimo, pareado con los rechazos de arriba.
test('lo legítimo que parece raro sigue entrando', () => {
  cadaUnoEntra({
    'la Dirección, que no está en ningún censo ni en ningún comicio': s => { s.sesion = { ...LA_DIRECCION }; },
    'un Técnico sin visita, fuera de todo comicio': s => {
      casa(s).miembros.push(tecnico());
      s.sesion = { nombre: 'Teo', puesto: 'Técnico', comicio: null };
    },
    'un Técnico con su cuenta en una casa, de visita en otra, que lo anuncia': s => {
      conOtroComicio(s, { casa: 'o2' });
      casa(s, 'o2').miembros.push(tecnico());
      casa(s).visita = { tecnico: 'Teo', desde: 0, motivo: 'Censo corto' };
      s.sesion = { nombre: 'Teo', puesto: 'Técnico', comicio: 's1' };
    },
    'una Gestora en el modo participación, con su rol': s => {
      ana(s).rol = 'Gestor';
      Object.assign(s.sesion, { puesto: 'Gestor', modoParticipacion: true });
    },
    // La puerta del Participante retoma la cuenta de la DEMO con el rol que
    // tenga: una sesión de Participante con una cuenta de cargo.
    'una sesión de Participante con la cuenta en Gestor': s => { ana(s).rol = 'Gestor'; },
    'una sesión de Participante con la cuenta en Anfitrión': s => { ana(s).rol = 'Anfitrión'; },
    'sin sesión, nadie de quien ser': s => { s.sesion = null; },
    'un comicio configurado con un marco anterior, fuera del vigente': s => {
      Object.assign(s.servicio.marco, { votosMin: 25, votosMax: 30, caracteresMin: 600, umbralParticipacionMin: 70 });
    },
    'la tarifa justo en su techo': s => { s.servicio.marco.precioMaxPorUsuario = 1e6; },
    'varias contribuciones retiradas junto a una vigente': s => { comicio(s).contribuciones.push({ ...RETIRADA, id: '2' }, { ...RETIRADA, id: '3', fila: 4 }); },
    'otro comicio en la casa, con su configuración': s => { conOtroComicio(s); },
    'en otro comicio, una contribución de alguien de su casa': s => { conOtroComicio(s, { casa: 'o2', publicaciones: [{ ...VIGENTE, firmante: 'Berta' }] }); },
    // Rechazarlo descartaría la sesión al recargar con el día movido atrás.
    'el día de la DEMO una semana antes de hoy': s => { s.demo.desfaseDias = -7; },
    'identificadores en hexadecimal, como los de los mensajes': s => { casa(s).correo.push({ ...MENSAJE, id: 'a3f09c2b7d14e5f' }); },
    // Lo que sí dejan los actos: un mensaje en varios renglones, una persona
    // sin vínculo y la fila que deja el olvido, con su raya.
    'un mensaje en varios renglones': s => { casa(s).correo.push({ ...MENSAJE, cuerpo: 'Hola, Berta:\n\nnos vemos el martes.' }); },
    'una persona del censo sin vínculo, a la espera de su cotejo': s => { casa(s).miembros.push(miembro(2, 'Berta', { alta: { ...EN_LA_COLA } })); },
    'la fila que deja el olvido': s => { casa(s).miembros.push({ id: 2, olvidado: true }); },
    // Ni el tope ni el mínimo de una contribución se miran: el olvido de otra
    // persona la cambia al tachar su nombre.
    'una contribución más corta que el mínimo de hoy': s => { comicio(s).contribuciones[0].texto = 'Sí'; },
    // Una sala de quien ya no está en el censo no estorba: se fue sin ella.
    'una sala de publicación de alguien que no está en el censo': s => { comicio(s).salasDeFirma = { 'Persona de paso': HORA }; }
  });
});

test('cada cuenta que apagó los avisos dice de qué casa es y quién es', () => {
  const con = (avisos) => { const s = valida(); s.servicio.avisosApagados = avisos; return s; };
  for (const mala of [[{ casa: 'o1' }], [{ casa: 'o1', nombre: 5 }], [{ casa: null, nombre: 'Ana' }],
    [{ casa: 'o1', nombre: 'Ana', rol: 'Gestor' }], [null], 'Ana', {}]) {
    assert.equal(sesionValida(con(mala)), false, JSON.stringify(mala));
  }
  // La lista vacía: nadie los apagó. Y sin casa, una identidad del servicio.
  for (const buena of [[], [{ casa: '', nombre: 'Rocío Vidal' }]]) {
    assert.equal(sesionValida(con(buena)), true, JSON.stringify(buena));
  }
});

// Los campos que reclama el validador salen de los tipos: `forma<T>` no
// compila con uno de menos ni con uno de más. Aquí basta ver que la forma los
// exige al leer: en estos niveles todos los campos son obligatorios, así que
// quitar cualquiera de los que lleva el estado de prueba tumba la restauración.
test('el validador reclama cada campo que el servicio guarda', () => {
  const niveles = {
    Estado: s => s, Servicio: s => s.servicio, Casa: s => casa(s), Comicio: s => comicio(s), sesion: s => s.sesion, demo: s => s.demo
  };
  let reclamados = 0;
  for (const [nivel, en] of Object.entries(niveles)) {
    for (const campo of Object.keys(en(valida()))) {
      const s = valida();
      delete en(s)[campo];
      assert.equal(sesionValida(s), false, `${nivel} sin «${campo}» debería tumbar la restauración`);
      reclamados++;
    }
  }
  assert.ok(reclamados > 30, `se reclaman ${reclamados} campos`);
});

// Una sesión vuelve por la recarga o por un fichero; si cada camino la mirara a
// su manera, un fichero aceptado se tiraría al recargar.
test('la recarga y el fichero releen la sesión por la misma puerta', () => {
  const servicio = readFileSync(new URL('../../src/services/polivoz.service.ts', import.meta.url), 'utf8');
  const cuerpo = (metodo) => servicio.match(new RegExp(`\\n  (?:private )?${metodo}\\([^)]*\\)[^{]*\\{([\\s\\S]*?)\\n  \\}\\n`))?.[1] ?? '';
  for (const metodo of ['#recuperarElEstado', 'motivoSinCargar']) {
    assert.match(cuerpo(metodo), /restaurarEstado\(/, `${metodo} relee por restaurarEstado`);
  }
  assert.equal([...servicio.matchAll(/sesionValida\(/g)].length, 0, 'y el servicio no pregunta a sesionValida por su cuenta');
  // Lo releído solo se pone al arrancar: fuera de ahí, `#poner` solo devuelve
  // la foto que se tomó en memoria antes de un acto que no se pudo guardar.
  assert.deepEqual([...servicio.matchAll(/this\.#poner\((\w+)\)/g)].map(m => m[1]).sort(), ['antes', 'estado'],
    'y lo releído solo se pone al arrancar');
});

test('los compromisos horarios se validan y se restauran sin compartir referencias', () => {
  const s = valida();
  comicio(s).calendario = crearCalendario({ fecha: '2026-03-22', huso: 'Europe/Madrid', diaDeCierre: 0 });
  const json = JSON.parse(JSON.stringify(s));
  assert.equal(sesionValida(json), true);
  const restaurado = comicio(restaurarEstado(json)).calendario;
  assert.deepEqual(restaurado, comicio(s).calendario);
  assert.ok(Object.isFrozen(restaurado));
  assert.ok(Object.isFrozen(restaurado.limites));
  assert.ok(Object.isFrozen(restaurado.desfases));
  comicio(json).calendario.limites[0] = 'alterado';
  assert.equal(sesionValida(json), false);
  assert.equal(restaurado.limites[0], comicio(s).calendario.limites[0]);
  assert.throws(() => restaurarEstado(json), /Sesión incompatible/);
  for (const v of [null, [], 42, {}]) assert.throws(() => restaurarEstado(v), /Sesión incompatible/);
});

// El nombre es la persona: dos filas iguales serían dos personas con una sola
// cuenta, buzón y rol.
test('un nombre repetido en el censo de una casa no pasa; las filas olvidadas, sí', () => {
  cadaUnoCae({
    'dos filas con el mismo nombre': [s => { casa(s).miembros.push(miembro(2, 'Ana')); }, 'un nombre repetido en el censo de una casa'],
    'dos filas con el mismo nombre, en otra casa': [s => {
      conOtroComicio(s, { casa: 'o2' });
      casa(s, 'o2').miembros.push(miembro(2, 'Berta'));
    }, 'un nombre repetido en el censo de una casa']
  });
  cadaUnoEntra({ 'dos filas olvidadas': s => { casa(s).miembros.push({ id: 2, olvidado: true }, { id: 3, olvidado: true }); } });
});

// Nadie lleva por nombre el rótulo de las filas que deja un olvido: se leería
// como una de ellas, y nadie podría cotejarlo ni nombrarlo.
test('un miembro no se llama como la fila que deja un olvido', () => {
  cadaUnoCae({
    'un miembro con el rótulo por nombre': [s => { casa(s).miembros.push(miembro(2, 'Identidad olvidada')); }, 'un miembro con la etiqueta del olvido por nombre'],
    'en otra casa': [s => {
      conOtroComicio(s, { casa: 'o2' });
      casa(s, 'o2').miembros.push(miembro(2, 'Identidad olvidada', { alta: { ...EN_LA_COLA } }));
    }, 'un miembro con la etiqueta del olvido por nombre']
  });
  cadaUnoEntra({
    'un nombre que todo objeto ya trae': s => { casa(s).miembros.push(miembro(2, 'constructor'), miembro(3, '__proto__')); },
    'un Técnico, con su fila en su casa': s => { casa(s).miembros.push(tecnico()); }
  });
});

// --- Lo que guarda la pestaña ---
//
// Las claves y su lectura y escritura están en `sesion.ts`. La pestaña es la
// del arnés (`pestana`), que puede negarse a escribir, puesta con `conPestana`.

// Lo que no es de la DEMO no se toca: el origen de la página publicada lo
// comparte con las demás de su cuenta.
const AJENA = 'de-otra-pagina';

test('sustituir la sesión se lleva lo que va con ella, y deja lo que no es suyo', () => {
  const p = pestana();
  for (const k of [CLAVE_ESTADO, CLAVE_BORRADORES, CLAVE_MENSAJES, CLAVE_FORMULARIOS, CLAVE_LEIDO, CLAVE_SALA_MONTADA, AJENA]) p.datos.set(k, '"x"');
  assert.equal(conPestana(p, () => sustituirLaSesion(null)), true);
  assert.deepEqual([...p.datos.keys()], [AJENA]);
  // Al cargar otra, queda solo la nueva.
  for (const k of [CLAVE_BORRADORES, CLAVE_LEIDO]) p.datos.set(k, '"x"');
  assert.equal(conPestana(p, () => sustituirLaSesion({ nueva: true })), true);
  assert.deepEqual([...p.datos.keys()].sort(), [CLAVE_ESTADO, AJENA].sort());
  assert.equal(p.datos.get(CLAVE_ESTADO), '{"nueva":true}');
});

// Un borrador, un mensaje a medio escribir y una marca de lectura, con su forma:
// registros con campos, que dicen de quién son.
const BORRADOR = { de: 'Ana', comicio: '1', contenido: 'Hola', firma: null };
const MENSAJE_A_MEDIAS = { de: 'Ana', para: 'Bea', casa: 'o1', texto: 'A medio escribir' };
const MARCA = { de: 'Ana', alcance: 'o1', hasta: 5 };
const ACUSE = { de: 'Ana', comicio: '1', fila: 7, eslabon: 'cd'.repeat(32) };

test('lo que el fichero lleva aparte se repone en su clave, y lo vacío no deja ninguna', () => {
  const p = pestana();
  for (const k of [CLAVE_BORRADORES, CLAVE_MENSAJES, CLAVE_LEIDO, CLAVE_ACUSES]) p.datos.set(k, '"de antes"');
  const aparte = revisarAparte({
    borradores: [BORRADOR],
    mensajes: [MENSAJE_A_MEDIAS], formularios: [], leido: [MARCA], acuses: [ACUSE]
  });
  assert.equal(conPestana(p, () => sustituirLaSesion({ nueva: true }, 'mía.json', aparte)), true);
  assert.deepEqual(JSON.parse(p.datos.get(CLAVE_BORRADORES)), aparte.borradores);
  assert.deepEqual(JSON.parse(p.datos.get(CLAVE_MENSAJES)), [MENSAJE_A_MEDIAS]);
  assert.deepEqual(JSON.parse(p.datos.get(CLAVE_LEIDO)), [MARCA]);
  assert.deepEqual(JSON.parse(p.datos.get(CLAVE_ACUSES)), [ACUSE]);
  assert.equal(p.datos.has(CLAVE_FORMULARIOS), false, 'sin formularios no queda la clave');
  // Si no cabe entera, no se carga a medias, sin las pruebas: sigue la de antes.
  const otra = pestana({ datos: new Map([[CLAVE_ESTADO, '"la de antes"'], [CLAVE_LEIDO, '"lo suyo"']]), tope: p.peso() - 40 });
  assert.equal(conPestana(otra, () => sustituirLaSesion({ nueva: true }, undefined, aparte)), false);
  assert.deepEqual([...otra.datos].sort(), [[CLAVE_LEIDO, '"lo suyo"'], [CLAVE_ESTADO, '"la de antes"']].sort());
  // Reiniciar no repone nada, aunque se le pase.
  assert.equal(conPestana(p, () => sustituirLaSesion(null, undefined, aparte)), true);
  assert.deepEqual([...p.datos.keys()], []);
});

test('lo de aparte se revisa por partes: lo que no se lee se queda fuera, y lo demás entra', () => {
  const vacio = { borradores: [], mensajes: [], formularios: [], leido: [], enterados: [], avisosLeidos: [], acuses: [], hojas: [], testigos: [], justificantes: [], testigosDelRegistro: [] };
  assert.deepEqual(revisarAparte(undefined), vacio);
  assert.deepEqual(revisarAparte([1]), vacio);
  assert.deepEqual(revisarAparte({ borradores: 'roto', leido: [MARCA],
    mensajes: [MENSAJE_A_MEDIAS, { ...MENSAJE_A_MEDIAS, texto: '  ' }, { ...MENSAJE_A_MEDIAS, para: 3 }, 'Hola'] }),
    { ...vacio, mensajes: [MENSAJE_A_MEDIAS], leido: [MARCA] });
  // La marca de las actas leídas dice el ordinal de una: un entero desde el uno.
  const ENTERADA = { de: 'Ana', casa: '1', hasta: 12 };
  assert.deepEqual(revisarAparte({ enterados: [ENTERADA, { ...ENTERADA, hasta: 0 }, { ...ENTERADA, hasta: 1.5 }, { ...ENTERADA, hasta: '12' },
    { ...ENTERADA, casa: 1 }, 'Hola'] }), { ...vacio, enterados: [ENTERADA] });
  // La de los avisos de la casa, la hora del último que se leyó.
  const AVISOS_LEIDOS = { de: 'Ana', casa: '1', hasta: 1796500000000 };
  assert.deepEqual(revisarAparte({ avisosLeidos: [AVISOS_LEIDOS, { ...AVISOS_LEIDOS, hasta: '12' }, { ...AVISOS_LEIDOS, hasta: Infinity },
    { ...AVISOS_LEIDOS, de: null }, 'Hola'] }), { ...vacio, avisosLeidos: [AVISOS_LEIDOS] });
  // Un acuse, con su fila como ordinal y su eslabón como huella.
  assert.deepEqual(revisarAcuses([ACUSE, { ...ACUSE, fila: 0 }, { ...ACUSE, fila: 1.5 }, { ...ACUSE, eslabon: 'zz' },
    { ...ACUSE, comicio: 1 }, { ...ACUSE, deMas: true }]), [ACUSE, ACUSE]);
  // Y la hoja de lo firmado, con quien la firmó, la sal y el texto de los que
  // sale: otra no acredita nada.
  const SAL = 'ab'.repeat(16), FIRMADO = 'Abrir la sala a las ocho.';
  const HOJA = { de: 'Ana', comicio: '1', hoja: createHash('sha256').update(`${SAL}:"Ana","${FIRMADO}"`).digest('hex'), sal: SAL, texto: FIRMADO };
  assert.deepEqual(revisarHojas([HOJA, { ...HOJA, hoja: HOJA.hoja.toUpperCase() }, { ...HOJA, de: null }, { ...HOJA, de: 'Berta' }, { ...HOJA, sal: '0'.repeat(32) },
    { ...HOJA, sal: 'AB'.repeat(16) }, { ...HOJA, texto: `${FIRMADO} ` }, { ...HOJA, texto: '' }, { ...HOJA, deMas: true }]), [HOJA, HOJA]);
  // Y el testigo del cierre: cuántas filas, desde cero, y el eslabón de la
  // última, vacío solo si no hay ninguna.
  const TESTIGO = { de: 'Ana', comicio: '1', filas: 12, eslabon: 'ab'.repeat(32) }, VACIO = { ...TESTIGO, filas: 0, eslabon: '' };
  assert.deepEqual(revisarTestigos([TESTIGO, VACIO, { ...TESTIGO, filas: -1 }, { ...TESTIGO, filas: 2.5 }, { ...TESTIGO, eslabon: '' },
    { ...VACIO, eslabon: TESTIGO.eslabon }, { ...TESTIGO, eslabon: 'zz' }, { ...TESTIGO, comicio: 1 }]), [TESTIGO, VACIO]);
  // Y los justificantes: al menos una fila, cada una con su ID como ordinal,
  // sin repetirlo, lo que dice como la escribe el libro (un emparejamiento o un
  // voto) y su eslabón como huella; lo de más no entra.
  const FILA = { fila: 1, accion: '1 vs. 2', eslabon: '12'.repeat(32) };
  const JUSTIFICANTE = { de: 'Ana', comicio: '1', previas: 2, filas: [FILA, { ...FILA, fila: 5, accion: 'Gana 2' }] };
  const conLaFila = (fila) => ({ ...JUSTIFICANTE, filas: [fila] });
  assert.deepEqual(revisarJustificantes([JUSTIFICANTE, { ...JUSTIFICANTE, filas: [] }, { ...JUSTIFICANTE, previas: -1 }, { ...JUSTIFICANTE, previas: 1.5 },
    { ...JUSTIFICANTE, filas: [FILA, FILA] }, conLaFila({ ...FILA, fila: 0 }), conLaFila({ ...FILA, fila: 2.5 }), conLaFila({ ...FILA, eslabon: 'x' }),
    conLaFila({ fila: 3, eslabon: FILA.eslabon }), conLaFila({ ...FILA, accion: 'Gana' }), conLaFila({ ...FILA, accion: 'Anulado por derecho al olvido' }),
    conLaFila({ ...FILA, accion: '1 vs. 2 ' }), conLaFila({ ...FILA, deMas: true })]), [JUSTIFICANTE, conLaFila(FILA)]);
  // Y el testigo del registro: al menos un acta, y el eslabón de la última
  // como huella; uno vacío no compromete nada.
  const DEL_REGISTRO = { de: 'Ana', comicio: '1', actas: 7, eslabon: 'cd'.repeat(32) };
  assert.deepEqual(revisarTestigosDelRegistro([DEL_REGISTRO, { ...DEL_REGISTRO, actas: 0, eslabon: '' }, { ...DEL_REGISTRO, actas: 0 },
    { ...DEL_REGISTRO, actas: 1.5 }, { ...DEL_REGISTRO, eslabon: '' }, { ...DEL_REGISTRO, eslabon: 'CD'.repeat(32) }, { ...DEL_REGISTRO, de: 3 },
    { ...DEL_REGISTRO, deMas: true }]), [DEL_REGISTRO, DEL_REGISTRO]);
  assert.deepEqual(revisarMensajes(null), []);
  assert.deepEqual(revisarMensajes(['Hola']), []);
  // Ni un diccionario por claves compuestas.
  assert.deepEqual(revisarMensajes({ '["Ana","gestores","Bea","o1"]': 'Hola' }), []);
  // Lo que entra no arrastra campos que no son suyos.
  assert.deepEqual(revisarMensajes([{ ...MENSAJE_A_MEDIAS, deMas: true }]), [MENSAJE_A_MEDIAS]);
});

test('la sesión cargada de un fichero lo dice una sola vez, y reiniciar se lo lleva', () => {
  const p = pestana();
  assert.equal(conPestana(p, () => sustituirLaSesion({ nueva: true }, 'mía.json')), true);
  assert.equal(p.datos.get(CLAVE_SEGUIDA), '"mía.json"');
  assert.equal(conPestana(p, () => tomarSesionSeguida()), 'mía.json');
  assert.equal(conPestana(p, () => tomarSesionSeguida()), null, 'una recarga después ya no lo repite');
  // Reiniciar no viene de ningún fichero, aunque quedara apuntado uno.
  p.datos.set(CLAVE_SEGUIDA, '"vieja.json"');
  assert.equal(conPestana(p, () => sustituirLaSesion(null, 'nada.json')), true);
  assert.equal(p.datos.has(CLAVE_SEGUIDA), false);
  // Lo apuntado que no es un nombre no se dice.
  for (const raro of ['""', '42', '{no es json']) {
    p.datos.set(CLAVE_SEGUIDA, raro);
    assert.equal(conPestana(p, () => tomarSesionSeguida()), null, raro);
    assert.equal(p.datos.has(CLAVE_SEGUIDA), false);
  }
  assert.equal(conPestana(undefined, () => tomarSesionSeguida()), null, 'sin pestaña, nada');
});

test('sin cuota, sustituir dice que no y guardar también, sin reventar', () => {
  const p = pestana({ tope: 0 });
  assert.equal(conPestana(p, () => sustituirLaSesion({})), false);
  assert.equal(conPestana(p, () => guardarEn(CLAVE_LEIDO, { a: 1 })), false);
  // Quitar no escribe: funciona sin cuota.
  p.datos.set(CLAVE_LEIDO, '{}');
  assert.equal(conPestana(p, () => guardarEn(CLAVE_LEIDO, [], true)), true);
  assert.equal(p.datos.has(CLAVE_LEIDO), false);
  // Sin pestaña.
  assert.equal(conPestana(undefined, () => guardarEn(CLAVE_LEIDO, [MARCA])), false);
  assert.deepEqual(conPestana(undefined, () => leerGuardado(CLAVE_LEIDO, revisarLeido, [])), []);
});

test('varias claves se guardan juntas: si una no cabe, las demás quedan como estaban', () => {
  const p = pestana({ datos: new Map([[CLAVE_ESTADO, '"antes"'], [CLAVE_LEIDO, '["algo que se va"]']]) });
  const cosas = [{ clave: CLAVE_ESTADO, valor: 'un estado que pesa más' }, { clave: CLAVE_LEIDO, valor: [] }, { clave: CLAVE_BORRADORES, valor: [BORRADOR] }];
  const antes = [...p.datos].sort(), copia = pestana({ datos: new Map(p.datos) });
  assert.equal(conPestana(copia, () => guardarJuntas(cosas)), true);
  assert.deepEqual([...copia.datos], [[CLAVE_ESTADO, '"un estado que pesa más"'], [CLAVE_BORRADORES, JSON.stringify([BORRADOR])]], 'con sitio, todas, y la vacía se quita');
  p.tope = copia.peso() - 1;
  assert.equal(conPestana(p, () => guardarJuntas(cosas)), false, 'falta un carácter para la última');
  assert.deepEqual([...p.datos].sort(), antes);
  assert.equal(conPestana(undefined, () => guardarJuntas(cosas)), false, 'sin pestaña, ninguna');
});

test('leer lo guardado: nada, texto roto o forma ajena dan lo vacío', () => {
  const p = pestana();
  const leer = () => conPestana(p, () => leerGuardado(CLAVE_BORRADORES, revisarBorradores, []));
  assert.deepEqual(leer(), []);
  p.datos.set(CLAVE_BORRADORES, '{no es json');
  assert.deepEqual(leer(), []);
  p.datos.set(CLAVE_BORRADORES, JSON.stringify([BORRADOR, { de: 3 }, 'suelto']));
  assert.deepEqual(leer(), [BORRADOR]);
  // Sin nada guardado no se revisa: es lo vacío.
  assert.equal(conPestana(pestana(), () => leerGuardado(CLAVE_LEIDO, () => 'revisado', 'vacío')), 'vacío');
});

test('los borradores: una lista de ellos, y nada más', () => {
  const soloLaFirma = { ...BORRADOR, contenido: null, firma: 'Ana' };
  assert.deepEqual(revisarBorradores([soloLaFirma]), [soloLaFirma]);
  // Uno suelto no es una lista: no se lee.
  assert.deepEqual(revisarBorradores(soloLaFirma), []);
  assert.deepEqual(revisarBorradores(null), []);
  // Lo que entra no arrastra campos que no son suyos.
  assert.deepEqual(revisarBorradores([{ ...BORRADOR, deMas: true }]), [BORRADOR]);
  // Cada uno lleva autor y comicio, y lo escrito y la firma son texto o nada. Un
  // nulo en la lista se descarta sin tumbar la lectura.
  assert.deepEqual(revisarBorradores([null, sin('de', BORRADOR), sin('comicio', BORRADOR), { ...BORRADOR, contenido: 7 }, { ...BORRADOR, firma: 3 }, BORRADOR]), [BORRADOR]);
});

test('los formularios, de quién y de qué son; lo leído, horas y nada más', () => {
  const formulario = { de: 'Ana', formulario: 'comicio', donde: 's1', valor: { x: 1 } };
  assert.deepEqual(revisarFormularios([formulario, { ...formulario, donde: 7 }, { de: 'Ana', formulario: 'marco', donde: '' },
    { ...formulario, valor: null }, 2]), [formulario]);
  assert.deepEqual(revisarFormularios({ '["Ana","comicio","s1"]': { x: 1 } }), []);
  assert.deepEqual(revisarFormularios('texto'), []);
  assert.deepEqual(revisarLeido([MARCA, { ...MARCA, hasta: 'ayer' }, { ...MARCA, hasta: Infinity }, { ...MARCA, hasta: null },
    { ...MARCA, de: 4 }, 5]), [MARCA]);
  assert.deepEqual(revisarLeido({ '["Ana","Participante","o1"]': 5 }), []);
});

// El arranque lee lo guardado por aquí, y no por su cuenta: con un almacén
// fingido en un solo sitio se carga también el servicio.
test('al arrancar, lo guardado se entrega sin interpretar', () => {
  const p = pestana();
  assert.equal(conPestana(p, () => estadoGuardado()), null, 'en una pestaña nueva, nada');
  p.datos.set(CLAVE_BORRADORES, '[]');
  assert.equal(conPestana(p, () => estadoGuardado()), null, 'ni con solo lo de la pestaña');
  // Tal como está, aunque no sea JSON: interpretarlo es de `restaurarEstado`.
  p.datos.set(CLAVE_ESTADO, '{no es json');
  assert.equal(conPestana(p, () => estadoGuardado()), '{no es json');
  assert.deepEqual([...p.datos.keys()].sort(), [CLAVE_ESTADO, CLAVE_BORRADORES].sort(), 'y leerlo no borra nada');
  assert.throws(() => conPestana({ getItem() { throw new DOMException('Bloqueado', 'SecurityError'); }, length: 0 },
    () => estadoGuardado()), /Bloqueado/, 'y un almacén que no se deja leer da un error, como un estado roto');
});

test('descartar lo guardado tira el estado y deja lo de la pestaña; sin almacén, no revienta', () => {
  const p = pestana();
  for (const k of [CLAVE_ESTADO, CLAVE_BORRADORES, CLAVE_LEIDO]) p.datos.set(k, '"x"');
  conPestana(p, () => descartarEstado());
  assert.deepEqual([...p.datos.keys()].sort(), [CLAVE_BORRADORES, CLAVE_LEIDO].sort());
  assert.doesNotThrow(() => conPestana(undefined, () => descartarEstado()));
});
