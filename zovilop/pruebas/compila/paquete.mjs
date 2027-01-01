// `compila`, el paquete: que la compilación de producción termine sin
// diagnósticos ni avisos, y que el paquete que se publicaría lleve lo que la
// aplicación pide (sus salas, sus manuales, sus licencias) y en su hoja solo
// las clases de la aplicación, anuncie los trozos del arranque, no pase de sus
// dos techos de peso y lleve sus dos políticas de seguridad.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { salvo, TIPOGRAFIAS, trozosDelArranque } from '../comun.mjs';
import { construido, desdeAqui, ficheros, fuenteDe, indice as indiceDelFuente, informe, leer, manuales, metafile, ninguno, ok, PAQUETE, r, rutas } from './base.mjs';

console.log('\n— La aplicación compila para producción —');
ok(construido, `\`ng build\` termina con ${r.status}`);
// Lo que dijo, de su informe (`compilarProduccion`): sus errores y sus avisos,
// cada uno entero, con su primer renglón por título.
const errores = informe?.errors ?? [];
const avisosDichos = informe?.warnings ?? [];
const titulo = (mensaje) => mensaje.trim().split('\n')[0];
// Si no compila, se enseña lo que dijo el compilador (sin informe, lo último
// que escribió), y se saltan las comprobaciones que leen el paquete: un ENOENT
// taparía la causa.
if (!construido) {
  console.log('\n' + (r.error ? `No se pudo lanzar la compilación: ${r.error.message}\n` : '')
    + (errores.length ? errores.join('\n') : ((r.stdout || '') + (r.stderr || '')).trim().split('\n').slice(-80).join('\n')) + '\n');
}
// NG#### son los diagnósticos del compilador de plantillas: cuentan todos,
// también los que Angular da como aviso.
ninguno([...new Set([...errores, ...avisosDichos].join('\n').match(/NG\d{4}/g) || [])], 'sin diagnósticos del compilador de plantillas');
// Ni avisos de los que no llevan código: el tope del paquete inicial,
// el CSS que el optimizador no entiende, una dependencia CommonJS. Un aviso
// que sale en cada compilación no avisa de nada, y el primero que se viera
// sería el error.
ninguno(avisosDichos.map(titulo), 'y sin avisos de la compilación', ': ', ' · ');
// Que el resultado exista, con su informe y su metafile, que leen los bloques
// de abajo: terminar en cero sin escribir nada, o sin decirlo, aprobaría en
// vacío.
const salidas = metafile?.outputs ?? {};
const arranque = Object.keys(salidas).find(f => salidas[f].entryPoint === 'main.ts');
ok(!!informe && !!arranque && existsSync(join(PAQUETE, arranque)),
   'y deja escrito el paquete de la aplicación, con su informe y el metafile del empaquetador'
   + (informe ? '' : '; no hay informe') + (arranque ? '' : '; el metafile no trae el arranque'));

// Los pesos, del metafile: los bytes de cada fichero del paquete, en kB, de mil
// en mil, como los da la CLI.
const kB = (f) => salidas[f].bytes / 1000;
// Lo inicial: el arranque, lo que importa al cargarse y la hoja global (la que
// es punto de entrada; la de cada componente va dentro de su código).
const delArranque = arranque ? trozosDelArranque(metafile) : [];
const iniciales = arranque ? [arranque, ...delArranque, ...Object.keys(salidas).filter(f => f.endsWith('.css') && salidas[f].entryPoint)] : [];

// Y que el paquete inicial tenga techo: el tope de `angular.json` hace
// fallar la compilación por encima de un máximo, que solo se sube en un PR que
// lo diga.
const { build } = Object.values(JSON.parse(leer('angular.json')).projects)[0].architect;
const techo = (build.configurations?.production?.budgets ?? []).find(p => p.type === 'initial')?.maximumError;
ok(/^\d+(?:\.\d+)?kB$/.test(techo ?? ''),
   `y la compilación de producción le pone techo al paquete inicial: ${techo ?? 'ninguno'}, y pesa ${iniciales.reduce((s, f) => s + kB(f), 0).toFixed(2)} kB`);

