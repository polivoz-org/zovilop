// La sala de publicación: el borrador frente a lo firmado, la espera antes de
// firmar y la barra que confirma. Lo que se cuenta y se anuncia ha de ser lo
// que se firma, y ningún cambio se pierde ni se firma sin querer.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { angularFingido, cargar } from './arnes.mjs';
// Las señales de verdad: una derivada que no siga lo que lee se queda vieja,
// como en la aplicación.
import { signal } from '@angular/core';

// La cuenta del largo de la contribución (`cuentaDelLargo`), y lo que admite su
// campo (`loQueAdmite`), que se dice como en los campos cortos.
const corto = cargar('src/components/ui/largo-restante.component.ts', { '@angular/core': angularFingido() });
const largo = cargar('src/components/ui/cuenta-del-largo.component.ts', { '@angular/core': angularFingido(), './largo-restante.component': corto });
// Las dependencias visuales no intervienen en restaurar la contribución: se
// fingen vacías, y por su nombre (lo demás es un error, `cargar`). El ayudante
// del foco, en cambio, es el real, con el pintado que finge cada prueba.
const VACIOS = new Set(['@angular/common', '@angular/forms', '@angular/router', './ui/atajo',
  './ui/barra-confirmar.component', './ui/boton.directive', './ui/cartel.component', './ui/armazon', './ui/chapa.directive',
  './ui/copiar.component', './ui/dos-decimales.pipe', './ui/encabezado.component', './ui/ficha.directive', './ui/icono.component',
  './ui/pie.component', './ui/pistas', './ui/por-revisar.component', './ui/recuadro.component']);

