// La sala enseña del sorteo lo cierto, y calla lo que diría quién va ganando.
//
// La sala de votación explica el emparejamiento ponderado con las cifras del
// servicio: pesa por mérito, no repite pareja y la propia no entra en el bombo.
// No puede filtrar el recuento: el peso de las dos contribuciones que alguien
// tiene delante le diría cuál va ganando. Se comprueba que lo que enseña es
// cierto y que lo que promete callar está callado.
import { URL, svc, svcCon, abrirNavegador, quieto, asentado, activarCuenta } from './comun.mjs';
import { votosDe } from '../src/services/reglas.ts';

const { ok, ir, fin } = await abrirNavegador({ width: 1400, height: 1400 });

// Cuántos pesos asoman en un texto, con decimal en las dos formas («2.80» y
// «2,80»). Donde se publica la puntuación, que sale de la misma cuenta, se
// comprueba que la encuentra: un buscador que no busca devolvería cero.
const asomanEn = (texto, pesos) => {
  let n = 0;
  for (const p of pesos) {
    const formas = [p.toFixed(2), p.toFixed(1), String(p)].flatMap(f => [f, f.replace('.', ',')]);
    for (const forma of new Set(formas)) {
      if (/[.,]/.test(forma) && texto.includes(forma)) n++;
    }
  }
  return n;
};

// El párrafo del estado del bloque, frente al bloque del servicio: cada cuántos
// votos se rehacen los pesos y cuántos lleva el comicio, sin la cuenta de la
// que sale m, que dan Transparencia y el formato de los documentos. Con m = 1
// la sala dice que los pesos se rehacen tras cada voto, no habla de bloques
// cerrados ni lo desmiente un renglón antes; con m mayor, al revés. Apunta la
// rama, para exigir que el recorrido pase por las dos.
const LLEVA = String.raw`(?:un voto emitido|(\d+) votos emitidos)`;
const UNO = new RegExp(String.raw`En este comicio, que lleva ${LLEVA}, cada bloque mide un voto, porque compiten pocas contribuciones: los pesos se rehacen tras cada voto, sin bloques que esperar`);
const CADA = new RegExp(String.raw`En este comicio, que lleva ${LLEVA}, los pesos se rehacen cada (\d+) votos`);
const vistos = { ramas: new Set() };
const elBloque = (t, bloque, etiqueta) => {
  // Los votos que lleva, de «un voto emitido» o de «N votos emitidos».
  const lleva = (cifra) => cifra === undefined ? 1 : Number(cifra);
  const rama = bloque.m === 1 ? 'm = 1' : 'bloques';
  if (bloque.m === 1) {
    const f = t.match(UNO);
    ok(!!f && lleva(f[1]) === bloque.emitidos && !/bloques ya cerrados|Aún no pesa ningún voto|se rehacen cada \d+ votos/.test(t),
       `${etiqueta}: con m = 1 la sala dice que los pesos se rehacen tras cada voto, sin bloques que esperar, y cuántos lleva (${bloque.emitidos}), sin hablar de bloques cerrados: «${f?.[0] ?? 'otra cosa'}»`);
    // La regla general, que va delante, ha de valer también aquí.
    const regla = t.match(/El bloque\.\s*([^.]*\.)/)?.[1] ?? '';
    ok(/se rehacen al cerrarse cada bloque/.test(regla) && !/no se rehacen/.test(regla),
       `  y la regla que da antes no lo desmiente: «${regla || '—'}»`);
  } else {
    const f = t.match(CADA);
    ok(!!f && Number(f[2]) === bloque.m && lleva(f[1]) === bloque.emitidos,
       `${etiqueta}: la sala dice que los pesos se rehacen cada ${f?.[2] ?? '—'} votos y lleva ${f ? lleva(f[1]) : '—'}, y el servicio cuenta m = ${bloque.m} y ${bloque.emitidos}`);
    ok(/bloques ya cerrados|Aún no pesa ningún voto/.test(t) && !/se rehacen tras cada voto|sin bloques que esperar/.test(t),
       `  con m = ${bloque.m} dice cuántos bloques pesan, y no que los pesos se rehagan tras cada voto`);
  }
  // Sin la cuenta: ni el logaritmo ni los encuentros previstos, que no son de
  // la sala.
  ok(!/logaritmo|encuentros? previstos?/.test(t), '  y sin la cuenta de la que sale el bloque, que dan Transparencia y el formato de los documentos');
  vistos.ramas.add(rama);
};

