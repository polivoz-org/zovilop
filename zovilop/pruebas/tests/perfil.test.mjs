// Mi perfil: el tema, la letra, el corrector y los atajos, que se aplican al
// momento y se recuerdan, y el derecho al olvido. Un olvido solo se anuncia si
// el servicio lo ha hecho, porque quien lo pide cuenta con que su nombre ya no
// está.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { angularFingido, cargar, pestana } from './arnes.mjs';
// Las señales de verdad: una derivada que no siga lo que lee se queda vieja,
// como en la aplicación.
import { signal } from '@angular/core';
import { COLOR_BARRA } from '../../src/components/ui/aparato.ts';

// Lo que solo va en los `imports` del decorador, o no se pisa en estas pruebas,
// se finge vacío, y por su nombre: lo demás es un error (`cargar`).
const VACIOS_DEL_MENU = new Set(['@angular/router', './boton.directive', './dialogo.directive', './foco', './icono.component', './vista']);
const VACIOS_DEL_PERFIL = new Set(['@angular/router', '../services/polivoz.service', './ui/atajo', './ui/boton.directive',
  './ui/armazon', './ui/chapa.directive', './ui/encabezado.component', './ui/icono.component', './ui/interruptor.component', './ui/opciones.component',
  './ui/pie.component', './ui/recuadro.component', './ui/deslizador.component']);
// Las iniciales de la ficha son las de la barra, las del menú de la cuenta.
const delMenu = cargar('src/components/ui/menu.component.ts', name => name === '@angular/core' ? angularFingido()
  : VACIOS_DEL_MENU.has(name) ? {} : undefined);
// Y el aviso al cerrar la sesión, el de verdad (lo prueba `cierre.test.mjs`).
const delCierre = cargar('src/components/ui/cierre-de-sesion.ts', { '@angular/core': angularFingido({ inject: () => ({}) }), './atajo': { segundoClic: () => false }, './vista': {} });

