// Los buscadores del correo, del directorio y de los documentos: qué encuentra
// cada uno, sin tildes ni mayúsculas. Buscar no cambia un documento ni sus
// números, y no enseña uno que aún no es público ni a gente de otra casa.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { angularFingido, cargar } from './arnes.mjs';
// Las señales de verdad: una derivada que no siga lo que lee se queda vieja,
// como en la aplicación.
import { signal } from '@angular/core';

// El buscador común de verdad, el que importan las salas.
const busqueda = cargar('src/components/ui/busqueda.ts');
// Los grupos del directorio, también de verdad: con ellos nombra la pantalla
// el canal de cada mensaje, que también se busca.
const vistas = cargar('src/components/vistas-de-comunicacion.ts');
// El historial de verdad, por lo que leen las pantallas de su retrato
// (`delRetrato` y sus guardas). Sin retrato, cada una se abre como nueva.
const historial = cargar('src/components/ui/historial.ts', { '@angular/core': angularFingido() });

// Lo que solo va en los `imports` del decorador, o no se pisa en estas pruebas,
// se finge vacío, y por su nombre: lo demás es un error (`cargar`).
const VACIOS_DEL_BUZON = new Set(['@angular/common', '@angular/router', './ui/boton.directive', './ui/buscador.component',
  './ui/carril.directive', './ui/chapa.directive', './ui/copiar.component', './ui/redaccion.component', './ui/encabezado.component',
  './ui/ficha.directive', './ui/icono.component', './ui/marcado.component', './ui/pestanas.component', './ui/pie.component',
  './tablon-de-avisos.component']);
const VACIOS_DE_LA_SALA = new Set(['@angular/common', '@angular/router', '../../services/polivoz.service', '../ui/boton.directive',
  '../ui/buscador.component', '../ui/cartel.component', '../ui/como-se-hace.component', '../ui/en-grupos.component', '../ui/huella.component',
  '../ui/descarga', '../ui/icono.component', '../ui/impresion', '../ui/mostrar-mas.component', '../ui/otra-vez.directive', './muestra.component',
  './reglas.component', './tabla-contribuciones.component', './tabla-participantes.component', './comprobaciones']);

function buzones(rol = 'Participante') {
  const mensajes = Object.freeze([
    Object.freeze({ id: '1', de: 'José García', para: 'Ana', cuerpo: 'Revisión de la biblioteca', grupo: 'gestores', organizacion: 'Ateneo', casa: 'ateneo', enviado: 1 }),
    Object.freeze({ id: '2', de: 'Luis', para: 'Ana', cuerpo: 'Horario de apertura', grupo: 'participantes', organizacion: 'Puente Verde', casa: 'puente', enviado: 2 }),
    Object.freeze({ id: '3', de: 'Ana', para: 'José García', cuerpo: 'Gracias por la revisión', grupo: 'gestores', organizacion: 'Ateneo', casa: 'ateneo', enviado: 3 }),
    Object.freeze({ id: '4', de: 'Luis', para: 'Eva', cuerpo: 'Biblioteca privada', grupo: 'participantes', organizacion: 'Ateneo', casa: 'ateneo', enviado: 4 })
  ]);
  const servicio = {
    miNombre: () => 'Ana', miRol: () => rol,
    // El de verdad trae solo lo de quien mira; este, todo lo de la casa, para
    // que el filtro de la pantalla tenga algo que dejar fuera.
    correoDeLaCasa: () => mensajes.filter(m => m.casa === 'ateneo'),
    mensajesDelServicio: () => mensajes,
    comicioActivo: () => 'ateneo', casaActiva: () => 'ateneo', nombreDeLaCasa: () => 'Ateneo',
    // Lo leído del buzón lo prueba `correo`; sin estas dos la pantalla no se
    // construye.
    leidoHasta: () => 0, marcarBuzonLeido: () => {}
  };
  class PolivozService {}
  const { ComunicacionComponent } = cargar('src/components/comunicacion.component.ts', name => {
    if (name === '@angular/core') return angularFingido({
      // La ruta, sin fragmento ni `?para=` que abra el redactor. Y el
      // historial sin retrato que devolver: la pantalla se abre como nueva.
      inject: token => token === PolivozService ? servicio : { fragment: null, snapshot: { fragment: null, queryParamMap: { get: () => null } }, retratarse: () => undefined }
    });
    if (name === '@angular/core/rxjs-interop') return { toSignal: () => () => null };
    if (name === '../services/polivoz.service') return { PolivozService };
    if (name === './ui/aviso.component') return { Aviso: class {} };
    if (name === './vistas-de-comunicacion') return vistas;
    // El foco lo mira `correo`, en el navegador.
    if (name === './ui/foco') return { enfocador: () => () => {} };
    if (name.endsWith('/busqueda')) return busqueda;
    if (name.endsWith('/historial')) return historial;
    if (VACIOS_DEL_BUZON.has(name)) return {};
  });
  const component = new ComunicacionComponent();
  return { component, servicio, mensajes, buscar: q => {
    component.consultaBuzon.set(q);
    return Array.from(component.mensajesVisibles(), m => m.id);
  } };
}

