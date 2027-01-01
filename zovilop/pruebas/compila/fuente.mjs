// `compila`, las normas del fuente y de las plantillas: lo que lleva cada
// pantalla, cómo se escriben los textos, las fechas y los motivos, las capas
// del servicio y lo que no entienden los navegadores que admite Angular ni, en
// los módulos puros, Node.
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseTemplate } from '@angular/compiler';
import { sinCitas } from '../../herramientas/estilo.mjs';
import { crearCalendario, fechaAnunciada } from '../../src/services/calendario.ts';
import { salvo } from '../comun.mjs';
import { AQUI, arbolDe, arranque, cadaNodo, CARPETAS_DEL_PROYECTO, deCorrido, DEL_PROYECTO, delPropio, desdeAqui, enElFuente, esComentario, ficheros, ficherosConElIndice, fuenteDe, GUIONES, hoja, leer, manuales, miembrosDelServicio, ninguno, ok, RAIZ, readme, renglonDe, rutas, sinProsa, ts } from './base.mjs';

// El pie dice de quién es el diseño, dónde está el código y qué atajos hay, y
// la barra de la aplicación falta en varias pantallas, como la portada y el
// acceso. Las pantallas se leen de las rutas, no de una lista escrita aquí.
console.log('\n— Y cada pantalla lleva el pie —');
const pantallas = (() => {
  const marcas = [...rutas.matchAll(/path: '([^']*)'/g)];
  return marcas.map((m, i) => {
    const trozo = rutas.slice(m.index, i + 1 < marcas.length ? marcas[i + 1].index : rutas.length);
    if (/redirectTo/.test(trozo)) return null;   // ni la redirección del manual ni el comodín son pantallas
    const inmediata = trozo.match(/component:\s*(\w+)/);
    const fichero = trozo.match(/import\('([^']+)'\)/) ?? (inmediata && rutas.match(new RegExp(`import \\{ ${inmediata[1]} \\} from '([^']+)'`)));
    return { ruta: m[1] || '«portada»', fichero: fichero?.[1] ?? null };
  }).filter(Boolean);
})();
// Se mira la plantilla sin comentarios, que pueden citar `<app-pie …>` sin
// pintarlo. Va de `template:` a la comilla invertida que la cierra: dentro no
// puede haber otra.
const plantilla = (p) => {
  const fuente = fuenteDe(p.fichero.replace(/^\.\//, '') + '.ts');
  const abre = fuente.indexOf('template: `');
  if (abre < 0) return null;
  const cierra = fuente.indexOf('`', abre + 'template: `'.length);
  return fuente.slice(abre, cierra < 0 ? undefined : cierra).replace(/<!--[\s\S]*?-->/g, '');
};
ok(pantallas.length > 0 && pantallas.every(p => p.fichero),
   `de cada una de las ${pantallas.length} rutas se sabe qué componente la pinta`);
if (pantallas.every(p => p.fichero)) {
  ninguno(pantallas.filter(p => plantilla(p) === null).map(p => p.ruta), 'y todas llevan su plantilla escrita en el propio componente', '; no se encuentra en ');
  ninguno(pantallas.filter(p => !(plantilla(p) ?? '').includes('<app-pie')).map(p => p.ruta), `y las ${pantallas.length} llevan el pie`, '; falta en ');
}

// `Math.random()` es predecible; para lo que nadie deba adivinar, la buena es
// `crypto.getRandomValues`. En la DEMO, da igual, pero el código puede copiarse
// a un sitio con servidor. Cada uso lleva delante un comentario que hable del
// azar.
console.log('\n— Y cada azar dice para qué sirve —');
{
  // Sin paréntesis: pasar `Math.random` sin llamarla, como el azar de otra
  // función, también es usarla.
  const AZAR = /Math\.random\b/;
  const HABLA = /\bazar|Math\.random|aleatori|crypto\.getRandomValues/i;

  // El motivo se busca en el bloque de comentario que encabeza el código, a
  // doce renglones como mucho: lo que hay entre la cabecera de una función y el
  // sorteo de dentro.
  const bloqueQueLoEncabeza = (lineas, i) => {
    let j = i - 1, saltados = 0;
    while (j >= 0 && !/^\s*\/\//.test(lineas[j])) { if (++saltados > 12) return []; j--; }
    const ultimo = j;
    while (j >= 0 && /^\s*\/\//.test(lineas[j])) j--;
    return lineas.slice(j + 1, ultimo + 1);
  };

  const sitios = [];
  for (const [ruta, texto] of ficheros) {
    const lineas = texto.split('\n');
    lineas.forEach((l, i) => {
      if (esComentario(l)) return;      // la mención en un comentario no es un uso
      if (AZAR.test(l)) sitios.push({ ruta, n: i + 1, l, lineas, i });
    });
  }
  const mudos = sitios.filter(d => !HABLA.test(d.l.split('//')[1] ?? '') && !bloqueQueLoEncabeza(d.lineas, d.i).some(l => HABLA.test(l)))
    .map(d => `${desdeAqui(d.ruta)}:${d.n}`);
  ok(sitios.length > 0 && mudos.length === 0,
     `cada uso de \`Math.random\` en la aplicación (${sitios.length}) lleva por delante un motivo que nombra el azar${salvo(mudos, '; no: ')}`);

  ok(ficheros.some(([, t]) => /crypto\.getRandomValues/.test(t)),
     'y en alguna parte está escrito que la buena es `crypto.getRandomValues`');

  const finge = (comentario) => bloqueQueLoEncabeza([comentario, 'const x = Math.random();'], 1).some(l => HABLA.test(l));
  ok(finge('// El azar de aquí es de adorno.') && !finge('// Devuelve el identificador.'),
     'y el buscador distingue un motivo que habla del azar de uno que no');
}

// Las fechas, DD/MM/AAAA. Se mira el código y no la pantalla: un recorrido solo
// alcanza las fechas de su camino.
console.log('\n— Ninguna fecha se escribe con el año a medias —');
{
  const codigo = ficheros.filter(([p]) => p.endsWith('.ts'));
  const formatos = [], aMedias = [];
  for (const [f, src] of codigo) {
    for (const [, formato] of src.matchAll(/date:'([^']*)'/g)) {
      formatos.push(formato);
      // Con día o mes, el año entero; los que solo dicen la hora no lo llevan.
      if (/[dM]/.test(formato) && !/yyyy/.test(formato)) aMedias.push(`${desdeAqui(f)}: ${formato}`);
    }
    // Los documentos descargables usan su formateador, no la tubería.
    if (/getFullYear\(\)\s*\.toString\(\)\s*\.slice\(-2\)/.test(src)) aMedias.push(`${desdeAqui(f)}: getFullYear().slice(-2)`);
  }
  // Las de los plazos («se abrirá el…», «venció el…») no pasan por la tubería:
  // salen del calendario con `fechaAnunciada`, y se preguntan aparte, debajo.
  ok(formatos.length >= 10 && aMedias.length === 0, `las ${formatos.length} fechas y horas con formato declarado, con el año de cuatro cifras${salvo(aMedias, '; no: ', ' · ')}`);
  const plazo = fechaAnunciada(crearCalendario({ fecha: '2026-03-22', huso: 'Europe/Madrid', diaDeCierre: 0 }), 'finVotacion');
  ok(plazo === '19/04/2026', `y las de los plazos, día/mes/año con el año entero: ${plazo}`);

  const conFecha = [...new Set(formatos.filter(f => /[dM]/.test(f)))];
  ok(conFecha.every(f => f.startsWith('dd/MM/yyyy')), `y todas en el orden de aquí, día/mes/año: ${conFecha.join(', ')}`);

  // La hora, entera, menos en una frase hablada («de visita desde las 14:32»).
  const horas = [...new Set(formatos.filter(f => /[Hm]/.test(f)))];
  ok(horas.every(f => /HH:mm:ss/.test(f) || f === 'HH:mm'), `y las horas: ${horas.join(', ')}`);

  // El momento de un plazo acaba en la zona del comicio si quien lee está en
  // otra («a las 12:00, hora de Madrid»), un inciso que cierra lo que lo sigue:
  // una coma, un punto, dos puntos o un paréntesis, y no otra palabra. Desde la
  // zona del comicio no se ve, y las capturas fijan el huso.
  const seguido = (texto) => [...texto.matchAll(/momentoDelHito\([^)]*\)\s*\}\}?\s*\p{Ll}+/gu)].map((m) => m[0]);
  ninguno(codigo.flatMap(([f, src]) => seguido(src).map((m) => `${desdeAqui(f)}: ${m}`)), 'y el momento de un plazo no sigue en mitad de una oración', ': ', ' · ');
  ok(seguido("se cierra el {{ servicio.momentoDelHito('finVotacion') }} y han pasado").length === 1
     && seguido('hasta el ${s.momentoDelHito(\'finPublicacion\')} cuando').length === 1
     && seguido("se cierra el {{ servicio.momentoDelHito('finVotacion') }}, y han pasado").length === 0,
     '  y el detector lo reconoce en una plantilla y en un texto compuesto, sin confundirlo con el que cierra con una coma');
}

// Se mira el fuente, por los que dependen de la fase: todo interruptor es
// `zvInterruptor`, que no se deja aplastar, y ninguno se escribe con su `role`.
// Son los tres de Mi perfil y el de la lista de atajos; la cifra fija delata
// uno nuevo. Cómo se ven lo mide `legible`, con navegador.
console.log('\n— Ningún interruptor de la DEMO se deja aplastar —');
{
  let piezas = 0, aMano = 0;
  for (const [f, src] of ficheros) {
    if (!f.startsWith(join(RAIZ, 'src', 'components')) || !f.endsWith('.ts') || f.endsWith('interruptor.component.ts')) continue;
    piezas += (src.match(/<button\b[^>]*\[?zvInterruptor\b/g) ?? []).length;
    aMano += (src.match(/role="switch"/g) ?? []).length;
  }
  ok(piezas === 4, `la DEMO tiene cuatro interruptores, y los cuatro son la pieza (${piezas})`);
  ok(aMano === 0, `y ninguno se escribe a mano (${aMano})`);
}

// Un buscador es una pieza: cómo se busca lo decide `busqueda.ts`, y cómo se ve
// y se oye, `app-buscador`. El campo de búsqueda de una lista solo existe
// dentro de ella. El del manual no filtra una lista: es un formulario que busca
// al enviarse, en el documento y en los demás manuales, y su aviso dice dónde
// sale lo buscado (`manual.component.ts`).
console.log('\n— Un buscador se escribe con su pieza —');
{
  const campo = /<input\b[^>]*\btype="search"/;
  ninguno(ficheros.filter(([f, texto]) => !/(?:buscador|manual)\.component\.ts$/.test(f) && campo.test(sinProsa(texto))).map(([f]) => desdeAqui(f)),
          'ningún campo de búsqueda fuera de `app-buscador`');
  ok(/<form role="search"[^>]*\(submit\)[^]*?<input\b[^>]*\btype="search"/.test(sinProsa(fuenteDe('components/manual.component.ts'))),
     'y el del manual, el único otro, va en su formulario, que busca al enviarse');
  const usos = enElFuente((texto) => texto.match(/<app-buscador\b/g) ?? []).length;
  ok(usos >= 8, `y la pieza la usan las ocho listas que se buscan (${usos})`);
  ok(campo.test('<input #x type="search" [value]="q()">') && !campo.test('<app-buscador idCampo="x" />'),
     'y el patrón distingue el campo a mano de la pieza');
}

// Sin `RouterLink` entre las importaciones del componente, `routerLink` se
// queda en un atributo más: el enlace sale sin destino, no se enfoca ni lleva a
// ninguna parte, y Angular no lo dice al compilar.
console.log('\n— Cada enlace de la aplicación importa su directiva —');
{
  const enlaza = (texto) => /\s\[?routerLink\]?=/.test(sinProsa(texto));
  const importa = (texto) => /\bimports:\s*\[[^\]]*\bRouterLink\b/.test(texto);
  const conEnlace = ficheros.filter(([, texto]) => enlaza(texto));
  const sinDirectiva = conEnlace.filter(([, texto]) => !importa(texto)).map(([f]) => desdeAqui(f));
  ok(conEnlace.length >= 30 && sinDirectiva.length === 0,
     `los ${conEnlace.length} componentes con enlaces de la aplicación importan \`RouterLink\`${salvo(sinDirectiva, '; no: ')}`);
  ok(enlaza('<a routerLink="/ayuda">') && enlaza('<a [routerLink]="r">') && !enlaza('<!-- <a routerLink="/x"> -->')
     && importa('imports: [A,\n    RouterLink, B],') && !importa('imports: [A, B],\n  template: `<a routerLink="/x">`'),
     'y el detector reconoce el enlace, fijo o enlazado, y la directiva entre las importaciones');
}

// Un campo no lleva texto de muestra (`placeholder`): se va justo al
// escribir, que es cuando hace falta, y lo que diría (que el motivo queda
// firmado, el formato de la zona, por qué datos se busca) va en el rótulo o en
// la nota de debajo, que se queda. Lo lleva solo la caja donde se escribe la
// contribución, en la sala de publicación, que invita a empezar.
console.log('\n— Ningún campo lleva texto de muestra, salvo la caja de la contribución —');
{
  // Con las comillas de cada atributo, que pueden llevar un «>» («largo > tope»).
  const MARCADOR = /<(input|textarea)\b(?:[^>"']|"[^"]*"|'[^']*')*?\s(?:placeholder|\[placeholder\]|\[attr\.placeholder\])=/g;
  const conMuestra = (texto) => [...texto.matchAll(MARCADOR)].map((m) => m[1]);
  const hallados = enElFuente(conMuestra).map(([f, campo]) => `${campo} en ${f}`);
  ok(hallados.length === 1 && /^textarea en .*\/publicacion\.component\.ts$/.test(hallados[0]),
     `ningún campo con texto de muestra salvo la caja de la contribución: ${hallados.join(', ') || 'ninguno'}`);
  ok(conMuestra('<input id="x" type="text" placeholder="Clave"><input [placeholder]="pista()">'
       + '<textarea [attr.aria-invalid]="largo > tope" placeholder="Escribe"></textarea><input id="x" type="text" class="entrada">').join() === 'input,input,textarea',
     '  y el patrón distingue un campo con texto de muestra de uno sin él');
}

// Cada componente es OnPush, como los hace Angular 22 si no se le pide otra
// cosa: nadie lo repite ni pide la otra detección (`Eager`), que repinta toda
// la descendencia con cualquier evento y tapa lo que cambia sin avisar. Eso lo
// destapa, en desarrollo, el repaso de todas las vistas que pide `main.ts`.
console.log('\n— Cada componente se repinta por lo suyo —');
{
  const declara = /\bchangeDetection\s*:/;
  const componentes = ficheros.filter(([, texto]) => /@Component\(/.test(sinProsa(texto)));
  const piden = componentes.filter(([, texto]) => declara.test(sinProsa(texto))).map(([f]) => desdeAqui(f));
  ok(componentes.length >= 70 && piden.length === 0, `ninguno de los ${componentes.length} componentes elige cómo se repinta${salvo(piden, ', salvo ')}`);
  ok(/provideCheckNoChangesConfig\(\{\s*exhaustive:\s*true,\s*interval:\s*\d+\s*\}\)/.test(sinProsa(arranque)),
     'y en desarrollo Angular repasa a menudo todas las vistas, también las que no tocaba repintar');
  ok(declara.test("@Component({\n  selector: 'x',\n  changeDetection: ChangeDetectionStrategy.Eager,\n  template: ''\n})")
       && !declara.test("@Component({ selector: 'x', template: '<p>{{ n() }}</p>' })"),
     'y el patrón caza la detección elegida');
}

// El reloj lo lee el latido del servicio (`latir`), cada segundo y al empezar
// cada acto. Lo demás del servicio lee su hora (`_latido`): un acto decide y
// fecha con una sola lectura, y lo que se pinta no cambia entre dos latidos. En
// desarrollo, Angular repasa todas las vistas a cualquier hora (`main.ts`), y
// lo que leyera el reloj cambiaría sin avisar al cruzar una frontera del
// calendario: la consola diría NG0100, y las comprobaciones con navegador, que
// la escuchan, fallarían.
console.log('\n— El servicio lee el reloj en un solo sitio —');
{
  // Los miembros de la clase que leen el reloj (`Date.now()`, o `new Date()`
  // sin argumentos), y los parámetros que lo toman por omisión.
  const relojDe = (texto) => {
    const leeElReloj = (n) => (ts.isCallExpression(n) && n.expression.getText() === 'Date.now')
      || (ts.isNewExpression(n) && n.expression.getText() === 'Date' && !n.arguments?.length);
    const loLee = (n) => leeElReloj(n) || !!ts.forEachChild(n, loLee);
    const leen = new Set(), porOmision = [];
    for (const [nombre, m] of miembrosDelServicio(texto)) cadaNodo(m, (n) => {
      if (leeElReloj(n)) leen.add(nombre);
      if (ts.isParameter(n) && n.initializer && loLee(n.initializer)) porOmision.push(`${nombre}(${n.name.getText()})`);
    });
    return { leen: [...leen], porOmision };
  };
  const { leen, porOmision } = relojDe(fuenteDe('polivoz.service.ts'));
  ok(leen.join() === '_latido,latir' && porOmision.length === 0,
     `el servicio lee el reloj al nacer y en su latido (\`latir\`), y ningún parámetro lo toma por omisión (lo leen ${leen.join(', ')}${salvo(porOmision, '; por omisión, ')})`);
  const cebo = relojDe(`export class PolivozService {
  private _latido = signal(Date.now());
  private latir() {
    this._latido.set(Date.now());
  }
  fase(ahora: number = Date.now()): string {
    return ahora > 0 ? 'Votación' : 'Registro';
  }
  get hoy(): number {
    return new Date().getDate();
  }
  readonly dia = computed(() => new Date(this._latido()).getDate());
}
`);
  ok(cebo.leen.join() === '_latido,latir,fase,hoy' && cebo.porOmision.join() === 'fase(ahora)',
     `  y el detector ve el reloj en un miembro, en un accesor y por omisión en un parámetro, y no la fecha de una hora dada (${cebo.leen.join(', ')}; ${cebo.porOmision.join(', ')})`);
}

// El servicio lleva sus tres capas en una sola clase (su cabecera), y las
// separa lo que se vigila aquí:
//   - las derivadas por identificador (`#por`), que dan lo mismo a cualquiera
//     que mire;
//   - los escritores del almacén (`enComicio`, `enCasa`, `enMiembro`), que
//     escriben donde se les dice;
//   - el reloj de cada comicio, lo que pregunta a `reloj.ts`.
// Ninguno alcanza la sesión ni lo que la pestaña guarda en sus claves
// (`leerGuardado`): ni por sí ni por lo que nombra. Si uno lo hiciera, lo del
// almacén dependería de quien mira, y llevarlo a una pieza aparte ya no sería
// solo moverlo.
console.log('\n— Lo que tendría un servidor no toca la sesión ni la pestaña —');
{
  // Cada miembro de la clase, con los suyos que nombra (`this.x`, `this.#x`), si
  // es una derivada por identificador, si pregunta a `reloj.ts` y si nace de lo
  // guardado en la pestaña. Y los que llegan a la sesión o a lo de la pestaña,
  // cada uno con el miembro por el que llega: ellos mismos, y quien nombra a
  // uno que llega.
  const capas = (texto) => {
    const delReloj = new Set(arbolDe('polivoz.service.ts', texto).statements
      .filter(d => ts.isImportDeclaration(d) && d.moduleSpecifier.text === './reloj')
      .flatMap(d => d.importClause?.namedBindings?.elements ?? []).map(e => e.name.text));
    const llama = (n) => ts.isCallExpression(n) && ts.isIdentifier(n.expression) ? n.expression.text : null;
    const miembros = new Map();
    for (const [nombre, m] of miembrosDelServicio(texto)) {
      const suyo = miembros.get(nombre) ?? { nombra: new Set(), por: false, reloj: false, pestana: false };
      const inicial = ts.isPropertyDeclaration(m) ? m.initializer : undefined;
      if (inicial && ts.isCallExpression(inicial)) suyo.por ||= delPropio(inicial.expression) === '#por';
      cadaNodo(m, (n) => {
        if (delPropio(n)) suyo.nombra.add(delPropio(n));
        if (delReloj.has(llama(n))) suyo.reloj = true;
        if (inicial && llama(n) === 'leerGuardado') suyo.pestana = true;
      });
      miembros.set(nombre, suyo);
    }
    const raices = [...miembros].filter(([n, m]) => n === '_sesion' || m.pestana).map(([n]) => n);
    const llegan = new Map(raices.map(n => [n, n]));
    for (let cambio = true; cambio;) {
      cambio = false;
      for (const [n, m] of miembros) {
        const por = llegan.has(n) ? undefined : [...m.nombra].find(x => llegan.has(x));
        if (por !== undefined) { llegan.set(n, por); cambio = true; }
      }
    }
    // Lo que de `nombres` llega, con su camino: «#x → quien → miNombre → _sesion».
    const camino = (n) => llegan.get(n) === n ? [n] : [n, ...camino(llegan.get(n))];
    const queLlegan = (nombres) => nombres.filter(n => llegan.has(n)).map(n => camino(n).join(' → '));
    const de = (que) => [...miembros].filter(([, m]) => m[que]).map(([n]) => n);
    return { miembros, raices, llegan, queLlegan, delReloj, derivadas: de('por'), preguntanAlReloj: de('reloj') };
  };
  const ESCRITORES = ['enComicio', 'enCasa', 'enMiembro'];
  const lista = (nombres) => nombres.map(n => `\`${n}\``).join(', ').replace(/, ([^,]*)$/, ' y $1');
  const {
    miembros, raices, llegan, queLlegan, delReloj, derivadas, preguntanAlReloj
  } = capas(fuenteDe('polivoz.service.ts'));
  const dePestana = raices.filter(n => n !== '_sesion');
  ok(miembros.size > 400 && ['_sesion', 'aparte', '_salaDeFirmaMontada'].every(n => raices.includes(n))
     && ['miNombre', 'casaActiva', 'guardarBorradorPropio'].every(n => llegan.has(n)),
     `de los ${miembros.size} miembros del servicio, ${llegan.size} tocan la sesión o lo que la pestaña guarda en sus claves, por sí o por lo que nombran: ${dePestana.length} campos (${lista(dePestana)})`);
  const llegadas = (nombres) => salvo(queLlegan(nombres), ': llegan ', '; ');
  ok(derivadas.length >= 60 && !queLlegan(derivadas).length, `ninguna de las ${derivadas.length} derivadas por identificador (\`#por\`) las toca${llegadas(derivadas)}`);
  ok(ESCRITORES.every(n => miembros.has(n)) && !queLlegan(ESCRITORES).length, `ni los escritores del almacén, ${lista(ESCRITORES)}${llegadas(ESCRITORES)}`);
  ok(delReloj.size >= 5 && preguntanAlReloj.length >= 5 && !queLlegan(preguntanAlReloj).length,
     `ni los ${preguntanAlReloj.length} que preguntan al reloj de cada comicio (\`reloj.ts\`)${llegadas(preguntanAlReloj)}`);

  const cebo = capas(`import { trasLoEscrito } from './reloj';
export class PolivozService {
  private _sesion = signal<Sesion | null>(null);
  private _comicios = signal<Record<string, Comicio>>({});
  private borradores: Borrador[] = leerGuardado(CLAVE_BORRADORES, revisarBorradores, []);
  readonly miNombre = computed(() => this._sesion()?.nombre ?? '');
  #por<I extends string, T>(calcular: (id: I) => T): (id: I) => T {
    return calcular;
  }
  private quien(): string {
    return this.miNombre();
  }
  private readonly comicio = this.#por((id: string) => this._comicios()[id]);
  readonly #limpia = this.#por((id: string) => this.comicio(id)?.nombre ?? '');
  readonly #sucia = this.#por((id: string) => this.comicio(id)?.nombre ?? this.quien());
  private hora(id: string): number {
    return trasLoEscrito(this.comicio(id)?.inicio ?? 0, []);
  }
  private horaDelBorrador(): number {
    return trasLoEscrito(this.borradores.length, []);
  }
}
`);
  const cazadas = [...cebo.queLlegan(cebo.derivadas), ...cebo.queLlegan(cebo.preguntanAlReloj)];
  ok(cebo.derivadas.join() === 'comicio,#limpia,#sucia' && cebo.preguntanAlReloj.join() === 'hora,horaDelBorrador'
     && cazadas.join('; ') === '#sucia → quien → miNombre → _sesion; horaDelBorrador → borradores',
     `  y el detector ve la sesión tras lo que se llama y lo guardado en la pestaña, y no lo que solo toca el almacén (${cazadas.join('; ') || 'nada'})`);
}

// Sin `type`, un `<button>` envía su formulario: Intro pulsaría el primero, que
// al convocar es «Cancelar». Todos lo declaran (el interruptor lo pone él), y
// en cada formulario envía uno solo.
console.log('\n— Cada botón dice si envía su formulario —');
{
  // La etiqueta entera, aunque un atributo lleve un «>»: `[disabled]="n > 0"`.
  const botones = (texto) => [...texto.matchAll(/<button\b((?:[^>"']|"[^"]*"|'[^']*')*)>/g)].map(m => m[1]);
  const sinTipo = (texto) => botones(texto).filter(a => !/\stype="(?:button|submit)"/.test(a) && !/\[zvInterruptor\]/.test(a));
  const envian = (texto) => [...texto.matchAll(/<form\b[^>]*>([\s\S]*?)<\/form>/g)]
    .map(([, dentro]) => botones(dentro).filter(a => /\stype="submit"/.test(a)).length);
  const malos = enElFuente(sinTipo).map(([f, a]) => `${f}: <button${deCorrido(a).slice(0, 50)}…>`);
  const cuantos = enElFuente(botones).length;
  ok(cuantos > 100 && malos.length === 0, `los ${cuantos} botones de las plantillas declaran su tipo${salvo(malos, '; no: ', '; ')}`);
  const formularios = enElFuente(envian);
  const torcidos = formularios.filter(([, n]) => n !== 1).map(([f, n]) => `${f} con ${n}`);
  ok(formularios.length >= 6 && torcidos.length === 0, `y cada uno de los ${formularios.length} formularios envía con un solo botón${salvo(torcidos, '; no: ')}`);
  // También con un «>» en un atributo o en dos renglones.
  ok(sinTipo('<button (click)="x()">X</button><button type="button">Y</button><button [zvInterruptor]="c()"></button>'
       + '<button [disabled]="n > 0"\n  (click)="z()">Z</button><button [disabled]="n > 0" type="submit">W</button>').length === 2
     && envian('<form><button type="submit">A</button><button type="button">B</button></form><button type="submit">C</button><form><input></form>').join() === '1,0',
     'y el detector caza el botón sin tipo y cuenta los que envían en cada formulario');
}

// Ningún bloque (un `<div>`, un `<p>`) va dentro de un botón, un párrafo, un
// rótulo, un título o un `<span>`, donde el HTML solo admite texto: fuera de la
// norma, cada navegador y cada lector lo resuelven a su manera. Se mira en el
// árbol de la plantilla, como la lee el compilador de Angular, y cuenta también
// el componente que pinta un bloque.
console.log('\n— Ningún bloque va donde el HTML solo admite texto —');
{
  const BLOQUE = /^(?:address|article|aside|blockquote|details|dialog|div|dl|fieldset|figure|footer|form|h[1-6]|header|hr|main|nav|ol|p|pre|section|table|ul)$/;
  const SOLO_TEXTO = /^(?:button|code|em|h[1-6]|label|p|small|span|strong)$/;
  const plantillasDe = (texto) => [...texto.matchAll(/selector: '([^']+)'(?:(?!selector: ')[\s\S])*?template: `([^`]*)`/g)]
    .map(([, selector, html]) => ({ selector, nodos: parseTemplate(html, selector).nodes }));
  const dentroDe = (n) => ['children', 'branches', 'groups', 'empty'].flatMap((k) => n[k] ?? []);
  const pintaUno = (nodos) => nodos.some((n) => BLOQUE.test(n.name) || pintaUno(dentroDe(n)));
  const malPuestos = (plantillas) => {
    const deBloque = new Set(plantillas.filter((p) => pintaUno(p.nodos)).map((p) => p.selector));
    const mirar = (nodos, dentro) => nodos.flatMap((n) => [
      ...(dentro && (BLOQUE.test(n.name) || deBloque.has(n.name)) ? [`<${n.name}> en <${dentro}>`] : []),
      ...mirar(dentroDe(n), SOLO_TEXTO.test(n.name) ? n.name : BLOQUE.test(n.name) ? '' : dentro)]);
    return plantillas.flatMap((p) => mirar(p.nodos, '').map((mal) => `${p.selector}: ${mal}`));
  };
  const plantillas = ficheros.flatMap(([, texto]) => plantillasDe(texto));
  const malos = malPuestos(plantillas);
  ok(plantillas.length > 85 && malos.length === 0, `en las ${plantillas.length} plantillas, ninguno${salvo(malos, ', salvo ', '; ')}`);
  const cebo = malPuestos(plantillasDe("selector: 'x-nota', template: `<p>Nota</p>` selector: 'x-sala', template: `<button type=\"button\"><div>A</div></button>"
    + '<span>@if (a()) {<x-nota />}</span><p><a href="#"><ul></ul></a></p><div><x-nota /><p><span>B</span></p></div>`'));
  ok(cebo.join() === 'x-sala: <div> en <button>,x-sala: <x-nota> en <span>,x-sala: <ul> en <p>',
     `  y el detector caza el suelto, el que va en otro componente y el que va en un enlace, y no el que va en su sitio (${cebo.join('; ')})`);
}

// Safari no anuncia como lista la que va sin viñeta, y la hoja se la quita a
// todas: la plantilla dice su papel. Se salvan las que la conservan (con
// `list-disc`, y las de la prosa de la metodología), las de una navegación, que
// Safari sí anuncia, y las de cifras, que lo dicen en su componente.
console.log('\n— Cada lista sin viñeta dice que lo es —');
{
  const listas = (texto) => [...texto.replace(/<nav\b[\s\S]*?<\/nav>/g, '').matchAll(/<[uo]l\b[^>]*>/g)]
    .map(m => m[0]).filter(l => !/list-disc|app-cifras/.test(l));
  const calladas = (texto) => listas(texto).filter(l => !l.includes('role="list"'));
  const sinLaMetodologia = ([f]) => !f.endsWith('metodologia.component.ts');
  const malas = enElFuente(calladas).filter(sinLaMetodologia).map(([f, l]) => `${f}: ${l.slice(0, 50)}`);
  const cuantas = enElFuente(listas).filter(sinLaMetodologia).length;
  ok(cuantas > 30 && malas.length === 0, `las ${cuantas} llevan \`role="list"\`${salvo(malas, '; no: ', '; ')}`);
  ok(calladas('<ul class="x"></ul><ol role="list"></ol><nav><ul></ul></nav><ul class="list-disc"></ul>').length === 1,
     '  y el detector caza la que calla, y no la que lo dice, la de una navegación ni la que lleva viñeta');
}

// Un identificador que puede faltar va en `[attr.id]`, que con `null` quita el
// atributo. `[id]` escribe la propiedad, y con `null` la pinta: `id="null"`,
// que se repite en cuanto haya dos.
console.log('\n— Un identificador que puede faltar no se pinta «null» —');
{
  const propiedades = (texto) => [...texto.matchAll(/\[id\]="([^"]*)"/g)].map(m => m[1]);
  const nulos = (texto) => propiedades(texto).filter(v => /\b(?:null|undefined)\b/.test(v));
  const malos = enElFuente(nulos).map(([f, v]) => `${f}: [id]="${v}"`);
  const cuantos = enElFuente(propiedades).length;
  ok(cuantos > 20 && malos.length === 0,
     `los ${cuantos} \`[id]\` de las plantillas siempre valen algo; el que puede faltar va en \`[attr.id]\`${salvo(malos, ': ', '; ')}`);
  ok(nulos(sinProsa(`<p [id]="a() ? 'x' : null"></p><p [attr.id]="a() ? 'x' : null"></p><h2 [id]="id"></h2><!-- <p [id]="null"> -->`)).length === 1,
     '  y el detector caza el `[id]` que puede quedar en null, y no el de `[attr.id]`, el que siempre vale ni el citado');
}

// El campo que no vale se ve, no solo se oye: lo que dice `aria-invalid` lo
// enseña `campo`, con el borde del peligro (styles.css), también a través de
// `entrada`, que lo aplica. Cómo se ve lo mide `accesible`.
console.log('\n— El campo que puede no valer lleva el borde que lo enseña —');
{
  const CAMPO = /<(?:input|textarea|select)\b((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
  const declarados = (texto) => [...texto.matchAll(CAMPO)].map(m => m[1]).filter(a => /\s(?:\[attr\.)?aria-invalid\]?=/.test(a));
  const sinBorde = (texto) => declarados(texto).filter(a => !/\sclass="(?:[^"]*\s)?(?:campo|entrada)(?:\s[^"]*)?"/.test(a));
  const malos = enElFuente(sinBorde).map(([f]) => f);
  const cuantos = enElFuente(declarados).length;
  ok(cuantos >= 18 && malos.length === 0,
     `los ${cuantos} campos que se pueden dar por inválidos llevan \`campo\` o \`entrada\`${salvo(malos, '; no: uno en ', ', otro en ')}`);
  // Aunque otra clase empiece igual, y en otro renglón o con un «>» en un
  // atributo.
  ok(sinBorde(sinProsa('<input id="a" [attr.aria-invalid]="mal() ? true : null" class="entrada-menu"><textarea aria-invalid="true" class="campo-de-texto"></textarea>'
       + '<input id="a" [attr.aria-invalid]="mal() ? true : null"\n  class="p-3 entrada cifras-3"><input [disabled]="n > 0" [attr.aria-invalid]="n > 9 || null" class="campo">'
       + '<!-- un <input aria-invalid="true"> citado -->')).map(a => /class="(.*?)"/.exec(a)?.[1]).join() === 'entrada-menu,campo-de-texto'
     && declarados('<input class="entrada">').length === 0,
     '  y el detector distingue el que lo lleva del que no, y del citado');
  // Y se oye por qué: el campo nombra su motivo con `aria-describedby`, que el
  // lector de pantalla lee al volver a él; el aviso solo se anuncia una vez.
  const sinMotivo = (texto) => declarados(texto).filter(a => !/\s(?:\[attr\.)?aria-describedby\]?=/.test(a));
  ninguno(enElFuente(sinMotivo).map(([f]) => f), `y los ${cuantos} nombran su motivo con \`aria-describedby\``, '; no: uno en ', ', otro en ');
  ok(sinMotivo('<input aria-invalid="true" class="mudo"><input [attr.aria-invalid]="mal() ? true : null"\n  [attr.aria-describedby]="mal() ? \'motivo\' : null" class="campo">'
       + '<textarea aria-invalid="true" aria-describedby="limite" class="campo"></textarea>').join() === ' aria-invalid="true" class="mudo"',
     '  y el detector distingue el que lo nombra del que no');
}

// La aplicación tutea, y los manuales también: a quien participa y, en plural,
// a los Gestores («sois el canal de vuestra casa»). Lo citado no cuenta, como
// en la norma de estilo: la dedicatoria del diseño al dominio público, que la
// portada copia letra a letra, conserva su «usted».
console.log('\n— La aplicación tutea —');
{
  const tratos = (texto) => sinCitas(sinProsa(texto)).match(/\b[Uu]sted(?:es)?\b/g) || [];
  const deUsted = [...ficheros, ...manuales.map(([f, texto]) => [join(RAIZ, 'manuales', f), texto])].filter(([, texto]) => tratos(texto).length).map(([f]) => desdeAqui(f));
  ok(manuales.length >= 5 && deUsted.length === 0, `ni las plantillas ni los ${manuales.length} manuales tratan de «usted»${salvo(deUsted, ', salvo ')}`);
  ok(tratos('<p>Usted es libre de usar la obra.</p>').length === 1 && tratos('Ustedes deciden').length === 1
     && tratos('<p>Eres libre de usar la obra.</p>').length === 0 && tratos('<!-- de usted -->').length === 0
     && tratos('<p>«Usted es libre de usar la obra.» Es la dedicatoria del diseño.</p>').length === 0,
     'y el detector distingue «usted» de «tú», y del citado en un comentario o entre comillas');
}

// Sin idioma, `Intl`, `toLocale…` y `localeCompare` toman el del navegador: en
// uno en inglés, «1,234.5» y «11/6/2026»; en uno en turco, la «i» mayúscula con
// su punto; y los nombres, en otro orden. La DEMO está en español, y el lector
// de zonas (`lectorDeZona`, en `calendario.ts`), que nadie ve, en inglés: cada
// llamada dice el suyo. Solo se libra leer la zona del aparato
// (`Intl.DateTimeFormat().resolvedOptions().timeZone`), que no formatea nada.
console.log('\n— Lo que depende del idioma lleva el suyo —');
{
  const SIN_IDIOMA = /\.toLocale(?:String|DateString|TimeString|UpperCase|LowerCase)\(\s*(?:\)|undefined\b|\{)|\.localeCompare\(\s*[^,()]*(?:\)|,\s*undefined\b)|\bIntl\.(?:Collator|DateTimeFormat|DisplayNames|DurationFormat|ListFormat|NumberFormat|PluralRules|RelativeTimeFormat|Segmenter)\(\s*(?:\)(?!\.resolvedOptions\(\)\.timeZone)|undefined\b|\{|\[\s*\])/g;
  const sinIdioma = (texto) => sinProsa(texto).match(SIN_IDIOMA) || [];
  const llamadas = enElFuente((t) => t.match(/\.toLocale\w+\(|\.localeCompare\(|\bIntl\.\w+\(/g) || []).length;
  const malas = enElFuente(sinIdioma).map(([f, m]) => `${f}: «${m}»`);
  ok(llamadas >= 14 && malas.length === 0,
     `las ${llamadas} llamadas que formatean, ordenan o pasan a mayúsculas según el idioma dicen el suyo${salvo(malas, '; no: ')}`);
  const casos = [['n.toLocaleString()', 1], ["n.toLocaleString('es-ES')", 0], ['d.toLocaleDateString(undefined, { day: "2-digit" })', 1],
    ['t.toLocaleUpperCase()', 1], ["t.toLocaleLowerCase('es')", 0], ['a.localeCompare(b)', 1], ["a.localeCompare(b, 'es')", 0],
    ['a.localeCompare(b, undefined, { numeric: true })', 1], ['new Intl.NumberFormat()', 1], ['new Intl.NumberFormat({ style: "percent" })', 1],
    ["new Intl.NumberFormat('es-ES')", 0], ['new Intl.Collator([])', 1], ['Intl.DateTimeFormat().format(d)', 1],
    ['Intl.DateTimeFormat().resolvedOptions().timeZone', 0], ['// n.toLocaleString()', 0]];
  ninguno(casos.filter(([t, n]) => sinIdioma(t).length !== n).map(([t]) => t),
          'y el detector ve la que no lo dice (sin nada, con «undefined» o solo con sus opciones) y deja leer la zona del aparato', '; no acierta con: ');
}

// Una «é» compuesta y una descompuesta se ven iguales, pero no lo son para
// `===` ni para `includes`. Y una tilde suelta no se ve: el rango de marcas de
// `comoNombre`, escrito con sus caracteres, parece un corchete con acento.
//
// Ningún fichero de texto lleva marcas combinantes: las letras van compuestas y
// un rango de marcas se escribe con escapes.
console.log('\n— Las tildes van con su letra —');
{
  const MARCA = /[\u0300-\u036f]/;
  const deTexto = DEL_PROYECTO.filter(f => /\.(ts|mjs|js|html|css|md|json|webmanifest|svg)$/.test(f));
  const sueltas = deTexto.flatMap(f => readFileSync(f, 'utf8').split('\n').flatMap((linea, i) => MARCA.test(linea) ? [`${desdeAqui(f)}:${i + 1}`] : []));
  ok(deTexto.length > 150 && deTexto.some(f => f.endsWith('README.md')) && sueltas.length === 0,
     `ninguno de los ${deTexto.length} ficheros de texto, el README entre ellos, lleva una tilde suelta${salvo(sueltas)}`);
  ok(MARCA.test('Sesio\u0301n') && !MARCA.test('Sesión') && !MARCA.test(String.raw`/[\u0300-\u036f]/g`),
     'y el detector distingue la tilde suelta de la compuesta y del escape');
}

// Por lo mismo: una letra con tilde puede llegar compuesta o descompuesta según
// el sistema, y un fichero con eñe sería otro en otra máquina, y un
// identificador, otro nombre. Las palabras con tilde del vocabulario cerrado
// (las fases, los roles) son valores: como clave van entre comillas, y se leen
// con corchetes. Los identificadores los da el analizador de TypeScript, no una
// expresión regular, para que no cuente lo que va en textos y comentarios.
console.log('\n— Ni en los nombres: ficheros e identificadores sin tildes ni eñes —');
{
  const todos = [...DEL_PROYECTO, ...CARPETAS_DEL_PROYECTO];
  const fueraDelAscii = (texto) => [...texto].some(c => c.codePointAt(0) > 127);
  const ficherosConTilde = todos.filter(p => fueraDelAscii(basename(p))).map(desdeAqui);
  ok(todos.length > 150 && ficherosConTilde.length === 0, `${todos.length} ficheros y carpetas, ninguno con tildes ni eñes en el nombre${salvo(ficherosConTilde)}`);
  const identificadoresConTilde = (nombre, texto) => {
    const arbol = arbolDe(nombre, texto), vistos = [];
    cadaNodo(arbol, (n) => {
      if ((ts.isIdentifier(n) || ts.isPrivateIdentifier(n)) && fueraDelAscii(n.text)) vistos.push(`${nombre}:${renglonDe(arbol, n)} «${n.text}»`);
    });
    return vistos;
  };
  const deCodigo = todos.filter(p => /\.(ts|mjs|js)$/.test(p));
  const conTilde = deCodigo.flatMap(f => identificadoresConTilde(desdeAqui(f), readFileSync(f, 'utf8')));
  ok(deCodigo.length > 100 && conTilde.length === 0, `${deCodigo.length} ficheros de código, ningún identificador con tildes ni eñes${salvo(conTilde)}`);
  ok(identificadoresConTilde('prueba.ts', "const tamaño = { 'Votación': 1, Votación: 2 };\nx.Votación; // Votación").length === 3,
     'y el detector ve la eñe de un nombre, la clave sin comillas y la propiedad tras el punto, no la clave entre comillas ni el comentario');
}

// Junto a un botón apagado, la barra dice lo que lo impide y cada nombre lleva
// a su campo por un selector (`app-por-revisar`). Si no encuentra nada, el
// enlace no hace nada: la consola lo dice, pero solo si alguien lo pulsa. Aquí
// se busca cada selector en la plantilla del componente que lo escribe: el
// `id`, el de la pieza que lo pone con su `id(…)`, o el atributo.
console.log('\n— Cada nombre de lo que falta lleva a un campo de su plantilla —');
{
  const VALOR = /\bcampo:\s*([^\n]*?)(?:,\s*falta:|\s*\}\)?;?\s*$)/gm;
  const selectores = (texto) => [...texto.matchAll(VALOR)].flatMap(([, expresion]) => [
    ...[...expresion.matchAll(/'([#[][^']+)'/g)].map(m => ({ selector: m[1] })),
    ...[...expresion.matchAll(/'#' \+ this\.id\('([\w-]+)'\)/g)].map(m => ({ pieza: m[1] }))
  ]);
  const enLaPlantilla = (texto, s) => {
    if (s.pieza) return new RegExp(`\\[(?:attr\\.)?id\\]="id\\('${s.pieza}'\\)"`).test(texto);
    const id = s.selector.match(/^#([\w-]+)$/);
    if (id) return new RegExp(`\\sid="${id[1]}"`).test(texto);
    // `[data-x]` o `[data-x="v"]`, con lo que venga detrás.
    const atributo = s.selector.match(/^\[([\w-]+)(?:="([^"]*)")?\]/);
    return !!atributo && new RegExp(`\\s${atributo[1]}${atributo[2] !== undefined ? `="${atributo[2]}"` : '(?=[\\s>])'}`).test(texto);
  };
  // De los selectores que escribe un componente, los que no dan con nada.
  const perdidosEn = (texto) => selectores(texto).filter(s => !enLaPlantilla(texto, s)).map(s => s.selector ?? `id('${s.pieza}')`);
  const cuantos = enElFuente(selectores).length, perdidos = enElFuente(perdidosEn).map(([f, s]) => `${f}: ${s}`);
  ok(cuantos >= 18 && perdidos.length === 0, `los ${cuantos} selectores de lo que falta están en su plantilla${salvo(perdidos, '; no están: ')}`);
  // En una y otra rama de una condición.
  const cebo = `
    <input id="nombre-del-comicio"><input [id]="id('huso')"><div data-vinculos class="x"><button data-ambito="todos">
    campos.push({ rotulo: 'el nombre', campo: '#nombre-del-comicio' });
    campos.push({ rotulo: 'el nombre', campo: '#nombre-del-comicoi' });
    return { rotulo: 'la zona', campo: '#' + this.id('huso'), falta: true };
    return { rotulo: 'la casilla', campo: '#' + this.id('confirmacion'), falta: true };
    campos.push({ rotulo: 'el ámbito', campo: hay ? '[data-vinculos] button' : '[data-ambito="todos"]' });
    campos.push({ rotulo: 'el ámbito', campo: hay ? '[data-vinculo] button' : '[data-ambito="todas"]' });`;
  const cazados = perdidosEn(cebo);
  ok(selectores(cebo).length === 8 && cazados.join() === "#nombre-del-comicoi,id('confirmacion'),[data-vinculo] button,[data-ambito=\"todas\"]",
     `  y el detector caza el id mal escrito, la pieza sin su id y los atributos que no están (${cazados.length} de ${selectores(cebo).length})`);
}

// Lo que llegó a los navegadores después del suelo de Angular se usa tras
// preguntar si existe. TypeScript para en ES2022 lo del lenguaje, pero sus tipos
// del DOM y de `Intl` traen lo último: un `AbortSignal.any` o un
// `Intl.Segmenter` sin más compilan, y en un navegador que Angular admite y
// aún no los tenía rompen la pantalla entera. El suelo es el que usa la propia
// compilación (`getSupportedBrowsers`: la fecha de Baseline de esta versión de
// Angular, o la lista del proyecto si la hubiera); cada trampa dice desde qué
// versión existe, según MDN. Basta con que el fichero pregunte (`typeof`, `in`
// o `?.(`): es un aviso, no un análisis del flujo.
console.log('\n— Nada más nuevo que los navegadores que Angular admite sin preguntar si está —');
{
  const requerir = createRequire(join(RAIZ, 'node_modules/@angular/build/package.json'));
  const { getSupportedBrowsers } = requerir('./src/utils/supported-browsers.js');
  const soportados = getSupportedBrowsers(RAIZ, { warn: () => {} });
  const MOTORES = { chrome: ['chrome', 'edge', 'and_chr'], firefox: ['firefox', 'and_ff'], safari: ['safari', 'ios_saf'] };
  const suelo = Object.fromEntries(Object.entries(MOTORES).map(([motor, nombres]) => [motor, Math.min(...soportados
    .filter(x => nombres.includes(x.split(' ')[0])).map(x => parseFloat(x.split(' ')[1])))]));
  const fecha = readFileSync(requerir.resolve('./src/utils/supported-browsers.js'), 'utf8').match(/BASELINE_DATE = '([\d-]+)'/)?.[1];
  const NOMBRE = { chrome: 'Chrome', firefox: 'Firefox', safari: 'Safari' };
  const versiones = (v) => Object.keys(MOTORES).map(m => `${NOMBRE[m]} ${v[m] === Infinity ? 'ninguno' : v[m]}`).join(', ');
  ok(Object.values(suelo).every(v => Number.isFinite(v) && v >= 10),
     `el suelo de Angular${fecha ? ` (Baseline del ${fecha})` : ''}: ${versiones(suelo)}`);
  // Y la hoja de estilos: lo que la maquetación usa sin alternativa sube el
  // suelo que se promete. Un navegador que no entiende un selector descarta la
  // regla entera, y Angular solo mide el JavaScript. Desde qué versión, según
  // MDN.
  const DEL_CSS = [
    { que: ':has()', uso: /:has\(/, desde: { chrome: 105, firefox: 121, safari: 15.4 } },
    { que: 'la unidad lh', uso: /\d(?:\.\d+)?lh\b/, desde: { chrome: 109, firefox: 120, safari: 16.4 } },
  ];
  const usadas = DEL_CSS.filter(t => t.uso.test(sinProsa(hoja)));
  const promesa = Object.fromEntries(Object.keys(MOTORES).map(m => [m, Math.max(suelo[m], ...usadas.map(t => t.desde[m]))]));
  ok(usadas.length >= 1,
     `y la hoja de estilos, que usa ${usadas.map(t => t.que).join(' y ') || 'nada de la lista'}: se promete ${versiones(promesa)}`);
  // El README y la pantalla de acceso, donde se entra, prometen ese, no el de
  // otra versión de Angular ni el que solo mide el JavaScript.
  const acceso = deCorrido(fuenteDe('components/acceso.component.ts').replace(/&nbsp;/g, ' '));
  const prometido = (texto) => texto.match(/Chrome y Edge desde la (?:versión )?([\d.]+), (?:en )?Firefox desde la ([\d.]+) y (?:en )?Safari desde la ([\d.]+)/)?.slice(1).map(Number).join();
  const elMismo = [promesa.chrome, promesa.firefox, promesa.safari].join();
  ok(prometido(deCorrido(readme)) === elMismo, `  y el README promete el mismo: ${prometido(deCorrido(readme)) ?? 'ninguno'}`);
  ok(prometido(acceso) === elMismo, `  y la pantalla de acceso, también: ${prometido(acceso) ?? 'ninguno'}`);
  // Y qué iOS pide eso en el iPhone y el iPad: todo navegador lleva allí el
  // motor de Safari, y su suelo es una versión del sistema. Lo que dice del
  // anterior (y de sus iPhone) sale de ese suelo.
  const ios = Math.floor(Math.min(...soportados.filter(x => x.startsWith('ios_saf ')).map(x => parseFloat(x.split(' ')[1]))));
  const delIphone = acceso.match(/pide iOS (\d+), y en los que no pasan de iOS (\d+)/);
  ok(!!delIphone && Number(delIphone[1]) === ios && Number(delIphone[2]) === ios - 1,
     `  con el suelo del iPhone, iOS ${ios}${delIphone ? `, y el sistema anterior, iOS ${delIphone[2]}` : ', que no dice'}`);

  // Cómo se pregunta por un nombre: `typeof X.nombre`, `'nombre' in X` o
  // `X.nombre?.(`.
  const pregunta = (...nombres) => new RegExp(nombres.map(n =>
    `typeof\\s+(?:[\\w$]+\\??\\.)*${n}\\b|['"]${n}['"]\\s+in\\s|\\b${n}\\?\\.\\(`).join('|'));
  const TRAMPAS = [
    { api: 'AbortSignal.any', uso: /\bAbortSignal\.any\b/, pregunta: pregunta('any'), desde: { chrome: 116, firefox: 124, safari: 17.4 } },
    { api: 'checkVisibility', uso: /\.checkVisibility\b/, pregunta: pregunta('checkVisibility'), desde: { chrome: 105, firefox: 106, safari: 17.4 } },
    { api: 'Intl.Segmenter', uso: /\bIntl\.Segmenter\b/, pregunta: pregunta('Segmenter'), desde: { chrome: 87, firefox: 125, safari: 14.1 } },
    { api: 'Intl.DurationFormat', uso: /\bIntl\.DurationFormat\b/, pregunta: pregunta('DurationFormat'), desde: { chrome: 129, firefox: 136, safari: 16.4 } },
    { api: 'URL.canParse', uso: /\bURL\.canParse\b/, pregunta: pregunta('canParse'), desde: { chrome: 120, firefox: 115, safari: 17 } },
    { api: 'URL.parse', uso: /\bURL\.parse\b/, pregunta: pregunta('parse'), desde: { chrome: 126, firefox: 126, safari: 18 } },
    // El atributo no rompe nada: lo que debía flotar se pinta en su sitio.
    { api: 'popover', uso: /\.(?:show|hide|toggle)Popover\b|<[^>]*\s\[?popover\]?(?=[\s=>])/,
      pregunta: pregunta('showPopover', 'popover'), desde: { chrome: 114, firefox: 125, safari: 17 } },
    { api: 'startViewTransition', uso: /\.startViewTransition\b/, pregunta: pregunta('startViewTransition'), desde: { chrome: 111, firefox: 144, safari: 18 } },
    { api: 'requestIdleCallback', uso: /\brequestIdleCallback\b/, pregunta: pregunta('requestIdleCallback'), desde: { chrome: 47, firefox: 55, safari: Infinity } },
    { api: 'navigator.share', uso: /\bnavigator\.(?:share|canShare)\b/, pregunta: pregunta('share', 'canShare'), desde: { chrome: 128, firefox: Infinity, safari: 12.1 } },
    { api: 'ClipboardItem', uso: /\bClipboardItem\b|\bclipboard\.(?:read|write)\(/, pregunta: pregunta('ClipboardItem'), desde: { chrome: 76, firefox: 127, safari: 13.1 } },
    // Lo que trae el lenguaje: sin él, una excepción en vez de la pantalla.
    { api: 'Object.groupBy', uso: /\b(?:Object|Map)\.groupBy\b/, pregunta: pregunta('groupBy'), desde: { chrome: 117, firefox: 119, safari: 17.4 } },
    { api: 'Promise.withResolvers', uso: /\bPromise\.withResolvers\b/, pregunta: pregunta('withResolvers'), desde: { chrome: 119, firefox: 121, safari: 17.4 } },
    { api: 'Promise.try', uso: /\bPromise\.try\b/, pregunta: pregunta('try'), desde: { chrome: 128, firefox: 134, safari: 18.2 } },
    { api: 'Array.fromAsync', uso: /\bArray\.fromAsync\b/, pregunta: pregunta('fromAsync'), desde: { chrome: 121, firefox: 115, safari: 16.4 } },
    { api: 'los métodos de Set', uso: /\.(?:union|intersection|difference|symmetricDifference|isSubsetOf|isSupersetOf|isDisjointFrom)\(/,
      pregunta: pregunta('union', 'intersection', 'difference', 'symmetricDifference', 'isSubsetOf', 'isSupersetOf', 'isDisjointFrom'),
      desde: { chrome: 122, firefox: 127, safari: 17 } },
    // El iterador de `values()`, `keys()` o `entries()` no es una lista: sin
    // estos métodos, `.map` no está.
    { api: 'los métodos de los iteradores', uso: /\.(?:values|keys|entries)\(\)\.(?:map|filter|take|drop|flatMap|reduce|toArray|forEach|some|every|find)\(|\bIterator\.from\b/,
      pregunta: pregunta('Iterator'), desde: { chrome: 122, firefox: 131, safari: 18.4 } },
    { api: 'RegExp.escape', uso: /\bRegExp\.escape\b/, pregunta: pregunta('escape'), desde: { chrome: 136, firefox: 134, safari: 18.2 } },
    { api: 'Uint8Array en base64', uso: /\bUint8Array\.from(?:Base64|Hex)\b|\.(?:to(?:Base64|Hex)|setFrom(?:Base64|Hex))\(/,
      pregunta: pregunta('fromBase64', 'fromHex', 'toBase64', 'toHex'), desde: { chrome: 140, firefox: 133, safari: 18.2 } },
    { api: 'Temporal', uso: /\bTemporal\.[A-Z]/, pregunta: pregunta('Temporal'), desde: { chrome: 144, firefox: 139, safari: Infinity } },
  ];
  const porEncima = (t) => Object.keys(MOTORES).some(m => t.desde[m] > suelo[m]);
  const sinPreguntar = (texto, trampas) => {
    const limpio = sinProsa(texto);
    return trampas.filter(t => porEncima(t) && t.uso.test(limpio) && !t.pregunta.test(limpio)).map(t => t.api);
  };
  const todos = [...ficherosConElIndice, [join(RAIZ, 'main.ts'), arranque]];
  const vivas = TRAMPAS.filter(porEncima);
  const cazados = todos.flatMap(([f, texto]) => sinPreguntar(texto, TRAMPAS).map(api => `${desdeAqui(f)}: ${api}`));
  ok(todos.length > 100 && vivas.length >= 1 && cazados.length === 0,
     `${vivas.length} de las ${TRAMPAS.length} trampas llegaron después, y ninguno de los ${todos.length} ficheros las usa sin preguntar${salvo(cazados, '; sin preguntar: ')}`);
  const muertas = TRAMPAS.filter(t => !porEncima(t)).map(t => t.api);
  if (muertas.length) console.log(`   (ya bajo el suelo, se pueden quitar: ${muertas.join(', ')})`);

  // Con un suelo que no se mueve: la trampa de mañana y la de ayer.
  const MANANA = { api: 'Cebo.nuevo', uso: /\bCebo\.nuevo\b/, pregunta: pregunta('nuevo'), desde: { chrome: 9999, firefox: 9999, safari: 9999 } };
  const AYER = { api: 'Cebo.viejo', uso: /\bCebo\.viejo\b/, pregunta: pregunta('viejo'), desde: { chrome: 1, firefox: 1, safari: 1 } };
  const cebos = [
    ['const a = Cebo.nuevo(x);', 'Cebo.nuevo'],
    ["const a = typeof Cebo.nuevo === 'function' ? Cebo.nuevo(x) : x;", ''],
    ["if ('nuevo' in Cebo) Cebo.nuevo(x);", ''],
    ['const a = Cebo.nuevo?.(x) ?? x;', ''],
    ['// Sin Cebo.nuevo, que no está en todos.\nconst a = x;', ''],
    ['const a = Cebo.viejo(x);', ''],
  ];
  ninguno(cebos.filter(([texto, espera]) => sinPreguntar(texto, [MANANA, AYER]).join() !== espera).map(([t]) => t.split('\n').at(-1)),
          `  y el detector caza lo nuevo sin preguntar, no lo preguntado, lo citado ni lo viejo (${cebos.length} casos)`, '; falla con: ', ' | ');
  const USOS = {
    'AbortSignal.any': 'AbortSignal.any([a, b])', checkVisibility: 'el.checkVisibility()', 'Intl.Segmenter': "new Intl.Segmenter('es')",
    'Intl.DurationFormat': "new Intl.DurationFormat('es')", 'URL.canParse': 'URL.canParse(u)', 'URL.parse': 'URL.parse(u)',
    popover: '<div popover class="x">', startViewTransition: 'document.startViewTransition(f)', requestIdleCallback: 'requestIdleCallback(f)',
    'navigator.share': 'navigator.share(datos)', ClipboardItem: 'navigator.clipboard.write([item])',
    'Object.groupBy': 'Map.groupBy(filas, (f) => f.fase)', 'Promise.withResolvers': 'const { promise, resolve } = Promise.withResolvers();',
    'Promise.try': 'Promise.try(() => leer())', 'Array.fromAsync': 'await Array.fromAsync(trozos)',
    'los métodos de Set': 'const todos = vistos.union(nuevos);', 'los métodos de los iteradores': 'mapa.values().map((v) => v.id)',
    'RegExp.escape': 'new RegExp(RegExp.escape(t))', 'Uint8Array en base64': 'bytes.toBase64()', Temporal: 'Temporal.Now.instant()',
  };
  const ciegas = TRAMPAS.filter(t => !t.uso.test(USOS[t.api] ?? '')).map(t => t.api);
  const sordas = ['URL.createObjectURL(b)', 'navigator.clipboard.writeText(t)', '<button popovertarget="m">', 'JSON.parse(t)',
                  'Object.values(fases).map((f) => f.id)', '[...mapa.values()].map((v) => v.id)', 'Promise.all(lista)', 'diferenciaDeDias(a, b)']
    .filter(texto => TRAMPAS.some(t => t.uso.test(texto)));
  ok(ciegas.length === 0 && sordas.length === 0,
     `  y cada trampa reconoce su uso, no el de sus vecinas${salvo(ciegas, '; no reconocen: ')}${salvo(sordas, '; confunden: ')}`);
}

// Node carga un módulo puro borrando los tipos, y no carga lo que no es un tipo
// ni JavaScript que entienda, como un decorador: `tsconfig.puros.json` lo da
// por bueno, y solo se ve al cargarlo. Por eso se cargan aquí, uno a uno.
console.log('\n— Cada módulo puro se carga en Node tal cual —');
{
  const sueltos = [...(leer('tsconfig.puros.json').match(/"files":\s*\[([^\]]*)\]/)?.[1] ?? '').matchAll(/"\.\/([^"]+)"/g)].map(m => m[1]);
  const puros = [...sueltos, ...readdirSync(join(RAIZ, 'src', 'services'))
    .filter(f => f.endsWith('.ts') && !f.endsWith('.service.ts')).map(f => `src/services/${f}`)];
  const noCargan = [];
  for (const f of puros) await import(pathToFileURL(join(RAIZ, f)).href).catch((e) => noCargan.push(`${f} (${String(e.message).split('\n')[0]})`));
  ok(sueltos.length >= 3 && puros.length >= 10 && noCargan.length === 0, `los ${puros.length} módulos puros se cargan en Node${salvo(noCargan, ': no se cargan ')}`);
  // Y la lista lleva todo lo que Node carga tal cual: lo que las comprobaciones,
  // las unitarias y las herramientas importan de `src/`, por su nombre o con
  // `import()`. Lo que no estuviera solo fallaría al cargarse, y aquí no se
  // cargaría; lo que se transpila (`cargar`, en `tests/arnes.mjs`) no cuenta.
  const IMPORTA = /(?:\bfrom\s*|\bimport\s*\(\s*)['"]((?:\.\.\/)+src\/[^'"?]+\.ts)(?:\?[^'"]*)?['"]/g;
  const cargados = new Set();
  // Sin los módulos de `compila/`, cuyos textos de prueba citan importaciones
  // que no hacen.
  for (const [ruta, texto] of GUIONES.filter(([r]) => dirname(r) !== join(AQUI, 'compila'))) {
    for (const m of texto.matchAll(IMPORTA)) cargados.add(desdeAqui(join(dirname(ruta), m[1])));
  }
  const sinCubrir = [...cargados].filter(f => !puros.includes(f));
  ok(cargados.size >= 10 && sinCubrir.length === 0,
     `y entre ellos, los ${cargados.size} que cargan tal cual las comprobaciones y las herramientas${salvo(sinCubrir, ': faltan en `tsconfig.puros.json` ')}`);
  ok([...'import { a } from \'../src/x/y.ts\';\nawait import(\'../../src/z.ts?sin\');'.matchAll(IMPORTA)].map(m => m[1]).join() === '../src/x/y.ts,../../src/z.ts',
     '  y el lector de importaciones caza las dos formas, también con consulta detrás');
}

// El `switch` que da a cada motivo del servicio sus palabras no lleva
// `default`. Con `default`, un motivo nuevo compila y llega a la pantalla con
// el texto genérico («No se ha podido enviar el mensaje»), y nadie se entera de
// que le falta el suyo. Sin él, con lo que exige `tsconfig.json` (ningún camino
// sin su `return`), no compila hasta tenerlo.
console.log('\n— Un motivo se traduce entero, sin `default` —');
{
  // Los de un fuente, cada uno con el sitio de su `default`, si lo lleva.
  const sobreUnMotivo = (nombre, texto) => {
    const arbol = arbolDe(nombre, texto), vistos = [];
    cadaNodo(arbol, (n) => {
      if (!ts.isSwitchStatement(n) || !ts.isIdentifier(n.expression) || n.expression.text !== 'motivo') return;
      const d = n.caseBlock.clauses.find(ts.isDefaultClause);
      vistos.push(d ? `${nombre}:${renglonDe(arbol, d)}` : '');
    });
    return vistos;
  };
  const vistos = ficheros.filter(([f]) => f.endsWith('.ts')).flatMap(([f, texto]) => sobreUnMotivo(desdeAqui(f), texto));
  const hallados = vistos.filter(Boolean);
  ok(vistos.length >= 8 && hallados.length === 0,
     `los ${vistos.length} \`switch\` sobre un motivo lo traducen entero, sin \`default\`${salvo(hallados, ': lo llevan ')}`);
  const cebo = sobreUnMotivo('cebo.ts', "function a(motivo: M | null) {\n  switch (motivo) {\n    case 'x': return 1;\n    default: return 0;\n  }\n}\n"
    + "function b(motivo: M | null) {\n  switch (motivo) {\n    case null: return 0;\n  }\n}\nswitch (rol) {\n  default: break;\n}\n");
  ok(cebo.join() === 'cebo.ts:4,',
     `  y el detector ve el \`default\` de un \`switch\` sobre un motivo, no el \`case null\` ni el de otro \`switch\` (${cebo.filter(Boolean).join(', ') || 'ninguno'})`);
}