function montaje({ rol = 'Participante', rolDeLaCuenta = null, tecnicoEnOtra = false, authenticated = true, responde = 'ok', classes = new Set(), stored = new Map(), almacenBloqueado = false, systemDark = false, huella = { votos: 0, contribuciones: 0 } } = {}) {
  const timers = [];
  const pendingTimers = new Map();
  let now = 0;
  const advance = ms => {
    now += ms;
    for (const [id, timer] of [...pendingTimers]) {
      if (timer.at <= now) { pendingTimers.delete(id); timer.callback(); }
    }
  };
  const deleted = [];
  // El acuse del olvido va en la constancia que se queda en la página a la que
  // se llega.
  const ConstanciaDeLlegada = {};
  const acuses = [];
  const constancia = { di: texto => acuses.push(texto) };
  const servicio = {
    miNombre: signal('Ana'),
    nombreDeLaCasa: signal('Ateneo de Valdebruma'),
    miRol: signal(rol),
    // El rol de la cuenta en su casa, que puede no ser el del puesto, y el que
    // retiene su olvido: ese o, si la persona es Técnico en otra casa, Técnico.
    rolDeConfianza: signal(rolDeLaCuenta),
    rolQueRetieneElOlvido: signal(rolDeLaCuenta ?? (tecnicoEnOtra ? 'Técnico' : null)),
    haySesion: signal(authenticated),
    huellaEnLaCasa: () => huella,
    ejercerElOlvido() {
      deleted.push(this.miNombre());
      if (responde === 'ok') {
        this.miNombre.set('');
        this.haySesion.set(false);
      }
      return responde;
    }
  };
  const attrs = new Map();
  const barra = { content: COLOR_BARRA.claro, setAttribute(k, v) { if (k === 'content') this.content = v; } };
  const raiz = {
    classList: { contains: value => classes.has(value), add: value => classes.add(value), remove: value => classes.delete(value) },
    style: { fontSize: '' },
    dataset: {},
    setAttribute: (key, value) => attrs.set(key, value),
    getAttribute: key => attrs.has(key) ? attrs.get(key) : null,
    removeAttribute: key => attrs.delete(key)
  };
  // El guion de `index.html` aplica lo guardado al cargar, y el perfil enseña
  // lo aplicado.
  if (stored.get('zovilop.tema') === 'dark' || stored.get('zovilop.tema') === 'light') raiz.dataset.tema = stored.get('zovilop.tema');
  raiz.style.fontSize = { grande: '112.5%', 'muy-grande': '125%' }[stored.get('zovilop.letra')] ?? '';
  if (stored.get('zovilop.corrector') === 'no') attrs.set('spellcheck', 'false');
  if (stored.get('zovilop.atajos') === 'no') raiz.dataset.sinAtajos = '';
  const escrituras = [];
  const entorno = {
    document: { documentElement: raiz, querySelector: sel => sel === 'meta[name="theme-color"]' ? barra : null },
    window: { matchMedia: () => ({ matches: systemDark }) },
    localStorage: pestana({ datos: stored, bloqueado: almacenBloqueado, escrituras }),
    setTimeout: (callback, delay) => {
      timers.push(callback);
      pendingTimers.set(timers.length, { callback, at: now + delay });
      return timers.length;
    },
    clearTimeout: id => pendingTimers.delete(id)
  };
  // Las preferencias del aparato, de verdad, con el mismo documento y
  // almacenamiento de mentira que ve el perfil.
  const deLasPreferencias = cargar('src/components/ui/preferencias.ts', { '@angular/core': angularFingido() }, entorno);
  // Lo que en la aplicación hace `main.ts`: seguir lo que eligen las otras
  // pestañas. `avisar` hace de navegador cuando otra guarda una clave (`null`,
  // si vació el almacén).
  const oyentes = [];
  deLasPreferencias.seguirLasOtrasPestanas({ addEventListener: (tipo, oyente) => { if (tipo === 'storage') oyentes.push(oyente); } });
  const avisar = key => oyentes.forEach(oyente => oyente({ key }));
  const { PerfilComponent } = cargar('src/components/perfil.component.ts', name => name === '@angular/core'
    ? angularFingido({ inject: token => token === ConstanciaDeLlegada ? constancia : servicio })
    : name === './ui/preferencias' ? deLasPreferencias
    : name === './ui/aviso.component' ? { ConstanciaDeLlegada }
    : name === './ui/menu.component' ? delMenu
    : name === './ui/cierre-de-sesion' ? delCierre
    // El foco tras pintar y la llegada a una sección: aquí no se pinta.
    : name === './ui/foco' ? { enfocador: () => () => {} }
    : name === './ui/indice-local.component' ? { alLlegarAlFragmento: () => null }
    : VACIOS_DEL_PERFIL.has(name) ? {} : undefined, entorno);
  // Otra visita al perfil en la misma página: mismo módulo de preferencias, con
  // lo que recuerde.
  const nuevo = () => {
    const c = new PerfilComponent();
    c.confirmandoOlvido.set(true);
    return c;
  };
  const component = nuevo();
  return { component, nuevo, servicio, timers, deleted, acuses, pendingTimers, advance, classes, stored, raiz, attrs, barra, avisar, escrituras };
}

test('los cambios rápidos mantienen la transición hasta completar el último cambio, y la barra del navegador cambia con el tema', () => {
  const f = montaje();
  f.advance(50);
  f.component.elegirTema('oscuro');
  assert.equal(f.barra.content, COLOR_BARRA.oscuro);
  f.advance(200);
  f.component.elegirTema('claro');
  assert.equal(f.barra.content, COLOR_BARRA.claro);
  f.advance(100);
  assert.equal(f.classes.has('theme-transition'), true);
  assert.equal(f.pendingTimers.size, 1);
  assert.equal(f.component.tema(), 'claro');
  assert.equal(f.classes.has('dark'), false);
  assert.equal(f.stored.get('zovilop.tema'), 'light');
  f.advance(200);
  assert.equal(f.classes.has('theme-transition'), false);
  assert.equal(f.pendingTimers.size, 0);
});

test('salir del perfil no corta el fundido del tema, que acaba solo a los 300 ms', () => {
  // El fundido es de la página (`preferencias.ts`), no del perfil: salir no lo
  // corta ni lo deja puesto. Los interruptores tampoco son del perfil: la pieza
  // anima su bola desde que se pinta.
  const f = montaje();
  f.component.elegirTema('oscuro');
  f.component.ngOnDestroy?.();
  assert.equal(f.classes.has('theme-transition'), true);
  assert.equal(f.classes.has('dark'), true);
  assert.equal(f.pendingTimers.size, 1);
  f.advance(299);
  assert.equal(f.classes.has('theme-transition'), true);
  f.advance(1);
  assert.equal(f.classes.has('theme-transition'), false);
  assert.equal(f.pendingTimers.size, 0);
  assert.equal(f.classes.has('dark'), true);
  assert.equal(f.stored.get('zovilop.tema'), 'dark');
});

