import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  bandaEscrita, caza, EXCEPCIONES, faltasDe, fuera, GENEROS, margenDe, seAleja, loQuePasa, medir, oracionesDe, palabrasDe, prosaDe, seccionesDe, silabasDe,
  sinCitas, textoVisible, VETOS
} from '../../herramientas/estilo.mjs';

// La herramienta del estilo (`herramientas/estilo.mjs`): que cada detector
// detecta. Las reglas de sí o no las aplica `compila` a todo el repositorio;
// aquí se prueba cómo leen un texto, y la medida de los rasgos de frecuencia,
// con textos cuya cuenta se hace a mano.

test('cada regla caza su ejemplo de lo que no se escribe, y ninguna el de lo que sí', () => {
  for (const v of VETOS) {
    assert.ok(caza(v, v.no), `«${v.que}» no caza «${v.no}»`);
    for (const w of VETOS) assert.ok(!caza(w, v.si), `«${w.que}» caza «${v.si}»`);
  }
  // «Hay que», en todos sus tiempos.
  for (const t of ['haya', 'había', 'hubo', 'habrá', 'habría', 'hubiera']) assert.equal(faltasDe([['x.md', `Ese día ${t} que mirarlo.`]]).faltas.length, 1, t);
});

// Los textos van partidos a ochenta columnas, y un giro cae a veces entre dos
// renglones: en un documento o en un comentario de barras, de asterisco o de
// almohadilla. Entre dos párrafos no lo hay.
test('un giro partido entre dos renglones se caza igual, y entre dos párrafos no', () => {
  const de = (fichero, texto) => faltasDe([[fichero, texto]]).faltas;
  for (const [fichero, texto] of [['x.md', 'Así, hay\nque mirarlo.'], ['x.ts', '// Así, hay\n  // que mirarlo.'],
    ['x.css', '/* Así, hay\n * que mirarlo. */'], ['x.yml', '# Así, hay\n# que mirarlo.']]) {
    assert.deepEqual(de(fichero, texto), [`${fichero}:1: «hay que», sin decir quién («hay que»)`]);
  }
  assert.equal(de('x.ts', '// Con\n// todo, nadie lo ve.').length, 1);
  assert.equal(de('x.md', 'Abre un pull\nrequest.').length, 1);
  assert.deepEqual(de('x.md', 'Los que hay\n\nque nadie mira.'), []);
});

test('las reglas no cazan lo que solo se parece', () => {
  const de = (texto) => faltasDe([['x.ts', texto]]).faltas;
  // «ir a» con un sustantivo detrás, o un verbo de movimiento con su propósito.
  assert.deepEqual(de('Va a cualquier casa. Se va para acceder a una casa. Ir a votar.'), []);
  // El subjuntivo en «-se» no es la fase, ni lo que pase, ni una palabra del
  // código.
  assert.deepEqual(de('La fase, la clase y lo que pase o se retrase, véase el libro. text-transform: uppercase; case 1: toLowerCase(); comicioEnFase'), []);
  assert.equal(de('Si fuese así, lo dijese o lo leyesen.').length, 3);
  // La raya suelta de un título, la de una celda vacía y el guion.
  assert.deepEqual(de("Zovilop: DEMO de Polivoz — Diálogo democratizador; '—'; bien-estar"), []);
  // «halla» de hallar, no de «hallarse»; «implementa»; «tan» comparativo.
  assert.deepEqual(de('Lo que halla la búsqueda. No lo implementa tal cual. Tan largo como el otro.'), []);
  // La marca de una excepción en los documentos, «además de» y un valor del
  // código.
  assert.deepEqual(de("Dentro pese al\námbito. Además\n// del buzón, el tablón. const lado = 'ambos';"), []);
  assert.equal(de('Nadie —tampoco tú— lo ve.').length, 2, 'una raya que abre y otra que cierra');
  assert.equal(de('La letra —`sello` en un código, cifras en `cifras-N`— va aparte.').length, 2, 'también junto a un código');
  // «Cosa», tras una cifra, en el nombre de una clase o en un comentario.
  assert.deepEqual(faltasDe([['x.md', 'Dos cosas. Sabe cinco\ncosas, por este orden.'],
    ['src/components/x.ts', "// Una cosa.\nconst a = 'ficha-cosa';"]]).faltas, []);
});

