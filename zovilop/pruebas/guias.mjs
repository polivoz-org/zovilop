// Las cinco guías contestan cada pregunta de entrada, como el Apéndice I del
// diseño, y cada pregunta se entiende sola.
//
// Allí, las cinco respuestas, de tres a cinco líneas, dan un veredicto («Sí.»,
// «No.» o «Globalmente, sí.») antes de razonar. Así se sabe la respuesta desde
// el principio. Las preguntas recogen además una palabra de la respuesta
// anterior («¿Conservador?»), y las de aquí no, porque se leen con las
// respuestas plegadas y desde el buscador, sin la anterior a la vista.
import { abrirNavegador, quieto, asentado, comp, llano, svc } from './comun.mjs';
import { ROLES } from '../src/services/tipos.ts';

const { ok, ir, fin } = await abrirNavegador({ width: 1400, height: 1300 });

// Cada rol entra en la casa que está votando; los del servicio, sin casa.
const comoRol = (rol, fase = 'Votación') => ir(rol, fase, '/#/ayuda', { etiqueta: rol });

// Las preguntas frecuentes, por su botón: las de lo que le falta a la DEMO,
// al lado, no se buscan ni se cuentan con ellas.
const PREGUNTAS_DE_LA_AYUDA = 'app-ayuda section[aria-labelledby="preguntas-frecuentes"] button[aria-expanded]';

// La altura de cada respuesta en líneas, que es lo que se ve: según dónde
// caigan los espacios, 240 y 300 caracteres pueden pintar tres líneas.
const medir = async (page) => {
  const medidas = [];
  for (const boton of await page.locator(PREGUNTAS_DE_LA_AYUDA).all()) {
    await boton.click(); await asentado(page, 90);
    medidas.push(await page.evaluate(() => {
      const el = document.querySelector('main [data-respuesta]');
      const cs = getComputedStyle(el);
      return { lineas: Math.round((el.getBoundingClientRect().height - parseFloat(cs.paddingBottom || 0)) / parseFloat(cs.lineHeight)),
               q: el.parentElement.querySelector('button span').innerText };
    }));
    await boton.click(); await asentado(page, 50);
  }
  return medidas;
};

// Lo que lee cada rol en su ayuda, de una vez: las guías, los bloques de la
// suya, lo que miden sus respuestas y lo que dice su buscador.
let guias;
const leido = {};
for (const rol of ROLES) {
  const page = await comoRol(rol);
  guias ??= await comp(page, (c) => JSON.parse(JSON.stringify(c.guias)), 'app-ayuda');
  const campo = page.getByLabel('Buscar en las preguntas');
  const d = leido[rol] = {
    bloques: await comp(page, (c) => c.grupos().map(x => ({ t: x.titulo, n: x.faqs.length })), 'app-ayuda'),
    texto: (await page.locator('main').innerText()).replace(/\s+/g, ' '),
    recurso: (await page.locator('app-ayuda #recurso').innerText()).trim(),
    // El ejemplo va bajo el campo, en su nota, y no como texto de muestra, que
    // se iría al escribir.
    pista: (await page.locator('#buscar-preguntas-nota').innerText()).trim(),
    muestra: await campo.getAttribute('placeholder'), describe: (await campo.getAttribute('aria-describedby') ?? '').split(' '),
    medidas: await medir(page), encuentra: {}
  };
  d.palabras = (d.pista.match(/^Busca una palabra, como (.+)\.$/)?.[1] ?? '').split(/,\s*|\s+[ou]\s+/).filter(Boolean);
  for (const palabra of [...d.palabras, 'zzzz']) {
    await campo.fill(palabra); await quieto(page);
    d.encuentra[palabra] = await page.locator(PREGUNTAS_DE_LA_AYUDA).count();
  }
  d.sinNada = await page.locator('#buscar-preguntas-resultado').innerText();
  await page.close();
}