function montaje(publications) {
  class PolivozService {}
  // Lo demás que la sala pide por `inject`: clases vacías, basta su identidad.
  class ElementRef {}
  class Injector {}
  // Lo que la sala y sus piezas sueltan al destruirse (`destruir`, abajo).
  class DestroyRef {}
  const alDestruir = [];
  const enfocados = [];
  // Reloj falso que se mueve a mano. Se anotan las lecturas: también se
  // comprueba su orden.
  const reloj = { ahora: 1_700_000_000_000, apertura: null, lecturas: [] };
  // La fase, a mano, y los efectos de la sala, que se guardan para dispararlos
  // cuando la prueba cambia lo que leen. La fase es una señal, como en el
  // servicio: lo que la sala derive de ella la sigue.
  const faseActual = signal('Publicación');
  const fase = { get valor() { return faseActual(); }, set valor(v) { faseActual.set(v); } };
  const efectos = [];
  // El aviso de guardado fallido congela el deshacer: el botón de reintentar
  // está fuera de la barra.
  const signalDeFallo = signal(false);
  // El borrador de quien mira, que el servicio guarda junto: lo escrito y la
  // firma.
  const borrador = { contenido: 'Edición sin firmar', firma: 'Firma editada' };
  const servicio = {
    contribuciones: () => publications,
    // La propia vigente, como la da el servicio (`miContribucion`): la suya,
    // sin retirar.
    miContribucion: () => publications.find(p => p.propia && !p.retirada) ?? null,
    borradorPropio: () => borrador.contenido === null && borrador.firma === null ? null : { de: 'Ana', comicio: '1', ...borrador },
    guardarBorradorPropio: (contenido, firma) => Object.assign(borrador, { contenido, firma }),
    descartarBorradorPropio: () => Object.assign(borrador, { contenido: null, firma: null }),
    miNombre: () => 'Ana',
    config: () => ({ maxCaracteres: 500 }),
    momentoDelHito: (hito) => ({ finPublicacion: '23/09/2026 a las 12:00', finVotacion: '30/09/2026 a las 12:00' })[hito],
    fase: faseActual,
    // Fuera de la Publicación no se puede firmar, y la sala no abre reloj.
    abrirSalaDeFirma: () => {
      reloj.lecturas.push('abrir');
      if (fase.valor !== 'Publicación') return null;
      if (reloj.apertura === null) reloj.apertura = reloj.ahora;
      return reloj.apertura;
    },
    // La cuenta real la comprueba `reglas`; aquí depende del reloj que se pasa,
    // para ver si el latido la pone en hora.
    esperaDeFirmaRestanteMs: (ahora) =>
      reloj.apertura === null ? 300_000 : Math.max(0, 300_000 - (ahora - reloj.apertura)),
    // Para `sinTiempo()`: si hay reloj en marcha y si la fase da para otro (una
    // señal, como en el servicio). Aquí da, salvo que la prueba diga otra
    // cosa; lo demás lo miran `reglas` y `cerrojos`.
    salaDeFirmaAbiertaEn: () => reloj.apertura,
    cabeUnaFirma: signal(true),
    cerrarSalaDeFirma: () => { reloj.lecturas.push('cerrar'); },
    guardadoFallido: signalDeFallo
  };
  // El árbol de la sala, reducido a lo único que se le pregunta: a quién
  // enfocar.
  const elemento = { nativeElement: { contains: () => false, querySelector: (selector) => ({ focus: () => enfocados.push(selector), matches: () => true }) } };
  const timers = new Map();
  const latidos = new Map();
  let timerId = 0;
  const tick = delay => {
    for (const [id, timer] of [...timers]) {
      if (timer.delay === delay) { timers.delete(id); timer.callback(); }
    }
  };
  // Un latido no se borra al dispararse: esta prueba mira que alguien lo apague.
  const latir = (veces = 1) => {
    for (let i = 0; i < veces; i++) for (const latido of [...latidos.values()]) latido();
  };
  const angular = angularFingido({
    effect: fn => { efectos.push(fn); },
    // Sin pintado, «después del siguiente repintado» es ahora.
    afterNextRender: (fn) => fn(),
    ElementRef, Injector, DestroyRef,
    inject: token => token === PolivozService ? servicio
      : token === ElementRef ? elemento
      : token === DestroyRef ? { onDestroy: fn => { alDestruir.push(fn); } } : {}
  });
  // El reloj y los temporizadores falsos, los mismos para la sala y para la
  // pieza de su espera (`ui/espera.ts`), que lleva el latido.
  const globales = {
    Date: { now: () => { reloj.lecturas.push('reloj'); return reloj.ahora; } },
    HTMLElement: class {},
    document: { activeElement: null },
    setTimeout: (callback, delay) => { const id = timerId++; timers.set(id, { callback, delay }); return id; },
    clearTimeout: id => timers.delete(id),
    setInterval: (callback) => { const id = timerId++; latidos.set(id, callback); return id; },
    clearInterval: id => latidos.delete(id)
  };
  const { PublicacionComponent } = cargar('src/components/publicacion.component.ts', name => {
    if (name === '@angular/core') return angular;
    if (name === '../services/polivoz.service') return { PolivozService };
    // El foco de verdad, con el mismo Angular: `enfocador` toma el elemento
    // de la sala.
    if (name === './ui/foco') return cargar('src/components/ui/foco.ts',
      n => n === './vista' ? cargar('src/components/ui/vista.ts', () => angular) : angular);
    if (name === './ui/cuenta-del-largo.component') return largo;
    if (name === './ui/espera') return cargar('src/components/ui/espera.ts', { '@angular/core': angular }, globales);
    // La tarjeta de activación no se pinta: su retención, muda.
    if (name === './ui/activar-cuenta.component') return { trasActivarse: () => Object.assign(signal(false), { encender() {} }) };
    if (VACIOS.has(name)) return {};
  }, globales);
  const component = new PublicacionComponent();
  Object.assign(component, {
    firmada: true,
    texto: borrador.contenido, firma: borrador.firma,
    resultado: { tipo: 'error', texto: 'Error anterior' }
  });
  component.confirmando.set('firmar');
  // Salir de la sala, como Angular: su `ngOnDestroy` y lo que sus piezas
  // dejaron dicho.
  const destruir = () => { component.ngOnDestroy(); for (const fn of alDestruir.splice(0)) fn(); };
  return { component, servicio, borrador, timers, tick, latidos, latir, reloj, enfocados, fallo: signalDeFallo, fase, efectos, destruir };
}

const FIRMADA = Object.freeze({ id: 'propia', texto: 'La contribución firmada', firmante: 'Ana', propia: true });