test('una regla caza también las demás formas de lo que veta', () => {
  const de = (texto) => faltasDe([['manuales/x.md', texto]]).faltas.length;
  for (const no of ['El Gestor procede al cotejo.', 'Dependiendo del rol, el botón cambia.', 'El comicio del cual sale el censo.', 'Los Gestores juegan un papel central.',
    'Un amplio abanico de opciones.', 'Nadie — tampoco tú — los conoce.', 'Nadie — tampoco\ntú — los conoce.', 'Los roles, p.ej. el Gestor.', 'El núm. 12 del censo.', 'Está en la pág.12.', 'Una ratio de 10 – 30.', 'Una ratio de 10-30.',
    'Abre Comunicación › Avisos de la casa.']) assert.equal(de(no), 1, no);
  for (const si of ['El acta procede del servicio.', 'Un título — su subtítulo\n\nOtro — el suyo', '- Uno — a\n- Dos — b', '| a — b | c — d |', 'El 2026-10-12, a las 12:00-13:00, con SHA-256.'])
    assert.equal(de(si), 0, si);
});

test('lo que va entre comillas, en un bloque de cita o en el código de un documento no cuenta', () => {
  const md = 'Uno.\n\n> Todavía no.\n\nNi «todavía» ni `todavía`.\n\n```\ntodavía\n```\n\nPero sí todavía.\n';
  assert.deepEqual(faltasDe([['x.md', md]]).faltas, ['x.md:11: «todavía», por «aún» («todavía»)']);
  // En el código, las comillas inversas son plantillas, que se leen.
  assert.deepEqual(faltasDe([['x.ts', 'const a = `todavía`;']]).faltas, ['x.ts:1: «todavía», por «aún» («todavía»)']);
  assert.equal(faltasDe([['x.ts', '<blockquote>Todavía no.</blockquote>']]).faltas.length, 0);
  // Y borrar las citas no mueve los renglones ni las columnas.
  const t = 'a «b\nc» d';
  assert.equal(sinCitas(t).length, t.length);
  assert.equal(sinCitas(t).split('\n').length, 2);
  // Una comilla suelta en el código no abre una cita que acabe en otra, varios
  // párrafos después: lo de en medio se mira.
  assert.deepEqual(faltasDe([['x.ts', "const a = 'dice «';\n\n// Todavía no.\n\nconst b = 'así»';"]]).faltas, ['x.ts:3: «todavía», por «aún» («Todavía»)']);
});