test('el buscador común: sin tildes, sin mayúsculas, y cada palabra por su lado', () => {
  const { terminosDe, coincide } = busqueda;
  assert.deepEqual([...terminosDe('María GONZÁLEZ Núñez')], ['maria', 'gonzalez', 'nunez']);
  assert.deepEqual([...terminosDe('  Lucía   méndez ')], ['lucia', 'mendez'], 'cada palabra, sin tildes ni espacios de sobra');
  assert.ok(coincide(terminosDe('gonzalez maria'), ['María González']), 'en cualquier orden');
  assert.ok(coincide(terminosDe('nunez'), ['Pedro Núñez']), 'la eñe cuenta como ene: quien no la tiene en el teclado también encuentra');
  assert.ok(!coincide(terminosDe('maria perez'), ['María González']), 'todas las palabras, no alguna');
  assert.ok(coincide(terminosDe('secretaria lucia'), ['Lucía Méndez', 'Secretaría']), 'cada palabra, en el campo que sea');
  assert.ok(!coincide(terminosDe('mendezsecretaria'), ['Lucía Méndez', 'Secretaría']),
    'pero ninguna se forma pegando el final de un campo y el principio del siguiente');
  // Cualquier blanco separa: lo pegado de una tabla puede traer tabuladores o
  // espacios duros.
  const [tabulador, fijo] = [String.fromCharCode(9), String.fromCharCode(0xa0)];
  assert.deepEqual([...terminosDe(`lucía${tabulador}méndez${fijo}garcía`)], ['lucia', 'mendez', 'garcia'],
    'cada palabra, la separe el blanco que la separe');
  assert.ok(coincide(terminosDe('   '), ['lo que sea']), 'sin consulta, todo');
  assert.ok(coincide(terminosDe('12'), ['Renovar la biblioteca'], 12), 'el identificador, exacto');
  assert.ok(!coincide(terminosDe('2'), ['Renovar la biblioteca'], 12), 'y solo exacto: el 2 no encuentra al 12');
  assert.ok(!coincide(terminosDe('#2'), ['Renovar la biblioteca'], 12), 'ni «#2», que es el 2 y nada más');
  // Ni el número que empieza otro: con «empieza por», el 1 daría el 10, el 12
  // y el 100, y «Buscar mi fila» dejaría varias a quien tiene el 1.
  for (const otro of [10, 12, 100]) {
    assert.ok(!coincide(terminosDe('1'), ['Renovar la biblioteca'], otro), `el 1 no encuentra al ${otro}`);
    assert.ok(!coincide(terminosDe('#1'), ['Renovar la biblioteca'], otro), `ni «#1» al ${otro}`);
  }
  assert.ok(coincide(terminosDe('#1'), ['Renovar la biblioteca'], 1), 'y al 1, sí');
  assert.ok(coincide(terminosDe('3'), ['Elvira Pardo', 'Escalera 3'], 9), 'un número suelto también es texto');
  assert.ok(!coincide(terminosDe('#3'), ['Elvira Pardo', 'Escalera 3'], 9), 'pero «#3» es el identificador 3 y nada más');
  assert.ok(coincide(terminosDe('#3'), ['Rosa Cifuentes', 'Escalera 2'], 3), 'y ese sí lo contesta');
  assert.ok(coincide(terminosDe('#7'), ['Mi contribución es la #7.']) && !coincide(terminosDe('#7'), ['Llega a las 7.']),
    'donde las filas no llevan número, «#7» es lo que está escrito');
  assert.ok(coincide(terminosDe('#'), ['Una almohadilla #'], 1), 'una almohadilla sola sigue siendo texto');
});

