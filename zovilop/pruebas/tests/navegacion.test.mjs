import { test } from 'node:test';
import assert from 'node:assert/strict';
import { angularFingido, cargar, pestana } from './arnes.mjs';

// La raíz de verdad (`AppComponent`), con eventos y pintado controlados, para
// reproducir cancelaciones y carreras sin depender de la velocidad del
// navegador. Con el historial real, que decide adónde se vuelve, y el foco
// real: adónde va al llegar lo dice la misma función que usa el diálogo cuando
// lo que lo abrió se ha ido (`enfocarElContenido`). La recarga es otro montaje
// con el mismo almacén (`pestana`, del arnés).
//
// `aLaVista`: dónde queda el título en la ventana (por defecto, a la vista) y
// lo demás que se ve con él, con su etiqueta y si va clavado.
function montaje({ heading = true, modal = false, content = true, almacen = pestana(), sesion = null,
                   aLaVista = { titulo: 100, resto: [] } } = {}) {
  class NavigationStart {
    constructor(id, navigationTrigger = 'imperative', restoredState = null) { Object.assign(this, { id, navigationTrigger, restoredState }); }
  }
  class NavigationEnd { constructor(id, urlAfterRedirects) { Object.assign(this, { id, urlAfterRedirects }); } }
  class NavigationCancel { constructor(id) { this.id = id; } }
  class NavigationError { constructor(id, url = '/auditoria') { Object.assign(this, { id, url, error: new Error('sin red') }); } }
  class RouteConfigLoadEnd {}
  class Router {}
  class Injector {}
  class ElementRef {}
  class PolivozService {}
  // El armazón, con el Inicio de quien está dentro (`Armazon.inicio`).
  class Armazon {}
  // Los Inicios son las rutas que la tabla declara tales: aquí, las de `/panel`.
  const armazon = { inicio: () => '/panel', reservaAbajo: () => '0px', esInicio: (ruta) => /^\/panel(?:-[a-z]+)?$/.test(ruta) };
  const llamadas = [];
  const efectos = [];
  const scrolls = [];
  const focuses = [];
  const attributes = new Map();
  // Lo que se ve tiene su caja en la ventana, de 1200 × 800, y es lo que hay
  // en el punto de su centro.
  const caja = (top) => ({ top, bottom: top + 40, left: 0, right: 300, width: 300, height: 40 });
  const destino = {
    hasAttribute: name => attributes.has(name),
    setAttribute: (name, value) => attributes.set(name, value),
    focus: options => focuses.push(options),
    matches: () => false,
    getBoundingClientRect: () => caja(aLaVista.titulo),
    contains: e => e === destino
  };
  const resto = aLaVista.resto.map(({ etiqueta, top, clavado = false }) => {
    const e = { etiqueta, clavado, parentElement: null, hasAttribute: name => attributes.has(`${etiqueta}@${top}:${name}`),
      setAttribute: (name, value) => attributes.set(`${etiqueta}@${top}:${name}`, value), matches: () => false,
      focus: options => focuses.push({ ...options, quien: `${etiqueta}@${top}` }), getBoundingClientRect: () => caja(top) };
    e.contains = x => x === e;
    return e;
  });
  const main = { ...destino, querySelector: () => heading ? destino : null,
    querySelectorAll: s => resto.filter(e => s.split(', ').includes(e.etiqueta)) };
  // El aviso de la sala que no llegó, con su «Seguir aquí», en la columna de
  // avisos de abajo (desde 700 px): mientras está, es el que reserva. Se apunta
  // aparte lo que se enfoca fuera del destino y lo que sube por encima de los
  // avisos.
  const enfoques = [];
  const desplazados = [];
  const columna = { offsetHeight: 0, getBoundingClientRect: () => ({ top: 700, bottom: 800 }), contains: (e) => e === seguir,
    querySelector: (s) => s === '[data-reserva]' && avisoSala.isConnected ? avisoSala : null };
  const seguir = { focus: options => { enfoques.push(['seguir', options]); documento.activeElement = seguir; } };
  const avisoSala = { isConnected: true, querySelector: s => s === '[data-seguir-aqui]' ? seguir : null };
  const host = { nativeElement: { querySelector: selector =>
    selector === 'dialog[open]' ? (modal ? {} : null) : selector === '[data-sala-fallida]' ? avisoSala
      : selector === '[data-avisos-abajo]' ? columna : (content ? main : null) } };
  let emit;
  let enCurso = null;
  const navegadas = [];
  const router = { url: '/panel', events: { subscribe(fn) { emit = fn; } }, currentNavigation: () => enCurso,
    navigateByUrl: (url) => { navegadas.push(url); return Promise.resolve(true); },
    navigate: (comandos) => { navegadas.push(comandos); return Promise.resolve(true); } };
  // El aviso de navegación: apunta cada llegada que se le dice.
  class AvisoDeNavegacion {}
  const llegadas = [];
  const dichos = [];
  const avisoDeNavegacion = { llegaA: (url) => llegadas.push(url), di: (texto) => dichos.push([texto, llegadas.length]) };
  // Y la constancia que se queda al llegar (el olvido): también oye cada
  // llegada, y aquí no dice nada.
  class ConstanciaDeLlegada {}
  const constancia = { llegaA: () => {}, texto: () => '', calla: () => {} };
  // Un reloj a mano, para la espera antes de avisar de que se carga.
  let ahora = 0;
  const pendientes = new Map();
  let siguiente = 0;
  const avanzar = (ms) => {
    ahora += ms;
    for (const [id, t] of [...pendientes]) if (t.en <= ahora) { pendientes.delete(id); t.fn(); }
  };
  const errores = [];
  const recargas = [];
  // Lo que se oye en la ventana (quien toma el mando mientras se recoloca) y los
  // vigías del alto de la página.
  const oyentes = new Map();
  const ventana = { scrollY: 123, scrollTo: (...args) => scrolls.push(args),
    addEventListener: (tipo, fn) => oyentes.set(tipo, fn),
    removeEventListener: (tipo, fn) => { if (oyentes.get(tipo) === fn) oyentes.delete(tipo); } };
  const vigiasDe = (vigias) => class {
    constructor(fn) { this.fn = fn; this.activo = false; vigias.push(this); }
    observe() { this.activo = true; }
    disconnect() { this.activo = false; }
  };
  const vigias = [];
  const ResizeObserver = vigiasDe(vigias);
  // Los de la raíz, aparte: el del alto de los avisos de abajo, que reserva su
  // hueco en el fotograma siguiente (`fotograma`).
  const vigiasRaiz = [];
  const fotogramas = [];
  const fotograma = () => { for (const fn of fotogramas.splice(0)) fn(); };
  const medirAvisos = () => { vigiasRaiz.at(-1).fn(); fotograma(); };
  // El historial del navegador: el estado de la entrada en curso. Reescribirlo
  // sin dirección no es recargar nada.
  const historia = {
    state: null,
    replaceState(estado, _titulo, url) { this.state = estado; if (url !== undefined) recargas.push(['direccion', url]); }
  };
  // `sesion`: la que se acaba de seguir desde un fichero, con quien está dentro.
  // Las salas de publicación que la raíz cierra, si salir perdería algo y los
  // cierres de sesión que lleva la carga.
  const cierresDeLaSala = [];
  let cierresDeSesion = 0;
  const servicio = { guardadoFallido: () => false, guardarYa: () => false,
    sesionSeguida: () => sesion?.fichero ?? null, haySesion: () => !!sesion?.persona,
    miNombre: () => sesion?.persona, miRol: () => sesion?.rol, enModoParticipacion: () => !!sesion?.modo,
    comicioActivo: () => sesion?.comicio ?? '',
    conectada: () => sesion?.conectado ?? true, nombreDelComicio: () => 'Asamblea', nombreDeLaCasa: () => 'Puente Verde',
    cerrarSalaDeFirma: () => cierresDeLaSala.push(true),
    salirPierdeAlgo: () => false, cierresDeSesion: () => cierresDeSesion,
    cerrarSesion: () => { cierresDeSesion++; } };
  const temporizadores = {
    setTimeout: (fn, ms) => { pendientes.set(++siguiente, { fn, en: ahora + ms }); return siguiente; },
    clearTimeout: (id) => pendientes.delete(id)
  };
  // El documento: avisa al dejar de verse, sabe dónde está el foco y guarda las
  // variables de la raíz.
  const enElDocumento = new Map();
  const propiedades = new Map();
  // Y si la pantalla dice que aún le falta lo suyo (`ocupada`, `aria-busy`).
  const documento = { body: {}, activeElement: null, visibilityState: 'visible', addEventListener: (tipo, fn) => enElDocumento.set(tipo, fn),
    ocupada: false, querySelector(s) { return s === 'main[aria-busy="true"]' && this.ocupada ? {} : null; },
    documentElement: { style: { setProperty: (nombre, valor) => propiedades.set(nombre, valor) } },
    elementFromPoint: (_x, y) => [destino, ...resto].find(e => { const r = e.getBoundingClientRect(); return r.top <= y && y <= r.bottom; }) ?? null };
  // La sesión de verdad, con esta pestaña: de ella lee el historial sus sitios,
  // y en ella los guarda.
  const moduloSesion = cargar('src/services/sesion.ts', {}, { JSON, sessionStorage: almacen });
  const moduloHistorial = cargar('src/components/ui/historial.ts', nombre => nombre === '../../services/sesion' ? moduloSesion : { Injectable: () => c => c }, {
    Math, Array, Number,
    window: ventana, history: historia, document: documento, ResizeObserver, ...temporizadores
  });
  const historial = new moduloHistorial.Historial();
  // La recarga de verdad, con la dirección que escribiría la estrategia de la
  // almohadilla (`main.ts`).
  const moduloRecarga = cargar('src/components/ui/recarga.ts', {
    '@angular/core': angularFingido({ inject: () => ({ prepareExternalUrl: (ruta) => '#' + ruta }) }),
    '@angular/common': { Location: class {} }
  }, { history: historia, location: { reload: () => recargas.push(['recarga']) } });
  const recarga = new moduloRecarga.Recarga();
  const enLaVentana = {
    document: documento, innerWidth: 1200, innerHeight: 800,
    getComputedStyle: e => ({ position: e.clavado ? 'sticky' : 'static', scrollPaddingTop: '0px', scrollPaddingBottom: '0px',
      getPropertyValue: nombre => propiedades.get(nombre) ?? '' }) };
  const moduloVista = cargar('src/components/ui/vista.ts', () => ({ afterNextRender: fn => llamadas.push(fn) }), enLaVentana);
  const moduloFoco = cargar('src/components/ui/foco.ts',
    n => n === './vista' ? moduloVista : { afterNextRender: fn => llamadas.push(fn) }, enLaVentana);
  const angular = angularFingido({
    Injector, ElementRef,
    inject: token => token === Router ? router : token === PolivozService ? servicio : token === ElementRef ? host
      : token === moduloHistorial.Historial ? historial : token === AvisoDeNavegacion ? avisoDeNavegacion
      : token === ConstanciaDeLlegada ? constancia
      : token === moduloRecarga.Recarga ? recarga : token === Armazon ? armazon
      : { hay: () => false, apartar: () => {} },
    afterNextRender: fn => llamadas.push(fn),
    // Los efectos se apuntan sin ejecutarse; los ejecuta la prueba que los
    // necesita. Por orden:
    //   1. pone la reserva de la navegación de abajo, leída del armazón (aquí
    //      no hay);
    //   2. sigue al guardado que falla;
    //   3. sigue los cierres de sesión;
    //   4. sigue el aviso de un error inesperado, que aquí no llega.
    effect: fn => efectos.push(fn)
  });
  const { AppComponent } = cargar('src/app.component.ts', name => {
    if (name === '@angular/core') return angular;
    if (name === '@angular/router') return { Router, NavigationStart, NavigationEnd, NavigationCancel, NavigationError, RouteConfigLoadEnd };
    if (name === './services/polivoz.service') return { PolivozService };
    if (name === './components/ui/barra-aplicacion.component') return { BarraAplicacionComponent: class {} };
    if (name === './components/ui/navegacion-inferior.component') return { NavegacionInferiorComponent: class {} };
    if (name === './components/ui/armazon') return { Armazon };
    if (name === './components/ui/atajos.component') return { AtajosComponent: class {} };
    if (name === './components/ui/otra-vez.directive') return { OtraVezDirective: class {} };
    if (name === './components/ui/aviso.component') return { AvisoDeNavegacion, ConstanciaDeLlegada };
    if (name === './components/ui/historial') return moduloHistorial;
    if (name === './components/ui/recarga') return moduloRecarga;
    // El aviso de un error inesperado: aquí no llega ninguno.
    if (name === './components/ui/fallo-inesperado') return { FalloInesperado: class {} };
    if (name === './components/ui/foco') return moduloFoco;
    // La copia de la sesión que ofrece el guardado fallido: aquí no se pulsa.
    if (name === './components/ui/descarga') return { descargarFichero: () => true, sinDescarga: () => '' };
  }, {
    window: ventana,
    document: documento,
    ResizeObserver: vigiasDe(vigiasRaiz),
    requestAnimationFrame: (fn) => fotogramas.push(fn),
    ...temporizadores,
    console: { error: (...args) => errores.push(args) },
    history: historia,
    location: { reload: () => recargas.push(['recarga']) }
  });
  const app = new AppComponent();
  // El Inicio de partida se dejó a 123 px. Las alturas son de la raíz, por
  // quién mira y desde dónde: se leen las de la sesión en curso, por su ruta.
  app.alturasDeInicio.set(app.alturaDe('/panel'), 123);
  const alturas = () => Object.fromEntries([...app.alturasDeInicio].filter(([k]) => k.startsWith(app.alturaDe('').slice(0, -3)))
    .map(([k, v]) => [JSON.parse(k).at(-1), v]));
  const quieta = (si) => { enCurso = si ? { extras: { info: 'quieta' } } : null; };
  const conExtras = (extras) => { enCurso = { extras }; };
  // Una navegación, como la cuenta el enrutador: sale y llega (`va`, las dos
  // seguidas), falla o se cancela. Lo que espera al pintado, con `pinta`.
  const sale = (...a) => emit(new NavigationStart(...a)), llega = (...a) => emit(new NavigationEnd(...a));
  return { app, sale, llega, va: (id, url) => { sale(id); llega(id, url); }, falla: (...a) => emit(new NavigationError(...a)),
           cancela: (id) => emit(new NavigationCancel(id)), descargada: () => emit(new RouteConfigLoadEnd()), pinta: () => llamadas.shift()(),
           quieta, conExtras, llamadas, efectos, scrolls, focuses, attributes, avanzar, errores, recargas, router, servicio, ventana,
           cierresDeLaSala, alturas, armazon,
           historia, historial, vigias, oyentes, almacen, documento, enElDocumento,
           enfoques, desplazados, columna, avisoSala, vigiasRaiz, fotograma, medirAvisos, propiedades, llegadas, dichos, navegadas };
}

