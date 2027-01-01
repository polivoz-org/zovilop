// `compila`, las comprobaciones y las herramientas: que cada espera fija diga
// por qué y cada ventana qué mira, que lo que piden al servicio exista, que
// cada pestaña se vigile, que cada guion se deje leer, que las herramientas
// arranquen y que ningún guion arrastre nombres sin usar.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';
import { salvo } from '../comun.mjs';
import { AQUI, arbolDe, cadaNodo, desdeAqui, esComentario, fuenteDe, GUIONES, guionesDe, ninguno, ok, RAIZ, renglonDe, ts } from './base.mjs';

// Una carpeta de usar y tirar para los cebos que se leen o se ejecutan de un
// fichero.
const enUnaCarpetaAparte = (usarla) => {
  const aparte = mkdtempSync(join(tmpdir(), 'zovilop-guiones-'));
  try { usarla(aparte); } finally { rmSync(aparte, { recursive: true, force: true }); }
};
// Los renglones de código de unos guiones que cumplen la prueba: «fichero:n».
const renglonesQue = (prueba, guiones) => guiones.flatMap(([ruta, texto]) => texto.split('\n')
  .flatMap((l, i, lineas) => !/^\s*\/\//.test(l) && prueba(l, lineas.slice(i + 1)) ? [`${basename(ruta)}:${i + 1}`] : []));

// Las esperas fijas que quedan esperan a que se pinte un difuminado, que no
// toca el DOM, o imitan un ritmo o una demora, como cuenta `pruebas/README.md`.
//
// Se leen con el analizador de TypeScript, no con una expresión regular: las
// llamadas a `waitForTimeout`, y los temporizadores con retardo que resuelven
// una promesa por sí solos, en Node o en la página: una espera a
// secas (`setTimeout(r, ms)`) o una ventana que acaba al vencer
// (`setTimeout(() => r(…), ms)`). No cuenta el temporizador que hace de techo:
// la promesa la resuelve también lo que se espera (en otro sitio que una salida
// temprana, `return r(…)`), y él solo corta si no llega.
//
// Las ventanas (`ventana`, en `comun.mjs`), que miran un rato que algo no
// pase, se cuentan aparte, por sus llamadas, y cada una lleva en un texto lo
// que mira.
console.log('\n— Y cada espera fija dice por qué, y cada ventana, qué mira —');
{
  const esperasFijas = (fuente) => {
    const raiz = arbolDe('guion.mjs', fuente);
    const renglon = (n) => renglonDe(raiz, n);
    const llamaA = (n, nombre) => ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === nombre;
    const halladas = [];
    const visitar = (n) => {
      // La espera de `ventana` se salta: cada ventana se cuenta por su llamada.
      if (ts.isFunctionDeclaration(n) && n.name?.text === 'ventana') return;
      if (llamaA(n, 'ventana')) {
        const motivo = n.arguments[2];
        halladas.push({ n: renglon(n), forma: 'ventana',
          motivo: !motivo ? '' : ts.isStringLiteral(motivo) || ts.isNoSubstitutionTemplateLiteral(motivo) ? motivo.text.trim()
            : ts.isTemplateExpression(motivo) ? motivo.getText(raiz).slice(1, -1).trim() : '' });
      }
      if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && n.expression.name.text === 'waitForTimeout') {
        halladas.push({ n: renglon(n), forma: 'waitForTimeout' });
      }
      const f = ts.isNewExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'Promise' ? n.arguments?.[0] : null;
      const r = f && (ts.isArrowFunction(f) || ts.isFunctionExpression(f)) && f.parameters[0] && ts.isIdentifier(f.parameters[0].name)
        ? f.parameters[0].name.text : null;
      if (r) {
        // Los temporizadores que la resuelven por sí solos, y los demás sitios
        // donde se resuelve.
        const propios = [], otros = [];
        const buscar = (m) => {
          if (llamaA(m, 'setTimeout') && m.arguments.length >= 2) {
            const [cb] = m.arguments;
            if ((ts.isIdentifier(cb) && cb.text === r)
                || (ts.isArrowFunction(cb) && !cb.parameters.length && llamaA(cb.body, r))) { propios.push(m); return; }
          }
          if (ts.isIdentifier(m) && m.text === r
              && !(ts.isCallExpression(m.parent) && m.parent.expression === m && ts.isReturnStatement(m.parent.parent))) otros.push(m);
          ts.forEachChild(m, buscar);
        };
        buscar(f.body);
        if (!otros.length) for (const t of propios) halladas.push({ n: renglon(t), promesa: renglon(n), forma: 'setTimeout' });
      }
      ts.forEachChild(n, visitar);
    };
    visitar(raiz);
    return halladas;
  };

  const dormidas = [], ventanas = [];
  for (const [ruta, fuente] of guionesDe(AQUI)) {
    const lineas = fuente.split('\n');
    for (const d of esperasFijas(fuente)) (d.forma === 'ventana' ? ventanas : dormidas).push({ donde: `${basename(ruta)}:${d.n}`, lineas, ...d });
  }

  // El motivo, en la misma línea, tras la llamada, o en las tres de arriba; el
  // de un temporizador, también sobre su promesa.
  const comentaEn = (d, n) => d.lineas.slice(Math.max(0, n - 4), n - 1).some(l => /^\s*\/\//.test(l));
  const sinMotivo = dormidas.filter(d => !(d.lineas[d.n - 1].split(`${d.forma}(`)[1] ?? '').includes('//')
    && !comentaEn(d, d.n) && !(d.promesa !== undefined && comentaEn(d, d.promesa))).map(d => d.donde);
  ok(dormidas.length > 0 && sinMotivo.length === 0, `las ${dormidas.length} esperas fijas que quedan llevan su motivo al lado${salvo(sinMotivo, '; no: ')}`);

  // Lo que mira una ventana lo enseña la mirilla.
  const mudas = ventanas.filter(v => v.motivo.length < 10).map(v => v.donde);
  ok(ventanas.length > 0 && mudas.length === 0,
     `y las ${ventanas.length} ventanas que miran un rato que algo no pase dicen qué miran, en un texto${salvo(mudas, '; no: ')}`);
  // Un motivo copiado de otra ventana dice en la mirilla lo que no mira. Las
  // que repiten el mismo dentro de un bucle son una sola.
  const porMotivo = new Map();
  for (const v of ventanas) porMotivo.set(v.motivo, new Set([...(porMotivo.get(v.motivo) ?? []), v.donde]));
  ninguno([...porMotivo].filter(([, sitios]) => sitios.size > 1).map(([m, sitios]) => `«${m}» en ${[...sitios].join(' y ')}`), 'y ninguna lleva el motivo de otra', ': ', '; ');

  const muestra = [
    "await page.waitForTimeout(300);",
    "await new Promise((r) => setTimeout(r, 600));",
    "const v = await page.evaluate(() => new Promise(resolve => {",
    "  if (!document.body) return resolve(null);",
    "  setTimeout(() => resolve(1), 2600);",
    "}));",
    "const techo = (p, ms) => new Promise((listo) => { const t = setTimeout(listo, ms, null); p.then((v) => { clearTimeout(t); listo(v); }); });",
    "const visto = await page.evaluate(() => new Promise((listo) => { const acaba = () => listo(1); addEventListener('x', acaba); setTimeout(acaba, 3000); }));",
    "await new Promise((r) => setTimeout(r));",
    "// await page.waitForTimeout(100);",
    "const texto = 'await page.waitForTimeout(100); new Promise((r) => setTimeout(r, 9))';",
    "export async function ventana(page, ms, motivo) { await page.waitForTimeout(ms); }",
    "await ventana(page, 400, 'que el contador no siga subiendo al soltar');",
    "await ventana(page, 300, `que ${tecla} no mueva la página`);",
    "await ventana(page, 300);"
  ].join('\n');
  const vistas = esperasFijas(muestra).map(d => `${d.forma}:${d.n}`);
  const motivos = esperasFijas(muestra).filter(d => d.forma === 'ventana').map(d => d.motivo);
  ok(vistas.join() === 'waitForTimeout:1,setTimeout:2,setTimeout:5,ventana:13,ventana:14,ventana:15'
     && motivos.join('|') === 'que el contador no siga subiendo al soltar|que ${tecla} no mueva la página|',
     `y el detector ve una espera a secas, la que acaba al vencer y una ventana con su motivo, en Node y en la página, y no un techo, un temporizador sin retardo, lo que solo se cita ni lo de dentro de \`ventana\` (${vistas.join(', ')})`);
}

// `ESPACIADO`, la hoja del criterio 1.4.12, lleva las cifras de una norma, y la
// usan las comprobaciones y la sonda; si se escribiera a mano en cada sitio, un
// cambio tendría que llegar a todos a la vez.
console.log('\n— La hoja de espaciado de WCAG se escribe una vez —');
{
  const escriben = GUIONES.filter(([, texto]) => /letter-spacing:\s*0?\.12em/.test(texto)).map(([r]) => desdeAqui(r));
  ok(escriben.join() === 'pruebas/comun.mjs', `solo \`comun.mjs\` escribe sus cifras: ${escriben.join(', ') || 'nadie'}`);
}

// Esto se mira en cada subida; las del navegador, no todas: un miembro del
// servicio renombrado las rompería en silencio. Cada llamada desde `pruebas/`
// (`s.algo(`, `servicio.algo(`, `constructor.algo`) ha de estar declarada en el
// servicio. Las ausencias a propósito se preguntan con `typeof`.
//
// Los miembros se leen con el analizador de TypeScript, y solo los de la clase:
// buscando renglones que empiecen por el nombre se contarían también la clave
// de un objeto literal (`registro: [`) o una llamada suelta dentro de un
// método, y un miembro renombrado seguiría dándose por declarado.
console.log('\n— Y lo que las comprobaciones le piden al servicio, el servicio lo tiene —');
{
  // Métodos del lenguaje y del DOM sobre variables que también se llaman `s`.
  const AJENOS = new Map([
    ['trim', 'de un texto'], ['has', 'de un conjunto'],
    ['querySelector', 'de un nodo'], ['querySelectorAll', 'de un nodo'], ['getAttribute', 'de un nodo']
  ]);
  const nombreDe = (n) => n && (ts.isIdentifier(n) || ts.isPrivateIdentifier(n) || ts.isStringLiteral(n)) ? n.text : null;
  // Los nombres de los miembros de la clase `clase` del fuente: propiedades,
  // métodos y accesores, también los estáticos, y los parámetros del
  // constructor que lo son.
  const miembrosDe = (fuente, clase) => {
    const nombres = [];
    cadaNodo(arbolDe('clase.ts', fuente), (nodo) => {
      if (!ts.isClassDeclaration(nodo) || nodo.name?.text !== clase) return;
      for (const m of nodo.members) nombres.push(m.name, ...(ts.isConstructorDeclaration(m) ? m.parameters.filter(p => ts.getModifiers(p)?.length).map(p => p.name) : []));
    });
    return new Set(nombres.map(nombreDe).filter(Boolean));
  };
  const delServicio = miembrosDe(fuenteDe('polivoz.service.ts'), 'PolivozService');
  // Lo que se pide: una llamada (`s.votar(`), una señal que solo se escribe
  // (`s._haySesion.set(`, `.update(`), una constante suelta (`s.X`), que se
  // lee sin llamarla, o un estático (`constructor.X`). Una propiedad
  // renombrada no da error: llega `undefined` a la aserción. El servicio se
  // llama siempre `s` (o `servicio`), también en las herramientas, que lo piden
  // igual. Las reglas no se le piden: se importan de su módulo.
  const PIDE = /\b(?:s|servicio)\.([A-Za-z_$][\w$]*)\s*(?:\(|\.(?:set|update)\s*\()|\b(?:s|servicio)\.([A-Z][A-Z0-9_]+)\b|\bconstructor\.([A-Za-z_$][\w$]*)/g;
  const pedidosEn = (texto) => [...texto.split('\n').filter(l => !esComentario(l)).join('\n').matchAll(PIDE)]
    .map(m => m[1] ?? m[2] ?? m[3]).filter(n => !AJENOS.has(n));
  const pedidos = new Map();
  for (const [ruta, texto] of GUIONES.filter(([r]) => !r.includes(`${join('pruebas', 'tests')}`))) {
    for (const n of pedidosEn(texto)) pedidos.set(n, new Set([...(pedidos.get(n) ?? []), desdeAqui(ruta)]));
  }
  ok(pedidosEn('// s' + '.citado()\nawait svc(page, (s) => s.votar(a, b));\ns._haySesion.set(true);\nconst u = s' + '.SUELTA;\ns.style.color;\nconstructor.FASES;')
       .join() === 'votar,_haySesion,SUELTA,FASES',
     'el inventario reconoce la llamada, la señal que solo se escribe, la constante suelta y el estático; no lo citado ni otra propiedad');
  const faltan = [...pedidos].filter(([n]) => !delServicio.has(n)).map(([n, en]) => `${n} (${[...en].join(', ')})`);
  ok(delServicio.size > 150 && pedidos.size > 150 && faltan.length === 0,
     `las ${pedidos.size} piezas del servicio que piden las comprobaciones existen entre sus ${delServicio.size} miembros${salvo(faltan, '; faltan: ', '; ')}`);
  // Y los dobles del servicio de las unitarias fingen miembros que existen: uno
  // que fingiera `login`, que el servicio no tiene, contaría lo que nadie
  // llama, y la prueba se cumpliría siempre. Se leen las claves del objeto
  // `servicio` de cada una y las de lo que se le mezcla al montarla
  // (`montaje({ entrarConRol: … })`, si el montaje lo esparce en él).
  const clavesDe = (objeto) => objeto.properties.map(p => nombreDe(p.name)).filter(Boolean);
  const fingidos = (texto) => {
    const arbol = arbolDe('doble.mjs', texto), claves = [], esparcidos = [];
    cadaNodo(arbol, (n) => {
      if (!ts.isVariableDeclaration(n) || n.name.getText(arbol) !== 'servicio' || !n.initializer || !ts.isObjectLiteralExpression(n.initializer)) return;
      claves.push(...clavesDe(n.initializer));
      // Lo que se esparce en él, si es un parámetro de la función que lo monta.
      for (const p of n.initializer.properties) {
        if (!ts.isSpreadAssignment(p) || !ts.isIdentifier(p.expression)) continue;
        let f = n.parent;
        while (f && !ts.isFunctionDeclaration(f)) f = f.parent;
        const i = f?.parameters.findIndex(q => ts.isIdentifier(q.name) && q.name.text === p.expression.text) ?? -1;
        if (f?.name && i >= 0) esparcidos.push([f.name.text, i]);
      }
    });
    cadaNodo(arbol, (n) => {
      if (!ts.isCallExpression(n) || !ts.isIdentifier(n.expression)) return;
      const dados = esparcidos.filter(([nombre]) => n.expression.text === nombre).map(([, i]) => n.arguments[i]);
      for (const arg of dados) if (arg && ts.isObjectLiteralExpression(arg)) claves.push(...clavesDe(arg));
    });
    return claves;
  };
  ninguno(GUIONES.filter(([r]) => r.endsWith('.test.mjs')).flatMap(([r, texto]) => [...new Set(fingidos(texto))].filter(n => !delServicio.has(n)).map(n => `${n} (${basename(r)})`)),
          'y los dobles del servicio de las unitarias solo fingen miembros que tiene', '; no tiene: ');
  ok(fingidos('function montar(cambios = {}) {\n  const servicio = { votar: () => 1, \'miNombre\': () => 2, ...cambios };\n}\n'
       + 'montar({ entrarComo: () => 3 });\notra({ nada: 1 });\nconst sala = { notService: 1 };').join() === 'votar,miNombre,entrarComo',
     '  y el lector toma las claves del doble y las de lo que se le esparce al montarlo, no las de otros objetos');

  const muestra = 'const suelto = { referentes: 1 };\nclass X {\n  static readonly FASES = FASES;\n'
    + '  readonly miNombre = this._u.asReadonly();\n  private estado = { registro: [], ahora: new Date() };\n'
    + '  constructor(private readonly router: Router, nada: number) {}\n'
    + '  votar(a: string): boolean {\n    guardarBorradores(a);\n    return setRole(a);\n  }\n  get fase() { return 1; }\n}\n'
    + 'function fuera() {}\nclass Otra { soporteEnCurso = 1; }';
  ok([...miembrosDe(muestra, 'X')].join() === 'FASES,miNombre,estado,router,votar,fase',
     'y el detector distingue un miembro declarado de la clave de un objeto, una llamada suelta o lo de fuera de la clase');
}

// La cabecera del servicio enumera los módulos sin Angular y lo que decide cada
// uno: ni un módulo sin apuntar ni una entrada sin módulo.
console.log('\n— Y el mapa de dónde está cada regla nombra todos los módulos —');
{
  const [cabecera] = fuenteDe('polivoz.service.ts').split(/^import /m);
  const enElMapa = [...cabecera.matchAll(/^\/\/\s{3}([\w-]+\.ts)\s/gm)].map(m => m[1]);
  const modulos = readdirSync(join(RAIZ, 'src/services')).filter(f => f.endsWith('.ts') && f !== 'polivoz.service.ts');
  const sinApuntar = modulos.filter(f => !enElMapa.includes(f));
  ok(modulos.length > 10 && sinApuntar.length === 0, `los ${modulos.length} módulos del servicio están en su mapa${salvo(sinApuntar, '; faltan: ')}`);
  ninguno(enElMapa.filter(f => !modulos.includes(f)), 'y el mapa no nombra ninguno que no exista');
}

// `vigilar` apunta lo que una pestaña hace mal (sus excepciones, los errores y
// los avisos de la consola, los recursos que no llegan, el bucle de
// ResizeObserver); una pestaña sin él puede fallar sin que nadie lo vea, con
// las aserciones en verde. `nuevaPagina` la vigila sola; la que se abre a mano
// con `newPage` lleva su `vigilar` justo después, antes de cargar nada (el
// guion que oye el bucle entra antes que la página), y la que se abre desde una
// vigilada, como un enlace con Ctrl o Cmd, la vigila `vigilar` desde que nace.
console.log('\n— Y cada pestaña que abren las comprobaciones se vigila —');
{
  const seAbre = (l) => /\.newPage\(/.test(l);
  const seVigila = (l, siguen) => {
    const nombre = l.match(/^\s*const (\w+) = await\b/)?.[1];
    return !!nombre && siguen.slice(0, 9).some(s => new RegExp(String.raw`\bawait vigilar\(${nombre}\b`).test(s));
  };
  const abiertas = renglonesQue(seAbre, guionesDe(AQUI)), sueltas = renglonesQue((l, siguen) => seAbre(l) && !seVigila(l, siguen), guionesDe(AQUI));
  ok(abiertas.length >= 5 && sueltas.length === 0,
     `las ${abiertas.length} pestañas que se abren a mano se vigilan desde antes de cargar${salvo(sueltas, '; no se vigila así ')}`);

  // Y lo que una sección provoca a propósito se retira solo de lo apuntado
  // desde que empezó (`retirarProvocados`): si se barriera la lista entera, un
  // error de una sección anterior que casara se borraría antes de contarse, y
  // la comprobación aprobaría.
  ninguno(renglonesQue(l => /\bfallos\.(?:splice|pop|shift)\(|\bfallos\.length\s*=(?!=)|retirarProvocados\(\s*\w+\s*,\s*0\s*,/.test(l), guionesDe(AQUI).filter(([r]) => basename(r) !== 'comun.mjs')),
          'y ninguna retira a mano lo que apuntó: lo provocado se retira con `retirarProvocados`, desde que empezó la sección', '; no lo hacen ');
}

// Una comprobación con navegador solo se carga al lanzarla: un nombre declarado
// dos veces en el mismo bloque, que Node rechaza al leer el módulo, no se vería
// en `rapidas`, y la comprobación fallaría después, con la batería ya andando y
// sin haber afirmado nada. Se leen todos los guiones, comprobaciones, unitarias
// y herramientas, como los lee Node, sin ejecutarlos: cada uno se compila como
// módulo (`vm.SourceTextModule`), en un solo proceso aparte.
console.log('\n— Y cada guion se deja leer —');
{
  const LEER = "import vm from 'node:vm'; import { readFileSync } from 'node:fs';"
    + " const rotas = []; for (const f of process.argv.slice(1)) {"
    + " try { new vm.SourceTextModule(readFileSync(f, 'utf8'), { identifier: f }); }"
    + " catch (e) { rotas.push([f, e.message]); } } console.log(JSON.stringify(rotas));";
  // Los que no se dejan leer, cada uno con lo que dice Node.
  const ilegibles = (rutas) => {
    const leidos = spawnSync(process.execPath, ['--experimental-vm-modules', '--no-warnings', '--input-type=module', '-e', LEER, ...rutas],
      { encoding: 'utf8' });
    return leidos.status === 0 ? JSON.parse(leidos.stdout) : [['el lector', `no arrancó: ${leidos.stderr.trim().split('\n')[0]}`]];
  };
  const rotos = ilegibles(GUIONES.map(([ruta]) => ruta)).map(([r, e]) => `${desdeAqui(r)}: ${e}`);
  ok(GUIONES.length > 90 && rotos.length === 0,
     `los ${GUIONES.length} guiones de las comprobaciones, las unitarias y las herramientas se dejan leer como módulos${salvo(rotos, ', salvo ', '; ')}`);
  enUnaCarpetaAparte((aparte) => {
    const cebo = join(aparte, 'cebo.mjs'), sano = join(aparte, 'sano.mjs');
    writeFileSync(cebo, "const porCotejar = 1;\n{ const porCotejar = 2; }\nconst porCotejar = 3;\n");
    writeFileSync(sano, "import { join } from 'node:path';\nconst a = 1;\n{ const a = 2; }\nawait join('x');\nexport const b = import.meta.url + a;\n");
    const vistos = ilegibles([cebo, sano]).map(([r, e]) => `${basename(r)}: ${e}`);
    ok(vistos.join() === "cebo.mjs: Identifier 'porCotejar' has already been declared",
       `  y el lector caza el nombre repetido en un bloque, y no lo que se repite dentro de otro ni lo propio de un módulo (${vistos.join('; ') || 'nada'})`);
  });
}

// No todas se ejecutan en la CI: la sonda, `estropear`, el icono y las imágenes
// se usan a mano, de tarde en tarde. Una errata, o un cambio en `comun.mjs` que
// les quite un nombre, no se vería hasta el día en que alguien las necesitara.
console.log('\n— Y las herramientas siguen arrancando —');
{
  // Lo que un fichero toma de otro del proyecto (`../pruebas/comun.mjs`,
  // `./argumentos.mjs`, `../src/services/nucleo.ts`) y ese no da. Cada módulo
  // de destino se carga de verdad, una vez.
  const modulos = new Map();
  const deFuera = async (desde, texto) => {
    const faltan = [];
    for (const m of texto.matchAll(/import\s*\{([^}]*)\}\s*from\s*'(\.{1,2}\/[^']+)'/g)) {
      const destino = join(dirname(desde), m[2]);
      if (!modulos.has(destino)) modulos.set(destino, await import(pathToFileURL(destino).href).catch((e) => ({ [Symbol.for('error')]: e.message })));
      const dado = modulos.get(destino);
      for (const n of m[1].split(',').map(n => n.trim().split(/\s+as\s+/)[0]).filter(Boolean)) {
        if (!(n in dado)) faltan.push(`${m[2]}: \`${n}\``);
      }
    }
    return faltan;
  };
  const HERRAMIENTAS = join(RAIZ, 'herramientas');
  const ficheros = guionesDe(HERRAMIENTAS);
  const rotas = [];
  for (const [ruta, texto] of ficheros) {
    for (const falta of await deFuera(ruta, texto)) rotas.push(`${basename(ruta)} toma ${falta}, que ya no se da`);
  }
  ok(ficheros.length >= 4 && rotas.length === 0,
     `lo que las ${ficheros.length} herramientas toman de los ${modulos.size} módulos del proyecto que importan está${salvo(rotas, ', salvo: ', '; ')}`);
  // También renombrado y en varios renglones.
  const cebo = "import {\n  URL as DEMO,\n  entrarSinMas as entrar, chromiumDeLaMaquina\n} from '../pruebas/comun.mjs';\n"
    + "import { leerArgumentos, leerArgumentosAparte } from './argumentos.mjs';\nimport { azarSembrado } from '../src/services/nucleo.ts';";
  const halladas = await deFuera(join(HERRAMIENTAS, 'cebo.mjs'), cebo);
  ok(halladas.join() === '../pruebas/comun.mjs: `entrarSinMas`,./argumentos.mjs: `leerArgumentosAparte`',
     `  y el detector caza el nombre que falta en cualquiera de ellos (${halladas.join(', ') || 'ninguno'})`);
}

// `seleccion`, `documentacion`, `estatico`, `imagenes`, `construir` y `estilo`
// solo actúan si se las ejecuta, no al importarlas. Comparar `process.argv[1]`
// con la ruta del módulo tal cual falla con una ruta que pasa por un enlace
// simbólico: Node da la del módulo sin enlaces, y la herramienta no haría nada y
// saldría con 0. Lo dice Node (`import.meta.main`), y nadie lee `process.argv[1]`.
console.log('\n— Y la herramienta que también se importa sabe cuándo es la orden —');
{
  const leenLaOrden = (guiones) => renglonesQue(l => /\bprocess\.argv\[1\]/.test(l), guiones);
  ninguno(leenLaOrden(GUIONES), 'ningún guion compara a mano la orden con su ruta: lo dice `import.meta.main`', '; lo hacen ');
  // La muestra se compone, para que el detector no se encuentre a sí mismo.
  const orden = 'process.argv' + '[1]';
  ok(leenLaOrden([['cebo.mjs', `// ${orden} === x\nif (${orden} === fileURLToPath(import.meta.url)) {\nif (import.meta.main) {\nconst a = process.argv[2];`]]).join() === 'cebo.mjs:2',
     '  y el detector ve la comparación escrita, no la cita en un comentario, la pregunta a `import.meta.main` ni otro argumento');
  const usan = ['seleccion', 'documentacion', 'estatico', 'imagenes', 'construir', 'estilo']
    .filter(n => /\bif \(import\.meta\.main\) \{/.test(GUIONES.find(([r]) => r === join(RAIZ, 'herramientas', n + '.mjs'))?.[1] ?? ''));
  ok(usan.length === 6, `las seis herramientas que se importan preguntan a \`import.meta.main\` si son la orden (${usan.join(', ')})`);

  // El enlace es de carpeta, que en Windows (`junction`) no pide permisos.
  enUnaCarpetaAparte((aparte) => {
    const real = join(aparte, 'real'), enlace = join(aparte, 'enlace');
    mkdirSync(real);
    writeFileSync(join(real, 'orden.mjs'), "console.log(import.meta.main ? 'orden' : 'importado');\n");
    writeFileSync(join(real, 'importa.mjs'), "import './orden.mjs';\n");
    symlinkSync(real, enlace, 'junction');
    const dice = (ruta) => spawnSync(process.execPath, [ruta], { encoding: 'utf8' }).stdout.trim();
    const vistas = [dice(join(real, 'orden.mjs')), dice(join(enlace, 'orden.mjs')), dice(join(real, 'importa.mjs'))];
    ok(vistas.join() === 'orden,orden,importado',
       `  y \`import.meta.main\` reconoce la orden por su ruta y por un enlace, y no al importarla (${vistas.join(', ')})`);
  });
}

// La aplicación tiene prohibidos los nombres sin usar (`noUnusedLocals`, en
// `tsconfig.json`); las comprobaciones son JavaScript, que el compilador no
// mira: una importación que sobra confunde a quien lee, y una variable que no
// se lee suele ser una aserción a medio escribir. Se pasa el comprobador de
// TypeScript con `checkJs` y `noUnusedLocals`, y solo se atiende a lo que
// sobra: el resto de lo que dice de un JavaScript sin tipos no es de aquí.
//
// Y a lo que dice de una llamada a una función de `src/` con menos argumentos
// de los que pide su firma: cuando la firma gana uno, sus llamadas desde las
// comprobaciones no se revisan, y la que pasa porque `undefined` se comporta
// como `false` pasa por accidente. Las de las funciones del propio JavaScript
// no cuentan: sin tipos, todo parámetro es opcional.
//
// Y a lo que dice de un nombre de bloque que se lee antes de su declaración:
// el que tapa una importación de su mismo nombre rompe la comprobación a
// medio camino, con la batería ya andando, y no al cargarla.
console.log('\n— Y las comprobaciones no arrastran nombres sin usar, ni llaman a lo tipado con argumentos de menos, ni leen un nombre antes de declararlo —');
{
  // También las herramientas, que nadie usa a diario.
  const guiones = GUIONES.map(([ruta]) => ruta);
  // Lo que `noUnusedLocals` dice de un nombre, de una importación entera o de
  // un desestructurado entero que no se leen; y de una llamada con menos
  // argumentos de los que pide.
  const SOBRA = new Set([6133, 6192, 6198]);
  const ARIDAD = new Set([2554, 2555]);
  // Lo que dice de una variable, una clase o un enumerado de bloque leídos
  // antes de su declaración.
  const ANTES = new Set([2448, 2449, 2450]);
  // Lo que dicen de `ficheros`, con lo tipado en `tipado` (una carpeta): lo que
  // sobra y las llamadas cortas a una función que se declara allí. Se importan
  // los módulos con su extensión, como Node los carga.
  const diagnosticos = (ficheros, tipado) => {
    const programa = ts.createProgram(ficheros, {
      allowJs: true, checkJs: true, noUnusedLocals: true, noEmit: true, skipLibCheck: true, allowImportingTsExtensions: true,
      target: ts.ScriptTarget.ES2024, module: ts.ModuleKind.NodeNext, moduleResolution: ts.ModuleResolutionKind.NodeNext
    });
    const comprobador = programa.getTypeChecker();
    const donde = (f, d) => `${desdeAqui(f)}:${d.file.getLineAndCharacterOfPosition(d.start).line + 1}`;
    // La llamada más de dentro de las que abarcan lo que señala el diagnóstico.
    const llamadaEn = (fuente, inicio) => {
      let hallada;
      cadaNodo(fuente, (n) => {
        if ((ts.isCallExpression(n) || ts.isNewExpression(n)) && n.getStart(fuente) <= inicio && inicio < n.getEnd()) hallada = n;
      });
      return hallada;
    };
    const sobrantes = [], cortas = [], antes = [];
    for (const f of ficheros) {
      const fuente = programa.getSourceFile(f);
      for (const d of programa.getSemanticDiagnostics(fuente)) {
        const texto = ts.flattenDiagnosticMessageText(d.messageText, ' ');
        if (SOBRA.has(d.code)) sobrantes.push(`${donde(f, d)} (${texto})`);
        if (ANTES.has(d.code)) antes.push(`${donde(f, d)} (${texto})`);
        if (!ARIDAD.has(d.code)) continue;
        const llamada = llamadaEn(fuente, d.start);
        const declarada = llamada && comprobador.getResolvedSignature(llamada)?.declaration?.getSourceFile().fileName;
        if (declarada && !relative(tipado, declarada).startsWith('..') && declarada.endsWith('.ts')) cortas.push(`${donde(f, d)} (${texto})`);
      }
    }
    return { sobrantes, cortas, antes };
  };
  const { sobrantes: hallados, cortas, antes } = diagnosticos(guiones, join(RAIZ, 'src'));
  ok(guiones.length > 90 && hallados.length === 0,
     `los ${guiones.length} guiones de las comprobaciones, las unitarias y las herramientas no declaran nada que no lean${salvo(hallados, ': ', '; ')}`);
  ninguno(cortas, 'y ninguno llama a una función de `src/` con menos argumentos de los que pide su firma', ': ', '; ');
  ninguno(antes, 'y ninguno lee un nombre de su bloque antes de declararlo', ': ', '; ');
  enUnaCarpetaAparte((aparte) => {
    const cebo = join(aparte, 'cebo.mjs');
    writeFileSync(join(aparte, 'tipado.ts'), 'export function decide(a: number, b: boolean): number { return b ? a : 0; }\n');
    writeFileSync(cebo, "import { readFileSync, existsSync } from 'node:fs';\nimport { decide } from './tipado.ts';\nconst { a, b } = { a: 1, b: 2 };\nconst nada = 3;\n"
      + "const suelta = (x, y) => x + y;\nconsole.log(a, existsSync('x'), decide(1, true), decide(2), suelta(1));\n"
      + "{ console.log(existsSync); const existsSync = 1; console.log(existsSync); }\n");
    const vistos = diagnosticos([cebo], aparte);
    ok(vistos.sobrantes.length === 3 && ['readFileSync', "'b'", 'nada'].every((n) => vistos.sobrantes.some((v) => v.includes(n))),
       `  y el detector ve la importación, el nombre de la desestructura y la constante que sobran (${vistos.sobrantes.length})`);
    ok(vistos.cortas.length === 1 && /:6 /.test(vistos.cortas[0]),
       `  y la llamada corta a una función tipada, no la entera ni la de una función suelta (${vistos.cortas.join(', ') || 'ninguna'})`);
    ok(vistos.antes.length === 1 && /:7 /.test(vistos.antes[0]),
       `  y el nombre que tapa una importación y se lee antes de declararse (${vistos.antes.join(', ') || 'ninguno'})`);
  });
}