test('el buzón combina persona, texto y canal sin distinguir tildes ni orden, y respeta su identidad y su organización', () => {
  const f = buzones();
  assert.deepEqual(f.buscar(' BIBLIOTECA   jose gestores '), ['1']);
  assert.deepEqual(f.buscar('revisión'), ['1']);
  assert.deepEqual(f.buscar('biblioteca inexistente'), []);
  assert.deepEqual(f.buscar('privada'), [], 'no muestra mensajes entre otras personas');
  assert.deepEqual(f.buscar('puente'), [], 'no amplía el ámbito de un participante');
  for (const q of ['ana', 'ateneo']) assert.deepEqual(f.buscar(q), [], `«${q}» es de quien mira, y no distingue ningún mensaje`);
  assert.deepEqual(f.buscar('   '), ['1']);
  assert.equal(f.component.recibidos().length, 1);
});

test('el personal de servicio puede buscar por organización sin perder el destino de respuesta', () => {
  const f = buzones('Técnico');
  assert.deepEqual(f.buscar('verde horario'), ['2']);
  assert.equal(f.component.mensajesVisibles()[0], f.mensajes[1]);
  assert.equal(f.component.mensajesVisibles()[0].casa, 'puente');
  assert.deepEqual(f.buscar(''), ['1', '2']);
});

test('la consulta se aplica al cambiar de buzón y limpiar recupera los mensajes en su orden', () => {
  const f = buzones('Técnico');
  assert.deepEqual(f.buscar('jose'), ['1']);
  f.component.buzon.set('enviados');
  assert.deepEqual(Array.from(f.component.mensajesVisibles(), m => m.id), ['3']);
  assert.deepEqual(f.buscar(''), ['3']);
  assert.equal(f.component.enviados().length, 1);
  f.component.buzon.set('recibidos');
  assert.deepEqual(f.buscar(''), ['1', '2']);
});

// La conversación con una persona: lo recibido de ella y lo enviado a ella, en
// la casa en que se guarda, de lo más antiguo a lo más reciente, y entera.
test('la conversación junta lo recibido de una persona y lo enviado a ella, en orden y entera', () => {
  const f = buzones();
  const [deJose] = f.component.recibidos();
  assert.equal(f.component.enLaConversacion(deJose), 2, 'la de José García lleva su mensaje y la respuesta de Ana');
  f.component.consultaBuzon.set('revisión');
  f.component.abrirConversacion(deJose);
  assert.deepEqual(Array.from(f.component.mensajesVisibles(), m => m.id), ['1', '3'],
    'abierta, la pregunta antes que la respuesta, y entera aunque haya algo buscado');
  assert.deepEqual([...f.component.terminosALaVista()], [], 'sin marcar lo buscado');
  assert.ok(f.component.recibido(f.mensajes[0]) && !f.component.recibido(f.mensajes[2]), 'cada fila, recibida o enviada según quién la escribió');
  assert.equal(f.component.enLaConversacion(deJose), 0, 'y dentro no se ofrece abrirla otra vez');
  f.component.verLista('enviados');
  assert.equal(f.component.conversacionAbierta(), null, 'una lista la cierra');
  assert.deepEqual(Array.from(f.component.mensajesVisibles(), m => m.id), ['3'], 'y vuelve con lo buscado');
  const t = buzones('Técnico');
  const [, deLuis] = t.component.recibidos();
  assert.equal(t.component.enLaConversacion(deLuis), 1, 'lo de Luis, en Puente Verde, va solo: no hay conversación que abrir');
});

// El canal se nombra como su pestaña: desde una casa, el Anfitrión es uno;
// solo el personal del servicio, que escribe a todas, tiene Anfitriones.
test('el canal del Anfitrión, en singular desde una casa y en plural para el personal del servicio', () => {
  for (const [rol, nombre] of [['Participante', 'Anfitrión'], ['Gestor', 'Anfitrión'], ['Técnico', 'Anfitriones'], ['Propietario', 'Anfitriones']]) {
    const { component } = buzones(rol);
    assert.equal(component.canalCorto('anfitrion'), nombre, `${rol}: el canal del mensaje`);
    assert.equal(component.etiquetaDelCanal('anfitrion'), `${nombre} · Comicios de la casa y quejas sobre los Gestores`, `${rol}: el del redactor`);
    assert.equal(component.grupos().find(g => g.id === 'anfitrion')?.titulo, nombre, `${rol}: y la pestaña`);
  }
  const { component } = buzones();
  assert.deepEqual(Array.from(component.grupos(), g => g.titulo), ['Dirección', 'Técnicos', 'Anfitrión', 'Gestores', 'Participantes'],
    'las cinco pestañas, en el orden de la cadena de confianza, y la primera con el nombre de quien recibe: la Dirección');
  assert.equal(component.canalCorto('otro'), 'Mensaje', 'y lo que no es un grupo se dice «Mensaje»');
});

