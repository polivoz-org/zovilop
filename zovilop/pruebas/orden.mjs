// El tabulador y el lector de pantalla siguen el orden que se ve, y en ninguna
// pantalla saltan atrás (WCAG 2.4.3 y 1.3.2).
//
// Se recorre con el tabulador cada pantalla a 1400 y a 390 px y en un teléfono
// tumbado. Un salto atrás es pasar a algo que se ve encima en su columna o a la
// izquierda en su renglón, dentro de lo que corre con la página o de una misma
// barra clavada. El orden lo da el documento: colocar con la rejilla o con
// `order` separa lo que se ve de lo que se tabula.
//
// El recorrido acaba saliendo de la página o volviendo al primer control. Si
// vuelve a otro ya visto, el foco queda atrapado (WCAG 2.1.2).
//
// Lo que se oye, igual: en `main`, ninguna pieza de texto anterior en el
// documento se ve debajo de una posterior en su columna. No cuenta lo que no se
// ve ni lo clavado. Excepción deliberada: en la ficha de Referentes la
// contribución va arriba y sus cifras se oyen antes, en el orden de la tabla.
import { URL, quieto, entrar, activarCuenta, abrirNavegador, tabularDesdeAntes } from './comun.mjs';

const { ok, nuevaSesion, fin } = await abrirNavegador();

// El control enfocado y el anterior, medidos a la vez porque lo que corre con
// la página se mueve junto. Cada uno, con su barra clavada si va en una; un
// control escondido que pinta su rótulo se mide en el rótulo. La marca de cada
// control no se repite: la barra sigue montada de una pantalla a otra.
const mirar = (anterior) => {
  const nuevo = () => String(window.__ordenVisto = (window.__ordenVisto ?? 0) + 1);
  const clavado = (e) => {
    for (let x = e; x && x !== document.documentElement; x = x.parentElement) {
      const s = getComputedStyle(x);
      if (s.position === 'fixed' || (s.position === 'sticky' && (s.top !== 'auto' || s.bottom !== 'auto'))) {
        x.dataset.ordenBarra ??= nuevo();
        return x.dataset.ordenBarra;
      }
    }
    return 'página';
  };
  const caja = (e) => {
    let r = e.getBoundingClientRect();
    if ((r.width < 2 || r.height < 2) && e.labels?.length) r = e.labels[0].getBoundingClientRect();
    return { l: r.left, t: r.top, r: r.right, b: r.bottom, visible: r.width >= 2 && r.height >= 2 };
  };
  const nombre = (e) => (e.getAttribute('aria-label') || e.textContent || e.getAttribute('placeholder') || e.id || e.tagName)
    .replace(/\s+/g, ' ').trim().slice(0, 40);
  const f = document.activeElement;
  if (!f || f === document.body) return { id: null };
  f.dataset.orden ??= nuevo();
  const p = anterior ? document.querySelector(`[data-orden="${anterior}"]`) : null;
  return { id: f.dataset.orden, en: clavado(f), caja: caja(f), nombre: nombre(f),
           previo: p ? { en: clavado(p), caja: caja(p), nombre: nombre(p) } : null };
};

// Las piezas de texto de `main`, en el orden del documento, con lo que se ve de
// cada una: su caja, recortada por lo que la contiene (lo que solo se oye mide
// un píxel y recorta el resto). Y las que se oyen antes y se ven después: con
// otra más adelante entera encima, en su columna. Las de la ficha de
// Referentes, aparte.
const lectura = () => {
  const main = document.querySelector('main');
  const clavado = (e) => {
    for (let x = e; x && x !== document.documentElement; x = x.parentElement) {
      const s = getComputedStyle(x);
      if (s.position === 'fixed' || (s.position === 'sticky' && (s.top !== 'auto' || s.bottom !== 'auto'))) return true;
    }
    return false;
  };
  const visto = (e, c) => {
    if (getComputedStyle(e).visibility !== 'visible') return null;
    let { left: l, top: t, right: r, bottom: b } = c;
    for (let x = e; x && x !== document.documentElement; x = x.parentElement) {
      const s = getComputedStyle(x);
      if (Number(s.opacity) === 0 || /inset\(50%\)/.test(s.clipPath)) return null;
      const q = x.getBoundingClientRect();
      if (s.overflowX !== 'visible') { l = Math.max(l, q.left); r = Math.min(r, q.right); }
      if (s.overflowY !== 'visible') { t = Math.max(t, q.top); b = Math.min(b, q.bottom); }
    }
    return r - l >= 2 && b - t >= 2 ? { l, t, r, b } : null;
  };
  const piezas = [];
  const textos = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
  for (let n = textos.nextNode(); n; n = textos.nextNode()) {
    const e = n.parentElement;
    if (!n.data.trim() || e.closest('[aria-hidden="true"]') || clavado(e)) continue;
    const rango = document.createRange();
    rango.selectNodeContents(n);
    const caja = visto(e, rango.getBoundingClientRect());
    if (caja) piezas.push({ ...caja, texto: n.data.replace(/\s+/g, ' ').trim().slice(0, 30), fila: e.closest('tr'), principal: !!e.closest('td[data-principal]') });
  }
  const alReves = [];
  let ficha = 0;
  for (const [i, a] of piezas.entries()) {
    const b = piezas.slice(i + 1).find(b => b.b <= a.t + 0.5 && Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1);
    if (!b) continue;
    if (b.principal && b.fila === a.fila) ficha++;
    else alReves.push(`«${a.texto}» antes que «${b.texto}»`);
  }
  const enFichas = [...main.querySelectorAll('td[data-principal]')]
    .some(td => getComputedStyle(td).order === '-1' && visto(td, td.getBoundingClientRect()));
  return { piezas: piezas.length, alReves, ficha, enFichas };
};