// Lo que se ve en una pantalla: el texto de la plantilla y las frases que arma
// el código, sin el resto del código, las etiquetas, los bloques de control, lo
// que solo se oye ni lo que no se oye. Y sin mover los renglones.
test('de un componente se mira solo lo que se ve: su plantilla y las frases que arma su código', () => {
  const componente = [
    "const a = f(1); // un comentario; con signos",
    '@Component({ template: `',
    '  <p [class]="x > 1 ? (y) : z" (click)="hacer(1); otra()">Se cierra el lunes; vota antes.</p>',
    "  @if (cuenta(); as c) { {{ c ? 'uno' : '(dos)' }} } @else { Nada. }",
    '  @let total = suma(a, b);',
    '  <span class="sr-only"> (se abre en otra pestaña)</span><p aria-hidden="true">√(a · b)</p>',
    '  12&nbsp;%; (el inciso)',
    `  <app-nota titulo="Una nota; otra" [frase]="c ? 'Se ve; esta' : 'clave;'" aria-label="Cerrar (Esc)" class="flex gap-2" />`,
    '` })',
    "const b = `${n} del censo (${x ? `el ${y}` : 'la;'})`, c = partes.join('; ');",
    "const d = 'flex gap-2', e = '(prefers-reduced-motion: reduce)', f = 'a[href], button:not(:disabled), tr';"
  ].join('\n');
  const visto = textoVisible(componente, 'x.component.ts');
  assert.equal(visto.length, componente.length, 'borra sin mover nada');
  assert.deepEqual(visto.split('\n').map((l) => l.replace(/\s+/g, ' ').trim()),
    ['', '', 'Se cierra el lunes; vota antes.', '{ uno (dos) } { Nada. }', '', '', '12 %; (el inciso)', 'Una nota; otra Se ve; esta', '',
      'del censo ( ) ;', '']);
  const signos = VETOS.find((v) => v.visible && v.que.includes('punto y coma'));
  assert.deepEqual(faltasDe([['src/components/x.component.ts', componente]], [signos]).faltas.map((f) => f.split(':').slice(0, 2).join(':')),
    [3, 4, 7, 7, 8, 8, 10, 10].map((renglon) => `src/components/x.component.ts:${renglon}`));
  // De un manual, todo; de la página, su cuerpo sin guiones ni estilos.
  assert.equal(textoVisible('Uno; dos.', 'x.md'), 'Uno; dos.');
  assert.deepEqual(textoVisible('<style>a{b:c;}</style><p>Hola; adiós</p><script>x();</script>', 'index.html').replace(/\s+/g, ' ').trim(), 'Hola; adiós');
  // La fórmula, con sus signos, y el «(UTC)» de una columna no son incisos.
  assert.deepEqual(faltasDe([['src/components/x.component.ts', 'template: `<th>Fecha (UTC)</th><p>(a + 1) entre (b + 1)</p>`']], [signos]).faltas, []);
  // De un servicio, las frases que compone para ellas, y no sus nombres ni sus
  // comentarios.
  assert.deepEqual(faltasDe([['src/services/x.ts', "const cosas = 1; // Una cosa.\nconst b = `Firma una cosa en ${casa}, con el 60%.`;"]]).faltas.map((f) => f.match(/\(«(.*)»\)$/)[1]), ['cosa', '0%']);
  // El armazón y las rutas también son pantalla.
  for (const f of ['src/app.component.ts', 'src/app.routes.ts']) assert.equal(faltasDe([[f, 'template: `<p>Uno; dos.</p>`']], [signos]).faltas.length, 1, f);
});

test('las voces ficticias del contenido sembrado escriben a su manera, y sus comentarios, no', () => {
  const texto = "// Todavía no.\n['Ana', '¡Sólo pedimos que nuestra sala abra los sábados!'],";
  assert.deepEqual(faltasDe([['src/services/datos-demo.ts', texto]]).faltas, ['src/services/datos-demo.ts:1: «todavía», por «aún» («Todavía»)']);
  assert.equal(faltasDe([['src/services/otro.ts', texto]]).faltas.length, 4);
});

test('una excepción deja pasar solo su texto, en su fichero, y se sabe si se ha usado', () => {
  const exc = [{ fichero: 'a.ts', texto: 'eso sí, claro', porque: 'prueba' }, { fichero: 'a.ts', texto: 'nunca está', porque: 'prueba' }];
  const { faltas, usadas } = faltasDe([['a.ts', 'Algo, eso sí, claro.\nY otra, eso sí.'], ['b.ts', 'eso sí, claro']], VETOS, exc);
  assert.deepEqual(faltas, ['a.ts:2: «eso sí», que sobra («eso sí»)', 'b.ts:1: «eso sí», que sobra («eso sí»)']);
  assert.deepEqual([...usadas], [0]);
  assert.ok(EXCEPCIONES.every((e) => e.fichero && e.texto && e.porque));
});