function directorio(rol = 'Participante') {
  const f = buzones(rol);
  const personas = Object.freeze([
    Object.freeze({ nombre: 'Ana', vinculo: 'Socia', organizacion: 'Ateneo', casa: 'ateneo', cuenta: { rol: 'Participante' } }),
    Object.freeze({ nombre: 'José García', vinculo: 'Biblioteca', organizacion: 'Ateneo', casa: 'ateneo', cuenta: { rol: 'Participante' } }),
    Object.freeze({ nombre: 'Luis', vinculo: 'Verificación', organizacion: 'Ateneo', casa: 'ateneo', cuenta: { rol: 'Gestor' } }),
    Object.freeze({ nombre: 'Eva Martín', vinculo: 'Administración', organizacion: 'Puente Verde', casa: 'puente', cuenta: { rol: 'Gestor' } }),
    Object.freeze({ nombre: 'Miguel Serrano', vinculo: 'Sistemas', organizacion: 'Puente Verde', casa: 'puente', cuenta: { rol: 'Técnico' } })
  ]);
  Object.assign(f.servicio, {
    censoDelServicio: () => personas,
    censoDelComicio: id => personas.filter(p => p.casa === id),
    censoDeLaCasa: () => personas.filter(p => p.casa === 'ateneo'),
    // Como el del servicio: los Participantes de la casa de la sesión, sin la
    // identidad propia (`participantesDeLaCasa`).
    participantesDeLaCasa: () => personas.filter(p => p.casa === 'ateneo' && p.cuenta.rol === 'Participante' && p.nombre !== 'Ana'),
    estadoDeLaCuenta: name => personas.find(p => p.nombre === name).cuenta,
    // Señales, como en el servicio: lo que el directorio derive de ellas las
    // sigue. La cuenta de quien mira, cotejada.
    conectada: signal(true),
    escribeSinCotejo: signal(false)
  });
  f.component.grupo.set('participantes');
  return { ...f, buscarPersona: q => {
    f.component.consultaDirectorio.set(q);
    return Array.from(f.component.personasVisibles(), p => p.nombre);
  } };
}

test('el directorio busca por nombre, vínculo y organización conservando número y destino', () => {
  const f = directorio('Propietario');
  f.component.grupo.set('gestores');
  assert.deepEqual(f.buscarPersona('  VERDE administracion   MARTIN '), ['Eva Martín']);
  const persona = f.component.personasVisibles()[0];
  assert.equal(persona.numero, 2);
  assert.equal(persona.casa, 'puente');
  assert.equal(f.component.contactos().length, 2);
  assert.deepEqual(f.buscarPersona(''), ['Luis', 'Eva Martín']);
});

// El personal del servicio no abre conversación con quien solo participa: su
// pestaña de Participantes no le ofrece a nadie, y lleva a los responsables.
test('al personal del servicio, la pestaña de los Participantes no le ofrece a nadie', () => {
  for (const rol of ['Propietario', 'Técnico']) {
    const f = directorio(rol);
    assert.deepEqual(f.buscarPersona(''), [], `${rol}: sin nadie a quien abrir conversación`);
    assert.match(f.component.vacio(), /^El personal del servicio no abre conversación con los Participantes/, `${rol}: y lo dice`);
    assert.equal(f.component.suplente()?.fragmento, 'anfitrion', `${rol}: y lleva a los Anfitriones`);
  }
});

test('la búsqueda del directorio no muestra otras casas, otros roles ni la identidad propia', () => {
  const f = directorio();
  assert.deepEqual(f.buscarPersona('jose biblioteca'), ['José García']);
  for (const q of ['Ana', 'Verificación', 'Puente']) assert.deepEqual(f.buscarPersona(q), []);
  // Un Técnico sale por su nombre o por su vínculo, y no por la casa en que
  // tiene su cuenta, que su fila no dice; tampoco a otro Técnico.
  for (const rol of ['Participante', 'Técnico']) {
    const otro = directorio(rol);
    otro.component.grupo.set('tecnicos');
    assert.deepEqual(['serrano sistemas', 'verde'].map(q => otro.buscarPersona(q)), [['Miguel Serrano'], []], rol);
  }
  f.servicio.conectada.set(false);
  assert.deepEqual(f.buscarPersona(''), []);
});

