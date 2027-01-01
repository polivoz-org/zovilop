// Copiar una huella y descargar un documento: se copia la huella entera, se
// descargan los octetos exactos y el éxito se anuncia después. Con un carácter
// de menos, lo copiado no serviría para comprobar nada.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runInContext, runInNewContext } from 'node:vm';
import { angularFingido, transpilar } from './arnes.mjs';
// Las señales de verdad: una derivada que no siga lo que lee se queda vieja,
// como en la aplicación.
import { signal } from '@angular/core';
const compiled = transpilar('src/components/ui/huella.component.ts');
// La descarga de verdad, la que comparten los documentos, la sesión y la
// agenda: va en el mismo contexto, con el navegador fingido de cada prueba.
const descargaCompilada = transpilar('src/components/ui/descarga.ts');
// Un documento sellado como lo sirve el servicio, con lo que cambie cada prueba.
const sellado = (cambios = {}) => ({ documento: 'participantes', fichero: 'participantes.csv', csv: '',
  huella: 'ab'.repeat(32), publicada: '', alterado: false, publicado: null, ...cambios });
function montaje(clipboard, browser = {}) {
  const exports = {};
  const input = Object.assign((inicial) => signal(inicial), { required: () => signal('') });
  const contexto = {
    exports, navigator: { clipboard }, ...browser,
    require: (nombre) => {
      if (nombre !== './descarga') return angularFingido({ input });
      const propios = {};
      runInContext(`(function (exports) {${descargaCompilada}\n})`, contexto)(propios);
      return propios;
    }
  };
  runInNewContext(compiled, contexto);
  const component = new exports.HuellaComponent();
  component.sellado.set(sellado());
  return component;
}
test('copia solo la huella completa y anuncia éxito después del guardado', async () => {
  let copied, resolve;
  // La escritura queda pendiente hasta que se suelta: mientras, nada se anuncia.
  const c = montaje({ writeText: text => { copied = text; return new Promise(r => { resolve = r; }); } });
  const copia = c.copiarHuella();
  assert.equal(copied, 'ab'.repeat(32));
  assert.notEqual(c.avisoCopia(), 'Huella copiada.', 'no se anuncia antes de guardarse');
  resolve();
  await copia;
  assert.equal(c.avisoCopia(), 'Huella copiada.');
  assert.equal(c.copiando(), false);
});
for (const [clipboard, caso] of [[undefined, 'sin portapapeles'], [{ writeText: async () => { throw Error('Denegado'); } }, 'con uno que rechaza la escritura']]) {
  test(`ofrece la copia manual cuando el portapapeles no está disponible: ${caso}`, async () => {
    const c = montaje(clipboard);
    await c.copiarHuella();
    assert.match(c.avisoCopia(), /cópiala a mano/);
    assert.equal(c.copiando(), false);
  });
}
test('no duplica una copia pendiente', async () => {
  let resolve;
  let calls = 0;
  const c = montaje({ writeText: () => { calls++; return new Promise(r => { resolve = r; }); } });
  const pending = c.copiarHuella();
  assert.equal(c.copiando(), true);
  await c.copiarHuella();
  assert.equal(calls, 1);
  resolve();
  await pending;
  assert.equal(c.copiando(), false);
});
test('avisa si cambia el documento mientras se copia', async () => {
  let resolve;
  const c = montaje({ writeText: () => new Promise(r => { resolve = r; }) });
  const pending = c.copiarHuella();
  c.sellado.set(sellado({ huella: 'cd'.repeat(32) }));
  resolve();
  await pending;
  assert.match(c.avisoCopia(), /documento cambió/);
});

// Lo que la descarga le hace al navegador, que falla en el paso que se diga.
function descarga(fallo) {
  const f = { fallo, attributes: {}, revoked: [], timers: [], clicks: 0, removed: 0 };
  const comprobar = paso => { if (f.fallo === paso) throw Error(paso); };
  const link = {
    setAttribute: (key, value) => { f.attributes[key] = value; },
    click: () => { comprobar('click'); f.clicks++; },
    remove: () => { f.removed++; }
  };
  f.c = montaje(undefined, {
    Blob,
    URL: {
      createObjectURL: value => { comprobar('blob'); f.blob = value; return 'blob:prueba'; },
      revokeObjectURL: url => f.revoked.push(url)
    },
    document: {
      createElement: () => { comprobar('elemento'); return link; },
      body: { appendChild: () => comprobar('insertar') }
    },
    setTimeout: (fn, ms) => { assert.equal(ms, 40_000); f.timers.push(fn); }
  });
  f.c.sellado.set(sellado({ csv: 'id,nombre\n2,José\n' }));
  return f;
}

test('descarga los bytes exactos y libera el recurso después del clic', async () => {
  const f = descarga();
  f.c.descargar();
  assert.equal(await f.blob.text(), 'id,nombre\n2,José\n');
  assert.equal(f.attributes.download, 'participantes.csv');
  assert.equal(f.clicks, 1);
  assert.equal(f.removed, 1);
  assert.equal(f.c.errorDescarga(), '');
  assert.deepEqual(f.revoked, []);
  f.timers[0]();
  assert.deepEqual(f.revoked, ['blob:prueba']);
});

for (const paso of ['blob', 'elemento', 'insertar', 'click']) {
  test('un fallo en ' + paso + ' permite reintentar sin perder el documento', async () => {
    const f = descarga(paso);
    assert.doesNotThrow(() => f.c.descargar());
    assert.match(f.c.errorDescarga(), /No se ha podido iniciar/);
    assert.equal(f.clicks, 0);
    assert.equal(f.timers.length, paso === 'blob' ? 0 : 1);
    assert.equal(f.removed, ['insertar', 'click'].includes(paso) ? 1 : 0);
    f.timers.forEach(fn => fn());
    assert.deepEqual(f.revoked, paso === 'blob' ? [] : ['blob:prueba']);
    f.fallo = undefined;
    f.c.descargar();
    assert.equal(f.c.errorDescarga(), '');
    assert.equal(f.clicks, 1);
    assert.equal(await f.blob.text(), 'id,nombre\n2,José\n');
  });
}