console.log('\n— Quince por rol, en tres bloques de cinco —');
{
  ok(ROLES.every(r => guias[r]?.length === 15),
     'las cinco guías tienen exactamente 15 preguntas: ' + ROLES.map(r => guias[r]?.length).join(', '));
  for (const rol of ROLES) {
    const g = leido[rol].bloques;
    ok(g.length === 3 && g.every(x => x.n === 5),
       `${rol}: ${g.map(x => `${x.t} (${x.n})`).join(' · ')}`);
  }
  const titulos = new Set(ROLES.flatMap(r => leido[r].bloques.map(x => x.t)));
  ok(titulos.size === 3, `y tres títulos en total, no quince: ${[...titulos].join(' · ')}`);
}

console.log('\n— Ninguna pregunta se repite entre los cinco roles —');
{
  const todas = ROLES.flatMap(r => guias[r].map(f => f.q));
  const unicas = new Set(todas);
  const repes = todas.filter((q, i) => todas.indexOf(q) !== i);
  ok(unicas.size === 75, `${unicas.size} preguntas distintas de ${todas.length}${repes.length ? ' — repetidas: ' + [...new Set(repes)].join(' | ') : ''}`);
  const respuestas = ROLES.flatMap(r => guias[r].map(f => f.a));
  ok(new Set(respuestas).size === 75, 'y 75 respuestas distintas: ninguna se ha copiado de una guía a otra');
}

console.log('\n— Las preguntas caben en una línea y se parecen entre sí —');
{
  const largos = ROLES.flatMap(r => guias[r].map(f => f.q.length));
  const min = Math.min(...largos), max = Math.max(...largos);
  const media = Math.round(largos.reduce((a, x) => a + x, 0) / largos.length);
  ok(max <= 92, `la más larga mide ${max} caracteres (cabe en una línea)`);
  ok(min >= 28, `la más corta, ${min}: ninguna se queda en un telegrama`);
  ok(max - min <= 64, `de ${min} a ${max}, con media de ${media}: extensión pareja`);
  const sinInterrogar = ROLES.flatMap(r => guias[r].filter(f => !f.q.startsWith('¿') || !f.q.endsWith('?')));
  ok(sinInterrogar.length === 0, 'y todas son preguntas de verdad, abiertas y cerradas con su signo');
}

console.log('\n— Las respuestas ocupan de tres a cinco líneas, medidas —');
{
  const reparto = (medidas) => Object.entries(Object.groupBy(medidas, m => m.lineas)).map(([l, ms]) => `${ms.length} de ${l} líneas`).join(', ');
  const fuera = (medidas) => medidas.filter(m => m.lineas < 3 || m.lineas > 5).map(m => `${m.q} (${m.lineas})`);
  const todas = ROLES.flatMap(r => leido[r].medidas);
  ok(todas.length === 75, `medidas las 75 respuestas: ${reparto(todas)}`);
  ok(fuera(todas).length === 0, 'ninguna baja de tres líneas ni pasa de cinco' + (fuera(todas).length ? ': ' + fuera(todas).slice(0, 5).join(' | ') : ''));

  // La guía del Participante cuenta con las cifras del comicio, que antes de
  // congelarse la lista ceden a la regla y a un ejemplo: otro texto, que
  // también se mide.
  const page = await comoRol('Participante', 'Registro');
  const antes = await medir(page);
  ok(antes.length === 15 && fuera(antes).length === 0,
     `y las 15 del Participante en el Registro, antes de la lista, también: ${reparto(antes)}` + (fuera(antes).length ? ' — fuera: ' + fuera(antes).join(' | ') : ''));
  // Al congelarse la lista cambian esas respuestas, y la que se está leyendo
  // sigue abierta: solo la búsqueda abre y pliega.
  const primera = page.locator(PREGUNTAS_DE_LA_AYUDA).first();
  await primera.click();
  const fase = await svc(page, (s) => { while (!s.listaCongelada()) s.viajarDias(s.diasDeFase()); return s.fase(); });
  await quieto(page);
  ok(fase === 'Votación' && await primera.getAttribute('aria-expanded') === 'true', `llevado el día a la ${fase}, la pregunta abierta sigue abierta`);
  await page.close();
}