// La pantalla de partida, ya llegada: la primera no se apaga, así que las
// pruebas del apagado parten de otra. Lo que hizo al llegar no cuenta.
const yaEnPantalla = (f) => {
  f.va(0, '/panel'); f.pinta();
  f.scrolls.length = 0;
  f.focuses.length = 0;
};

test('la primera pantalla no se apaga: no hay otra que ocultar, y se coloca y se enfoca igual', () => {
  const f = montaje();
  f.va(1, '/');
  assert.equal(f.app.enTransicion(), false, 'llega encendida');
  f.pinta();
  assert.equal(f.app.enTransicion(), false);
  assert.deepEqual(f.scrolls[0], [0, 0]);
  assert.equal(f.focuses.length, 1);
  // La siguiente, como siempre.
  f.va(2, '/manifiesto');
  assert.equal(f.app.enTransicion(), true, 'la siguiente sí se apaga');
  f.pinta();
  assert.equal(f.app.enTransicion(), false);
});

for (const [cual, acaba] of [['cancelada', 'cancela'], ['fallida', 'falla']]) {
  test(`una navegación ${cual} deja la vista anterior como estaba, sin desplazarla`, () => {
    const f = montaje();
    yaEnPantalla(f);
    f.sale(1);
    assert.equal(f.app.enTransicion(), false, 'pedir otra pantalla no apaga la de ahora');
    f[acaba](1);
    assert.equal(f.app.enTransicion(), false);
    assert.equal(f.app.cargando(), false);
    assert.equal(f.scrolls.length, 0);
    assert.equal(f.focuses.length, 0);
  });
}

test('mientras se descarga la sala, la vista anterior sigue a la vista y, si tarda, se avisa; al llegar, se coloca y se enciende', () => {
  const f = montaje();
  yaEnPantalla(f);
  f.sale(1);
  f.avanzar(299);
  assert.equal(f.app.cargando(), false, 'lo que llega en un instante no hace parpadear el aviso');
  f.avanzar(1);
  assert.equal(f.app.cargando(), true);
  assert.equal(f.app.enTransicion(), false);
  f.llega(1, '/auditoria');
  assert.equal(f.app.cargando(), false);
  assert.equal(f.app.enTransicion(), true, 'se apaga al llegar, para colocarla antes de encender');
  f.pinta();
  assert.equal(f.app.enTransicion(), false);
  assert.deepEqual(f.scrolls[0], [0, 0]);
  assert.equal(f.focuses.length, 1);
  assert.equal(f.attributes.get('tabindex'), '-1');
  f.va(2, '/manuales');
  f.avanzar(1000);
  assert.equal(f.app.cargando(), false, 'y la que llega antes no avisa nunca');
});