test('las oraciones acaban en punto, interrogación o exclamación, y no en «vs.», una cifra ni un fichero', () => {
  assert.deepEqual(oracionesDe('Gana A vs. B por dos votos. Luego, otra. ¿Y la tercera? Sí: 12.345 votos, el 2,5 %. Mira README.md y sigue.'),
    ['Gana A vs. B por dos votos.', 'Luego, otra.', '¿Y la tercera?', 'Sí: 12.345 votos, el 2,5 %.', 'Mira README.md y sigue.']);
  assert.deepEqual(palabrasDe('El 2,5 % de 12.345 votos, en «la» casa.'), ['El', '2,5', 'de', '12.345', 'votos', 'en', 'la', 'casa']);
  // Una huella o un eslabón, entero o recortado, cuenta como una palabra; una
  // palabra o una cifra que solo lleva letras o cifras de la «a» a la «f», no.
  assert.deepEqual(palabrasDe(`Su huella es ${'fa46858a'.repeat(8)} y su eslabón, 4e661a9ccedfb0b6…; cada 12345678 votos.`),
    ['Su', 'huella', 'es', 'fa46858a'.repeat(8), 'y', 'su', 'eslabón', '4e661a9ccedfb0b6', 'cada', '12345678', 'votos']);
});

test('las sílabas salen de los diptongos y los hiatos', () => {
  const cuenta = [['comicio', 3], ['Participante', 5], ['aéreo', 4], ['país', 2], ['guion', 1], ['que', 1], ['quien', 1],
    ['aguijón', 3], ['pingüino', 3], ['leer', 2], ['muy', 1], ['hoy', 1], ['Uruguay', 3], ['ahí', 2], ['búho', 2],
    ['construcción', 3], ['ya', 1], ['mayo', 2], ['y', 1], ['día', 2], ['buey', 1]];
  for (const [palabra, n] of cuenta) assert.equal(silabasDe(palabra), n, palabra);
});

test('la medida cuenta lo que se cuenta a mano', () => {
  const parrafos = [
    { texto: 'Cuando votas, la pareja sale del sorteo. Votando así, cada voto cuenta igual; nadie lo cambia: queda escrito.', suelto: false },
    { texto: 'Es muy sencillo (y rápido), y claramente público.', suelto: true }
  ];
  const m = medir(parrafos, 10);
  assert.equal(m.oraciones, 3);
  assert.equal(m.palabras, 26);
  assert.equal(m.media, 26 / 3);
  // Con siete, once y ocho palabras, la desviación típica es de 1,7.
  assert.equal(m.variacion.toFixed(1), '19.6');
  assert.equal(medir([]).variacion, 0);
  // «Votando» es gerundio y «Cuando» no; «claramente», adverbio en «-mente».
  assert.equal(m.gerundios, 1000 / 26);
  assert.equal(m.mente, 1000 / 26);
  assert.equal(m.intensificadores, 1000 / 26);
  // Tres comas y tres puntos entre diez pausas: con ellos, un punto y coma,
  // unos dos puntos y los dos paréntesis.
  assert.equal(m.comaYPunto, 60);
  // «Cuando votas,» y «Votando así,» abren con dos palabras y coma.
  assert.equal(m.aperturas, 200 / 3);
  assert.equal(m.sobreElTope, 1);
  // El elemento de lista no cuenta para la media de los párrafos.
  assert.equal(m.parrafo, 18);
  // Ninguno pasa de tres oraciones; uno de cuatro, sí, y se lista con el tope
  // de un bloque de la interfaz.
  assert.equal(m.bloquesLargos, 0);
  const cuatro = { texto: 'Uno. Dos. Tres. Cuatro.', suelto: false };
  assert.equal(medir([cuatro], 10).bloquesLargos, 1);
  assert.deepEqual(loQuePasa('x.ts', [cuatro], 35, 3), ['x.ts: bloque de 4 oraciones: «Uno. Dos. Tres. Cuatro.»']);
  assert.deepEqual(loQuePasa('x.md', [cuatro], 50), []);
  assert.ok(m.inflesz > 50 && m.inflesz < 100);
});

