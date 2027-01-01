// `compila`, lo que se decide en un solo sitio, como quién coteja, los topes de
// los campos, el día de la DEMO o los documentos sellados. Escrito a mano en
// otro sitio, envejece sin que nada falle.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CODIGO_DE_LA_DEMO, DEMO_PUBLICADA, DISENO_DE_POLIVOZ } from '../../src/components/ui/direcciones.ts';
import { salvo } from '../comun.mjs';
import { cadaNodo, delPropio, desdeAqui, DOCUMENTOS, esComentario, fichaDeCita, ficheros, fuenteDe, hoja, indice, leer, miembrosDelServicio, ninguno, ok, paqueteDeNpm, RAIZ, readmeRaiz, renglonesLogicos, sinProsa, ts } from './base.mjs';

// Los renglones lógicos (`renglonesLogicos`, en `base.mjs`, que unen lo que el
// fuente parte con el operador delante) que cumplen la prueba: cuántos hay en
// un texto; y en `src/`, dónde están los escritos a mano, y cuántos dan nombre
// a lo que se busca.
const cuantosEn = (prueba, texto) => renglonesLogicos(texto).filter(r => prueba(r.texto)).length;
const buscar = (prueba, loNombra = () => false) => {
  const hay = ficheros.flatMap(([f, texto]) => renglonesLogicos(texto).filter(r => prueba(r.texto)).map(r => [`${desdeAqui(f)}:${r.i + 1}`, loNombra(r, f, texto)]));
  return { aMano: hay.filter(([, nombra]) => !nombra).map(([donde]) => donde), nombrados: hay.filter(([, nombra]) => nombra).length };
};

// El Gestor y el Anfitrión son los únicos roles con Inicio propio y sitio en el
// comicio. Lo dice `tieneModoParticipacion`, y solo él. Las listas de roles
// (`esRol`, `esRolDeCasa`) contienen la pareja con razón, pero con el
// Participante: se busca sola.
//
// Está en `pruebas/` para escribir la forma que persigue sin encontrarse a sí
// misma.
console.log('\n— «Gestor o Anfitrión» se decide en un solo sitio —');
ok(renglonesLogicos("if (a === 'x'\n    || b === 'y') {\n  c();\n}").map(r => r.texto).join(' | ') === "if (a === 'x' || b === 'y') { |   c(); | }"
   && renglonesLogicos('const n = a &&\n  b;\n// x ||\nf();').map(r => r.i).join() === '0,2,3',
   'los renglones lógicos unen lo que sigue a un operador, y no lo que sigue a un comentario');
{
  // Con `||`, o negada con `&&` (`rol !== 'Gestor' && rol !== 'Anfitrión'`): la
  // que junta un Gestor con un Anfitrión que no son la pareja (el Técnico hace
  // Anfitrión a un Gestor) no es esa.
  const prueba = (l) => !l.includes("'Participante'") && l.includes("'Gestor'") && l.includes("'Anfitrión'")
    && (l.includes('||') || (l.includes('&&') && /!==\s*'Gestor'/.test(l) && /!==\s*'Anfitrión'/.test(l)));
  ninguno(buscar(prueba).aMano, 'nadie decide la pareja escribiéndola');
  ok(["if (role === 'Gestor' || role === 'Anfitrión') {", "if (rol !== 'Gestor' && rol !== 'Anfitrión') return;",
      "const cargo = rol === 'Gestor'\n  || rol === 'Anfitrión';", "role === 'Participante' || role === 'Gestor' || role === 'Anfitrión'",
      "return quien === 'Técnico' && actual === 'Gestor' ? ['Anfitrión'] : [];"].map(t => cuantosEn(prueba, t)).join() === '1,1,1,0,0',
     'y reconoce la pareja sola, también negada y partida en dos renglones, sin confundirla con las listas que enumeran los roles ni con otra cuenta que los cite');
}