test('una descarga fallida se dice, y reintentar recarga en la dirección pedida', () => {
  const f = montaje();
  yaEnPantalla(f);
  f.sale(1);
  f.avanzar(500);
  f.falla(1, '/comunicacion');
  assert.equal(f.app.cargando(), false);
  assert.equal(f.app.salaFallida(), '/comunicacion');
  assert.equal(f.errores.length, 1, 'y queda en la consola, con su causa');
  f.app.reintentarSala();
  assert.deepEqual(f.recargas, [['direccion', '#/comunicacion'], ['recarga']]);
  assert.equal(f.historia.state, null, 'sin el estado de la entrada, que era de la pantalla de antes');
  // La siguiente navegación que llega retira el aviso.
  f.va(2, '/panel');
  assert.equal(f.app.salaFallida(), null);
});

// La sala de publicación montada al dejar la pestaña distingue una recarga de
// una entrada (`abrirSalaDeFirma`): la carga que arranca en otra pantalla la
// cierra, y la que arranca en ella, no, porque una recarga no es una entrada.
// Solo la primera llegada: después, la sala se cierra sola al desmontarse.
test('la primera pantalla de la carga cierra la sala de publicación si no es ella', () => {
  for (const [url, cierra] of [['/panel', true], ['/publicarx', true], ['/publicar', false], ['/publicar?desde=ahora', false], ['/publicar#borrador', false]]) {
    const f = montaje();
    f.va(1, url);
    assert.equal(f.cierresDeLaSala.length, cierra ? 1 : 0, `llegar primero a ${url}`);
    // Las siguientes no la tocan: el aviso de la carga ya se dio.
    f.va(2, '/auditoria');
    assert.equal(f.cierresDeLaSala.length, cierra ? 1 : 0, `y lo siguiente, tras ${url}, no la cierra`);
  }
  // Una primera que no llega no cuenta: la cierra la que llegue.
  const f = montaje();
  f.sale(1); f.falla(1, '/publicar');
  assert.equal(f.cierresDeLaSala.length, 0);
  f.va(2, '/panel');
  assert.equal(f.cierresDeLaSala.length, 1);
});

test('la raíz pregunta al salir si se perdería algo', () => {
  const f = montaje();
  const salir = f.oyentes.get('beforeunload');
  assert.ok(salir, 'oye la salida de la pestaña');
  const evento = () => ({ cancelado: false, returnValue: undefined, preventDefault() { this.cancelado = true; } });
  const sinPerder = evento();
  salir(sinPerder);
  assert.ok(!sinPerder.cancelado && sinPerder.returnValue === undefined, 'sin nada que perder, sale sin preguntar');
  f.servicio.salirPierdeAlgo = () => true;
  const perdiendo = evento();
  salir(perdiendo);
  assert.ok(perdiendo.cancelado && perdiendo.returnValue === '', 'y si perdería algo, el navegador pregunta');
});

// Cerrar la sesión lleva a la portada, la cierre quien la cierre: el servicio
// cuenta los cierres y la raíz, que tiene el enrutador, navega.
test('cada cierre de sesión lleva a la portada, también si se vuelve a entrar en el mismo acto', () => {
  const f = montaje();
  const cierres = f.efectos[2];
  cierres();
  // Las órdenes llegan del contexto de la raíz: se comparan escritas.
  const navegadas = () => f.navegadas.map(String);
  assert.deepEqual(navegadas(), [], 'al arrancar no hay cierre que seguir');
  f.servicio.cerrarSesion();
  cierres();
  assert.deepEqual(navegadas(), ['/'], 'cerrar lleva a la portada');
  cierres();
  assert.deepEqual(navegadas(), ['/'], 'y una vez por cierre');
  // Cerrar y entrar de nuevo antes de que la raíz lo vea: la sesión sigue
  // abierta, pero hubo un cierre.
  f.servicio.cerrarSesion();
  f.servicio.cerrarSesion();
  cierres();
  assert.deepEqual(navegadas(), ['/', '/'], 'dos cierres seguidos llevan una vez más a la portada');
});

test('la altura del Inicio se guarda al salir de él, también tras esperar la descarga', () => {
  const f = montaje();
  f.app.alturasDeInicio.clear();
  f.sale(1);
  assert.equal(f.alturas()['/panel'], 123);
  // Mientras se descarga, quien espera sigue bajando por el Inicio.
  f.ventana.scrollY = 456;
  f.descargada();
  assert.equal(f.alturas()['/panel'], 456);
  // Una precarga en segundo plano, sin navegación en curso, no toca nada.
  f.llega(1, '/auditoria');
  f.ventana.scrollY = 789;
  f.descargada();
  assert.equal(f.alturas()['/panel'], 456);
});

test('cada Inicio guarda su altura, y uno no le pasa la suya al otro', () => {
  const f = montaje();
  // Del Inicio del rol, que se dejó a 123, al de participación, que se baja.
  f.va(1, '/panel-anfitrion');
  f.router.url = '/panel-anfitrion';
  f.ventana.scrollY = 300;
  f.sale(2);
  assert.deepEqual(f.alturas(), { '/panel': 123, '/panel-anfitrion': 300 });
  // Fuera de un Inicio no se guarda nada.
  f.router.url = '/auditoria';
  f.ventana.scrollY = 50;
  f.sale(3);
  assert.deepEqual(f.alturas(), { '/panel': 123, '/panel-anfitrion': 300 });
});

// Cada sesión, puesto y comicio tiene sus Inicios: quien entra no hereda la
// altura a la que otro dejó el suyo, y nadie ha de acordarse de vaciarlas.
test('otra sesión, otro puesto, otro comicio o cerrar la sesión estrenan las alturas de los Inicios', () => {
  const f = montaje();
  // Desde el Inicio, que quien está dentro dejó a 123 px, a otra pantalla.
  f.router.url = '/panel';
  llegar(f, 1, '/auditoria');
  f.router.url = '/auditoria';
  // Al Inicio y de vuelta: la altura a la que abre, y se deja donde abrió.
  const alInicio = (id) => {
    llegar(f, id, '/panel');
    f.router.url = '/panel';
    const top = f.scrolls.at(-1)[0].top;
    f.ventana.scrollY = top;
    llegar(f, id + 100, '/auditoria');
    f.router.url = '/auditoria';
    return top;
  };
  assert.equal(alInicio(2), 123, 'quien lo dejó a 123 px vuelve ahí');
  for (const [cambio, quien] of [['otra persona', 'miNombre'], ['otro puesto', 'miRol'], ['otro comicio', 'comicioActivo']]) {
    const antes = f.servicio[quien];
    f.servicio[quien] = () => cambio;
    assert.equal(alInicio(3), 0, `con ${cambio}, el Inicio arranca arriba`);
    f.servicio[quien] = antes;
    assert.equal(alInicio(4), 123, `y de vuelta, quien lo dejó a 123 px lo recupera (tras ${cambio})`);
  }
  // Cerrar y volver a entrar con la misma cuenta, también.
  f.servicio.cerrarSesion();
  assert.equal(alInicio(5), 0, 'y tras cerrar la sesión, aunque se vuelva con la misma cuenta, arriba');
});

test('un render anterior no desplaza una vista que ya es otra', () => {
  const f = montaje();
  yaEnPantalla(f);
  f.va(1, '/manuales'); f.va(2, '/panel');
  f.pinta();
  assert.equal(f.app.enTransicion(), true);
  assert.equal(f.scrolls.length, 0);
  assert.equal(f.focuses.length, 0);
  f.pinta();
  assert.equal(f.app.enTransicion(), false);
  assert.equal(f.scrolls[0][0].top, 123);
  assert.equal(f.focuses.length, 1);
  assert.equal(f.focuses[0].preventScroll, true);
});

test('y si la siguiente aún se descarga, la ya llegada se enciende y se coloca', () => {
  const f = montaje();
  yaEnPantalla(f);
  f.va(1, '/manuales');
  f.sale(2);
  f.pinta();
  assert.equal(f.app.enTransicion(), false, 'la que se ve no se queda apagada esperando a la otra');
  assert.deepEqual(f.scrolls[0], [0, 0]);
  assert.equal(f.focuses.length, 1);
});