test('descartar recupera la contribución firmada sin modificarla ni enviarla', () => {
  const { component: c, servicio } = montaje([FIRMADA]);
  c.volverALaFirmada();
  assert.equal(c.texto, FIRMADA.texto);
  assert.equal(c.firma, FIRMADA.firmante);
  assert.equal(c.hayCambios(), false);
  assert.equal(c.firmada, true);
  assert.equal(servicio.miContribucion(), FIRMADA);
  assert.equal(servicio.borradorPropio(), null);
  assert.equal(c.resultado, null);
  assert.equal(c.confirmando(), null);
});
test('un blanco de más no es un cambio sin firmar: se compara lo que se firmaría', () => {
  const { component: c } = montaje([FIRMADA]);
  // El texto se firma en una línea y la firma, sin los blancos de los extremos;
  // lo que sí cambia lo firmado sigue siendo un cambio.
  for (const [cambia, texto, firma] of [
    [false, 'La contribución firmada ', 'Ana'], [false, 'La contribución firmada\n', 'Ana'], [false, '  La contribución  firmada', 'Ana'],
    [false, 'La contribución firmada', 'Ana '], [false, 'La contribución firmada', ' Ana\n'],
    [true, 'La contribución firmada, y más', 'Ana'], [true, 'la contribución firmada', 'Ana'],
    [true, 'La contribución firmada', 'Ana Ruiz'], [true, 'La contribución firmada', 'ana']
  ]) {
    Object.assign(c, { texto, firma });
    assert.equal(c.hayCambios(), cambia, `${JSON.stringify(texto)}, firmado por ${JSON.stringify(firma)}`);
  }
});
for (const publications of [
  [],
  [{ id: 'propia', texto: 'Ajena', firmante: 'Otra persona', propia: false }],
  [{ id: 'propia', texto: 'Retirada', firmante: 'Ana', propia: true, retirada: true }]
]) {
  test('sin contribución propia vigente conserva el borrador: ' + JSON.stringify(publications), () => {
    const { component: c, borrador } = montaje(publications);
    c.volverALaFirmada();
    assert.equal(c.texto, 'Edición sin firmar');
    assert.equal(c.firma, 'Firma editada');
    assert.equal(borrador.contenido, c.texto);
    assert.equal(borrador.firma, c.firma);
  });
}
// Hasta que la lista se congela, el servicio sirve la propia sin número: el
// provisional cambia con cada firma ajena, y dejaría escoger el suyo a quien
// firmara el último. La sala la reconoce por ser la suya, y la retira sin
// nombrarla.
test('sin número servido, la sala descarta los cambios y retira la propia sin nombrarla', () => {
  const { component: c, servicio } = montaje([Object.freeze({ ...FIRMADA, id: '' })]);
  c.volverALaFirmada();
  assert.equal(c.texto, FIRMADA.texto);
  assert.equal(c.hayCambios(), false);
  const pedidas = [];
  servicio.retirar = (...args) => { pedidas.push(args); return 'ok'; };
  c.retirar();
  assert.deepEqual(pedidas, [[]], 'se pide retirar la propia, sin argumento');
  assert.equal(c.firmada, false);
  assert.equal(c.texto, '');
});
test('no descarta una contribución que aún no se ha firmado', () => {
  const { component: c, borrador } = montaje([{ id: 'propia', texto: 'Original', propia: true }]);
  c.firmada = false;
  c.volverALaFirmada();
  assert.equal(c.texto, borrador.contenido);
  assert.equal(c.firma, borrador.firma);
});

test('los reinicios rápidos conservan una sola animación y su duración completa', () => {
  const { component: c, timers, tick } = montaje([]);
  c.animar();
  assert.equal(c.animando(), true);
  c.animar();
  c.animar();
  assert.equal(c.animando(), false);
  assert.equal(timers.size, 1);
  tick(50);
  assert.equal(c.animando(), true);
  assert.equal(timers.size, 1);
  tick(500);
  assert.equal(c.animando(), false);
  assert.equal(timers.size, 0);
});
for (const restart of [false, true]) {
  test('salir de la sala cancela todos los temporizadores; reinicio: ' + restart, () => {
    const { component: c, timers, tick, destruir } = montaje([]);
    c.animar();
    if (restart) c.animar();
    destruir();
    assert.equal(timers.size, 0);
    tick(50);
    tick(500);
    assert.equal(c.animando(), false);
  });
}
test('un error cancela una confirmación visual pendiente', () => {
  const { component: c, timers } = montaje([]);
  c.animar();
  c.animar();
  c.mostrarError('No se pudo guardar');
  assert.equal(c.animando(), false);
  assert.equal(timers.size, 0);
  assert.equal(c.resultado.tipo, 'error');
  assert.equal(c.resultado.texto, 'No se pudo guardar');
});

