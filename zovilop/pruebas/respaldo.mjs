// La página no salta cuando llega la letra.
//
// Con `font-display: swap` la página se pinta con una letra del sistema y pasa
// a la suya al llegar; si no ocupan lo mismo, los párrafos se parten de otro
// modo y todo se desplaza. `styles.css` escala cada respaldo a la medida
// de la letra que respalda, con la misma línea de base, y esto lo mide de dos
// maneras.
//
// Una a una: cada fuente de respaldo presente en la máquina ocupa lo mismo que
// la que respalda y pone la línea de base a la misma altura.
//
// En las pantallas: con las tipografías retenidas se apunta dónde queda cada
// bloque, se sueltan y se mide cuánto se movió, con un margen pequeño porque
// una frase puede partirse por otro sitio. Se mide en el DOM: el navegador
// solo apunta el desplazamiento si llegó a pintar entre medias.
//
// Y en la sala de votación, con las firmas tapadas, su cursiva ya ha llegado:
// al destaparse, la firma no cambia de letra.
//
// Mide la letra que tiene la máquina: va con las que dependen de ella.
import { URL, abrirNavegador, quieto, vigilar, activarCuenta, SIN_AVISO, FICHERO_DE_TIPOGRAFIA } from './comun.mjs';

const { b, fallos, ok, ir, fin } = await abrirNavegador({ width: 1400, height: 900 });

const CASA = /^(Inter|Newsreader|IBM Plex Mono)$/;
const RESPALDO = /^(Inter|Newsreader|IBM Plex Mono) en /;

