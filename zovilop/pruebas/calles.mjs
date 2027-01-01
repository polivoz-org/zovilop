// Ningún texto justificado se queda en una caja estrecha.
//
// En una columna estrecha, justificar abre calles: huecos blancos que bajan por
// el párrafo. La hoja de estilos no justifica por debajo de 40rem de pantalla ni
// en contenedores de menos de 24rem; esta es la otra mitad de la regla: todo
// bloque justificado tiene sitio para unas cincuenta y cinco letras por renglón
// en su propia letra (veintisiete veces su tamaño).
//
// Exige también `hyphens: auto`, mirando la declaración y no el resultado: no
// todo Chromium de las pruebas trae diccionario.
//
// Una caja ceñida a su contenido mide lo que su texto, y la serif de respaldo es
// más estrecha: va con las que dependen de la máquina.
import { URL, svc, abrirNavegador, quieto, dosFotogramas } from './comun.mjs';

const { ok, nuevaSesion, ir, fin } = await abrirNavegador();

// 640: primero que justifica; 768 y 1024: cambian las rejillas; 1280:
// escritorio.
const ANCHOS = [640, 768, 1024, 1280];

// Las tres lecturas largas justifican: ahí ha de haber cajas que medir, a cada
// ancho. Sin ese mínimo, la regla aprobaría aunque no midiera nada.
const LECTURAS = ['/#/metodologia', '/#/manifiesto', '/#/manual'];

// Las demás pantallas hoy no justifican nada: se recorren como red, por si
// alguna empieza a hacerlo, y cada aserción dice cuántas cajas midió.
const RECORRIDOS = [
  ['Participante', 'Votación', ['/#/panel', '/#/votar', '/#/publicar', '/#/comunicacion', '/#/ayuda',
    '/#/mi-perfil']],
  // Con la cuenta activada, para que la sala de votación sirva un duelo.
  ['Participante', 'Votación', ['/#/panel', '/#/votar'], (s) => s.activarConCodigo('123456') === 'ok'],
  // Transparencia con resultados, para que sus documentos tengan contenido.
  ['Participante', 'Clasificación', ['/#/panel', '/#/auditoria#participantes', '/#/auditoria#contribuciones',
    '/#/auditoria#comparaciones', '/#/auditoria#referentes', '/#/auditoria#administracion']],
  ['Gestor', 'Registro', ['/#/panel', '/#/verificacion']],
  ['Anfitrión', 'Verificación', ['/#/panel', '/#/espacio', '/#/permisos']],
  ['Técnico', null, ['/#/panel', '/#/espacios']],
  ['Propietario', null, ['/#/panel', '/#/servicio', '/#/permisos', '/#/comunicacion']]
];

// Los bloques justificados sin sitio para cincuenta y cinco letras. De cada
// trozo de texto se sube a la caja que forma sus renglones (la primera que no
// es `inline` ni `contents`), que es la que reparte los huecos.
const LETRAS = 27;
const medir = (page) => page.evaluate((letras) => {
  const vistas = new Set();
  const estrechas = [];
  const enteras = [];
  let medidas = 0;
  const textos = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let t = textos.nextNode(); t; t = textos.nextNode()) {
    if (!t.textContent.trim()) continue;
    let caja = t.parentElement;
    while (caja && /^(inline|contents)$/.test(getComputedStyle(caja).display)) caja = caja.parentElement;
    if (!caja || vistas.has(caja)) continue;
    vistas.add(caja);
    const estilo = getComputedStyle(caja);
    if (estilo.textAlign !== 'justify') continue;
    const ancho = caja.clientWidth - parseFloat(estilo.paddingLeft) - parseFloat(estilo.paddingRight);
    const letra = parseFloat(estilo.fontSize);
    // Fuera lo que no se pinta y los textos de un píxel (lectores de pantalla).
    if (ancho <= 1) continue;
    medidas++;
    const cual = `<${caja.tagName.toLowerCase()}> «${caja.textContent.trim().replace(/\s+/g, ' ').slice(0, 50)}»`;
    if (estilo.hyphens !== 'auto') enteras.push(`${cual} (hyphens: ${estilo.hyphens})`);
    if (ancho >= letras * letra) continue;
    estrechas.push(`<${caja.tagName.toLowerCase()}> de ${Math.round(ancho)} px con letra de ${letra} «${caja.textContent.trim().replace(/\s+/g, ' ').slice(0, 50)}»`);
  }
  return { estrechas, enteras, medidas };
}, LETRAS);