test('la prosa de un documento deja fuera títulos, bloques generados, tablas, código y citas, y la de una plantilla, rótulos, botones y lo que solo oye el lector de pantalla', () => {
  const md = '# Título\n\n<!-- indice:inicio -->\n- [Una sección](#una-sección)\n<!-- indice:fin -->\n\n  <!-- criticas:inicio -->\n  `firma`.\n  <!-- criticas:fin -->\n\nUn párrafo con `código` y «una cita», partido\nen dos renglones.\n\n| a | b |\n|---|---|\n\n- Un elemento.\n';
  assert.deepEqual(prosaDe('x.md', md, GENEROS[1]), [
    { texto: 'Un párrafo con Cita y Cita, partido en dos renglones.', suelto: false },
    { texto: 'Un elemento.', suelto: true }
  ]);
  // Tampoco cuenta el rótulo en negrita que abre un párrafo o un elemento, y sí
  // la oración que va entera en negrita.
  assert.deepEqual(prosaDe('x.md', '**El reparto.** Compiten todas.\n\n- **Por qué.** Así cuenta.\n- **Nadie vota dos veces.** Ni tres.\n', GENEROS[1]).map((p) => p.texto),
    ['Compiten todas.', 'Así cuenta.', 'Nadie vota dos veces. Ni tres.']);
  const componente = "@Component({\n  template: `\n    <h2>Un título</h2>\n    <p>Lo que dice <strong>{{ x }}</strong> la sala.<span class=\"sr-only\">, ya se cerró</span></p>\n    <button>Votar</button>\n    <ul><li>Uno, y dos.</li></ul>\n    <app-cartel titulo=\"Se cerró\"><app-icono icono /> El cartel. <p nota>Su nota.</p><a accion href=\"#\">Volver</a></app-cartel>\n  `\n})\nconst A = 'una cadena larga con seis palabras o más';";
  assert.deepEqual(prosaDe('x.ts', componente, GENEROS[2]).map((p) => p.texto),
    ['Lo que dice Cita la sala.', 'Uno, y dos.', 'Su nota.', 'El cartel.', 'una cadena larga con seis palabras o más']);
  // Un bloque de control pegado a una interpolación no deja su cabeza, y una
  // lista de clases escrita en el código no es una frase.
  const bloques = "@Component({\n  template: `\n    <p>Desde el @for (t of d.cuando; track $index) {{{ t }}} lunes.</p>\n"
    + "    <p>Lo dice @if (a) {<a>{{ x }}</a>} @else {{{ y }}} aquí.</p>\n  `\n})\n"
    + "const B = 'shrink-0 w-6 h-6 rounded-full flex items-center justify-center ';\nconst C = '@container flex flex-wrap gap-x-6 gap-y-4';";
  assert.deepEqual(prosaDe('x.ts', bloques, GENEROS[2]).map((p) => p.texto), ['Desde el Cita lunes.', 'Lo dice Cita aquí.']);
  // La oración que empieza por una cita o por código abre otra: la cita cuenta
  // como una palabra, y con mayúscula, como su primera letra.
  const dosOraciones = 'Las reglas son las de todos.\n«Añadir las fechas a mi agenda», en Inicio, lleva al calendario. `npm run dev` lo sirve.';
  assert.deepEqual(prosaDe('x.md', dosOraciones, GENEROS[1]).flatMap((p) => oracionesDe(p.texto)),
    ['Las reglas son las de todos.', 'Cita, en Inicio, lleva al calendario.', 'Cita lo sirve.']);
});