// La pareja de quien coteja y el trío de quien publica y vota tienen nombre
// (`ROLES_QUE_COTEJAN`, `ROLES_QUE_PARTICIPAN`), y una sala que los escribe a
// mano se queda atrás: si cotejara otro rol, el servicio admitiría su firma y
// la sala de Verificación no se le abriría. Vale la línea que les da nombre, en
// mayúsculas; las listas de otros roles no cuentan.
console.log('\n— Ni la pareja de quien coteja ni el trío de quien participa se escriben entre corchetes —');
{
  const CONJUNTOS = new Map([
    ['Anfitrión+Gestor', 'ROLES_QUE_COTEJAN'],
    ['Anfitrión+Gestor+Participante', 'ROLES_QUE_PARTICIPAN']
  ]);
  const ROL = String.raw`'(?:Participante|Gestor|Anfitrión|Técnico|Propietario)'`;
  const LISTA = new RegExp(String.raw`\[\s*${ROL}(?:\s*,\s*${ROL})*\s*\]`, 'g');
  // Los conjuntos con nombre que escribe un fuente, en cualquier orden y aunque
  // la lista se parta en varios renglones. Cada uno, con su renglón; no cuenta
  // el que va en un comentario ni el renglón que le da nombre.
  const enLista = (texto) => {
    const lineas = texto.split('\n');
    return [...texto.matchAll(LISTA)].flatMap(m => {
      const i = texto.slice(0, m.index).split('\n').length - 1;
      const l = lineas[i];
      if (esComentario(l) || /\b(?:const|readonly)\s+[A-Z][A-Z_]*\b/.test(l)) return [];
      const n = CONJUNTOS.get([...m[0].matchAll(/'([^']+)'/g)].map(r => r[1]).sort().join('+'));
      return n ? [{ n, i }] : [];
    });
  };
  const conjuntosDe = (texto) => enLista(texto).map(({ n }) => n).join();
  ninguno(ficheros.flatMap(([f, texto]) => enLista(texto).map(({ n, i }) => `${desdeAqui(f)}:${i + 1} (${n})`)), 'ninguna lista los escribe a mano');
  ok(conjuntosDe("canActivate: [porRol(['Anfitrión', 'Gestor'], true)]") === 'ROLES_QUE_COTEJAN'
     && conjuntosDe("en: ['Participante', 'Gestor', 'Anfitrión'] }") === 'ROLES_QUE_PARTICIPAN'
     && conjuntosDe("const quienes = [\n  'Gestor',\n  'Anfitrión'\n];") === 'ROLES_QUE_COTEJAN'
     && !["const ROLES_QUE_PARTICIPAN: readonly Rol[] = ['Participante', 'Gestor', 'Anfitrión'];",
          "    case 'Propietario': return ['Participante', 'Gestor', 'Anfitrión', 'Técnico'];",
          "    case 'Anfitrión': return ['Participante', 'Gestor'];"].some(conjuntosDe),
     'y reconoce los dos en cualquier orden, también partidos en varios renglones, sin confundirlos con otras listas ni con la línea que les da nombre');
}

// La pareja {Técnico, Propietario} es `esDelServicio`, en `roles.ts`, el
// complemento de `esRolDeCasa`.
console.log('\n— El personal del servicio se decide en un solo sitio —');
{
  const pareja = (l) => /\|\||&&/.test(l) && l.includes("'Técnico'") && l.includes("'Propietario'") && !l.includes("'Participante'");
  ninguno(buscar(pareja).aMano, 'nadie decide la pareja escribiéndola');
  ok(["if (rol === 'Técnico' || rol === 'Propietario') {", "if (d.rol !== 'Técnico' && d.rol !== 'Propietario') return 'sin-alcance';",
      "const delServicio = rol === 'Técnico'\n  || rol === 'Propietario';",
      "x === 'Participante' || x === 'Gestor' || x === 'Anfitrión' || x === 'Técnico' || x === 'Propietario'"].map(t => cuantosEn(pareja, t)).join() === '1,1,1,0',
     'y reconoce la pareja sola, también partida en dos renglones, sin confundirla con las listas que enumeran los roles');
}

// Lo que queda lo cuenta `quedanPorJuzgar`, en `votacion.ts`, que el servicio
// pregunta para la sesión (`comparacionesPorJuzgar`) y para cada comicio de
// «Comicios de la casa». Comparar votos y techo a mano en cada sitio deja que
// uno desfasado ofrezca una pareja que el servicio ya no propone. Pasarse del
// techo (votos anteriores a una retirada) es otro hecho, y lo cuenta la sala.
console.log('\n— Lo que queda por juzgar se cuenta en un solo sitio —');
{
  const cuenta = (l) => /votosDados\s*(<|>=)\s*[\w.]*limiteEfectivo\(\)|limiteEfectivo\(\)\s*(-|>|<=)\s*[\w.()]*votosDados/.test(l)
    || /(techo\w*(\([^()]*\))?|limiteEfectivo\(\))\s*-\s/.test(l);
  const { aMano, nombrados } = buscar(cuenta, ({ texto }) => texto.startsWith('export const quedanPorJuzgar = '));
  ok(nombrados === 1, 'la cuenta se hace en `quedanPorJuzgar`, en `votacion.ts`');
  ninguno(aMano, 'y nadie más la hace a mano');
  ok(/readonly comparacionesPorJuzgar = computed\(\(\) =>\s*quedanPorJuzgar\(/.test(fuenteDe('polivoz.service.ts')),
     'y la sesión se la pregunta');
  ok(['if (this.actividadPropia().votosDados >= this.limiteEfectivo()) return null;',
      '&& this.servicio.actividadPropia().votosDados < this.servicio.limiteEfectivo());',
      'Math.max(0, this.servicio.limiteEfectivo() - this.servicio.actividadPropia().votosDados)',
      'const quedan = Math.max(0, this.#techoDe(id) - this.#libroDe(id).filter(l => esVoto(l) && l.votante === yo).length);',
      'const quedan = this.servicio.actividadPropia().votosDados\n  < this.servicio.limiteEfectivo();',
      '@if (servicio.actividadPropia().votosDados > servicio.limiteEfectivo()) {'].map(t => cuantosEn(cuenta, t)).join() === '1,1,1,1,1,0',
     'y reconoce la comparación a mano, también partida en dos renglones o con el techo de otro comicio, sin confundirla con la de pasarse del techo');
}

// Las parejas las cuenta `parejasDistintas`, en `reglas.ts`, no un C(n, 2).
console.log('\n— Las parejas distintas se cuentan en un solo sitio —');
{
  // Con nombre suelto (`n`) o con acceso a propiedad (`pool.length`).
  const formula = (l) => /\b([\w.]+)\s*\*\s*\(\s*\1\s*-\s*1\s*\)/.test(l);
  const { aMano, nombrados } = buscar(formula, ({ i }, f, texto) => /reglas\.ts$/.test(f)
    && texto.split('\n').slice(Math.max(0, i - 3), i).some(a => a.includes('export function parejasDistintas(')));
  ok(nombrados === 1, 'la cuenta se hace en `parejasDistintas`, en el reglamento');
  ninguno(aMano, 'y nadie más la escribe');
  ok(['return n < 2 ? 0 : (n * (n - 1)) / 2;', 'const ajenas = vivas < 2 ? 0 : vivas * (vivas - 1) / 2;',
      'if (yaJuzgados.size >= (pool.length * (pool.length - 1)) / 2) return null;', 'const parejas = vivas *\n  (vivas - 1) / 2;',
      'const total = n * (m - 1);', 'const total = pool.length * (otra.length - 1);'].map(t => cuantosEn(formula, t)).join() === '1,1,1,1,0,0',
     'y el buscador reconoce la fórmula escrita con cualquier nombre, también con un acceso a propiedad o partida en dos renglones, y solo esa');
}

// Un día es `DIA_MS`, en `calendario.ts` (`fechaMasDias`), y no sus
// milisegundos escritos a mano.
console.log('\n— Un día se escribe en un solo sitio —');
{
  const dia = (l) => /\b86_?400_?000\b/.test(l);
  const { aMano, nombrados } = buscar(dia, ({ texto }, f) => /calendario\.ts$/.test(f) && texto.startsWith('export const DIA_MS = '));
  ok(nombrados === 1, 'un día se define en `DIA_MS`, en el calendario');
  ninguno(aMano, 'y nadie más escribe sus milisegundos');
  ok(dia('x / 86400000') && dia('x * 86_400_000') && !dia('x / 864000000') && !dia('186400000'),
     'y el buscador los reconoce con separadores y sin ellos, y solo esos');
}

// Un tope con número escrito es solo del campo: el servicio guardaría cualquier
// largo. Cada campo lee la constante de su regla (`LARGO_DE_UN_NOMBRE`,
// `LARGO_DE_UN_VINCULO`, `LARGO_DE_UN_MOTIVO`) con `zvLargo`, que cuenta
// caracteres como el servicio y no unidades de UTF-16 como `maxlength`. La
// clave de alta es la excepción: su campo deja sitio a los separadores, que el
// servicio quita (`normalizaClave`).
console.log('\n— Los topes de los campos los pone su regla —');
{
  const suelto = (l) => (/\bmaxlength\]?=/.test(l) && !l.includes('id="clave-de-alta"')) || /zvLargo\]?="\d/.test(l);
  ninguno(buscar(suelto).aMano, 'ningún campo pone su tope con un número suelto ni con `maxlength`');
  ok(['<input type="text" [(ngModel)]="comicio" maxlength="48">', '<input type="text" [attr.maxlength]="LARGO_DE_UN_NOMBRE">',
      '<input type="text" [zvLargo]="48">', '<input type="text" zvLargo="48">'].every(suelto)
     && !['<input type="text" [zvLargo]="LARGO_DE_UN_NOMBRE">', '<input id="clave-de-alta" type="text" maxlength="8">'].some(suelto),
     'y reconoce el número suelto y el `maxlength` sin confundirlos con el tope leído de su regla ni con la clave');

  // Y el mínimo, igual: lo pone su regla, `MINIMO_DE_UNA_CONTRIBUCION`; el cero
  // sí se escribe, que es «vacío». El de la contribución sale en cinco sitios
  // de su sala (el campo, el aviso, lo que falta, `esValida` y su texto):
  // escribirlo a mano y cambiarlo en uno apagaría el botón sin decir qué falta.
  const conCifra = (l) => /\b(?:largo|extension\(\)|caracteresDe\([^)]*\))\s*(?:<=?|>=?|===?)\s*(?!0\b)\d/.test(l);
  ninguno(buscar(l => !esComentario(l) && conCifra(l)).aMano, 'ningún largo se compara con una cifra escrita a mano');
  ok(['} @else if (largo > 0 && largo <= 10) {', 'return largo > 10 && largo <= tope;', 'if (caracteresDe(limpio) < 11) return',
      'const ok = this.extension() >= 11;'].every(conCifra)
     && !['} @else if (largo > 0 && largo < minimo) {', 'if (largo < MINIMO_DE_UNA_CONTRIBUCION) return'].some(conCifra),
     '  y reconoce la cifra escrita, sin confundirla con el cero ni con el mínimo leído de su regla');
}

