// La pantalla de acceso, sin navegador: adónde lleva cada rol y cada fase, y
// qué dice cuando una entrada, un alta o un reinicio no salen. Un rechazo sin
// su motivo deja a quien llega sin saber qué corregir.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { angularFingido, cargar } from './arnes.mjs';
// La cuenta de la DEMO, la de verdad, como la reexporta el servicio.
import { CUENTA_DEMO, esRol } from '../../src/services/tipos.ts';

// Lo que solo va en los `imports` del decorador, o no se pisa en estas pruebas,
// se finge vacío, y por su nombre: lo demás es un error.
const VACIOS = new Set(['@angular/common', './ui/boton.directive', './ui/otra-vez.directive', './ui/pie.component', './ui/icono.component', './ui/fases.component',
  './ui/recuadro.component', './ui/largo.directive', './ui/largo-restante.component',
  './ui/descarga']);
// `direccion`, lo que trae la dirección (`?rol=…&fase=…`); `retrato`, lo que
// devuelve el historial al volver a la entrada. Lo que el acceso deja para
// después de pintar se apunta, y lo ejecuta `pintar`.
function montaje(delServicio = {}, destino = {}, { direccion = {}, retrato } = {}) {
  class Router {}
  class ActivatedRoute {}
  const despues = [];
  class DestinoTrasEntrar {}
  class PolivozService { static ESPACIO_BASE = 'casa'; }
  // El acceso se retrata en el historial (`ui/historial.ts`). Sin `retrato`, no
  // vuelve de ningún sitio, y llega como una visita nueva.
  class Historial {}
  class DestroyRef {}
  // Las recargas que pide, con su ruta: reiniciar y seguir una sesión recargan.
  class Recarga {}
  // El Inicio de quien entra lo da el armazón (`Armazon.inicio`), con la sesión
  // que se acaba de abrir: el de quien participa tras el alta, y si no, el del
  // Técnico.
  class Armazon {}
  let participa = false;
  const recargas = [];
  const rutas = [];
  const servicio = {
    accesoParticipante: () => 'crear',
    crearCuenta: () => 'clave',
    entrarConRol: () => false,
    comicioEnFase: () => 'casa',
    // El comicio de la fase elegida es de una casa, la que da el alta.
    casaDelComicio: () => 'casa',
    // La casa no admite altas ni tiene ningún Registro convocado.
    casaEnRegistro: () => false,
    proximoRegistro: () => null,
    // Hay un Técnico en el servicio; la Dirección, siempre.
    hayRolDelServicio: () => true,
    // La cuenta de la DEMO no es del servicio, y le quedan duelos por juzgar.
    participanteDelServicio: () => false,
    leQuedanDuelos: () => true,
    ...delServicio
  };
  // El alta que sale bien abre la sesión de quien participa.
  const registrar = servicio.crearCuenta;
  servicio.crearCuenta = (...argumentos) => { const r = registrar(...argumentos); participa = r === 'ok'; return r; };
  const { AccesoComponent } = cargar('src/components/acceso.component.ts', name => {
    if (name === '@angular/core') return angularFingido({
      DestroyRef,
      afterNextRender: (despuesDePintar) => despues.push(despuesDePintar),
      inject: token => token === Router
        ? { navigate: ruta => rutas.push(ruta[0]), navigateByUrl: ruta => rutas.push(ruta) }
        : token === ActivatedRoute ? { snapshot: { queryParamMap: new Map(Object.entries(direccion)) } }
        : token === DestinoTrasEntrar ? { tomar: porDefecto => porDefecto, apuntar() {}, olvidar() {}, roles: () => null, nombre: () => null, ...destino }
        : token === Historial ? { retratarse: () => retrato }
        : token === DestroyRef ? { onDestroy() {} }
        : token === Recarga ? { deCero: (ruta) => recargas.push(ruta ?? 'aquí') }
        : token === Armazon ? { inicio: () => participa ? '/panel' : '/panel-tecnico' }
        : servicio
    });
    if (name === './ui/historial') return { Historial, delRetrato: () => undefined, esBusqueda: (v) => typeof v === 'string' };
    if (name === './ui/recarga') return { Recarga };
    // El segundo clic de un doble clic, por su cuenta de clics.
    if (name === './ui/atajo') return { componiendo: () => false, segundoClic: (evento) => evento?.detail > 1 };
    if (name === './ui/armazon') return { Armazon };
    // El foco, tras pintar el error: aquí no hay nada pintado.
    if (name === './ui/foco') return { enfocador: () => () => {} };
    if (name === '@angular/router') return { Router, ActivatedRoute };
    // El color de la barra del navegador, al pintar la puerta: aquí no hay
    // barra.
    if (name === './ui/preferencias') return { pintarBarraDelNavegador() {} };
    if (name === '../services/polivoz.service') return { PolivozService, CUENTA_DEMO, esRol };
    if (name === './ui/destino') return { DestinoTrasEntrar };
    if (VACIOS.has(name)) return {};
  }, { document: { documentElement: { dataset: {} } } });
  return { acceso: new AccesoComponent(), rutas, recargas, pintar: () => despues.splice(0).forEach((f) => f()) };
}