test('el perfil anterior no interrumpe la transición al volver a entrar', () => {
  // Con el mismo módulo de preferencias, como en la página: el fundido del
  // cambio anterior no corta el del nuevo, que dispone de sus 300 ms.
  const f = montaje();
  f.component.elegirTema('oscuro');
  f.component.ngOnDestroy?.();
  const actual = f.nuevo();
  assert.equal(actual.tema(), 'oscuro');
  f.advance(200);
  actual.elegirTema('claro');
  f.advance(200);
  assert.equal(f.classes.has('theme-transition'), true);
  assert.equal(f.pendingTimers.size, 1);
  f.advance(100);
  assert.equal(f.classes.has('theme-transition'), false);
  assert.equal(f.pendingTimers.size, 0);
});

test('sin almacenamiento sigue cambiando el tema, termina la transición y lo recuerda en la página', () => {
  const f = montaje({ almacenBloqueado: true });
  assert.doesNotThrow(() => f.component.elegirTema('oscuro'));
  assert.equal(f.classes.has('dark'), true);
  // Y apuntado en la página, donde lo lee el arranque al imprimir.
  assert.equal(f.raiz.dataset.tema, 'dark');
  f.advance(300);
  assert.equal(f.classes.has('theme-transition'), false);
  // Volver al perfil sin recargar marca el puesto, no el de fábrica: sin
  // almacenamiento, lo recuerda la página.
  const otra = f.nuevo();
  assert.equal(otra.tema(), 'oscuro');
});

test('volver a Sistema deja de guardar el tema y sigue al del aparato', () => {
  const oscuro = montaje({ stored: new Map([['zovilop.tema', 'light']]), systemDark: true });
  assert.equal(oscuro.component.tema(), 'claro');
  oscuro.component.elegirTema('sistema');
  assert.equal(oscuro.stored.has('zovilop.tema'), false);
  assert.equal(oscuro.classes.has('dark'), true);
  assert.equal('tema' in oscuro.raiz.dataset, false);

  const claro = montaje({ stored: new Map([['zovilop.tema', 'dark']]), classes: new Set(['dark']) });
  claro.component.elegirTema('sistema');
  assert.equal(claro.stored.has('zovilop.tema'), false);
  assert.equal(claro.classes.has('dark'), false);
});

test('un tema que no existe no cambia nada', () => {
  const f = montaje();
  f.component.elegirTema('sepia');
  assert.equal(f.component.tema(), 'sistema');
  assert.equal(f.classes.has('theme-transition'), false);
  assert.equal(f.stored.size, 0);
});

test('la letra escala el html y la de fábrica no se guarda', () => {
  const f = montaje();
  assert.equal(f.component.letra(), 'normal');
  f.component.elegirLetra('grande');
  assert.equal(f.raiz.style.fontSize, '112.5%');
  assert.equal(f.stored.get('zovilop.letra'), 'grande');
  f.component.elegirLetra('muy-grande');
  assert.equal(f.raiz.style.fontSize, '125%');
  f.component.elegirLetra('enorme');
  assert.equal(f.component.letra(), 'muy-grande');
  assert.equal(f.raiz.style.fontSize, '125%');
  f.component.elegirLetra('normal');
  assert.equal(f.raiz.style.fontSize, '');
  assert.equal(f.stored.has('zovilop.letra'), false);
});

test('el corrector se apaga en el html y encendido no se escribe', () => {
  const f = montaje();
  assert.equal(f.component.corrector(), true);
  f.component.alternarCorrector();
  assert.equal(f.component.corrector(), false);
  assert.equal(f.attrs.get('spellcheck'), 'false');
  assert.equal(f.stored.get('zovilop.corrector'), 'no');
  f.component.alternarCorrector();
  assert.equal(f.attrs.has('spellcheck'), false);
  assert.equal(f.stored.has('zovilop.corrector'), false);
});

