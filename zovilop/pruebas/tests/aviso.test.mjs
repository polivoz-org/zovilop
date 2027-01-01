// El aviso que se retira solo: cuánto dura, cuándo se repite y en qué página se
// queda. Si se fuera antes de leerse o volviera sin motivo, quien actúa no
// sabría si su acto se hizo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { angularFingido, cargar } from './arnes.mjs';

// Lo que tarda en pintarse la pantalla, en estas pruebas: lento, para que se
// note.
const PINTADO = 40;

// El aviso flotante de verdad, con un reloj de mentira que respeta
// `clearTimeout`: lo cancelado no vence. Con una función vacía en su lugar,
// quitar cualquiera de las dos cancelaciones del aviso no haría fallar nada. Lo
// que espera a pintarse no se cancela, como en el navegador. `avanza` adelanta
// el reloj y vence por orden lo que toque.
function cargarAviso() {
  const pendientes = new Map();
  let ahora = 0, pedidos = 0;
  const pedir = (fn, ms) => { pendientes.set(++pedidos, { fn, vence: ahora + ms }); return pedidos; };
  const aviso = cargar('src/components/ui/aviso.component.ts', {
    '@angular/core': angularFingido(), './vista': { trasPintar: (fn) => { pedir(fn, PINTADO); } }
  }, { setTimeout: pedir, clearTimeout: (id) => { pendientes.delete(id); } });
  const avanza = (ms) => {
    const hasta = ahora + ms;
    for (;;) {
      const [id, t] = [...pendientes].filter(([, p]) => p.vence <= hasta)
        .sort(([a, p], [b, q]) => p.vence - q.vence || a - b)[0] ?? [];
      if (id === undefined) break;
      pendientes.delete(id);
      ahora = t.vence;
      t.fn();
    }
    ahora = hasta;
  };
  return { ...aviso, avanza };
}

test('un aviso corto dura lo de siempre, y uno largo, lo que se tarda en leerlo', () => {
  const { duracionDe, DURACION_AVISO } = cargarAviso();
  assert.equal(duracionDe('Espacio creado'), DURACION_AVISO);
  const largo = 'Esa página es solo para los roles Participante, Gestor y Anfitrión: estás en tu panel.';
  assert.ok(duracionDe(largo) > DURACION_AVISO + 2000, String(duracionDe(largo)));
  assert.ok(duracionDe(largo) > duracionDe('Esa página es solo para el rol Técnico: estás en tu panel.'));
});

test('el aviso dura lo suyo desde que se pinta', () => {
  const { Aviso, duracionDe, avanza } = cargarAviso();
  const aviso = new Aviso();
  const frase = 'Esa dirección no existe: estás en tu panel.';
  aviso.di(frase);
  assert.equal(aviso.texto(), frase);
  avanza(PINTADO + duracionDe(frase) - 1);
  assert.equal(aviso.texto(), frase, 'pintarlo no le quita tiempo');
  avanza(1);
  assert.equal(aviso.texto(), '');
});

// Un intento fallido que se repite dice lo mismo: si el texto no cambiara, la
// región no mutaría y el lector de pantalla callaría el segundo.
test('el mismo aviso otra vez se vacía y vuelve, para que se oiga', () => {
  const { Aviso, duracionDe, REPETICION_AVISO, avanza } = cargarAviso();
  const aviso = new Aviso();
  const frase = 'Escribe el vínculo antes de cotejarlo.';
  aviso.di(frase);
  aviso.di(frase);
  assert.equal(aviso.texto(), '', 'primero se vacía la región');
  avanza(REPETICION_AVISO + PINTADO - 1);
  assert.equal(aviso.texto(), '', 'y no vuelve hasta que se ha pintado vacía');
  avanza(1);
  assert.equal(aviso.texto(), frase, 'con el mismo texto, que ahora sí cambia la región');
  avanza(PINTADO + duracionDe(frase) - 1);
  assert.equal(aviso.texto(), frase, 'y dura lo suyo desde que vuelve');
  aviso.di('Otro aviso distinto.');
  assert.equal(aviso.texto(), 'Otro aviso distinto.', 'un texto distinto se pone en el acto');
});