// Una carga por pantalla y, dentro, los cuatro anchos: cambiar el ancho no
// recarga la aplicación. Con `exigir`, cada pantalla ha de tener alguna caja
// justificada que medir a cada ancho.
const recorrer = async (page, rutas, etiqueta, { exigir = false } = {}) => {
  const halladas = new Map();
  const enteras = new Map();
  let medidas = 0;
  const anotar = (mapa, ruta, e, ancho) => {
    const clave = `${ruta || 'acceso'}: ${e}`;
    mapa.set(clave, [...(mapa.get(clave) || []), ancho]);
  };
  for (const ruta of rutas) {
    if (ruta) {
      await page.goto(URL + ruta); await quieto(page);
    }
    const porAncho = [];
    for (const ancho of ANCHOS) {
      await page.setViewportSize({ width: ancho, height: 900 });
      // Dos fotogramas: el que aplica el ancho y el siguiente, por si algo se
      // recoloca.
      await dosFotogramas(page);
      const m = await medir(page);
      for (const e of m.estrechas) anotar(halladas, ruta, e, ancho);
      for (const e of m.enteras) anotar(enteras, ruta, e, ancho);
      porAncho.push(m.medidas);
      medidas += m.medidas;
    }
    if (exigir) {
      ok(porAncho.every((n) => n > 0),
         `${ruta}: hay texto justificado que medir a cada ancho (${ANCHOS.map((a, i) => `${porAncho[i]} cajas a ${a}`).join(', ')})`);
    }
  }
  const lista = (mapa) => [...mapa].map(([e, anchos]) => `${e} a ${anchos.join(', ')}`);
  const estrechas = lista(halladas), sinPartir = lista(enteras);
  const cuantas = medidas === 0 ? 'sin ninguna caja justificada que medir' : `${medidas} cajas justificadas medidas`;
  ok(estrechas.length === 0,
     `${etiqueta}: ningún texto justificado en un renglón de menos de ${LETRAS} veces su letra (${cuantas} en ${ANCHOS.length} anchos)`
     + (estrechas.length ? ', menos\n      ' + estrechas.join('\n      ') : ''));
  ok(sinPartir.length === 0,
     `  y todo lo justificado puede partir palabras${sinPartir.length ? ', menos\n      ' + sinPartir.join('\n      ') : ''}`);
};

console.log('\n— Ningún texto justificado se queda en una columna estrecha —');
{
  // Las tres lecturas, que justifican: medir algo en ellas es obligado.
  const page = await ir('Participante', 'Votación', null, { viewport: { width: ANCHOS[0], height: 900 }, etiqueta: 'lecturas' });
  await recorrer(page, LECTURAS, `Las ${LECTURAS.length} lecturas`, { exigir: true });
  await page.close();
}

console.log('\n— Y como red, las demás pantallas, que hoy no justifican nada —');
{
  // La puerta primero, aún sin sesión.
  const page = await nuevaSesion({ viewport: { width: ANCHOS[0], height: 900 }, etiqueta: 'acceso' });
  await recorrer(page, [null], 'La pantalla de acceso');
  await page.close();
}
for (const [rol, fase, rutas, preparar] of RECORRIDOS) {
  const page = await ir(rol, fase, null, { viewport: { width: ANCHOS[0], height: 900 }, etiqueta: rol });
  if (preparar) ok(await svc(page, preparar), `${rol} en ${fase}: la cuenta se activa antes de recorrer`);
  await recorrer(page, rutas, `${rol}${fase ? ' en ' + fase : ''}${preparar ? ' y con la cuenta activa' : ''}, sus ${rutas.length} pantallas`);
  await page.close();
}

// El justificado es lo que se hace por omisión, y cede: lo que pide otra
// alineación la conserva, y la entradilla, que apenas llena dos renglones, va
// en bandera. Sin capa, la regla ganaría a cualquier utilidad de alineación.
console.log('\n— Lo que pide otra alineación la conserva —');
{
  const page = await nuevaSesion({ viewport: { width: 1280, height: 900 }, etiqueta: 'lectura' });
  for (const ruta of ['/#/metodologia', '/#/manifiesto']) {
    await page.goto(URL + ruta); await quieto(page);
    const d = await page.evaluate(() => {
      const lectura = document.querySelector('.lectura-larga');
      const alinea = (el) => getComputedStyle(el).textAlign;
      const pide = Object.fromEntries(['text-left', 'text-center', 'text-right'].map((c) => {
        const p = document.createElement('p'); p.className = c; p.textContent = 'Prueba.';
        lectura.append(p);
        const a = alinea(p); p.remove();
        return [c, a];
      }));
      return {
        pide,
        entradilla: [...lectura.querySelectorAll('header p.text-entradilla')].map(alinea),
        resultado: document.querySelector('[data-resultado]') && alinea(document.querySelector('[data-resultado]')),
        // El cuerpo: los párrafos del ensayo, también los del bloque que
        // cierra el manifiesto (el último punto y la fuente de su cita).
        cuerpo: [...lectura.querySelectorAll(':scope > p, :scope > [data-cierre-del-manifiesto] > p')].map(alinea)
      };
    });
    ok(d.pide['text-left'] === 'left' && d.pide['text-center'] === 'center' && d.pide['text-right'] === 'right',
       `${ruta}: un párrafo que pide su alineación la tiene (${Object.values(d.pide).join(', ')})`);
    ok(d.entradilla.length === 1 && d.entradilla[0] !== 'justify', `  la entradilla va en bandera (${d.entradilla.join(', ') || '—'})`);
    if (ruta === '/#/metodologia') ok(d.resultado === 'left', `  y el resultado de la calculadora, a la izquierda, como pide (${d.resultado})`);
    ok(d.cuerpo.length >= 4 && d.cuerpo.every((a) => a === 'justify'),
       `  mientras el cuerpo sigue justificado (${d.cuerpo.length} párrafos)`);
  }
  await page.close();
}

await fin();