test('lo que otra pestaña elige se aplica en esta sin volver a guardarlo, y el perfil lo enseña', () => {
  const f = montaje();
  const ensena = () => [f.component.tema(), f.component.letra(), f.component.corrector()];
  // La otra guarda oscuro, letra grande, sin corrector ni atajos. El almacén es
  // común, pero esta no lo aplica, ni el perfil lo enseña, hasta que el
  // navegador la avisa.
  f.stored.set('zovilop.tema', 'dark'); f.stored.set('zovilop.letra', 'grande'); f.stored.set('zovilop.corrector', 'no'); f.stored.set('zovilop.atajos', 'no');
  assert.deepEqual(ensena(), ['sistema', 'normal', true]);
  f.avisar('zovilop.tema');
  assert.equal(f.classes.has('dark'), true);
  assert.equal(f.raiz.dataset.tema, 'dark');
  assert.equal(f.barra.content, COLOR_BARRA.oscuro);
  assert.equal(f.raiz.style.fontSize, '112.5%');
  assert.equal(f.attrs.get('spellcheck'), 'false');
  assert.equal('sinAtajos' in f.raiz.dataset, true);
  assert.deepEqual(ensena(), ['oscuro', 'grande', false]);
  // Fundido, como si se eligiera aquí (lo funde la pestaña que lo aplica), y
  // sin escribir nada: lo guardó la otra.
  assert.equal(f.classes.has('theme-transition'), true);
  f.advance(300);
  assert.equal(f.classes.has('theme-transition'), false);
  assert.deepEqual(f.escrituras, []);
  // Lo que guarda con otra clave, como su sesión, no toca las preferencias.
  f.stored.set('zovilop.tema', 'light');
  f.avisar('zovilop-estado');
  assert.equal(f.component.tema(), 'oscuro');
  assert.equal(f.classes.has('dark'), true);
  // Vaciar el almacén entero devuelve lo de fábrica, también a lo enseñado.
  f.stored.clear();
  f.avisar(null);
  assert.equal(f.classes.has('dark'), false);
  assert.equal('tema' in f.raiz.dataset, false);
  assert.equal(f.raiz.style.fontSize, '');
  assert.equal(f.attrs.has('spellcheck'), false);
  assert.equal('sinAtajos' in f.raiz.dataset, false);
  assert.deepEqual(ensena(), ['sistema', 'normal', true]);
  // Y lo que se elige aquí después se aplica y se guarda, como siempre.
  f.component.elegirLetra('muy-grande');
  assert.equal(f.component.letra(), 'muy-grande');
  assert.equal(f.stored.get('zovilop.letra'), 'muy-grande');
});

test('al entrar, el perfil enseña lo que el aparato tiene puesto', () => {
  const f = montaje({ stored: new Map([['zovilop.tema', 'light'], ['zovilop.letra', 'muy-grande'], ['zovilop.corrector', 'no']]) });
  assert.equal(f.component.tema(), 'claro');
  assert.equal(f.component.letra(), 'muy-grande');
  assert.equal(f.component.corrector(), false);
  // Un valor guardado que no es de los suyos se lee como el de fábrica.
  const g = montaje({ stored: new Map([['zovilop.letra', 'gigante']]) });
  assert.equal(g.component.letra(), 'normal');
});

test('la fila de los atajos sale sin teclado si al entrar estaban apagados, y encenderlos no la quita', () => {
  assert.equal(montaje().component.atajosApagadosAlEntrar, false);
  const f = montaje({ stored: new Map([['zovilop.atajos', 'no']]) });
  assert.equal(f.component.atajosApagadosAlEntrar, true);
  delete f.raiz.dataset.sinAtajos;
  assert.equal(f.component.atajosApagadosAlEntrar, true);
  assert.equal(f.nuevo().atajosApagadosAlEntrar, false);
});

test('la confirmación elimina la cuenta actual sin aplazar el acto', () => {
  const f = montaje();
  f.component.olvidar();
  assert.deepEqual(f.deleted, ['Ana']);
  assert.equal(f.component.confirmandoOlvido(), false);
  assert.equal(f.servicio.haySesion(), false);
  assert.equal(f.timers.length, 0);
  assert.equal(f.acuses.length, 1);
});

// El acuse nombra la casa, leída antes de que el olvido cierre la sesión.
test('el acuse del olvido dice lo que había, no lo que habría podido haber', () => {
  const f = montaje();
  f.component.olvidar();
  assert.equal(f.acuses[0], 'Has ejercido tu derecho al olvido en «Ateneo de Valdebruma»: tu cuenta se ha borrado. Tu sesión se ha cerrado.');
  const g = montaje({ huella: { votos: 3, contribuciones: 1 } });
  g.component.olvidar();
  assert.equal(g.acuses[0], 'Has ejercido tu derecho al olvido en «Ateneo de Valdebruma»: tus votos se han anulado, tu contribución se ha retirado y tu cuenta se ha borrado. Tu sesión se ha cerrado.');
  const h = montaje({ huella: { votos: 1, contribuciones: 2 } });
  h.component.olvidar();
  assert.match(h.acuses[0], /: tu voto se ha anulado, tus contribuciones se han retirado y tu cuenta/);
});