// ---------------------------------------------------------------------------
// Una sala recién montada, sin nada firmado y con `ngOnInit` decidiendo lo
// demás; `montaje` la entrega en mitad de una edición.
function montada(publications, fase = 'Publicación') {
  const f = montaje(publications);
  f.fase.valor = fase;
  Object.assign(f.component, { firmada: false, texto: '', firma: '' });
  // Sin barra abierta, como al entrar (`montaje` abre una para probar que se
  // cierra).
  f.component.confirmando.set(null);
  f.component.ngOnInit();
  return f;
}

// La espera de la firma en la sala: el reloj arranca en orden, late mientras
// hace falta y se apaga al salir. La cuenta la comprueba `reglas`; que el
// servicio cierre la puerta, `reposo`.
test('la sala se abre antes de poner el reloj en hora, no al revés', () => {
  const { component: c, reloj } = montada([]);
  // Al revés, la primera lectura usaría un reloj anterior a la apertura y la
  // cuenta empezaría por encima de la espera.
  assert.ok(reloj.lecturas.join(',').endsWith('abrir,reloj'),
    `se abre y luego se mira la hora, en ese orden: ${reloj.lecturas.join(',')}`);
  assert.equal(c.esperando(), true);
});

test('el latido pone el reloj en hora mientras corre la espera, y cumplida, deja de contar', () => {
  const { component: c, reloj, latir } = montada([]);
  assert.equal(c.restanteMs(), 300_000);
  reloj.ahora += 12_000;
  // Sin latido, la cuenta se quedaría congelada: una señal que nadie escribe no
  // se vuelve a leer.
  latir();
  assert.equal(c.restanteMs(), 288_000);
  assert.equal(c.textoEspera(), 'Espera 4 minutos y 48 segundos para firmar');
  reloj.ahora += 288_000;
  latir();
  assert.equal(c.esperando(), false);
  assert.equal(c.textoEspera(), '');
  // Después no vuelve a mirar la hora: cinco veces por segundo recalcularía
  // todo lo que depende del reloj.
  const antes = reloj.lecturas.filter(l => l === 'reloj').length;
  latir(10);
  assert.equal(reloj.lecturas.filter(l => l === 'reloj').length, antes);
});

// Sala abierta antes de la Publicación: al abrirse la fase, su efecto la abre
// como al entrar y pone la cuenta en hora.
test('al abrirse la Publicación con la sala delante, el reloj arranca una vez', () => {
  const { component: c, reloj, fase, efectos } = montada([], 'Verificación');
  efectos.forEach(e => e());
  assert.equal(reloj.apertura, null, 'antes de la Publicación no hay reloj');

  fase.valor = 'Publicación';
  reloj.ahora += 5_000;
  const alAbrirse = reloj.lecturas.length;
  efectos.forEach(e => e());
  assert.equal(reloj.apertura, reloj.ahora, 'al abrirse la fase, la sala arranca su reloj');
  assert.equal(c.restanteMs(), 300_000, 'y la cuenta se pone en hora con él, entera');
  // En el orden de la entrada: al revés, la cuenta empezaría por encima de la
  // espera.
  assert.equal(reloj.lecturas.slice(alAbrirse).join(','), 'abrir,reloj', 'se abre y luego se mira la hora, en ese orden');

  // Otra pasada del efecto no lo reinicia: la sala ya está abierta. Lo dice lo
  // que hace la sala, no la apertura que guarda el doble, que nunca cambia una
  // ya puesta: ni la cierra, ni la abre después de mirar la hora.
  reloj.ahora += 60_000;
  const otraPasada = reloj.lecturas.length;
  efectos.forEach(e => e());
  assert.equal(reloj.apertura, reloj.ahora - 60_000);
  assert.equal(reloj.lecturas.slice(otraPasada).join(','), 'abrir,reloj', 'y otra pasada, en el mismo orden y sin cerrarla');
});

test('al activarse la cuenta en la sala, también se abre antes de poner el reloj en hora', () => {
  const { component: c, reloj } = montada([]);
  const desde = reloj.lecturas.length;
  c.alVerificarse();
  assert.equal(reloj.lecturas.slice(desde).join(','), 'abrir,reloj', 'se abre y luego se mira la hora, en ese orden');
});

