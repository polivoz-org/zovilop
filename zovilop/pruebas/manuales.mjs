// Los manuales dicen lo que el servicio hace, en lo que se puede comprobar. Uno
// que se quedara atrás mandaría a quien lo lee a buscar lo que ya no está.
//
// Comprueba:
//
//   · que la tabla de poder del índice diga lo que el servicio hace, rol por rol;
//   · que la tabla de ajustes del Anfitrión no meta lo que no se ajusta, ni en
//     el documento ni en la pantalla;
//   · que las cifras del marco que citan sean las del marco vivo, y el plazo del
//     olvido, el que el servicio aplica;
//   · que los cinco existan, que el índice los enlace y que la ayuda de cada rol
//     enlace al suyo.
//
// No puede comprobar la prosa: que una explicación sea clara o que un «por qué»
// siga siendo cierto.
import { URL, svc, svcCon, entrar as acceder, volverAEntrar, abrirNavegador, quieto, asentado, hasta, desplazamientoAcabado, enCifras, provocarFallo, COLORES, dosFotogramas, alAncho, ventana, leerCSV, conLetra, MUY_GRANDE } from './comun.mjs';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CARACTERES_AL_NACER, DIAS_DE_OLVIDO, MINIMO_DE_UNA_CONTRIBUCION, PRECIO_MAXIMO_POR_USUARIO, VOTOS_AL_NACER, motivoTextoInadmisible, techoDeVotos } from '../src/services/reglas.ts';
import { conMillares } from '../src/services/cifras.ts';
import { fechaDelLimite } from '../src/services/calendario.ts';
import { MONEDAS } from '../src/services/moneda.ts';
import { CODIGO_DE_LA_DEMO, DISENO_DE_POLIVOZ } from '../src/components/ui/direcciones.ts';

const AQUI = dirname(fileURLToPath(import.meta.url));
const DIR = join(AQUI, '..', 'manuales');

// Los manuales se leen del disco: se compara el documento, no una pantalla. Sin
// espacios repetidos, para encontrar entera una frase partida en dos líneas.
const lee = (f) => readFileSync(join(DIR, f), 'utf8');
const seguido = (f) => lee(f).replace(/\s+/g, ' ');

const FICHEROS = {
  'Participante': 'participante.md',
  'Gestor': 'gestor.md',
  'Anfitrión': 'anfitrion.md',
  'Técnico': 'tecnico.md',
  'Propietario': 'propietario.md'
};

const { ok, ir, nuevaSesion, fin } = await abrirNavegador();

const entrar = (rol, fase, viewport) => ir(rol, fase, null, { viewport });
// Un manual, por su dirección, hasta que llega su documento; y quien vota,
// entrando en él.
const abrirManual = async (page, direccion) => {
  await page.goto(URL + '/#/manual/' + direccion);
  await page.locator('article.manual h1').waitFor(); await quieto(page);
};
const enElManual = async (direccion, viewport) => {
  const page = await entrar('Participante', 'Votación', viewport);
  await abrirManual(page, direccion);
  return page;
};