console.log('\n— Toda respuesta abre con su veredicto —');
{
  // Como en el Apéndice I: «Sí.», «No.», «Globalmente, sí.». Primero se contesta,
  // después se razona. El veredicto es lo anterior al primer punto, coma o dos
  // puntos.
  const malas = [];
  for (const rol of ROLES) {
    for (const f of guias[rol]) {
      const cabeza = f.a.split(/[.:,]/)[0];
      if (cabeza.length > 34 || cabeza.split(' ').length > 6) malas.push(`${rol}: «${cabeza}…»`);
    }
  }
  ok(malas.length === 0, 'las 75 empiezan por una sentencia breve antes de explicarse' + (malas.length ? ': ' + malas.slice(0, 4).join(' | ') : ''));
  // En JavaScript \b se define sobre ASCII: /^Sí\b/ no casa con «Sí, mientras…»,
  // porque entre la «í» y la coma no hay frontera de palabra.
  const tajantes = ROLES.flatMap(r => guias[r].filter(f => /^(Sí|No|Ninguno|Ninguna|Nadie|Una|Uno|Dos|Nunca|Solo)(?=[\s.,:;!?]|$)/i.test(f.a))).length;
  ok(tajantes >= 40, `${tajantes} de 75 abren con un monosílabo o un numeral rotundo, como en el Apéndice I`);
}

console.log('\n— A pregunta cerrada, veredicto cerrado —');
{
  // No todas las preguntas son de sí o no («¿cómo?» o «¿qué?» se contestan con un
  // sintagma: «Una.», «Lo público.»), pero la respuesta a la que lo es no
  // empieza con un rodeo como «Al azar…» o «Hasta que cierre…». El verbo acaba
  // ante un blanco, y no en \b, que tras la «á» de «Está» no ve frontera.
  const VERBO = /^¿(Puedo|Puede|Pueden|Tengo|Necesito|Pertenezco|Participo|Veo|Decreto|Cotejo|Distingo|Basta|Queda|Hay|Es|Está|Pesa|Se sabe|Se sabrá|Se publica|Se emiten|Salen|Abarcan)(?=\s)/i;
  const CERRADO = /^(Sí|No|Ninguno|Ninguna|Nadie|Nunca|En ninguno|Solo|Todo|De todo|Puedes)(?=[\s.,:;!?]|$)/i;
  const cerradas = [], malas = [];
  for (const rol of ROLES) {
    for (const f of guias[rol]) {
      if (!VERBO.test(f.q)) continue;
      cerradas.push(f.q);
      if (!CERRADO.test(f.a)) malas.push(`${rol}: «${f.a.split(/[.:,]/)[0]}…» ← ${f.q}`);
    }
  }
  ok(cerradas.length >= 30, `${cerradas.length} de las 75 admiten un sí o un no`);
  ok(malas.length === 0, 'y todas lo dan de entrada' + (malas.length ? ': ' + malas.join(' | ') : ''));
}

console.log('\n— Cada pregunta se entiende sola —');
{
  // La pregunta que recoge la respuesta anterior, con una palabra suelta, como
  // el «¿Conservador?» del Apéndice, con un «¿Y…» o con un «ese», pide haberla
  // leído, y aquí está plegada, y en una búsqueda ni sale. También la respuesta
  // que empieza por «Tampoco» o «También». «¿Y si…?» sí se entiende sola.
  const cuelga = (f) => /^¿[^¿?]+\? ¿|^¿Y (?!si[ ,])|\b(?:es[aeo]s?|aquel(?:l[ao]s?)?)\b/i.test(f.q) || /^(?:Tampoco|También)(?=[ ,.])/.test(f.a);
  const todas = ROLES.flatMap((r) => guias[r].map((f) => ({ r, ...f }))), colgadas = todas.filter(cuelga).map((f) => `${f.r}: ${f.q}`);
  ok(colgadas.length === 0, `ninguna de las ${todas.length} pide haber leído la anterior${colgadas.length ? ': ' + colgadas.join(' | ') : ''}`);
  ok(['¿Conservador? ¿Y eso?', '¿Y cuántas puedo firmar?', '¿Estoy en ese censo?'].every((q) => cuelga({ q, a: 'No.' })) && !cuelga({ q: '¿Y si lo pierdo?', a: 'Pides otro.' }),
     '  y el detector ve la palabra suelta, el «¿Y…» y el «ese», y deja pasar «¿Y si…?»');
}