test('una navegación quieta ni apaga, ni desplaza, ni mueve el foco', () => {
  const f = montaje();
  yaEnPantalla(f);
  f.quieta(true);
  f.sale(1);
  f.llega(1, '/manual/participante?seccion=x');
  assert.equal(f.app.enTransicion(), false);
  assert.equal(f.llamadas.length, 0);
  assert.equal(f.scrolls.length, 0);
  assert.equal(f.focuses.length, 0);
  f.avanzar(1000);
  assert.equal(f.app.cargando(), false, 'ni avisa de que carga');
  // La siguiente, normal, se comporta como siempre.
  f.quieta(false);
  f.va(2, '/panel');
  assert.equal(f.app.enTransicion(), true);
  f.pinta();
  assert.equal(f.app.enTransicion(), false);
  assert.equal(f.focuses.length, 1);
});

// El aviso de navegación se retira al llegar a otra página: se le dice cada
// llegada, también la quieta, y no la que no llegó.
test('cada llegada se le dice al aviso de navegación, con su dirección entera', () => {
  const f = montaje();
  f.va(1, '/panel');
  f.quieta(true);
  f.va(2, '/auditoria#contribuciones');
  f.quieta(false);
  f.sale(3); f.cancela(3);
  assert.deepEqual(f.llegadas, ['/panel', '/auditoria#contribuciones']);
});

test('una sesión recién seguida desde un fichero se dice antes de la primera llegada, y si no, nada', () => {
  assert.deepEqual(montaje().dichos, []);
  const dicho = (sesion) => {
    const f = montaje({ sesion });
    f.va(1, '/panel-anfitrion');
    assert.equal(f.dichos.length, 1);
    assert.equal(f.dichos[0][1], 0, 'antes de llegar: el aviso es de la página a la que se llega');
    return f.dichos[0][0];
  };
  assert.equal(dicho({ fichero: 'a.json', persona: 'Ana', rol: 'Anfitrión' }),
    'Sigues la sesión de «a.json»: Ana, como Anfitrión, en «Asamblea» de Puente Verde.');
  assert.equal(dicho({ fichero: 'a.json', persona: 'Ana', rol: 'Anfitrión', modo: true }),
    'Sigues la sesión de «a.json»: Ana, como Anfitrión en modo participación, en «Asamblea» de Puente Verde.');
  assert.equal(dicho({ fichero: 'b.json', persona: 'Teo', rol: 'Técnico', conectado: false }),
    'Sigues la sesión de «b.json»: Teo, como Técnico, sin una visita en curso.');
  assert.equal(dicho({ fichero: 'c.json', persona: 'Dirección de Zovilop', rol: 'Propietario' }),
    'Sigues la sesión de «c.json»: Dirección de Zovilop, como Propietario.');
  assert.equal(dicho({ fichero: 'd.json' }), 'Sigues la sesión de «d.json», sin nadie dentro: elige un rol para entrar.');
});

// «Atrás» y «adelante» (`atras`, el estado de la entrada a la que se vuelve). El
// navegador cambia la entrada y su estado antes que el enrutador, que reescribe
// ese estado con su número de navegación nuevo y conserva lo demás. Entre la
// salida y la llegada, desmonta la pantalla que se deja (`deja`) y monta la
// nueva (`monta`).
const llegarCon = (f, id, url, { atras = null, deja = null, monta = () => null } = {}) => {
  if (atras) f.historia.state = atras;
  f.sale(id, atras ? 'popstate' : 'imperative', atras);
  deja?.desmontar();
  const pantalla = monta();
  f.historia.state = { ...atras, navigationId: id };
  f.llega(id, url); f.pinta();
  return [f.historia.state, pantalla];
};
const llegar = (...a) => llegarCon(...a)[0];

// El manual, leído hasta los 4000 px, y de ahí a la ayuda: de donde vuelve
// «atrás» en casi todas estas pruebas.
const delManualALaAyuda = (almacen) => {
  const f = montaje({ almacen });
  const manual = llegar(f, 1, '/manual/participante');
  f.ventana.scrollY = 4000;
  return { f, manual, ayuda: llegar(f, 2, '/ayuda') };
};
// Dejar la página a una altura, con lo que guarda sus sitios en la pestaña, y
// esos sitios.
const irse = (f, y) => { f.ventana.scrollY = y; f.oyentes.get('pagehide')(); };
const sitiosDe = (f) => JSON.parse(f.almacen.getItem('zovilop.sitios'));

test('con «atrás» y «adelante», cada pantalla vuelve a donde se estaba; un enlace, arriba', () => {
  const f = montaje();
  const manual = llegar(f, 1, '/manual/participante');
  assert.equal(typeof manual.zvSitio, 'string', 'la entrada recibe su clave, en su propio estado');
  f.ventana.scrollY = 4000;
  const ayuda = llegar(f, 2, '/ayuda');
  assert.notEqual(ayuda.zvSitio, manual.zvSitio, 'y la nueva, otra');
  assert.deepEqual(f.scrolls.at(-1), [0, 0], 'un enlace lleva arriba');
  assert.equal(f.historial.deVuelta, false);
  f.ventana.scrollY = 300;
  llegar(f, 3, '/manual/participante', { atras: manual });
  assert.deepEqual(f.scrolls.at(-1), [0, 4000], '«atrás» vuelve a 4000 px');
  assert.equal(f.historial.deVuelta, true, 'y lo dice, para que el manual no salte a su sección');
  assert.equal(f.focuses.length, 3, 'enfocando su contenido, como al llegar a cualquiera');
  assert.equal(f.focuses.at(-1).preventScroll, true, 'sin moverla de su sitio');
  // Se sigue leyendo un poco más abajo, con la rueda, y «adelante».
  f.oyentes.get('wheel')();
  f.ventana.scrollY = 4200;
  llegar(f, 4, '/ayuda', { atras: ayuda });
  assert.deepEqual(f.scrolls.at(-1), [0, 300], '«adelante» vuelve a la ayuda, a 300 px');
  // Otra vez «atrás», al sitio de la última visita, con la clave que la entrada
  // conserva aunque el enrutador le cambie el número.
  f.ventana.scrollY = 50;
  llegar(f, 5, '/manual/participante', { atras: { ...manual, navigationId: 3 } });
  assert.deepEqual(f.scrolls.at(-1), [0, 4200]);
});

test('una entrada sin sitio apuntado no se lo inventa, y se llega como siempre', () => {
  const f = montaje();
  llegar(f, 1, '/ayuda');
  llegar(f, 2, '/manuales', { atras: { navigationId: 9, zvSitio: 'de-otra-pestana' } });
  assert.deepEqual(f.scrolls.at(-1), [0, 0]);
  assert.equal(f.historial.deVuelta, false);
  // Ni la escrita a mano en la barra, que llega como «atrás» pero sin estado.
  llegar(f, 3, '/panel', { atras: { navigationId: 0 } });
  assert.equal(f.scrolls.at(-1)[0].top, 123, 'y al Inicio, a su altura de siempre');
});

test('lo que llega tarde alarga la página: se recoloca al crecer, hasta que se toma el mando', () => {
  const { f, manual } = delManualALaAyuda();
  llegar(f, 3, '/manual/participante', { atras: manual });
  const vigia = f.vigias.at(-1);
  assert.equal(vigia.activo, true, 'vigila el alto de la página');
  const antes = f.scrolls.length;
  vigia.fn();
  assert.deepEqual(f.scrolls.slice(antes), [[0, 4000]], 'al crecer, otra vez a su sitio');
  for (const toma of ['wheel', 'touchstart', 'keydown', 'pointerdown']) assert.ok(f.oyentes.has(toma), toma);
  f.oyentes.get('wheel')();
  assert.equal(vigia.activo, false, 'una rueda, un dedo, una tecla o un clic le quitan el mando');
  for (const toma of ['wheel', 'touchstart', 'keydown', 'pointerdown']) assert.ok(!f.oyentes.has(toma), 'y deja de oír: ' + toma);
  // Si nadie lo toma, diez segundos como mucho.
  f.ventana.scrollY = 10;
  llegar(f, 4, '/ayuda');
  llegar(f, 5, '/manual/participante', { atras: { ...manual, navigationId: 3 } });
  f.avanzar(9_999);
  assert.equal(f.vigias.at(-1).activo, true);
  f.avanzar(1);
  assert.equal(f.vigias.at(-1).activo, false);
});