test('sin cotejo, la pestaña de los Participantes no ofrece a nadie', () => {
  const f = directorio();
  assert.deepEqual(f.buscarPersona(''), ['José García']);
  f.servicio.escribeSinCotejo.set(true);
  assert.deepEqual(f.buscarPersona(''), [], 'a quien no coteja solo se le contesta, desde el buzón');
});

test('buscar personas es independiente del filtro de mensajes y responde al cambio de canal', () => {
  const f = directorio();
  f.component.consultaBuzon.set('otro texto');
  assert.deepEqual(f.buscarPersona('garcia'), ['José García']);
  f.component.grupo.set('gestores');
  assert.deepEqual(f.buscarPersona('garcia'), []);
  assert.deepEqual(f.buscarPersona('  '), ['Luis']);
  assert.equal(f.component.consultaBuzon(), 'otro texto');
});

// Los tramos y el foco de verdad: el renglón del buscador sale de ahí. Enfocar
// la fila nueva, o un control tras buscar, espera a un pintado que aquí no
// llega; lo primero tiene su prueba aparte.
const conLaVista = (afterNextRender) => ({ '@angular/core': { afterNextRender },
  './vista': cargar('src/components/ui/vista.ts', { '@angular/core': { afterNextRender } }) });
const cargarTramos = (afterNextRender) => cargar('src/components/ui/tramos.ts', conLaVista(afterNextRender));
const tramos = cargarTramos(() => {});
const foco = cargar('src/components/ui/foco.ts', conLaVista(() => {}));
// `muchas` añade filas tras las tres de siempre, para pasar del primer tramo.
function montaje(censo = false, { yo = null, censoPedido = null, muchas = 0 } = {}) {
  const extra = Array.from({ length: muchas }, (_, i) => censo
    ? Object.freeze({ id: 100 + i, nombre: `Persona ${100 + i}`, vinculo: 'Portal' })
    : Object.freeze({ id: String(100 + i), texto: `Contribución ${100 + i}` }));
  const publications = Object.freeze(censo ? [
    Object.freeze({ id: 2, nombre: 'Ana García', vinculo: 'Administración' }),
    Object.freeze({ id: 12, nombre: 'José Pérez', vinculo: 'Biblioteca' }),
    Object.freeze({ id: 30, nombre: 'Ana Martín', vinculo: '' }),
    ...extra
  ] : [
    Object.freeze({ id: '2', texto: 'Más participación en la organización' }),
    Object.freeze({ id: '12', texto: 'Renovar la biblioteca' }),
    Object.freeze({ id: '30', texto: 'Participación y diálogo' }),
    ...extra
  ]);
  // Señales, como en el servicio y en `impresion.ts`: lo que la pantalla derive
  // de ellas las sigue.
  const publicResults = signal(true), imprimiendo = signal(false);
  // La sala y su búsqueda por tramos (`busqueda-por-tramos.ts`), la de verdad,
  // con lo mismo fingido.
  const importa = name => {
    if (name === './busqueda-por-tramos') return cargar('src/components/transparencia/busqueda-por-tramos.ts', importa);
    if (name === '@angular/core') return angularFingido({
      inject: () => ({
        // Las filas de cada archivo (`ComprobacionesPublicadas`), con el libro
        // vacío.
        censo: () => publications,
        lista: () => censo ? [] : publications,
        libroLeido: () => ({ filas: [] }),
        censoPublico: publicResults,
        resultadosPublicos: publicResults,
        // Sin sesión, salvo que la prueba diga quién mira (su fila sale
        // marcada).
        haySesion: () => yo !== null,
        miNombre: () => yo ?? '',
        // La ruta: con qué búsqueda se abre el censo.
        snapshot: { queryParamMap: { get: (k) => (k === 'censo' ? censoPedido : null) } },
        // Impresión (`impresion.ts`): en pantalla, el tramo; en papel, todo.
        tope: (limite) => imprimiendo() ? Infinity : limite,
        // El historial, sin retrato que devolver: la sala se abre como nueva.
        retratarse: () => undefined
      })
    });
    if (name.endsWith('/busqueda')) return busqueda;
    if (name.endsWith('/tramos')) return tramos;
    if (name.endsWith('/foco')) return foco;
    if (name.endsWith('/historial')) return historial;
    if (VACIOS_DE_LA_SALA.has(name)) return {};
  };
  const sala = cargar(censo ? 'src/components/transparencia/participantes.component.ts'
    : 'src/components/transparencia/contribuciones.component.ts', importa);
  const component = censo ? new sala.ParticipantesComponent() : new sala.ContribucionesComponent();
  return {
    component, publications,
    close: () => publicResults.set(false),
    imprimir: (si = true) => imprimiendo.set(si),
    find: query => { component.consulta.set(query); return Array.from(component.visibles(), p => p.id); }
  };
}
test('busca palabras sin distinguir mayúsculas, tildes ni orden, y un identificador entero, solo o con ellas', () => {
  for (const [censo, casos] of [
    [false, [['  ORGANIZACION   participacion  ', '2'], ['PARTICIPACIÓN', '2', '30'], ['dialogo', '30'], ['2', '2'], ['12 biblioteca', '12'], ['12 participación']]],
    [true, [['  ADMINISTRACION garcia ', 2], ['ANA', 2, 30], ['12 jose biblioteca', 12], ['2', 2], ['12 ana']]]]) {
    const f = montaje(censo);
    for (const [consulta, ...hallados] of casos) assert.deepEqual(f.find(consulta), hallados, `«${consulta}», ${censo ? 'en el censo' : 'en las contribuciones'}`);
  }
});
test('limpiar recupera todas las filas sin alterar el documento ni sus números', () => {
  const f = montaje();
  assert.deepEqual(f.find('inexistente'), []);
  assert.deepEqual(f.find(''), ['2', '12', '30']);
  assert.deepEqual(f.find('   '), ['2', '12', '30']);
  assert.equal(f.component.resumen(), '3 contribuciones');
  assert.equal(f.publications[0].texto, 'Más participación en la organización');
});
test('la búsqueda no devuelve un documento que no es público: antes del cierre ni después del olvido', () => {
  for (const [censo, consulta] of [[false, 'participación'], [true, 'ana']]) {
    const f = montaje(censo), cual = censo ? 'el censo' : 'las contribuciones';
    f.close();
    assert.deepEqual(f.find(consulta), [], cual);
    assert.deepEqual(f.find(''), [], cual + ', sin buscar nada');
  }
});