// Atrás: encima en su columna, o a la izquierda en su renglón. Columna y
// renglón, por solape de más de un píxel; encima y a la izquierda, entero.
const atras = (a, b) => {
  const enColumna = Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1;
  const enRenglon = Math.min(a.b, b.b) - Math.max(a.t, b.t) > 1;
  return (enColumna && b.b <= a.t + 0.5) || (enRenglon && b.r <= a.l + 0.5);
};

// Recorre la página desde el principio del documento hasta que el foco sale de
// ella. Quitar el foco no basta: el tabulador seguiría desde donde estaba.
const recorrer = async (page) => {
  await page.evaluate(() => {
    document.querySelectorAll('[data-orden]').forEach((e) => delete e.dataset.orden);
    scrollTo(0, 0);
  });
  await tabularDesdeAntes(page, null, { pulsar: false });
  const vistos = new Set();
  const saltos = [];
  let anterior = null;
  let fin = 'sin acabar';
  for (let pasos = 0; pasos < 300; pasos++) {
    await page.keyboard.press('Tab');
    const m = await page.evaluate(mirar, anterior);
    if (m.id === null) { fin = 'saliendo'; break; }
    if (vistos.has(m.id)) { fin = m.id === [...vistos][0] ? 'dando la vuelta' : `volviendo a «${m.nombre}»`; break; }
    vistos.add(m.id);
    const p = m.previo;
    if (p && p.en === m.en && p.caja.visible && m.caja.visible && atras(p.caja, m.caja)) {
      saltos.push(`de «${p.nombre}» a «${m.nombre}»`);
    }
    anterior = m.id;
  }
  return { saltos, recorridos: vistos.size, fin };
};

// Que el detector detecta: dos botones al revés en su renglón y dos al revés en
// su columna, puestos con `flex-direction`, y dos en su orden. Y el foco que no
// sale: el último botón de otra fila lo devuelve al segundo. Y lo que se oye al
// revés: dos párrafos invertidos con `flex-direction`, y no lo que solo se oye
// ni lo transparente.
console.log('\n— El detector caza el salto atrás, en el renglón y en la columna, la trampa y la lectura al revés —');
{
  const page = await nuevaSesion({ viewport: { width: 1400, height: 900 }, etiqueta: 'orden, detector' });
  await page.evaluate(() => {
    const prueba = document.createElement('div');
    prueba.innerHTML = `
      <div style="display:flex;flex-direction:row-reverse;gap:8px"><button>Uno</button><button>Dos</button></div>
      <div style="display:flex;flex-direction:column-reverse;gap:8px;width:120px"><button>Tres</button><button>Cuatro</button></div>
      <div style="display:flex;gap:8px"><button>Cinco</button><button>Seis</button></div>`;
    document.body.replaceChildren(prueba);
  });
  const d = await recorrer(page);
  ok(d.recorridos === 6 && d.saltos.length === 2 && d.saltos.join() === 'de «Uno» a «Dos»,de «Tres» a «Cuatro»',
     `de los ${d.recorridos} botones, salta atrás de «Uno» a «Dos», a su izquierda, y de «Tres» a «Cuatro», encima, y nada más: ${d.saltos.join('; ') || 'ninguno'}`);
  ok(['saliendo', 'dando la vuelta'].includes(d.fin), `y el recorrido acaba ${d.fin}`);

  await page.evaluate(() => {
    const fila = document.createElement('div');
    fila.innerHTML = '<button>Siete</button><button>Ocho</button><button>Nueve</button><button>Diez</button>';
    fila.lastElementChild.addEventListener('keydown', (e) => {
      if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); fila.children[1].focus(); }
    });
    document.body.replaceChildren(fila);
  });
  const t = await recorrer(page);
  ok(t.recorridos === 4 && t.fin === 'volviendo a «Ocho»',
     `y si «Diez» devuelve el foco a «Ocho», el recorrido no sale: ${t.recorridos} botones, acaba ${t.fin}`);

  await page.evaluate(() => {
    const prueba = document.createElement('main');
    prueba.innerHTML = `
      <div style="display:flex;flex-direction:column-reverse"><p>Primero</p><p>Segundo</p></div>
      <div style="display:flex;flex-direction:column-reverse"><p class="sr-only">Oído</p><p style="opacity:0">Transparente</p><p>Tercero</p></div>
      <p>Cuarto</p><p>Quinto</p>`;
    document.body.replaceChildren(prueba);
  });
  const l = await page.evaluate(lectura);
  ok(l.piezas === 5 && l.alReves.join() === '«Primero» antes que «Segundo»',
     `y de ${l.piezas} piezas a la vista, «Primero» se oye antes y se ve debajo de «Segundo», y nada más: ${l.alReves.join('; ') || 'ninguna'}`);
  await page.close();
}