// Quien vota en la asamblea, con su cuenta activada, en una sola pestaña.
const page = await ir('Participante', 'Votación');
await activarCuenta(page);

console.log('\n— Los duelos ajenos no mueven la pareja de nadie —');
{
  // Con un flujo para todo el comicio, el operador del servicio, que conoce la
  // semilla, escogería la pareja de cualquiera sirviendo antes duelos ajenos
  // (los de quien pide a la vez, o uno a nombre de quien aún no lo pidió), y el
  // libro se reharía igual. Cada votante sortea con el suyo: la pareja que le
  // sale es la misma se sirvan antes cero duelos ajenos o una docena, mientras
  // no se cierre un bloque de pesos. Se mira antes de entrar en la sala, que le
  // sirve el suyo.
  const d = await svc(page, (s) => {
    const id = s.comicioActivo();
    const previo = { comicios: s._comicios(), sesion: s._sesion() };
    const yo = s.miNombre(), numero = s.numeroEnElCenso({ nombre: yo });
    const parDe = () => s.proponerComparacion()?.map(p => p.id).join(' vs. ') ?? null;
    const primero = parDe();
    const gastadasSolo = s.comicio(id).extracciones[numero];
    s._comicios.set(previo.comicios);
    // Doce duelos servidos antes que el suyo, a quien puede votar aún y no
    // tiene duelo abierto. Nadie vota: ningún bloque se cierra.
    let servidos = 0;
    const votosAntes = s.comicio(id).libro.filter(l => l.tipo === 'voto').length;
    for (const { nombre } of s.participantes()) {
      if (servidos >= 12) break;
      if (nombre === yo) continue;
      s._sesion.set({ ...previo.sesion, nombre, puesto: 'Participante' });
      if (s.motivoSinParticipar() || !s.comparacionesPorJuzgar()) continue;
      const filas = s.comicio(id).libro.length;
      if (s.proponerComparacion() && s.comicio(id).libro.length === filas + 1) servidos++;
    }
    s._sesion.set(previo.sesion);
    const tras = s.comicio(id).extracciones[numero];
    const segundo = parDe();
    const r = { primero, segundo, servidos, gastadasSolo, tras, gastadasTras: s.comicio(id).extracciones[numero],
      votos: s.comicio(id).libro.filter(l => l.tipo === 'voto').length === votosAntes };
    s._comicios.set(previo.comicios);
    return r;
  });
  ok(d.servidos === 12 && d.votos, `se sirven antes doce duelos ajenos, sin que nadie vote: ${d.servidos}`);
  ok(!!d.primero && d.primero === d.segundo,
     `y la pareja de quien vota es la misma que sin ellos: ${d.primero} y ${d.segundo}`);
  ok(d.tras === undefined && d.gastadasSolo >= 3 && d.gastadasTras === d.gastadasSolo,
     `ni le gastan una extracción: su flujo empieza donde estaba, y su duelo gasta las mismas, ${d.gastadasSolo}`);
}