test('filtrar el censo conserva sus identidades, orden y total', () => {
  const f = montaje(true);
  assert.deepEqual(f.find('martin'), [30]);
  assert.deepEqual(f.find('sin coincidencia'), []);
  assert.deepEqual(f.find('   '), [2, 12, 30]);
  assert.equal(f.component.resumen(), '3 participantes');
  assert.equal(f.component.visibles()[0], f.publications[0]);
});

test('la fila de quien mira sale marcada, y solo esa; las demás, las mismas', () => {
  const f = montaje(true, { yo: 'José Pérez' });
  const filas = f.component.visibles();
  assert.deepEqual(filas.map(u => u.propia === true), [false, true, false]);
  assert.equal(filas[0], f.publications[0], 'una fila ajena no se copia: es la del censo');
  assert.deepEqual({ ...filas[1], propia: undefined }, { ...f.publications[1], propia: undefined },
    'y la propia lleva lo mismo que el censo, con la marca encima');
  assert.equal(f.publications[1].propia, undefined, 'sin tocar la fila del documento');
  assert.deepEqual(f.find('jose'), [12], 'y se sigue encontrando como cualquier otra');
});

test('el censo se abre ya buscado cuando se llega desde el número de quien firma', () => {
  const f = montaje(true, { censoPedido: '12' });
  assert.equal(f.component.consulta(), '#12', 'como identificador, no como texto');
  assert.deepEqual(Array.from(f.component.visibles(), u => u.id), [12], 'solo el 12');
  assert.equal(montaje(true, { censoPedido: '12; drop' }).component.consulta(), '', 'y solo si es un número');
  assert.deepEqual(f.find(''), [2, 12, 30], 'y limpiar la búsqueda devuelve el censo entero');
});