test('salir de la sala apaga el latido y avisa al servicio, para que la vuelta sea una entrada', () => {
  const { latidos, reloj, destruir } = montada([]);
  assert.equal(latidos.size, 1);
  destruir();
  assert.equal(latidos.size, 0);
  assert.ok(reloj.lecturas.includes('cerrar'));
});

// Si a la fase no le caben los cinco minutos, el reloj no arranca y la sala lo
// dice en vez de «Ya puedes firmar». Con el reloj ya en marcha no avisa: quien
// esperó conserva su firma. Se prueban las dos condiciones.
test('sin sitio para la espera, la sala lo dice en vez de prometer una firma', () => {
  const sinSitio = montada([]);
  sinSitio.servicio.cabeUnaFirma.set(false);
  sinSitio.servicio.salaDeFirmaAbiertaEn = () => null;
  assert.equal(sinSitio.component.sinTiempo(), true);
  assert.match(sinSitio.component.anuncioEspera(), /^La sala ya no admite firmas/);
  assert.doesNotMatch(sinSitio.component.anuncioEspera(), /Ya puedes/);
  // Y describe el botón apagado, aunque no corra ninguna espera.
  sinSitio.reloj.ahora += 300_000;
  sinSitio.latir();
  assert.equal(sinSitio.component.esperando(), false);
  assert.equal(sinSitio.component.descripcionDelActo(), 'anuncio-de-la-espera');

  // Con reloj en marcha, la sala calla.
  const enMarcha = montada([]);
  enMarcha.servicio.cabeUnaFirma.set(false);
  enMarcha.servicio.salaDeFirmaAbiertaEn = () => enMarcha.reloj.ahora;
  assert.equal(enMarcha.component.sinTiempo(), false);
  assert.match(enMarcha.component.anuncioEspera(), /aún no puedes firmar/);

  // Con la contribución firmada, lo mismo dice su acuse, también si el día de
  // la DEMO se mueve con él a la vista y la espera vuelve a caber.
  const abierta = signal(null), { component: c, servicio } = montaje([FIRMADA]);
  Object.assign(servicio, { cabeUnaFirma: () => false, salaDeFirmaAbiertaEn: abierta });
  c.ngOnInit();
  assert.match(c.textoDelAcuse(), /Ya no cabe otra firma .* solo puedes retirarla/);
  abierta.set(0);
  assert.match(c.textoDelAcuse(), /Puedes editarla o retirarla/);
});

test('el renglón dice el verbo del botón, firmar, y el anuncio, qué se firma', () => {
  const sinFirmar = montada([]);
  assert.equal(sinFirmar.component.firmada, false);
  assert.match(sinFirmar.component.textoEspera(), /para firmar$/);
  assert.match(sinFirmar.component.anuncioEspera(), /aún no puedes firmar tu contribución\.$/);

  const firmada = montada([FIRMADA]);
  assert.equal(firmada.component.firmada, true);
  // Su botón es «Firmar públicamente los cambios»: el renglón dice su verbo, que
  // cabe en uno.
  assert.match(firmada.component.textoEspera(), /para firmar$/);
  assert.match(firmada.component.anuncioEspera(), /aún no puedes firmar los cambios\.$/);
  // Cumplida la espera, la región viva dice lo que ya se puede hacer, con las
  // palabras del botón; con algo por revisar (el borrador lleva otra firma),
  // solo que se cumplió: lo que falta lo dice el pie del botón.
  firmada.reloj.ahora += 300_000;
  firmada.latir();
  assert.equal(firmada.component.anuncioEspera(), 'Se cumplieron los cinco minutos de espera.');
  firmada.component.firma = 'Ana';
  assert.equal(firmada.component.anuncioEspera(), 'Ya puedes firmar los cambios.');
});

// ---------------------------------------------------------------------------
// Cerrar una barra: pulsar fuera cierra, pulsar dentro no (ni en la cuenta ni en
// el atajo que lleva debajo), ni en los avisos de abajo, y Escape cierra y
// devuelve el foco al botón del acto (firmar o retirar). Lo decide un `closest`;
// `firma` lo repite con ratón y teclado.
const suceso = (dentroDe, gesto = { type: 'pointerdown', pointerType: 'mouse' }) => ({ ...gesto, target: { closest: (selector) => (selector.split(', ').includes(dentroDe) ? {} : null) } });

