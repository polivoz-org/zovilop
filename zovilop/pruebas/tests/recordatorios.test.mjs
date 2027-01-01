import { test } from 'node:test';
import assert from 'node:assert/strict';
// Los recordatorios por correo que Mi perfil enumera bajo su interruptor, sin
// navegador. Los de las fases salen de los avisos de la agenda (`ics.ts`): se
// comprueba con el fichero que se descarga.
import { fasesQueAvisan, recordatoriosPorCorreo } from '../../src/services/recordatorios.ts';
import { calendarioIcs } from '../../src/services/ics.ts';

test('a quien participa: al abrirse la Publicación y la Votación, la víspera de su cierre y lo que tiene sin leer', () => {
  assert.deepEqual(recordatoriosPorCorreo('Participante'), [
    'Al abrirse la Publicación y la Votación de cada comicio en que participas, y la víspera de su cierre: los mismos avisos que el calendario de tu Inicio.',
    'Cuando tienes mensajes o avisos de la casa sin leer.'
  ]);
});

test('a quien coteja, además, la apertura del Registro y las altas que esperan', () => {
  for (const rol of ['Gestor', 'Anfitrión']) {
    assert.deepEqual(recordatoriosPorCorreo(rol), [
      'Al abrirse el Registro, la Publicación y la Votación de cada comicio de tu casa, y la víspera del cierre de la Publicación y la Votación: los mismos avisos que el calendario de tu Inicio. De un comicio en que no participas, solo los del cotejo.',
      'Cuando hay altas que esperan cotejo.',
      'Cuando tienes mensajes o avisos de la casa sin leer.'
    ], rol);
  }
});

test('al personal del servicio, solo sus mensajes: no es de ninguna casa, y su agenda no avisa', () => {
  for (const rol of ['Técnico', 'Propietario']) {
    assert.deepEqual(recordatoriosPorCorreo(rol), ['Cuando tienes mensajes sin leer.'], rol);
    assert.deepEqual(fasesQueAvisan(rol), { alAbrirse: [], laVispera: [] }, rol);
  }
});

// Las fases de cada aviso, leídas del fichero: la de cada evento que avisa al
// empezar y la de cada uno que avisa la víspera de acabar.
test('las fases de los recordatorios son las que avisan en la agenda de cada puesto', () => {
  const datos = {
    limites: ['2026-09-13T10:00:00.000Z', '2026-09-20T10:00:00.000Z', '2026-09-27T10:00:00.000Z', '2026-10-04T10:00:00.000Z', '2026-10-11T10:00:00.000Z'],
    desfases: [7200, 7200, 7200, 7200, 7200], huso: 'Europe/Madrid', comicio: 'Asamblea general', organizacion: 'Ateneo de Valdebruma', id: '1',
    ahora: new Date('2026-10-01T08:30:00.000Z')
  };
  for (const rol of ['Participante', 'Gestor', 'Anfitrión']) {
    const eventos = calendarioIcs({ ...datos, rol }).replace(/\r\n /g, '').split('BEGIN:VEVENT').slice(1);
    const fase = (e) => e.match(/SUMMARY:(\S+)/)[1];
    assert.deepEqual(fasesQueAvisan(rol), {
      alAbrirse: eventos.filter(e => e.includes('TRIGGER;RELATED=START')).map(fase),
      laVispera: eventos.filter(e => e.includes('TRIGGER;RELATED=END')).map(fase)
    }, rol);
  }
});