// Cada ruta de Inicio dice de qué menú es (`inicio([...])`), y de ahí sale
// adónde lleva «Inicio» en el menú, el logotipo, la salida de las salas y los
// guardianes (`Armazon.inicio`). Una lista de rutas escrita aparte, en el
// servicio o en una pantalla, se desdiría de la tabla sin que nada fallara.
console.log('\n— El Inicio de cada menú se declara una vez, en la tabla de rutas —');
{
  const tabla = fuenteDe('app.routes.ts');
  const declarados = [...tabla.matchAll(/path: '([\w-]+)',[^}]*?menu: inicio\(\[([^\]]*)\]\)/g)]
    .flatMap(m => [...m[2].matchAll(/'([^']+)'/g)].map(c => [c[1], m[1]]));
  const contextos = ['participacion', 'Gestor', 'Anfitrión', 'Técnico', 'Propietario'];
  ok(declarados.map(([c]) => c).sort().join() === [...contextos].sort().join(),
     `cada uno de los ${contextos.length} menús tiene un Inicio, y uno solo: ${declarados.map(([c, ruta]) => `${c}, ${ruta}`).join('; ')}`);
  // Y nadie más escribe las rutas de los Inicios para decidir adónde se va: se
  // nombran en la tabla, y el armazón las lee de ella.
  const RUTA_DE_INICIO = /'\/panel(?:-[a-z]+)?'/;
  ninguno(buscar(l => !esComentario(l) && RUTA_DE_INICIO.test(l), (_, f) => f.endsWith('app.routes.ts')).aMano, 'y fuera de la tabla nadie escribe la ruta de un Inicio');
  ok(RUTA_DE_INICIO.test("return '/panel-gestor';") && RUTA_DE_INICIO.test("navigate(['/panel'])") && !RUTA_DE_INICIO.test("'/panelazo'"),
     '  y el buscador reconoce la ruta de un Inicio, y no lo que solo empieza igual');
}