test('pulsar fuera de la barra la cierra sin mover el foco, y pulsar sobre ella, no la cierra', () => {
  const { component: c, enfocados } = montada([]);
  c.confirmando.set('firmar');
  c.alPulsarFuera(suceso('[data-confirmar]'));
  assert.equal(c.confirmando(), 'firmar');
  // Arrastrar la barra de desplazamiento, que da el suceso en `<html>`, es
  // releer.
  c.alPulsarFuera({ ...suceso(), target: { matches: (selector) => selector === 'html', closest: () => null } });
  assert.equal(c.confirmando(), 'firmar', 'ni arrastrar la barra de desplazamiento');
  c.alPulsarFuera(suceso());
  assert.equal(c.confirmando(), null);
  assert.deepEqual(enfocados, [], 'quien pulsa fuera ya está mirando otra cosa');
  c.alPulsarEscape();
  c.alPulsarFuera(suceso());
  assert.deepEqual(enfocados, [], 'y sin ninguna barra abierta no se enfoca nada');
});

test('con el dedo, la barra se cierra al levantarlo y no al apoyarlo: deslizar la página para releer no la cierra', () => {
  const { component: c } = montada([]);
  c.confirmando.set('firmar');
  c.alPulsarFuera(suceso(undefined, { type: 'pointerdown', pointerType: 'touch' }));
  assert.equal(c.confirmando(), 'firmar');
  c.alPulsarFuera(suceso(undefined, { type: 'pointerup', pointerType: 'touch' }));
  assert.equal(c.confirmando(), null);
});

test('Escape cierra y devuelve el foco al botón del acto que estaba abierto', () => {
  for (const [acto, publicaciones] of [['firmar', []], ['retirar', [FIRMADA]]]) {
    const { component: c, enfocados } = montada(publicaciones);
    c.confirmando.set(acto);
    c.alPulsarEscape();
    assert.equal(c.confirmando(), null, acto);
    assert.deepEqual(enfocados, [`[data-acto="${acto}"]`]);
  }
});

// El aviso dura hasta que se guarda, y puede venir de otra pantalla: pulsarlo no
// se lleva la barra, y los dos gestos que la cierran siguen valiendo.
test('con el aviso del guardado fallido puesto, solo pulsarlo a él deja la barra abierta', () => {
  const { component: c, fallo } = montada([]);
  fallo.set(true);
  c.confirmando.set('firmar');
  c.alPulsarFuera(suceso('[data-avisos-abajo]'));
  assert.equal(c.confirmando(), 'firmar');
  for (const gesto of [() => c.alPulsarFuera(suceso()), () => c.alPulsarEscape()]) {
    c.confirmando.set('firmar');
    gesto();
    assert.equal(c.confirmando(), null);
  }
});

// La firma escrita deprisa: a medias no se dice nada; si solo fallan
// mayúsculas, tildes o blancos, se dice; con otra letra, no es suya. Lo decide
// la vara del servicio, así que sala y servicio no discrepan. Una tilde suelta
// junto a un blanco se quita antes de juntar los blancos.
test('el mismo nombre escrito de otra manera se dice aparte, con la vara del servicio', () => {
  const { component, servicio } = montaje([]);
  servicio.miNombre = () => 'Juan Bonito Bueno';
  const dice = (escrita) => { component.firma = escrita; return component.firmaErronea(); };
  const tilde = String.fromCodePoint(0x301);
  assert.equal(dice('Juan Bonito Bueno'), '', 'la suya, tal cual');
  assert.equal(dice('Juan Bon'), '', 'a medio escribir va camino de valer');
  assert.equal(dice('   '), '', 'en blanco no se le dice nada aún');
  for (const deprisa of ['juan bonito bueno', 'Juan  Bonito Bueno', 'JUAN  BONITO BUENO', 'Juán Bonitó Bueno',
    `Juan Bonito ${tilde} Bueno`, ` juan bonito bueno ${tilde}`]) {
    assert.equal(dice(deprisa), 'Cambian las mayúsculas, las tildes o los espacios. Escríbela tal cual:', JSON.stringify(deprisa));
  }
  for (const otra of ['Juan Bonita Bueno', 'Juan Bueno', 'Ana']) {
    assert.equal(dice(otra), 'La firma ha de coincidir exactamente con tu nombre completo:', otra);
  }
});

