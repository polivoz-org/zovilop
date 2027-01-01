// Ningún texto corrido pasa de su medida.
//
// La medida de lectura es de 42 veces la letra de lo que se lee, no la del
// cuerpo: si se midiera en esa, la letra pequeña daría renglones más largos.
//
// Recorre las pantallas de los cinco roles y los manuales a 768, 1024 y
// 1400 px, con lo plegado desplegado. En cada bloque de texto corrido, ningún
// renglón lleno pasa de 42 veces su letra. Se excluyen el código y las celdas
// de tabla, que miden lo que su columna.
//
// Dónde se parte un renglón depende de la letra: va con las que dependen de la
// máquina.
import { URL, svc, entrar, abrirNavegador, quieto, abrirLoPlegado, alAncho, PANTALLAS_DE_LECTURA } from './comun.mjs';

const { ok, nuevaSesion, fin } = await abrirNavegador();

// Tableta, portátil y escritorio: por debajo, la pantalla es más estrecha que
// la medida.
const ANCHOS = [768, 1024, 1400];
const MEDIDA = 42;

// Con la cuenta activada, la sala de votación sirve un duelo y su porqué.
const ACTIVADA = { luego: (page) => svc(page, (s) => s.activarConCodigo('123456') === 'ok') };
// Con el soporte de visita, que anuncia el Inicio. La DEMO está en el almacén de
// la pestaña: por ella entra el Técnico en el Ateneo, y luego el Participante.
const VISITA = {
  antes: async (page) => {
    await entrar(page, 'Técnico', null);
    await svc(page, (s) => s.visitarComicio('1', 'Revisión de soporte') === 'ok');
    await page.goto(URL + '/#/login'); await quieto(page);
  }
};

// Las de `comun.mjs`, con la sala activada y la visita; y la cuenta pendiente
// de cotejo, que las salas y su Inicio dicen con su tarjeta. Transparencia no
// se le abre: la devuelve al Inicio.
const RECORRIDOS = [...PANTALLAS_DE_LECTURA,
  ['Participante', 'Votación', ['/#/votar'], ACTIVADA],
  ['Participante', 'Votación', ['/#/panel'], VISITA],
  ['Participante', 'Registro', ['/#/votar', '/#/publicar', '/#/panel']]];

// Los renglones de cada bloque de texto corrido a la vista. El texto de un
// bloque es el de los trozos cuyo bloque más cercano es él (una negrita cuenta;
// un párrafo de dentro es otro bloque). Un renglón va de la izquierda del primer
// rectángulo a la derecha del último; los llenos son todos menos el último.
//
// En la letra pequeña se cuentan además los caracteres, sin espacios de más.
const RENGLONES = (MEDIDA) => {
  const INTACTO = 'textarea, pre, script, style, svg, .sr-only, [aria-hidden="true"]';
  const raiz = parseFloat(getComputedStyle(document.documentElement).fontSize);
  const enLinea = (el) => getComputedStyle(el).display.startsWith('inline');
  const bloques = new Map();
  const textos = document.createTreeWalker(document.querySelector('main') ?? document.body, NodeFilter.SHOW_TEXT);
  for (let t = textos.nextNode(); t; t = textos.nextNode()) {
    if (!t.data.trim()) continue;
    const e = t.parentElement;
    if (!e || e.closest(INTACTO) || !e.checkVisibility()) continue;
    let bloque = e;
    while (bloque.parentElement && enLinea(bloque)) bloque = bloque.parentElement;
    if (!bloques.has(bloque)) bloques.set(bloque, []);
    bloques.get(bloque).push(t);
  }
  const malos = [];
  let medidos = 0, renglones = 0, ancho = 0, pequena = 0, cuerpo = 0;
  for (const [bloque, trozos] of bloques) {
    // Salvo las celdas de una tabla y lo que va en ellas.
    if (bloque.closest('td, th')) continue;
    const s = getComputedStyle(bloque), letra = parseFloat(s.fontSize), salto = parseFloat(s.lineHeight) / 2 || letra * 0.7;
    // Salvo el código: el bloque que va casi todo en letra de máquina.
    const total = trozos.reduce((n, t) => n + t.data.trim().length, 0);
    const codigo = trozos.filter((t) => /mono/i.test(getComputedStyle(t.parentElement).fontFamily)).reduce((n, t) => n + t.data.trim().length, 0);
    if (codigo * 2 >= total) continue;
    const lineas = [];
    const r = document.createRange();
    for (const t of trozos) {
      r.selectNodeContents(t);
      for (const q of r.getClientRects()) {
        if (q.width < 1) continue;
        const l = lineas.find((x) => Math.abs(x.y - q.top) < salto);
        if (l) { l.izq = Math.min(l.izq, q.left); l.der = Math.max(l.der, q.right); }
        else lineas.push({ y: q.top, izq: q.left, der: q.right });
      }
    }
    if (lineas.length < 2) continue;
    lineas.sort((a, b) => a.y - b.y);
    const llenos = lineas.slice(0, -1);
    medidos++;
    renglones += llenos.length;
    const mayor = Math.max(...llenos.map((l) => l.der - l.izq)) / letra;
    ancho = Math.max(ancho, mayor);
    const texto = bloque.innerText.replace(/\s+/g, ' ').trim();
    if (mayor > MEDIDA + 1 / letra) malos.push(`«${texto.slice(0, 40)}…», en <${bloque.tagName.toLowerCase()}> de ${letra} px, a ${mayor.toFixed(1)} veces su letra`);
    // Caracteres por renglón lleno, solo cerca de la medida, donde están los
    // más largos.
    if (letra > raiz || mayor < MEDIDA * 0.85) continue;
    const cuenta = new Map(llenos.map((l) => [l, 0]));
    for (const t of trozos) {
      for (let i = 0; i < t.data.length; i++) {
        if (/\s/.test(t.data[i]) && (i === 0 || /\s/.test(t.data[i - 1]))) continue;
        r.setStart(t, i); r.setEnd(t, i + 1);
        const q = [...r.getClientRects()].find((x) => x.width > 0);
        const l = q && llenos.find((x) => Math.abs(x.y - q.top) < salto);
        if (l) cuenta.set(l, cuenta.get(l) + 1);
      }
    }
    const caracteres = Math.max(...cuenta.values());
    if (letra < raiz) pequena = Math.max(pequena, caracteres);
    else cuerpo = Math.max(cuerpo, caracteres);
  }
  return { malos, medidos, renglones, ancho, pequena, cuerpo };
};

