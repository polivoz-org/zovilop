// Lo que comparten las pruebas unitarias para cargar en Node un fichero de la
// aplicación que no se deja importar tal cual: un componente, con su
// `@Component`, o un módulo que importa Angular o pide el navegador. Se
// transpila a CommonJS y se ejecuta en un contexto aparte, con los `require` y
// los globales que finja cada prueba.
//
// Lo que no importa Angular ni el navegador, los módulos puros, se importa tal
// cual, y así llega a lo que se carga aquí.
//
// No es una prueba: su nombre no acaba en `.test.mjs`, y ni `npm run
// unitarias` ni `compila` lo cuentan.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
// Las señales de verdad, para `angularFingido`: una derivada que no siga lo que
// lee se quedaría vieja, como en la aplicación.
import { computed, linkedSignal, signal, untracked } from '@angular/core';
import { hojaDeLaFila } from '../../src/services/nucleo.ts';
import { leerLibro, nombresDelCenso } from '../../src/components/transparencia/libro-publicado.ts';
import { leerLista } from '../../src/components/transparencia/lista-publicada.ts';
import { leerRegistro } from '../../src/components/transparencia/registro-publicado.ts';

// Con las opciones de la aplicación (`tsconfig.json`), salvo el formato de los
// módulos: escritas aquí aparte, podrían separarse, y una prueba aprobaría o
// suspendería por algo que en la aplicación no pasa (los campos de clase, por
// ejemplo, cambian de semántica según se definan o se asignen). Con sus
// decoradores experimentales, que llegan al `Component` fingido de cada prueba
// como una llamada. Y sin reescribir las extensiones de lo que importa un
// módulo puro: cada `require` pide el camino como está escrito, y con ese
// nombre lo da quien lo carga.
const RAIZ = fileURLToPath(new URL('../../', import.meta.url));
const configuracion = (fichero) => ts.parseJsonConfigFileContent(ts.readConfigFile(RAIZ + fichero, ts.sys.readFile).config, ts.sys, RAIZ);
const { options } = configuracion('tsconfig.json');
const OPCIONES = { compilerOptions: { ...options, module: ts.ModuleKind.CommonJS, moduleResolution: ts.ModuleResolutionKind.Node10, rewriteRelativeImportExtensions: false } };
const transpilados = new Map();

// Los módulos puros, los que lista `tsconfig.puros.json`.
const PUROS = new Set(configuracion('tsconfig.puros.json').fileNames.map((f) => resolve(f)));
const tomar = createRequire(import.meta.url);
// El que un fichero importa con ese nombre, escrito con extensión (otro módulo
// puro) o sin ella (un componente, la fachada), o nada si no es uno de ellos.
const moduloPuro = (ruta, nombre) => {
  const fichero = resolve(RAIZ, dirname(ruta), nombre.endsWith('.ts') ? nombre : nombre + '.ts');
  return PUROS.has(fichero) ? tomar(fichero) : undefined;
};

// El fichero, por su ruta desde la raíz del proyecto (`src/components/…`), en
// JavaScript que pide sus importaciones con `require`. Se transpila una vez.
export const transpilar = (ruta) => {
  if (!transpilados.has(ruta)) {
    const fuente = readFileSync(new URL('../../' + ruta, import.meta.url), 'utf8');
    transpilados.set(ruta, ts.transpileModule(fuente, OPCIONES).outputText);
  }
  return transpilados.get(ruta);
};