// Reiniciar y seguir una sesión sustituyen lo guardado en el servicio, que dice
// si pudo; recargar, para arrancar con ello, es de la pantalla.
test('reiniciar recarga si el servicio borró la sesión; si no, lo dice y cuenta cada fallo', () => {
  let puede = false;
  const { acceso, recargas } = montaje({ reiniciarDemo: () => puede });
  acceso.reiniciar();
  acceso.reiniciar();
  assert.deepEqual(recargas, [], 'sin borrar la sesión no recarga');
  assert.equal(acceso.reinicioFallido(), true);
  assert.equal(acceso.fallosDeReinicio(), 2, 'y cada fallo rehace el aviso');
  acceso.cancelarReinicio();
  assert.equal(acceso.reinicioFallido(), false, 'desistir retira el aviso');
  puede = true;
  acceso.reiniciar();
  assert.deepEqual(recargas, ['aquí'], 'borrada, recarga en la misma dirección');
  assert.equal(acceso.reinicioFallido(), false);
});

test('seguir una sesión recarga en su Inicio; si no se carga, no recarga y dice por qué', () => {
  let cargada = 'danada';
  const { acceso, recargas } = montaje({ cargarSesion: () => cargada });
  acceso.sesionElegida.set({ nombre: 'mía.json', texto: '{}' });
  acceso.cargarSesion({ nombre: 'mía.json', texto: '{}' });
  assert.deepEqual(recargas, []);
  assert.equal(acceso.errorSesion(), 'Esa sesión está dañada: no se ha cargado nada. Prueba con otra copia del fichero, o empieza una nueva.');
  assert.equal(acceso.sesionElegida(), null, 'y la pregunta desaparece');
  // La de otra versión no está dañada, y se dice aparte.
  cargada = 'otra-version';
  acceso.cargarSesion({ nombre: 'de-otra.json', texto: '{}' });
  assert.deepEqual(recargas, []);
  assert.equal(acceso.errorSesion(), 'Esa sesión es de otra versión de la DEMO, que esta no sabe leer: no se ha cargado nada. Síguela en la versión con que la guardaste.');
  cargada = 'ok';
  acceso.cargarSesion({ nombre: 'mía.json', texto: '{}' });
  assert.deepEqual(recargas, ['/inicio']);
});
test('un alta rechazada conserva los datos y explica cómo reintentar', () => {
  const { acceso, rutas } = montaje();
  acceso.vinculo.set('Departamento');
  acceso.clave.set('CLAVE');
  acceso.crearCuenta();
  assert.match(acceso.aviso(), /Revisa la clave/);
  assert.equal(acceso.vinculo(), 'Departamento');
  assert.equal(acceso.clave(), 'CLAVE');
  assert.equal(rutas.length, 0);
});
test('un vínculo que no cabe se dice como tal, y no como una clave mal escrita', () => {
  const { acceso, rutas } = montaje({ crearCuenta: () => 'vinculo-largo' });
  acceso.clave.set('CLAVE');
  acceso.vinculo.set('Departamento de Obras y Servicios Generales del Ayuntamiento');
  acceso.crearCuenta();
  assert.match(acceso.errorDelVinculo().dicho, /el vínculo pasa de 40 caracteres/);
  assert.doesNotMatch(acceso.errorDelVinculo().dicho, /clave/);
  assert.equal(acceso.aviso(), '', 'lo dice su campo, y no el recuadro de arriba');
  assert.equal(rutas.length, 0);
});
test('y uno que el acta del ámbito leería como otra cosa dice qué lleva', () => {
  for (const [vinculo, dice] of [['Junta, Secretaría', /el vínculo lleva una coma seguida de espacio/],
    ['toda la organizacion', /«Toda la organización» no sirve de vínculo/]]) {
    const { acceso, rutas } = montaje({ crearCuenta: () => 'vinculo-reservado' });
    acceso.clave.set('CLAVE');
    acceso.vinculo.set(vinculo);
    acceso.crearCuenta();
    assert.match(acceso.errorDelVinculo().dicho, dice, vinculo);
    assert.doesNotMatch(acceso.errorDelVinculo().dicho, /clave/);
    assert.equal(rutas.length, 0);
  }
});
test('un cierre de altas durante el envío recibe un diagnóstico específico', () => {
  let closed = false;
  const { acceso, rutas } = montaje({
    accesoParticipante: () => closed ? 'cerrado' : 'crear',
    crearCuenta: () => { closed = true; return 'cerrada'; }
  });
  acceso.crearCuenta();
  assert.match(acceso.aviso(), /ya no admite altas/);
  assert.equal(rutas.length, 0);
});
test('con un Registro convocado, la organización aún no admite altas: no es que ya no las admita', () => {
  const { acceso } = montaje({ accesoParticipante: () => 'cerrado', crearCuenta: () => 'cerrada',
    proximoRegistro: () => ({ id: 'casa', comicio: 'Asamblea general', momento: '17/11/2026 a las 12:00' }) });
  acceso.crearCuenta();
  assert.match(acceso.aviso(), /^Esta organización aún no admite altas/);
  assert.equal(acceso.tituloParticipante(), 'Esta organización aún no admite altas');
});
test('con un rol que no abre la página pedida, entrar lleva a su Inicio y no la apunta', () => {
  let olvidado = false;
  const { acceso, rutas } = montaje({ crearCuenta: () => 'ok' },
    { roles: () => ['Gestor', 'Anfitrión'], tomar: () => '/verificacion', olvidar() { olvidado = true; } });
  acceso.rol.set('Participante');
  assert.equal(acceso.rolAbreElDestino(), false);
  acceso.crearCuenta();
  assert.deepEqual(rutas, ['/panel']);
  assert.equal(olvidado, true);
});
// Transparencia no se abre hasta el cotejo: la puerta lo dice a quien crea o
// retoma su cuenta, y no a quien ya la activó ni donde no hay cuenta ni altas.
test('un enlace a Transparencia se promete con el cotejo solo a quien aún puede esperarlo', () => {
  for (const [puerta, conCondicion] of [['crear', true], ['activar', true], ['entrar', false], ['cerrado', false]]) {
    const { acceso } = montaje({ accesoParticipante: () => puerta }, { apuntado: () => ({ url: '/auditoria#comparaciones' }) });
    assert.equal(acceso.siLaCotejaron(), false, 'antes de elegir la fase');
    acceso.paso.set('registro');
    assert.equal(acceso.siLaCotejaron(), conCondicion, puerta);
  }
});