// Cerrar la cuenta de un comicio concluido es irreversible, y se hace donde el
// día se mueve, no en un `effect`. Otro sitio que escribiera la fecha real o el
// viaje, de los que sale el día vigente, dejaría de cerrar cuentas en silencio.
console.log('\n— El día de la DEMO se mueve en un solo sitio —');
{
  const fuenteDelServicio = fuenteDe('polivoz.service.ts');
  // Con `.set(` o con `.update(`: las señales admiten las dos.
  const ESCRIBE = /this\._(?:hoyReal|desfaseDeLaDemo)\.(?:set|update)\(/;
  const escritos = (texto) => texto.split('\n').filter(l => ESCRIBE.test(l)).length;
  // El cuerpo de un método privado, hasta su llave de cierre a dos espacios.
  const cuerpoDe = (nombre) =>
    (fuenteDelServicio.match(new RegExp(`private ${nombre}\\([^)]*\\)[^{]*\\{([\\s\\S]*?)\\n  \\}`)) || [])[1] || '';
  const cuerpo = cuerpoDe('fijarDia');
  ok(escritos(fuenteDelServicio) === 2 && escritos(cuerpo) === 2,
     `la fecha real y el viaje se escriben en un solo sitio, uno tras otro, que es \`fijarDia\` (${escritos(cuerpo)} de ${escritos(fuenteDelServicio)})`);
  ok(escritos('this._hoyReal.set(dia);\nthis._desfaseDeLaDemo.update(d => d + 1);\nconst hoy = this._hoyReal();') === 2,
     '  y el detector cuenta la escritura con `.set(` y con `.update(`, no la lectura');
  // `alDia` reúne lo que el calendario cierra, en orden: primero congela los
  // comicios que abren su Votación, luego cierra los concluidos.
  const alDia = cuerpoDe('alDia');
  ok(/this\.alDia\(\)/.test(cuerpo) && /this\.cierraLosConcluidos\(\)/.test(alDia),
     'y que cierra en el mismo acto los comicios que el calendario deje concluidos, con su cuenta y sus huellas');
  const congela = alDia.indexOf('this.congelaLosQueVotan()');
  ok(congela >= 0 && congela < alDia.indexOf('this.cierraLosConcluidos()'),
     'y antes congela el censo y la lista de los que abrieron su Votación');
  // Lo que cambia un documento ya publicado empieza por ahí: así lo encuentra
  // comprometido, y no ha de acordarse de sellarlo. Lo hace por él el sobre de
  // los actos (`#acto`), que late antes de decidir (`latir`, que se pone al
  // día), y por él entra todo lo que quien mira escribe en el almacén. Se
  // vigila por la forma de la clase, no por una lista: un acto nuevo queda
  // vigilado el día que nace. El almacén son las señales que `#poner` escribe
  // desde `estado.servicio`. Cada miembro de la clase, con los suyos que nombra
  // (`this.x`, `this.#x`), si es privado, si es un acto
  // (`readonly x = this.#acto(…)`, o uno de los otros sobres, que lo llevan
  // dentro) y si escribe en el almacén. Los públicos que escriben fuera de un
  // acto, por sí o por lo que nombran: no cuenta lo que se nombra a través de
  // un acto, que ya se pone al día, ni lo que escriben por su cuenta `alDia`
  // (lo que el calendario cierra) y `#poner` (el estado que se restaura). Y los
  // actos que llaman a otro, por sí o por lo que nombran: con dos latidos,
  // entre ellos podría caer una frontera del calendario.
  const actosDe = (texto) => {
    // La señal propia que escribe una llamada (`this._x.set(`, `.update(`).
    const escrita = (n) => ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression)
      && ['set', 'update'].includes(n.expression.name.text) ? delPropio(n.expression.expression) : null;
    const deLaClase = miembrosDelServicio(texto), miembro = (nombre) => deLaClase.find(([n]) => n === nombre)?.[1];
    const almacen = new Set();
    if (miembro('#poner')) cadaNodo(miembro('#poner'), (n) => {
      if (escrita(n) && n.arguments[0]?.getText().startsWith('estado.servicio.')) almacen.add(escrita(n));
    });
    const miembros = new Map(), SOBRES = new Set(['#acto', '#actoGuardado', '#actoQueDa']);
    for (const [nombre, m] of deLaClase) {
      const inicial = ts.isPropertyDeclaration(m) ? m.initializer : undefined;
      const suyo = miembros.get(nombre) ?? { nombra: new Set(), escribe: false };
      suyo.privado = ts.isConstructorDeclaration(m) || (!!m.name && ts.isPrivateIdentifier(m.name))
        || !!ts.getModifiers(m)?.some(x => x.kind === ts.SyntaxKind.PrivateKeyword);
      suyo.acto = !!inicial && ts.isCallExpression(inicial) && SOBRES.has(delPropio(inicial.expression));
      cadaNodo(m, (n) => {
        if (delPropio(n)) suyo.nombra.add(delPropio(n));
        if (almacen.has(escrita(n))) suyo.escribe = true;
      });
      miembros.set(nombre, suyo);
    }
    // Los miembros que llegan a uno de `estos`, directamente o a través de
    // otros, sin pasar por los que `corta`.
    const llegan = (estos, corta = () => false) => {
      const dentro = new Set();
      for (let cambio = true; cambio;) {
        cambio = false;
        for (const [n, m] of miembros) {
          if (dentro.has(n) || corta(n) || ![...m.nombra].some(x => estos.has(x) || dentro.has(x))) continue;
          dentro.add(n);
          cambio = true;
        }
      }
      return dentro;
    };
    const actos = new Set([...miembros].filter(([, m]) => m.acto).map(([n]) => n));
    const POR_SU_CUENTA = new Set(['alDia', '#poner', ...actos]);
    const escriben = new Set([...miembros].filter(([n, m]) => m.escribe && !POR_SU_CUENTA.has(n)).map(([n]) => n));
    return {
      almacen: [...almacen], actos: [...actos],
      sinActo: [...escriben, ...llegan(escriben, n => POR_SU_CUENTA.has(n) || escriben.has(n))].filter(n => !miembros.get(n).privado).sort(),
      anidados: [...llegan(actos)].filter(n => actos.has(n)).sort(),
      otrosSobres: [...llegan(new Set(['#acto']))].filter(n => SOBRES.has(n)).sort(),
      ponenAlDia: [...miembros].filter(([, m]) => m.nombra.has('alDia')).map(([n]) => n).sort(),
      laten: [...miembros].filter(([, m]) => m.nombra.has('latir')).map(([n]) => n).sort(),
      sobre: miembro('#acto')?.getText() ?? ''
    };
  };
  const { almacen, actos, sinActo, anidados, otrosSobres, ponenAlDia, laten, sobre } = actosDe(fuenteDelServicio);
  ok(almacen.length === 5 && actos.length >= 25 && sinActo.length === 0,
     `nada público escribe en el almacén (${almacen.map(s => `\`${s}\``).join(', ')}) fuera de los ${actos.length} actos${salvo(sinActo, ': lo escriben ')}`);
  ok(otrosSobres.join() === '#actoGuardado,#actoQueDa' && anidados.length === 0,
     `y los otros dos sobres llevan dentro el de los actos, y ningún acto llama a otro${salvo(anidados, ': lo hacen ')}`);
  ok(/this\.latir\(\);\s*return hacer\(/.test(sobre) && laten.join() === '#acto,constructor' && ponenAlDia.join() === '#alDiaDelActa,fijarDia,latir',
     `y el sobre late antes de hacer el acto: solo laten él y el arranque (${laten.join(', ')}), y solo el latido, \`fijarDia\` y el acta de un olvido se ponen al día (${ponenAlDia.join(', ')})`);
  const cebo = actosDe(`export class PolivozService {
  private readonly _comicios = signal({});
  private readonly _casas = signal({});
  private readonly _sesion = signal(null);
  #acto<A extends unknown[], R>(hacer: (...args: A) => R): (...args: A) => R {
    return (...args) => {
      this.latir();
      return hacer(...args);
    };
  }
  private latir() {
    this.alDia();
  }
  #poner(estado: Estado) {
    this._comicios.set(estado.servicio.comicios);
    this._casas.set(estado.servicio.casas);
    this._sesion.set(estado.sesion);
  }
  private alDia() {
    this._comicios.update(c => c);
  }
  private enComicio(id: string) {
    this._comicios.update(c => ({ ...c, [id]: {} }));
  }
  readonly votar = this.#acto((id: string) => this.enComicio(id));
  readonly firmar = this.#actoGuardado((id: string) => this.pedir(id));
  renombrar(id: string) {
    this.enComicio(id);
  }
  olvidar() {
    this._casas.set({});
  }
  entrar() {
    this._sesion.set(null);
  }
  pedir(id: string) {
    return this.votar(id);
  }
  casas() {
    return this._casas();
  }
  saltar() {
    this.alDia();
  }
  adelantar() {
    this.latir();
  }
}
`);
  ok(cebo.almacen.join() === '_comicios,_casas' && cebo.actos.join() === 'votar,firmar' && cebo.anidados.join() === 'firmar'
     && cebo.sinActo.join() === 'olvidar,renombrar' && cebo.ponenAlDia.join() === 'latir,saltar' && cebo.laten.join() === '#acto,adelantar',
     `  y el detector ve al que escribe fuera de un acto, por sí o por lo que llama, al acto que llama a otro y al que late o se pone al día por su mano; no al acto, a quien lo llama, a quien lee ni a quien escribe la sesión (${[...cebo.sinActo, 'saltar', 'adelantar'].filter(n => [...cebo.sinActo, ...cebo.ponenAlDia, ...cebo.laten].includes(n)).join(', ') || 'nadie'})`);
}