console.log('\n— Se leen de corrido sin sonar a letanía —');
{
  // El bloque de los límites tira a la negación (casi todo «¿puedo…?» con «No»):
  // ninguna guía abre tres respuestas seguidas con la misma palabra.
  const rachas = [];
  for (const rol of ROLES) {
    const cab = guias[rol].map(f => f.a.split(/[.:,]/)[0].split(' ')[0].toLowerCase());
    for (let i = 2; i < cab.length; i++)
      if (cab[i] === cab[i - 1] && cab[i] === cab[i - 2])
        rachas.push(`${rol} ${i - 1}-${i + 1}: «${cab[i]}» tres veces`);
  }
  ok(rachas.length === 0, 'ninguna guía encadena tres aperturas iguales' + (rachas.length ? ': ' + rachas.join(' | ') : ''));

  // El peso de las rotundas, repartido: una guía toda de noes y otra sin ninguno
  // serían dos productos distintos.
  const ROT = /^(Sí|No|Ninguno|Ninguna|Nadie|Nunca|En ninguno|Solo|Todo|De todo|Puedes|Una|Uno|Dos)(?=[\s.,:;!?]|$)/i;
  const porRol = ROLES.map(r => guias[r].filter(f => ROT.test(f.a)).length);
  ok(Math.max(...porRol) - Math.min(...porRol) <= 4,
     `aperturas rotundas por guía: ${ROLES.map((r, i) => `${r} ${porRol[i]}`).join(', ')}`);
}

console.log('\n— Y no acaban todas en máxima —');
{
  // La máxima se reconoce por su forma, no por lo corta: una antítesis breve,
  // como «no X, sino Y», «X o no es» o «no es lo mismo que». No más de tres por
  // guía.
  const ultima = (a) => { const f = a.trim().split(/(?<=[.;])\s+/); return f[f.length - 1]; };
  const ANTITESIS = /(,\s*no\b|\bo no es\b|no es lo mismo|\bsino\b|:\s*se\b)/i;
  const cnt = {};
  for (const rol of ROLES) cnt[rol] = guias[rol].filter(f => ANTITESIS.test(ultima(f.a))).length;
  const total = Object.values(cnt).reduce((a, x) => a + x, 0);
  ok(Object.values(cnt).every(n => n <= 3),
     `cierres en antítesis: ${total} en las 75 — ${ROLES.map(r => `${r} ${cnt[r]}`).join(', ')}`);
}

console.log('\n— Ninguna guía repite a otra con otras palabras —');
{
  // Dos guías que cuentan lo mismo con otras frases comparten muchas palabras
  // largas.
  const distintivas = (t) => new Set((t.toLowerCase().match(/[a-záéíóúñü]+/g) || []).filter(w => w.length >= 7));
  const preguntas = [];
  for (const r of ROLES) guias[r].forEach(f => preguntas.push({ r, q: f.q, s: distintivas(f.q + ' ' + f.a) }));
  const pares = [];
  for (let i = 0; i < preguntas.length; i++) for (let j = i + 1; j < preguntas.length; j++) {
    if (preguntas[i].r === preguntas[j].r) continue;
    const comun = [...preguntas[i].s].filter(w => preguntas[j].s.has(w));
    if (comun.length >= 5) pares.push({ n: comun.length, a: preguntas[i], b: preguntas[j], comun });
  }
  pares.sort((x, y) => y.n - x.n);
  for (const x of pares.slice(0, 3))
    console.log(`     ${x.n} en común · ${x.a.r} «${x.a.q}» / ${x.b.r} «${x.b.q}»: ${x.comun.join(', ')}`);
  const graves = pares.filter(x => x.n >= 7);
  ok(graves.length === 0,
     `ninguna pareja de guías distintas comparte 7 palabras distintivas o más (la que más, ${pares[0]?.n ?? 0})`);
}