// Y las salas diferidas, a las que la compilación no se lo pone: su
// tope solo mira el paquete inicial, y que una sala creciera al doble no
// lo diría nadie. El techo es este, en kB, y se mira en el trozo que más pesa
// de los que no son iniciales.
const TECHO_DE_UNA_SALA_DIFERIDA_KB = 175;
const mayor = Object.keys(salidas).filter(f => f.endsWith('.js') && !iniciales.includes(f))
  .map(f => ({ nombre: salidas[f].entryPoint ?? f, peso: kB(f) })).sort((a, b) => b.peso - a.peso)[0];
ok(!!mayor && mayor.peso <= TECHO_DE_UNA_SALA_DIFERIDA_KB,
   `y a las salas diferidas, el suyo: ninguna pasa de ${TECHO_DE_UNA_SALA_DIFERIDA_KB} kB`
   + (mayor ? `, y la mayor, ${mayor.nombre}, pesa ${mayor.peso.toFixed(2)} kB` : ', pero el metafile no trae ninguna'));

// Y lo que la fachada deja para las salas que se cargan aparte, como dice su
// cabecera de cada módulo («que se carga aparte»), no viaja en el paquete
// inicial: si una importación lo devolviera, nada fallaría, y lo pagaría quien
// solo mira la portada.
const cabeceraDelServicio = fuenteDe('services/polivoz.service.ts').split(/\n(?=import )/)[0];
const aparte = [...cabeceraDelServicio.matchAll(/^\/\/ +([\w-]+\.ts) .*(?:\n\/\/ {4,}.*)*/gm)]
  .filter((m) => /se cargan? aparte/.test(m[0])).map((m) => m[1]);
const enElInicial = (modulo) => iniciales.some((f) => Object.keys(salidas[f].inputs ?? {}).some((i) => i.endsWith(`src/services/${modulo}`)));
const dentro = aparte.filter(enElInicial);
ok(aparte.length >= 4 && enElInicial('nucleo.ts') && dentro.length === 0,
   `y los ${aparte.length} módulos que la fachada deja para las salas que se cargan aparte no viajan en el paquete inicial: ${aparte.join(', ')}${salvo(dentro, '; viajan ')}`);
// Ni una pieza que solo pintan ellas: el empaquetador no parte un fichero, y la
// que comparte el suyo con algo del inicial viaja con ello. Lo hace la del aviso
// flotante, que va con el aviso que da la raíz, y es el cebo de esta: separarla
// pediría una importación más en cada sala, para lo poco que pesa.
const delInicial = [leer('main.ts'), ...ficheros.filter(([f]) => iniciales.some((s) => salidas[s].inputs?.[desdeAqui(f)])).map(([, t]) => t)];
const sinPintar = delInicial.flatMap((t) => [...t.matchAll(/^export class (\w+(?:Component|Directive|Pipe))\b/gm)].map((m) => m[1]))
  .filter((c) => !delInicial.some((t) => new RegExp(`^import [^;]*\\b${c}\\b`, 'm').test(t)));
ok(sinPintar.join() === 'AvisoComponent',
   `y la única pieza que viaja en él sin que nada suyo la pinte es la del aviso flotante: ${sinPintar.join(', ') || 'ninguna'}`);