console.log('\n— La sala explica el sorteo, con las cifras del servicio —');
{
  await page.goto(URL + '/#/votar'); await quieto(page);
  // Plegado de partida.
  ok(await page.getByRole('button', { name: /Por qué esta pareja/ }).count() === 1, 'la sala ofrece «¿Por qué esta pareja?»');
  ok(!/El reparto\./.test(await page.locator('main').innerText()), 'y viene plegado, sin robarle sitio a las dos tarjetas');

  await page.getByRole('button', { name: /Por qué esta pareja/ }).click(); await asentado(page, 400);
  const t = await page.locator('main [data-desplegable]').innerText();

  const d = await svc(page, (s) => ({
    bloque: s.bloqueSorteo(),
    vivas: s.contribucionesVivas(),
    juzgables: s.contribucionesJuzgables(),
    votos: s.actividadPropia().votosDados,
    techo: s.limiteEfectivo()
  }));

  const num = (re) => { const m = t.match(re); return m ? m.slice(1).map(Number) : null; };
  const reparto = num(/Compiten (\d+) contribuciones y puedes juzgar (\d+)/);
  const pares = num(/existen (\d+) parejas distintas/);
  const llevas = num(/Llevas (\d+) comparaci(?:ón|ones) de un techo de (\d+), el mismo para todo el censo\./);

  ok(reparto && reparto[0] === d.vivas, `dice ${reparto?.[0]} contribuciones vivas, y el servicio cuenta ${d.vivas}`);
  ok(reparto && reparto[1] === d.juzgables, `dice ${reparto?.[1]} juzgables, y el servicio ${d.juzgables}`);
  const C = d.juzgables < 2 ? 0 : d.juzgables * (d.juzgables - 1) / 2;
  ok(pares && pares[0] === C, `dice ${pares?.[0]} parejas posibles, y C(${d.juzgables},2) = ${C}`);
  ok(llevas && llevas[0] === d.votos, `dice ${llevas?.[0]} ya juzgadas, y el servicio ${d.votos}`);
  ok(llevas && llevas[1] === d.techo, `dice un techo de ${llevas?.[1]}, y el servicio ${d.techo}`);

  // La fórmula del diseño, rehecha con las cifras que da el servicio.
  const esperado = Math.max(1, Math.round(d.bloque.candidatos / Math.log(d.bloque.encuentros)));
  ok(d.bloque.m === esperado, `m = redondeo(${d.bloque.candidatos} / ln(${d.bloque.encuentros})) = ${esperado}`);
  ok(d.bloque.cerrados === Math.floor(d.bloque.emitidos / d.bloque.m), 'los bloques cerrados son los votos entre m, redondeando abajo');
  ok(d.bloque.corte === d.bloque.cerrados * d.bloque.m, 'y el corte es exactamente lo que cabe en esos bloques');

  // Con la siembra, m pasa de 1: la rama de los bloques cerrados. La de m = 1,
  // más abajo, con pocas contribuciones.
  elBloque(t, d.bloque, 'con la siembra');

  // Las tres reglas del sorteo, dichas donde se ejercen.
  ok(/un peso, sus votos a favor más uno divididos entre sus votos en contra más uno/.test(t), 'dice el peso con palabras: sus votos a favor más uno divididos entre sus votos en contra más uno');
  ok(/ninguna se te repite, tampoco en el otro orden/.test(t), 'dice que no se repite emparejamiento, en ningún orden');
  ok(/la segunda se sortea entre las demás, con sus pesos/.test(t), 'y que la segunda se sortea entre las demás');

  // Quien no firmó no ve la coletilla: no se le retira nada.
  ok(!/no entra en tu propio sorteo/.test(t), 'a quien no firmó no se le habla de una contribución propia que no tiene');
}

console.log('\n— Y calla los pesos, que es lo que aquí importa —');
{
  const sellado = await svc(page, (s) => ({ resultados: s.resultadosPublicos(), fase: s.fase() }));
  ok(sellado.fase === 'Votación' && !sellado.resultados, 'la casa está en Votación, con el recuento sin publicar');

  // Los pesos con que se sortea, calculados aquí con los votos del último
  // bloque: la lista numerada no los da hasta el cierre, y con ella todos
  // pesarían 1. Las formas sin decimal se descartan: «1» aparece en cualquier
  // texto.
  const { estables, bloque } = await svc(page, (s) => ({
    estables: s._contribucionesNumeradas().filter(p => !p.retirada).map(p => p.estable), bloque: [...s._pesosBloque() ?? []]
  }));
  const pesos = estables.map(id => {
    const v = votosDe(new Map(bloque), id);
    return (v.aFavor + 1) / (v.enContra + 1);
  });
  const texto = await page.locator('main').innerText();
  ok(new Set(pesos).size > 1, `hay ${pesos.length} pesos que se podrían filtrar, de ${new Set(pesos).size} cifras distintas`);
  ok(asomanEn(texto, pesos) === 0, 'y ninguno asoma en la sala de votación');
  ok(/lo que no verás aquí/i.test(texto), 'la sala declara que se los calla');
  ok(/ese resultado provisional no se publica/.test(texto), 'diciendo que es el resultado provisional que no se publica');

  // El libro tampoco los enseña mientras se vota.
  await page.goto(URL + '/#/auditoria'); await quieto(page);
  await page.locator('a[href*="comparaciones"]').first().click(); await asentado(page, 700);
  const libro = await page.locator('main').innerText();
  ok(asomanEn(libro, pesos) === 0, 'en Votación, Transparencia tampoco enseña ninguno');
  ok(/Se publicará el/.test(libro), 'porque el libro entero está sellado hasta el cierre');
}