console.log('\n— Y cada guía habla del puesto de quien la lee —');
{
  // La prohibición vigila vocabulario que sí se usa, con su control positivo
  // delante: si la guía del Participante dejara la primera persona, saltaría ahí.
  // Vigilar frases que no están en ninguna guía no podría fallar.
  const VOZ_DE_PARTICIPANTE = /mi voto|mi contribución|registrarme|firmarla/i;
  ok(VOZ_DE_PARTICIPANTE.test(JSON.stringify(guias['Participante'])),
     'la guía del Participante habla en primera persona, que es lo que aquí se prohíbe a los demás');

  const { texto } = leido['Propietario'];
  ok(!VOZ_DE_PARTICIPANTE.test(texto),
     'a la Dirección no se le pregunta por su alta, su voto ni sus contribuciones');
  ok(/Pon el marco/i.test(texto) && /Por comicio celebrado/i.test(texto),
     'la Dirección habla de poner el marco y de cobrar por comicio celebrado');
  ok(!VOZ_DE_PARTICIPANTE.test(leido['Técnico'].texto), 'y al Técnico tampoco: la casa no es suya, ni la contribución');
}

console.log('\n— Las preguntas se buscan, también por lo que contestan —');
{
  const page = await comoRol('Participante');
  const campo = page.getByLabel('Buscar en las preguntas');
  const preguntas = () => page.locator(PREGUNTAS_DE_LA_AYUDA).count();
  const resultado = () => page.locator('#buscar-preguntas-resultado').innerText();
  ok(await preguntas() === 15 && /^Hay 15 preguntas/.test(await resultado()), `sin buscar están las quince: «${await resultado()}»`);

  await campo.fill('olvido'); await quieto(page);
  const n = await preguntas();
  ok(n > 0 && n < 15, `«olvido» deja ${n}: «${await resultado()}»`);
  const bloques = await page.locator('app-ayuda [data-bloque]').evaluateAll(es => es.map(e => e.textContent.trim()));
  ok(bloques.length >= 1 && bloques.length <= Math.min(n, 3), `y solo los bloques con alguna (${bloques.join(' · ')})`);

  // Una palabra que solo está en una respuesta también encuentra su pregunta.
  const soloEnRespuesta = await comp(page, (c) => {
    const faqs = c.grupos().flatMap(g => g.faqs);
    const sin = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const preguntas = sin(faqs.map(f => f.q).join(' '));
    for (const f of faqs) {
      const p = sin(f.a).match(/[a-zñ]{9,}/g)?.find(w => !preguntas.includes(w));
      if (p) return { palabra: p, q: f.q };
    }
    return null;
  }, 'app-ayuda');
  ok(!!soloEnRespuesta, 'hay alguna palabra que solo está en una respuesta');
  await campo.fill(soloEnRespuesta.palabra); await quieto(page);
  ok(await page.getByRole('button', { name: soloEnRespuesta.q, exact: true }).count() === 1,
     `«${soloEnRespuesta.palabra}», que solo está en su respuesta, encuentra «${soloEnRespuesta.q}»`);
  // Y la deja abierta, donde está la palabra buscada.
  const boton = page.getByRole('button', { name: soloEnRespuesta.q, exact: true });
  const abiertas = () => page.locator(PREGUNTAS_DE_LA_AYUDA + '[aria-expanded="true"]').count();
  ok(await boton.getAttribute('aria-expanded') === 'true',
     'y la abre: la palabra está en la respuesta, que solo se ve desplegada');
  const marcas = await page.locator('app-ayuda mark').allInnerTexts();
  ok(marcas.length > 0 && marcas.every(m => llano(m) === soloEnRespuesta.palabra),
     `con la palabra marcada donde sale, tal como está escrita: ${[...new Set(marcas)].join(', ')}`);
  // Borrarla las devuelve como índice: plegada también la que ella abrió.
  await campo.fill(''); await quieto(page);
  ok(await preguntas() === 15 && await abiertas() === 0, 'y borrarla las devuelve todas, plegada la que la búsqueda abrió');
  await campo.fill('voto'); await quieto(page);
  const conVoto = await preguntas();
  ok(conVoto > 4 ? await abiertas() === 0 : await abiertas() === conVoto,
     `con muchas (${conVoto}) la lista se queda plegada, como índice; con pocas, abiertas`);

  await campo.fill('zzzz'); await quieto(page);
  ok(await preguntas() === 0 && await page.locator('app-ayuda [data-bloque]').count() === 0, 'sin resultados no quedan epígrafes vacíos');
  await page.getByRole('button', { name: 'Limpiar búsqueda' }).click(); await quieto(page);
  ok(await preguntas() === 15, 'y limpiar las devuelve todas');
  ok(await abiertas() === 0, 'y plegadas');
  ok(await page.locator('app-ayuda mark').count() === 0, 'y sin marcas');
  // Lo abierto en la otra lista, la de lo que le falta a la DEMO, sigue
  // abierto.
  const falta = page.locator('[data-falta] button').first();
  await falta.click(); await campo.fill('empate'); await quieto(page);
  const buscando = await falta.getAttribute('aria-expanded');
  await campo.fill(''); await quieto(page);
  ok(buscando === 'true' && await falta.getAttribute('aria-expanded') === 'true',
     'y ni buscar ni borrar lo buscado pliegan lo abierto en la otra lista');
  await page.close();

  // Lo buscado se cita, y se manda a la otra lista de preguntas, a la
  // documentación y al recurso de su columna, por su título. A la Dirección no
  // se la manda a su tarjeta, que es lo que le escriben y dice que no tiene a
  // quién acudir.
  for (const rol of ROLES) {
    const { sinNada, recurso } = leido[rol];
    ok(sinNada === `«zzzz» no sale en las preguntas. Si tu duda no está aquí, tienes también «Lo que le falta para un comicio real»${rol === 'Propietario' ? ' y la documentación' : `, la documentación y «${recurso}»`}.`,
       `${rol}, sin resultados: «${sinNada}»`);
  }
}