// El manual que vuelve con la red lenta: mientras pide su documento, su
// relleno no llega a la altura que se dejó, y bajar lo que dé dejaría fuera de
// la vista la espera y el foco.
test('mientras la pantalla dice que aún le falta lo suyo, la vuelta no la mueve; al llegar, a su sitio', () => {
  const { f, manual } = delManualALaAyuda();
  f.documento.ocupada = true;
  const antes = f.scrolls.length;
  llegar(f, 3, '/manual/participante', { atras: manual });
  const vigia = f.vigias.at(-1);
  vigia.fn();
  assert.deepEqual(f.scrolls.slice(antes), [], 'mientras espera, ni al llegar ni al crecer');
  assert.equal(vigia.activo, true, 'y sigue vigilando');
  f.documento.ocupada = false;
  vigia.fn();
  assert.deepEqual(f.scrolls.slice(antes), [[0, 4000]], 'con lo suyo, a su sitio');
});

test('otra navegación suelta la vuelta en curso', () => {
  const { f, manual } = delManualALaAyuda();
  llegar(f, 3, '/manual/participante', { atras: manual });
  f.sale(4);
  assert.equal(f.vigias.at(-1).activo, false, 'en cuanto empieza, no al llegar');
  assert.ok(!f.oyentes.has('wheel'));
});

test('la vuelta es de su navegación: la llegada anterior, pintada con ella en curso, va arriba', () => {
  const { f, manual } = delManualALaAyuda();
  f.va(3, '/manuales');
  f.historia.state = manual;
  f.sale(4, 'popstate', manual);
  f.pinta();
  assert.deepEqual(f.scrolls.at(-1), [0, 0], 'la de los manuales, arriba');
  f.llega(4, '/manual/participante'); f.pinta();
  assert.deepEqual(f.scrolls.at(-1), [0, 4000], 'y la vuelta, a su sitio');
});

test('una navegación quieta conserva la clave de su entrada, que el enrutador borra al reescribirla', () => {
  const f = montaje();
  const manual = llegar(f, 1, '/manual/participante');
  f.quieta(true);
  f.sale(2);
  f.historia.state = { navigationId: 2 };
  f.llega(2, '/manual/participante?seccion=x');
  f.quieta(false);
  assert.equal(f.historia.state.zvSitio, manual.zvSitio);
  f.ventana.scrollY = 2500;
  llegar(f, 3, '/ayuda');
  llegar(f, 4, '/manual/participante?seccion=x', { atras: { navigationId: 2, zvSitio: manual.zvSitio } });
  assert.deepEqual(f.scrolls.at(-1), [0, 2500], 'y «atrás» vuelve a la altura de la sección, no a la de la entrada sin ella');
});

test('lo que guarda el historial no hace quieta una navegación: «atrás» se coloca y se enfoca', () => {
  // La marca de quieta va en `info`, que no se guarda. En el estado de la
  // entrada, el enrutador la devolvería en `extras.state` al volver a ella, y
  // «atrás» pasaría por una navegación quieta.
  const f = montaje();
  yaEnPantalla(f);
  f.conExtras({ state: { quieta: true }, replaceUrl: true });
  f.sale(1, 'popstate', { navigationId: 7, quieta: true });
  f.llega(1, '/manual/participante?seccion=x');
  assert.equal(f.app.enTransicion(), true);
  f.pinta();
  assert.equal(f.focuses.length, 1);
});

test('una sala que no llega no le quita la clave a la entrada en que se sigue', () => {
  const f = montaje();
  const manual = llegar(f, 1, '/manual/participante');
  f.ventana.scrollY = 4000;
  f.sale(2);
  // El enrutador deshace la ida reescribiendo la entrada con su último número.
  f.historia.state = { navigationId: 1 };
  f.falla(2); f.pinta();
  const tras = f.historia.state;
  assert.equal(tras.zvSitio, manual.zvSitio, 'se le devuelve la suya');
  llegar(f, 3, '/ayuda');
  llegar(f, 4, '/manual/participante', { atras: tras });
  assert.deepEqual(f.scrolls.at(-1), [0, 4000], 'y «atrás» vuelve a su sitio');
  // Un guardián que desvía la vuelta deja a la entrada su propia clave.
  f.historia.state = { navigationId: 3, zvSitio: 'la-de-la-ayuda' };
  f.sale(5, 'popstate', f.historia.state); f.cancela(5);
  assert.equal(f.historia.state.zvSitio, 'la-de-la-ayuda');
});

test('una sala que no llega lleva el foco a «Seguir aquí», y seguir aquí lo devuelve al enlace pulsado', () => {
  const f = montaje();
  yaEnPantalla(f);
  const enlace = { isConnected: true, closest: () => null, focus: (options) => f.enfoques.push(['enlace', options]) };
  f.documento.activeElement = enlace;
  f.sale(1); f.falla(1); f.pinta();
  assert.deepEqual(f.enfoques.map(([quien, opciones]) => [quien, opciones.preventScroll]), [['seguir', true]],
    'a la salida que no se lleva nada por delante, sin mover la página');
  assert.equal(f.focuses.length, 0, 'y no al título de la pantalla');
  // Lo que tapan los avisos de abajo se reserva, para que el foco no quede
  // debajo, hasta que el aviso se va.
  f.columna.offsetHeight = 150;
  f.medirAvisos();
  assert.equal(f.propiedades.get('--reserva-avisos'), 'calc(150px + 1rem)');
  f.app.seguirAqui();
  assert.equal(f.app.salaFallida(), null);
  assert.deepEqual(f.enfoques.at(-1).map((x) => x.preventScroll ?? x), ['enlace', true], 'y seguir aquí lo devuelve al enlace');
  f.avisoSala.isConnected = false;
  f.medirAvisos();
  assert.equal(f.propiedades.get('--reserva-avisos'), '0px');
  assert.equal(f.vigiasRaiz.at(-1).activo, false);
});

test('si falla la primera pantalla, no hay dónde seguir: el aviso lleva a Inicio', () => {
  const f = montaje();
  // Un Inicio distinto de la dirección en curso: si no, volver a ella también
  // pasaría por ir al Inicio.
  f.armazon.inicio = () => '/panel-anfitrion';
  f.sale(1); f.falla(1); f.pinta();
  f.app.seguirAqui();
  assert.equal(f.app.salaFallida(), null);
  assert.deepEqual(f.navegadas, ['/panel-anfitrion'], 'navega al Inicio de quien está dentro');
});

// Quién tenía el foco al salir, y cómo se salió.
for (const [quien, enfocado, ...ida] of [
  ['el enlace ya no está', () => ({ isConnected: false })],
  ['no había enlace pulsado, y el foco estaba en el cuerpo de la página', (f) => Object.assign(f.documento.body, { isConnected: true })],
  ['era el propio aviso, que se va: «atrás» con el foco en él tampoco llega',
    () => ({ isConnected: true, closest: (selector) => selector === '[data-sala-fallida]' ? {} : null }), 'popstate', { navigationId: 1 }]
]) {
  test('y el foco va al título de la pantalla en que se sigue si ' + quien, () => {
    const f = montaje();
    yaEnPantalla(f);
    f.documento.activeElement = Object.assign(enfocado(f), { focus: () => f.enfoques.push(['el de antes']) });
    f.sale(1, ...ida); f.falla(1); f.pinta();
    f.app.seguirAqui();
    assert.equal(f.focuses.length, 1);
    assert.equal(f.enfoques.some(([a]) => a === 'el de antes'), false);
  });
}

// El guardado que falla se dice abajo, sin llevarse el foco: el aviso aparece
// desde cualquier pantalla, y lo sigue un efecto (el segundo de la raíz).
test('un guardado que falla reserva lo que tapa su aviso, y reintentar con éxito devuelve el foco a donde estaba', () => {
  const f = montaje();
  const barra = { isConnected: true, closest: () => null, focus: (options) => f.enfoques.push(['barra', options]),
    getBoundingClientRect: () => ({ top: 560, bottom: 600 }), scrollIntoView: (options) => f.desplazados.push(options) };
  f.documento.activeElement = barra;
  f.servicio.guardadoFallido = () => true;
  f.efectos[1]();
  f.pinta();
  f.columna.offsetHeight = 200;
  f.vigiasRaiz.at(-1).fn();
  assert.equal(f.propiedades.has('--reserva-avisos'), false,
    'medido, no se reserva durante la medición, que aplazaría las de los demás');
  f.fotograma();
  assert.equal(f.propiedades.get('--reserva-avisos'), 'calc(200px + 1rem)', 'sino en el fotograma siguiente');
  assert.equal(f.desplazados.length, 0, 'lo enfocado queda por encima del aviso: no se mueve nada');
  assert.equal(f.enfoques.length, 0, 'ni el foco');
  // Reintentar sin éxito deja el foco en el botón, que sigue.
  f.app.reintentarGuardado();
  assert.equal(f.enfoques.length + f.focuses.length, 0);
  // Al conseguirlo, el foco vuelve a la barra, sin mover la página.
  f.servicio.guardarYa = () => true;
  f.app.reintentarGuardado();
  assert.deepEqual(f.enfoques.at(-1).map((x) => x.preventScroll ?? x), ['barra', true]);
  // El aviso se va: la reserva, a cero.
  f.avisoSala.isConnected = false;
  f.medirAvisos();
  assert.equal(f.propiedades.get('--reserva-avisos'), '0px');
  assert.equal(f.vigiasRaiz.at(-1).activo, false);
  // Si vuelve a fallar, se vuelve a vigilar.
  const vigiados = f.vigiasRaiz.length;
  f.avisoSala.isConnected = true;
  f.efectos[1]();
  f.pinta();
  assert.equal(f.vigiasRaiz.length, vigiados + 1);
  assert.equal(f.vigiasRaiz.at(-1).activo, true);
});