// Lo pegado de otro sitio puede traer la tilde suelta: se ve igual que el
// nombre y el servicio la da por suya (`esSuFirma`), así que la sala no le pone
// reparo ni apaga el botón.
test('la firma escrita con la tilde suelta es la suya, entera y a medias', () => {
  const { component: c, servicio } = montaje([]);
  servicio.miNombre = () => 'Lucía Méndez';
  c.texto = 'Una reflexión de más de diez caracteres';
  c.firma = 'Luci\u0301a Me\u0301ndez';
  assert.equal(c.firmaErronea(), '');
  assert.equal(c.esValida(), true);
  for (const aMedias of ['Luci\u0301a Me', 'Lucía Me', 'Lucía Mé']) {
    c.firma = aMedias;
    assert.equal(c.firmaErronea(), '', `a medio escribir va camino de valer, también antes de su tilde: ${JSON.stringify(aMedias)}`);
  }
});

// El contador, el tope y el mínimo cuentan lo que se firmará: el texto en una
// línea, como lo mide el servicio (`textoAlFirmar`). Los saltos de línea no lo
// pasan del tope, ni los blancos de los extremos; y diez espacios entre dos
// letras no hacen una reflexión.
test('lo que se cuenta es lo que se firmará, en una línea', () => {
  const { component: c } = montaje([]);
  c.firma = 'Ana';
  c.texto = 'a'.repeat(245) + '\n'.repeat(20) + 'b'.repeat(245);
  assert.equal(c.extension(), 491, 'veinte saltos de línea se firman como un espacio');
  assert.equal(c.esValida(), true);
  c.texto = '\n  ' + 'x'.repeat(500) + '  \n';
  assert.equal(c.extension(), 500, 'los blancos de los extremos no se firman');
  assert.equal(c.esValida(), true);
  c.texto = 'x'.repeat(501);
  assert.equal(c.esValida(), false, 'y lo que pasa del tope no se firma');
  c.texto = 'a' + ' '.repeat(10) + 'b';
  assert.equal(c.extension(), 3, '«a», diez espacios y «b» se firman «a b»');
  assert.equal(c.esValida(), false);
});

// La cuenta de la contribución, del mensaje y del aviso de la casa
// (`cuentaDelLargo`): lo que queda, en su último décimo con el tono del aviso
// (`alFinalDelLargo`), y pasado el tope, en cero, con lo que sobra dicho aparte
// (`loQueSobra`). Las cifras, con punto de millares.
test('la cuenta del largo dice lo que queda, avisa en el último décimo y, pasado el tope, dice lo que sobra', () => {
  assert.equal(largo.cuentaDelLargo(120, 500), 'Quedan 380 de 500');
  assert.equal(largo.cuentaDelLargo(499, 500), 'Queda 1 de 500', 'con uno, en singular');
  assert.equal(largo.cuentaDelLargo(500, 500), 'Quedan 0 de 500', 'en el tope, no queda nada');
  assert.equal(largo.cuentaDelLargo(503, 500), 'Quedan 0 de 500', 'ni pasado el tope');
  assert.equal(largo.cuentaDelLargo(0, 12000), 'Quedan 12.000 de 12.000', 'con las cifras en millares');
  assert.equal(largo.alFinalDelLargo(449, 500), false, 'lejos del tope, sin el tono del aviso');
  assert.equal(largo.alFinalDelLargo(450, 500), true, 'y en su último décimo, con él');
  // Con el tope de los comicios ceñidos de la DEMO, 400, el décimo son 40.
  assert.equal(largo.alFinalDelLargo(359, 400), false);
  assert.equal(largo.alFinalDelLargo(360, 400), true);
  assert.equal(largo.loQueSobra(500, 500, 'Acorta'), '', 'en el tope, nada sobra');
  assert.equal(largo.loQueSobra(501, 500, 'Acórtalo'), 'Acórtalo: sobra 1 carácter.');
  assert.equal(largo.loQueSobra(13500, 2000, 'Acorta'), 'Acorta: sobran 11.500 caracteres.');
  // Lo que admite, para la descripción del campo, que no cambia al escribir.
  assert.equal(corto.loQueAdmite(500, 11), 'Entre 11 y 500 caracteres.');
  assert.equal(corto.loQueAdmite(12000), 'Hasta 12.000 caracteres.');
});
