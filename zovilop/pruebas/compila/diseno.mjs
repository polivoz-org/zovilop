// `compila`, el sistema de diseño: que cada clase citada produzca una regla, y
// que los colores, las formas, los estados y los iconos salgan de las piezas y
// de la hoja de tokens, y no se escriban a mano.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { salvo } from '../comun.mjs';
import { construido, deCorrido, desdeAqui, enElFuente, ficheros, ficherosConElIndice, fuenteDe, hoja, indice, leer, ninguno, ok, PAQUETE, rutas, sinProsa } from './base.mjs';
import { COLOR_BARRA, FUNDIDO_DEL_TEMA_MS } from '../../src/components/ui/aparato.ts';

// Lo encontrado (`enElFuente`), junto por fichero: cuánto hay en él, y qué. Y
// los ficheros donde está, cada uno una vez.
const ficherosDe = (hallazgos) => [...new Set(hallazgos.map(([f]) => f))];
const porFichero = (hallazgos) => ficherosDe(hallazgos).map((f) => {
  const suyos = hallazgos.filter(([g]) => g === f).map(([, hallado]) => hallado);
  return `${f} (${suyos.length}: ${[...new Set(suyos)].slice(0, 6).join(' ')})`;
});
// Una etiqueta encontrada, abreviada, con su fichero.
const abreviado = ([f, { etiqueta, atributos }]) => `${f}: <${etiqueta}${deCorrido(atributos).slice(0, 60)}…>`;

// Tailwind no avisa de una clase que no existe: no la genera. Un
// `border-slate-150` dejaría el borde casi negro.
//
// Lo que se compone en tiempo de ejecución no se mira.
//
// La hoja compilada solo existe si compiló. Si no, lo que la necesita se salta
// diciéndolo, como los bloques que leen el paquete: un ENOENT taparía la causa
// y se llevaría por delante lo que solo lee el fuente.
console.log('\n— Y cada clase que citan las plantillas produce alguna regla —');
// La hoja compilada, sin las barras con que Tailwind escapa `:` y `[`.
const css = !construido ? null : readdirSync(PAQUETE, { recursive: true }).filter(f => f.endsWith('.css'))
  .map(f => readFileSync(join(PAQUETE, f), 'utf8')).join('\n').replace(/\\/g, '');
const conLaHoja = (que, comprobar) => css === null
  ? console.log(`  (sin hoja compilada que leer: no se mira ${que}, y la compilación ya consta como fallida)`)
  : comprobar();