console.log('\n— Ningún renglón de texto corrido pasa de 42 veces su letra —');
{
  let pantallas = 0, medidos = 0, renglones = 0, ancho = 0, pequena = 0, cuerpo = 0;
  for (const [rol, fase, rutas, { antes, luego } = {}] of RECORRIDOS) {
    const page = await nuevaSesion({ viewport: { width: ANCHOS[0], height: 900 }, etiqueta: `medida ${rol ?? 'portada'}` });
    if (antes) await antes(page);
    if (rol) await entrar(page, rol, fase);
    if (luego) { await luego(page); await quieto(page); }
    for (const ruta of rutas) {
      await page.setViewportSize({ width: ANCHOS[0], height: 900 });
      await page.goto(URL + ruta); await quieto(page);
      // Despliega lo plegado: la ayuda, las reglas de la sala, el ejemplo de
      // cada lista y cada «Por qué».
      await abrirLoPlegado(page);
      pantallas++;
      const malos = new Map();
      for (const a of ANCHOS) {
        await alAncho(page, a, 900);
        const m = await page.evaluate(RENGLONES, MEDIDA);
        medidos += m.medidos; renglones += m.renglones;
        ancho = Math.max(ancho, m.ancho); pequena = Math.max(pequena, m.pequena); cuerpo = Math.max(cuerpo, m.cuerpo);
        for (const x of m.malos) malos.set(x, [...(malos.get(x) ?? []), a]);
      }
      ok(malos.size === 0,
         `${rol ? rol + ', ' : ''}${ruta}: ningún renglón pasa de ${MEDIDA} veces su letra a ${ANCHOS.join(', ')} px`
         + (malos.size ? `: ${[...malos].slice(0, 4).map(([x, en]) => `${x} [${en.join(', ')}]`).join('; ')}` : ''));
    }
    await page.close();
  }
  ok(pantallas >= 30 && renglones > 2500,
     `en total, ${renglones} renglones llenos de ${medidos} bloques en ${pantallas} pantallas, y el más ancho, de ${ancho.toFixed(1)} veces su letra`);
  ok(pequena > 0 && pequena <= cuerpo,
     `y la letra pequeña no va a más caracteres por renglón que la del cuerpo: ${pequena} el renglón más largo, y ${cuerpo} en la del cuerpo`);
}

await fin();