console.log('\n— Y a quien firmó le dice por qué le falta una —');
{
  // A quien firmó se le retira su contribución del bombo, y la frase del
  // reparto lo dice.
  await page.goto(URL + '/#/votar'); await quieto(page);
  const quien = await svc(page, (s) => {
    const autor = s._contribucionesNumeradas().filter(p => !p.retirada)
      .map(p => p.firmante).find(a => s.estadoDeLaCuenta(a).estado === 'VERIFICADA');
    if (autor) s._sesion.update(z => ({ ...z, nombre: autor }));
    return autor ?? null;
  });
  ok(quien !== null, `hay una firmante verificada a la que mirar: ${quien}`);
  await asentado(page, 600);

  const d = await svc(page, (s) => ({
    vivas: s.contribucionesVivas(),
    juzgables: s.contribucionesJuzgables(),
    firmadas: s.actividadPropia().firmadas
  }));
  ok(d.firmadas > 0, `la sesión firma ${d.firmadas} contribución y le toca la regla de causa propia`);
  ok(d.juzgables === d.vivas - 1, `puede juzgar ${d.juzgables} de las ${d.vivas} vivas: la suya queda fuera`);

  await page.getByRole('button', { name: /Por qué esta pareja/ }).click(); await asentado(page, 400);
  const t = await page.locator('main [data-desplegable]').innerText();
  ok(/no entra en tu propio sorteo/.test(t), 'y la sala se lo dice, en vez de dejarle la cuenta descuadrada');
  const reparto = (t.match(/Compiten (\d+) contribuciones y puedes juzgar (\d+)/) || []).slice(1).map(Number);
  ok(reparto[0] === d.vivas && reparto[1] === d.juzgables,
     `enseña ${reparto[0]} vivas y ${reparto[1]} juzgables, que es lo que el servicio cuenta`);
}
await page.close();

console.log('\n— Con pocas contribuciones, m = 1, y la sala lo dice —');
{
  // Con cinco, el bloque mide uno.
  const page = await ir('Participante', 'Votación');
  await activarCuenta(page);
  const d = await svc(page, (s) => {
    const activo = s.comicioActivo();
    // El comicio se congela otra vez, como si hubiera abierto así su Votación:
    // la cadencia es la de la congelación.
    s.enComicio(activo, _c => ({ ..._c, contribuciones: _c.contribuciones.filter(p => p.estado === 'vigente').slice(0, 5), congelacion: null }));
    s.congelaLosQueVotan();
    return { bloque: s.bloqueSorteo(), personas: s.censoDe(activo).length, techo: s.limiteEfectivo() };
  });
  ok(d.bloque.candidatos === 5 && d.bloque.m === 1 && d.bloque.encuentros === d.personas * d.techo,
     `cinco contribuciones: el servicio cuenta m = ${d.bloque.m}, con ${d.bloque.candidatos} candidatos y ${d.bloque.encuentros} encuentros (${d.personas} personas por ${d.techo})`);
  await page.goto(URL + '/#/votar'); await quieto(page);
  await page.getByRole('button', { name: /Por qué esta pareja/ }).click(); await asentado(page, 400);
  elBloque(await page.locator('main [data-desplegable]').innerText(), d.bloque, 'cinco contribuciones');
  await page.close();
  ok(vistos.ramas.size === 2, `y el recorrido ha pasado por las dos ramas del párrafo (${[...vistos.ramas].join(', ')})`);
}

console.log('\n— Al cerrar, la puntuación sale en Referentes, y el buscador la encuentra —');
{
  // Control positivo del buscador de filtraciones: donde la puntuación se
  // publica, (F+1)/(C+1) con dos decimales, la encuentra.
  const page = await ir('Participante', 'Clasificación', '/#/auditoria#referentes');
  const puntuaciones = await svc(page, (s) => s.referentes().map(p => (p.aFavor + 1) / (p.enContra + 1)));
  const asoman = asomanEn(await page.locator('main').innerText(), puntuaciones);
  ok(puntuaciones.length > 0 && asoman > 0, `con el recuento publicado, Referentes da la puntuación de sus ${puntuaciones.length}, y el buscador la encuentra (${asoman} formas)`);
  await page.close();
}