console.log('\n— Cada respaldo ocupa lo que la letra que respalda —');
{
  const page = await ir('Participante', 'Votación', '/#/manual/participante', { etiqueta: 'respaldo, fuentes' });
  const r = await page.evaluate(async ([casa, respaldo]) => {
    casa = new RegExp(casa); respaldo = new RegExp(respaldo);
    const nombre = (f) => f.replace(/["']/g, '').trim();
    const muestra = document.querySelector('main').innerText.replace(/\s+/g, ' ');
    // Las fuentes que declara la hoja, con lo que pide cada una; las de
    // respaldo, aparte.
    const reglas = [];
    const recorrer = (lista) => { for (const x of lista) { if (x instanceof CSSFontFaceRule) reglas.push(x); else if (x.cssRules) recorrer(x.cssRules); } };
    for (const h of document.styleSheets) { try { recorrer(h.cssRules); } catch { /* ajena */ } }
    const todas = reglas.map((x) => ({
      familia: nombre(x.style.getPropertyValue('font-family')),
      estilo: x.style.getPropertyValue('font-style') || 'normal',
      peso: x.style.getPropertyValue('font-weight') || '400',
      escala: x.style.getPropertyValue('size-adjust')
    }));
    const fuentes = todas.filter((c) => respaldo.test(c.familia));
    // Cada estilo de la letra propia y de cada respaldo, con los pesos de la
    // aplicación que caen en sus franjas. Sin cursiva, se inclinaría la
    // redonda, que no mide lo mismo.
    const PESOS = [400, 500, 600, 700];
    const franja = (peso) => { const [desde, hasta = desde] = peso.split(/\s+/).map(Number); return [desde, hasta]; };
    const cubre = (lista) => {
      const r = {};
      for (const c of lista) {
        const [desde, hasta] = franja(c.peso);
        for (const p of PESOS) if (p >= desde && p <= hasta) (r[c.familia] ??= new Set()).add(`${c.estilo === 'italic' ? 'cursiva' : 'redonda'} ${p}`);
      }
      return Object.fromEntries(Object.entries(r).map(([k, v]) => [k, [...v]]));
    };
    const pinta = cubre(todas.filter((c) => casa.test(c.familia))), cubren = cubre(fuentes);
    // Las pilas: la letra propia, sus respaldos en el orden en que se
    // declaran y, detrás, los nombres del sistema.
    const pila = (el) => getComputedStyle(el).fontFamily.split(',').map(nombre);
    const pilas = { sans: pila(document.body), serif: pila(document.querySelector('main h1')), mono: pila(document.querySelector('main code')) };
    const c = document.createElement('canvas').getContext('2d');
    const medir = (familia, peso, estilo) => {
      c.font = `${estilo} ${peso} 100px "${familia}"`;
      const m = c.measureText(muestra);
      return { ancho: m.width, sube: m.fontBoundingBoxAscent, baja: m.fontBoundingBoxDescent };
    };
    const medidas = [];
    for (const fuente of fuentes) {
      const casaDe = fuente.familia.replace(/ en .*$/, '');
      // El peso que se mide es el primero de los que usa la aplicación que cae
      // en la franja de la fuente: 400, 500 (la letra menuda) o 600 y 700.
      const [desde, hasta] = franja(fuente.peso);
      const peso = PESOS.find((p) => p >= desde && p <= hasta);
      const ff = [...document.fonts].find((f) => nombre(f.family) === fuente.familia && f.style === fuente.estilo && f.weight === fuente.peso);
      const estado = ff ? await ff.load().then(() => 'loaded', () => 'error') : 'sin fuente';
      if (estado !== 'loaded') { medidas.push({ ...fuente, peso, estado }); continue; }
      await document.fonts.load(`${fuente.estilo} ${peso} 16px "${casaDe}"`, 'a');
      const a = medir(casaDe, peso, fuente.estilo), z = medir(fuente.familia, peso, fuente.estilo);
      medidas.push({ ...fuente, casaDe, peso, estado, ocupa: z.ancho / a.ancho, sube: z.sube - a.sube, baja: z.baja - a.baja });
    }
    return { muestra: muestra.length, fuentes, pilas, pinta, cubren, medidas };
  }, [CASA.source, RESPALDO.source]);

  ok(r.muestra > 10000 && r.fuentes.length >= 6, `la hoja declara ${r.fuentes.length} fuentes de respaldo, y se miden sobre ${r.muestra} caracteres del manual`);
  for (const [cual, casa] of [['sans', 'Inter'], ['serif', 'Newsreader'], ['mono', 'IBM Plex Mono']]) {
    const suyas = [...new Set(r.fuentes.filter((c) => c.familia.startsWith(casa + ' en ')).map((c) => c.familia))];
    const pila = r.pilas[cual];
    ok(suyas.length > 0 && pila[0] === casa && suyas.every((f, i) => pila[i + 1] === f),
       `la pila de ${casa} sigue con sus ${suyas.length} respaldos a la medida, antes que ningún nombre del sistema: ${pila.slice(0, suyas.length + 2).join(', ')}…`);
  }
  for (const [familia, suyas] of Object.entries(r.cubren)) {
    const casa = familia.replace(/ en .*$/, ''), pinta = r.pinta[casa] ?? [];
    const faltan = pinta.filter((x) => !suyas.includes(x));
    ok(pinta.length > 0 && faltan.length === 0,
       `${familia} tiene fuente para cada estilo y peso que pinta ${casa}: ${faltan.length ? `le falta ${faltan.join(', ')}` : pinta.join(', ')}`);
  }
  for (const m of r.medidas) {
    const quien = `${m.familia}, ${m.estilo === 'italic' ? 'cursiva' : 'redonda'} ${m.peso}`;
    if (m.estado !== 'loaded') { console.log(`  · ${quien}: no está en esta máquina`); continue; }
    ok(Math.abs(m.ocupa - 1) <= 0.01 && Math.abs(m.sube) <= 1 && Math.abs(m.baja) <= 1,
       `${quien} (${m.escala}) ocupa el ${(m.ocupa * 100).toFixed(1)} % de ${m.casaDe}, y su línea de base va ${Math.max(Math.abs(m.sube), Math.abs(m.baja)).toFixed(1)} px de la suya a 100 px`);
  }
  // Sin uno de cada, lo de después mediría una letra del sistema sin ajustar.
  const medidas = (casa) => r.medidas.filter((m) => m.estado === 'loaded' && m.familia.startsWith(casa + ' en ')).length;
  ok(medidas('Inter') >= 1 && medidas('Newsreader') >= 1 && medidas('IBM Plex Mono') >= 1,
     `esta máquina tiene respaldo a la medida para las tres: ${medidas('Inter')} fuentes de Inter, ${medidas('Newsreader')} de Newsreader y ${medidas('IBM Plex Mono')} de IBM Plex Mono`);
  await page.close();
}

console.log('\n— Al llegar la letra, los renglones siguen donde estaban —');
{
  const PANTALLAS = [
    [null, null, ['/#/', '/#/manifiesto', '/#/metodologia']],
    ['Participante', 'Votación', ['/#/panel', '/#/votar', '/#/auditoria#contribuciones', '/#/manual/participante']],
    ['Participante', 'Publicación', ['/#/publicar']]
  ];
  // Los bloques que pintan su propio texto, como en `medida`: se apuntan su
  // borde de arriba y su alto en renglones de su letra. El que envuelve a otros
  // bloques se mira por lo que empuja, no por lo que crece.
  const BLOQUES = () => {
    const enLinea = (el) => getComputedStyle(el).display.startsWith('inline');
    const vistos = new Set(), lista = [];
    const textos = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let t = textos.nextNode(); t; t = textos.nextNode()) {
      if (!t.data.trim()) continue;
      const e = t.parentElement;
      if (!e || e.closest('script, style, svg, .sr-only, [aria-hidden="true"]') || !e.checkVisibility()) continue;
      let bloque = e;
      while (bloque.parentElement && enLinea(bloque)) bloque = bloque.parentElement;
      if (vistos.has(bloque)) continue;
      vistos.add(bloque);
      lista.push(bloque);
    }
    const envuelven = new Set();
    for (const x of lista) for (let a = x.parentElement; a; a = a.parentElement) if (vistos.has(a)) envuelven.add(a);
    return lista.map((x) => {
      const q = x.getBoundingClientRect(), s = getComputedStyle(x);
      return {
        arriba: q.top + scrollY, alto: q.height, hoja: !envuelven.has(x),
        renglon: parseFloat(s.lineHeight) || parseFloat(s.fontSize) * 1.2,
        texto: x.innerText.replace(/\s+/g, ' ').trim().slice(0, 40)
      };
    });
  };
  let pantallas = 0, hojas = 0, partidos = 0, mayor = 0;
  for (const ancho of [390, 1400]) {
    for (const [rol, fase, rutas] of PANTALLAS) {
      // La sesión está en el almacén de la pestaña: se copia a cada pestaña
      // nueva, que es la que pide las tipografías por primera vez.
      let almacen = [];
      if (rol) {
        const origen = await ir(rol, fase, null, { viewport: { width: ancho, height: 900 }, etiqueta: `respaldo ${rol}` });
        almacen = await origen.evaluate(() => Object.entries(sessionStorage));
        await origen.close();
      }
      for (const ruta of rutas) {
        const contexto = await b.newContext({ viewport: { width: ancho, height: 900 } });
        const page = await contexto.newPage();
        await vigilar(page, fallos, `respaldo ${ruta}`);
        page.setDefaultNavigationTimeout(90_000);
        // Las propias se retienen hasta que se suelten; lo demás pasa.
        const retenidas = [];
        let sueltas = false;
        await page.route(FICHERO_DE_TIPOGRAFIA, (r) => (sueltas ? r.continue() : retenidas.push(r)));
        await page.addInitScript((almacen) => {
          for (const [k, v] of almacen) sessionStorage.setItem(k, v);
        }, almacen);
        await page.addInitScript(SIN_AVISO);
        // Sin esperar a `load`, que espera también a las tipografías.
        await page.goto(URL + ruta, { waitUntil: 'commit' }); await quieto(page);
        const pendientes = await page.evaluate((casa) => [...document.fonts]
          .filter((f) => new RegExp(casa).test(f.family.replace(/["']/g, '')) && f.status === 'loading').length, CASA.source);
        const antes = await page.evaluate(BLOQUES);
        sueltas = true;
        for (const r of retenidas.splice(0)) await r.continue();
        await page.evaluate(() => document.fonts.ready.then(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)))));
        const despues = await page.evaluate(BLOQUES);
        let mueve = 0, parten = 0;
        const deMas = [];
        for (let i = 0; i < Math.min(antes.length, despues.length); i++) {
          const a = antes[i], z = despues[i];
          mueve = Math.max(mueve, Math.abs(z.arriba - a.arriba));
          if (!z.hoja) continue;
          const renglones = Math.abs(z.alto - a.alto) / z.renglon;
          if (renglones >= 0.5) parten++;
          if (renglones >= 1.5) deMas.push(`«${z.texto}», ${renglones.toFixed(1)} renglones`);
        }
        const suyas = despues.filter((x) => x.hoja).length;
        pantallas++; hojas += suyas; partidos += parten; mayor = Math.max(mayor, mueve);
        ok(pendientes > 0 && antes.length === despues.length && deMas.length === 0,
           `${rol ? rol + ', ' : ''}${ruta} a ${ancho} px: con ${pendientes} tipografías en camino, de sus ${suyas} bloques parten distinto ${parten}, `
           + `ninguno en más de un renglón, y lo que más se mueve son ${mueve.toFixed(0)} px`
           + (deMas.length ? `; más de un renglón: ${deMas.slice(0, 4).join('; ')}` : '')
           + (antes.length !== despues.length ? `; eran ${antes.length} bloques y son ${despues.length}` : ''));
        await contexto.close();
      }
    }
  }
  ok(pantallas >= 16 && hojas > 900 && partidos <= hojas * 0.02 && mayor <= 100,
     `en total, de ${hojas} bloques en ${pantallas} pantallas parten distinto ${partidos} (${(partidos / hojas * 100).toFixed(1)} %, y como mucho el 2 %), y nada se mueve más de 100 px (${mayor.toFixed(0)})`);
}

// La firma tapada es una barra sin texto, y su cursiva la pide la frase que
// solo se oye, que va en esa letra. Se recarga ya en la sala: la letra que dejó
// otra pantalla no cuenta.
console.log('\n— Y con las firmas tapadas, su letra ya ha llegado —');
{
  const page = await ir('Participante', 'Votación', null, { etiqueta: 'respaldo, firma tapada' });
  await activarCuenta(page);
  await page.goto(URL + '/#/votar'); await quieto(page);
  await page.reload(); await quieto(page);
  const sala = await page.evaluate(() => document.fonts.ready.then(() => ({
    tapadas: document.querySelectorAll('[data-tapada]').length,
    cursiva: [...document.fonts].filter((f) => f.family === 'Newsreader' && f.style === 'italic').map((f) => f.status)
  })));
  ok(sala.tapadas === 2 && sala.cursiva.includes('loaded'),
     `con las dos firmas tapadas, la cursiva de la firma ya está descargada, y al destaparse no cambia de letra (${sala.tapadas} tapadas; la cursiva, ${sala.cursiva.join(', ') || 'sin declarar'})`);
  await page.close();
}

await fin();
