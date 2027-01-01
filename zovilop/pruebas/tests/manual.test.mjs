// El visor de los manuales: cómo los descarga, los parte en secciones y adapta
// sus enlaces, escritos para que valgan también en GitHub. Un enlace mal
// adaptado sacaría de la DEMO a quien lee, o no lo llevaría a su sección.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { angularFingido, cargar } from './arnes.mjs';
import { anclaDeGitHub } from '../../src/components/manuales.ts';
import { documentoDelManual, idDeSeccion, seccionesCon } from '../../src/components/secciones-del-manual.ts';
// La dirección del repositorio público, adonde lleva lo que sale de
// `manuales/`.
import { CODIGO_DE_LA_DEMO } from '../../src/components/ui/direcciones.ts';

// Lo que solo va en los `imports` del decorador, o no se pisa en estas pruebas,
// se finge vacío, y por su nombre: lo demás es un error (`cargar`).
const VACIOS = new Set(['@angular/common', '@angular/router', './ui/atajo', './ui/boton.directive', './ui/busqueda',
  './ui/carril.directive', './ui/historial', './ui/html-suelto.directive', './ui/icono.component',
  './ui/marcar-texto', './ui/pie.component', './ui/recuadro.component', './ui/vista', './ui/barra-publica.component',
  '../services/polivoz.service']);

// El componente, con la red que finge cada prueba y los plazos de sus peticiones
// apuntados en `deadlines`.
const modulo = ({ fetch = () => Promise.reject(new Error('Sin red')), deadlines = [] } = {}) => cargar('src/components/manual.component.ts', name => {
  if (name === '@angular/core') return angularFingido({ inject: () => ({ paramMap: {} }) });
  if (name === '@angular/core/rxjs-interop') return { toSignal: () => () => new Map() };
  // El anuncio de la búsqueda, mudo: aquí no se busca.
  if (name === './ui/aviso.component') return { Aviso: class { texto() { return ''; } di() {} calla() {} } };
  // El foco, tras pintar que no ha llegado: aquí no hay nada pintado.
  if (name === './ui/foco') return { alBotonSiCae() {}, enfocarElContenido() {} };
  if (VACIOS.has(name)) return {};
}, {
  // Nada enfocado: el foco que se lleva de vuelta al llegar el documento no
  // es de esta prueba.
  fetch, AbortController, document: { activeElement: null },
  // Sin `AbortSignal.any`, como Safari antes de la 17.4 y Firefox antes de la
  // 124: el plazo de cada petición se combina a mano.
  AbortSignal: {
    timeout: ms => {
      assert.equal(ms, 15_000);
      const controller = new AbortController();
      deadlines.push(controller);
      return controller.signal;
    }
  }
});
function montaje(fetch) {
  const deadlines = [];
  const { ManualComponent } = modulo({ fetch, deadlines });
  return { manual: new ManualComponent(), deadlines };
}
const stalled = (_url, { signal }) => new Promise((_resolve, reject) => {
  signal.addEventListener('abort', () => reject(signal.reason), { once: true });
});
test('una petición detenida muestra el error y permite una nueva carga', async () => {
  let attempts = 0;
  const f = montaje((...args) => ++attempts === 1 ? stalled(...args) :
    Promise.resolve({ ok: true, text: async () => 'Manual recuperado' }));
  const visita = new AbortController();
  const carga = f.manual.cargar('README.md', visita.signal);
  f.deadlines[0].abort(new DOMException('Tiempo agotado', 'TimeoutError'));
  await carga;
  assert.equal(f.manual.estado(), 'roto');
  assert.equal(f.manual.documento(), null);
  await f.manual.cargar('README.md', visita.signal);
  assert.equal(f.manual.estado(), 'listo');
  assert.equal(f.manual.documento().entrada.html, '<p>Manual recuperado</p>\n');
});
test('salir del manual cancela sin mostrar un error en la siguiente vista', async () => {
  const f = montaje(stalled);
  const visita = new AbortController();
  const carga = f.manual.cargar('README.md', visita.signal);
  const otro = documentoDelManual('# Otro manual', 'gestor');
  f.manual.estado.set('listo');
  f.manual.documento.set(otro);
  visita.abort();
  await carga;
  assert.equal(f.manual.estado(), 'listo');
  assert.equal(f.manual.documento(), otro);
});
test('un documento que termina de llegar después del límite no publica contenido tardío', async () => {
  let llegar;
  let started;
  const leyendo = new Promise(resolve => { started = resolve; });
  const f = montaje(async () => ({ ok: true, text: () => { started(); return new Promise(resolve => { llegar = resolve; }); } }));
  const carga = f.manual.cargar('README.md', new AbortController().signal);
  await leyendo;
  f.deadlines[0].abort(new DOMException('Tiempo agotado', 'TimeoutError'));
  llegar('Fuera de plazo');
  await carga;
  assert.equal(f.manual.estado(), 'roto');
  assert.equal(f.manual.documento(), null);
});