console.log('\n— El ejemplo del buscador habla del oficio: cada palabra encuentra alguna pregunta —');
{
  // Las palabras sugeridas son las de cada rol: «empate», del Participante, no
  // encuentra nada en las guías de los demás.
  for (const rol of ROLES) {
    const { muestra, describe, pista, palabras, encuentra } = leido[rol];
    ok(muestra === null && describe.includes('buscar-preguntas-nota'),
       `${rol}: el campo no lleva texto de muestra, y la nota de debajo lo describe`);
    const vacias = palabras.filter(p => encuentra[p] === 0);
    ok(palabras.length === 3 && vacias.length === 0,
       `${rol}: «${pista}»` + (vacias.length ? `; no encuentran nada: ${vacias.join(', ')}` : ', y cada palabra encuentra alguna de sus preguntas'));
  }
  const juegos = new Set(ROLES.map(r => leido[r].palabras.join())).size;
  ok(juegos === 5, `  y cada rol tiene las suyas (${juegos} juegos distintos de 5)`);
}

console.log('\n— «/» lleva al buscador, como en el manual —');
{
  const page = await comoRol('Gestor');
  const campo = page.locator('#buscar-preguntas');
  const tecla = page.locator('app-buscador kbd.atajo');
  ok(await campo.getAttribute('aria-keyshortcuts') === '/' && await tecla.isVisible(), 'el campo anuncia su atajo y lo pinta dentro');
  await page.mouse.click(5, 600);
  await page.keyboard.press('/');
  ok(await page.evaluate(() => document.activeElement?.id) === 'buscar-preguntas' && await campo.inputValue() === '',
     '«/» pone el foco en el buscador, sin escribir la barra');
  ok(!await tecla.isVisible(), 'y la tecla se aparta mientras se escribe');
  await page.keyboard.type('firma/sello');
  ok(await campo.inputValue() === 'firma/sello', 'dentro del campo, la barra es una barra');
  // La tecla deja su sitio a la cruz de limpiar en el mismo pintado: se mira
  // con la cruz ya puesta, que el campo tiene su valor antes de que se pinte.
  await page.getByRole('button', { name: 'Limpiar búsqueda' }).waitFor();
  ok(await tecla.count() === 0, 'y con algo escrito no vuelve');
  // Con algo escrito, «/» lo deja seleccionado: lo que se teclee después lo
  // sustituye, no se le pega detrás.
  await campo.fill('firma'); await quieto(page);
  await page.mouse.click(5, 600);
  await page.keyboard.press('/');
  const seleccion = await campo.evaluate((c) => [c.selectionStart, c.selectionEnd, document.activeElement === c]);
  await page.keyboard.type('sello');
  ok(seleccion[2] && seleccion[0] === 0 && seleccion[1] === 5 && await campo.inputValue() === 'sello',
     `con «firma» buscada, «/» la deja seleccionada, y escribir «sello» busca «${await campo.inputValue()}»`);
  await page.close();
}

await fin();