console.log('\n— El manual del Anfitrión no llama ajuste a lo que no lo es —');
{
  // La tabla de «Lo que decides» no trae ninguna garantía, que no se decide:
  // se compara abajo, con las que el manual enumera y la pantalla pinta.
  const seccion = lee('anfitrion.md').split(/^## /m).find(t => t.startsWith('1. Lo que decides')) || '';
  const filas = [...seccion.matchAll(/^\| \*\*(.+?)\*\* \|/gm)].map(m => m[1]);
  const dice = enCifras((seccion.match(/([a-zá-úñ]+) cosas:/) || [])[1] || '');
  ok(dice !== undefined && dice === filas.length,
     `el manual del Anfitrión dice ${dice} ajustes y su tabla trae ${filas.length}`);

  const page = await ir('Anfitrión', 'Registro', '/#/espacio');
  // Con los espacios duros como espacios: los hay para que un renglón no
  // separe dos palabras («la espera»).
  const pantalla = (await page.locator('main').innerText()).replace(/\u00a0/g, ' ');

  const ROTULO = 'Marco de garantías';
  ok(seccion.includes(`«${ROTULO}»`), `el manual manda al lector a «${ROTULO}»`);
  // Sin mirar mayúsculas: `innerText` devuelve lo que se ve, y un rótulo podría
  // ir en versales.
  const versales = pantalla.toUpperCase();
  ok(versales.includes(ROTULO.toUpperCase()), 'y la pantalla trae ese rótulo');

  // Las filas van juntas y después de lo configurable: el manual las cuenta en
  // una sección de solo lectura, aparte de los ajustes.
  const tras = (a, b) => versales.indexOf(a.toUpperCase()) > versales.indexOf(b.toUpperCase());
  ok(tras(ROTULO, 'Con lo escogido, concierne a') && tras(ROTULO, 'Guardar este comicio'),
     'y lo trae al final, después del ámbito y del botón de guardar');
  ok(tras(ROTULO, 'Convocar otro comicio'),
     'después incluso de la tarjeta de la casa: es lo último de la página');
  for (const fila of ['Firmas difuminadas mientras corre la espera', 'Olvido programado',
                      'Auditoría pública', 'Mensajería interna', 'Soporte técnico a distancia']) {
    ok(tras(fila, ROTULO), `y bajo ese rótulo: ${fila}`);
  }

  // El manual cuenta y nombra, fila a fila, las que trae la pantalla. Que la
  // del Propietario traiga las mismas lo mira `concordancia`.
  const garantias = (seccion.split(/«Marco de garantías»/)[1] || '').split(/\n\n(?!-)/).slice(0, 2).join('\n\n');
  const cuenta = enCifras((seccion.match(/Hay otras ([a-záéíóúñ]+) cosas en tu pantalla/) || [])[1] || '');
  const vinetas = [...garantias.matchAll(/^- \*\*(?:(?:La|El|Las|Los) )?(.+?)\*\*/gm)].map(m => m[1].toLowerCase());
  const enPantalla = (await page.locator('app-marco-garantias h3').allInnerTexts()).map(t => t.trim().replace(/\s+/g, ' ').toLowerCase());
  ok(cuenta !== undefined && cuenta === vinetas.length && cuenta === enPantalla.length,
     `el manual dice ${cuenta}, enumera ${vinetas.length} y la pantalla trae ${enPantalla.length}`);
  const sinFila = vinetas.filter(v => !enPantalla.includes(v));
  ok(!sinFila.length, sinFila.length ? `el manual nombra garantías que la pantalla no trae: ${sinFila.join(', ')}`
                                     : `y son las mismas: ${vinetas.join(', ')}`);

  // Y ninguna fila de la tabla de ajustes es una de ellas, con su artículo o
  // sin él, ni nombrada en corto («Soporte técnico», «Firmas difuminadas»).
  const nombre = (t) => t.toLowerCase().replace(/^(?:la|el|las|los) /, '').trim();
  const nombradas = [...new Set([...vinetas, ...enPantalla].map(nombre))];
  const comoAjuste = filas.filter(f => nombradas.some(g => g.startsWith(nombre(f)) || nombre(f).startsWith(g)));
  ok(nombradas.length === cuenta && !comoAjuste.length,
     comoAjuste.length ? `la tabla de ajustes trae garantías: ${comoAjuste.join(', ')}`
                       : `y la tabla de ajustes no trae ninguna de las ${nombradas.length}: ${filas.join(', ')}`);

  const interruptores = await page.locator('main [role="switch"]').count();
  ok(interruptores === 0, `y en toda la pantalla no hay ni un interruptor que tocar (${interruptores})`);
  await page.close();
}

console.log('\n— Y el manual no contradice a la pantalla sobre lo que se sella —');
{
  // Contribuciones sella la lista durante la votación (pública, permitiría
  // coordinar el voto), y el manual del Participante no puede decir que es
  // pública: mientras se vota solo salen su huella y sus hojas, de las que no
  // se saca ningún texto.
  const page = await ir('Anfitrión', 'Votación', '/#/auditoria#contribuciones');
  const servicio = await svc(page, (s) => ({ fase: s.fase(), resultadosPublicos: s.resultadosPublicos() }));
  const pantalla = await page.locator('main').innerText();

  ok(servicio.fase === 'Votación' && servicio.resultadosPublicos === false,
     'con la votación abierta, el servicio no da los resultados por públicos');
  ok(/Se publicará el .* al cerrarse la votación/.test(pantalla),
     'y la página de Contribuciones anuncia que la lista se publica al cerrar');

  const manual = seguido('participante.md');
  ok(/La lista de contribuciones tampoco está a la vista mientras se vota/.test(manual),
     'el manual dice lo mismo, no lo contrario');
  ok(/su huella y una \*\*hoja\*\* por contribución, un resumen del que no se saca el texto/.test(manual)
     && /Los textos se publican al cerrarse la votación/.test(manual),
     'explicando qué sí se publica mientras tanto: la huella y las hojas, sin los textos, que esperan al cierre');
  await page.close();
}

console.log('\n— La puerta y el índice cuentan cada fase con las mismas palabras —');
{
  // La tabla del índice («Fase · Dura hasta · Qué está abierto») y la pantalla
  // de acceso, bajo cada fase, dicen lo mismo: se exige el mismo texto, renglón
  // a renglón.
  const tabla = new Map(lee('README.md').split('\n')
    .map((l) => l.match(/^\| \*\*([^*]+)\*\* \| [^|]+ \| ([^|]+) \|$/))
    .filter(Boolean).map((m) => [m[1], m[2].trim()]));
  const page = await nuevaSesion({ viewport: { width: 1280, height: 900 } });
  await page.getByRole('button', { name: /^Participante/ }).click();
  await asentado(page, 400);
  // La descripción no es parte del nombre del botón (la fase a secas): se lee
  // por `aria-describedby`, como la oye quien no la ve.
  const puerta = await page.evaluate(() => [...document.querySelectorAll('main button[aria-describedby]')]
    .map((bt) => [bt.getAttribute('aria-label'), document.getElementById(bt.getAttribute('aria-describedby'))?.textContent.trim()]));
  ok(tabla.size >= 5, `el índice describe ${tabla.size} fases`);
  ok(puerta.length >= 5 && puerta.every(([fase]) => tabla.has(fase)), `la puerta ofrece ${puerta.length}, todas del índice`);
  const distintas = puerta.filter(([fase, dice]) => tabla.get(fase) !== dice);
  ok(distintas.length === 0, `y de cada una dicen lo mismo${distintas.length
    ? ', menos ' + distintas.map(([f, d]) => `${f}: «${d}» frente a «${tabla.get(f)}»`).join('; ') : ''}`);
  await page.close();
}

console.log('\n— Los cinco existen y el índice los enlaza —');
{
  const indice = lee('README.md');
  for (const [rol, f] of Object.entries(FICHEROS)) {
    ok(existsSync(join(DIR, f)), `existe el manual del ${rol} (${f})`);
    ok(indice.includes(`(${f})`), `y el índice enlaza a ${f}`);
  }
  // Se comprueban todos los enlaces internos del índice.
  const enlaces = [...indice.matchAll(/\]\((?!https?:|\.\.\/)([^)#]+)\)/g)].map(m => m[1]);
  const rotos = enlaces.filter(e => !existsSync(join(DIR, e)));
  ok(rotos.length === 0, `ninguno de los ${enlaces.length} enlaces del índice está roto${rotos.length ? ': ' + rotos.join(', ') : ''}`);

  // Cada uno enlaza el diseño por su DOI en su pie: escrito, el DOI no cabría
  // en un teléfono con la letra más grande (`diseno/estilo.md`).
  const sinEnlace = Object.entries(FICHEROS).filter(([, f]) => !lee(f).includes(`[Polivoz](${DISENO_DE_POLIVOZ})`)).map(([rol]) => rol);
  ok(!sinEnlace.length, sinEnlace.length ? `el pie no enlaza el diseño por su DOI en el manual de: ${sinEnlace.join(', ')}`
                                         : 'y el pie de los cinco enlaza el diseño por su DOI');

  // Y remite a las comprobaciones que vigilan sus reglas, sin nombrar ninguna:
  // a quien lee un manual le basta saber que las hay y dónde están.
  const REMISION = 'las comprobaciones de [la carpeta `pruebas/`](../pruebas/) vigilan que las cumpla.';
  const sinRemision = Object.entries(FICHEROS).filter(([, f]) => !seguido(f).trimEnd().endsWith(REMISION)).map(([rol]) => rol);
  ok(!sinRemision.length, sinRemision.length ? `no acaba remitiendo a las comprobaciones el manual de: ${sinRemision.join(', ')}`
                                             : 'y los cinco acaban remitiendo a las comprobaciones que vigilan sus reglas');
}

console.log('\n— Cada manual se nombra por su título, no por su fichero —');
{
  // Un nombre de fichero («participante.md») no dice nada en la aplicación,
  // donde nadie ve ficheros, y en un teléfono es el único texto de la ficha que
  // se pulsa.
  const enlaces = [], rotulados = [];
  for (const f of readdirSync(DIR).filter((f) => f.endsWith('.md'))) {
    for (const m of lee(f).matchAll(/\[([^\]]+)\]\(([a-z]+\.md)(#[^)]*)?\)/g)) {
      enlaces.push(m[1]);
      if (/\.md\b/.test(m[1])) rotulados.push(`${f}: «${m[1]}»`);
    }
  }
  ok(enlaces.length >= 5 && rotulados.length === 0,
     `ninguno de los ${enlaces.length} enlaces de un manual a otro se rotula con el nombre de su fichero` + (rotulados.length ? ': ' + rotulados.join(', ') : ''));
}

console.log('\n— La tabla de poder dice lo que el servicio hace —');
{
  // La tabla del índice, casilla a casilla, se compara con lo que contesta el
  // servicio desde cada puesto. El índice tiene tres tablas: las líneas con «|»
  // se agrupan en bloques y se toma el que lleva los roles en la cabecera.
  const bloques = [];
  let actual = null;
  for (const l of lee('README.md').split('\n')) {
    if (l.trim().startsWith('|')) (actual ??= []).push(l);
    else if (actual) { bloques.push(actual); actual = null; }
  }
  if (actual) bloques.push(actual);
  const filas = bloques.find(b => b[0].includes('Propietario')) ?? [];
  ok(filas.length > 0, 'se encuentra la tabla de poder en el índice');
  const cab = (filas[0] ?? '').split('|').map(s => s.trim());
  const roles = cab.slice(2, -1);
  const tabla = {}, casillas = [];
  for (const f of filas.slice(2)) {
    const c = f.split('|').map(s => s.trim());
    if (!c[1]) continue;
    casillas.push(...roles.map((_, i) => c[2 + i]));
    tabla[c[1]] = Object.fromEntries(roles.map((r, i) => [r, c[2 + i] === 'sí']));
  }
  // Cada casilla, «sí» o «no», con palabras: una raya, el lector de pantalla
  // la dice de maneras distintas o la calla.
  const otras = casillas.filter(x => x !== 'sí' && x !== 'no');
  ok(casillas.length > 0 && otras.length === 0,
    `y cada casilla dice «sí» o «no», con palabras${otras.length ? `; no: ${[...new Set(otras)].join(', ')}` : ''}`);

  ok(roles.length === 5 && roles[0] === 'Participante' && roles[4] === 'Propietario',
    `la tabla tiene los cinco roles (${roles.join(', ')})`);
  ok(Object.keys(tabla).length >= 12, `y ${Object.keys(tabla).length} actos`);

  const NOMBRAR = Object.fromEntries(['Participante', 'Gestor', 'Anfitrión', 'Técnico'].map((r) => ['Nombrar ' + r, r]));

  // Las filas restantes, llamando al método de cada acto y no a un predicado
  // que repita su guardia. Se lee «¿me ha dejado pasar?», no «¿ha salido
  // bien?»: varias puertas se niegan también por el estado.
  const PUERTAS = {
    'Cotejar altas y emitir códigos': (s) => {
      const otro = s.censoDeLaCasa().map(u => u.nombre).find(n => n !== s.miNombre());
      return s.cotejarVinculo(otro ?? 'Quien no está', '') !== 'sin-alcance';
    },
    'Configurar el comicio y sus parámetros': (s) => s.configurarComicio(s.config()) === 'ok',
    // La fila nombra dos actos, así que se preguntan los dos y han de coincidir.
    'Convocar comicio y declarar su ámbito': (s) => {
      const ambito = s.declararAmbito(s.comicioActivo(), { vinculos: null, incluidos: [], excluidos: [] }) !== 'sin-alcance';
      const convoca = s.convocarComicio('Comicio del cotejo ' + Date.now(), s.iniciosConvocables('UTC', 0, 1)[0]) === 'ok';
      return ambito === convoca ? ambito : 'uno sí y otro no';
    },
    'Renovar la clave de alta': (s) => s.renovarClave() !== '',
    'Desplegar una casa': (s) => s.desplegar('Casa del cotejo ' + Date.now(), 'Anfitriona de prueba',
      s.iniciosConvocables('UTC', 0, 1)[0]) === 'ok',
    'Entrar en la casa de otra organización': (s) => {
      const ajena = Object.values(s._comicios()).find(e => e.casa !== s.casaActiva());
      return ajena ? s.visitarComicio(ajena.id, 'Revisión de soporte') === 'ok' : false;
    },
    'Configurar el servicio': (s) => s.configurarServicio(s.marco()) === 'ok',
    // El último, siempre: ejercerlo cierra la sesión de esta pestaña.
    'Ejercer el derecho al olvido': (s) => s.ejercerElOlvido() === 'ok'
  };

  const sinCotejar = Object.keys(tabla)
    .filter(f => f !== 'Publicar y votar' && !(f in NOMBRAR) && !(f in PUERTAS));
  ok(sinCotejar.length === 0,
     `las ${Object.keys(tabla).length} filas de la tabla tienen quien las pregunte`
     + (sinCotejar.length ? `: faltan ${sinCotejar.join(', ')}` : ''));

  for (const [rol, fase] of [['Participante', 'Votación'], ['Gestor', 'Publicación'],
                             ['Anfitrión', 'Verificación'], ['Técnico', null], ['Propietario', null]]) {
    const page = await entrar(rol, fase);
    const d = await svc(page, (s) => ({ rol: s.miRol(), participa: s.puedeParticipar() }));
    ok(d.rol === rol, `sesión de ${rol}`);
    ok(d.participa === tabla['Publicar y votar'][rol],
      `«Publicar y votar» para ${rol}: la tabla dice ${tabla['Publicar y votar'][rol] ? 'sí' : 'no'} y el servicio ${d.participa ? 'sí' : 'no'}`);
    // Un rol se da si cabe dárselo a alguien que tiene otro. No basta con que
    // esté en el alcance (`rolesAsignables`): el del Técnico incluye el de
    // Participante, porque a él vuelve quien deja la anfitrionía, y no se lo da
    // a nadie. Nombra solo en la casa que visita, así que las visita.
    const da = await svcCon(page, (s, roles) => {
      const caben = new Set();
      for (const [id, { casa }] of Object.entries(s._comicios())) {
        if (s.miRol() === 'Técnico') s.visitarComicio(id, 'Revisión de soporte');
        for (const [nombre, cuenta] of Object.entries(s.cuentasDe(casa))) {
          for (const rol of roles) if (cuenta.rol !== rol && s.motivoSinNombrar(casa, nombre, rol) === null) caben.add(rol);
        }
      }
      return [...caben];
    }, Object.values(NOMBRAR));
    for (const [fila, destino] of Object.entries(NOMBRAR)) {
      ok(da.includes(destino) === tabla[fila][rol],
        `«${fila}» para ${rol}: la tabla dice ${tabla[fila][rol] ? 'sí' : 'no'} y el servicio ${da.includes(destino) ? 'sí' : 'no'}`);
    }
    // Las puertas restantes, después de las lecturas: varias mutan, y la
    // última cierra la sesión.
    const puertas = await svc(page, new Function('s', `
      const P = ${JSON.stringify(Object.keys(PUERTAS))};
      const F = { ${Object.entries(PUERTAS).map(([k, f]) => `${JSON.stringify(k)}: ${f}`).join(', ')} };
      const r = {};
      for (const fila of P) { try { r[fila] = F[fila](s); } catch { r[fila] = false; } }
      return r;
    `));
    for (const fila of Object.keys(PUERTAS)) {
      ok(puertas[fila] === tabla[fila][rol],
        `«${fila}» para ${rol}: la tabla dice ${tabla[fila][rol] ? 'sí' : 'no'} y el servicio ${puertas[fila] === true ? 'sí' : puertas[fila] || 'no'}`);
    }
    await page.close();
  }
}

console.log('\n— Las cifras que citan son las del servicio —');
{
  const page = await entrar('Anfitrión', 'Registro');
  const m = await svc(page, (s) => s.marco());
  const anf = seguido('anfitrion.md'), pro = seguido('propietario.md'), par = seguido('participante.md');

  // Los rangos del marco: los manuales dan los de fábrica.
  const rangos = [
    [`de ${m.votosMin} a ${m.votosMax}`, 'la ratio de votos'],
    [`de ${m.caracteresMin} a ${conMillares(m.caracteresMax)}`, 'la extensión']
  ];
  for (const [txt, que] of rangos) {
    ok(anf.includes(txt), `el manual del Anfitrión da ${que} del marco: ${txt}`);
    ok(pro.includes(txt), `y el del Propietario también: ${txt}`);
  }
  ok(anf.includes(`${m.umbralParticipacionMin} %`), `el del Anfitrión da el suelo del umbral: ${m.umbralParticipacionMin} %`);
  ok(pro.includes(`${m.umbralParticipacionMin} %`), 'y el del Propietario');
  const precio = m.precioMaxPorUsuario.toFixed(2).replace('.', ',') + ' €', tope = conMillares(PRECIO_MAXIMO_POR_USUARIO);
  ok(pro.includes(precio), `el del Propietario da el precio máximo por participante y comicio: ${precio}`);
  ok(pro.includes(`hasta ${tope}`) && pro.includes(`no pasa de ${tope}`),
    `y el tope que el marco le pone: ${tope}`);

  // El denominador de «juicio» es el techo de votos, no la ratio: el menor de la
  // ratio y el reparto de quien firma. El ejemplo del manual tiene que dar la
  // cuenta del reglamento.
  ok(pro.includes('juicio = votos / (usuarios × techo de votos)'),
     'el del Propietario divide «juicio» entre el techo de votos, no entre la ratio tecleada');
  const ejemplo = pro.match(/comicio de ([a-zá-úñ]+) contribuciones con la ratio en (\d+) deja a cada persona ([a-zá-úñ]+) solo voto/);
  const dice = ejemplo && { vivas: enCifras(ejemplo[1]), ratio: Number(ejemplo[2]), techo: enCifras(ejemplo[3]) };
  ok(!!dice && techoDeVotos(dice.ratio, dice.vivas) === dice.techo,
     `y su ejemplo da la cuenta del reglamento${dice ? `: ${dice.vivas} contribuciones y ratio ${dice.ratio} dan ${techoDeVotos(dice.ratio, dice.vivas)}, y dice ${dice.techo}` : ' — y no encuentra el ejemplo'}`);
  // El marco lo cambia la Dirección, y los manuales se sirven como texto fijo:
  // la cifra es la de fábrica, y se dice así, como en los del Anfitrión y del
  // Propietario. Y la extensión con que nace un comicio, la del reglamento.
  ok(par.includes(`Un comicio nace con ${CARACTERES_AL_NACER} caracteres`)
     && par.includes(`(de fábrica, de ${m.caracteresMin} a ${conMillares(m.caracteresMax)})`),
    `el del Participante da la extensión con que nace un comicio, ${CARACTERES_AL_NACER}, y el margen que permite la Dirección, como el de fábrica que es`);
  // Y la ratio, con las mismas dos cifras: con cuál nace y su margen de
  // fábrica.
  ok(par.includes(`**ratio de votos por participante** de ${VOTOS_AL_NACER}`)
     && par.includes(`(de fábrica, de ${m.votosMin} a ${m.votosMax})`),
    `y la ratio con que nace, ${VOTOS_AL_NACER}, con el margen de fábrica`);
  // Y el mínimo, que no se configura: la cifra del reglamento, y su ejemplo,
  // una contribución que el servicio no admite.
  const corta = par.match(/necesita al menos (\d+) caracteres, en cualquier comicio, porque «([^»]+)»/);
  ok(!!corta && Number(corta[1]) === MINIMO_DE_UNA_CONTRIBUCION && motivoTextoInadmisible(corta[2], m.caracteresMax) === 'corta',
    `y el mínimo de una contribución, con un ejemplo que no llega${corta ? `: dice ${corta[1]} y el reglamento ${MINIMO_DE_UNA_CONTRIBUCION}; «${corta[2]}» es «${motivoTextoInadmisible(corta[2], m.caracteresMax)}»` : ' — y no lo encuentra'}`);

  ok(MONEDAS.length === 19 && /elige entre diecinueve/.test(pro),
    `el del Propietario dice entre cuántas monedas se elige, y son ${MONEDAS.length}`);

  // Las monedas sin decimales que nombra el manual lo son en la aplicación.
  const CITADAS = { 'peso chileno': 'CLP', 'guaraní': 'PYG', 'franco CFA': 'XAF' };
  const nombradas = Object.keys(CITADAS).filter((n) => pro.includes(n));
  ok(nombradas.length === 3,
    `el manual nombra las tres monedas sin decimales (nombra ${nombradas.length})`);
  const conDecimales = Object.values(CITADAS).filter((c) => MONEDAS.find((m) => m.codigo === c)?.decimales !== 0);
  ok(conDecimales.length === 0,
    `y ninguna de las tres lleva decimales${conDecimales.length ? `: ${conDecimales.join(', ')}` : ''}`);

  // El plazo del olvido programado: lo anuncian tres manuales y lo aplica el
  // servicio.
  ok(par.includes(`${DIAS_DE_OLVIDO} días naturales`), `el del Participante da el plazo del olvido: ${DIAS_DE_OLVIDO} días`);
  ok(anf.includes(`(${DIAS_DE_OLVIDO} días)`), 'el del Anfitrión lo da como lo que es, un derecho');
  ok(pro.includes(`los ${DIAS_DE_OLVIDO} días`), 'y el del Propietario');
  // Y dónde se ejerce el derecho al olvido, con el rótulo de su botón.
  const olvidar = readFileSync(join(AQUI, '..', 'src', 'components', 'perfil.component.ts'), 'utf8').match(/ data-olvidar [^>]*>([^<]+)<\/button>/)?.[1];
  ok(!!olvidar && par.includes(`Se hace en «Mi perfil», con «${olvidar}»`), `el del Participante dice dónde se ejerce el derecho al olvido, y con qué botón: «${olvidar ?? '—'}»`);

  // Las preferencias con que el servicio convoca dentro de los rangos de la
  // Dirección (`configAlNacer`). Se convoca un comicio y se le pregunta cómo
  // nació, lo que cubre que el marco recorte alguna. Las cuatro semanas se miden
  // en su calendario, frontera a frontera.
  console.log('\n— Un comicio nace como dice el manual del Anfitrión —');
  const nacido = await svc(page, (s) => {
    const n = 'Comicio de la comprobación';
    const inicio = s.iniciosConvocables('Europe/Madrid', 0, 1)[0];
    if (s.convocarComicio(n, inicio) !== 'ok') return null;
    const c = s.comiciosDeLaCasa().find(x => x.nombre === n);
    return c ? { anfitrion: c.anfitrion, yo: s.miNombre(), fase: s.faseDe(c.id), cfg: s.comicio(c.id).config, calendario: s.calendarioDe(c.id) } : null;
  });
  ok(nacido, 'el Anfitrión convoca «Comicio de la comprobación» en su casa');

  if (nacido) {
    const cfg = nacido.cfg;
    const dias = (a, b) => (Date.parse(b) - Date.parse(a)) / 86400000;
    const dicho = anf.match(/Nace en estado (\w+), con cuatro semanas \(una por fase\), ratio de (\d+), (\d+) caracteres y un umbral del (\d+) %/);
    // Si la frase se reescribe, sale un solo rojo que lo dice, no cinco «el
    // manual dice undefined».
    ok(dicho, 'el manual del Anfitrión sigue diciendo con qué cifras nace un comicio');
    ok(nacido.anfitrion === nacido.yo, `y su anfitrión es quien lo convocó: ${nacido.anfitrion}`);
    const semanas = ['inicio', 'finRegistro', 'inicioPublicacion', 'finPublicacion', 'finVotacion'].map(f => fechaDelLimite(nacido.calendario, f));
    ok(semanas.slice(1).every((f, i) => dias(semanas[i], f) === 7),
      `sus cuatro fases duran una semana cada una (${semanas.join(' → ')})`);

    if (dicho) {
      const [, enEstado, enRatio, enCaracteres, enUmbral] = dicho;
      ok(enEstado === nacido.fase, `nace ${nacido.fase} y el manual dice ${enEstado}`);
      ok(Number(enRatio) === cfg.votosPorParticipante, `nace con ratio ${cfg.votosPorParticipante} y el manual dice ${enRatio}`);
      ok(Number(enCaracteres) === cfg.maxCaracteres, `nace con ${cfg.maxCaracteres} caracteres y el manual dice ${enCaracteres}`);
      ok(Number(enUmbral) === cfg.umbralParticipacion, `nace con un umbral del ${cfg.umbralParticipacion} % y el manual dice ${enUmbral} %`);
    }

    // Lo mismo en la ayuda del Técnico, que despliega las casas. Se lee dentro
    // de la aplicación, donde las semanas las escribe su constante
    // (`SEMANAS_EN_LETRA`): aquí se mira en qué fase nace.
    const ayuda = readFileSync(join(AQUI, '..', 'src', 'components', 'ayuda.component.ts'), 'utf8')
      .replace(/\s+/g, ' ');
    const enLaAyuda = ayuda.match(/su primer comicio en estado (\w+) \(\$\{SEMANAS_EN_LETRA\}, una por fase\)/)?.[1];
    ok(enLaAyuda === nacido.fase, `y el Centro de ayuda del Técnico, con qué calendario nace una casa desplegada: ${enLaAyuda ?? 'no lo dice'}, que es como nace (${nacido.fase})`);
  }

  // «El nombre tiene que ser único en tu casa», dice el mismo párrafo: se
  // convoca otro que solo se distingue en las mayúsculas, y otro, en los
  // signos.
  ok(anf.includes('El nombre tiene que ser único en tu casa'), 'el manual promete que el nombre es único en la casa');
  const repetidos = await svc(page, (s) => ['comicio de la COMPROBACIÓN', 'Comicio-de-la-comprobación'].map((nombre) =>
    s.convocarComicio(nombre, s.iniciosConvocables('Europe/Madrid', 0, 1)[0])));
  ok(repetidos.every((r) => r === 'nombre-repetido') && anf.includes('junto a «Asamblea general» no cabe «Asamblea-general»'),
     `y convocar otro que solo se distinga en las mayúsculas o en los signos no cuela, como dice el manual (${repetidos.join(', ')})`);
  await page.close();
}

// El ejemplo del techo, que no es una cifra copiada, sino una cuenta.
//
// Dos manuales usan el mismo caso (siete contribuciones, ratio 20), con tres
// números y una fracción derivados de la regla. Hay un paso fácil de saltar:
// quien no firma tiene 21, pero la ratio lo deja en 20, y de 20 a 15 va una
// cuarta parte. Se comprueba la cuenta en los dos, y que cuenten lo mismo.
console.log('\n— El ejemplo del techo cuadra, y los dos manuales cuentan lo mismo —');
{
  const page = await entrar('Anfitrión', 'Votación');
  const anfitrion = seguido('anfitrion.md');

  // Primero, que la fórmula del manual sea la del servicio, preguntada por el
  // comicio vivo: aquí se comprueba la regla; el ejemplo, después, con ella.
  const v = await svc(page, (s) => ({ vivas: s.contribucionesVivas(), posibles: s.comparacionesPosibles() }));
  const porFormula = (n) => n < 3 ? 0 : ((n - 1) * (n - 2)) / 2;
  ok(v.posibles === porFormula(v.vivas),
    `el reparto de quien firma sale de (n−1)(n−2)/2: con ${v.vivas} contribuciones, ${v.posibles}`);
  // El manual la dice con palabras, y con un caso que es su cuenta: las
  // parejas que forman las demás vigentes.
  const regla = anfitrion.match(/son las parejas que forman las demás vigentes: con (\w+) vigentes, las parejas de (\w+), que son (\d+)/);
  ok(!!regla && enCifras(regla[2]) === enCifras(regla[1]) - 1 && Number(regla[3]) === porFormula(enCifras(regla[1])),
    `y el manual del Anfitrión la dice con palabras, con un caso que cuadra: «${regla?.[0] ?? '(no la dice)'}»`);

  // El umbral que implica, que el manual dice con letras: con dos
  // contribuciones, quien firma una no tiene pareja ajena y no vota nadie.
  const sinVoto = anfitrion.match(/con (\w+) contribuciones o menos[^.]*?no se vota/i);
  ok(!!sinVoto, `el manual dice a partir de cuántas no se vota: «${(sinVoto || [])[0] || '(no lo dice)'}»`);
  const tope = enCifras(sinVoto[1]);
  ok(porFormula(tope) === 0 && porFormula(tope + 1) > 0,
    `y ese umbral es el de la fórmula: con ${tope} no hay comparación y con ${tope + 1} hay ${porFormula(tope + 1)}`);
  const conTres = anfitrion.match(/con (\w+) sí se vota/i);
  ok(!!conTres && enCifras(conTres[1]) === tope + 1,
    `y el manual nombra el primer elenco que sí vota, que es ${tope + 1}`);

  // Los dos relatos, en condicional, cada uno con su expresión regular: se
  // repiten a propósito, cada uno desde su puesto. Lo que cuesta firmar va con
  // su fracción, como toda proporción redonda de la prosa.
  const RELATOS = [
    ['Anfitrión', 'anfitrion.md',
      /siete contribuciones y una ratio de (\d+), quien no firma tendría (\d+) parejas y votaría (\d+), y quien firma, con (\d+), se quedaría en (\d+)\. Firmar costaría así (la mitad|un \p{L}+) de la influencia/iu],
    ['Participante', 'participante.md',
      /lista corta de siete y con una ratio de (\d+), quien no firma tendría (\d+) parejas y votaría (\d+) veces, y quien firma, con (\d+), se quedaría en (\d+)\. Firmar costaría así (la mitad|un \p{L}+) de la influencia/iu]
  ];
  const FRACCIONES = { 'la mitad': 1 / 2, 'un tercio': 1 / 3, 'un cuarto': 1 / 4, 'un quinto': 1 / 5 };

  const N = 7; // «siete», que va escrito con letra en cada patrón
  const contados = [];
  for (const [rol, fichero, patron] of RELATOS) {
    const dicho = seguido(fichero).match(patron);
    // Si la frase se reescribe, sale un solo rojo que lo dice.
    ok(dicho, `el manual del ${rol} sigue contando el ejemplo del techo`);
    if (!dicho) continue;

    const [ratio, sinFirmar, sinFirmarVota, firma, firmaVota] = dicho.slice(1, 6).map(Number);
    const parte = dicho[6].toLowerCase();
    contados.push([ratio, sinFirmar, sinFirmarVota, firma, firmaVota, parte].join('·'));

    ok(sinFirmar === (N * (N - 1)) / 2,
      `${rol}: con ${N} contribuciones a quien no firma le salen ${(N * (N - 1)) / 2} parejas, y el manual dice ${sinFirmar}`);
    ok(firma === porFormula(N),
      `${rol}: a quien firma le salen ${porFormula(N)}, y el manual dice ${firma}`);
    // El paso fácil de saltar: la fracción sale del recorte de la ratio, no de
    // las 21 parejas.
    ok(sinFirmarVota === Math.min(ratio, sinFirmar),
      `${rol}: la ratio de ${ratio} le para en ${Math.min(ratio, sinFirmar)}, y el manual dice ${sinFirmarVota}`);
    ok(firmaVota === Math.min(ratio, firma),
      `${rol}: quien firma se queda en ${Math.min(ratio, firma)}, y el manual dice ${firmaVota}`);
    const pierde = 1 - firmaVota / sinFirmarVota;
    ok(FRACCIONES[parte] !== undefined && Math.abs(FRACCIONES[parte] - pierde) < 1e-9,
      `${rol}: quien firma pierde ${sinFirmarVota - firmaVota} votos de cada ${sinFirmarVota}, y el manual dice «${parte}»`);
  }

  ok(contados.length === 2 && contados[0] === contados[1],
    `los dos manuales cuentan el mismo caso con los mismos números (${contados.join(' / ') || 'no se pudo leer'})`);

  await page.close();
}

// Cada comicio fija su censo al abrirse su Votación, y la casa sigue cotejando:
// lo cotejado después entra en los que aún no lo han fijado, sin tocar el
// publicado. Quien entró cotejada en uno fijado y agota los intentos de su
// código vuelve a la cola sin salir de él: cotejada otra vez, vota en ese
// comicio. Que el servicio lo hace lo comprueban `cotejo` y `vinculo`; aquí,
// que los manuales lo dicen.
console.log('\n— Con el censo ya fijado se sigue cotejando, y los manuales lo dicen —');
{
  const gestor = seguido('gestor.md');
  ok(gestor.includes('cada uno fija su censo a su hora, y el de uno no cierra el de otro'),
    'el del Gestor da la regla: cada comicio fija el suyo a su hora');
  ok(gestor.includes('entrarán en el censo de los comicios de tu casa que las alcancen y aún no lo hayan fijado'),
    'y que lo cotejado después entra en los que aún no lo han fijado');
  ok(gestor.includes('El vínculo de quien ya figura en un censo publicado sí se corrige'),
    'y que el vínculo de quien ya figura en uno publicado se corrige');
  ok(gestor.includes('Si ya figuraba en el censo de un comicio en Votación, sigue en él y, con el código nuevo, vota hasta su cierre. Tu Inicio te lo recuerda en ese comicio, no en los demás de la casa.'),
    'y que quien agota los intentos de su código sigue en el fijado, con lo que le dice su Inicio');
  ok(seguido('participante.md').includes('Si ya figurabas en el censo de un comicio en Votación, sigues en él y, con el código nuevo, votas hasta su cierre.'),
    'como el del Participante');
}

// `sello` comprueba el libro; esto, que el manual del Participante describe el
// que hay.
console.log('\n— El manual describe el libro que hay —');
{
  const page = await entrar('Participante', 'Clasificación');
  const par = seguido('participante.md');

  const servido = await svc(page, (s) => ({
    csv: s.sellado('comparaciones').csv,
    libro: s.libroComparaciones()
  }));
  // Lo que se comprueba fuera de la DEMO lo cuenta la guía de auditoría, a la
  // que remite el manual, empezando por la huella de cada archivo.
  const guia = readFileSync(join(AQUI, '..', 'auditoria.md'), 'utf8').replace(/\s+/g, ' ');
  ok(par.includes('[guía de auditoría](../auditoria.md)')
     && ['sha256sum', 'shasum -a 256', 'certutil -hashfile', 'Get-FileHash'].every((orden) => guia.includes(`${orden} comparaciones-`)),
    'la huella del libro, el SHA-256 de su archivo, se comprueba con la guía de auditoría, a la que remite el manual, que da la orden de cada sistema: Linux, un Mac y las dos de Windows');
  ok(guia.includes('PowerShell la escribe en mayúsculas, pero es la misma'), '  y avisa de que las mayúsculas de PowerShell no cuentan');
  const cabecera = servido.csv.split('\n').find(l => l.startsWith('"ID","')) ?? '';
  ok(servido.csv.charCodeAt(0) !== 0xfeff && cabecera && guia.includes('Cada documento es un CSV en UTF-8, con las celdas entre comillas y separadas por comas')
     && guia.includes('impórtalo en vez de abrirlo con doble clic, con la coma por separador'),
    `y explica cómo importarlo en una hoja de cálculo, como de verdad va: UTF-8 sin marca y comas (${cabecera.slice(0, 24)}…)`);

  // Las cuatro cifras con las que el libro se cuenta a sí mismo.
  const l = servido.libro;
  ok(l.filas === l.emparejamientos + l.votos && l.sinVotar === l.emparejamientos - l.votos,
    `el libro se cuenta a sí mismo: ${l.filas} acciones, ${l.emparejamientos} emparejamientos, ${l.votos} votos, ${l.sinVotar} sin votar`);

  // El reparto de los tiempos de voto, los segundos entre proponer y juzgar
  // cada comparación (sus dos filas van seguidas y comparten par): si todos
  // tardaran lo mismo, la hora publicada no diría cuánto tardó cada cual, como
  // promete el manual. El suelo de treinta segundos lo comprueba `escenario`.
  const seg = (h) => { const [a, b, c] = h.split(':').map(Number); return a * 3600 + b * 60 + c; };
  const filas = leerCSV(servido.csv).slice(1), huecos = [];
  for (let i = 0; i + 1 < filas.length; i += 2) {
    if (filas[i][5] === filas[i + 1][5]) huecos.push(seg(filas[i + 1][2]) - seg(filas[i][2]));
  }
  const min = Math.min(...huecos), max = Math.max(...huecos);
  ok(min === 30, `ninguna de las ${huecos.length} comparaciones baja de la espera obligatoria: la más rápida, ${min} s`);
  ok(max > 60 && max <= 120, `y hay quien tarda más: la más lenta, ${max} s`);
  await page.close();
}

// La visita del soporte se ve desde dentro de la casa.
//
// El Técnico entra sin pedir permiso y su visita se ve mientras ocurre.
// `puertas` comprueba que `visitarComicio` cierre la puerta a quien no es
// Técnico; esto, que el aviso salga.
//
// Se sigue la receta del manual del Técnico: visitar el Ateneo, volver atrás
// hasta el acceso y entrar en él como Participante. La visita es estado de la
// casa, no de la sesión.
console.log('\n— La visita del soporte se ve en el Inicio de la casa visitada —');
{
  const page = await entrar('Técnico');
  const tec = seguido('tecnico.md');

  // El Ateneo, la casa de «Votación» en el acceso.
  const dentro = await svc(page, (s) => {
    const destino = s.comiciosDelServicio().find(e => e.nombre === 'Asamblea general');
    return { ok: s.visitarComicio(destino.id, 'Revisión de soporte') === 'ok', casa: s.nombreDeCasa(s.casaActiva()), soporte: s.soporteEnCurso() };
  });
  ok(dentro.ok && dentro.soporte, `el Técnico visita el ${dentro.casa}, y la visita queda en curso`);
  ok(tec.includes(`visita el ${dentro.casa}, vuelve atrás con el navegador hasta la pantalla de acceso, sin cerrar la sesión, y entra como Participante en la fase de Votación`),
    'que es la casa que nombra la receta del manual');

  await page.goBack(); await asentado(page, 1500);
  const enLaPuerta = await svc(page, (s) => s.soporteEnCurso());
  ok(page.url().endsWith('#/login') && enLaPuerta !== null, 'volver atrás lleva a la pantalla de acceso y no la termina, que es lo que el manual promete');
  ok(tec.includes('volver a la pantalla de acceso no lo es'), 'y el manual lo razona con esas palabras');

  await acceder(page, 'Participante', 'Votación');
  const quien = await svc(page, (s) => ({ casa: s.nombreDeCasa(s.casaActiva()), rol: s.miRol() }));
  ok(quien.casa === dentro.casa && quien.rol === 'Participante',
    `y ahora se mira la misma casa desde el otro lado, como ${quien.rol}`);

  const aviso = (await page.locator('app-soporte-activo').innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
  ok(aviso, 'el aviso está en su Inicio');
  ok(aviso && aviso.includes(dentro.soporte.tecnico), `con el nombre de quien visita: ${dentro.soporte.tecnico}`);
  ok(aviso && /de visita desde el \d\d\/\d\d\/\d{4} a las \d\d:\d\d/.test(aviso), 'y desde cuándo está de visita');
  ok(aviso && aviso.includes('por este motivo: «Revisión de soporte»') && /Al pulsar «Visitar»,[^.]* escribes el motivo/.test(tec),
    'y por qué, con el motivo que el manual le pide escribir al entrar');
  // Con las dos listas, que dicen qué alcanza la visita.
  ok(aviso && /documentos públicos/.test(aviso) && /nombrar otro Anfitrión/.test(aviso),
    'dice lo que alcanza');
  ok(aviso && /No alcanza/.test(aviso) && /contribuciones/.test(aviso) && /votos/.test(aviso),
    'y lo que no');
  // El manual del Técnico presenta su lista de lo que no alcanza como lo que el
  // aviso promete a la casa: cada cosa de esa lista, el aviso la nombra.
  const noAlcanzas = (lee('tecnico.md').split('**No alcanzas:**')[1] ?? '').split(/\n\n(?!- )/)[0];
  const cosas = [...noAlcanzas.matchAll(/^- \*\*(?:(?:La|El|Las|Los) )?(.+?)\.\*\*/gm)].map(m => m[1].replace(/ más$/, ''));
  const calladas = cosas.filter(c => !aviso?.includes(c));
  ok(cosas.length >= 5 && !calladas.length,
     `y nombra las ${cosas.length} cosas que el manual dice que no alcanza${calladas.length ? '; calla: ' + calladas.join(', ') : ''}`);
  // Y su lista de lo que alcanza, salvo su propia correspondencia, que no es de
  // la casa: cada cosa la nombran el aviso y los manuales que cuentan la visita
  // a quien la recibe (el del Participante, el del Gestor y el del Anfitrión).
  const alcanzas = (lee('tecnico.md').split('**Alcanzas:**')[1] ?? '').split(/\n\n(?!- )/)[0];
  const deLaCasa = [...alcanzas.matchAll(/^- \*\*(?:(?:La|El|Las|Los|Tu) )?(.+?)\.\*\*/gm)].map(m => m[1].toLowerCase())
    .filter(c => c !== 'propia correspondencia');
  const listas = {
    'el aviso': aviso ?? '',
    'el manual del Participante': (seguido('participante.md').split('**Lo que alcanza.**')[1] ?? '').split('**')[0],
    'el del Gestor': (seguido('gestor.md').split('**Lo que alcanza.**')[1] ?? '').split('**')[0],
    'el del Anfitrión': (seguido('anfitrion.md').split('**Lo que alcanza.**')[1] ?? '').split('**')[0]
  };
  for (const [quien, lista] of Object.entries(listas)) {
    const omitidas = deLaCasa.filter(c => !lista.toLowerCase().includes(c));
    ok(deLaCasa.length >= 4 && !omitidas.length,
       `${quien} nombra las ${deLaCasa.length} cosas de la casa que el manual del Técnico dice que alcanza${omitidas.length ? '; calla: ' + omitidas.join(', ') : ''}`);
  }
  // Y la ayuda del Participante, que la resume, dice como el aviso lo que más
  // pesa de una visita.
  const enLaAyuda = readFileSync(join(AQUI, '..', 'src', 'components', 'ayuda.component.ts'), 'utf8').match(/entrar en mi cuenta\?',\s*a: '([^']+)'/)?.[1] ?? '';
  const calla = ['documentos públicos', 'registro administrativo', 'nombrar otro Anfitrión'].filter(c => !enLaAyuda.includes(c) || !aviso?.includes(c));
  ok(!calla.length, `la ayuda del Participante lo resume como el aviso${calla.length ? '; los dos no dicen: ' + calla.join(', ') : ''}`);

  // Terminada la visita, el aviso se retira.
  await svc(page, (s) => { s.enCasa(s.casaActiva(), (c) => ({ ...c, visita: null })); }); await asentado(page, 500);
  ok(!/Soporte técnico en curso/i.test(await page.locator('main').innerText()), 'y terminada la visita, el aviso se retira del Inicio');
  // Que el Técnico la retome si vuelve antes lo comprueba `guardia`.
  ok(tec.includes('Al entrar de nuevo como Técnico, la retomas en la casa donde la dejaste, con la hora de tu entrada'),
     'el manual le dice cómo la retoma si vuelve antes de terminarla');

  await page.close();
}

console.log('\n— La ayuda de cada rol enlaza a SU manual —');
{
  for (const [rol, fase] of [['Participante', 'Votación'], ['Gestor', 'Publicación'],
                             ['Anfitrión', 'Registro'], ['Técnico', null], ['Propietario', null]]) {
    const page = await ir(rol, fase, '/#/ayuda');
    const a = page.getByRole('link', { name: /^Manual del/ });
    const n = await a.count();
    ok(n === 1, `la ayuda del ${rol} ofrece un manual (${n})`);
    if (n === 1) {
      const clave = FICHEROS[rol].replace(/\.md$/, '');
      const href = await a.first().getAttribute('href');
      ok((href || '').endsWith('/manual/' + clave), `y es el suyo: ${href}`);
      // El enlace se sigue: además de apuntar bien, al otro lado está el manual.
      await a.first().click();
      await asentado(page, 1200);
      const leido = await page.locator('article.manual').innerText().catch(() => '');
      ok(new RegExp(`^Manual del ${rol}`).test(leido.trim()),
         `y al abrirlo se lee el manual, no una página en blanco`);
      ok(!/\*\*|^#{1,6} |^\|/m.test(leido),
         `convertido de verdad: ni asteriscos ni almohadillas ni barras sueltas`);
    }
    await page.close();
  }
}

console.log('\n— El índice se lee, y un manual que falta se dice —');
{
  const page = await enElManual('indice');
  const indice = await page.locator('article.manual').innerText().catch(() => '');
  ok(/Manuales de uso/.test(indice), 'el índice abre dentro de la aplicación');
  // El índice es el único de los seis sin rayas escritas: necesita la del
  // encabezado, o sus seis secciones quedarían pegadas.
  const rayas = await page.locator('article.manual > h2').evaluateAll((hs) => hs.map((h) => {
    const s = getComputedStyle(h);
    return h.previousElementSibling?.tagName !== 'HR' && s.borderTopStyle !== 'none' && parseFloat(s.borderTopWidth) > 0;
  }));
  ok(rayas.length >= 5 && rayas.every(Boolean), `y sus ${rayas.length} secciones se separan solas, porque el documento no trae rayas`);

  // Un enlace al resto del repositorio («../pruebas/») funciona en GitHub,
  // pero la aplicación no sirve el repositorio: desde la DEMO recargaría la
  // aplicación en otra dirección. Dentro, cada enlace va a otro manual, a una
  // sección o fuera, y la carpeta de las comprobaciones lleva al repositorio
  // público, en otra pestaña: quien lee la remisión puede seguirla.
  const carpeta = `${CODIGO_DE_LA_DEMO}/tree/main/zovilop/pruebas`;
  for (const clave of ['indice', 'participante', 'gestor', 'anfitrion', 'tecnico', 'propietario']) {
    await abrirManual(page, clave);
    const r = await page.locator('article.manual').evaluate((a, carpeta) => ({
      sueltos: [...a.querySelectorAll('a[href]')].map((e) => e.getAttribute('href')).filter((h) => !/^(#|https:\/\/)/.test(h)),
      enlazada: [...a.querySelectorAll('code')].some((c) => c.textContent === 'pruebas/'
        && c.closest('a')?.getAttribute('href') === carpeta && c.closest('a')?.target === '_blank')
    }), carpeta);
    ok(r.sueltos.length === 0 && r.enlazada,
       `el manual ${clave} no enlaza lo que la aplicación no sirve${r.sueltos.length ? ': ' + r.sueltos.join(', ') : ''}, y «pruebas/» lleva al repositorio público, en otra pestaña${r.enlazada ? '' : ' (no lleva)'}`);
  }

  // Si un documento no llega, la página lo dice, y dice cuál.
  await page.goto(URL + '/#/manual/inventado'); await quieto(page);
  const roto = await page.locator('main').innerText();
  ok(/No se ha podido abrir este manual/i.test(roto), 'un manual que no existe no deja la página muda');
  // Distingue las dos averías: una dirección inventada la escribe quien navega;
  // un documento que no llega es un fallo de la publicación.
  ok(/No hay ningún manual en la dirección/i.test(roto) && /inventado/.test(roto),
     'y dice que es la dirección la que no existe, citándola');
  ok(!/No se ha podido cargar/i.test(roto), 'sin achacarlo a un documento que no llega, que sería otra avería');
  ok(await page.getByRole('link', { name: /índice de manuales/i }).count() === 1,
     'y ofrece una salida en vez de dejarte encallado');

  for (const clave of ['constructor', '__proto__', 'toString']) {
    await page.goto(URL + '/#/manual/' + clave);
    await page.getByText('No hay ningún manual en la dirección', { exact: false }).waitFor();
    ok((await page.locator('main').innerText()).includes(clave),
       `la clave heredada ${clave} se trata como una dirección inexistente`);
    ok(await page.locator('article.manual').count() === 0,
       `${clave} no muestra contenido de un manual`);
  }

  await page.close();
}

// Antes de entrar se puede conocer un puesto: los manuales y su vocabulario se
// leen sin sesión, como el manifiesto, con la barra de las lecturas, y cada
// uno acaba con la entrada a la DEMO, con su rol ya pulsado.
console.log('\n— Sin sesión, los manuales se leen con la barra de las lecturas, y llevan a su puesto —');
{
  const page = await nuevaSesion({ viewport: { width: 1280, height: 900 } });
  await page.goto(URL + '/#/'); await quieto(page);
  const enLaBarra = page.locator('app-barra-publica nav a', { hasText: 'Manuales' });
  ok(await enLaBarra.count() === 1, 'la barra de la portada ofrece los manuales, con las otras lecturas');
  await enLaBarra.click(); await page.locator('article.manual h1').waitFor(); await quieto(page);
  const leer = () => page.evaluate(() => ({
    hash: location.hash,
    titulo: document.querySelector('article.manual h1')?.textContent.trim(),
    marcada: document.querySelector('app-barra-publica [aria-current="page"]')?.textContent.trim() ?? null,
    ayuda: [...document.querySelectorAll('a')].filter((a) => a.getAttribute('href') === '#/ayuda').length,
    vocabulario: !!document.getElementById('vocabulario'),
    alIndice: document.querySelectorAll('.pie-manual a[href="#/manual/indice"]').length,
    probar: [...document.querySelectorAll('[data-probar]')].map((a) => [a.textContent.trim(), a.getAttribute('href')])
  }));
  const indice = await leer();
  ok(indice.hash === '#/manual/indice' && indice.titulo === 'Manuales de uso' && indice.vocabulario,
     `sin sesión, el índice y su vocabulario se abren en su dirección, no en el acceso (${indice.hash}, «${indice.titulo}»)`);
  ok(indice.marcada === 'Manuales' && indice.ayuda === 0,
     `  con «Manuales» marcada en la barra (${indice.marcada}) y sin enlazar la ayuda, que pide sesión (${indice.ayuda})`);
  ok(JSON.stringify(indice.probar) === JSON.stringify([['Entrar en la DEMO', '#/login']]),
     `  y al pie, la entrada a la DEMO: ${JSON.stringify(indice.probar)}`);
  ok(indice.alIndice === 0, `  sin un enlace al propio índice, que no llevaría a ninguna parte (${indice.alIndice})`);

  await abrirManual(page, 'gestor');
  const gestor = await leer();
  ok(gestor.titulo === 'Manual del Gestor' && JSON.stringify(gestor.probar) === JSON.stringify([['Probar el puesto en la DEMO', '#/login?rol=Gestor']]),
     `el manual del Gestor acaba con su puesto en la DEMO: ${JSON.stringify(gestor.probar)}`);
  ok(gestor.alIndice === 1, `  y con «Todos los manuales», que lleva al índice (${gestor.alIndice})`);
  // Clavados los dos, el índice del manual queda bajo la barra.
  await page.evaluate(() => window.scrollTo(0, 2500)); await quieto(page);
  const clavado = await page.evaluate(() => ({
    barra: Math.round(document.querySelector('app-barra-publica header').getBoundingClientRect().bottom),
    indice: Math.round(document.querySelector('.lateral-manual').getBoundingClientRect().top)
  }));
  ok(clavado.barra > 0 && clavado.indice >= clavado.barra + 16,
     `  al bajar, su índice clavado queda bajo la barra clavada (a ${clavado.indice} px; la barra acaba a ${clavado.barra})`);
  await page.locator('[data-probar]').click();
  await page.locator('[data-subtitulo]', { hasText: 'Elige una fase' }).waitFor({ timeout: 10_000 }).catch(() => {});
  const acceso = await page.evaluate(() => ({
    subtitulo: document.querySelector('[data-subtitulo]')?.textContent.trim() ?? null,
    pasos: document.querySelector('ol[aria-label="Pasos del acceso"]')?.textContent.replace(/\s+/g, ' ').trim() ?? ''
  }));
  ok(acceso.subtitulo === 'Elige una fase' && /Gestor/.test(acceso.pasos),
     `  y lleva al acceso con el Gestor ya pulsado, a elegir la fase: «${acceso.subtitulo}» (${acceso.pasos})`);
  await page.close();
}

console.log('\n— En papel, el manual acaba en su texto y dice adónde lleva lo que enlaza fuera —');
{
  // «Todos los manuales» y «Centro de ayuda» no salen en papel. Un enlace de
  // fuera lleva su dirección detrás, entre paréntesis, porque la hoja no se
  // pulsa; su párrafo va sin justificar para no estirar el renglón de antes.
  // Con «huella» buscada, para que salgan la búsqueda y sus saltos.
  const page = await enElManual('participante');
  const campo = page.getByRole('searchbox', { name: 'Buscar en este manual' });
  await campo.fill('huella'); await campo.press('Enter'); await asentado(page, 900);
  const mirar = () => page.evaluate(() => ({
    pie: !!document.querySelector('.pie-manual')?.checkVisibility(),
    codigo: (({ paddingLeft, paddingRight, backgroundColor }) => `${paddingLeft} y ${paddingRight} de relleno, fondo ${backgroundColor}`)(getComputedStyle(document.querySelector('article.manual p code'))),
    fuera: [...document.querySelectorAll('article.manual a[href^="https://"]')].map((a) => ({
      href: a.getAttribute('href'), tras: getComputedStyle(a, '::after').content,
      alineado: getComputedStyle(a.closest('p, li')).textAlign, subrayado: getComputedStyle(a).textDecorationLine
    })),
    // Y los de dentro («sección 8»), que en papel no llevan a ninguna parte.
    dentro: [...document.querySelectorAll('article.manual a[href]:not([href^="https://"])')].filter((a) => a.checkVisibility())
      .map((a) => ({ texto: a.textContent.trim(), subrayado: getComputedStyle(a).textDecorationLine })),
    // Lo que solo sirve en pantalla: la búsqueda, el buscador y cada vuelta al
    // índice.
    pantalla: Object.fromEntries([['búsqueda', '.busqueda-manual'], ['buscador', '.buscar-manual'], ['vuelta al índice', '.al-indice']]
      .map(([n, sel]) => [n, [...document.querySelectorAll(sel)].filter((e) => e.checkVisibility()).length]))
  }));
  await page.emulateMedia({ media: 'print' });
  const papel = await mirar();
  ok(!papel.pie, 'en papel, los enlaces del pie no salen');
  ok(Object.values(papel.pantalla).every((n) => n === 0),
     `ni lo que solo sirve en pantalla: ${Object.entries(papel.pantalla).map(([n, c]) => `${n}, ${c}`).join('; ')}`);
  ok(papel.fuera.every((e) => e.subrayado === 'none'), `y el enlace de fuera va sin subrayar, que en papel no señala nada: ${papel.fuera.map((e) => e.subrayado).join(', ')}`);
  ok(papel.dentro.length > 0 && papel.dentro.every((e) => e.subrayado === 'none'),
     `ni los de dentro, que en la hoja son una referencia: ${papel.dentro.map((e) => `«${e.texto}», ${e.subrayado}`).join('; ')}`);
  ok(papel.fuera.length > 0 && papel.fuera.every((e) => e.tras === `" (${e.href})"`),
     `y cada enlace de fuera lleva detrás su dirección: ${papel.fuera.map((e) => e.tras).join(' | ')}`);
  ok(papel.fuera.every((e) => e.alineado === 'start'), `en un párrafo sin justificar: ${papel.fuera.map((e) => e.alineado).join(', ')}`);
  // El código del texto va sin casilla: ni fondo, que en papel no sale, ni el
  // relleno que este pediría, que dejaría un hueco a cada lado, como un espacio
  // de más. En papel y en la pantalla.
  const sinCasilla = '0px y 0px de relleno, fondo rgba(0, 0, 0, 0)';
  ok(papel.codigo === sinCasilla, `y el código del texto va sin casilla, sin relleno que deje un hueco a cada lado (${papel.codigo})`);
  await page.emulateMedia({ media: 'screen' }); await dosFotogramas(page);
  const pantalla = await mirar();
  ok(pantalla.pie && pantalla.codigo === sinCasilla && pantalla.fuera.every((e) => !e.tras.includes(e.href) && e.alineado === 'justify'),
     `y en la pantalla, el pie sigue, la dirección no se escribe, el párrafo se justifica y el código va igual, sin casilla: ${pantalla.fuera.map((e) => e.alineado).join(', ')}; ${pantalla.codigo}`);
  ok(Object.values(pantalla.pantalla).every((n) => n > 0) && pantalla.fuera.every((e) => e.subrayado !== 'none')
     && pantalla.dentro.length > 0 && pantalla.dentro.every((e) => e.subrayado !== 'none'),
     `  con la búsqueda, el buscador y las vueltas al índice (${Object.entries(pantalla.pantalla).map(([n, c]) => `${n}, ${c}`).join('; ')}), y los enlaces de fuera y de dentro, subrayados`);
  await page.close();
}

console.log('\n— Y en un teléfono se leen igual —');
{
  // Donde su carril no llega, las tablas van en fichas, con el nombre de la
  // columna sobre cada celda y los roles de tabla. Donde llega, siguen siendo
  // tablas y lo que las ensancha desborda la tabla, nunca la página.
  const page = await entrar('Participante', 'Votación', { width: 390, height: 844 });

  for (const cual of ['propietario', 'anfitrion']) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(URL + '/#/manual/' + cual); await quieto(page);
    const d = await page.evaluate(() => {
      const doc = document.documentElement;
      const tablas = [...document.querySelectorAll('article.manual table')];
      return {
        paginaDesborda: doc.scrollWidth > doc.clientWidth + 1,
        anchoPagina: doc.scrollWidth, ventana: doc.clientWidth,
        tablas: tablas.length,
        enFichas: tablas.filter(t => getComputedStyle(t).display !== 'table'
          && t.parentElement.scrollWidth <= t.parentElement.clientWidth + 1).length,
        conRoles: tablas.filter(t => t.getAttribute('role') === 'table'
          && [...t.querySelectorAll('tr')].every(tr => tr.getAttribute('role') === 'row')
          && [...t.querySelectorAll('th')].every(th => th.getAttribute('role') === 'columnheader')
          && [...t.querySelectorAll('td')].every(td => td.getAttribute('role') === (td.cellIndex ? 'cell' : 'rowheader'))).length,
        // Sobre cada celda menos la primera, el nombre de su columna, a la vista.
        rotuladas: tablas.filter(t => {
          const columnas = [...t.querySelectorAll('th')].map(th => th.textContent.trim());
          return [...t.querySelectorAll('tbody tr')].every(tr => [...tr.children].every((td, i) =>
            td.dataset.rotulo === columnas[i]
            && (i === 0 || getComputedStyle(td, '::before').content === JSON.stringify(columnas[i]))));
        }).length
      };
    });
    ok(d.tablas >= 1, `${cual}: ${d.tablas} tabla(s), que es lo que pone esto a prueba`);
    ok(!d.paginaDesborda,
       `y la página no se va de lado: ${d.anchoPagina} px en una ventana de ${d.ventana}`);
    ok(d.enFichas === d.tablas, `a 390 px, las ${d.tablas} van en fichas, sin desplazarse de lado (${d.enFichas})`);
    ok(d.conRoles === d.tablas && d.rotuladas === d.tablas,
       `con sus roles de tabla (${d.conRoles}) y el nombre de la columna sobre cada celda (${d.rotuladas})`);

    // En una tableta, tablas. El texto real cabe o no según la tipografía: se
    // fuerza un contenido ancho para probar el desplazamiento.
    await alAncho(page, 768, 1024);
    const ancho = await page.evaluate(() => {
      const tablas = [...document.querySelectorAll('article.manual table')];
      const tablasDeVerdad = tablas.filter(t => getComputedStyle(t).display === 'table').length;
      for (const tabla of tablas) {
        const celda = tabla.querySelector('td');
        if (!celda) continue;
        const texto = document.createElement('span');
        texto.style.whiteSpace = 'nowrap';
        texto.textContent = 'ContenidoLargoDePrueba'.repeat(12);
        celda.appendChild(texto);
      }
      const carriles = tablas.map(t => t.parentElement);
      return {
        tablas: tablas.length, tablasDeVerdad,
        enCarril: carriles.filter(c => c.classList.contains('carril-manual') && /auto|scroll/.test(getComputedStyle(c).overflowX)).length,
        anchas: carriles.filter(c => c.scrollWidth > c.clientWidth + 1).length,
        desplazables: carriles.filter(c => { c.scrollLeft = 100; return c.scrollLeft > 0; }).length,
        paginaDesborda: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1
      };
    });
    ok(ancho.tablasDeVerdad === ancho.tablas && ancho.enCarril === ancho.tablas,
       `a 768 px, las ${ancho.tablas} siguen siendo tablas, cada una en su carril`);
    ok(ancho.tablas > 0 && ancho.anchas === ancho.tablas,
       'el contenido de prueba desborda cada tabla con cualquier tipografía');
    ok(!ancho.paginaDesborda, 'las tablas anchas no ensanchan la página');
    ok(ancho.desplazables === ancho.tablas, 'todas las tablas anchas se desplazan horizontalmente');
  }
  await page.setViewportSize({ width: 390, height: 844 });

  // El título del manual se lee entero: «Manual del P…» no distingue
  // Participante de Propietario. Es el `h1` del artículo, bajo la miga al
  // Centro de ayuda.
  for (const [cual, esperado] of [['propietario', 'Manual del Propietario'],
                                  ['participante', 'Manual del Participante'],
                                  ['indice', 'Manuales de uso']]) {
    await page.goto(URL + '/#/manual/' + cual); await quieto(page);
    const r = await page.evaluate(() => {
      const h1 = document.querySelector('article.manual h1');
      if (!h1) return null;
      const miga = document.querySelector('app-manual [data-miga]');
      return {
        texto: h1.textContent.trim(),
        recortado: h1.scrollWidth > h1.clientWidth + 1,
        caja: h1.clientWidth, pinta: h1.scrollWidth,
        miga: miga ? miga.textContent.replace(/\s+/g, ' ').trim() : null,
        // No con `document.fonts.check`, que contesta `true` para cualquier
        // familia, incluso inventada. Se pregunta por la fuente y su estado.
        real: [...document.fonts].some(f => f.family === 'Newsreader' && f.status === 'loaded')
      };
    });
    ok(r?.texto === esperado, `${cual}: el título dice «${r?.texto}»`);
    ok(r?.miga === 'Centro de ayuda', `  bajo la miga que vuelve a la ayuda, con su nombre y sin flecha escrita («${r?.miga}»)`);
    // Con las cifras y si la tipografía real estaba puesta, para diagnosticar
    // un fallo en otra máquina.
    ok(r?.recortado === false,
       `  y se lee entero, sin puntos suspensivos (caja ${r?.caja}px, pinta ${r?.pinta}px; `
       + `medido ${r?.real ? 'CON la tipografía real' : 'con el respaldo, NO con la real'})`);
  }

  // Y esa miga va donde la de las demás pantallas, que la pone
  // `app-encabezado`: en el primer renglón y a un paso del título.
  const sitio = () => page.evaluate(() => {
    const main = document.querySelector('main').getBoundingClientRect();
    const miga = document.querySelector('main [data-miga]').getBoundingClientRect();
    const h1 = document.querySelector('main h1').getBoundingClientRect();
    return { arriba: Math.round(miga.top - main.top), hueco: Math.round(h1.top - miga.bottom) };
  });
  for (const ancho of [390, 1400]) {
    await page.setViewportSize({ width: ancho, height: 844 });
    await page.goto(URL + '/#/ayuda'); await quieto(page);
    const ayuda = await sitio();
    await page.goto(URL + '/#/manual/participante'); await quieto(page);
    const manual = await sitio();
    ok(manual.arriba === ayuda.arriba && manual.hueco === ayuda.hueco,
       `a ${ancho} px, la miga del manual va como la de la ayuda: a ${manual.arriba} px del borde de la página (la de la ayuda, a ${ayuda.arriba}) y a ${manual.hueco} px del título (la de la ayuda, a ${ayuda.hueco})`);
  }
  await page.close();
}

// 1. Un comicio no se vota si no da ni una comparación. `comparacionesPosibles`
//    reparte sobre una contribución menos (la de quien firma), así que con tres
//    hay una y se vota.
//
// 2. El censo se publica al abrirse la Votación, y los otros documentos, al
//    cerrarse.
console.log('\n— Dos umbrales que los manuales dan en su sitio —');
{
  const page = await entrar('Anfitrión', 'Publicación');   // la Coral, con tres
  const v = await svc(page, (s) => ({ casa: s.nombreDeCasa(s.casaActiva()), vivas: s.contribucionesVivas(),
    posibles: s.comparacionesPosibles(), techo: s.limiteEfectivo() }));
  ok(v.vivas === 3 && v.posibles === 1 && v.techo === 1,
    `la ${v.casa} lleva ${v.vivas} contribuciones, ${v.posibles} comparación y techo ${v.techo}: se vota`);
  for (const [rol, f] of [['Anfitrión', 'anfitrion.md'], ['Participante', 'participante.md']]) {
    ok(/ni una sola comparación|ni para una sola comparación/.test(seguido(f)), `y el manual del ${rol} pone el umbral donde está, en no dar ni una comparación`);
  }
  await volverAEntrar(page, 'Participante', 'Votación');
  const d = await svc(page, (s) => ({ fase: s.fase(), censo: s.censoPublico(), resultados: s.resultadosPublicos() }));
  ok(d.fase === 'Votación' && d.censo === true && d.resultados === false,
    `abierta la Votación el censo ya está publicado y el resto no (censo=${d.censo}, resto=${d.resultados})`);
  ok(/el censo se publica al abrirse la Votación/.test(seguido('participante.md')),
    'y el manual del Participante dice que el censo sale antes');
  await page.close();
}

console.log('\n— Las respuestas atrasadas no cambian el manual actual —');
for (const destino of ['inexistente', 'repetido']) {
  const page = await enElManual('indice');
  // Las cargas de los manuales quedan retenidas y se resuelven a mano, en el
  // orden que se quiera, aunque se hayan cancelado. Se prueban una dirección
  // inválida y la vuelta A → B → A.
  await page.evaluate(() => {
    const original = window.fetch.bind(window);
    window.cargasManual = [];
    window.fetch = (input, options) => /manuales\/(participante|gestor)\.md$/.test(String(input))
      ? new Promise(resolve => window.cargasManual.push({ resolve, signal: options?.signal }))
      : original(input, options);
  });
  const irManual = async (clave, cantidad) => {
    await page.evaluate(clave => { location.hash = '/manual/' + clave; }, clave);
    if (cantidad) await page.waitForFunction(n => window.cargasManual.length === n, cantidad);
  };
  const responder = async (n, texto) => {
    await page.evaluate(async ([n, texto]) => {
      window.cargasManual[n].resolve(new Response('# ' + texto));
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
    }, [n, texto]);
  };
  await irManual('participante', 1);
  if (destino === 'inexistente') {
    await irManual('inventado');
    await page.getByText('No hay ningún manual en la dirección', { exact: false }).waitFor();
    await responder(0, 'RESPUESTA ANTIGUA');
    ok(/No hay ningún manual en la dirección/.test(await page.locator('main').innerText()),
       'una respuesta tardía no reemplaza el aviso de dirección inexistente');
    ok(await page.locator('article.manual').count() === 0, 'la dirección inválida no muestra otro manual');
  } else {
    await irManual('gestor', 2);
    // Mientras llega, el título es el del manual pedido, sin esperar al documento.
    const esperando = await page.evaluate(() => ({
      titulos: [...document.querySelectorAll('h1')].map((h) => h.textContent.trim()),
      ocupada: document.querySelector('main')?.getAttribute('aria-busy')
    }));
    ok(JSON.stringify(esperando.titulos) === '["Manual del Gestor"]' && esperando.ocupada === 'true',
       `mientras llega el documento, la página ya lleva su título: ${JSON.stringify(esperando.titulos)}`);
    await irManual('participante', 3);
    await responder(2, 'RESPUESTA ACTUAL');
    await page.getByRole('heading', { name: 'RESPUESTA ACTUAL' }).waitFor();
    await responder(0, 'RESPUESTA ANTIGUA');
    ok((await page.locator('article.manual').innerText()).includes('RESPUESTA ACTUAL'),
       'volver al mismo manual no admite la respuesta de la primera visita');
    await page.evaluate(() => { location.hash = '/ayuda'; });
    await page.locator('app-manual').waitFor({ state: 'detached' });
  }
  ok(await page.evaluate(() => window.cargasManual.every(c => c.signal?.aborted)),
     'las cargas abandonadas se cancelan al cambiar de destino o salir de los manuales');
  await page.close();
}

// Un fallo temporal permite recuperar el documento sin abandonar la página.
{
  const page = await entrar('Participante', 'Votación');
  await provocarFallo(page, '**/manuales/participante.md', 503);
  await page.goto(URL + '/#/manual/participante');
  const reintentar = page.getByRole('button', { name: 'Reintentar carga' });
  await reintentar.waitFor();
  ok(/No se ha podido cargar/.test(await page.locator('main').innerText()) && !/No hay ningún manual/.test(await page.locator('main').innerText()),
     'un fallo temporal no afirma que el manual no existe');
  // Sin el documento, la página lleva igualmente el título del manual pedido,
  // para quien recorre los encabezados; uno solo, también cuando llega.
  const titulos = () => page.locator('h1').allTextContents();
  ok(JSON.stringify(await titulos()) === '["Manual del Participante"]',
        `y no se queda sin título: ${JSON.stringify(await titulos())}`);
  // El botón pulsado se va con el foco: si el manual sigue sin llegar, pasa al
  // que lo releva.
  await reintentar.focus(); await page.keyboard.press('Enter'); await asentado(page, 500); await reintentar.waitFor(); await quieto(page);
  ok(await reintentar.evaluate((b) => document.activeElement === b), 'y si el reintento tampoco llega, el foco queda en «Reintentar carga»');
  await page.unroute('**/manuales/participante.md');
  await reintentar.click();
  await page.locator('article.manual h1').waitFor();
  ok(page.url().endsWith('/#/manual/participante'), 'el reintento recupera el manual en la misma dirección');
  ok((await titulos()).length === 1, `con un solo h1, el del documento: ${JSON.stringify(await titulos())}`);
  ok(await reintentar.count() === 0, 'la recuperación retira el aviso y su botón');
  await page.close();
}

console.log('\n— Si el documento llega con el foco ya en el pie, el foco no se va de la vista —');
{
  // Quien tabula antes de que llegue el documento acaba en el pie. Lo que llega
  // encima lo empujaría miles de píxeles abajo: Chromium, con la página arriba
  // del todo, no ancla el desplazamiento.
  const page = await enElManual('indice');
  await page.evaluate(() => {
    const original = window.fetch.bind(window);
    window.soltarManual = null;
    window.fetch = (input, options) => /manuales\/participante\.md$/.test(String(input))
      ? new Promise((resolve) => { window.soltarManual = () => original(input).then(resolve); })
      : original(input, options);
  });
  await page.evaluate(() => { location.hash = '/manual/participante'; });
  await page.waitForFunction(() => window.soltarManual);
  await page.locator('[data-ver-atajos]').focus();
  const donde = () => page.evaluate(() => {
    const r = document.activeElement.getBoundingClientRect();
    return { enElPie: document.activeElement.matches('[data-ver-atajos]'), seVe: r.top >= 0 && r.bottom <= innerHeight, arriba: Math.round(r.top) };
  });
  const antes = await donde();
  await page.evaluate(() => window.soltarManual());
  await page.locator('article.manual h2').first().waitFor(); await quieto(page);
  const despues = await donde();
  ok(antes.enElPie && antes.seVe && despues.enElPie && despues.seVe,
     `el botón de los atajos, enfocado en el pie, sigue a la vista cuando llega el documento (a ${antes.arriba} px y luego a ${despues.arriba})`);
  await page.close();
}

console.log('\n— Mientras llega el documento, el pie no asoma para irse —');
{
  // Con la página corta, el pie quedaría abajo, a la vista, y el documento lo
  // echaría de ella: un salto que el navegador cuenta (CLS) al recargar un
  // manual o abrirlo sin pulsar nada. El documento tarda aquí un tercio de
  // segundo, para que la espera se pinte.
  const saltos = [];
  for (const viewport of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
    const page = await entrar('Participante', 'Votación', viewport);
    // Lo que tarda a propósito el documento: una espera fija de la red, no de
    // la comprobación, que espera a que se pinte.
    await page.route(/manuales\/participante\.md$/, async (ruta) => { await new Promise((r) => setTimeout(r, 300)); await ruta.continue(); });
    await page.addInitScript(() => {
      window.__saltos = [];
      new PerformanceObserver((l) => {
        for (const e of l.getEntries()) if (!e.hadRecentInput) window.__saltos.push(...e.sources.map((s) => s.node?.nodeName));
      }).observe({ type: 'layout-shift', buffered: true });
    });
    await page.goto(URL + '/#/manual/participante'); await page.locator('article.manual h2').first().waitFor();
    await page.reload(); await page.locator('article.manual h2').first().waitFor(); await quieto(page);
    const delPie = await page.evaluate(() => window.__saltos.filter((n) => n === 'FOOTER').length);
    saltos.push(`${viewport.width} px: ${delPie}`);
    await page.close();
  }
  ok(saltos.every((salto) => salto.endsWith(': 0')), `al recargar el manual, el pie no salta: ${saltos.join(', ')}`);
}

console.log('\n— Cada manual abre con el índice de sus secciones, y cada entrada lleva a la suya —');
{
  const page = await enElManual('participante', { width: 390, height: 800 });
  const indice = page.getByRole('navigation', { name: 'En este manual' });
  const entradas = await indice.getByRole('button').allInnerTexts();
  const encabezados = await page.locator('article.manual > h2').allInnerTexts();
  ok(entradas.length === encabezados.length && entradas.length >= 4 && entradas.every((t, i) => t === encabezados[i]),
     `el índice son los ${encabezados.length} encabezados, en su orden`);
  // Con el buscador, en su caja: la que desde 1024 px pasa a su columna.
  ok(await indice.evaluate(n => ['HR', 'H2'].includes((n.closest('.lateral-manual') ?? n).nextElementSibling?.tagName)),
     'y va entre la entrada y la primera sección');
  const ultima = encabezados.at(-1);
  await indice.getByRole('button', { name: ultima, exact: true }).click(); await desplazamientoAcabado(page);
  const d = await page.evaluate(() => ({ foco: document.activeElement?.textContent?.trim(), arriba: document.activeElement?.getBoundingClientRect().top,
    barra: document.querySelector('app-barra-aplicacion')?.getBoundingClientRect().bottom, hash: location.hash }));
  ok(d.foco === ultima, `el foco pasa a «${ultima}»`);
  ok(d.arriba >= d.barra && d.arriba < 300, `que queda a la vista bajo la barra fija (${Math.round(d.arriba)} px, la barra acaba en ${Math.round(d.barra)})`);
  const id = await page.evaluate(() => document.activeElement?.id);
  ok(await page.locator('article.manual [data-al-indice]').count() === encabezados.length, `cada una de las ${encabezados.length} secciones acaba con su vuelta al índice`);
  await page.getByRole('button', { name: `Volver al índice desde «${ultima}»` }).click(); await desplazamientoAcabado(page);
  const v = await page.evaluate(() => ({ foco: document.activeElement?.textContent?.trim(), enIndice: !!document.activeElement?.closest('nav.indice-manual'),
    arriba: document.querySelector('nav.indice-manual')?.getBoundingClientRect().top }));
  ok(v.enIndice && v.foco === ultima && v.arriba >= d.barra && v.arriba < 300,
     `y vuelve al índice, a la vista bajo la barra (${Math.round(v.arriba)} px), con el foco en «${v.foco}», la entrada de la que venía`);
  ok(d.hash === '#/manual/participante?seccion=' + id, 'y la dirección la nombra, para poder compartirla: ' + d.hash);
  ok(id === ultima.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/^\d+\. /, '').replace(/[^a-z0-9 -]/g, '').replaceAll(' ', '-'),
     `con un nombre sacado del título, no de su puesto: ${id}`);
  // A 320 px con la letra muy grande, el índice no cabe en la pantalla: subirlo
  // a su principio dejaría la última entrada, con el foco, bajo la navegación
  // de abajo. Va al centro.
  await page.setViewportSize({ width: 320, height: 640 });
  await conLetra(page, MUY_GRANDE);
  await page.getByRole('button', { name: `Volver al índice desde «${ultima}»` }).click(); await desplazamientoAcabado(page);
  const t = await page.evaluate(() => {
    const e = document.activeElement, r = e.getBoundingClientRect(), n = document.querySelector('nav.indice-manual').getBoundingClientRect();
    const { scrollPaddingTop, scrollPaddingBottom } = getComputedStyle(document.documentElement);
    return { texto: e.textContent.trim(), arriba: Math.round(r.top), abajo: Math.round(r.bottom), indice: Math.round(n.height),
             desde: Math.round(parseFloat(scrollPaddingTop) || 0), hasta: Math.round(innerHeight - (parseFloat(scrollPaddingBottom) || 0)) };
  });
  ok(t.texto === ultima && t.indice > t.hasta - t.desde && t.arriba >= t.desde && t.abajo <= t.hasta,
     `y a 320 px con la letra muy grande, con un índice de ${t.indice} px en ${t.hasta - t.desde} de pantalla, la vuelta deja «${t.texto}» a la vista (${t.arriba}–${t.abajo} px, entre ${t.desde} y ${t.hasta})`);
  await conLetra(page, '');
  await alAncho(page, 390, 800);
  const historia = await page.evaluate(() => history.length);

  // Y esa dirección, abierta de nuevo, lleva a la sección y no al principio.
  const otra = await enElManual('participante?seccion=' + id); await asentado(otra, 900);
  const e = await otra.evaluate(() => ({ foco: document.activeElement?.textContent?.trim(), arriba: document.activeElement?.getBoundingClientRect().top }));
  ok(e.foco === ultima && e.arriba < 300, `abierta de nuevo, la dirección lleva a «${e.foco}» (${Math.round(e.arriba)} px)`);
  await otra.close();
  await indice.getByRole('button', { name: encabezados[0], exact: true }).click(); await desplazamientoAcabado(page);
  ok(await page.evaluate(() => history.length) === historia, 'y saltar de sección en sección no apila historial: «atrás» sale del manual');

  // Las remisiones del texto («la sección 8 explica…») saltan como el índice,
  // también con tildes en su ancla de GitHub.
  await abrirManual(page, 'participante');
  const remision = page.locator('article.manual a[href*="?seccion="]', { hasText: 'sección 11' });
  ok(await remision.count() === 1, 'la remisión a la sección 11 es un enlace del manual');
  await remision.click(); await desplazamientoAcabado(page);
  const r = await page.evaluate(() => ({ foco: document.activeElement?.textContent?.trim(), hash: location.hash }));
  ok(r.foco === '11. El derecho al olvido' && r.hash.endsWith('?seccion=el-derecho-al-olvido'), `y lleva a «${r.foco}», con su dirección: ${r.hash}`);
  // Con Ctrl o Cmd se abre aparte, como cualquier enlace, y esta pestaña no se
  // mueve. Si el manual canceló el clic se ve en la ventana, que lo recibe
  // después.
  await abrirManual(page, 'participante');
  await page.evaluate(() => addEventListener('click', (e) => { window.__cancelado = e.defaultPrevented; }));
  const [aparte] = await Promise.all([
    page.context().waitForEvent('page', { timeout: 10_000 }).catch(() => null),
    remision.click({ modifiers: ['ControlOrMeta'] })
  ]);
  await ventana(page, 300, 'con Ctrl o Cmd, esta pestaña no se mueve');
  ok(!!aparte && await page.evaluate(() => window.__cancelado) === false,
     'con Ctrl o Cmd, el manual no cancela el clic y la remisión se abre en otra pestaña');
  ok(await page.evaluate(() => location.hash) === '#/manual/participante', 'y esta no se mueve');
  await aparte?.close();
  const tecnico = await entrar('Técnico');
  await abrirManual(tecnico, 'tecnico');
  ok(await tecnico.locator('article.manual a[href*="?seccion="]', { hasText: 'sección 3' }).count() === 1, 'y la del Técnico, con tildes en el ancla, también');
  const sueltas = (p) => p.locator('article.manual a[href^="#"]:not([href^="#/"])').count();
  ok(await sueltas(page) === 0 && await sueltas(tecnico) === 0, 'sin dejar ningún ancla suelta en ningún manual de los dos');
  await tecnico.close();

  // El índice de manuales sigue la misma regla: lo lleva si tiene cuatro
  // secciones o más.
  await abrirManual(page, 'indice');
  const n = await page.locator('article.manual > h2').count();
  ok((n >= 4) === (await page.locator('nav.indice-manual').count() === 1), `el índice de manuales, con ${n} secciones, ${n >= 4 ? 'lo lleva' : 'no lo lleva'}`);
  await page.close();
}

console.log('\n— Lo que la ayuda no contesta se busca en el manual —');
{
  const page = await ir('Participante', 'Votación', '/#/ayuda', { viewport: { width: 390, height: 800 } });
  await page.locator('#buscar-preguntas').fill('sortea'); await asentado(page, 400);
  const enlace = page.locator('[data-al-manual] a');
  ok(await enlace.count() === 1 && (await enlace.innerText()).includes('Buscar «sortea» en el Manual del Participante'),
     'sin pregunta que lo conteste, la ayuda ofrece buscarlo en el manual del puesto');
  await enlace.click();
  await page.locator('article.manual h1').waitFor(); await asentado(page, 900);
  const aviso = page.locator('[data-busqueda]');
  const texto = await aviso.innerText();
  const n = Number((texto.match(/en (\d+) secciones/) || [, texto.includes('una sección') ? 1 : 0])[1]);
  ok(n > 0 && await aviso.getByRole('button').count() === n + 1, `el manual dice en cuántas secciones sale (${n}) y da un botón a cada una`);
  const marcas = await page.locator('article.manual mark.marca-busqueda').count();
  ok(marcas > 0 && await page.locator('article.manual nav mark, article.manual button mark').count() === 0, `y marca cada aparición en el texto (${marcas}), no en los botones`);
  const primera = (await aviso.getByRole('button').first().innerText()).trim();
  const d = await page.evaluate(() => ({ foco: document.activeElement?.textContent?.trim(), arriba: document.activeElement?.getBoundingClientRect().top }));
  ok(d.foco === primera && d.arriba < 300, `y lleva a la primera, «${d.foco}»`);
  ok(await page.locator('#buscar-en-manual').inputValue() === 'sortea', 'y el buscador del manual la lleva escrita');
  await aviso.getByRole('button', { name: 'Quitar la búsqueda' }).click(); await asentado(page, 500);
  ok(await page.locator('[data-busqueda], article.manual mark').count() === 0 && !page.url().includes('buscar='),
     'quitarla borra el aviso, las marcas y la búsqueda de la dirección: ' + page.url().split('#')[1]);
  await page.close();
}

console.log('\n— Y el manual tiene su propio buscador —');
{
  const page = await enElManual('participante', { width: 390, height: 800 });
  const campo = page.getByRole('searchbox', { name: 'Buscar en este manual' });
  ok(await campo.count() === 1, 'encima del índice, un campo con su nombre');
  await campo.fill('huella'); await campo.press('Enter'); await asentado(page, 900);
  const aviso = page.locator('[data-busqueda]');
  const d = await page.evaluate(() => ({ foco: document.activeElement?.tagName, hash: location.hash }));
  ok(await aviso.count() === 1 && d.hash.includes('buscar=huella') && d.foco === 'H2', `buscar dice dónde sale, lo apunta en la dirección y lleva a la primera sección (${d.hash})`);
  // El aviso nace con su frase, y no se anunciaría: la dice una región que ya
  // estaba, vacía, antes de buscar.
  const anuncio = page.locator('[data-anuncio-busqueda]');
  ok(await aviso.getAttribute('role') === null && await anuncio.getAttribute('role') === 'status'
     && /^«huella» sale en/.test((await anuncio.textContent()).trim()),
     `la frase la anuncia la región fija del manual: «${(await anuncio.textContent()).trim()}»`);
  const antes = await page.locator('article.manual mark.marca-busqueda').count();
  await campo.fill('olvido'); await campo.press('Enter'); await asentado(page, 900);
  const marcas = await page.locator('article.manual mark.marca-busqueda').allInnerTexts();
  ok(await aviso.count() === 1 && marcas.length > 0 && marcas.every(m => /olvido/i.test(m)), `otra búsqueda sustituye a la anterior (${antes} marcas de «huella», ahora ${marcas.length} de «olvido»)`);
  // De varias palabras se marcan las largas: «de» saldría por todas partes,
  // también dentro de otras.
  await campo.fill('libro de Comparaciones'); await campo.press('Enter'); await asentado(page, 900);
  const largas = await page.locator('article.manual mark.marca-busqueda').allInnerTexts();
  ok(largas.length > 0 && largas.every(m => /^(?:libro|comparaciones)$/i.test(m)), `«libro de Comparaciones» marca «libro» y «Comparaciones» (${largas.length} veces), y ningún «de»`);
  // De lo que no sale aquí se dice dónde sale.
  await campo.fill('nombramiento'); await campo.press('Enter');
  const otros = page.locator('[data-busqueda] [data-otros-manuales]');
  await otros.waitFor({ timeout: 5000 }).catch(() => {});
  const frase = await otros.innerText().catch(() => '');
  ok(/no sale en este manual/.test(await aviso.innerText()) && /Manual del Gestor/.test(frase) && /Manual del Propietario/.test(frase) && !/Participante/.test(frase),
     'lo que no sale en este manual se busca en los demás: ' + frase);
  await otros.getByRole('link', { name: 'el Manual del Gestor' }).click();
  await page.locator('article.manual h1', { hasText: 'Gestor' }).waitFor(); await asentado(page, 900);
  ok(/sale en (una sección|\d+ secciones)/.test(await page.locator('[data-busqueda]').innerText()) && page.url().includes('/manual/gestor?buscar=nombramiento'),
     'y el enlace abre ese manual con la búsqueda hecha');
  // Lo que no tiene palabras de dos letras o más no se busca, y se dice: si
  // el buscador solo quitara la búsqueda anterior, «Buscar» parecería no hacer
  // nada.
  //
  // El aviso y su anuncio se pintan tras buscar, cada uno a su tiempo: se
  // espera a los dos, y se afirma que dicen lo mismo.
  for (const corta of ['a', '#', 'a b']) {
    await campo.fill(corta); await campo.press('Enter');
    await hasta(page, (c) => ['[data-busqueda]', '[data-anuncio-busqueda]']
      .every((donde) => (document.querySelector(donde)?.textContent ?? '').includes(`«${c}»`)), corta);
    const sinPalabras = await page.evaluate(() => ({
      aviso: document.querySelector('[data-busqueda] p')?.textContent.trim() ?? '',
      quitar: !!document.querySelector('[data-busqueda] [data-quitar-busqueda]'),
      marcas: document.querySelectorAll('article.manual mark').length,
      anuncio: document.querySelector('[data-anuncio-busqueda]')?.textContent.trim() ?? ''
    }));
    ok(/no tiene ninguna palabra de dos letras/.test(sinPalabras.aviso) && sinPalabras.quitar && !sinPalabras.marcas
       && sinPalabras.anuncio === sinPalabras.aviso,
       `buscar «${corta}» dice que hace falta una palabra de dos letras, con su «Quitar la búsqueda», sin marcar nada, y lo anuncia («${sinPalabras.aviso}»)`);
  }
  await page.locator('[data-busqueda] [data-quitar-busqueda]').click();
  await hasta(page, () => !document.querySelector('[data-busqueda]') && !location.hash.includes('buscar='));

  // Con una búsqueda hecha, la de la dirección: sin ella, buscar nada no
  // tendría qué quitar.
  await page.goto(URL + '/#/manual/participante?buscar=olvido'); await page.locator('[data-busqueda]').waitFor(); await quieto(page);
  await campo.fill(''); await campo.press('Enter');
  await hasta(page, () => !document.querySelector('[data-busqueda]') && !location.hash.includes('buscar='));
  ok(await page.locator('[data-busqueda], article.manual mark').count() === 0 && !page.url().includes('buscar='), 'y buscar nada la quita');
  // Y no cuenta lo que no se ve: «(se abre en otra pestaña)», el texto oculto de
  // los enlaces externos, no hace salir «pestaña» en más secciones del manual
  // del Técnico que la que la escribe.
  await abrirManual(page, 'tecnico');
  const ocultos = await page.locator('article.manual a .sr-only').count();
  await campo.fill('pestaña'); await campo.press('Enter'); await asentado(page, 900);
  ok(ocultos > 0 && /sale en una sección de este manual/.test(await aviso.innerText()),
     `y no cuenta el texto oculto de sus ${ocultos} enlaces externos: «${(await aviso.innerText()).split('\n')[0]}»`);
  await page.close();
}

console.log('\n— El índice de manuales busca en todos —');
{
  const page = await enElManual('indice', { width: 390, height: 800 });
  const campo = page.getByRole('searchbox', { name: 'Buscar en todos los manuales' });
  ok(await campo.count() === 1, 'su buscador se llama por lo que hace: buscar en todos los manuales');
  await campo.fill('nombramiento'); await campo.press('Enter');
  const aviso = page.locator('[data-busqueda]');
  await aviso.locator('[data-otros-manuales]').waitFor({ timeout: 5000 }).catch(() => {});
  const texto = await aviso.innerText();
  ok(/«nombramiento» sale en el Manual del Gestor/.test(texto) && !/Participante/.test(texto) && await page.locator('article.manual mark').count() === 0,
     'y dice en qué manuales sale, sin marcar el propio índice: ' + texto.split('\n')[0]);
  await campo.fill('xilofonista'); await campo.press('Enter');
  await page.waitForFunction(() => /ningún manual/.test(document.querySelector('[data-busqueda]')?.textContent ?? ''), undefined, { timeout: 5000 }).catch(() => {});
  ok(/«xilofonista» no sale en ningún manual/.test(await aviso.innerText()), 'y lo que no sale en ninguno, lo dice');

  // Cada búsqueda espera a lo que afirma después. El aviso de la anterior
  // también nombra un manual, y una espera que solo pidiera eso volvería antes
  // de que se pintara el nuevo: sin zonas, Angular lo pinta en el siguiente
  // ciclo. Si no llega, la aserción falla con el texto que haya.
  const avisoDice = (...res) => hasta(page, (fuentes) => {
    const t = (document.querySelector('[data-busqueda]')?.textContent ?? '').replace(/\s+/g, ' ');
    return fuentes.every((f) => new RegExp(f).test(t));
  }, res.map((re) => re.source), 15_000);

  // Con el criterio de cada manual: el texto que se lee, sección a sección, no
  // el Markdown (un enlace pondría «zenodo» en los cinco).
  await campo.fill('zenodo'); await campo.press('Enter'); await avisoDice(/«zenodo» no sale en ningún manual/);
  ok(/«zenodo» no sale en ningún manual/.test(await aviso.innerText()), 'lo que solo está en la dirección de un enlace no se ofrece');

  // Y del manual que no llega se dice eso, no que no trae la palabra.
  await provocarFallo(page, '**/manuales/gestor.md');
  await campo.fill('nombramiento'); await campo.press('Enter');
  await avisoDice(/«nombramiento» sale en .*el Manual del Propietario\./, /No se ha podido consultar el Manual del Gestor:/);
  const parcial = (await aviso.innerText()).replace(/\s+/g, ' ');
  ok(/«nombramiento» sale en .*el Manual del Propietario\./.test(parcial) && /No se ha podido consultar el Manual del Gestor:/.test(parcial),
     'sin uno, se dan los demás y se dice cuál no se pudo consultar: ' + parcial);
  await provocarFallo(page, '**/manuales/*.md');
  await campo.fill('nombramiento olvido'); await campo.press('Enter'); await avisoDice(/No se ha podido consultar ningún manual/);
  const ninguno = (await aviso.innerText()).replace(/\s+/g, ' ');
  ok(/No se ha podido consultar ningún manual/.test(ninguno) && !/no sale/.test(ninguno),
     'y sin ninguno, lo dice, en vez de «no sale»: ' + ninguno);
  await page.unrouteAll();
  await page.close();
}

console.log('\n— La búsqueda sigue a la dirección sin cambiar de manual —');
{
  const page = await enElManual('participante?buscar=huella');
  await page.locator('[data-busqueda]').waitFor();
  await page.goto(URL + '/#/manual/participante?buscar=olvido'); await asentado(page, 900);
  const aviso = page.locator('[data-busqueda]');
  const marcas = await page.locator('article.manual mark.marca-busqueda').allInnerTexts();
  ok(await aviso.count() === 1 && /«olvido»/.test(await aviso.innerText()) && marcas.length > 0 && marcas.every(m => /olvido/i.test(m))
     && await page.locator('#buscar-en-manual').inputValue() === 'olvido',
     'otra ?buscar= en la barra rehace la búsqueda, campo incluido');
  await page.goto(URL + '/#/manual/participante'); await asentado(page, 900);
  ok(await page.locator('[data-busqueda], article.manual mark').count() === 0 && await page.locator('#buscar-en-manual').inputValue() === '',
     'y sin ella, la quita');
  await page.goto(URL + '/#/manual/participante?seccion=el-derecho-al-olvido'); await hasta(page, () => document.activeElement?.textContent?.trim() === '11. El derecho al olvido'); await desplazamientoAcabado(page);
  await page.goto(URL + '/#/manual/participante?seccion=votar'); await hasta(page, () => document.activeElement?.textContent?.trim() === '5. Votar'); await desplazamientoAcabado(page);
  const d = await page.evaluate(() => ({ foco: document.activeElement?.textContent?.trim(), arriba: document.activeElement?.getBoundingClientRect().top }));
  ok(d.foco === '5. Votar' && d.arriba < 300, `y otra ?seccion= lleva a la suya: «${d.foco}»`);
  await page.close();
}

console.log('\n— Cada sección deja copiar su enlace —');
{
  const page = await enElManual('participante', { width: 390, height: 800 });
  // El portapapeles de verdad pide permisos; se escucha lo que se le manda.
  await page.evaluate(() => { window.__copiado = null; navigator.clipboard.writeText = async (t) => { window.__copiado = t; }; });
  const copiar = page.getByRole('button', { name: 'Copiar el enlace a «11. El derecho al olvido»' });
  ok(await copiar.count() === 1, 'al pie de la sección, «Copiar el enlace» con el nombre de la sección');
  await copiar.click(); await asentado(page, 300);
  const copiado = await page.evaluate(() => window.__copiado);
  ok(/#\/manual\/participante\?seccion=el-derecho-al-olvido$/.test(copiado ?? ''), 'copia la dirección de esa sección: ' + copiado);
  ok(/Enlace copiado/.test(await copiar.locator('xpath=ancestor::p[1]').innerText()), 'y lo dice al lado');
  const otra = await entrar('Participante', 'Votación', { width: 390, height: 800 });
  await otra.goto(copiado); await otra.locator('article.manual h1').waitFor(); await asentado(otra, 900);
  ok(await otra.evaluate(() => document.activeElement?.textContent?.trim()) === '11. El derecho al olvido', 'y abierto, lleva a ella');
  await otra.close();
  await page.close();
}

console.log('\n— El botón del calendario se llama en los manuales como en la pantalla —');
{
  const plantilla = readFileSync(join(AQUI, '..', 'src', 'components', 'ui', 'calendario-del-comicio.component.ts'), 'utf8');
  const rotulo = plantilla.match(/\/>([^<]+)\n\s*<\/button>/)?.[1]?.trim();
  ok(rotulo === 'Añadir a mi calendario', `el botón dice «${rotulo}»`);
  for (const f of ['participante.md', 'gestor.md', 'anfitrion.md'])
    ok(seguido(f).includes(`«${rotulo}»`), `y el manual ${f} lo nombra igual`);
}

console.log('\n— «/» lleva al buscador del manual —');
{
  const page = await enElManual('participante', { width: 1200, height: 900 });
  const campo = page.locator('#buscar-en-manual');
  ok(await campo.getAttribute('aria-keyshortcuts') === '/', 'el campo anuncia su atajo');
  ok(await page.locator('[data-buscar-manual] kbd.atajo').isVisible(), 'y lo pinta a su lado, donde hay ratón');
  await page.mouse.wheel(0, 4000); await desplazamientoAcabado(page);
  await page.keyboard.press('/');
  const enFoco = () => page.evaluate(() => document.activeElement?.id ?? '');
  ok(await enFoco() === 'buscar-en-manual', 'desde lejos, «/» pone el foco en el buscador');
  ok(await campo.inputValue() === '', 'sin escribir la barra en él');
  ok(!await page.locator('[data-buscar-manual] kbd.atajo').isVisible(), 'y el atajo se aparta mientras se escribe');
  await page.keyboard.type('olvido/huella');
  ok(await campo.inputValue() === 'olvido/huella', 'dentro del campo, la barra es una barra');
  await page.close();
  // Un teléfono de verdad (táctil y sin ratón), para que `(hover: none)` sea
  // cierto: con solo su tamaño, el ratón seguiría ahí.
  const tactil = await ir('Participante', 'Votación', null, { viewport: { width: 390, height: 800 }, tactil: true, etiqueta: 'táctil' });
  await abrirManual(tactil, 'participante');
  ok(!await tactil.locator('[data-buscar-manual] kbd.atajo').isVisible(), 'en un teléfono no se pinta un atajo que no hay cómo pulsar');
  await tactil.close();
}

// La entrada de cada manual, del título a la primera sección, define el puesto:
// lo que se marca en ella también se encuentra, aquí y desde los demás.
console.log('\n— La entrada de un manual también se busca —');
{
  const page = await entrar('Gestor', 'Votación', { width: 1400, height: 1000 });
  await page.goto(URL + '/#/manual/gestor?buscar=algoritmo');
  await page.locator('[data-busqueda]').waitFor(); await asentado(page, 600);
  const aviso = (await page.locator('[data-busqueda]').innerText()).replace(/\s+/g, ' ');
  const boton = page.locator('[data-busqueda] [data-seccion="entrada"]');
  ok(/sale en una sección de este manual/.test(aviso) && await boton.count() === 1 && (await boton.innerText()).trim() === 'Manual del Gestor',
     `«algoritmo», en su entrada, se encuentra: «${aviso.slice(0, 90)}»`);
  await page.goto(URL + '/#/manual/indice?buscar=soberanas');
  const otros = page.locator('[data-busqueda] [data-otros-manuales]');
  await otros.waitFor({ timeout: 10_000 }).catch(() => {});
  const frase = await otros.innerText().catch(() => '');
  ok(/Manual del Propietario/.test(frase), `y desde el índice, también en la de los demás: «${frase}»`);
  await page.close();
}

// Lo que se busca es el texto de cada sección: ni el lateral, que las nombra
// todas, ni los botones de su pie («Copiar el enlace», «Volver al índice»).
// Una búsqueda va a la primera sección encontrada, salvo si la dirección pide
// otra; desde el buscador, siempre. Y una búsqueda marca lo mismo sola que
// tras otra que partía sus palabras («vid», en «olvido»).
console.log('\n— La búsqueda cuenta el texto de las secciones, y va adonde se pide —');
{
  const page = await entrar('Participante', 'Votación', { width: 1400, height: 900 });
  const buscar = async (palabra) => {
    await page.goto(URL + '/#/manual/participante?buscar=' + palabra);
    await page.waitForFunction((p) => document.querySelector('[data-busqueda]')?.textContent.includes(`«${p}»`), palabra);
    await desplazamientoAcabado(page);
    const aviso = page.locator('[data-busqueda]');
    return { frase: (await aviso.innerText()).replace(/\s+/g, ' '),
             secciones: await aviso.locator('[data-seccion]').evaluateAll((bs) => bs.map((b) => b.dataset.seccion)) };
  };
  const votar = await buscar('votar');
  ok(votar.secciones.length > 0 && !votar.secciones.includes('entrada'),
     `«votar» sale en ${votar.secciones.length} secciones, y la entrada no es una: el lateral, que nombra «5. Votar», no cuenta`);
  // Una palabra del pie sale solo en las secciones que la escriben en su
  // texto, sin tildes ni mayúsculas («índice», en la de los votos), y no en
  // todas: el pie no cuenta.
  const plano = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const secciones = lee('participante.md').split(/^## /m).slice(1);
  for (const palabra of ['copiar', 'indice']) {
    const r = await buscar(palabra);
    const debidas = secciones.filter((t) => plano(t).includes(palabra)).length;
    ok(debidas < secciones.length && r.secciones.length === debidas
       && (debidas > 0 || r.frase.includes(`«${palabra}» no sale en este manual`)),
       `  ni los botones del pie de cada sección: «${palabra}» sale en ${r.secciones.length} de las ${secciones.length}, las que lo escriben (${debidas}): «${r.frase.slice(0, 60)}»`);
  }
  // En la página del manual no hay acto: ningún primario a la vista, tampoco
  // «Buscar».
  const primarios = await page.evaluate(() => [...document.querySelectorAll('.boton-primario')]
    .filter((e) => e.checkVisibility() && e.getBoundingClientRect().width > 2 && e.getBoundingClientRect().height > 2)
    .map((e) => e.textContent.trim()));
  ok(primarios.length === 0 && /boton-secundario/.test(await page.locator('[data-buscar-manual] button[type=submit]').getAttribute('class')),
     `sin acto en la página, ningún botón primario a la vista, y «Buscar» es secundario${primarios.length ? ': ' + primarios.join(', ') : ''}`);

  // Llegando al manual desde otra pantalla.
  await page.goto(URL + '/#/panel'); await quieto(page);
  await page.goto(URL + '/#/manual/participante?buscar=huella&seccion=el-derecho-al-olvido');
  await page.locator('[data-busqueda]').waitFor(); await asentado(page, 1200);
  const pedida = await page.evaluate(() => document.activeElement?.textContent?.trim());
  ok(pedida === '11. El derecho al olvido',
     `con «?buscar=huella&seccion=el-derecho-al-olvido», el foco va a la sección pedida, no a la primera encontrada: «${pedida}»`);
  await page.close();

  const telefono = await enElManual('participante', { width: 390, height: 800 });
  await telefono.getByRole('navigation', { name: 'En este manual' }).getByRole('button', { name: '11. El derecho al olvido', exact: true }).click();
  await desplazamientoAcabado(telefono);
  const campo = telefono.getByRole('searchbox', { name: 'Buscar en este manual' });
  await campo.fill('huella'); await campo.press('Enter'); await asentado(telefono, 900);
  const primera = (await telefono.locator('[data-busqueda] [data-seccion]').first().innerText()).trim();
  const desdeElCampo = await telefono.evaluate(() => document.activeElement?.textContent?.trim());
  ok(desdeElCampo === primera && primera !== '11. El derecho al olvido',
     `desde el buscador, tras ir a la sección 11, va siempre a la primera encontrada: «${desdeElCampo}»`);
  const marcas = async (palabra) => {
    await campo.fill(palabra); await campo.press('Enter'); await asentado(telefono, 700);
    return telefono.locator('article.manual mark.marca-busqueda').count();
  };
  const sola = await marcas('olvido');
  await marcas('vid');
  const trasVid = await marcas('olvido');
  ok(sola > 0 && trasVid === sola, `buscada tras «vid», que la partía, «olvido» se marca ${trasVid} veces, como sola (${sola})`);
  await telefono.close();
}

// Las remisiones del texto saltan con el clic simple: con Mayúsculas o Alt, el
// navegador hace lo suyo (otra ventana, la descarga), y el manual no lo
// cancela. Aquí lo cancela la comprobación, después, para no abrir nada.
console.log('\n— Las remisiones con Mayúsculas o Alt son del navegador —');
{
  const page = await enElManual('participante', { width: 1400, height: 900 });
  await page.evaluate(() => addEventListener('click', (e) => { window.__cancelado = e.defaultPrevented; e.preventDefault(); }));
  const remision = page.locator('article.manual a[href*="?seccion="]', { hasText: 'sección 11' });
  for (const tecla of ['Shift', 'Alt']) {
    await page.evaluate(() => { window.__cancelado = null; });
    await remision.click({ modifiers: [tecla] }); await ventana(page, 300, 'con Mayúsculas o Alt, el manual no salta');
    const r = await page.evaluate(() => ({ cancelado: window.__cancelado, hash: location.hash }));
    ok(r.cancelado === false && r.hash === '#/manual/participante',
       `con ${tecla === 'Shift' ? 'Mayúsculas' : 'Alt'}, el manual no cancela el clic ni salta (${r.hash})`);
  }

  // Con «atrás» entre dos `?seccion=`, la raíz devuelve la página a donde se
  // estaba: el manual no salta otra vez a la sección de la dirección.
  console.log('\n— «Atrás» entre dos secciones devuelve a donde se estaba —');
  const malas = [];
  for (let vuelta = 0; vuelta < 3; vuelta++) {
    await page.goto(URL + '/#/manual/participante?seccion=votar');
    await page.locator('article.manual h1').waitFor(); await asentado(page, 900);
    await page.mouse.move(700, 500); await page.mouse.wheel(0, 1500); await desplazamientoAcabado(page);
    const dejado = await page.evaluate(() => Math.round(scrollY));
    await page.goto(URL + '/#/manual/participante?seccion=el-derecho-al-olvido'); await hasta(page, () => document.activeElement?.textContent?.trim() === '11. El derecho al olvido'); await desplazamientoAcabado(page);
    await page.goBack(); await ventana(page, 900, 'al volver, el manual no salta otra vez a la sección de la dirección');
    const vuelto = await page.evaluate(() => Math.round(scrollY));
    if (Math.abs(vuelto - dejado) > 2) malas.push(`${dejado} → ${vuelto}`);
    await page.goto(URL + '/#/panel'); await quieto(page);
  }
  ok(malas.length === 0, 'de «?seccion=votar», 1500 px más abajo, a otra sección y «atrás»: las tres veces, donde se estaba'
     + (malas.length ? `; no: ${malas.join(', ')}` : ''));
  await page.close();
}

// Y al volver atrás a un manual que no existe, a la altura en que se dejó: su
// título es el oculto, que se queda arriba, y el foco puesto en él quedaría
// fuera de la vista (a 320 × 256, dejado al pie). Va a lo primero que se vea,
// o, sin nada a la vista, se trae el título.
console.log('\n— Al volver atrás a un manual que no existe, el foco no se queda fuera de la vista —');
{
  const page = await entrar('Gestor', 'Clasificación', { width: 320, height: 256 });
  await page.goto(URL + '/#/manual/inventado');
  await page.getByText('No hay ningún manual en la dirección', { exact: false }).waitFor(); await quieto(page);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await dosFotogramas(page);
  const dejado = await page.evaluate(() => ({ y: Math.round(scrollY), titulo: Math.round(document.querySelector('main h1').getBoundingClientRect().bottom) }));
  await page.goto(URL + '/#/ayuda'); await quieto(page);
  await page.goBack(); await quieto(page);
  // Hasta que el foco deje el cuerpo y se vea: es lo que se afirma, y llega tras
  // devolver la página a su altura, que la firma de la pantalla no ve.
  await hasta(page, () => { const e = document.activeElement, r = e.getBoundingClientRect(); return e !== document.body && r.bottom > 0 && r.top < innerHeight; });
  const foco = await page.evaluate(() => {
    const e = document.activeElement, r = e.getBoundingClientRect();
    return { nombre: `${e.tagName.toLowerCase()} «${(e.getAttribute('aria-label') || e.textContent).trim().replace(/\s+/g, ' ').slice(0, 30)}»`,
             cuerpo: e === document.body, seVe: r.bottom > 0 && r.top < innerHeight, donde: location.hash, y: Math.round(scrollY) };
  });
  ok(dejado.y > 0 && dejado.titulo < 0 && foco.donde === '#/manual/inventado' && !foco.cuerpo && foco.seVe,
     `dejado a ${dejado.y} px, con el título fuera de la vista, y de vuelta en ${foco.donde}: el foco va a ${foco.nombre}, a la vista (a ${foco.y} px de bajada)`);
  await page.close();
}

// Desde 1024 px el lateral ocupa la primera columna entera, y la sección en
// lectura lleva `aria-current` en su entrada: la última cuyo encabezado pasó un
// cuarto de pantalla bajo la barra, o la última al final. Si la caja del
// lateral no cabe, se mueve sola solo al cambiar de sección.
console.log('\n— El lateral del manual: su columna, su entrada en curso y su caja —');
{
  const page = await enElManual('participante', { width: 1400, height: 900 });
  const hueco = await page.evaluate(() => {
    const h2 = document.querySelector('article.manual > h2');
    let antes = h2.previousElementSibling;
    while (antes?.matches('.lateral-manual')) antes = antes.previousElementSibling;
    return Math.round(h2.getBoundingClientRect().top - antes.getBoundingClientRect().bottom);
  });
  ok(hueco >= 0 && hueco < 100, `a 1400 px, la primera sección sigue a su filete (${hueco} px): el lateral no ensancha una fila del texto`);
  const marcada = () => page.evaluate(() => document.querySelector('nav.indice-manual [aria-current="location"]')?.textContent.trim() ?? null);
  const entradas = await page.locator('nav.indice-manual [data-seccion]').allInnerTexts();
  const votar = entradas.findIndex((t) => /^5\. /.test(t));
  await page.evaluate(() => {
    const barra = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    const h2 = document.getElementById('votar');
    scrollTo(0, scrollY + h2.getBoundingClientRect().top - (barra + (innerHeight - barra) * 0.4));
  });
  await dosFotogramas(page);
  ok(votar > 0 && await marcada() === entradas[votar - 1].trim(),
     `con «${entradas[votar]?.trim()}» al 40 % de la pantalla, bajo la línea, se lee aún «${await marcada()}»`);
  await alAncho(page, 1400, 1800);
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await dosFotogramas(page);
  ok(await marcada() === entradas.at(-1).trim(), `al final, con una ventana alta, se lee la última: «${await marcada()}»`);

  await alAncho(page, 1100, 500);
  const ultima = entradas.at(-1).trim();
  await page.getByRole('button', { name: `Volver al índice desde «${ultima}»` }).click(); await desplazamientoAcabado(page);
  const v = await page.evaluate(() => {
    const e = document.activeElement, r = e.getBoundingClientRect(), c = e.closest('.lateral-manual')?.getBoundingClientRect();
    return { texto: e.textContent.trim(), arriba: Math.round(r.top), abajo: Math.round(r.bottom),
             caja: c ? [Math.round(c.top), Math.round(c.bottom)] : null, alto: innerHeight };
  });
  ok(v.texto === ultima && !!v.caja && v.arriba >= v.caja[0] && v.abajo <= v.caja[1] && v.arriba >= 0 && v.abajo <= v.alto,
     `a 1100 × 500, «Volver al índice» deja el foco en «${v.texto}» a la vista, dentro de su caja (${v.arriba}–${v.abajo} px; la caja, ${v.caja?.join('–')})`);
  // A media sección, la caja subida a mano del todo se queda donde se dejó al
  // mover la página dentro de la misma sección.
  const id = await page.evaluate(() => {
    const h2s = [...document.querySelectorAll('article.manual > h2')];
    const h2 = h2s[h2s.length - 4];
    const barra = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    scrollTo(0, scrollY + h2.getBoundingClientRect().top - barra - 10);
    return h2.id;
  });
  await dosFotogramas(page);
  const caja = page.locator('.lateral-manual');
  await caja.evaluate((c) => { c.scrollTop = 0; });
  await dosFotogramas(page);
  await page.evaluate(() => scrollBy(0, 30));
  await ventana(page, 300, 'que, sin cambiar de sección, la caja del lateral no se mueva sola');
  const quieta = await caja.evaluate((c) => ({ arriba: c.scrollTop, cabe: c.scrollHeight <= c.clientHeight }));
  ok(!quieta.cabe && quieta.arriba === 0 && await marcada() === await page.evaluate((i) => document.getElementById(i).textContent.trim(), id),
     `y con la caja subida a mano, mover la página 30 px dentro de la misma sección no la mueve (queda en ${quieta.arriba} px)`);
  await page.close();
}

// Cómo se ve el manual (styles.css):
//   - una sola raya entre secciones donde el texto ya trae un `hr`;
//   - al saltar a una sección, aire bajo lo clavado;
//   - la vuelta al índice, a la derecha;
//   - el bloque preformateado, entre dos filetes de pelo, y el código del
//     texto, sin casilla;
//   - la tecla de buscar, fuera mientras el campo tiene texto.
// Y la lista de atajos, a 320 px, con la tecla encima.
console.log('\n— El manual: una raya por sección, aire al saltar, la vuelta a la derecha, el código sin casilla y la tecla que se aparta —');
{
  const page = await enElManual('participante');
  // Las que no la traen llevan la suya: se mira arriba, en el índice.
  const rayas = await page.locator('article.manual > hr + h2').evaluateAll((hs) => hs.map((h) => {
    const s = getComputedStyle(h);
    return s.borderTopStyle !== 'none' && parseFloat(s.borderTopWidth) > 0;
  }));
  ok(rayas.length > 0 && !rayas.some(Boolean),
     `en el manual del Participante, las ${rayas.length} secciones que siguen a una raya del texto no dibujan otra`);

  // Al saltar, la sección se detiene 16 px bajo lo clavado, desde el índice y
  // desde la dirección.
  const aire = (p) => p.evaluate(() => {
    const pad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    return Math.round(document.getElementById('votar').getBoundingClientRect().top - pad);
  });
  await page.locator('nav.indice-manual [data-seccion]').filter({ hasText: /^\s*5\./ }).first().click(); await desplazamientoAcabado(page);
  const desdeElIndice = await aire(page);
  const otra = await enElManual('participante?seccion=votar'); await asentado(otra, 900);
  const desdeLaDireccion = await aire(otra);
  await otra.close();
  ok([desdeElIndice, desdeLaDireccion].every((a) => a >= 12 && a <= 24),
     `«5. Votar» se detiene con aire bajo lo clavado: ${desdeElIndice} px desde el índice y ${desdeLaDireccion} desde «?seccion=votar»`);

  // La vuelta al índice, a la derecha de su renglón, en el escritorio y en el
  // teléfono.
  const vuelta = () => page.locator('article.manual .al-indice').first().evaluate((v) => {
    const r = document.createRange(); r.selectNodeContents(v);
    const t = r.getBoundingClientRect(), c = v.getBoundingClientRect();
    return { izquierda: Math.round(t.left - c.left), derecha: Math.round(c.right - t.right) };
  });
  const ancha = await vuelta();
  await page.setViewportSize({ width: 390, height: 800 }); await asentado(page, 400);
  const estrecha = await vuelta();
  ok([ancha, estrecha].every((v) => v.derecha <= 2 && v.izquierda > 20),
     `la vuelta al índice va a la derecha: a 1400 px, a ${ancha.derecha} px del borde (${ancha.izquierda} a su izquierda); a 390, a ${estrecha.derecha} (${estrecha.izquierda})`);

  // Con texto en el campo, la tecla «/» no se pinta, también cuando el foco
  // ya saltó a la sección.
  await page.setViewportSize({ width: 1400, height: 1200 }); await asentado(page, 300);
  const campo = page.getByRole('searchbox', { name: 'Buscar en este manual' });
  await campo.fill('huella'); await campo.press('Enter'); await asentado(page, 900);
  const tecla = await page.evaluate(() => ({ foco: document.activeElement?.tagName,
    vista: !!document.querySelector('[data-buscar-manual] kbd.atajo')?.checkVisibility() }));
  ok(tecla.foco === 'H2' && !tecla.vista, `buscada «huella», con el foco ya en la sección (${tecla.foco}), la tecla «/» sigue fuera del campo`);
  await page.close();

  // El bloque preformateado (la fórmula del precio), en los dos temas: sobre la
  // página, entre dos filetes de pelo y a ras del texto, como la fórmula de la
  // portada. Y el código del texto, en la letra del sello y sin casilla, como
  // en el resto de la aplicación.
  for (const tema of ['light', 'dark']) {
    const dueno = await entrar('Propietario', null);
    await dueno.emulateMedia({ colorScheme: tema });
    await abrirManual(dueno, 'propietario');
    const m = await dueno.evaluate((colores) => {
      const { rgb, token } = (0, eval)(colores)();
      const pre = document.querySelector('article.manual pre'), st = getComputedStyle(pre);
      const sello = document.createElement('span'); sello.className = 'sello'; document.body.append(sello);
      const letra = getComputedStyle(sello).fontFamily; sello.remove();
      const codigos = [...document.querySelectorAll('article.manual :not(pre) > code')].map((c) => getComputedStyle(c));
      return { pelo: token('--color-borde'), pagina: rgb(getComputedStyle(document.body).backgroundColor), fondo: rgb(st.backgroundColor),
               arriba: `${parseFloat(st.borderTopWidth)} px de ${rgb(st.borderTopColor)}`, abajo: `${parseFloat(st.borderBottomWidth)} px de ${rgb(st.borderBottomColor)}`,
               lados: [st.borderLeftWidth, st.borderRightWidth, st.paddingLeft, st.paddingRight, st.borderTopLeftRadius].map(parseFloat),
               aRas: Math.abs(pre.getBoundingClientRect().left - pre.previousElementSibling.getBoundingClientRect().left) < 0.5,
               codigos: codigos.length,
               sinCasilla: codigos.filter((c) => rgb(c.backgroundColor).endsWith(',0') && [c.paddingLeft, c.paddingRight, c.borderTopLeftRadius, c.borderLeftWidth].every((x) => parseFloat(x) === 0) && c.fontFamily === letra).length };
    }, COLORES);
    ok(m.fondo.endsWith(',0') && m.arriba === `1 px de ${m.pelo}` && m.abajo === `1 px de ${m.pelo}` && m.lados.every((x) => x === 0) && m.aRas,
       `en ${tema === 'dark' ? 'la tinta' : 'el papel'}, la fórmula del manual del Propietario va sobre la página (${m.pagina}), entre dos filetes de pelo (arriba ${m.arriba}; abajo ${m.abajo}) y a ras del texto, sin fondo, lados ni esquinas`);
    // Tantos como el documento escribe entre comillas invertidas fuera de sus
    // bloques.
    const esperados = lee('propietario.md').split('```').filter((_, i) => i % 2 === 0).join('').match(/`[^`\n]+`/g)?.length ?? 0;
    ok(esperados > 0 && m.codigos === esperados && m.sinCasilla === m.codigos,
       `  y el código del texto, en la letra del sello y sin casilla: ${m.sinCasilla} de ${m.codigos} (el documento escribe ${esperados})`);
    await dueno.close();
  }

  // La lista de atajos, a 320 px: cada tecla encima de lo que hace.
  const estrecho = await entrar('Participante', 'Votación', { width: 320, height: 640 });
  await estrecho.locator('footer [data-ver-atajos]').click(); await asentado(estrecho, 400);
  const lista = await estrecho.locator('dialog[data-atajos] .atajos-lista').evaluate((l) => {
    const dts = [...l.querySelectorAll('dt')];
    return { pares: dts.length, encima: dts.every((dt) => { const dd = dt.nextElementSibling;
      return dd && dd.getBoundingClientRect().top >= dt.getBoundingClientRect().bottom - 1; }),
      ancho: Math.round(l.querySelector('dd').getBoundingClientRect().width), lista: Math.round(l.getBoundingClientRect().width) };
  });
  ok(lista.pares >= 3 && lista.encima && lista.ancho >= lista.lista - 1,
     `a 320 × 640, en la lista de atajos, cada una de las ${lista.pares} teclas va encima de lo que hace, que toma los ${lista.ancho} de sus ${lista.lista} px`);
  await estrecho.close();
}

await fin();