// Las pantallas, por rol: cada una con lo que hace falta para verla entera.
const salaAbierta = async (page) => { await activarCuenta(page); await quieto(page); };
const CASOS = [
  { rol: 'Participante', fase: 'Votación', rutas: [['/#/panel'], ['/#/votar', salaAbierta], ['/#/auditoria'], ['/#/auditoria#comparaciones'],
    ['/#/mi-perfil'], ['/#/ayuda'], ['/#/comunicacion'], ['/#/comunicacion#directorio'], ['/#/manual/participante']] },
  { rol: 'Participante', fase: 'Publicación', rutas: [['/#/publicar', salaAbierta]] },
  { rol: 'Participante', fase: 'Clasificación', rutas: [['/#/panel'], ['/#/auditoria#referentes'], ['/#/auditoria#contribuciones'],
    ['/#/auditoria#comparaciones'], ['/#/votar']] },
  { rol: 'Gestor', fase: 'Votación', rutas: [['/#/panel-gestor'], ['/#/verificacion'], ['/#/auditoria#administracion']] },
  { rol: 'Anfitrión', fase: 'Votación', rutas: [['/#/panel-anfitrion'], ['/#/espacio'], ['/#/permisos'], ['/#/comunicacion#avisos']] },
  { rol: 'Técnico', fase: null, rutas: [['/#/panel-tecnico'], ['/#/espacios']] },
  { rol: 'Propietario', fase: null, rutas: [['/#/panel-propietario'], ['/#/servicio']] },
  { rol: null, fase: null, rutas: [['/#/'], ['/#/login'], ['/#/metodologia'], ['/#/manifiesto']] }
];
const VENTANAS = [[1400, 900], [390, 844], [667, 375]];

for (const caso of CASOS) {
  console.log(`\n— ${caso.rol ?? 'Sin sesión'}${caso.fase ? ', en ' + caso.fase : ''}: el lector y el tabulador no saltan atrás —`);
  for (const [ancho, alto] of VENTANAS) {
    const page = await nuevaSesion({ viewport: { width: ancho, height: alto }, etiqueta: `orden, ${caso.rol ?? 'sin sesión'}` });
    if (caso.rol) await entrar(page, caso.rol, caso.fase);
    for (const [ruta, preparar] of caso.rutas) {
      await page.goto(URL + ruta); await quieto(page);
      if (preparar) await preparar(page);
      // Se mide la pantalla pedida, no la que un guardián pusiera en su lugar.
      const llegada = await page.evaluate(() => '/' + location.hash);
      if (llegada !== ruta) ok(false, `a ${ancho} × ${alto}, ${ruta} lleva a ${llegada}: se mediría otra pantalla`);
      await page.evaluate(() => scrollTo(0, 0));
      // Encendida: al navegar, la pantalla se apaga hasta pintarse el destino.
      // Quieta no basta: leída a medias, todo sale invisible.
      await page.waitForFunction(() => {
        const c = document.querySelector('[data-pantalla]');
        return !c || Number(getComputedStyle(c).opacity) === 1;
      }, undefined, { timeout: 10_000 }).catch(() => {});
      const l = await page.evaluate(lectura);
      ok(l.piezas > 5 && !l.alReves.length && (l.enFichas ? l.ficha > 0 : l.ficha === 0),
         `a ${ancho} × ${alto}, ${ruta.slice(2) || '/'}: ${l.piezas} piezas de texto, ninguna se oye antes y se ve después`
         + (l.enFichas ? `, salvo las ${l.ficha} cifras de la ficha de Referentes` : '')
         + (l.alReves.length ? `; al revés, ${l.alReves.slice(0, 5).join(' · ')}` : ''));
      const d = await recorrer(page);
      ok(d.recorridos > 3 && ['saliendo', 'dando la vuelta'].includes(d.fin) && !d.saltos.length,
         `y ${d.recorridos} controles, acaba ${d.fin}, sin saltos atrás${d.saltos.length ? '; saltan ' + d.saltos.join(' · ') : ''}`);
    }
    await page.close();
  }
}

await fin();