// Lo ejecuta en un contexto nuevo y devuelve lo que exporta. `modulos` resuelve
// sus `require`: una función que recibe el nombre y devuelve lo que da, o un
// objeto con lo que da cada nombre. De lo que no da (la función que devuelve
// `undefined`, el nombre que no está en el objeto), un módulo puro es el de
// verdad, y lo demás, un error: lo que se finge vacío se nombra. `globales`, lo
// demás que el fichero ve: `document`, `setTimeout`, un almacén fingido…
export const cargar = (ruta, modulos = {}, globales = {}) => {
  const exports = {};
  const dar = typeof modulos === 'function' ? modulos : (nombre) => Object.hasOwn(modulos, nombre) ? modulos[nombre] : undefined;
  const require = (nombre) => {
    const modulo = dar(nombre) ?? moduloPuro(ruta, nombre);
    if (modulo === undefined) throw new Error('Import inesperado: ' + nombre);
    return modulo;
  };
  // Con su ruta por nombre: la pila de un fallo dice en qué fichero fue, y no
  // «evalmachine.<anonymous>».
  runInNewContext(transpilar(ruta), { ...globales, exports, require }, { filename: ruta });
  return exports;
};

// Los módulos puros que importa un fichero, por su camino como está escrito,
// para la prueba que los usa también por su cuenta.
export const susModulos = async (ruta) => new Map([...readFileSync(RAIZ + ruta, 'utf8').matchAll(/from '((?:\.\.?\/)+[\w/-]+(?:\.ts)?)'/g)]
  .map(([, nombre]) => [nombre, moduloPuro(ruta, nombre)]));

// `@angular/core` fingido para lo que se carga con `cargar`, con lo que
// comparten las pruebas:
//   - los decoradores, que no decoran (`Component` devuelve la clase tal cual;
//     `Input` y `ViewChild`, el campo);
//   - las señales, las de verdad, y las entradas, señales que la prueba pone
//     con `set`;
//   - sin pintado, lo que espera a pintar, que no llega (`afterNextRender`,
//     `viewChild`, `effect`);
//   - las fichas de inyección, clases vacías.
// `inject` no lo trae: lo que inyecta cada pieza lo dice su prueba, y sin él
// inyectar es un error. `propio` pisa o añade lo de cada prueba: su `inject`,
// las fichas con las que lo compara, sus efectos apuntados…
export const angularFingido = (propio = {}) => ({
  Component: () => (c) => c, Injectable: () => (c) => c,
  Input: () => () => {}, ViewChild: () => () => {},
  signal, computed, linkedSignal, untracked,
  input: Object.assign((inicial) => signal(inicial), { required: () => signal(undefined) }),
  viewChild: () => () => undefined, afterNextRender: () => {}, effect: () => ({ destroy() {} }),
  ElementRef: class {}, Injector: class {}, DestroyRef: class {},
  ...propio
});

// El almacén del navegador fingido: un `Map` con la forma de `Storage`
// (`sessionStorage` o `localStorage`), con lo guardado a la vista en `datos`,
// que se le puede dar ya lleno (otra pestaña con el mismo). `tope`: los
// caracteres que caben en total, como los cuentan los navegadores, que la prueba
// cambia cuando quiere; con cero, se niega a escribir. `bloqueado`: no deja ni
// leer, como un navegador que lo prohíbe; y `escrituras`, si se da, apunta cada
// clave que se escribe o se borra.
export const pestana = ({ datos = new Map(), tope = Infinity, bloqueado = false, escrituras = null } = {}) => {
  const abierto = () => { if (bloqueado) throw new Error('Almacenamiento bloqueado'); };
  const almacen = {
    datos, tope,
    peso: () => [...datos].reduce((suma, [k, v]) => suma + k.length + v.length, 0),
    get length() { return datos.size; },
    key: (i) => [...datos.keys()][i] ?? null,
    getItem: (k) => { abierto(); return datos.has(k) ? datos.get(k) : null; },
    setItem: (k, v) => {
      abierto();
      const suyo = datos.has(k) ? k.length + datos.get(k).length : 0;
      if (almacen.peso() - suyo + k.length + String(v).length > almacen.tope) throw new DOMException('Sin cuota', 'QuotaExceededError');
      escrituras?.push(k);
      datos.set(k, String(v));
    },
    removeItem: (k) => { abierto(); escrituras?.push(k); datos.delete(k); }
  };
  return almacen;
};

