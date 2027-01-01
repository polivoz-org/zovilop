// La barra que confirma una firma, un voto o un olvido, con el teclado,
// arrastrando o con dos toques: confirma una sola vez, y nunca con el gesto a
// medias. Un roce no puede firmar ni votar por nadie.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { angularFingido, cargar } from './arnes.mjs';

function montaje() {
  let confirmations = 0;
  const container = { clientWidth: 356 };
  const timers = new Map();
  let nextTimer = 0;
  const { DeslizadorComponent } = cargar('src/components/ui/deslizador.component.ts', {
    // El repertorio de iconos solo pinta la flecha y el reloj del pulgar, y
    // aquí se mira el teclado y el arrastre.
    './icono.component': { IconoComponent: class {} },
    '@angular/core': angularFingido({
      output: () => ({ emit: () => confirmations++ }),
      inject: () => ({ nativeElement: { querySelector: () => container } })
    })
  }, {
    setTimeout: callback => { const id = ++nextTimer; timers.set(id, callback); return id; },
    clearTimeout: id => timers.delete(id)
  });
  const deslizador = new DeslizadorComponent();
  deslizador.acto.set('Deslizar para confirmar');
  deslizador.ancho.set(356);
  let detenidas = 0;
  const key = (key, options = {}) => {
    let prevented = false;
    deslizador.alPulsarTecla({ key, ...options, preventDefault() { prevented = true; }, stopPropagation() { detenidas++; } });
    return prevented;
  };
  return { deslizador, key, confirmations: () => confirmations, timers, container, detenidas: () => detenidas };
}