console.log('\n— Y el lado en que sale cada una no lo decide su mérito —');
{
  // El mérito pesa al emparejar, no en el lado: si la mejor tendiera a la
  // izquierda, cobraría su ventaja dos veces. El sesgo sale de extraer el
  // primero del bombo entero y el segundo del resto, y solo se ve contando. Se
  // cuenta por pareja: por contribución se mezclan rivales distintos.
  const page = await ir('Anfitrión', 'Votación', '/#/votar');
  // El peso de cada contribución del bombo, con los votos del último bloque.
  const { pool, bloque } = await svc(page, (s) => ({
    pool: s.bomboVotable().map(p => ({ id: p.id, estable: p.estable })), bloque: [...s._pesosBloque() ?? []]
  }));
  const pesos = pool.map(p => {
    const v = votosDe(new Map(bloque), p.estable);
    return [p.id, (v.aFavor + 1) / (v.enContra + 1), p.estable];
  }).sort((a, z) => z[1] - a[1]);
  // Se queda en las tres de más peso y las tres de menos. Con el bombo entero,
  // sin la moneda la de más peso saldría a la izquierda el 51 % de las veces, y
  // no se notaría; con estas seis, el 61 %.
  pesos.splice(3, pesos.length - 6);
  const d = await svcCon(page, (s, pesos) => {
    const quedan = new Set(pesos.map(([, , estable]) => estable));
    s.enComicio(s.comicioActivo(), (c) => ({ ...c, contribuciones: c.contribuciones.filter(p => quedan.has(p.id)) }));
    const N = 20000;
    const peso = new Map(pesos);
    const cuenta = new Map();
    for (let i = 0; i < N; i++) {
      const par = s.sacarPar(Math.random);
      if (!par) continue;
      const k = [par[0].id, par[1].id].sort().join('|');
      const c = cuenta.get(k) || { menorIzq: 0, total: 0 };
      if (par[0].id === k.split('|')[0]) c.menorIzq++;
      c.total++;
      cuenta.set(k, c);
    }
    // Las parejas de poco peso salen pocas veces: la desviación por pareja solo
    // cuenta las que tienen muestra; el agregado, todas.
    const MUESTRA = 150;
    let mayorIzq = 0, conPesosDistintos = 0, peor = null, medibles = 0;
    for (const [k, c] of cuenta) {
      const [i1, i2] = k.split('|');
      if (peso.get(i1) === peso.get(i2)) continue;
      const izq = peso.get(i1) > peso.get(i2) ? c.menorIzq : c.total - c.menorIzq;
      mayorIzq += izq; conPesosDistintos += c.total;
      if (c.total < MUESTRA) continue;
      medibles++;
      const pct = 100 * izq / c.total;
      if (!peor || Math.abs(pct - 50) > Math.abs(peor.pct - 50)) peor = { par: k, pct, n: c.total };
    }
    return {
      parejas: cuenta.size,
      medibles,
      conPesosDistintos,
      pct: 100 * mayorIzq / conPesosDistintos,
      peor,
      // La moneda no aplana el emparejamiento: las frecuencias siguen muy
      // distintas. Sacar las parejas sin sus pesos pasaría lo de arriba y
      // rompería esto.
      reparto: [...cuenta.values()].map(c => c.total).sort((a, z) => z - a)
    };
  }, pesos);
  ok(d.conPesosDistintos > 5000,
     `${d.conPesosDistintos} sorteos de parejas con pesos distintos, entre las ${d.parejas} parejas que salieron`);
  ok(Math.abs(d.pct - 50) < 3,
     `la de más peso sale a la izquierda el ${d.pct.toFixed(2).replace('.', ',')} % de las veces: una moneda, no su mérito`);
  // Banda según la muestra de la pareja: cuatro desviaciones típicas de una
  // moneda tirada n veces son 200/√n puntos. Un margen fijo fallaría por azar o
  // no significaría nada.
  const banda = 200 / Math.sqrt(d.peor.n);
  ok(d.medibles >= 5, `${d.medibles} parejas salieron al menos 150 veces: hay muestra para mirarlas una a una`);
  ok(Math.abs(d.peor.pct - 50) < banda,
     `y la más desviada de ellas se queda en ${d.peor.pct.toFixed(2).replace('.', ',')} % (${d.peor.par}, ${d.peor.n} sorteos, banda de ±${banda.toFixed(1).replace('.', ',')})`);
  ok(d.reparto[0] > d.reparto[d.reparto.length - 1] * 3,
     `mientras el emparejamiento sigue pesando: la pareja más frecuente sale ${d.reparto[0]} veces y la menos ${d.reparto[d.reparto.length - 1]}`);
  await page.close();
}

await fin();