// Cada bloque de una hoja, por su cabecera, con las de los que lo envuelven
// (`pila`), de fuera adentro. Sin la prosa.
const bloquesDeLaHoja = (css) => {
  const bloques = [], pila = [];
  let tramo = '';
  for (const c of sinProsa(css)) {
    if (c === '{') {
      const cabeza = deCorrido(tramo.trim());
      bloques.push({ cabeza, pila: [...pila] });
      pila.push(cabeza);
      tramo = '';
    } else if (c === '}') { pila.pop(); tramo = ''; }
    else if (c === ';') tramo = '';
    else tramo += c;
  }
  return bloques;
};
const fuentes = ficherosConElIndice.map(([, texto]) => texto);
// La regla de una clase: su selector, escapado, y nada pegado detrás.
const reglaDe = (clase) => new RegExp('\\.' + clase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\w-])');
const generaRegla = (clase) => reglaDe(clase).test(css ?? '');
// Las de `class="…"` y las de los enlaces `[class.X]`, que ponen o quitan una
// clase sola: una errata en ellas (`[class.max-sm:hiden]`) tampoco generaría
// nada. El nombre del enlace llega hasta `]=`, porque la clase puede llevar sus
// propios corchetes (`sm:flex-[1_1_max-content]`).
const CLASE_ENLAZADA = /\[class\.([^\s=]+?)\]\s*=/g;
const enlazadas = (texto) => [...texto.matchAll(CLASE_ENLAZADA)].map(m => m[1]);
// `group/algo` y `peer/algo` son marcadores con nombre, sin regla propia.
const clasesCitadas = (texto) => [...[...texto.matchAll(/\bclass="([^"]*)"/g)].flatMap(m => m[1].split(/\s+/))
  .filter(c => c && !c.includes('{') && !/^(group|peer)\//.test(c)), ...enlazadas(texto)];
const citadas = new Set(fuentes.flatMap(clasesCitadas));
ok(citadas.size > 300, `${citadas.size} clases distintas citadas en las plantillas, también en sus enlaces \`[class.X]\``);
ok(clasesCitadas('<p class="a sm:b" [class.max-sm:hiden]="x" [class.sm:flex-[1_1_max-content]]="y">').join() === 'a,sm:b,max-sm:hiden,sm:flex-[1_1_max-content]',
   '  y el lector toma las de `class="…"` y las de cada enlace, también con sus propios corchetes');
// La regla de una clase puede ir en los `styles` de su componente, que viajan
// en el JavaScript y no en la hoja.
const estilosDeLosComponentes = ficheros.filter(([f]) => f.endsWith('.ts'))
  .flatMap(([, texto]) => [...texto.matchAll(/\bstyles:\s*\[?\s*`([^`]*)`/g)].map(m => m[1])).join('\n');
const tieneRegla = (clase) => generaRegla(clase) || reglaDe(clase).test(estilosDeLosComponentes);
conLaHoja('si producen alguna regla', () => {
  ninguno([...citadas].filter(c => !tieneRegla(c)), 'todas producen alguna regla, en la hoja o en los estilos de su componente', '; sin regla: ');
  ok(!tieneRegla('max-sm:hiden') && tieneRegla('max-sm:hidden'),
     '  y el detector ve sin regla la errata de un enlace, y con ella la que existe');
});
// Un tono de la paleta, con su variante y su opacidad (`dark:bg-rose-900/50`),
// esté donde esté: también en una clase devuelta desde TypeScript, que no va en
// un `class="…"`. Las familias son las de Tailwind y la arena, la única propia
// de la hoja: sus tonos tampoco se nombran fuera de los tokens.
const PALETA = 'slate|gray|zinc|neutral|stone|mauve|olive|mist|taupe|arena|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose';
const TONO = new RegExp(
  `(?:[a-z-]+:)*(?:bg|text|border|ring|divide|from|via|to|outline|decoration|fill|stroke|accent|caret|shadow)-(?:${PALETA})-\\d{2,3}(?:\\/\\d{1,3})?`, 'g');
conLaHoja('si el buscador reconoce las clases sin regla', () => {
  ok(!generaRegla('col-shrink') && !generaRegla('border-slate-150'),
     'y el buscador reconoce como ausentes dos clases que no existen');
});
// Las escalas de fábrica que el sistema sustituye se vacían en la hoja: si no,
// una `text-sm` olvidada en una plantilla generaría su regla y pasaría el
// detector de arriba. Se mira en la hoja sin compilar: en la compilada, lo que
// ninguna plantilla cita no tiene regla nunca.
ninguno(['text', 'radius', 'shadow'].filter((escala) => !new RegExp(`--${escala}-\\*:\\s*initial;`).test(sinProsa(hoja))),
        'la hoja vacía las escalas de fábrica: `text-sm`, `rounded-lg` y `shadow-sm`, escritas en una plantilla, no generarían regla, y el detector las señalaría', '; sin vaciar: ');
// Sin el modificador `g`: `test` con `g` recuerda dónde acabó la vez anterior.
const RECONOCE = new RegExp(TONO.source);
ok(RECONOCE.test('border-slate-150') && RECONOCE.test('dark:bg-rose-900/50') && !RECONOCE.test('border-slate'),
   'y el de tonos reconoce como tal el que se inventó, con variante y opacidad');

// Las plantillas nombran papeles (`bg-superficie`, `text-texto-suave`,
// `border-borde-control`) y la hoja los resuelve a la paleta en cada tema. Un
// tono escrito a mano obliga a mantener su tema oscuro aparte. Lo mismo en las
// reglas de la hoja.
//
// Las máscaras de las pestañas escriben `#000` como opacidad y no cuentan.
console.log('\n— La paleta, solo en la hoja de tokens —');
{
  const ESCRITO = new RegExp(`#[0-9a-fA-F]{3,8}\\b|\\b(?:rgba?|hsla?|oklch|oklab)\\([^)]*\\)|var\\(--color-(?:${PALETA}|white|black)(?:-\\d{2,3})?\\)`, 'g');
  // La hoja sin sus cuatro bloques de tokens (`@theme static`, `.dark` y los
  // dos de más contraste), único sitio donde se nombra la paleta.
  const fueraDeLosTokens = (css) => sinProsa(css)
    .replace(/@theme static\s*\{[\s\S]*?\n\}/, '')
    .replace(/@layer base\s*\{\s*\.dark\s*\{[\s\S]*?\n {2}\}\n\}/, '')
    .replace(/@layer base\s*\{\s*@media \(prefers-contrast: more\)\s*\{[\s\S]*?\n {2}\}\n\}/, '');
  const enLaHoja = (css) => [TONO, ESCRITO].flatMap(re => fueraDeLosTokens(css).match(re) ?? []).filter(c => c !== '#000');
  ninguno(porFichero([...enElFuente(texto => texto.match(TONO) ?? [], ficherosConElIndice), ...enLaHoja(hoja).map(c => ['src/styles.css', c])]),
          'ningún fichero escribe un tono de la paleta fuera de la hoja de tokens');

  // Un `var(--color-…)` mal escrito deja el token vacío y la utilidad pinta
  // transparente sin avisar.
  conLaHoja('si los colores que lee la hoja existen en la compilada', () => {
    const declarados = new Set([...css.matchAll(/(--color-[\w-]+)\s*:/g)].map(m => m[1]));
    const leidos = [...new Set([...hoja.matchAll(/var\((--color-[\w-]+)\)/g)].map(m => m[1]))];
    const sinDeclarar = leidos.filter(v => !declarados.has(v));
    ok(leidos.length > 20 && sinDeclarar.length === 0, `y los ${leidos.length} colores que lee la hoja existen en la compilada${salvo(sinDeclarar, ', salvo ')}`);
  });

  const muestra = '@theme static {\n  --color-x: var(--color-slate-100);\n}\n@layer base {\n  @media (prefers-contrast: more) {\n    .dark { --color-x: var(--color-slate-300); }\n  }\n}\n.a { color: #94a3b8; mask-image: linear-gradient(#000, transparent); }\n.b { @apply text-slate-500; }';
  ok(enLaHoja(muestra).length === 2, `y el detector cuenta lo escrito en las reglas y no lo de los tokens (${enLaHoja(muestra).length} de 2)`);
}

// La hoja mezcla dos familias de neutros con una regla: los fondos y lo que
// se posa en ellos, de una; el texto y el primario, de la otra. Arena
// (`arena`, la paleta propia) con texto de pizarra (`slate`) en el claro; al
// revés en la tinta. Lo que oscurece es pizarra en los dos temas, salvo la
// sombra de la tinta, negra.
//
// Se leen los cuatro bloques de tokens y cada neutro ha de nombrar solo la
// familia de su papel. El resaltado de búsqueda queda fuera. Un neutro que no
// esté en la tabla la hace fallar: el papel de un token se decide al declararlo.
console.log('\n— Y cada neutro, de la familia de su papel —');
{
  const PAPELES = {
    'los fondos': ['fondo', 'superficie', 'superficie-hundida', 'superficie-honda', 'realce'],
    'lo que se posa en ellos': ['borde', 'borde-control', 'seleccion', 'texto-suave'],
    'el texto y el primario': ['texto', 'primario'],
    'lo que va encima del primario o del acento': ['sobre-primario', 'sobre-acento'],
    'lo que oscurece': ['velo', 'velo-opaco', 'escenario'],
    'la sombra': ['sombra', 'sombra-amplia']
  };
  const FAMILIAS = {
    claro: { 'los fondos': ['arena'], 'lo que se posa en ellos': ['arena'], 'el texto y el primario': ['slate'],
      'lo que va encima del primario o del acento': ['arena'], 'lo que oscurece': ['slate'], 'la sombra': ['slate'] },
    tinta: { 'los fondos': ['slate'], 'lo que se posa en ellos': ['slate'], 'el texto y el primario': ['arena'],
      'lo que va encima del primario o del acento': ['slate'], 'lo que oscurece': ['slate'], 'la sombra': ['black'] }
  };
  const FUERA = ['resaltado', 'sobre-resaltado'];
  const NEUTRO = /var\(--color-(slate|gray|zinc|neutral|stone|mauve|olive|mist|taupe|arena|white|black)\b/g;
  // Los cuatro bloques, por su forma en la hoja: el `@theme static`, la tinta
  // de `@layer base` y los dos de más contraste.
  const bloques = (css) => {
    const limpio = sinProsa(css);
    const contraste = limpio.match(/@layer base\s*\{\s*@media \(prefers-contrast: more\)\s*\{([\s\S]*?)\n {2}\}\n\}/)?.[1] ?? '';
    return [
      ['claro', 'claro', limpio.match(/@theme static\s*\{([\s\S]*?)\n\}/)?.[1] ?? ''],
      ['tinta', 'tinta', limpio.match(/@layer base\s*\{\s*\.dark\s*\{([\s\S]*?)\n {2}\}\n\}/)?.[1] ?? ''],
      ['claro, con más contraste', 'claro', contraste.match(/:root:not\(\.dark\)\s*\{([\s\S]*?)\n {4}\}/)?.[1] ?? ''],
      ['tinta, con más contraste', 'tinta', contraste.match(/\.dark\s*\{([\s\S]*?)\n {4}\}/)?.[1] ?? '']
    ];
  };
  const papelDe = (token) => Object.keys(PAPELES).find((p) => PAPELES[p].includes(token));
  const revisar = (css) => {
    const faltas = [], vistos = new Set();
    let declaraciones = 0, leidos = 0;
    for (const [nombre, tema, texto] of bloques(css)) {
      if (texto) leidos++;
      for (const [, token, valor] of texto.matchAll(/--color-([\w-]+)\s*:\s*([^;]+);/g)) {
        const familias = [...new Set([...valor.matchAll(NEUTRO)].map((m) => m[1]))];
        if (!familias.length || FUERA.includes(token)) continue;
        declaraciones++;
        vistos.add(token);
        const papel = papelDe(token);
        if (!papel) { faltas.push(`${nombre}: --color-${token}, un neutro sin papel en la tabla`); continue; }
        const ajenas = familias.filter((f) => !FAMILIAS[tema][papel].includes(f));
        if (ajenas.length) faltas.push(`${nombre}: --color-${token}, de ${papel}, nombra ${ajenas.join(' y ')} y no ${FAMILIAS[tema][papel].join(' o ')}`);
      }
    }
    return { faltas, declaraciones, tokens: vistos.size, leidos };
  };
  const r = revisar(hoja);
  ok(r.leidos === 4 && r.tokens === Object.values(PAPELES).flat().length && r.faltas.length === 0,
     `los ${r.tokens} neutros de la tabla, declarados ${r.declaraciones} veces en los ${r.leidos} bloques de tokens, son cada uno de la familia de su papel${salvo(r.faltas, ': ', '; ')}`);
  const muestra = '@theme static {\n  --color-texto: var(--color-arena-900);\n  --color-nuevo: var(--color-slate-100);\n'
    + '  --color-sobre-resaltado: var(--color-slate-900);\n  --color-exito: var(--color-emerald-800);\n}\n'
    + '@layer base {\n  .dark {\n    --color-fondo: var(--color-slate-950);\n  }\n}\n'
    + '@layer base {\n  @media (prefers-contrast: more) {\n    :root:not(.dark) {\n      --color-borde: var(--color-arena-500);\n    }\n'
    + '    .dark {\n      --color-sombra: color-mix(in oklab, var(--color-slate-950) 40%, transparent);\n    }\n  }\n}\n';
  const cazados = revisar(muestra);
  ok(cazados.leidos === 4 && cazados.faltas.length === 3,
     `y el detector caza el texto de arena, el neutro sin papel y la sombra de pizarra, y deja el resaltado y los colores de estado (${cazados.faltas.length} de 3)`);
}

// El paso del ratón, el foco o el marcador se escriben en la pieza (`boton`,
// `enlace`, `filtro`, `pestana`…), en la hoja, o en la plantilla con un token
// (`encima:text-texto`), y nunca con un tono de la paleta. Ni nada con `dark:`:
// el tema oscuro lo dan los tokens, y esa variante sigue al sistema, no al
// perfil.
console.log('\n— Ningún tono de la paleta con variante de estado, ni `dark:` —');
{
  const VARIANTE = new RegExp(`\\bdark:[^\\s"']+|(?:hover|focus|focus-visible|focus-within|active|group-hover|peer-checked|peer-focus-visible|placeholder):(?:bg|text|border|ring|outline|decoration|shadow|fill|stroke)-(?:${PALETA}|white|black)\\b|placeholder-(?:${PALETA})-\\d`, 'g');
  ninguno(porFichero(enElFuente(texto => texto.match(VARIANTE) ?? [])), 'ninguna plantilla pinta un estado con un tono de la paleta ni lleva `dark:`');
  const prueba = 'class="hover:text-slate-900 dark:hover:bg-slate-800 dark:!hidden dark:[color-scheme:dark] hover:translate-x-1 hover:shadow-md placeholder-slate-400"';
  const halla = (prueba.match(VARIANTE) || []).length;
  ok(halla === 5, `y el detector distingue el color del movimiento, y ve cada \`dark:\` (${halla} de 5)`);
}

// En una pantalla táctil lo último que se tocó queda en `:hover`, y uno suelto
// dejaría el botón hundido. Las utilidades `hover:` de Tailwind ya van tras
// `@media (hover: hover)`, y las piezas de la hoja también. Las excepciones,
// con su motivo.
console.log('\n— El paso del ratón, solo donde hay ratón —');
{
  const A_PROPOSITO = [
    [/^\.pista:is\(:hover, :focus-visible, \[data-pista-tocada\]\)/, 'el globo de una pista: en un teléfono, tocar el rótulo es la única manera de leerlo entero'],
    [/^\.pista:is\(button, a\):hover:not\(:focus-visible\)::after$/, 'el de lo que se pulsa, al revés: apaga en una pantalla táctil el globo que deja el toque']
  ];
  // Un `:hover` es suelto si ningún bloque que lo envuelve es
  // `@media (hover: hover)`, también dentro de una utilidad.
  const sueltos = (hoja) => bloquesDeLaHoja(hoja)
    .filter(({ cabeza, pila }) => cabeza.includes(':hover') && !pila.some((p) => /^@media\b.*\(hover:\s*hover\)/.test(p))
      && !A_PROPOSITO.some(([patron]) => patron.test(cabeza)))
    .map(({ cabeza }) => cabeza);
  const fuera = sueltos(hoja);
  // Los de `encima` también cuentan: su variante espera al ratón.
  const cuantos = (sinProsa(hoja).match(/:hover|@variant encima\b/g) || []).length;
  ok(cuantos > 20 && fuera.length === 0, `los ${cuantos} pasos del ratón de la hoja esperan a que haya ratón${salvo(fuera, '; no lo hacen: ', ' | ')}`);
  const muestra = '@utility x {\n  &:hover { color: red; }\n  @media (hover: hover) { &:hover { color: blue; } }\n}\n'
    + '@media (hover: hover) { .a:hover { color: red; } }\n.b tr:hover > td { color: red; }\n'
    + '@starting-style { .pista:is(:hover, :focus-visible, [data-pista-tocada])::after { opacity: 0; } }';
  const cazados = sueltos(muestra);
  ok(cazados.length === 2, `y el detector caza los sueltos, en una regla o en una utilidad, y deja el guardado y el del globo (${cazados.length} de 2)`);
}

// Con el `:hover` tras `(hover: hover)`, el dedo no vería respuesta hasta
// soltar: Tailwind apaga el destello del toque. `encima`, la variante de la
// hoja, junta `:hover` con `:active`. Un `:hover` a secas no responde al dedo,
// salvo que lleve al lado su pulsación o no se pulse (lo que se realza para
// leerlo, el carril y los globos), con su motivo.
console.log('\n— Y lo que se pasa, también se pulsa —');
{
  const SOLO_SE_PASA = [
    [/^@utility fila-cuerpo » @media \(hover: hover\) » &:hover$/, 'la fila de una tabla se realza para leerla: al desplazarse con el dedo por la tabla se encendería'],
    [/^@media \(hover: hover\) » \.accion-fija tr(\[data-propia\])?:hover/, 'la columna clavada de esa misma fila, que se realza con ella'],
    [/::-webkit-scrollbar-thumb:hover$/, 'el carril del desplazamiento, que pinta el navegador'],
    [/\.pista:hover:not\(\[data-pista-callada\]\)::after$/, 'el globo de una pista, que se lee y no se pulsa'],
    [/^\.pista:is\(:hover, :focus-visible, \[data-pista-tocada\]\)/, 'el mismo globo, que con el dedo sale al tocar su rótulo'],
    [/^@starting-style » \.pista:is\(:hover, :focus-visible, \[data-pista-tocada\]\)/, 'y su entrada'],
    [/^@media \(hover: none\) » \.pista:is\(button, a\):hover:not\(:focus-visible\)::after$/, 'y el de lo que se pulsa, que con el dedo se apaga: no hay nada que pulsar']
  ];
  // Cada `:hover` de la hoja, fuera de la definición de `encima`, y si lleva en
  // el mismo sitio su gemelo con `:active`.
  const pasosSinPulsar = (hoja) => {
    const cabezas = bloquesDeLaHoja(hoja).map(({ cabeza, pila }) =>
      ({ cabeza, donde: [...pila, cabeza].join(' » '), enEncima: pila.some((p) => /^@custom-variant encima\b/.test(p)) }));
    const sinRaton = (donde) => donde.split(' » ').filter((b) => !/^@media \(hover: hover\)$/.test(b)).join(' » ');
    const sitios = new Set(cabezas.map(({ donde }) => sinRaton(donde)));
    return cabezas.filter(({ cabeza, donde, enEncima }) => cabeza.includes(':hover') && !enEncima
      && !sitios.has(sinRaton(donde).replaceAll(':hover', ':active'))
      && !SOLO_SE_PASA.some(([patron]) => patron.test(donde)))
      .map(({ donde }) => donde);
  };
  const sinPulsar = pasosSinPulsar(hoja);
  const conEncima = (sinProsa(hoja).match(/@variant encima\b/g) || []).length;
  ok(conEncima > 20 && sinPulsar.length === 0,
     `las ${conEncima} piezas de la hoja que se pasan responden también al pulsarlas, por \`encima\`${salvo(sinPulsar, '; sin pulsación: ', ' | ')}`);
  // En las plantillas, `encima:` en vez de `hover:`.
  const enPlantillas = (texto) => texto.match(/(?<![\w-])(?:[\w-]+:)*(?:group-|peer-)?hover:[^\s"'`]+/g) ?? [];
  const conHover = porFichero(enElFuente(enPlantillas));
  const usos = enElFuente((t) => t.match(/(?<![\w-])(?:group-)?encima:/g) ?? [], ficherosConElIndice).length;
  ok(usos > 10 && conHover.length === 0, `y las plantillas, con \`encima:\` (${usos} veces) y sin un \`hover:\` a secas${salvo(conHover)}`);
  const muestra = '@custom-variant encima {\n  @media (hover: hover) { &:hover { @slot; } }\n  &:active { @slot; }\n}\n'
    + '@utility x {\n  @media (hover: hover) { &:hover { color: blue; } }\n}\n'
    + '@media (hover: hover) { .a:hover { color: red; } }\n.a:active { color: red; }\n'
    + '@media (hover: hover) { .b:hover { color: red; } }\n'
    + '@utility fila-cuerpo {\n  @media (hover: hover) { &:hover { color: red; } }\n}\n';
  const cazados = pasosSinPulsar(muestra);
  ok(cazados.length === 2, `y el detector caza los pasos sin pulsación, y deja la variante, el gemelo y la fila que se lee (${cazados.length} de 2)`);
  const cebo = enPlantillas('<a class="hover:text-texto encima:text-texto group-hover:text-acento md:hover:underline"></a>');
  ok(cebo.length === 3, `y en una plantilla, los tres \`hover:\` y no el \`encima:\` (${cebo.length} de 3)`);
}

// La hoja nombra una escala de letra (de `micro` a `portada`, más la de cada
// fórmula), tres radios, dos sombras y tres anchos; las plantillas los nombran
// y no los deciden. En todo el fuente, sin comentarios, letra, interlínea,
// espaciado, radio, sombra y ancho máximo solo toman valores del sistema.
// Tampoco se escriben `uppercase` (lo pone el epígrafe), `font-bold` (el peso
// lo trae la escala), puntos de corte propios (`max-[560px]:`) ni un `<svg>`
// fuera de `app-icono`.
console.log('\n— La forma sale del sistema —');
{
  const SISTEMA = {
    text: ['micro', 'pequeno', 'base', 'entradilla', 'contribucion', 'titulo-4', 'titulo-3', 'titulo-2', 'titulo-1', 'portada', 'formula', 'fraccion'],
    leading: ['none'],
    tracking: ['normal'],
    rounded: ['control', 'tarjeta', 'dialogo', 'full', 'none'],
    shadow: ['1', '2', 'none'],
    'max-w': ['lectura', 'formulario', 'armazon', 'none', 'full', 'max', 'min', 'fit']
  };
  // `text-` solo cuando nombra un tamaño (`text-texto-suave` es un color). Con
  // la interlínea pegada (`text-base/7`) cuenta. `rounded` y `shadow` solos son
  // el valor por defecto, y cuentan.
  const VALOR = String.raw`(?:\[[^\]\s]+\]|[\w.]+(?:-[\w.]+)*)`;
  const FORMA = new RegExp(String.raw`(?<![\w\-\[\/])(?:[\w\-\[\]@&.]+:)*(?:text-(xs|sm|base|lg|[2-9]?xl|micro|pequeno|entradilla|contribucion|titulo-[1-4]|portada|formula|fraccion|\[[^\]\s]+\])(\/${VALOR})?(?![\w\-\[])|(leading|tracking|max-w)-(${VALOR})|(rounded|shadow)(?:-(${VALOR}))?(?![\w\-\[])|(uppercase|font-bold)(?![\w\-])|((?:max|min)-\[[^\]\s]+\]):)`, 'g');
  const fuera = (texto) => {
    const halladas = [];
    for (const m of texto.matchAll(FORMA)) {
      const [todo, tam, pegada, prop, valor, pieza, suyo] = m;
      if (tam !== undefined && SISTEMA.text.includes(tam) && pegada === undefined) continue;
      if (prop !== undefined && SISTEMA[prop].includes(valor)) continue;
      // El radio de un lado o de una esquina (`rounded-t-dialogo`) es el
      // mismo radio.
      if (pieza !== undefined && suyo !== undefined
          && SISTEMA[pieza].includes(pieza === 'rounded' ? suyo.replace(/^(?:[trblse]|ss|se|es|ee|tl|tr|br|bl)-/, '') : suyo)) continue;
      halladas.push(todo);
    }
    return halladas;
  };
  const dibujos = enElFuente(texto => texto.match(/<svg(?=[\s>])/g) ?? [], ficherosConElIndice).filter(([f]) => f !== 'src/components/ui/icono.component.ts');
  ninguno(porFichero([...enElFuente(fuera, ficherosConElIndice), ...dibujos]), 'ninguna plantilla decide su letra, su radio, su sombra o su ancho fuera del sistema', ': ', '; ');

  const prueba = 'class="text-xs sm:text-titulo-1 text-base/7 rounded-2xl rounded-t-tarjeta shadow shadow-1 max-w-3xl max-w-lectura uppercase font-semibold font-bold max-[560px]:px-2 leading-tight leading-none tracking-wide tracking-normal text-texto-suave text-center md:max-w-[calc(50%-5rem)]"';
  const halla = fuera(prueba);
  ok(halla.join(' ') === 'text-xs text-base/7 rounded-2xl shadow max-w-3xl uppercase font-bold max-[560px]: leading-tight tracking-wide md:max-w-[calc(50%-5rem)]',
     `y el detector separa lo del sistema de lo escrito a mano (${halla.length} de 11)`);
}

// El aire de las tablas de la aplicación lo pone su marco (`marco-tabla`),
// desde la capa de los componentes de la hoja: una utilidad en una celda lo
// ajusta (el desglose del servicio va más apretado) y las fichas, sin capa, lo
// pisan. Una tabla que no va en un marco lleva el suyo en las celdas (la del
// suavizado).
console.log('\n— Ninguna tabla se queda sin aire —');
{
  // Las de los manuales no las escribe un componente: salen del Markdown
  // (`secciones-del-manual.ts`) y toman el aire de la hoja, bajo `.manual`.
  const conTabla = ficheros.map(([f, texto]) => [desdeAqui(f), sinProsa(texto)]).filter(([f, texto]) => /<table/.test(texto) && f !== 'src/components/secciones-del-manual.ts');
  // En su marco, o con utilidades de relleno en las propias celdas.
  const conAire = (texto) => /class="[^"]*\bmarco-tabla\b/.test(texto)
    || (texto.match(/<t[hd]\b[^>]*>/g) ?? []).some(celda => /(?<![\w:/-])p[xytblr]?-[\w.]+(?=\s|")/.test(celda));
  const mudos = conTabla.filter(([, texto]) => !conAire(texto)).map(([f]) => f);
  ok(conTabla.length >= 10 && mudos.length === 0,
     `ninguno de los ${conTabla.length} componentes que pintan alguna tabla se queda sin aire: va en su marco o lo lleva en las celdas${salvo(mudos, '; sin él: ')}`);
  const capa = hoja.match(/^@layer components \{[^]*?^\}/m)?.[0] ?? '';
  ok(/\.marco-tabla :is\(th, td\) \{ padding:/.test(capa) && !/^\.marco-tabla :is\(th, td\)/m.test(hoja),
     'el del marco lo da la hoja en la capa de los componentes, que una utilidad en la celda ajusta');
  ok(/<table\b/.test(sinProsa(fuenteDe('components/secciones-del-manual.ts'))) && /^\.manual th, \.manual td \{ padding:/m.test(hoja),
     'y las de los manuales, que salen del Markdown, lo toman de la hoja (`.manual th, .manual td`)');

  // Cada documento de Transparencia tiene su tabla: la pinta o la delega en la
  // pieza que usa también la muestra plegada, para que el ejemplo no caduque.
  const deLaSala = (pieza) => sinProsa(fuenteDe(`components/transparencia/${pieza}.component.ts`));
  ninguno(['participantes', 'contribuciones', 'comparaciones', 'referentes', 'administracion']
    .filter(d => !/<table|<app-tabla-(?:participantes|contribuciones|comparaciones|referentes)/.test(deLaSala(d))),
          'los cinco documentos de Transparencia llevan la suya, pintada o delegada', '; sin ella: ');

  // La muestra promete un «ejemplo de cómo será esta lista»: enseña la tabla,
  // no una copia.
  ok(deLaSala('muestra') !== '' && !/<table|celda-cabecera/.test(deLaSala('muestra')),
     'y el ejemplo no pinta tabla propia: usa las mismas piezas que el documento');

  // La portada enseña cómo queda un voto en el libro con la tabla del libro, y
  // no con una copia, que se quedaría atrás sin que nada fallara.
  const portada = sinProsa(fuenteDe('portada.component.ts'));
  ok(portada.includes('<app-tabla-comparaciones') && !/<table|celda-cabecera/.test(portada),
     'y la portada enseña la fila de un voto con la tabla del libro, sin pintar una propia');

  // La muestra no alcanza el servicio: su tarjeta promete que no es el
  // documento de este comicio «ni un adelanto: es otro comicio, inventado», y
  // una línea que inyectara `PolivozService` lo desmentiría.
  const muestra = ficheros.filter(([f]) => /transparencia[\\/]muestra(\.component)?\.ts$/.test(f));
  const alcanzan = muestra.filter(([, t]) => /PolivozService/.test(t)).map(([f]) => desdeAqui(f));
  ok(muestra.length === 2 && alcanzan.length === 0,
     `y ninguno de los ${muestra.length} ficheros de la muestra, sus datos y su pantalla, alcanza el servicio, así que el ejemplo no puede salir del comicio${salvo(alcanzan, '; lo alcanza ')}`);
}

// El cuerpo parte la palabra que no cabe con una sola regla (`overflow-wrap`,
// en styles.css). Una caja que lo repitiera con `break-words` se quedaría con
// la vieja si la regla cambia. Que nada se sale lo mide `desborde`.
console.log('\n— La palabra que no cabe se parte, y lo pide el cuerpo —');
{
  const delCuerpo = (css) => /(?:^|\n)body\s*\{[^}]*\boverflow-wrap:\s*break-word\s*;[^}]*\}/.test(sinProsa(css));
  const PARTE = /(?<![\w-])(?:break-words|wrap-break-word)(?![\w-])/;
  const repite = (texto) => [...[...texto.matchAll(/(?:\bclass="|\[class\]="|@apply\s)([^";]*)/g)].map(m => m[1]), ...enlazadas(texto)].filter(c => PARTE.test(c));
  const malos = porFichero([...enElFuente(repite), ...repite(sinProsa(hoja)).map(c => ['src/styles.css', c])]);
  ok(delCuerpo(hoja) && malos.length === 0,
     `el cuerpo parte la palabra que no cabe, y ninguna caja lo vuelve a pedir${delCuerpo(hoja) ? '' : '; el cuerpo no lo pide'}${salvo(malos, '; lo repiten: ')}`);
  ok(['<p class="text-pequeno break-words">', '<td class="sm:break-words truncate">', `<h1 [class]="corto() ? 'wrap-break-word' : ''">`,
      '@apply w-full break-words border;', '<p [class.sm:break-words]="largo()">', '<p class="text-pequeno wrap-anywhere">',
      '<!-- con class="break-words" -->'].map(t => repite(sinProsa(t)).length).join() === '1,1,1,1,1,0,0'
     && delCuerpo('body {\n  overflow-wrap: break-word;\n}') && !delCuerpo('body { font-family: x; }')
     && !delCuerpo('/* body { overflow-wrap: break-word; } */'),
     '  y el detector distingue la caja que lo repite (también con un enlace `[class.X]`) de la que parte de otra manera, y de la citada');
}

// La consulta de contenedor va detrás en la hoja, y si en una caja las dos
// deciden lo mismo, gana aunque la de la ventana sea más ancha
// («@2xs:grid-cols-2 lg:grid-cols-4» dejaría dos renglones en el escritorio).
// La que manda hasta un ancho se acota (`max-lg:`).
console.log('\n— Una consulta de contenedor no pisa a una de la ventana —');
{
  const VENTANA = /^(?:sm|md|lg|xl|2xl)$/, CONTENEDOR = /^@[\w-]+$/;
  const PANTALLA = new Set(['block', 'inline', 'inline-block', 'flex', 'inline-flex', 'grid', 'inline-grid', 'hidden', 'contents', 'flow-root', 'table']);
  // Lo que decide una clase: si se ve, o su raíz sin el último tramo
  // («grid-cols-2», de «grid-cols»).
  const familia = (u) => PANTALLA.has(u) ? 'pantalla' : u.replace(/-[^-]+$/, '');
  // Por etiqueta: sus clases de `class="…"` y las de sus enlaces `[class.X]`,
  // que también deciden en ella.
  const ETIQUETA = /<[a-z][\w-]*\b((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
  const pisadas = (texto) => [...texto.matchAll(ETIQUETA)].flatMap(([, atributos]) => {
    const lista = [...(atributos.match(/\bclass="([^"]*)"/)?.[1] ?? '').split(/\s+/), ...enlazadas(atributos)].filter(Boolean);
    const piezas = lista.map((c) => { const v = c.split(':'); return { c, u: v.pop(), v }; });
    const con = (p, re) => p.v.some((x) => re.test(x)), acotada = (p) => p.v.some((x) => x.startsWith('max-'));
    return piezas.filter((a) => con(a, CONTENEDOR) && !con(a, VENTANA) && !acotada(a)).flatMap((a) => piezas
      .filter((p) => con(p, VENTANA) && !con(p, CONTENEDOR) && !acotada(p) && familia(p.u) === familia(a.u))
      .map((p) => `«${a.c}» pisa «${p.c}»`));
  });
  ninguno(enElFuente(pisadas).map(([f, m]) => `${f}: ${m}`), 'ninguna consulta de contenedor pisa en su caja a una de la ventana', ': ', '; ');
  ok(['<ul class="grid grid-cols-1 @2xs:grid-cols-2 lg:grid-cols-4">', '<div class="block md:hidden @sm:flex">',
      '<div class="block" [class.md:hidden]="x" [class.@sm:flex]="y">', '<ul class="grid grid-cols-1 @2xs:max-lg:grid-cols-2 lg:grid-cols-4">',
      '<div class="sm:px-6 flex @sm:block">', '<div class="md:flex-row @md:gap-4">', '<div class="@sm:flex"></div><p class="md:hidden">',
      '<!-- <ul class="@2xs:grid-cols-2 lg:grid-cols-4"> -->'].map(t => pisadas(sinProsa(t)).length).join() === '1,1,1,0,0,0,0,0',
     '  y el detector distingue la que pisa (también desde un enlace `[class.X]`) de la acotada, de la que decide otra cosa, de la de otra etiqueta y de la citada');
}

// Lo que solo lleva un icono dice qué es también a la vista: el botón o enlace
// cuyo contenido visible es un icono lleva un globo (`pista`, en styles.css),
// que con el dedo no sale. Lo que dice el globo está en su nombre, para quien
// maneja la pantalla con la voz.
console.log('\n— Lo que solo lleva un icono dice qué es al pasar —');
{
  const ETIQUETA = /<(button|a)\b((?:[^>"']|"[^"]*"|'[^']*')*)>([\s\S]*?)<\/\1>/g;
  // Lo visible sin iconos, texto para el oído ni llaves de un `@if`; otra
  // pieza (`app-marcado`, una cifra) es texto.
  const aLaVista = (dentro) => dentro
    .replace(/<span class="sr-only">[\s\S]*?<\/span>/g, '')
    .replace(/<app-icono\b[^>]*\/>/g, '')
    .replace(/@(?:else\s+)?if\s*\([\s\S]*?\)\s*\{|@else\s*\{|\}/g, '')
    .trim();
  const soloIcono = (texto) => [...texto.matchAll(ETIQUETA)]
    .filter(([, , , dentro]) => /<app-icono\b/.test(dentro) && !aLaVista(dentro)).map(([, etiqueta, atributos]) => ({ etiqueta, atributos }));
  const conGlobo = (a) => /(?<![\w-])pista(?![\w-])/.test(a)
    && /(?:\sdata-pista="[^"]+"|\[attr\.data-pista\]="[^"]+")/.test(a);
  // Con los dos escritos, el globo va dentro del nombre; `&#10;` es un espacio.
  const desdice = (a) => {
    const nombre = a.match(/\saria-label="([^"]+)"/)?.[1], globo = a.match(/\sdata-pista="([^"]+)"/)?.[1];
    return !!nombre && !!globo && !nombre.toLowerCase().includes(globo.replaceAll('&#10;', ' ').toLowerCase());
  };
  const mal = ({ atributos }) => !conGlobo(atributos) || desdice(atributos);
  const controles = enElFuente(soloIcono);
  const sinGlobo = controles.filter(([, c]) => mal(c)).map(abreviado);
  ok(controles.length >= 9 && sinGlobo.length === 0,
     `los ${controles.length} botones y enlaces de solo icono llevan su globo, y su nombre lo dice${salvo(sinGlobo, '; no: ', '; ')}`);
  const cebo = soloIcono('<button type="button" aria-label="Cerrar"><app-icono nombre="cerrar" /></button>'
    + '<button type="button" aria-label="Cerrar" class="pista"><app-icono nombre="cerrar" /></button>'
    + '<button type="button" aria-label="Más"><app-icono nombre="mas" /><span class="sr-only">Más</span></button>'
    + '<a routerLink="/" aria-label="Plegar">@if (abierta()) {<app-icono nombre="angulo-arriba" />} @else {<app-icono nombre="angulo-abajo" />}</a>'
    + '<button type="button" aria-label="Cerrar" data-pista="Plegar" class="pista"><app-icono nombre="cerrar" /></button>'
    + '<a routerLink="/" aria-label="Volver a la portada" data-pista="Volver a&#10;la portada" class="pista"><app-icono nombre="cerrar" [tamano]="20" /></a>'
    + '<button type="button"><app-icono nombre="copiar" />Copiar</button>'
    + '<button type="button"><app-marcado [texto]="q" /><app-icono nombre="angulo-abajo" /></button>');
  ok(cebo.map(mal).join() === 'true,true,true,true,true,false',
     `y el detector caza los cinco sin globo o con otro nombre, y deja el bueno y los que tienen texto (${cebo.filter(mal).length} de ${cebo.length})`);
}

// Lo que tiene globo y no es botón ni enlace lleva `tabindex="0"` (una chapa)
// o, si es una cabecera, va en una tabla con carril (`appCarril`), que la deja
// enfocar mientras se ve. Sin eso, la hoja sacaría el globo con
// `:focus-visible`, pero el foco nunca llegaría.
console.log('\n— Todo globo sale también con el tabulador —');
{
  const APERTURA = /<([a-z][\w-]*)\b((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
  const conGlobo = (a) => /\sclass="[^"]*(?<![\w-])pista(?![\w-])[^"]*"/.test(a);
  // El carril es el de la tabla de la cabecera, no el del fichero: el que se
  // declara entre el final de la tabla anterior y el principio de la suya.
  // Una sala con dos tablas lleva uno por tabla.
  const conCarril = (texto, donde) => {
    const tabla = texto.lastIndexOf('<table', donde);
    const anterior = tabla < 0 ? -1 : texto.lastIndexOf('</table>', tabla);
    return tabla >= 0 && /\sappCarril\b/.test(texto.slice(Math.max(0, anterior), tabla));
  };
  const rotulos = (texto) => [...texto.matchAll(APERTURA)]
    .filter(([, etiqueta, atributos]) => etiqueta !== 'button' && etiqueta !== 'a' && conGlobo(atributos))
    .map(({ 1: etiqueta, 2: atributos, index }) => ({ etiqueta, atributos, carril: conCarril(texto, index) }));
  const sinTabulador = (r) => r.etiqueta === 'th' ? !r.carril || /\stabindex=/.test(r.atributos) : !/\stabindex="0"/.test(r.atributos);
  const todos = enElFuente(rotulos);
  const mudos = todos.filter(([, r]) => sinTabulador(r)).map(abreviado);
  ok(todos.length >= 16 && mudos.length === 0, `las ${todos.length} cabeceras y chapas con globo se alcanzan con el tabulador${salvo(mudos, '; no: ', '; ')}`);
  // De los rótulos de cada cebo, el globo de los que no se alcanzan. En un
  // fichero con dos tablas, el carril de una no vale para la otra.
  const cazadosEn = (texto) => rotulos(texto).filter(sinTabulador).map(r => r.atributos.match(/data-pista="([^"]+)"/)[1]).join();
  ok(cazadosEn('<th aria-label="Identificador" data-pista="Identificador" class="pista cursor-help">ID</th>'
       + '<span data-pista="Esperando" class="pista">x</span><span class="pista-arriba">x</span><button type="button" class="pista">x</button>') === 'Identificador,Esperando'
     && cazadosEn('<div appCarril="Tabla"><table><thead><tr><th data-pista="Identificador" class="pista">ID</th>'
       + '<th tabindex="0" data-pista="Puntuación" class="pista">Pts</th></tr></thead></table></div>'
       + '<span tabindex="0" data-pista="Esperando" class="pista">x</span>') === 'Puntuación',
     'y el detector caza la cabecera sin carril, la chapa sin tabulador y la cabecera que lo escribe y se lo quitaría el carril; deja la del carril, la chapa con él, la otra clase y el botón');
  ok(cazadosEn('<div appCarril="Una"><table><tr><th data-pista="Con" class="pista">a</th></tr></table></div>'
       + '<div><table><tr><th data-pista="Sin" class="pista">b</th></tr></table></div>') === 'Sin',
     '  y en un fichero con dos tablas, caza la cabecera de la que no lleva carril aunque la otra lo lleve');
}

// El icono de una sala es el de su ruta (`data.menu.icono`), que usa la
// navegación. Una fila de Inicio que lleva a ella dibuja el mismo. La que lleva
// a una sala que cambia («Tus votos») no escribe su ruta.
//
// El paso al modo participación, en el menú de la cuenta y en
// `app-cambio-de-modo`, lleva el icono de `armazon.ts`: el último que precede al
// rótulo.
console.log('\n— Cada sala se dibuja con un solo icono —');
{
  const fuenteDeRutas = sinProsa(rutas);
  const deInicio = fuenteDeRutas.match(/const inicio = [^;]*\bicono: '([\w-]+)'/)?.[1];
  const iconoDeSala = new Map(fuenteDeRutas.split(/(?=\bpath: ')/).slice(1)
    .map(t => ['/' + t.match(/^path: '([^']*)'/)[1],
      /\bmenu: inicio\(/.test(t) ? deInicio : t.match(/\bmenu: \{[^}]*\bicono: '([\w-]+)'/)?.[1]])
    .filter(([, icono]) => icono));
  ok(iconoDeSala.size >= 14 && iconoDeSala.get('/verificacion') === 'cotejo' && iconoDeSala.get('/panel') === 'casa',
     `las rutas declaran el icono de ${iconoDeSala.size} salas`);

  const filas = (texto) => [...texto.matchAll(/<li app-entrada\b([^>]*)>/g)].map(([, a]) => ({
    ruta: a.match(/\sruta="([^"]+)"/)?.[1],
    icono: a.match(/\sicono="([^"]+)"/)?.[1] ?? (/\[icono\]=/.test(a) ? '(calculado)' : '(ninguno)')
  })).filter(t => iconoDeSala.has(t.ruta));
  const ajenas = (texto) => filas(texto).filter(t => t.icono !== iconoDeSala.get(t.ruta))
    .map(t => `${t.ruta} con «${t.icono}» y no «${iconoDeSala.get(t.ruta)}»`);
  const malas = enElFuente(ajenas).map(([f, d]) => `${f}: ${d}`);
  const miradas = enElFuente(filas).length;
  ok(miradas >= 10 && malas.length === 0, `cada una de las ${miradas} filas de Inicio que llevan a una sala dibuja su icono${salvo(malas, '; no: ', '; ')}`);
  ok(['<li app-entrada titulo="V" ruta="/verificacion"\n  icono="visto">', '<li app-entrada titulo="V" ruta="/verificacion" icono="visto">',
      '<li app-entrada titulo="V" ruta="/verificacion" icono="cotejo" [porque]="x()">',
      `<li app-entrada titulo="T" [ruta]="f ? '/auditoria' : '/votar'" icono="balanza">`].map(t => ajenas(t).length).join() === '1,1,0,0',
     'y el detector distingue el icono ajeno del propio, y deja estar la fila de ruta cambiante');

  const ofertas = (texto) => {
    const toma = /\biconoDelModoParticipacion = ICONO_DEL_MODO_PARTICIPACION\b/.test(texto);
    return [...texto.matchAll(/Cambiar al modo participación/g)].map(m => toma
      && /\[nombre\]="iconoDelModoParticipacion"/.test([...texto.slice(0, m.index).matchAll(/<app-icono\b[^>]*>/g)].at(-1)?.[0] ?? ''));
  };
  const sitios = enElFuente(ofertas), otros = ficherosDe(sitios.filter(([, bien]) => !bien));
  ok(ficherosDe(sitios).length >= 2 && otros.length === 0,
     `el paso al modo participación lleva el mismo icono en los ${ficherosDe(sitios).length} sitios que lo ofrecen${salvo(otros, '; con otro: ')}`);
  const conElSuyo = 'readonly iconoDelModoParticipacion = ICONO_DEL_MODO_PARTICIPACION;\n<button><app-icono [nombre]="iconoDelModoParticipacion" />Cambiar al modo participación</button>';
  ok(ofertas(conElSuyo).join() === 'true'
     && ofertas(conElSuyo.replace('[nombre]="iconoDelModoParticipacion"', 'nombre="usuario"')).join() === 'false'
     && ofertas(conElSuyo.replace('readonly iconoDelModoParticipacion = ICONO_DEL_MODO_PARTICIPACION;', '')).join() === 'false',
     'y el detector reconoce el icono que no es el suyo');
}

// Una sola flecha: la dibuja el repertorio y la mueve `flecha`, de la hoja.
// Escrita («Manifiesto →»), se oye, y cada letra la dibuja a su manera; si se
// mueve a mano, salen dos distancias. Una tecla (`<kbd>→</kbd>`) sí se escribe,
// y en mitad de una frase es prosa. Cómo se ve lo mide `legible`.
console.log('\n— Las flechas, del repertorio y con el gesto de la hoja —');
{
  // También las que dan la vuelta («↻»), escritas o como entidad, y el ángulo
  // de la comilla simple («‹»), que el castellano no usa para citar.
  const FLECHA = String.raw`(?:&(?:[lrud]arr|[lr]Arr|[ns][ew]arr|[lr]saquo|#8592|#8594|#863[45]|#824[89]|#8250|#x219[02]|#x21[bB][abAB]|#x203[9aA]);|[←→↑↓↗↖↘↙⇐⇒⟵⟶➔➜↺↻⟲⟳‹›])`;
  const PEGADA = new RegExp(String.raw`>\s*${FLECHA}|${FLECHA}(?=\s*<)`, 'g');
  const escritas = (texto) => [...texto.replace(/<kbd\b[^>]*>[\s\S]*?<\/kbd>/g, '').matchAll(PEGADA)].map(m => m[0].trim());
  const amano = (texto) => texto.match(/<app-icono\b[^>]*\bclase\]?="[^"]*\btranslate-[^>]*>/g) ?? [];
  ninguno(porFichero(enElFuente(escritas)), 'ningún rótulo lleva su flecha escrita');
  ninguno(ficherosDe(enElFuente(amano)), 'ni ninguna plantilla mueve un icono a mano');
  const usadas = enElFuente((texto) => texto.match(/<app-icono\b[^>]*\bclase="[^"]*\bflecha\b/g) ?? []).length;
  ok(usadas >= 25, `  y ${usadas} iconos llevan el gesto de la hoja`);
  ok(['<a>Manifiesto &rarr;</a>', '<button>← Volver</button>', 'Entrar →\n  </span>', '<span aria-hidden="true">&#8635;</span>', '<button>↺ Deshacer</button>',
      '<span aria-hidden="true">‹</span> Centro de ayuda', '<a>Siguiente &rsaquo;</a>', '<kbd class="tecla">→</kbd>',
      '<p>mejor puntuación → mayor visibilidad</p>'].map(t => escritas(t).length).join() === '1,1,1,1,1,1,1,0,0',
     'y el detector distingue la flecha de un rótulo, también la que da la vuelta y el ángulo de comilla, de la de una tecla o una frase');
  ok(['<app-icono nombre="flecha-derecha" clase="w-4 h-4 group-hover:translate-x-1 transition-transform" />',
      '<app-icono nombre="flecha-izquierda" clase="group-hover:-translate-x-1" />',
      '<app-icono nombre="flecha-derecha" [tamano]="16" clase="flecha" />'].map(t => amano(t).length).join() === '1,1,0',
     '  y el icono movido a mano del que lleva el gesto');

  // La del desplegable tampoco la pone el navegador: cada `<select>`, y la caja
  // con sugerencias (`list`), va dentro de `app-lista`, con el ángulo del
  // repertorio. Cómo se ve lo mide `ajustes`. Ni las de un campo de cifras, que
  // va dentro de `app-cifra`. De cada campo, si va en su pieza: dentro de ella,
  // la etiqueta que lo abre es la suya.
  const enSuPieza = (campo, pieza) => (texto) => [...texto.matchAll(new RegExp(`(<${pieza}\\b[^>]*>\\s*)?${campo}`, 'g'))].map(m => m[1] !== undefined);
  const desplegables = enSuPieza(String.raw`<(?:select\b|input\b(?:[^>"']|"[^"]*"|'[^']*')*?\s(?:list|\[attr\.list\])=)`, 'app-lista');
  const deCifras = enSuPieza(String.raw`<input\b(?:[^>"']|"[^"]*"|'[^']*')*?\stype="number"`, 'app-cifra');
  const vestidos = enElFuente(desplegables), desnudos = ficherosDe(vestidos.filter(([, bien]) => !bien));
  ok(desnudos.length === 0 && vestidos.length >= 6,
     `ningún desplegable lleva la flecha del navegador: los ${vestidos.length}, con la caja con sugerencias, van en \`app-lista\`${salvo(desnudos, '; no van: ')}`);
  ok(['<select id="a"></select>', '<app-lista class="mt-1">\n  <select id="a"></select>\n</app-lista>', '<!-- un <select> citado -->',
      `<input [id]="id('huso')" type="text" [attr.list]="id('zonas')">`, '<app-lista>\n  <input type="text" list="zonas" class="campo">\n</app-lista>',
      '<input type="search" [placeholder]="pista()" class="entrada">'].map(t => desplegables(sinProsa(t)).join()).join('|') === 'false|true||false|true|',
     '  y el detector distingue el desplegable vestido del desnudo, y del citado, también la caja con sugerencias de la que no las tiene');
  const conFlechas = enElFuente(deCifras), sueltas = ficherosDe(conFlechas.filter(([, bien]) => !bien));
  ok(sueltas.length === 0 && conFlechas.length >= 9, `ni las de un campo de cifras: los ${conFlechas.length} van en \`app-cifra\`${salvo(sueltas, '; no van: ')}`);
  ok(['<input id="n" type="number" min="0">', '<app-cifra>\n  <input id="n" type="number" min="0">\n</app-cifra>', '<input [max]="a > b ? 1 : 2" type="number">',
      '<!-- un <input type="number"> citado -->', '<input type="text" inputmode="numeric">'].map(t => deCifras(sinProsa(t)).join()).join('|') === 'false|true|false||',
     '  y el detector distingue el campo de cifras vestido del suelto, y del citado y del de texto');
}

// El fondo es la página; la superficie, lo que se apoya en ella (styles.css).
// Pintar la página con la superficie cambiaría el tono del lienzo en la tinta al
// pasar de una pantalla a otra. La raíz de cada pantalla lleva el fondo, y la
// puerta su escenario (acceso.component.ts).
console.log('\n— Cada pantalla se posa en el fondo —');
{
  const pantallas = [...new Set([...rutas.matchAll(/'\.\/components\/((?!ui\/)[\w/-]+)\.component'/g)].map(m => m[1]))];
  // Con las clases que aplican las utilidades de la hoja que lleve
  // (`pantalla`), también a través de otras.
  const UTILIDADES = new Map([...hoja.matchAll(/@utility\s+([\w-]+)\s*\{\s*@apply\s+([^;]+);/g)].map(([, n, c]) => [n, c.trim().split(/\s+/)]));
  const desplegadas = (clases) => clases.flatMap(c => UTILIDADES.has(c) ? [c, ...desplegadas(UTILIDADES.get(c))] : [c]);
  const lienzo = (texto) => desplegadas(sinProsa(texto).match(/\btemplate: `\s*<[\w-]+[^>]*?\sclass="([^"]*)"/)?.[1]
    .split(/\s+/) ?? []).find(c => /^bg-/.test(c)) ?? '(ninguno)';
  const debido = (p) => p === 'acceso' ? 'bg-escenario' : 'bg-fondo';
  const otras = pantallas.map(p => [p, lienzo(fuenteDe(`components/${p}.component.ts`))])
    .filter(([p, l]) => l !== debido(p)).map(([p, l]) => `${p} con ${l}`);
  ok(pantallas.length >= 21 && otras.length === 0, `las ${pantallas.length} pantallas de las rutas se posan en el fondo, y la puerta en su escenario${salvo(otras, '; no: ')}`);
  ok(['template: `\n    <!-- La sala. -->\n    <div class="flex-1 bg-superficie flex">', 'template: `<main class="flex-1 bg-fondo"><div class="bg-superficie">',
      'template: `<div class="flex-1 flex"><div class="bg-fondo">', 'template: `<div class="pantalla">'].map(lienzo).join() === 'bg-superficie,bg-fondo,(ninguno),bg-fondo',
     'y el detector lee el lienzo de la raíz, tras un comentario también o en la utilidad que lo aplica, y nota cuando falta');
}

const MANIFIESTO = JSON.parse(leer('public', 'manifest.webmanifest'));

// Un SVG que va de imagen, como el icono de la pestaña o el del manifiesto, no
// puede cargar la letra de la marca: un `<text>` sale en la del sistema,
// distinta en cada uno. Los iconos la llevan dibujada (ver `index.html`).
console.log('\n— Y el icono dibuja su letra, sin pedirla al sistema —');
{
  const pestana = decodeURIComponent((indice.match(/<link rel="icon" href="data:image\/svg\+xml,([^"]+)"/) || [])[1] ?? '');
  const iconos = [['el de la pestaña', pestana], ...[...new Set(MANIFIESTO.icons.map(i => i.src))].map(src => [src, leer('public', src)])];
  const conLetra = iconos.filter(([, svg]) => !/<svg[\s>]/.test(svg) || !/<path[\s>]/.test(svg) || /<text[\s>]/.test(svg)).map(([n]) => n);
  ok(iconos.length >= 2 && conLetra.length === 0,
     `los ${iconos.length} iconos, ${iconos.map(([n]) => n).join(' y ')}, dibujan su letra${salvo(conLetra, '; no la dibuja ')}`);

  // Y el de la pestaña es el dibujo del fichero: el mismo lienzo, el mismo
  // trazado y los mismos colores, con la esquina redondeada. Si uno se
  // escribiera a otra escala, no se podrían comparar, y cambiaría sin el otro.
  const dibujo = (svg) => ({
    lienzo: svg.match(/viewBox=['"]([^'"]+)['"]/)?.[1],
    trazado: svg.match(/<path\b[^>]*\bd=['"]([^'"]+)['"]/)?.[1],
    colores: [svg.match(/<rect\b[^>]*\bfill=['"]([^'"]+)['"]/)?.[1], svg.match(/<path\b[^>]*\bfill=['"]([^'"]+)['"]/)?.[1]]
  });
  const fichero = dibujo(leer('public', 'icono.svg')), incrustado = dibujo(pestana);
  ok(!!fichero.trazado && JSON.stringify(incrustado) === JSON.stringify(fichero),
     `y el de la pestaña dibuja lo mismo que \`public/icono.svg\`: lienzo ${incrustado.lienzo}, el mismo trazado y los colores ${incrustado.colores.join(' y ')}`);
}

// El manifiesto, que no puede importar nada, copia de la página su nombre y el
// color con que abre: el claro de la barra del navegador (`COLOR_BARRA`,
// `aparato.ts`), que es también el de `index.html` antes de su guion de
// arranque. Como la descripción (`concordancia`) y el icono (arriba), se atan
// aquí. Los valores que aplica ese guion los escribe `npm run documentacion`
// desde `aparato.ts`, y `documentacion` los ata.
console.log('\n— Y el manifiesto y la página dicen el nombre, el color y el fundido de la página —');
{
  const { name, background_color: fondo, theme_color: color } = MANIFIESTO;
  const titulo = indice.match(/<title>([^<]+)<\/title>/)?.[1];
  ok(!!titulo && name === titulo, `el nombre del manifiesto es el título de la página: «${name}»`);
  const alCargar = indice.match(/<meta name="theme-color" content="([^"]+)">/)?.[1];
  ok([fondo, color, alCargar].every(c => c === COLOR_BARRA.claro),
     `y su fondo, su color y el de la barra al cargar son el claro de \`COLOR_BARRA\` (${COLOR_BARRA.claro}): ${fondo}, ${color} y ${alCargar}`);
  // Y el fundido del tema: lo que dura el paso largo de la hoja, tras el que
  // quitan su clase las preferencias y el guion de arranque
  // (`FUNDIDO_DEL_TEMA_MS`). Si el paso se alargara, la clase se iría antes de
  // acabar, y lo que quedara por fundir cambiaría de golpe.
  const paso = hoja.match(/--paso-largo:\s*(\d+)ms;/)?.[1];
  ok(Number(paso) === FUNDIDO_DEL_TEMA_MS,
     `y el fundido del tema dura lo mismo en la hoja (${paso} ms) que en las preferencias y el guion de arranque (${FUNDIDO_DEL_TEMA_MS} ms)`);
}

// La letra pequeña es la del rótulo de un campo: la nota, lo que le falta y lo
// que queda de su largo son lo que se lee para rellenarlo o corregirlo. La
// menuda queda para lo que no hace falta leer para actuar. Se miran las
// utilidades de la hoja, el aviso del largo y las cuentas de los textos largos,
// y que ninguna plantilla los vuelva a la menuda. Tampoco un aviso que se
// anuncia (`role="alert"`) ni el de un documento que cambió sin nada que lo
// explique (`data-sin-explicacion`): son lo primero que se ha de leer.
console.log('\n— Lo que dice un campo bajo él, en la letra pequeña —');
{
  const clases = (texto) => (texto ?? '').split(/\s+/);
  const pequena = (c) => c.includes('text-pequeno') && !c.includes('text-micro');
  const piezas = [
    ['`nota-campo`', hoja.match(/@utility nota-campo \{\s*@apply ([^;]+);/)?.[1]],
    ['`error-campo`', hoja.match(/@utility error-campo \{\s*@apply ([^;]+);/)?.[1]],
    ['el aviso del largo (`app-largo-restante`)', fuenteDe('ui/largo-restante.component.ts').match(/data-largo-restante \[class\]="'([^']*)'/)?.[1]],
    ['la cuenta de un texto largo (`app-cuenta-del-largo`)', fuenteDe('ui/cuenta-del-largo.component.ts').match(/app-cuenta-del-largo\]',\s*host: \{ class: '([^']*)'/)?.[1]]
  ];
  const menudas = piezas.filter(([, c]) => !pequena(clases(c))).map(([n]) => n);
  const enLaMenuda = (hallados) => ficherosDe(hallados.filter(([, c]) => clases(c).includes('text-micro')));
  const pisadas = enLaMenuda(enElFuente((t) => [...t.matchAll(/class="([^"]*\b(?:nota|error)-campo\b[^"]*)"/g)].map((m) => m[1])));
  // La clase de cada etiqueta de apertura con el aviso.
  const avisos = enElFuente((t) => [...t.matchAll(/<[a-z][\w-]*\s[^>]*?(?:role="alert"|data-sin-explicacion)[^>]*>/g)].map((m) => m[0].match(/\sclass="([^"]*)"/)?.[1]));
  ok(menudas.length === 0 && pisadas.length === 0 && avisos.length >= 10 && enLaMenuda(avisos).length === 0,
     `la nota y el error de un campo, el aviso de su largo, las cuentas de los textos largos y los ${avisos.length} avisos que se anuncian`
     + ' o dicen que un documento cambió sin explicación van en `text-pequeno`, no en `text-micro`'
     + salvo(menudas, '; no: ') + salvo(pisadas, '; la vuelven a la menuda ') + salvo(enLaMenuda(avisos), '; avisos en la menuda: '));

  // Ni un botón, ni un enlace, ni un desplegable: lo que se pulsa se lee para
  // actuar. Cada etiqueta de apertura, con las comillas de sus atributos, que
  // pueden llevar un «>», y su clase fija o la que pone Angular. La letra que
  // llega por herencia la mira también la regla siguiente, y toda la que se
  // pinta, `accesible` en la pantalla.
  const MANDO = /<(?:button|a|select)\b((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
  const clasesDelMando = (atributos) => [...atributos.matchAll(/\s(?:class|\[class\])="([^"]*)"/g)].map((m) => m[1]).join(' ');
  const mandosDe = (texto) => [...texto.matchAll(MANDO)].map((m) => clasesDelMando(m[1]));
  const enMicro = (c) => /(?<![\w-])text-micro(?![\w-])/.test(c);
  const mandos = enElFuente(mandosDe), mandosMenudos = ficherosDe(mandos.filter(([, c]) => enMicro(c)));
  ok(mandos.length >= 100 && mandosMenudos.length === 0,
     `y ninguno de los ${mandos.length} botones, enlaces y desplegables de las pantallas va en \`text-micro\`: lo que se pulsa se lee para actuar${salvo(mandosMenudos, '; los hay en ')}`);
  ok(mandosDe('<button type="button" [attr.x]="a > b" class="enlace text-micro"><a [class]="x ? \'text-micro\' : \'\'" routerLink="/">').filter(enMicro).length === 2,
     '  y el detector lee la clase de un mando aunque un atributo lleve un «>», y la que pone Angular');

  // Ni la hereda: un mando sin un tamaño propio (una utilidad de letra, o
  // `zvBoton`, que pone la pequeña) dentro de un elemento en `text-micro` se
  // pinta en ella. `accesible` lo mide en las pantallas de sus casos; esto, en
  // todas, también en los estados a los que no llega (un borrador recuperado,
  // una visita en curso). Se salvan, como allí, las fichas, el pie y lo de la
  // DEMO, en su color.
  const ETIQUETA = /<(\/?)([a-z][\w-]*)\b((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>/g;
  const VACIAS = new Set(['input', 'img', 'br', 'hr', 'meta', 'link', 'source', 'col', 'wbr', 'path', 'circle', 'rect', 'line', 'polyline']);
  // Un tamaño propio: una utilidad de letra, o una de la hoja que la aplica
  // (`desplegable-nota`, `boton`).
  const DE_LETRA = 'text-(?:pequeno|base|entradilla|contribucion|titulo-\\d)';
  const conLetraPropia = [...hoja.matchAll(/@utility ([\w-]+) \{([^}]*)\}/g)]
    .filter(([, , cuerpo]) => new RegExp(`(?<![\\w-])${DE_LETRA}(?![\\w-])`).test(cuerpo)).map(([, nombre]) => nombre);
  const TAMANO = new RegExp(`(?<![\\w-])(?:${DE_LETRA}|${['boton', ...conLetraPropia].join('|')})(?![\\w-])`);
  const SALVADOS = /(?<![\w-])(?:ficha|text-demo|destino-inferior)(?![\w-])/;
  const heredados = (plantilla) => {
    const abiertas = [], menudos = [];
    for (const [, cierra, nombre, atributos, sola] of plantilla.matchAll(ETIQUETA)) {
      if (cierra) { const i = abiertas.findLastIndex((a) => a.nombre === nombre); if (i >= 0) abiertas.length = i; continue; }
      const clases = clasesDelMando(atributos);
      const salvado = nombre === 'app-pie' || SALVADOS.test(clases) || abiertas.some((a) => a.salvado);
      if (/^(?:button|a|select)$/.test(nombre) && !salvado && !TAMANO.test(clases) && !/\szvBoton\b/.test(atributos)
          && abiertas.some((a) => enMicro(a.clases))) menudos.push(nombre);
      if (!sola && !VACIAS.has(nombre)) abiertas.push({ nombre, clases, salvado });
    }
    return menudos;
  };
  ninguno(porFichero(enElFuente(heredados, ficheros.filter(([f]) => f.endsWith('.ts') && !f.endsWith('pie.component.ts')))),
          'y ninguno hereda la menuda de lo que lo rodea, sin un tamaño propio', '; la heredan los de ');
  ok(heredados('<p class="text-micro">Ya. <button class="enlace">Deshacer</button></p><p class="text-micro"><a class="enlace text-pequeno">Ir</a></p>').join() === 'button'
     && heredados('<footer class="text-micro"><app-pie><a class="enlace">Ir</a></app-pie></footer><div class="text-micro ficha"><a>1</a></div>').length === 0,
     '  y el detector caza el mando que hereda la menuda, no el que lleva su tamaño, ni lo que se salva');
}