// Lo que recibe el navegador: el HTML de cada sección, entera.
const todo = (doc) => [doc.entrada, ...doc.secciones].map(s => s.html).join('');
test('el índice abre los cinco manuales dentro de la aplicación', () => {
  const texto = readFileSync(new URL('../../manuales/README.md', import.meta.url), 'utf8');
  const html = todo(documentoDelManual(texto, 'indice'));
  for (const rol of ['participante', 'gestor', 'anfitrion', 'tecnico', 'propietario']) {
    assert.ok(html.includes(`href="#/manual/${rol}"`), rol);
    assert.ok(!html.includes(`href="${rol}.md"`), rol + ': sin salida a un archivo inexistente');
  }
  // Cada enlace va solo en su celda, la que dice de qué es la fila: con el dedo
  // crece por fuera, y su celda le deja sitio debajo.
  assert.match(html, /<td role="rowheader" class="solo-enlace"><a class="diana" href="#\/manual\/gestor">Manual del Gestor<\/a><\/td>\n<td role="cell">/);
});

test('el índice que el README de los manuales lleva para GitHub no se pinta en la aplicación', () => {
  const texto = readFileSync(new URL('../../manuales/README.md', import.meta.url), 'utf8');
  assert.match(texto, /<!-- indice:inicio -->\n- \[Vocabulario\]\(#vocabulario\)/, 'el README lo lleva');
  const doc = documentoDelManual(texto, 'indice');
  // Ni en la entrada ni en ninguna sección: la pantalla pinta el suyo desde
  // los títulos, y las secciones siguen siendo las de siempre.
  assert.ok(!todo(doc).includes('#vocabulario') && !/Por qué existen<\/a>/.test(todo(doc)), 'ni un enlace del índice de GitHub');
  assert.deepEqual(doc.secciones.map((s) => s.titulo).slice(0, 2), ['Vocabulario', 'Por qué existen']);
});

test('adapta referencias locales conocidas y abre aparte los enlaces externos', () => {
  const texto = '[Índice](./README.md) [Vocabulario](README.md#vocabulario) [Olvido](./participante.md#11-el-derecho-al-olvido) [Rol](./gestor.md) [Web](https://doi.org/10.5281/zenodo.18703650) [Otro sitio](https://example.org/gestor.md)';
  const { html } = documentoDelManual(texto, 'gestor').entrada;
  assert.match(html, /href="#\/manual\/indice"/);
  // Con ancla, a la sección que nombra, sin el número de su título.
  assert.match(html, /href="#\/manual\/indice\?seccion=vocabulario"/);
  assert.match(html, /href="#\/manual\/participante\?seccion=el-derecho-al-olvido"/);
  assert.match(html, /href="#\/manual\/gestor"/);
  // En otra pestaña, sin que la de llegada alcance esta, con el aviso para el
  // lector de pantalla y la última palabra lista para su flecha.
  const aviso = '<span class="sr-only"> (se abre en otra pestaña)</span>';
  assert.ok(html.includes(`<a href="https://doi.org/10.5281/zenodo.18703650" target="_blank" rel="noopener"><span class="whitespace-nowrap">Web</span>${aviso}</a>`), html);
  assert.ok(html.includes(`<a href="https://example.org/gestor.md" target="_blank" rel="noopener">Otro <span class="whitespace-nowrap">sitio</span>${aviso}</a>`), html);
});

// La aplicación no sirve el repositorio: un enlace que sale de `manuales/` la
// recargaría en otra dirección. Lleva al repositorio público, en su rama
// principal y en otra pestaña, con su texto y su formato.
test('un enlace al resto del repositorio lleva al repositorio público', () => {
  const texto = 'Las comprobaciones de [`pruebas/`](../pruebas/), el [guion](../herramientas/verificar.mjs), '
    + 'el [formato](../README.md#formato-de-los-documentos) y el [manual](./gestor.md).';
  const { html } = documentoDelManual(texto, 'gestor').entrada;
  assert.ok(!html.includes('href="../'), 'sin el enlace relativo, que aquí no lleva a nada');
  const aviso = '<span class="sr-only"> (se abre en otra pestaña)</span>';
  assert.ok(html.includes(`<a href="${CODIGO_DE_LA_DEMO}/tree/main/zovilop/pruebas" target="_blank" rel="noopener">`
    + `<span class="whitespace-nowrap"><code>pruebas/</code></span>${aviso}</a>`), html);
  assert.ok(html.includes(`href="${CODIGO_DE_LA_DEMO}/blob/main/zovilop/herramientas/verificar.mjs"`), 'un fichero, como documento');
  assert.ok(html.includes(`href="${CODIGO_DE_LA_DEMO}/blob/main/zovilop/README.md#formato-de-los-documentos"`), 'con su ancla');
  assert.match(html, /href="#\/manual\/gestor"/, 'y los demás enlaces, traducidos');
});

// La flecha se junta con la última pieza del enlace, no con el enlace entero:
// una caja sin cortes tan larga no cabría en el renglón con la letra muy
// grande. La pieza es una palabra o, si el enlace acaba en otra cosa que texto,
// ese elemento entero, sin partirlo.
test('la flecha de un enlace de fuera se junta solo con su última pieza', () => {
  const aviso = '<span class="sr-only"> (se abre en otra pestaña)</span>';
  const enlace = (md) => documentoDelManual(md, 'gestor').entrada.html.match(/<a href="https:[^"]*"[^>]*>(.*?)<span class="sr-only">/s)?.[1];
  assert.equal(enlace('Las de [la\ncarpeta `pruebas/`](../pruebas/).'),
    'la\ncarpeta <span class="whitespace-nowrap"><code>pruebas/</code></span>');
  assert.equal(enlace('El [*manual del Gestor*, por **dentro**](https://example.org/).'),
    '<em>manual del Gestor</em>, por <span class="whitespace-nowrap"><strong>dentro</strong></span>');
  assert.equal(enlace('Un [`node herramientas/verificar.mjs`](../herramientas/verificar.mjs).'),
    '<span class="whitespace-nowrap"><code>node herramientas/verificar.mjs</code></span>', 'lo que no tiene dónde cortar, entero');
  assert.equal(enlace('Un [salto  \nde renglón](https://example.org/).'),
    'salto<br>de <span class="whitespace-nowrap">renglón</span>', 'y un salto de renglón no encierra lo que le sigue');
  assert.ok(documentoDelManual('[Web](https://example.org/)', 'gestor').entrada.html.includes(aviso));
});

// El título es el de la página, y cada `##`, una sección con su nombre en la
// dirección. La raya que la abre es suya. Las remisiones, escritas como anclas
// de GitHub, llevan a la sección que nombran.
test('el manual se parte en su entrada y sus secciones', () => {
  const texto = '# Manual de prueba\n\nLa entrada.\n\n---\n\n## 1. La firma\n\nVer la [sección 2](#2-el-olvido).\n\n## 2. El olvido\n\nMás.\n';
  const doc = documentoDelManual(texto, 'gestor');
  assert.equal(doc.entrada.titulo, 'Manual de prueba');
  assert.equal(doc.entrada.html, '<p>La entrada.</p>\n', 'sin el título, que pinta la plantilla, ni la raya de la primera sección');
  assert.deepEqual(doc.secciones.map(s => [s.id, s.titulo, s.raya]), [['la-firma', '1. La firma', true], ['el-olvido', '2. El olvido', false]]);
  assert.match(doc.secciones[0].html, /<a href="#\/manual\/gestor\?seccion=el-olvido">sección 2<\/a>/);
  // Sin título, el de la tabla de los manuales.
  assert.equal(documentoDelManual('Sin título.', 'gestor').entrada.titulo, 'Manual del Gestor');
});

// Se busca en lo que se lee: ni el destino de un enlace (que pondría «doi» en
// todos), ni lo que solo se oye, ni las marcas del Markdown.
test('cada sección lleva lo que se lee de ella, sin tildes ni mayúsculas', () => {
  const texto = '## Último paso\n\nVer el **diseño** de [Polivoz](https://doi.org/x), con `código` y\n\n- una lista\n- de dos\n\n| Rol | Qué |\n|---|---|\n| Gestor | Verifica |\n';
  const [seccion] = documentoDelManual(texto, 'gestor').secciones;
  assert.equal(seccion.texto, 'ultimo paso ver el diseno de polivoz, con codigo y una lista de dos rol que gestor verifica');
});

// Un manual da un solo nombre a cada concepto. Quien lo busca con otro lo
// encuentra por las claves de su sección, un comentario que no se pinta.
test('una sección se encuentra también por sus claves, que no se ven', () => {
  const doc = documentoDelManual('# Manual\n\nLa entrada.\n\n## 2. Entrar\n\n<!-- también: contraseña, registrarme -->\n\nTu código personal.\n', 'gestor');
  const { texto, claves, html } = doc.secciones[0];
  assert.deepEqual([texto, claves, html], ['2. entrar tu codigo personal.', 'contrasena, registrarme', '<p>Tu código personal.</p>\n']);
  assert.deepEqual([['contrasena'], ['codigo', 'registrarme'], ['entrada'], ['contrasena', 'entrada']].map((t) => seccionesCon(doc, t).map((s) => s.titulo)),
    [['2. Entrar'], ['2. Entrar'], ['Manual'], []], 'cada palabra, en su texto o en sus claves');
});

// Dos nombres de sección: el de la aplicación, que sobrevive a renumerar, y el
// de GitHub, con el que se escriben las remisiones en el .md.
test('el identificador de una sección sale del título, sin número ni tildes', () => {
  assert.equal(idDeSeccion('11. El derecho al olvido', 10), 'el-derecho-al-olvido');
  assert.equal(idDeSeccion('3. Qué alcanzas durante una visita, y qué no', 2), 'que-alcanzas-durante-una-visita-y-que-no');
  assert.equal(idDeSeccion('Año y Señal', 0), 'ano-y-senal');
  assert.equal(idDeSeccion('¿?', 4), 'seccion-5', 'un título sin letras cae en su puesto');
});

test('el ancla de GitHub conserva el número y las tildes', () => {
  assert.equal(anclaDeGitHub('8. Lo que queda de ti, a la vista de todos'), '8-lo-que-queda-de-ti-a-la-vista-de-todos');
  assert.equal(anclaDeGitHub('3. Qué alcanzas durante una visita, y qué no'), '3-qué-alcanzas-durante-una-visita-y-qué-no');
});

// Lo que dice el aviso de la búsqueda, párrafo a párrafo, con lo que dicen los
// demás manuales cuando llega.
test('el aviso de la búsqueda dice dónde sale lo buscado, aquí o en los demás', () => {
  const { parrafosDe, leidoDe } = modulo();
  // Lo que devuelve, de otro contexto (`cargar`), se trae a este para compararlo.
  const aqui = (x) => JSON.parse(JSON.stringify(x));
  const dice = (b, otros = null) => aqui(parrafosDe({ terminos: ['x'], enTodos: false, halladas: [], ...b }, otros).map(leidoDe));
  const gestor = { clave: 'gestor', titulo: 'Manual del Gestor' }, propietario = { clave: 'propietario', titulo: 'Manual del Propietario' };
  const tecnico = { clave: 'tecnico', titulo: 'Manual del Técnico' };
  assert.deepEqual(dice({ consulta: 'a b', terminos: [] }), ['«a b» no tiene ninguna palabra de dos letras o más: escribe al menos una para buscar.']);
  assert.deepEqual(dice({ consulta: 'huella', halladas: [{ texto: 'x' }, { texto: '' }] }), ['«huella» sale en 2 secciones de este manual:']);
  assert.deepEqual(dice({ consulta: 'huella', halladas: [{ texto: 'x' }] }), ['«huella» sale en una sección de este manual:']);
  assert.deepEqual(dice({ consulta: 'contraseña', halladas: [{ texto: '' }] }), ['«contraseña» sale, con otras palabras, en una sección de este manual:'], 'solo por sus claves');
  assert.deepEqual(dice({ consulta: 'nombramiento' }), ['«nombramiento» no sale en este manual.'], 'mientras se consultan los demás');
  assert.deepEqual(dice({ consulta: 'nombramiento' }, { hallados: [gestor, propietario], sinConsultar: [], consultados: 4 }),
    ['«nombramiento» no sale en este manual.', 'Sí sale en el Manual del Gestor y en el Manual del Propietario.']);
  assert.deepEqual(dice({ consulta: 'xilofonista' }, { hallados: [], sinConsultar: [], consultados: 4 }), ['«xilofonista» no sale en este manual.']);
  assert.deepEqual(dice({ consulta: 'x' }, { hallados: [], sinConsultar: [gestor, tecnico, propietario], consultados: 4 }),
    ['«x» no sale en este manual.', 'No se ha podido consultar el Manual del Gestor, el Manual del Técnico ni el Manual del Propietario: vuelve a buscar para intentarlo de nuevo.']);
  // Desde el índice se busca en todos, y la frase de la espera es la que cambia.
  assert.deepEqual(dice({ consulta: 'nombramiento', enTodos: true }), ['Buscando «nombramiento» en los manuales…']);
  assert.deepEqual(dice({ consulta: 'nombramiento', enTodos: true }, { hallados: [propietario], sinConsultar: [gestor], consultados: 5 }),
    ['«nombramiento» sale en el Manual del Propietario. No se ha podido consultar el Manual del Gestor: vuelve a buscar para intentarlo de nuevo.']);
  assert.deepEqual(dice({ consulta: 'x', enTodos: true }, { hallados: [], sinConsultar: [], consultados: 5 }), ['«x» no sale en ningún manual.']);
  assert.deepEqual(dice({ consulta: 'x', enTodos: true }, { hallados: [], sinConsultar: [gestor], consultados: 5 }),
    ['«x» no sale en los manuales que se han podido consultar. No se ha podido consultar el Manual del Gestor: vuelve a buscar para intentarlo de nuevo.']);
  assert.deepEqual(dice({ consulta: 'x', enTodos: true }, { hallados: [], sinConsultar: [gestor, tecnico], consultados: 2 }),
    ['No se ha podido consultar ningún manual: vuelve a buscar para intentarlo de nuevo.']);
  // Cada manual donde sale es un enlace a su búsqueda, entera.
  const [, donde] = parrafosDe({ consulta: 'firma y olvido', terminos: ['firma', 'olvido'], enTodos: false, halladas: [] }, { hallados: [gestor], sinConsultar: [], consultados: 4 });
  assert.ok(donde.deLosDemas);
  assert.deepEqual(aqui(donde.trozos.filter(t => t.href)), [{ texto: 'el Manual del Gestor', href: '#/manual/gestor?buscar=firma%20y%20olvido' }]);
});