test('y si su aviso tapa lo que tiene el foco, lo sube por encima, una vez por cada vez que crece', () => {
  const f = montaje();
  let arriba = 720;
  const campo = { isConnected: true, getBoundingClientRect: () => ({ top: arriba, bottom: arriba + 40 }),
    scrollIntoView: (options) => f.desplazados.push(options) };
  f.documento.activeElement = campo;
  f.servicio.guardadoFallido = () => true;
  f.efectos[1]();
  f.pinta();
  f.columna.offsetHeight = 200;
  f.medirAvisos();
  assert.deepEqual(f.desplazados.map((o) => o.block), ['nearest'], 'al aparecer, lo justo para que quede encima');
  f.medirAvisos();
  f.columna.offsetHeight = 150;
  f.medirAvisos();
  assert.equal(f.desplazados.length, 1, 'ni otra vez con el mismo alto, ni al encoger');
  f.columna.offsetHeight = 260;
  f.medirAvisos();
  assert.equal(f.desplazados.length, 2, 'y otra vez si crece');
  arriba = 900;
  f.columna.offsetHeight = 300;
  f.medirAvisos();
  assert.equal(f.desplazados.length, 2, 'pero no trae lo que ya estaba fuera de la vista, bajo la ventana');
  // Si no tapa nada, o el foco no está en la página (en el cuerpo o en el propio
  // aviso), no se mueve nada.
  const g = montaje();
  g.documento.activeElement = g.documento.body;
  g.documento.body.isConnected = true;
  g.servicio.guardadoFallido = () => true;
  g.efectos[1]();
  g.pinta();
  g.columna.offsetHeight = 200;
  g.medirAvisos();
  assert.equal(g.desplazados.length, 0);
  // Sin foco anterior, reintentar con éxito lo lleva al título.
  g.servicio.guardarYa = () => true;
  g.app.reintentarGuardado();
  assert.equal(g.focuses.length, 1);
});

// Al recargar (o al volver a una pestaña que el teléfono descartó), la entrada
// conserva su estado y la pestaña lo guardado: la primera navegación vuelve a
// la entrada en que se estaba.
const recargar = (almacen, estado, url) => {
  const f = montaje({ almacen });
  f.historia.state = estado;
  f.sale(1, 'imperative', estado);
  f.historia.state = { ...estado, navigationId: 1 };
  f.llega(1, url); f.pinta();
  return f;
};

test('al recargar, la pantalla vuelve a su sitio, guardado en la pestaña al dejar la página', () => {
  const almacen = pestana();
  const antes = montaje({ almacen });
  const manual = llegar(antes, 1, '/manual/participante');
  irse(antes, 4000);
  const f = recargar(almacen, manual, '/manual/participante?seccion=x');
  assert.deepEqual(f.scrolls.at(-1), [0, 4000]);
  assert.equal(f.historial.deVuelta, true, 'y el manual no salta a la sección de su dirección');
  assert.equal(f.historia.state.zvSitio, manual.zvSitio, 'con la misma clave, que la entrada es la misma');
});

test('y lo guardado sirve también para «atrás» desde la página recargada', () => {
  const almacen = pestana();
  const { f: antes, manual, ayuda } = delManualALaAyuda(almacen);
  irse(antes, 300);
  const f = recargar(almacen, ayuda, '/ayuda');
  assert.deepEqual(f.scrolls.at(-1), [0, 300]);
  llegar(f, 2, '/manual/participante', { atras: manual });
  assert.deepEqual(f.scrolls.at(-1), [0, 4000]);
});

test('una pestaña nueva, sin estado en su entrada, arranca arriba aunque la pestaña guarde sitios', () => {
  const almacen = pestana();
  const antes = montaje({ almacen });
  llegar(antes, 1, '/manual/participante');
  irse(antes, 4000);
  const f = recargar(almacen, null, '/manual/participante');
  assert.deepEqual(f.scrolls.at(-1), [0, 0]);
  assert.equal(f.historial.deVuelta, false);
});

test('se guarda también al dejar de verse, que el teléfono descarta la pestaña sin avisar', () => {
  const f = montaje();
  llegar(f, 1, '/ayuda');
  f.ventana.scrollY = 700;
  f.enElDocumento.get('visibilitychange')();
  assert.equal(f.almacen.getItem('zovilop.sitios'), null, 'no mientras se ve');
  f.documento.visibilityState = 'hidden';
  f.enElDocumento.get('visibilitychange')();
  assert.deepEqual(sitiosDe(f).map(([, y]) => y), [700]);
});

test('mientras se recoloca, el sitio que se guarda es el de destino, que quizá aún no existe', () => {
  const { f, manual } = delManualALaAyuda();
  llegar(f, 3, '/manual/participante', { atras: manual });
  // El manual aún no ha llegado: la página no da para más.
  irse(f, 0);
  assert.equal(new Map(sitiosDe(f)).get(manual.zvSitio), 4000);
  // Si quien mira toma el mando, el suyo es el que deja.
  f.oyentes.get('touchstart')();
  irse(f, 150);
  assert.equal(new Map(sitiosDe(f)).get(manual.zvSitio), 150);
});

test('lo guardado se revisa, y solo se guardan los cien últimos', () => {
  const almacen = pestana();
  almacen.setItem('zovilop.sitios', '{ esto no es JSON');
  assert.doesNotThrow(() => montaje({ almacen }), 'lo ilegible no rompe el arranque');
  almacen.setItem('zovilop.sitios', JSON.stringify([['buena', 640], ['mala', 'x'], 3, ['otra']]));
  assert.deepEqual(recargar(almacen, { navigationId: 4, zvSitio: 'buena' }, '/ayuda').scrolls.at(-1), [0, 640]);
  assert.deepEqual(recargar(almacen, { navigationId: 4, zvSitio: 'mala' }, '/ayuda').scrolls.at(-1), [0, 0]);
  const f = montaje();
  const primera = llegar(f, 1, '/ayuda');
  for (let id = 2; id <= 105; id++) { f.ventana.scrollY = id; llegar(f, id, '/ayuda'); }
  irse(f, 105);
  const guardados = sitiosDe(f);
  assert.equal(guardados.length, 100);
  assert.ok(!guardados.some(([clave]) => clave === primera.zvSitio), 'la primera ya no está');
  assert.equal(guardados.at(-1)[1], 105, 'y la última, la que se deja, sí');
});

// Y el retrato que viaja con cada sitio, que tampoco es de fiar: sin retrato,
// sin el campo o con otra forma, la pantalla se abre como nueva. Cada guarda,
// con su caso: sin él, quitarla no haría fallar nada.
test('el retrato guardado se revisa campo a campo', () => {
  const { delRetrato, esBusqueda, esTramo } = cargar('src/components/ui/historial.ts', () => ({ Injectable: () => c => c }));
  for (const retrato of [null, undefined, 'buscar', 7, true]) {
    assert.equal(delRetrato(retrato, 'busqueda', esBusqueda), undefined, `sin un retrato de verdad (${String(retrato)})`);
  }
  assert.equal(delRetrato({ busqueda: 'ana' }, 'busqueda', esBusqueda), 'ana', 'con él, lo suyo');
  assert.equal(delRetrato({ otra: 'ana' }, 'busqueda', esBusqueda), undefined, 'y sin el campo, nada');
  // Lo buscado: un texto, con su tope.
  assert.equal(delRetrato({ busqueda: 'a'.repeat(500) }, 'busqueda', esBusqueda), 'a'.repeat(500), 'una búsqueda de 500 caracteres vale');
  assert.equal(delRetrato({ busqueda: 'a'.repeat(501) }, 'busqueda', esBusqueda), undefined, 'y una de 501, no');
  assert.equal(delRetrato({ busqueda: 42 }, 'busqueda', esBusqueda), undefined, 'ni lo que no es texto');
  // El tramo: un entero seguro y positivo.
  assert.equal(delRetrato({ tramo: 3 }, 'tramo', esTramo), 3, 'un tramo de verdad');
  for (const malo of [0, -2, 1.5, '3', Number.MAX_SAFE_INTEGER + 1, NaN, Infinity, null]) {
    assert.equal(delRetrato({ tramo: malo }, 'tramo', esTramo), undefined, `un tramo ${String(malo)} no vale`);
  }
});