// Con el último tramo el botón desaparece: el foco va a la primera fila nueva,
// tras pintarla.
test('«Mostrar más» deja el foco en la primera fila nueva, y sin ella no toca nada', () => {
  const pintados = [];
  const t = cargarTramos((fn, opciones) => pintados.push({ fn, opciones }));
  const fila = () => ({ tabIndex: 0, enfocada: false, focus() { this.enfocada = true; } });
  const filas = [fila(), fila(), fila()];
  const tabla = { querySelectorAll: (selector) => selector === 'tbody tr.fila-cuerpo' ? filas : [] };
  const injector = {};
  t.enfocarFilaNueva(tabla, 2, injector);
  assert.equal(filas[2].enfocada, false, 'antes de pintarse, la fila aún no está');
  const { fn, opciones } = pintados.shift();
  assert.equal(opciones.injector, injector, 'espera al pintado de la tabla que la pide');
  fn();
  assert.equal(filas[2].enfocada, true);
  assert.equal(filas[2].tabIndex, -1, 'enfocable por programa, sin entrar en el orden del tabulador');
  // Una fila que no llegó a pintarse, o una tabla que ya no está: nada.
  t.enfocarFilaNueva(tabla, 3, injector);
  t.enfocarFilaNueva(undefined, 0, injector);
  for (const p of pintados.splice(0)) assert.doesNotThrow(p.fn);
  assert.deepEqual(filas.map(f => f.enfocada), [false, false, true]);
});

test('el censo se pinta por tramos de cien, y el renglón dice cuántas se ven y de cuántas', () => {
  const f = montaje(true, { muchas: 247 });
  assert.equal(f.component.mostradas().length, 100, 'el primer tramo');
  assert.equal(f.component.resultado(),
    'Se ven 100 de 250 participantes, y el resto sale con «Mostrar más».');
  f.component.verMas();
  f.component.verMas();
  assert.equal(f.component.mostradas().length, 250, 'hasta el final, sin pasarse');
  assert.equal(f.component.resultado(), 'Se ven 250 de 250 participantes.');
  assert.deepEqual(f.find('persona 346'), [346], 'el último se encuentra buscándolo');
  assert.deepEqual(Array.from(f.component.mostradas(), u => u.id), [346]);
  assert.equal(f.component.resultado(), 'Se ve 1 de 250 participantes.', 'con el verbo en singular, como la cifra');
  f.find('');
  assert.equal(f.component.mostradas().length, 100, 'y buscar otra cosa vuelve a empezar por el primer tramo');
  f.find('   ');
  assert.equal(f.component.mostradas().length, 100);
  f.component.verMas();
  f.find('  ');
  assert.equal(f.component.mostradas().length, 200, 'pero los espacios de más no son otra búsqueda');
  assert.deepEqual(Array.from(f.component.visibles(), u => u.id).slice(0, 3), [2, 12, 30], 'y el censo conserva su orden');
});

test('las contribuciones, igual', () => {
  const f = montaje(false, { muchas: 147 });
  assert.equal(f.component.filasVisibles().length, 100);
  assert.equal(f.component.resultado(),
    'Se ven 100 de 150 contribuciones, y el resto sale con «Mostrar más».');
  f.component.verMas();
  assert.equal(f.component.filasVisibles().length, 150);
  assert.equal(f.component.resultado(), 'Se ven 150 de 150 contribuciones.');
  assert.deepEqual(f.find('participacion'), ['2', '30']);
  assert.equal(f.component.resultado(), 'Se ven 2 de 150 contribuciones.');
});

test('en papel salen enteros, sin prometer un «Mostrar más» que no está, y al acabar vuelven a su tramo', () => {
  for (const [censo, filas] of [[true, 'mostradas'], [false, 'filasVisibles']]) {
    const f = montaje(censo, { muchas: 247 });
    assert.equal(f.component[filas]().length, 100);
    f.imprimir();
    assert.equal(f.component[filas]().length, 250, 'enteros');
    assert.match(f.component.resultado(), /^Se ven 250 de 250 /);
    f.imprimir(false);
    assert.equal(f.component[filas]().length, 100, 'y de vuelta en pantalla, su tramo');
  }
});