test('el acceso correcto elimina el error anterior y abre el Inicio', () => {
  const { acceso, rutas } = montaje({ crearCuenta: () => 'ok' });
  acceso.aviso.set('Fallo anterior');
  acceso.crearCuenta();
  assert.equal(acceso.aviso(), '');
  assert.deepEqual(rutas, ['/panel']);
});
test('el rechazo de un rol de servicio también se explica', () => {
  const { acceso, rutas } = montaje();
  acceso.alPulsarRol({ rol: 'Técnico' });
  assert.match(acceso.aviso(), /No se ha podido acceder con este rol/);
  assert.equal(rutas.length, 0);
});
test('sin ningún Técnico en el servicio, su rol se cierra con el motivo y no se intenta', () => {
  // Los intentos se cuentan donde el componente entra, `entrarConRol`: sin la
  // guarda del rol cerrado, el Técnico entraría.
  let intentos = 0;
  const { acceso, rutas } = montaje({
    hayRolDelServicio: rol => rol !== 'Técnico',
    entrarConRol: () => { intentos++; return true; }
  });
  const tecnico = acceso.rolesServicio.find(r => r.rol === 'Técnico');
  assert.equal(acceso.ofrecido(tecnico), false);
  assert.match(acceso.motivoCerrado(tecnico), /Nadie lo ejerce hoy en el servicio/);
  acceso.alPulsarRol(tecnico);
  assert.equal(intentos, 0);
  assert.equal(rutas.length, 0);
  // La Dirección sigue abierta.
  assert.equal(acceso.ofrecido(acceso.rolesServicio.find(r => r.rol === 'Propietario')), true);
});
test('el segundo clic de un doble clic no pulsa lo que trajo el primero', () => {
  // Cada paso ocupa el sitio del anterior: el segundo clic caería en otro
  // «Volver», o en un rol del servicio, que entra sin preguntar nada más.
  let entradas = 0;
  const { acceso, rutas } = montaje({ fasesConRol: () => ['Registro'], entrarConRol: () => { entradas++; return true; } });
  const uno = { detail: 1 }, segundo = { detail: 2 };
  acceso.alPulsarRol({ rol: 'Gestor' }, uno);
  acceso.volverARoles(segundo);
  assert.equal(acceso.paso(), 'fase');
  acceso.irAPaso('registro');
  acceso.volverAFases(segundo);
  assert.equal(acceso.paso(), 'registro');
  acceso.volverAFases(uno);
  acceso.volverARoles(uno);
  acceso.alPulsarRol({ rol: 'Técnico' }, segundo);
  assert.equal(acceso.paso(), 'rol');
  assert.equal(entradas, 0);
  assert.equal(rutas.length, 0);
});
test('si la cuenta de la DEMO es del servicio, el Participante se cierra con su motivo', () => {
  const { acceso } = montaje({ participanteDelServicio: () => true, fasesConRol: () => [] });
  const participante = acceso.rolesOrganizacion.find(r => r.rol === 'Participante');
  assert.equal(acceso.ofrecido(participante), false);
  assert.equal(acceso.motivoCerrado(participante), `Su cuenta, la de ${CUENTA_DEMO}, es hoy del personal del servicio: no participa en ninguna organización.`);
});
// Una visita nueva puede traer el rol y la fase en la dirección: el acceso los
// pulsa por quien llega, como si los eligiera, y nada que ahora no pueda
// elegirse. Entrar espera al primer pintado.
const FASES = ['Registro', 'Verificación', 'Publicación', 'Votación', 'Clasificación'];
const entradas = () => {
  const hechas = [];
  return { hechas, entrarConRol: (...pedida) => { hechas.push(pedida); return true; } };
};
test('si faltan fases, el acceso lo dice, y no sugiere la Votación cuando es una de ellas', () => {
  for (const [fases, faltan, sugiere] of [[FASES, false, true], [['Votación', 'Clasificación'], true, true], [['Clasificación'], true, false]]) {
    const { acceso } = montaje({ fasesConRol: () => fases });
    acceso.alPulsarRol({ rol: 'Participante' });
    assert.deepEqual([acceso.faltanFases(), acceso.seVota()], [faltan, sugiere], fases.join());
  }
});
test('y tampoco la sugiere si quien participa no vota en el comicio de esa fase', () => {
  for (const sugiere of [true, false]) {
    const { acceso } = montaje({ fasesConRol: () => FASES, comicioEnFase: (f) => f === 'Votación' ? 'asamblea' : 'otro',
      leQuedanDuelos: (id) => id === 'asamblea' ? sugiere : !sugiere });
    assert.equal(acceso.seVota(), sugiere);
  }
});
test('con «?rol=» de una casa, el acceso abre las fases de ese rol, sin entrar', () => {
  const e = entradas();
  const { acceso, rutas, pintar } = montaje({ fasesConRol: () => FASES, entrarConRol: e.entrarConRol }, {}, { direccion: { rol: 'Gestor' } });
  pintar();
  assert.equal(acceso.paso(), 'fase');
  assert.equal(acceso.rol(), 'Gestor');
  assert.deepEqual(e.hechas, []);
  assert.deepEqual(rutas, []);
});
test('con la fase, quien participa llega al alta de la casa de esa fase', () => {
  const { acceso, rutas, pintar } = montaje({ fasesConRol: () => FASES, comicioEnFase: (f) => f === 'Votación' ? 'ateneo' : null },
    {}, { direccion: { rol: 'Participante', fase: 'Votación' } });
  pintar();
  assert.equal(acceso.paso(), 'registro');
  assert.equal(acceso.faseElegida(), 'Votación');
  assert.equal(acceso.espacio(), 'ateneo');
  assert.deepEqual(rutas, []);
});
test('y un cargo de la casa entra en el comicio de esa fase, pero no antes de pintar', () => {
  const e = entradas();
  const { acceso, rutas, pintar } = montaje({ fasesConRol: () => FASES, entrarConRol: e.entrarConRol, comicioEnFase: () => 'club' },
    {}, { direccion: { rol: 'Anfitrión', fase: 'Registro' } });
  assert.equal(acceso.paso(), 'fase', 'antes de pintar, solo el rol');
  assert.deepEqual(e.hechas, []);
  pintar();
  assert.deepEqual(e.hechas, [['Anfitrión', 'club']]);
  assert.equal(rutas.length, 1);
});
test('un rol del servicio entra al primer pintado', () => {
  const e = entradas();
  const { rutas, pintar } = montaje({ entrarConRol: e.entrarConRol }, {}, { direccion: { rol: 'Técnico' } });
  assert.deepEqual(e.hechas, []);
  pintar();
  assert.deepEqual(e.hechas, [['Técnico']]);
  assert.deepEqual(rutas, ['/panel-tecnico']);
});
test('lo que no se puede elegir ahora se queda sin pulsar', () => {
  // Un rol que nadie ejerce, uno que no existe, una fase sin casa para el rol
  // y una fase sin rol.
  const e = entradas();
  const casos = [[{ rol: 'Técnico' }, 'rol'], [{ rol: 'Alcalde' }, 'rol'], [{ rol: 'Gestor', fase: 'Clasificación' }, 'fase'], [{ fase: 'Votación' }, 'rol']];
  for (const [direccion, paso] of casos) {
    const { acceso, rutas, pintar } = montaje({ hayRolDelServicio: () => false, fasesConRol: () => ['Registro'], entrarConRol: e.entrarConRol },
      {}, { direccion });
    pintar();
    assert.equal(acceso.paso(), paso, JSON.stringify(direccion));
    assert.deepEqual(rutas, [], JSON.stringify(direccion));
  }
  assert.deepEqual(e.hechas, []);
});
test('con «atrás» o al recargar manda el paso en que se dejó, y no la dirección', () => {
  const e = entradas();
  const { acceso, rutas, pintar } = montaje({ entrarConRol: e.entrarConRol }, {}, { direccion: { rol: 'Técnico' }, retrato: { paso: 'rol' } });
  pintar();
  assert.equal(acceso.paso(), 'rol');
  assert.deepEqual(e.hechas, []);
  assert.deepEqual(rutas, []);
});
test('elegir otra fase elimina errores que ya no corresponden', () => {
  const { acceso } = montaje();
  acceso.rol.set('Participante');
  acceso.aviso.set('Fallo anterior');
  acceso.elegirFase('Registro');
  assert.equal(acceso.aviso(), '');
  assert.equal(acceso.paso(), 'registro');
});