// Una pantalla que se retrata, como la portada con su duelo: guarda su
// `estado`, y al desmontarse deja de retratarse, como con el `DestroyRef` de
// Angular.
const retratada = (f, estado) => {
  const alDesmontar = [];
  const pantalla = { estado, desmontar: () => alDesmontar.splice(0).forEach(fn => fn()) };
  pantalla.recibido = f.historial.retratarse(() => pantalla.estado, { onDestroy: fn => alDesmontar.push(fn) });
  return pantalla;
};

test('la pantalla que se retrata vuelve como se dejó con «atrás» y «adelante»; por un enlace, nueva', () => {
  const f = montaje();
  const [portada, p1] = llegarCon(f, 1, '/', { monta: () => retratada(f, { elegida: null }) });
  assert.equal(p1.recibido, undefined, 'la primera vez no recibe nada');
  p1.estado = { elegida: 0 };
  const [metodologia] = llegarCon(f, 2, '/metodologia', { deja: p1 });
  const [, p2] = llegarCon(f, 3, '/', { atras: portada, monta: () => retratada(f, { elegida: null }) });
  assert.deepEqual(p2.recibido, { elegida: 0 }, '«atrás» le devuelve lo que dejó');
  // Se juega otra vez, y «adelante» y «atrás»: vuelve lo último.
  p2.estado = { elegida: 1 };
  llegarCon(f, 4, '/metodologia', { atras: metodologia, deja: p2 });
  const [, p3] = llegarCon(f, 5, '/', { atras: portada, monta: () => retratada(f, {}) });
  assert.deepEqual(p3.recibido, { elegida: 1 });
  // Un enlace estrena entrada, y la pantalla, nueva.
  llegarCon(f, 6, '/metodologia', { deja: p3 });
  const [, p4] = llegarCon(f, 7, '/', { monta: () => retratada(f, {}) });
  assert.equal(p4.recibido, undefined);
});

test('al recargar, la pantalla retratada vuelve como se dejó, con lo guardado en la pestaña', () => {
  const almacen = pestana();
  const antes = montaje({ almacen });
  const [portada, p] = llegarCon(antes, 1, '/', { monta: () => retratada(antes, {}) });
  p.estado = { elegida: 1, clic: 7 };
  irse(antes, 1381);
  // La recarga: otro montaje con el mismo almacén, en la misma entrada.
  const f = montaje({ almacen });
  f.historia.state = portada;
  f.sale(1, 'imperative', portada);
  const q = retratada(f, {});
  f.llega(1, '/'); f.pinta();
  assert.deepEqual(q.recibido, { elegida: 1, clic: 7 });
  assert.deepEqual(f.scrolls.at(-1), [0, 1381], 'y con su sitio');
});

test('desmontada, la pantalla deja de retratarse: la siguiente no se lleva su retrato', () => {
  const f = montaje();
  const [, p] = llegarCon(f, 1, '/', { monta: () => retratada(f, { elegida: 0 }) });
  llegarCon(f, 2, '/metodologia', { deja: p });
  irse(f, 0);
  assert.deepEqual(sitiosDe(f).map(g => g.length), [3, 2],
    'la portada se guarda con su retrato, y la metodología, sin él');
  // Si la nueva se retrata antes de desmontarse la vieja, la vieja no la borra.
  const [, a] = llegarCon(f, 3, '/', { monta: () => retratada(f, { cual: 'a' }) });
  f.sale(4);
  const z = retratada(f, { cual: 'z' });
  a.desmontar();
  f.historia.state = { navigationId: 4 };
  f.llega(4, '/'); f.pinta();
  irse(f, 0);
  assert.deepEqual(sitiosDe(f).at(-1)[2], z.estado);
});

test('la sección que se monta con la sala ya pintada también recibe su retrato, y una sola vez', () => {
  // Como las de Transparencia: la sala llega, y su sección se monta al
  // pintarse, terminada ya la navegación.
  const f = montaje();
  const [sala] = llegarCon(f, 1, '/auditoria');
  const primera = retratada(f, { consulta: 'Bravo' });
  assert.equal(primera.recibido, undefined, 'la primera vez no recibe nada');
  llegarCon(f, 2, '/comunicacion', { deja: primera });
  llegarCon(f, 3, '/auditoria', { atras: sala });
  const vuelta = retratada(f, {});
  assert.deepEqual(vuelta.recibido, { consulta: 'Bravo' }, '«atrás» se lo devuelve aunque se monte después de llegar');
  // Otra sección de la misma entrada (cambiar de pestaña sin navegar) ya no.
  vuelta.desmontar();
  assert.equal(retratada(f, {}).recibido, undefined, 'y la siguiente que se monte en la entrada, nada');
});

// La pantalla que vuelve a la altura en que se dejó tiene su título arriba,
// fuera de la vista: el foco va a lo primero que se ve, un título y, sin
// ninguno, lo demás. Lo clavado, que se ve a cualquier altura, no cuenta.
test('lejos del título, el foco va a lo primero que se ve, y no a lo clavado', () => {
  for (const [resto, quien] of [
    [[{ etiqueta: 'tr', top: 0, clavado: true }, { etiqueta: 'p', top: 200 }, { etiqueta: 'h2', top: 400 }], 'h2@400'],
    [[{ etiqueta: 'tr', top: 0, clavado: true }, { etiqueta: 'tr', top: -30 }, { etiqueta: 'tr', top: 60 }], 'tr@60']]) {
    const f = montaje({ aLaVista: { titulo: -500, resto } });
    f.va(1, '/auditoria'); f.pinta();
    assert.deepEqual(f.focuses, [{ preventScroll: true, quien }]);
    assert.equal(f.attributes.get(`${quien}:tabindex`), '-1', 'fuera del tabulador, como el título');
  }
  // Con la mitad del título a la vista, el título.
  const g = montaje({ aLaVista: { titulo: -15, resto: [{ etiqueta: 'h2', top: 300 }] } });
  g.va(1, '/auditoria'); g.pinta();
  assert.deepEqual(g.focuses.map(o => ({ ...o })), [{ preventScroll: true }]);
});

test('sin título, el foco va al contenido principal; ante un modal o sin contenido, no se mueve', () => {
  for (const [opciones, focos] of [[{ heading: false }, [true]], [{ modal: true }, []], [{ content: false }, []]]) {
    const f = montaje(opciones);
    yaEnPantalla(f);
    f.va(1, '/panel'); f.pinta();
    assert.equal(f.app.enTransicion(), false, JSON.stringify(opciones));
    assert.deepEqual(f.focuses.map((o) => o.preventScroll), focos, JSON.stringify(opciones));
  }
});