// Un aviso dado antes de que venza el anterior dura lo suyo: el temporizador
// del primero se cancela. Si no, «Clave copiada.», dado tres segundos después
// de «Código emitido.», se iría a los 0,2 s, a la hora del primero. Tampoco le
// quita tiempo uno que no había llegado a pintarse.
test('un aviso dado antes de que venza el anterior dura lo suyo', () => {
  for (const espera of [3000, PINTADO - 1]) {
    const { Aviso, duracionDe, avanza } = cargarAviso();
    const aviso = new Aviso();
    aviso.di('Código emitido.');
    avanza(espera);
    aviso.di('Clave copiada.');
    avanza(PINTADO + duracionDe('Clave copiada.') - 1);
    assert.equal(aviso.texto(), 'Clave copiada.', `dado a los ${espera} ms, sigue a la vista hasta su hora, no hasta la del anterior`);
    avanza(1);
    assert.equal(aviso.texto(), '', 'y se va a la suya');
  }
});

// Callar lo retira con lo que tuviera pendiente: un aviso repetido que se calla
// enseguida no vuelve a los 100 ms. `calla()` es lo que usa el aviso de
// navegación para retirarse al llegar a otra página.
test('un aviso repetido que se calla no vuelve', () => {
  const { Aviso, REPETICION_AVISO, avanza } = cargarAviso();
  const aviso = new Aviso();
  const frase = 'Escribe el vínculo antes de cotejarlo.';
  // Nada más repetirlo, y ya cumplido el plazo, a falta de pintarse vacío.
  for (const espera of [0, REPETICION_AVISO]) {
    aviso.di(frase);
    aviso.di(frase);
    avanza(espera);
    aviso.calla();
    avanza(REPETICION_AVISO + PINTADO);
    assert.equal(aviso.texto(), '', `callado a los ${espera} ms, no vuelve a decirlo`);
  }
});

test('el de la navegación, repetido y retirado por llegar a otra página, tampoco vuelve', () => {
  const { AvisoDeNavegacion, REPETICION_AVISO, avanza } = cargarAviso();
  const aviso = new AvisoDeNavegacion();
  const frase = 'Esa dirección no existe: estás en tu panel.';
  aviso.di(frase);
  aviso.llegaA('/panel');
  aviso.di(frase);
  aviso.llegaA('/panel');
  aviso.llegaA('/auditoria');
  avanza(REPETICION_AVISO + PINTADO);
  assert.equal(aviso.texto(), '', 'en otra página ya no dice lo de la anterior');
});

// El de la navegación habla de la llegada a una página: la primera a la que se
// llega tras darlo. De otro modo, en Transparencia aún diría «estás en
// Inicio» si se va allí antes de que se retire solo.
test('el aviso de una llegada se queda en su página y se retira al llegar a otra', () => {
  const { AvisoDeNavegacion } = cargarAviso();
  const aviso = new AvisoDeNavegacion();
  const frase = 'Esa página es solo para los roles Propietario, Anfitrión y Técnico: estás en Inicio.';
  aviso.di(frase);
  aviso.llegaA('/panel');
  assert.equal(aviso.texto(), frase, 'la primera llegada tras darlo es la suya');
  aviso.llegaA('/panel?para=Ana#gestores');
  assert.equal(aviso.texto(), frase, 'otra consulta u otro fragmento no son otra página');
  aviso.llegaA('/auditoria#contribuciones');
  assert.equal(aviso.texto(), '', 'otra página lo retira');
});

test('dado antes de navegar, su página es la siguiente a la que se llega', () => {
  const { AvisoDeNavegacion } = cargarAviso();
  const aviso = new AvisoDeNavegacion();
  aviso.llegaA('/espacios');
  aviso.di('Visita a «Ateneo» iniciada y anunciada en la casa.');
  aviso.llegaA('/verificacion');
  assert.equal(aviso.texto(), 'Visita a «Ateneo» iniciada y anunciada en la casa.', 'llega con él a la sala pedida');
  aviso.llegaA('/espacios');
  assert.equal(aviso.texto(), '', 'y al volver a Espacios ya no lo dice');
});