// Node trae desde la versión 25 un `sessionStorage` propio. Sin quitarlo, lo
// que una prueba hace fuera de `conPestana` se guardaría en él, y la fachada no
// lo volvería a guardar en la pestaña fingida.
delete globalThis.sessionStorage;

// Lo que se hace con esa pestaña puesta como `sessionStorage`, donde la lee
// `sesion.ts`, o sin ninguna (`null`: un navegador que no deja guardar). Al
// acabar, queda la de antes.
export const conPestana = (almacen, fn) => {
  const antes = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  if (almacen) Object.defineProperty(globalThis, 'sessionStorage', { value: almacen, configurable: true, writable: true });
  else delete globalThis.sessionStorage;
  try { return fn(); } finally {
    if (antes) Object.defineProperty(globalThis, 'sessionStorage', antes);
    else delete globalThis.sessionStorage;
  }
};

// La fachada de verdad (`polivoz.service.ts`), con sus módulos puros, que la
// prueba puede cambiar por otros (`modulos`, por su camino). `fachada` da una
// nueva, como al cargar la página: con una pestaña (`pestana`) o ninguna, y con
// los globales que se le den, como un reloj (`Date`) o un latido
// (`setInterval`), sin el que solo late con los actos. Sus `effect` se apuntan y
// se ejecutan a mano (`despertar`), como hace Angular tras cada cambio.
const FACHADA = 'src/services/polivoz.service.ts';
export const cargarLaFachada = async () => {
  const modulos = await susModulos(FACHADA);
  const fachada = ({ almacen = null, globales = {} } = {}) => conPestana(almacen, () => {
    const efectos = [];
    const angular = angularFingido({ effect: (fn) => { efectos.push(fn); return { destroy() {} }; } });
    const { PolivozService } = cargar(FACHADA, (nombre) => nombre === '@angular/core' ? angular : modulos.get(nombre), globales);
    const s = new PolivozService(), despertar = () => { for (const fn of efectos) fn(); };
    despertar();
    return { s, despertar };
  });
  return { modulos, fachada };
};

// Los nombres que confirman las huellas publicadas de un comicio a quien los
// prueba: escritos en un hueco que dejó un olvido, en un acta o en una
// contribución (con el nombre de quien la firma o con su número), dan alguna con
// la sal que publica esa fila, sin ninguna o con la semilla del sorteo.
export function nombresConfirmados(s, nombres) {
  const [registro, lista, censo, libro] = ['administracion', 'contribuciones', 'participantes', 'comparaciones'].map((d) => s.sellado(d).csv);
  const huellas = new Set((registro + lista + libro).match(/[0-9a-f]{64}/g)), nombreDe = nombresDelCenso(censo), { semilla } = leerLibro(libro);
  const filas = [...leerRegistro(registro).map((a) => [a.sal, a.fila]),
    ...leerLista(lista).flatMap((c) => [nombreDe.get(c.firma), c.firma].map((firma) => [c.sal, [firma, c.texto]]))];
  return filas.flatMap(([sal, celdas]) => JSON.stringify(celdas).split('Identidad olvidada').slice(1).flatMap((_, k) => nombres.filter((nombre) => {
    let hueco = 0;
    const fila = JSON.parse(JSON.stringify(celdas).replaceAll('Identidad olvidada', (marca) => (hueco++ === k ? nombre : marca)));
    return ['', sal, semilla].some((x) => huellas.has(hojaDeLaFila(x, fila)));
  })));
}

// Los días naturales que le quedan a la Votación del comicio de la sesión, los
// que cuenta la banda del día (`diasHastaQueConcluyan`); ninguno si ya
// concluyó. Con ellos, `viajarDias` lo lleva a su cierre.
export const diasHastaElCierre = (s) => s.diasHastaQueConcluyan().find((c) => c.id === s.comicioActivo())?.dias ?? 0;