test('un documento se mide entero o por sus secciones, y lo que pasa del tope se lista con su principio', () => {
  const md = 'Antes del primero.\n\n## Uno\n\nLo de uno.\n\n## Dos\n\nLo de dos.\n';
  assert.equal(seccionesDe(md, 'x.md'), md);
  assert.equal(seccionesDe(md, { fichero: 'x.md', solo: ['Dos'] }), '## Dos\n\nLo de dos.\n');
  assert.equal(seccionesDe(md, { fichero: 'x.md', sin: ['Dos'] }), 'Antes del primero.\n\n## Uno\n\nLo de uno.\n\n');
  assert.deepEqual(loQuePasa('x.md', [{ texto: 'Corta. Esta oración es larga de verdad porque lleva muchas palabras seguidas sin pausa.', suelto: false }], 10),
    ['x.md: oración de 13 palabras: «Esta oración es larga de verdad porque lleva muchas palabras seguidas sin…»']);
  // También el elemento de una lista, que se busca suelto y se lee entero.
  const seis = { texto: 'Una. Dos. Tres. Cuatro. Cinco. Seis.', suelto: true };
  assert.equal(medir([seis]).parrafosLargos, 1);
  assert.deepEqual(loQuePasa('x.md', [seis], 10), ['x.md: párrafo de 6 palabras y 6 oraciones: «Una. Dos. Tres. Cuatro. Cinco. Seis.»']);
});

test('las bandas se escriben con palabras, y se sabe si una medida sale de la suya', () => {
  assert.equal(bandaEscrita([18, 21], ''), 'de 18 a 21');
  assert.equal(bandaEscrita([75, 85], '%'), 'del 75 % al 85 %');
  assert.equal(bandaEscrita([null, 5], '%'), 'hasta el 5 %');
  assert.equal(bandaEscrita([null, 1], '‰'), 'menos de 1 ‰');
  assert.equal(bandaEscrita({ hacia: 1 }, '‰'), 'en torno a 1 ‰');
  assert.equal(bandaEscrita([null, 0], '', 'ninguno'), 'ninguno');
  assert.ok(fuera(22, [18, 21]) && fuera(17, [18, 21]) && !fuera(20, [18, 21]) && !fuera(9, { hacia: 1 }));
  // El margen, la décima parte de lo que va del percentil 5 al 95; y lo que se
  // aleja de la banda más que él, también desde dentro.
  assert.equal(margenDe(Array.from({ length: 21 }, (_, i) => i)), 1.8);
  assert.ok(seAleja(22, 24, [18, 21], 1) && seAleja(66, 62, [65, 80], 1) && !seAleja(22, 22.5, [18, 21], 1)
    && !seAleja(60, 63, [65, 80], 1) && !seAleja(9, 12, { hacia: 1 }, 0));
});

test('la orden mide por género, y para ante lo que no conoce', () => {
  const ORDEN = fileURLToPath(new URL('../../herramientas/estilo.mjs', import.meta.url));
  const ejecutar = (...a) => spawnSync(process.execPath, [ORDEN, ...a], { encoding: 'utf8', timeout: 60000 });
  const bien = ejecutar('--solo', 'manuales');
  assert.equal(bien.status, 0, bien.stderr);
  assert.match(bien.stdout, /^Los manuales: 5 documentos, \d+ palabras y \d+ oraciones$/m);
  assert.match(bien.stdout, /Palabras por oración \(media\) +[\d,]+ +de 14 a 17/);
  // Sin git, como en el ZIP de GitHub, las pantallas también se miden.
  const sinGit = spawnSync(process.execPath, [ORDEN, '--solo', 'pantallas'], { encoding: 'utf8', timeout: 60000, env: { ...process.env, GIT_DIR: 'no-es-un-repositorio' } });
  assert.match(sinGit.stdout, /^Las demás pantallas: \d+ documentos/m, sinGit.stderr);
  assert.equal(ejecutar('--solo', 'novelas').status, 2);
  assert.equal(ejecutar('--desde', 'no-existe-esta-rama').status, 2);
  // También con lo que `git` tomaría por una opción suya.
  assert.equal(ejecutar('--desde=--output=/dev/null').status, 2);
});