// `styles.css` da nombre con `@utility` a las combinaciones que se repiten (el
// epígrafe, por ejemplo). Escrita a mano, una de ellas pinta lo mismo; por eso
// se leen las utilidades de la hoja y se prohíbe escribir entero lo que ya
// tiene nombre.
//
// Si una utilidad nueva señala quince ficheros, no era un nombre, sino dos
// clases que coinciden. Solo se leen las declaradas con `@apply`.
console.log('\n— Lo que ya tiene nombre no se vuelve a escribir a mano —');
{
  const utilidades = [...hoja.matchAll(/@utility\s+([\w-]+)\s*\{\s*@apply\s+([^;]+);/g)]
    .map(([, nombre, clases]) => [nombre, clases.trim().split(/\s+/)]);
  const clasesDe = (lista) => new Set(lista.split(/\s+/));
  // Las utilidades que una lista de clases escribe enteras, sin nombrarlas.
  const enteras = (lista) => utilidades.filter(([nombre, pide]) => !clasesDe(lista).has(nombre) && pide.every(c => clasesDe(lista).has(c))).map(([nombre]) => nombre);
  const enPlantillas = ficheros.flatMap(([f, texto]) => [...texto.matchAll(/\bclass="([^"]*)"/g)].map(([, lista]) => [desdeAqui(f), lista]));
  const aMano = enPlantillas.flatMap(([f, lista]) => enteras(lista).map(nombre => `${f} escribe \`${nombre}\` entera`));
  ok(utilidades.length > 0 && aMano.length === 0,
     `ninguna plantilla escribe a mano una de las ${utilidades.length} utilidades propias que declara la hoja${salvo([...new Set(aMano)], ': ', '; ')}`);

  // Las piezas también ponen clases (`zvBoton` con `boton`, `zvInterruptor`
  // con `interruptor`), enteras en una cadena y no en un `class="…"`: cuenta
  // como uso cada cadena entre comillas simples de un componente que nombre la
  // utilidad.
  const enCadenas = ficheros.filter(([f]) => /^src\/components\/.*\.ts$/.test(desdeAqui(f)))
    .flatMap(([, texto]) => [...sinProsa(texto).matchAll(/'([^'\n]*)'/g)].map(([, cadena]) => cadena));
  const usadas = new Set([...enPlantillas.map(([, lista]) => lista), ...enCadenas].flatMap(lista => [...clasesDe(lista)]));
  ninguno(utilidades.map(([nombre]) => nombre).filter(nombre => !usadas.has(nombre)), `y las ${utilidades.length} se usan`, '; sin usar: ');

  // El ejemplo se compone desde la hoja, con las clases que hoy tenga el
  // epígrafe.
  const ejemplo = 'block mb-2 ' + (utilidades.find(([n]) => n === 'epigrafe')?.[1] ?? []).join(' ');
  ok(/text-/.test(ejemplo) && enteras(ejemplo).includes('epigrafe')
     && !enteras('block mb-2 epigrafe').length && !enteras('font-bold uppercase tracking-[0.2em] text-[0.625rem] opacity-70').length,
     'y el buscador distingue la escrita a mano de la que ya se nombra');
}

// La celda que dice por qué no hay filas, a lo ancho de todas las columnas,
// lleva `data-sin-filas`, y la letra se la da la hoja (`td[data-sin-filas]`:
// pequeña, suave, en cursiva y centrada). Una tabla nueva que la escribiera con
// sus clases se vería igual hasta que la hoja cambiara la de las demás; sin
// nada, con la letra de sus filas. Se mira la celda del `@empty` que cierra el
// cuerpo de cada tabla (su `<tbody>`); la de una casa sin participantes, entre
// las casas de Permisos, es otra cosa, y va sin centrar.
console.log('\n— La fila de una tabla vacía lleva su marca, y la hoja la pinta —');
{
  const VACIA = /@empty\s*\{\s*<tr\b[^>]*>\s*<td\b([^>]*)>(?:(?!<\/tr>)[\s\S])*<\/tr>\s*\}\s*<\/tbody>/g;
  const celdas = (texto) => [...sinProsa(texto).matchAll(VACIA)].map(m => m[1]);
  const malMarcada = (atributos) => !/\sdata-sin-filas(?=[\s>=]|$)/.test(atributos) || /\sclass=/.test(atributos);
  const vistas = ficheros.flatMap(([ruta, texto]) => celdas(texto).map(atributos => [desdeAqui(ruta), atributos]));
  const mal = vistas.filter(([, atributos]) => malMarcada(atributos)).map(([ruta]) => ruta);
  ok(vistas.length >= 8 && mal.length === 0,
     `las ${vistas.length} filas de tabla vacía llevan \`data-sin-filas\` y ninguna clase${salvo([...new Set(mal)], ': no en ')}`);
  ok(/(?:^|\n)td\[data-sin-filas\]\s*\{\s*@apply\s+[^;]*\btext-pequeno\b[^;]*;/.test(sinProsa(hoja)),
     '  y la hoja les da su letra');
  // La fila vacía de un grupo no cierra la tabla.
  const fila = (td, tras = '</tbody>') => `} @empty {\n  <tr role="row">\n    <td ${td}><p>Nada.</p></td>\n  </tr>\n}\n${tras}`;
  ok([fila('role="cell" colspan="3" class="text-center italic"'), fila('colspan="2" data-sin-filas'),
      fila('colspan="5" class="italic"', '@if (g.quedan) {\n<tr><td colspan="5">Más</td></tr>\n}\n}\n</tbody>'), '} @empty {\n  <li>Nada.</li>\n}\n</ul>']
       .map(texto => celdas(texto).map(malMarcada).join()).join('|') === 'true|false||',
     '  y el buscador da con la celda del `@empty` que cierra cada tabla, marcada o no, y solo con ella');
}

// El diseño de Polivoz, en Zenodo, y el código de la DEMO, en GitHub, los
// enlazan el aviso de la DEMO, el pie, la portada, el manifiesto, la
// metodología, el Centro de ayuda y los manuales (lo que sale de `manuales/`).
// Las pantallas los leen de `direcciones.ts`: escrita a mano, una dirección se
// quedaría atrás al mudarse el repositorio. Los documentos, los flujos de
// GitHub, la ficha de cita, `package.json` y la página, que no pueden
// importarlas, han de dar las mismas, y el README de la raíz, las tres. La DEMO
// publicada es la raíz de polivoz.org.
console.log('\n— Las direcciones del diseño, del código y de la DEMO publicada se escriben en un solo sitio —');
{
  const DIRECCIONES = [DISENO_DE_POLIVOZ, CODIGO_DE_LA_DEMO, DEMO_PUBLICADA];
  const aMano = (texto) => DIRECCIONES.filter((d) => sinProsa(texto).includes(d));
  ninguno(ficheros.map(([f, texto]) => [desdeAqui(f), texto]).filter(([f]) => !f.endsWith('/ui/direcciones.ts')).flatMap(([f, texto]) => aMano(texto).map((d) => `${f} (${d})`)),
          'ninguna pantalla escribe a mano las direcciones de `direcciones.ts`');
  ok(aMano(`<a href="${DISENO_DE_POLIVOZ}">`).length === 1 && aMano(`// en ${CODIGO_DE_LA_DEMO}`).length === 0,
     '  y el detector caza la escrita en una plantilla, no la de un comentario');

  ok(DEMO_PUBLICADA === 'https://polivoz.org/', `la DEMO publicada es la raíz de polivoz.org: ${DEMO_PUBLICADA}`);

  // Los documentos: cada DOI es el del diseño; cada dirección de GitHub, la
  // del repositorio o algo dentro de él, y cada página de polivoz.org o de
  // GitHub Pages, la DEMO publicada o una de sus pantallas.
  const FLUJOS = join('..', '.github', 'workflows');
  const conDirecciones = [...DOCUMENTOS, ...[join('..', 'CITATION.cff'), ...readdirSync(join(RAIZ, FLUJOS)).map((f) => join(FLUJOS, f))].map((f) => [f, leer(f)])];
  // Una dirección acaba donde la frase: el punto o la coma que la siguen no son
  // suyos.
  const ajenas = (texto) => [...texto.matchAll(/https:\/\/(?:doi\.org|github\.com|[\w-]+\.github\.io|polivoz\.org)\/[^\s)>"'`]*/g)].map((m) => m[0].replace(/[.,;:]+$/, ''))
    .filter((d) => d !== DISENO_DE_POLIVOZ && d !== CODIGO_DE_LA_DEMO && !d.startsWith(CODIGO_DE_LA_DEMO + '/') && !d.startsWith(DEMO_PUBLICADA));
  const otras = conDirecciones.flatMap(([f, texto]) => ajenas(texto).map((d) => `${f} (${d})`));
  ok(conDirecciones.length >= 15 && otras.length === 0,
     `los ${conDirecciones.length} documentos enlazan el diseño, el código y la DEMO publicada con las direcciones de \`direcciones.ts\`${salvo(otras, '; no: ')}`);
  ok(ajenas(`[d](${DISENO_DE_POLIVOZ}) [c](${CODIGO_DE_LA_DEMO}/issues) [p](${DEMO_PUBLICADA}#/manifiesto) DOI: ${DISENO_DE_POLIVOZ}. https://doi.org/10.1/otro https://github.com/otro/repo. https://otra.github.io/demo/`).join()
       === 'https://doi.org/10.1/otro,https://github.com/otro/repo,https://otra.github.io/demo/',
     '  y el detector caza otro DOI, otro repositorio y otra página, no lo que va dentro del de la DEMO o de su página ni el punto que sigue a una');
  ok(DIRECCIONES.every((d) => readmeRaiz.includes(d)), 'el README de la raíz da las tres: el diseño, el código y la DEMO publicada');

  ok(fichaDeCita['repository-code'] === CODIGO_DE_LA_DEMO && fichaDeCita.url === DEMO_PUBLICADA && String(fichaDeCita.message ?? '').includes(DISENO_DE_POLIVOZ),
     'la ficha de cita (`CITATION.cff`) da el código y la DEMO publicada (`url`) y, en su mensaje, el diseño');

  // `package.json` no dice dónde avisar de un fallo, que nadie atiende.
  const { repository, bugs, homepage } = paqueteDeNpm;
  ok(repository?.url === `git+${CODIGO_DE_LA_DEMO}.git` && repository?.directory === 'zovilop' && bugs === undefined && homepage === DEMO_PUBLICADA,
     `y \`package.json\` da el repositorio y su carpeta en ${CODIGO_DE_LA_DEMO}, sin incidencias, y como portada la DEMO publicada`);

  // Y la página, lo que enseña un enlace compartido: su dirección es la de la
  // DEMO publicada, y su imagen, la tarjeta que se publica con ella (en
  // `public/`), con su dirección entera, que es lo que piden quienes la leen,
  // y con las medidas del fichero. Las da la cabecera del PNG: el ancho y el
  // alto, en los bytes 16 a 23.
  const meta = (propiedad) => indice.match(new RegExp(`<meta (?:property|name)="${propiedad}" content="([^"]*)">`))?.[1];
  const imagen = meta('og:image') ?? '';
  const tarjeta = imagen.startsWith(DEMO_PUBLICADA) ? join(RAIZ, 'public', imagen.slice(DEMO_PUBLICADA.length)) : '';
  const png = tarjeta && existsSync(tarjeta) ? readFileSync(tarjeta) : null;
  const medidas = png && png.toString('latin1', 1, 4) === 'PNG' ? [png.readUInt32BE(16), png.readUInt32BE(20)] : null;
  ok(meta('og:url') === DEMO_PUBLICADA && !!medidas,
     `la página da como su dirección la DEMO publicada, y como imagen un PNG que se publica con ella: ${tarjeta ? desdeAqui(tarjeta) : imagen || 'ninguna'}`);
  ok(!!medidas && meta('og:image:width') === String(medidas[0]) && meta('og:image:height') === String(medidas[1])
     && !!meta('og:image:alt') && meta('twitter:card') === 'summary_large_image',
     `  con sus medidas (${medidas ? medidas.join(' × ') : '¿?'}), un texto alternativo y en grande`);

  // Y sus dos avisos, el de «sin JavaScript» y el de un arranque fallido, que
  // salen cuando el pie no llega a pintarse: llevan al README del repositorio.
  const enlaces = (trozo) => [...(trozo ?? '').matchAll(/<a [^>]*href="([^"]*)"/g)].map((m) => m[1]);
  const sinGuiones = enlaces(indice.match(/<noscript>\s*<main[\s\S]*?<\/noscript>/)?.[0]);
  const sinArranque = enlaces(indice.match(/<div data-sin-arranque[\s\S]*?<\/div>/)?.[0]);
  ok(sinGuiones.join() === CODIGO_DE_LA_DEMO && sinArranque.join() === CODIGO_DE_LA_DEMO && ajenas(indice).length === 0,
     `y sus avisos de «sin JavaScript» y de arranque fallido llevan al README del repositorio (${[...sinGuiones, ...sinArranque].join(', ') || 'ningún enlace'})`);
}