test('en la sesión siguiente no queda ninguna eliminación pendiente, ni repetir la confirmación elimina su cuenta', () => {
  const f = montaje();
  f.component.olvidar();
  f.servicio.miNombre.set('Beatriz');
  f.servicio.haySesion.set(true);
  for (const callback of f.timers) callback();
  assert.deepEqual(f.deleted, ['Ana']);
  f.component.olvidar();
  assert.deepEqual(f.deleted, ['Ana']);
});

test('un rechazo del servicio se muestra sin anunciar éxito', () => {
  const f = montaje({ responde: 'sin-alcance' });
  f.component.olvidar();
  assert.deepEqual(f.deleted, ['Ana']);
  assert.deepEqual(f.acuses, []);
  assert.equal(f.component.olvidoRechazado(), true);
  assert.equal(f.component.confirmandoOlvido(), false);
  assert.equal(f.servicio.haySesion(), true);
  assert.equal(f.timers.length, 0);
});

test('un olvido sin guardar lo dice, y deja el botón para volver a intentarlo', () => {
  const f = montaje({ responde: 'sin-guardar' });
  f.component.olvidar();
  assert.deepEqual(f.acuses, []);
  assert.deepEqual([f.component.olvidoSinGuardar(), f.component.olvidoRechazado(), f.component.confirmandoOlvido()], [true, false, false]);
  assert.match(f.component.OLVIDO_SIN_GUARDAR, /^No se ha podido ejercer tu derecho al olvido: /);
  f.component.abrirOlvido();
  assert.equal(f.component.olvidoSinGuardar(), false, 'y al volver a abrirlo se va el aviso');
});

for (const [quien, opciones, retiene] of [['un rol de confianza', { rol: 'Gestor' }],
  ['una cuenta con rol de confianza, retomada como Participante,', { rolDeLaCuenta: 'Anfitrión' }, 'Anfitrión'],
  ['quien es Técnico en otra casa, entrando como Participante,', { tecnicoEnOtra: true }, 'Técnico']]) {
  test(quien + ' no solicita el olvido', () => {
    const f = montaje(opciones);
    if (retiene) assert.equal(f.component.rolDeConfianza(), retiene);
    f.component.olvidar();
    assert.deepEqual(f.deleted, []);
    assert.equal(f.component.olvidoRechazado(), true);
    assert.equal(f.component.confirmandoOlvido(), false);
  });
}

test('con la sesión cerrada o sin la confirmación abierta no se ejecuta el olvido', () => {
  const cerrada = montaje({ authenticated: false }), sinAbrir = montaje();
  sinAbrir.component.confirmandoOlvido.set(false);
  for (const f of [cerrada, sinAbrir]) {
    f.component.olvidar();
    for (const callback of f.timers) callback();
    assert.deepEqual(f.deleted, [], f === cerrada ? 'con la sesión cerrada' : 'sin la confirmación abierta');
  }
});

// Las iniciales saltan las partículas por su nombre, no por la minúscula: el
// nombre del fundador se guarda como se escribió al desplegar, y escrito en
// minúsculas también tiene iniciales.
test('las iniciales son las del nombre y el último apellido, sin partículas, también en minúsculas', () => {
  const f = montaje();
  for (const [nombre, iniciales] of [['Julián Bravo', 'JB'], ['Juan Bonito Bueno', 'JB'], ['Lucía Méndez de la Vega', 'LV'], ['lucía méndez de la vega', 'LV'],
    ['  ana  ', 'A'], ['Josep Puig i Cadafalch', 'JC'], ['Dirección de Zovilop', 'DZ'],
    // Un nombre hecho solo de partículas las conserva; y sin ninguna palabra que
    // empiece por letra, no hay de dónde sacarlas.
    ['De la', 'DL'], ['', '?'], ['— 12', '?']]) {
    f.servicio.miNombre.set(nombre);
    assert.equal(f.component.iniciales(), iniciales, nombre);
  }
});