// Conducir el paquete lo hace `paquete`, con un navegador; las demás usan
// `window.ng`, que no viaja en él. Aquí se mira lo que solo falla en el
// paquete: que falte lo que no es código, o un trozo que alguien pide.
console.log('\n— Y el paquete que se publicaría lleva lo que la aplicación pide —');
if (!construido) {
  console.log('  (sin paquete que leer: se salta este bloque, y la compilación ya consta como fallida)');
} else {
  const enDist = (p) => join(PAQUETE, p);
  const servidos = readdirSync(enDist('manuales')).filter(f => f.endsWith('.md')).sort();

  // Los manuales se sirven en `/manual` y no son código: pueden faltar del
  // paquete sin que nada deje de compilar, y en desarrollo Angular los sirve
  // desde el fuente.
  ok(manuales.length === 6, `los manuales del fuente son ${manuales.length}: cinco roles y su índice`);
  ok(servidos.join() === manuales.map(([f]) => f).join(), `y el paquete los lleva los ${servidos.length}, uno por uno`);

  // En la ruta que el componente pide: la carpeta de salida está en
  // `angular.json` y la petición en `manual.component.ts`, y nada más los ata.
  const salida = build.options.assets[0].output;
  const pide = fuenteDe('components/manual.component.ts')
    .match(/fetch\(`([^`$]*)\$\{/);
  ok(!!pide && pide[1].replace(/\/$/, '') === salida.replace(/\/$/, ''),
     `y los pide donde se dejan: el componente busca en «${pide?.[1]}» y se copian en «${salida}/»`);

  // Y la licencia de cada tipografía, que la SIL Open Font License exige que
  // viaje con ella. `terceros` la pide al servidor de desarrollo; lo que se
  // publica es el paquete, y una configuración de producción con sus propios
  // `assets` la perdería sin que nada lo dijera. Las tipografías, las que trae
  // `package.json`: una que se añadiera sin su licencia no pasaría.
  ninguno(TIPOGRAFIAS.filter(f => !existsSync(enDist(`licencias/${f}/LICENSE`))
    || !readFileSync(enDist(`licencias/${f}/LICENSE`), 'utf8').includes('SIL Open Font License')),
          `y lleva la licencia de las ${TIPOGRAFIAS.length} tipografías (${TIPOGRAFIAS.join(', ')}), con el texto de la OFL`, '; no: ');

  // Y la de lo ajeno que no llega por una importación, que la compilación no
  // recoge en `3rdpartylicenses.txt`: los iconos, casi todos de Heroicons, y la
  // hoja base de Tailwind. Las dos son MIT, que pide su aviso en cada copia.
  const SIN_RECOGER = ['heroicons', 'tailwindcss'];
  ninguno(SIN_RECOGER.filter(f => !existsSync(enDist(`licencias/${f}/LICENSE`))
    || !readFileSync(enDist(`licencias/${f}/LICENSE`), 'utf8').includes('Permission is hereby granted')),
          'y la de los iconos y la de la hoja base de Tailwind, con el aviso de la MIT', '; no: ');

  // Y el verificador, que Transparencia ofrece para descargar con los cinco
  // documentos: el mismo fichero que el de `herramientas/`, sin tocar, en la
  // ruta que pide su enlace.
  const verificador = enDist('herramientas/verificar.mjs');
  const pideElEnlace = /href="(herramientas\/verificar\.mjs)"/.exec(fuenteDe('components/transparencia/transparencia.component.ts'))?.[1];
  ok(pideElEnlace === 'herramientas/verificar.mjs' && existsSync(verificador)
     && readFileSync(verificador, 'utf8') === leer('herramientas', 'verificar.mjs'),
     'y el verificador que ofrece Transparencia, donde lo pide su enlace y tal como está en herramientas/');

  // La interfaz de depuración no viaja: con ella cualquiera alcanzaría las
  // señales del servicio desde la consola.
  const bundles = readdirSync(PAQUETE).filter(f => f.endsWith('.js'));
  ninguno(bundles.filter(f => readFileSync(enDist(f), 'utf8').includes('getComponent')),
          `ninguno de los ${bundles.length} ficheros del paquete lleva la interfaz de depuración`, ', salvo ');

  // Ni su hoja lleva más clases que las de las plantillas y las de `index.html`
  // (`source(none)`, en styles.css). Suelto, Tailwind recorre el proyecto
  // entero y mete las que solo nombran las comprobaciones: el cebo del
  // detector de `diseno`, `max-[560px]:px-2`, prohibido en las plantillas,
  // iría en el paquete.
  const hojaGlobal = Object.keys(salidas).find(f => f.endsWith('.css') && salidas[f].entryPoint);
  const css = hojaGlobal ? readFileSync(enDist(hojaGlobal), 'utf8') : '';
  ok(css.includes('.boton-secundario') && !css.includes('.max-\\[560px\\]\\:px-2'),
     'y su hoja lleva las clases de las plantillas, y no las que solo nombran las comprobaciones, como `max-[560px]:px-2`');
  const PALABRAS_DEL_CODIGO = /\.(ordinal|resize|static|table|transform|transition|visible)\{/g;
  ninguno([...new Set([...css.matchAll(/\.\\(![\w-]+)/g), ...css.matchAll(PALABRAS_DEL_CODIGO)].map(m => m[1]))],
          '  ni las que Tailwind saca de una negación o de una palabra corriente del código, que aparta `@source not inline`', '; sobran: ');

  // Lo que se pide ha de estar: cada referencia de `index.html` y cada
  // importación del metafile, de entrada o al llegar a una sala, con su
  // fichero en el paquete. En `index.html` van en un atributo, o en la lista
  // del cargador que la política de seguridad pone en lugar de cada
  // `<script src>`.
  const html = readFileSync(enDist('index.html'), 'utf8');
  const pedidos = new Map([...html.matchAll(/(?:src|href)="([^":?#]+\.(?:js|css))"|\['([^'":?#]+\.js)'/g)].map(m => [m[1] ?? m[2], 'index.html']));
  for (const [f, { imports }] of Object.entries(salidas)) {
    for (const { path, external } of imports) if (!external && !pedidos.has(path)) pedidos.set(path, f);
  }
  const sinDestino = [...pedidos].filter(([f]) => !existsSync(enDist(f))).map(([f, quien]) => `${quien} pide ${f}`);
  ok(pedidos.get(arranque) === 'index.html' && sinDestino.length === 0,
     `las ${pedidos.size} referencias del paquete tienen destino, empezando por las de \`index.html\`, que pide el arranque${salvo(sinDestino, '; no: ')}`);
  // Y cada sala diferida de `app.routes.ts` va en un trozo que el arranque
  // pide al llegar a ella, no al cargarse. No se cuentan trozos: el
  // empaquetador puede juntar salas.
  const diferidas = [...rutas.matchAll(/loadComponent: \(\) => import\('\.\/([^']+)'\)/g)].map(m => `src/${m[1]}.ts`);
  const alLlegar = (salidas[arranque]?.imports ?? []).filter(i => i.kind === 'dynamic-import').map(i => i.path);
  const sinTrozo = diferidas.filter(s => !alLlegar.some(f => salidas[f]?.inputs?.[s]));
  ok(diferidas.length > 0 && diferidas.length === (rutas.match(/loadComponent/g) || []).length && sinTrozo.length === 0,
     `y el arranque pide al llegar a ella cada una de las ${diferidas.length} salas diferidas, en ${new Set(alLlegar).size} trozos${salvo(sinTrozo, '; no: ')}`);
  ninguno(bundles.filter(f => f.startsWith('chunk-') && !pedidos.has(f)), 'y ninguno de sus trozos queda sin quien lo pida');

  // Un mapa de fuentes publicaría el fuente entero.
  ninguno(readdirSync(PAQUETE).filter(f => f.endsWith('.map')), 'y no se publica ningún mapa de fuentes');
}

// Con `<link rel="modulepreload">` en el índice, el navegador pide los trozos
// mientras lee la página. Los anuncia Angular, diez como mucho, y con Angular
// 22.3 no hay ninguno que anunciar: el empaquetador lo junta todo en el
// arranque. Si algún día hubiera más de diez, faltarían aquí. Que el navegador
// los pide a tiempo lo mira `paquete`.
console.log('\n— Y anuncia todos los trozos del arranque —');
if (!construido) {
  console.log('  (sin paquete que leer: se salta este bloque)');
} else {
  const indice = readFileSync(join(PAQUETE, 'index.html'), 'utf8');
  const anunciados = [...indice.matchAll(/<link rel="modulepreload" href="([^"]+)"[^>]*>/g)].map(m => m[1]);
  // Los del metafile (`trozosDelArranque`). Que no haya ninguno vale porque el
  // mismo metafile trae lo que el arranque pide al llegar a cada sala, que se
  // mira arriba.
  ok(!!arranque && delArranque.every(t => anunciados.includes(t)),
     delArranque.length
       ? `el índice anuncia los ${delArranque.length} que el arranque importa al cargarse`
       : 'el arranque no importa ningún trozo al cargarse: todo va en él');
  ok(!!arranque && anunciados.length === delArranque.length && anunciados.every(a => delArranque.includes(a)),
     '  y solo esos, una vez cada uno: ni los de una sala, que esperan a que se llegue a ella');
}

// La política la pone la compilación al principio de `index.html`
// (`security.autoCsp`, en angular.json): solo admite los guiones del índice,
// por su huella, y lo que estos cargan; uno colado en la página, no. Aquí, que
// esté y que la huella de cada guion del índice sea la que el navegador
// calculará. Que actúa lo mira `paquete`, con uno colado.
console.log('\n— Y lleva su política de seguridad, con la huella de cada guion —');
if (!construido) {
  console.log('  (sin paquete que leer: se salta este bloque)');
} else {
  const indice = readFileSync(join(PAQUETE, 'index.html'), 'utf8');
  // Van dos: la de la compilación, para los guiones, y la de `index.html`, para
  // lo demás. El navegador aplica las dos.
  const POLITICA = /<meta http-equiv="Content-Security-Policy" content="([^"]*)">/g;
  const politicas = [...indice.matchAll(POLITICA)].map(m => m[1]);
  const politica = politicas.find(p => p.includes("'strict-dynamic'")) ?? '';
  // Lo que da una política a cada directiva, por su nombre: de una repetida, el
  // navegador aplica la primera.
  const directivas = (p) => Object.fromEntries(p.split(';').map(d => d.trim().split(/\s+/)).reverse().map(([nombre, ...valores]) => [nombre, valores.join(' ')]));
  const deLosGuiones = directivas(politica), guiones = (deLosGuiones['script-src'] ?? '').split(' ').filter(Boolean);
  ok(guiones.includes("'strict-dynamic'") && deLosGuiones['object-src'] === "'none'" && deLosGuiones['base-uri'] === "'self'",
     `\`index.html\` la lleva: guiones por su huella y lo que estos cargan, sin objetos ni otra base («${politica.replace(/'sha256-[^']+'/g, "'sha256-…'") || 'ninguna'}»)`);
  // Y nada que la afloje: en los guiones, sus huellas y `'strict-dynamic'`, más
  // `https:` y `'unsafe-inline'`, que son para los navegadores de antes y los
  // de hoy ignoran junto a ellas. Un `'unsafe-eval'`, que la compilación pone
  // si se le pide, admitiría texto como código sin que nada más lo notara.
  ninguno(guiones.filter(g => !/^'sha256-[A-Za-z0-9+/]+=*'$/.test(g) && !["'strict-dynamic'", 'https:', "'unsafe-inline'"].includes(g)), 'y nada en ella la afloja');
  // La de `index.html` llega tal cual: limita al propio origen las imágenes
  // (con las incrustadas), los estilos, las tipografías y las conexiones, y no
  // deja enviar formularios. No nombra los guiones ni tiene `default-src`, que
  // los alcanzaría: son de la otra, y en desarrollo, donde la otra no va, las
  // comprobaciones evalúan en la página. Que actúa lo mira `paquete`.
  const deLaFuente = indiceDelFuente.match(new RegExp(POLITICA.source))?.[1] ?? '';
  const otra = politicas.find(p => p !== politica) ?? '', deLoDemas = directivas(otra);
  const LO_DEMAS = { 'img-src': "'self' data:", 'font-src': "'self'", 'connect-src': "'self'", 'style-src': "'self' 'unsafe-inline'", 'form-action': "'none'" };
  ok(politicas.length === 2 && !!otra && otra === deLaFuente && Object.entries(LO_DEMAS).every(([nombre, valor]) => deLoDemas[nombre] === valor)
     && !('script-src' in deLoDemas) && !('default-src' in deLoDemas),
     `y lleva la de \`index.html\`, que limita lo demás a la casa sin tocar los guiones («${otra || 'ninguna'}»)`);
  const enLinea = [...indice.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)]
    .map(m => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`);
  const sinHuella = enLinea.filter(h => !guiones.includes(h));
  ok(enLinea.length >= 2 && sinHuella.length === 0,
     `y en ella va la huella de cada uno de los ${enLinea.length} guiones del índice${sinHuella.length ? `; falta la de ${sinHuella.length}` : ''}`);
  ok(!/<script[^>]*\bsrc=/.test(indice) && !/<[a-z][^>]*\son[a-z]+\s*=/i.test(indice),
     'y no queda en él un guion pedido por su dirección ni código en un atributo de evento, que ella no dejaría ejecutar');
  // Y lo que pide el índice, atado a él por su huella
  // (`"subresourceIntegrity": true`, en angular.json): el cargador que pone la
  // política lleva la SHA-384 de cada guion que pide; cada enlace a una hoja o
  // a un trozo, la suya, y el mapa de importación, la de cada trozo que llega
  // después. El navegador no ejecuta ni aplica ninguno que no la dé, y la
  // huella de `index.html` ata así la de todo el código. Aquí, que cada una sea
  // la de su fichero; que actúa lo mira `paquete`, con el guion principal y un
  // trozo cambiados.
  const sha384 = (f) => existsSync(join(PAQUETE, f)) ? 'sha384-' + createHash('sha384').update(readFileSync(join(PAQUETE, f))).digest('base64') : '';
  const delCargador = [...indice.matchAll(/\['([^'":?#]+\.js)', [^,\]]*, [^,\]]*, [^,\]]*, (?:"([^"]*)"|null)/g)].map(m => [m[1], m[2] ?? '']);
  const enlazados = [...indice.matchAll(/<link\b[^>]*\bhref="([^":?#]+\.(?:css|js))"[^>]*>/g)].map(m => [m[1], /\bintegrity="([^"]*)"/.exec(m[0])?.[1] ?? '']);
  // El mapa lo escribe la compilación junto a `<base>`, y sin él no lo escribe
  // ni lo dice: se exigen todos los trozos del paquete.
  const delMapa = Object.entries(JSON.parse(/<script type="importmap">([^<]*)</.exec(indice)?.[1] ?? '{}').integrity ?? {});
  const trozos = readdirSync(PAQUETE).filter(f => /^chunk-.*\.js$/.test(f));
  const atados = [...delCargador, ...enlazados, ...trozos.map(f => [f, delMapa.find(([de]) => de === `./${f}`)?.[1]])];
  const sinAtar = atados.filter(([f, huella]) => !huella || huella !== sha384(f)).map(([f]) => f);
  ok(delCargador.some(([f]) => /^main-[A-Z0-9]+\.js$/.test(f)) && enlazados.length > 0 && trozos.length > 0 && sinAtar.length === 0,
     `y cada guion que pide su cargador (${delCargador.length}), cada hoja o trozo que enlaza (${enlazados.length}) y cada trozo que llega después (${trozos.length}, en el mapa de importación) lleva la huella SHA-384 de su fichero${salvo([...new Set(sinAtar)], '; no la llevan, o no es la suya: ')}`);
  // Y la codificación, delante del mapa, que la sacaría de donde el navegador la
  // busca si el servidor no la dice.
  ok(Buffer.from(indice).subarray(0, 1024).includes('<meta charset="UTF-8">'), 'y la codificación se declara en sus primeros 1024 octetos');
  // Ni el código del paquete evalúa texto: la política lo pararía, quizá sin que
  // la consola de `paquete` lo apunte. Basta con buscar `eval`, `Function` o
  // texto dado a un temporizador; se escapa `(() => {}).constructor(…)`, que no
  // se distingue de un `constructor` corriente.
  const evalua = (codigo) =>
    /\beval\b|\bFunction\s*(?:\(|\.\s*(?:call|apply)\s*\()|\bReflect\s*\.\s*construct\s*\(\s*Function\b|\bset(?:Timeout|Interval)\s*\(\s*['"`]/.test(codigo);
  ninguno(readdirSync(PAQUETE).filter(f => f.endsWith('.js') && evalua(readFileSync(join(PAQUETE, f), 'utf8'))),
          'y ningún fichero del paquete evalúa texto como código', ': lo hacen ');
  ok(['x=eval(t)', 'x=(0,eval)(t)', 'f=new Function("a","return a")', 'g=Function("return this")()',
      'h=Function.call(null,"return 1")', 'h=Function.apply(null,["return 1"])', 'h=Reflect.construct(Function,["return 1"])',
      'setTimeout("x()",0)', 'setInterval(`x()`,9)'].every(evalua)
     && !evalua('evaluar(x);y.evaluate(t);Function.prototype.call(f);const medieval=1;setTimeout(f,0);Reflect.construct(Map,[])'),
     '  y el detector reconoce `eval`, también indirecto, `Function` a secas, con `new`, `call`, `apply` o `Reflect.construct`, y un temporizador con texto; y no lo que solo se les parece');
}