// Un nombre pegado puede traer la tilde en un segundo carácter (NFD):
// «coincide» lo encuentra, y la marca cubre la letra entera.
test('resaltar marca lo escrito tal como está, sin perder nada, también con la tilde en dos caracteres', () => {
  const { resaltar, terminosDe, coincide } = busqueda;
  for (const [texto, consulta, porque, ...marcas] of [
    ['La Comisión vota; la comision decide.', 'comision', 'con sus tildes y sus mayúsculas', 'Comisión', 'comision'],
    ['Una frase cualquiera, la #3.', '', 'nada sin consulta'],
    ['Una frase cualquiera, la #3.', '#3', 'ni con un identificador'],
    ['Una frase cualquiera, la #3.', 'a', 'ni con una letra suelta'],
    ['Ana Gil, del coro', 'gi', 'pero sí ya con dos', 'Gi'],
    ['Ñandú 🗳️ ñandúes', 'ñandu andues', 'los trozos que se solapan, unidos', 'Ñandú', 'ñandúes'],
    ['Pedro Núñez', 'nunez', 'la letra entera', 'Núñez'],
    ['Un café solo', 'cafe', 'y la tilde del final, con su letra', 'café']
  ]) for (const forma of ['NFC', 'NFD']) {
    const escrito = texto.normalize(forma), t = Array.from(resaltar(escrito, terminosDe(consulta)));
    assert.deepEqual(t.filter(x => x.marca).map(x => x.texto), marcas.map(m => m.normalize(forma)), `${porque} (${forma})`);
    assert.equal(t.map(x => x.texto).join(''), escrito, `los trozos rehacen el texto: ${texto} (${forma})`);
    if (marcas.length) assert.ok(coincide(terminosDe(consulta), [escrito]), `${consulta} encuentra ${texto} (${forma})`);
  }
});

// El renglón del buscador cambia con cada letra, y su anuncio espera a que se
// deje de escribir: antes, hablaría encima de lo que se teclea.
test('el recuento se anuncia una vez, un segundo después de la última letra', () => {
  let efecto, limpiar = () => {}, espera = null;
  const oido = [];
  const modulos = { './busqueda': busqueda, './atajo': {}, './boton.directive': {}, './icono.component': {},
    './aviso.component': { Aviso: class { di(mensaje) { oido.push(mensaje); } } },
    '@angular/core': angularFingido({ model: signal, output: () => {}, inject: () => {}, viewChild: { required: () => {} }, effect: (fn) => { efecto = fn; } }) };
  const { BuscadorComponent } = cargar('src/components/ui/buscador.component.ts', modulos,
    { setTimeout: (decir, ms) => { espera = { decir, ms }; }, clearTimeout: () => { espera = null; } });
  const buscador = new BuscadorComponent();
  const escribir = (consulta, resultado) => {
    buscador.consulta.set(consulta); buscador.resultado.set(resultado);
    limpiar(); limpiar = () => {};
    efecto((fn) => { limpiar = fn; });
  };
  escribir('', 'Se ven 62 de 62.');
  assert.equal(espera, null, 'al llegar, nada');
  escribir('p', 'Se ven 9 de 62.');
  escribir('pr', 'Se ven 2 de 62.');
  escribir('pra', 'Se ven 2 de 62.');
  assert.deepEqual(oido, [], 'mientras se escribe, tampoco');
  assert.equal(espera.ms, 1000);
  espera.decir();
  assert.deepEqual(oido, ['Se ven 2 de 62.']);
  escribir('prat', 'Se ven 2 de 62.');
  assert.equal(espera, null, 'ni se repite si no cambia');
});

test('estorbo señala la palabra que deja la búsqueda en nada, y solo entonces', () => {
  const { estorbo, coincide, terminosDe } = busqueda;
  const gente = ['José García', 'Josefa Ruiz', 'Ana García', 'Luis Pérez'];
  const cumple = (t, x) => coincide(t, [x]);
  const de = (q) => { const e = estorbo(gente, terminosDe(q), cumple); return e ? `${e.termino}:${e.n}` : 'nada'; };
  assert.equal(de('jose garciaa'), 'garciaa:2', 'la errata, y cuántos saldrían sin ella');
  assert.equal(de('garcia zzz'), 'zzz:2');
  assert.equal(de('jose garcia'), 'nada', 'si algo coincide, no hay estorbo');
  assert.equal(de('zzzz'), 'nada', 'con una sola palabra, tampoco: quitarla es vaciar la búsqueda');
  assert.equal(de('zzz yyy'), 'nada', 'ni cuando quitar cualquiera sigue sin dar nada');
  assert.equal(de('jos ruiz luis'), 'luis:1', 'con tres palabras, la única que devuelve algo');
  assert.equal(de('garcia luis'), 'luis:2', 'de las que devuelven algo, la que más devuelve');
  assert.equal(de('ana luis'), 'ana:1', 'y en empate, la primera');
});