// El segundo clic de un doble clic llega con la pantalla ya cambiada por el
// primero, y solo vale en el mismo control (`noEncadenarClics`). Con una página
// fingida que apunta quién escucha, y `Object` por `MouseEvent`: sus sucesos
// son objetos corrientes.
test('el segundo clic de un doble clic no pulsa lo que trajo el primero, ni se lleva el foco', () => {
  const oyentes = {};
  const { noEncadenarClics, segundoClic } = cargar('src/components/ui/atajo.ts',
    { '@angular/core': angularFingido(), './foco': { ENFOCABLE: 'button' }, './preferencias': {} }, { navigator: {}, MouseEvent: Object });
  noEncadenarClics({ addEventListener: (tipo, f, antesQueNadie) => { assert.equal(antesQueNadie, true, tipo); oyentes[tipo] = f; } });
  // Aprieta y suelta en un control, o en ninguno, y dice qué se quedó sin
  // efecto: apretar, que mueve el foco, y pulsar.
  let ultimo;
  const pulsar = (control, detail) => ['mousedown', 'click'].filter((type) => {
    let parado = 0;
    ultimo = { type, detail, target: { closest: () => control }, preventDefault: () => { parado++; }, stopImmediatePropagation: () => { parado++; } };
    oyentes[type](ultimo);
    return parado === 2;
  }).join();
  const conDentro = (...suyos) => ({ contains: (e) => suyos.includes(e) });
  const rol = conDentro(), fase = conDentro(), campo = conDentro(), rotulo = { control: campo }, barra = conDentro(), sala = conDentro(fase);
  assert.equal(pulsar(rol, 1), '');
  assert.equal(pulsar(fase, 2), 'mousedown,click', 'en lo que ocupa el sitio del rol, no hace nada');
  assert.equal(pulsar(null, 3), 'mousedown,click', 'ni en un hueco, donde se llevaría el foco');
  assert.equal(pulsar(fase, 1), '', 'otro clic, sí');
  assert.equal(pulsar(fase, 2), '', 'y en el mismo control, los dos: mover el día se pulsa deprisa');
  assert.equal(pulsar(null, 1) + pulsar(null, 2), '', 'el que marca una palabra del texto, también');
  assert.equal(pulsar(rotulo, 1) + pulsar(campo, 2), '', 'y un rótulo es su campo');
  // Con el dedo, los dos toques llegan como primer clic, y el segundo es el que
  // baja enseguida donde se levantó el primero. Dice qué se quedó sin efecto.
  let hora = 0;
  const tocar = (control, x, fin = 'pointerup') => {
    for (const type of ['pointerdown', fin]) oyentes[type]?.({ timeStamp: hora += 80, clientX: x, clientY: 0, pointerType: 'touch',
      target: { closest: (que) => que === '[role="slider"]' && control !== barra ? null : control } });
  };
  const dosToques = (uno, otro, { pausa = 200, x = 0, fin, clic = true, cuenta = 1 } = {}) => {
    hora += 5000;
    tocar(uno, 0, fin); if (clic) pulsar(uno, 1);
    hora += pausa;
    tocar(otro, x); return pulsar(otro, cuenta);
  };
  assert.equal(dosToques(rol, fase), 'mousedown,click', 'el segundo toque, tampoco');
  assert.equal(dosToques(barra, fase, { clic: false }), 'mousedown,click', 'ni tras la barra que confirma, que se queda su clic');
  assert.equal(dosToques(rol, rol) + segundoClic(ultimo), 'true', 'en el mismo control, sí, y se sabe que es el segundo');
  assert.equal(dosToques(rol, fase, { pausa: 500 }) + dosToques(rol, fase, { x: 48 }), '', 'y uno más tarde, o en otro sitio');
  assert.equal(dosToques(rol, fase, { pausa: 500, cuenta: 2 }), '', 'aunque el aparato los cuente');
  assert.equal(dosToques(rol, fase, { fin: 'pointercancel', clic: false }) + dosToques(null, fase) + dosToques(sala, fase), '', 'y tras deslizar la página, o tras un toque que no dio en nada o dio en la sala');
  assert.equal(dosToques(rol, fase, { clic: false }) + dosToques(rol, rol, { clic: false }) + segundoClic(ultimo), 'false', 'y tras el que para la página que se desliza sola, que no llega a pulsar');
});

// Una errata en la barra lleva a la sala que se quería escribir. El módulo no
// importa nada: se carga tal cual.
const errata = await import('../../src/components/ui/errata.ts');
const conocidas = ['login', 'panel', 'panel-gestor', 'panel-anfitrion', 'votar', 'publicar', 'auditoria', 'espacio', 'espacios', 'mi-perfil'];

test('una letra de menos, de más, cambiada o dos cruzadas llevan a su sala', () => {
  for (const [escrita, sala] of [['votr', 'votar'], ['votarr', 'votar'], ['votsr', 'votar'], ['vtoar', 'votar'],
    ['publcar', 'publicar'], ['audtoria', 'auditoria'], ['mi-perfl', 'mi-perfil'], ['Votar/', 'votar']])
    assert.equal(errata.direccionParecida(escrita, conocidas), sala, escrita);
});

test('lo que se parece a dos, o a ninguna, no se adivina', () => {
  // «espacioz» queda a una letra de «espacio» y a otra de «espacios».
  for (const [escrita, sala] of [['espacioz', null], ['panel-gestr', 'panel-gestor'], ['pane-gestor', 'panel-gestor'],
    ['no-existe', null], ['xyz', null], ['', null]]) assert.equal(errata.direccionParecida(escrita, conocidas), sala, escrita);
});

test('un «%» que no escapa nada se lee como texto, y lo que se lee se queda', () => {
  for (const [rota, leida] of [
    ['/panel?x=%ZZ', '/panel?x=%25ZZ'],
    ['/%', '/%25'],
    ['/auditoria#%', '/auditoria#%25'],
    // Una letra cortada a medias al copiar el enlace: «ó» es %C3%B3.
    ['/manual/participante?buscar=votaci%C3%B', '/manual/participante?buscar=votaci%25C3%25B'],
    // La «é» de antes de la letra rota se queda.
    ['/x%C3%A9%E0', '/x%C3%A9%25E0'],
    ['/comunicacion#%F0%9F%98', '/comunicacion#%25F0%259F%2598']
  ]) {
    assert.equal(errata.sinEscapesRotos(rota), leida, rota);
    assert.doesNotThrow(() => decodeURIComponent(leida), rota);
  }
  // Lo que ya se leía no cambia.
  for (const bien of ['/manual/participante?buscar=votaci%C3%B3n', '/a%20b?c=d%26e#f%2Fg', '/panel', '/auditoria#referentes'])
    assert.equal(errata.sinEscapesRotos(bien), bien);
});

// La diferencia de largo ya pasa del tope, así que no se calcula la distancia,
// cuya tabla crece con el largo de lo escrito: con cien mil letras, la cuenta
// entera tarda casi un segundo, con la pestaña congelada, y descartarla no llega
// a un milisegundo. El plazo, holgado, solo caza que se calcule.
test('una dirección muy larga no se compara letra a letra con ninguna sala', () => {
  for (const larga of ['v'.repeat(1_000_000), 'votar' + 'x'.repeat(1_000_000), '/'.repeat(1_000_000) + 'votar']) {
    const desde = performance.now();
    const sugerida = errata.direccionParecida(larga, conocidas);
    const ms = performance.now() - desde;
    assert.equal(sugerida, larga.includes('/') ? 'votar' : null);
    assert.ok(ms < 1000, `${larga.length} letras se descartan sin compararlas (${ms.toFixed(1)} ms)`);
  }
  // Y lo que queda dentro del tope se sigue comparando: dos letras de más.
  assert.equal(errata.direccionParecida('votarxx', conocidas), 'votar');
  assert.equal(errata.direccionParecida('votarxxx', conocidas), null);
});

test('una palabra corta solo admite una errata', () => {
  assert.equal(errata.distancia('vtr', 'votar'), 2);
  assert.equal(errata.direccionParecida('vtr', conocidas), null);
  // Corta es la de cuatro letras o menos: con cuatro, una errata sí y dos no;
  // con cinco, dos.
  assert.equal(errata.direccionParecida('vota', conocidas), 'votar');
  assert.equal(errata.direccionParecida('vxtr', conocidas), null);
  assert.equal(errata.direccionParecida('vxtxr', conocidas), 'votar');
});

// Las salas de arriba aciertan aunque la distancia cuente de más: «vtoar»
// quedaría a dos de «votar», y dos caben en cinco letras. Aquí se mide la
// distancia misma, con cada sala y en cada posición, también la primera y la
// última, que dependen del borde de la tabla.
test('una sola edición, la que sea, queda a distancia uno', () => {
  for (const sala of conocidas) {
    assert.equal(errata.distancia(sala, sala), 0, sala);
    assert.equal(errata.distancia('', sala), sala.length, sala);
    assert.equal(errata.distancia(sala, ''), sala.length, sala);
    for (let i = 0; i <= sala.length; i++) {
      const puesta = sala.slice(0, i) + 'q' + sala.slice(i);
      assert.equal(errata.distancia(puesta, sala), 1, puesta);
      if (i === sala.length) continue;
      const quitada = sala.slice(0, i) + sala.slice(i + 1);
      const cambiada = sala.slice(0, i) + 'q' + sala.slice(i + 1);
      assert.equal(errata.distancia(quitada, sala), 1, quitada);
      assert.equal(errata.distancia(sala, quitada), 1, quitada);
      assert.equal(errata.distancia(cambiada, sala), 1, cambiada);
      if (i > 0 && sala[i] !== sala[i - 1]) {
        const cruzada = sala.slice(0, i - 1) + sala[i] + sala[i - 1] + sala.slice(i + 1);
        assert.equal(errata.distancia(cruzada, sala), 1, cruzada);
        assert.equal(errata.distancia(sala, cruzada), 1, cruzada);
      }
    }
  }
  // El cruce no es un comodín: solo es una edición el de dos letras vecinas
  // intercambiadas.
  for (const [a, b, d] of [['ab', 'cd', 2], ['abc', 'cab', 2], ['abc', 'bca', 2], ['ab', 'bc', 2], ['abcd', 'badc', 2]]) {
    assert.equal(errata.distancia(a, b), d, `${a} → ${b}`);
  }
});