// Con un modificador, la tecla es un atajo de otro; y la barra bloqueada, como
// la sirve la sala durante la espera del duelo, no atiende ninguna.
for (const modifier of ['ctrlKey', 'altKey', 'metaKey', 'shiftKey', 'isComposing', 'bloqueada']) {
  test(modifier + ': ninguna tecla cambia el progreso ni confirma el acto, ni la barra se queda con ella', () => {
    const f = montaje();
    f.deslizador.bloqueado.set(modifier === 'bloqueada');
    f.deslizador.posicion.set(270);
    for (const key of ['End', 'ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'Home', 'Escape']) {
      assert.equal(f.key(key, { [modifier]: true }), false, key + ': no se queda con la tecla que no atiende');
      assert.equal(f.deslizador.avance(), 90, key + ': el progreso no se mueve');
      assert.equal(f.confirmations(), 0, key + ': no confirma');
    }
  });
}
test('diez flechas sin modificadores confirman una sola vez', () => {
  const f = montaje();
  for (let i = 1; i <= 10; i++) {
    assert.equal(f.key('ArrowRight'), true);
    assert.equal(f.deslizador.avance(), i * 10);
    assert.equal(f.confirmations(), i === 10 ? 1 : 0);
  }
  f.key('End');
  assert.equal(f.confirmations(), 1);
  assert.equal(f.timers.size, 1);
  f.deslizador.ngOnDestroy();
  assert.equal(f.timers.size, 0);
});
test('End confirma, pero mantenerlo pulsado no confirma de nuevo', () => {
  const f = montaje();
  f.key('End', { repeat: true });
  assert.equal(f.confirmations(), 0);
  f.key('End');
  assert.equal(f.confirmations(), 1);
  for (const callback of f.timers.values()) callback();
  f.key('End', { repeat: true });
  assert.equal(f.confirmations(), 1);
});
test('Home y Escape sin modificadores cancelan el progreso', () => {
  const f = montaje();
  for (const key of ['Home', 'Escape']) {
    f.key('ArrowRight');
    assert.equal(f.deslizador.avance(), 10);
    assert.equal(f.key(key), true);
    assert.equal(f.deslizador.avance(), 0);
  }
  assert.equal(f.confirmations(), 0);
});

test('desbloquearla devuelve el teclado sin haber perdido el recorrido', () => {
  const f = montaje();
  f.deslizador.bloqueado.set(true);
  assert.equal(f.key('ArrowRight'), false);
  assert.equal(f.deslizador.avance(), 0);
  f.deslizador.bloqueado.set(false);
  assert.equal(f.key('ArrowRight'), true, 'desbloqueada vuelve a atender el teclado');
  assert.equal(f.deslizador.avance(), 10);
  f.key('End');
  assert.equal(f.confirmations(), 1);
});

function puntero(f) {
  const captures = new Set();
  const barra = {
    closest: () => ({ focus() {} }),
    setPointerCapture: id => captures.add(id),
    hasPointerCapture: id => captures.has(id),
    releasePointerCapture: id => captures.delete(id)
  };
  const gesto = (clientX, pointerId = 1, clientY = 0, timeStamp = 0) => ({
    clientX, clientY, pointerId, timeStamp, isPrimary: true, button: 0,
    currentTarget: barra, preventDefault() {}
  });
  f.deslizador.empezarArrastre(gesto(0));
  assert.equal(f.deslizador.arrastrando, true);
  assert.equal(captures.size, 1);
  return { gesto, captures };
}

test('cancelar otro puntero no interrumpe el arrastre principal', () => {
  const f = montaje();
  const { gesto, captures } = puntero(f);
  f.deslizador.alArrastrar(gesto(180));
  f.deslizador.cancelarArrastre(gesto(180, 2));
  assert.equal(f.deslizador.arrastrando, true);
  assert.equal(f.deslizador.avance(), 60);
  assert.equal(captures.size, 1);
  f.deslizador.acabarArrastre(gesto(300));
  assert.equal(f.confirmations(), 1);
});

test('cancelar el puntero activo libera la captura y descarta el gesto', () => {
  const f = montaje();
  const { gesto, captures } = puntero(f);
  f.deslizador.alArrastrar(gesto(280));
  f.deslizador.cancelarArrastre(gesto(280));
  assert.equal(f.deslizador.arrastrando, false);
  assert.equal(f.deslizador.avance(), 0);
  assert.equal(captures.size, 0);
  f.deslizador.acabarArrastre(gesto(300));
  assert.equal(f.confirmations(), 0);
});

test('una pérdida de captura tardía no borra el progreso del teclado', () => {
  const f = montaje();
  const { gesto } = puntero(f);
  f.deslizador.acabarArrastre(gesto(100));
  f.key('ArrowRight');
  f.deslizador.cancelarArrastre(gesto(100));
  assert.equal(f.deslizador.avance(), 10);
  assert.equal(f.confirmations(), 0);
});

test('un arrastre completo confirma al soltar, una sola vez', () => {
  const f = montaje();
  const { gesto, captures } = puntero(f);
  f.deslizador.alArrastrar(gesto(300));
  assert.equal(f.confirmations(), 0);
  f.deslizador.acabarArrastre(gesto(300));
  f.deslizador.acabarArrastre(gesto(300));
  assert.equal(f.confirmations(), 1);
  assert.equal(captures.size, 0);
  assert.equal(f.timers.size, 1);
});

// Dos toques en el pulgar confirman. Dos barridos hacia arriba que empiezan
// en él, de quien quiere mover la página, no.
test('dos toques en el pulgar confirman, y dos barridos hacia arriba, no', () => {
  for (const [subida, confirmados] of [[6, 1], [140, 0]]) {
    const f = montaje();
    const { gesto } = puntero(f);
    f.deslizador.acabarArrastre(gesto(3, 1, -subida, 1000));
    f.deslizador.empezarArrastre(gesto(0));
    f.deslizador.acabarArrastre(gesto(3, 1, -subida, 2000));
    assert.equal(f.confirmations(), confirmados, `${subida} px`);
  }
});

// Bloquear la barra corta el arrastre, y cambiarle el ancho, también: el DOM
// puede cambiar antes de que ResizeObserver notifique, y ningún evento de ese
// intervalo debe completar el gesto anterior.
for (const [corte, cortar, reponer, ancho] of [
  ['bloquear', (f) => f.deslizador.bloqueado.set(true), (f) => f.deslizador.bloqueado.set(false), 356],
  ...[256, 456, 0].map((w) => [`cambiar el ancho a ${w}`, (f) => { f.container.clientWidth = w; }, (f) => { f.container.clientWidth = 356; }, w])
]) for (const evento of ['alArrastrar', 'acabarArrastre']) {
  test(`${corte} durante el arrastre lo cancela en ${evento}, sin confirmar`, () => {
    const f = montaje();
    const { gesto, captures } = puntero(f);
    f.deslizador.alArrastrar(gesto(270));
    cortar(f);
    f.deslizador[evento](gesto(300));
    assert.equal(f.deslizador.avance(), 0);
    assert.equal(f.deslizador.arrastrando, false);
    assert.equal(captures.size, 0);
    assert.equal(f.deslizador.ancho(), ancho);
    // Ni con el corte ni repuesta la barra se acepta su pointerup tardío.
    f.deslizador.acabarArrastre(gesto(300));
    reponer(f);
    f.deslizador.acabarArrastre(gesto(300));
    assert.equal(f.confirmations(), 0);
    assert.equal(f.timers.size, 0);
    f.deslizador.acabarArrastre(puntero(f).gesto(300));
    assert.equal(f.confirmations(), 1, 'un nuevo gesto completo sigue disponible');
  });
}

test('un cambio de ancho no convierte la siguiente flecha en una confirmación', () => {
  const f = montaje();
  for (let i = 0; i < 9; i++) f.key('ArrowRight');
  f.container.clientWidth = 256;
  f.key('ArrowRight');
  assert.equal(f.confirmations(), 0);
  assert.equal(f.deslizador.avance(), 0);
  for (let i = 0; i < 10; i++) f.key('ArrowRight');
  assert.equal(f.confirmations(), 1);
});

// Sin arrastrar (WCAG 2.5.7): un toque arma la barra y otro, pasado un momento,
// confirma; un doble clic no basta.
const toque = (timeStamp, dentroDelPulgar = false) => ({
  timeStamp, target: { closest: sel => (dentroDelPulgar && sel === '.barra-pulgar' ? {} : null) }
});

test('dos toques en la barra confirman, y uno solo no', () => {
  const f = montaje();
  f.deslizador.alTocarBarra(toque(1000));
  assert.equal(f.confirmations(), 0);
  assert.equal(f.deslizador.armada(), true);
  assert.equal(f.deslizador.rotulo(), 'Pulsa otra vez: Deslizar para confirmar');
  // El doble clic es un solo gesto: el segundo toque llega demasiado pronto.
  f.deslizador.alTocarBarra(toque(1150));
  assert.equal(f.confirmations(), 0);
  assert.equal(f.deslizador.armada(), true, 'y no desarma: el siguiente toque deliberado confirma');
  f.deslizador.alTocarBarra(toque(1600));
  assert.equal(f.confirmations(), 1);
  assert.equal(f.deslizador.armada(), false);
});

test('armada no caduca: el segundo toque vale aunque tarde', () => {
  const f = montaje();
  f.deslizador.alTocarBarra(toque(1000));
  for (const callback of [...f.timers.values()]) callback();
  assert.equal(f.deslizador.armada(), true);
  assert.equal(f.deslizador.rotulo(), 'Pulsa otra vez: Deslizar para confirmar');
  f.deslizador.alTocarBarra(toque(60_000));
  assert.equal(f.confirmations(), 1);
});

test('el clic que sube desde el pulgar no cuenta como otro toque', () => {
  const f = montaje();
  f.deslizador.alTocarBarra(toque(1000, true));
  assert.equal(f.deslizador.armada(), false);
  assert.equal(f.confirmations(), 0);
});

test('tocar el pulgar sin moverlo arma, y otro toque confirma', () => {
  const f = montaje();
  let p = puntero(f);
  f.deslizador.acabarArrastre({ ...p.gesto(10), timeStamp: 1000 });
  assert.equal(f.deslizador.armada(), true);
  assert.equal(f.confirmations(), 0);
  p = puntero(f);
  f.deslizador.acabarArrastre({ ...p.gesto(5), timeStamp: 1700 });
  assert.equal(f.confirmations(), 1);
});

test('un arrastre de verdad que no llega al final desarma', () => {
  const f = montaje();
  f.deslizador.alTocarBarra(toque(1000));
  const p = puntero(f);
  f.deslizador.alArrastrar(p.gesto(150));
  f.deslizador.acabarArrastre({ ...p.gesto(150), timeStamp: 2000 });
  assert.equal(f.deslizador.armada(), false);
  assert.equal(f.deslizador.avance(), 0);
  assert.equal(f.confirmations(), 0);
});

test('con el pulgar movido por las flechas, Escape lo devuelve y no sale de la barra', () => {
  const f = montaje();
  f.key('ArrowRight'); f.key('ArrowRight');
  assert.equal(f.deslizador.avance(), 20);
  f.key('Escape');
  assert.equal(f.deslizador.avance(), 0);
  assert.equal(f.detenidas(), 1, 'en la sala, salir desharía además la elección');
  // Con el pulgar en cero, Escape sí sigue: la sala deshace la elección.
  f.key('Escape');
  assert.equal(f.detenidas(), 1);
});

test('el clic que suelta un arrastre cortado por Escape no arma la barra', () => {
  const f = montaje();
  const p = puntero(f);
  f.deslizador.alArrastrar(p.gesto(150));
  f.key('Escape');
  assert.equal(f.deslizador.arrastrando, false);
  f.deslizador.alTocarBarra(toque(2000));
  assert.equal(f.deslizador.armada(), false, 'ese clic es el del mismo gesto');
  f.deslizador.alTocarBarra(toque(3000));
  assert.equal(f.deslizador.armada(), true, 'el siguiente, sí');
  assert.equal(f.confirmations(), 0);
});

test('perder el foco, Home y las flechas desarman; Escape también, y se queda en la barra', () => {
  for (const gesto of ['blur', 'Home', 'ArrowRight', 'Escape']) {
    const f = montaje();
    f.deslizador.alTocarBarra(toque(1000));
    let detenido = false;
    if (gesto === 'blur') f.deslizador.cancelarArrastre();
    else f.deslizador.alPulsarTecla({ key: gesto, preventDefault() {}, stopPropagation() { detenido = true; } });
    assert.equal(f.deslizador.armada(), false, gesto + ' desarma');
    assert.equal(f.deslizador.rotulo(), 'Deslizar para confirmar', gesto + ' devuelve el rótulo');
    assert.equal(detenido, gesto === 'Escape', gesto + ': solo Escape se detiene en la barra');
    f.deslizador.alTocarBarra(toque(5000));
    assert.equal(f.confirmations(), 0, gesto + ': el toque siguiente vuelve a armar, no confirma');
  }
});

test('bloqueada, un toque ni arma ni confirma, y el porqué se oye una vez, en el valor', () => {
  const f = montaje();
  f.deslizador.bloqueado.set(true);
  f.deslizador.motivoBloqueo.set('espera de treinta segundos para votar');
  f.deslizador.alTocarBarra(toque(1000));
  f.deslizador.alTocarBarra(toque(2000));
  assert.equal(f.deslizador.armada(), false);
  assert.equal(f.confirmations(), 0);
  assert.equal(f.deslizador.textoAccesible(), 'espera de treinta segundos para votar');
  assert.equal(f.deslizador.descripcion(), null);
  f.deslizador.descritoPor.set('filtro-final');
  assert.equal(f.deslizador.descripcion(), 'filtro-final', 'lo que describe el acto se oye también mientras espera');
});

test('la descripción dice cómo se confirma, y el valor, que está armada', () => {
  const f = montaje();
  assert.equal(f.deslizador.descripcion(), f.deslizador.idDeLaInstruccion);
  assert.equal(f.deslizador.textoAccesible(), null);
  f.deslizador.alTocarBarra(toque(1000));
  assert.equal(f.deslizador.textoAccesible(), 'Pulsa otra vez para confirmar');
});
