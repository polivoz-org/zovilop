// Con el dedo, todo lo que se pulsa suelto mide 44 × 44 px como poco, y
// ninguna diana pisa lo que se ve de otra.
//
// En el teléfono y en la tableta (`pointer: coarse`, la variante `dedo` de
// styles.css), el objetivo táctil es de 44 × 44 px (WCAG 2.5.5):
//   - lo que tiene caja crece a la vista (el botón de 36, el filtro, la
//     pestaña, el campo, los mandos de la DEMO);
//   - lo que se lee como texto (un enlace suelto, la nota «Por qué», la ficha
//     de un número, la marca) crece por fuera y sin verse (`diana`);
//   - las listas apretadas se espacian.
//
// Aquí se mide, con el dedo, en las vistas de los cinco roles y sin sesión, a
// cinco tamaños: un teléfono y una tableta, de pie y tumbados, y el teléfono
// más estrecho. Desde el centro de cada cosa que se pulsa, hasta dónde un toque
// da en ella, que ha de llegar a 44 en los dos sentidos; y que ninguna diana
// ajena le quite ninguno de veinticinco puntos de su caja.
//
// Lo que va dentro del texto corrido (un enlace en una frase) no crece, como en
// WCAG, pero ninguna diana lo pisa; lo tapado por algo que flota encima (un menú
// abierto) no cuenta. Lo que va dentro de un campo (la cruz del buscador) no
// crece: se pulsa por fuera, sin quitarle nada al campo. Con el ratón, todo
// sigue a su medida.
//
// Y dos toques seguidos en lo que se pulsa no han de ampliar la página, como
// hace Safari en el iPhone donde nada se lo impide.
//
// También se pulsa de verdad en la diana, fuera de la caja. Primero, el
// detector se prueba con casos puestos a propósito.
import { URL, entrar, activarCuenta, abrirNavegador, quieto, sinCuota, svc, transicionesAcabadas } from './comun.mjs';

const { ok, nuevaSesion, ir, fin } = await abrirNavegador({ width: 390, height: 844 });

// Al medio píxel: se mide a pasos de 0,5 px desde el centro.
const OBJETIVO = 44, PASO = 0.5;

// Lo que se pulsa en la página (o en `dentro`). De cada cosa:
//   - hasta dónde un toque da en ella desde su centro;
//   - cuántos de veinticinco puntos de su caja, a 2 px del borde, le quita la
//     diana de otra (un punto fuera de la caja de quien lo quita y de lo suyo:
//     si cae dentro, es algo que flota encima).
// Un radio o una casilla se miden por su rótulo. Quedan fuera lo inerte o
// inhabilitado, lo que no se ve y lo tapado (su centro, bajo la caja de otra
// cosa). De lo que va en el texto (en línea y con letras o cifras de su bloque
// fuera de él y de otro control: una frase, aunque baje solo de renglón), solo
// lo que le quitan en su primer renglón.
const MEDIR = (dentro) => {
  const SEL = 'a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button], [role=tab], [role=link], [role=menuitem], [role=switch], [role=checkbox], [role=radio], [tabindex]:not([tabindex="-1"])';
  const raiz = dentro ? document.querySelector(dentro) : document;
  const enLinea = (x) => /^(inline|contents)/.test(getComputedStyle(x).display);
  const bloqueDe = (n) => { let x = n.parentElement; while (x && enLinea(x)) x = x.parentElement; return x; };
  const enTexto = (e) => {
    if (!getComputedStyle(e).display.startsWith('inline')) return false;
    const bloque = bloqueDe(e);
    if (!bloque) return false;
    const w = document.createTreeWalker(bloque, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      if (e.contains(n) || !/[\p{L}\p{N}]/u.test(n.textContent)) continue;
      const p = n.parentElement;
      if (bloqueDe(n) !== bloque || p.closest('.sr-only, [aria-hidden="true"]') || p.closest(SEL) || !p.checkVisibility({ visibilityProperty: true })) continue;
      return true;
    }
    return false;
  };
  const dentroDe = (q, x, y) => x >= q.left && x <= q.right && y >= q.top && y <= q.bottom;
  const x0 = scrollX, y0 = scrollY;
  const vistos = new Set(), cosas = [];
  for (let e of raiz.querySelectorAll(SEL)) {
    if (e.closest('[inert], [aria-hidden="true"]') || e.matches(':disabled, [aria-disabled="true"]')) continue;
    if (e.matches('input[type=radio], input[type=checkbox]')) e = e.closest('label') ?? (e.id ? document.querySelector(`label[for="${e.id}"]`) : null) ?? e;
    if (vistos.has(e)) continue;
    vistos.add(e);
    if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const r0 = e.getBoundingClientRect();
    if (r0.width < 2 || r0.height < 2) continue;
    const nombre = (e.getAttribute('aria-label') || e.textContent || e.value || e.getAttribute('placeholder') || e.tagName).replace(/\s+/g, ' ').trim().slice(0, 40);
    const texto = enTexto(e);
    e.scrollIntoView({ block: 'center', inline: 'center' });
    const r = e.getClientRects()[0], q = texto ? r : e.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const control = e.matches('label') ? e.control : null;
    const suya = (x, y) => { const t = document.elementFromPoint(x, y); return !!t && (e.contains(t) || (!!control && control.contains(t))); };
    // Lo que hay en el punto lo tapa con su caja (o con la de algo suyo hasta
    // el antepasado común): un menú, una hoja. Una diana ajena, no: cae fuera
    // de la caja de su dueño.
    const tapado = (x, y) => {
      for (let t = document.elementFromPoint(x, y); t && !t.contains(e); t = t.parentElement) if (dentroDe(t.getBoundingClientRect(), x, y)) return true;
      return false;
    };
    if (!suya(cx, cy) && tapado(cx, cy)) continue;
    const tramo = (dx, dy) => { let k = 0; while (k < 40 && suya(cx + dx * (k + 0.5), cy + dy * (k + 0.5))) k += 0.5; return k; };
    const centro = suya(cx, cy);
    const alto = centro ? tramo(0, -1) + tramo(0, 1) + 0.5 : 0, ancho = centro ? tramo(-1, 0) + tramo(1, 0) + 0.5 : 0;
    let quitados = 0, ladron = '';
    for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
      const x = q.left + 2 + (q.width - 4) * i / 4, y = q.top + 2 + (q.height - 4) * j / 4;
      if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight || suya(x, y)) continue;
      const otro = document.elementFromPoint(x, y)?.closest(SEL);
      if (otro && !tapado(x, y)) { quitados++; ladron ||= (otro.getAttribute('aria-label') || otro.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 30); }
    }
    cosas.push({ nombre, texto, alto, ancho, quitados, ladron });
  }
  scrollTo(x0, y0);
  return cosas;
};

// De lo que va en el texto no se juzga la medida.
const juzgar = (c) => ({
  texto: c.texto,
  corta: !c.texto && (c.alto < OBJETIVO - PASO || c.ancho < OBJETIVO - PASO),
  pisada: c.quitados > 0
});
// Lo que se pulsa y deja que dos toques amplíen la página. Chromium no amplía
// una hecha para el teléfono, así que se mira lo declarado (`touch-action`).
const AMPLIAN = () => [...document.querySelectorAll('a, button, label, summary, select, [data-duelo]')]
  .filter((e) => getComputedStyle(e).touchAction === 'auto')
  .map((e) => (e.getAttribute('aria-label') || e.textContent).replace(/\s+/g, ' ').trim().slice(0, 40));
const decir = (c) => `«${c.nombre}», ${String(c.alto).replace('.', ',')} × ${String(c.ancho).replace('.', ',')}${c.quitados ? `, ${c.quitados} de sus puntos bajo «${c.ladron}»` : ''}`;

// Abre un menú o una hoja, y espera a que acabe de entrar: a medio camino, su
// caja aún no tapa lo que tapará.
const clic = (sel) => async (page) => {
  await page.locator(sel).first().click();
  await quieto(page);
  await transicionesAcabadas(page);
};
// Deja un campo cambiado y sin guardar, con su barra clavada: con una cifra que
// no vale, dice además qué queda por revisar.
const cambiar = (campo, valor) => async (page) => {
  await page.locator(campo).fill(valor);
  await page.locator(campo).blur();
  await quieto(page);
};
// Lo que solo se ve de vez en cuando: el redactor con un borrador recuperado;
// el borrador que no llegó a firmarse antes del cierre; el aviso general de
// que no se guarda; un Inicio con un aviso de la casa y una visita por leer, y
// un ámbito con una excepción.
const recuperarElBorrador = async (page) => {
  const campo = page.locator('app-redaccion textarea');
  const abrir = async () => { await page.getByRole('button', { name: /^Escribir a / }).first().click(); await campo.waitFor(); };
  await abrir();
  await campo.fill('Te espero a las siete.');
  await page.keyboard.press('Escape'); await campo.waitFor({ state: 'detached' });
  await abrir(); await quieto(page);
};
const cerrarSinFirmar = async (page) => {
  await svc(page, (s) => { s.guardarBorradorPropio('Una propuesta sin firmar.', null); s.viajarDias(s.diasDeFase()); });
  await quieto(page);
};
const dejarSinSitio = async (page) => {
  await sinCuota(page);
  await svc(page, (s) => s.guardarBorradorPropio('Otra propuesta.', null));
  await page.locator('[data-guardado-fallido]').waitFor(); await quieto(page);
};
const recibirAvisoYVisita = async (page) => {
  await svc(page, (s) => {
    const suya = s._sesion();
    s.entrarConRol('Anfitrión', suya.comicio); s.avisar('El jueves no hay ensayo.', 'casa');
    s.entrarConRol('Técnico'); s.visitarComicio(suya.comicio, 'Revisión de soporte'); s.terminarVisita();
    s._sesion.set(suya);
  });
  await page.locator('[data-avisos-por-leer]').waitFor(); await quieto(page);
};
const exceptuar = async (page) => {
  await page.locator('[data-excepcion]').selectOption({ index: 1 });
  await clic('button[aria-label^="Sacar a"]')(page);
};
// La hoja del día, que en una ventana ancha es una banda y está ya abierta. Con
// ella se mide solo lo suyo: lo de debajo ya se midió sin ella, y su borde
// puede tapar medio control.
const abrirElDia = async (page) => {
  const chapa = '[data-desplegar-dia]';
  if (await page.locator(chapa).getAttribute('aria-expanded') !== 'true') await clic(chapa)(page);
};
const VISITAS = [
  { rol: null, rutas: ['/', '/login', '/manual/inexistente'] },
  { rol: 'Participante', fase: 'Votación', activar: true, rutas: ['/panel', ['/panel', 'la hoja del día de la DEMO', abrirElDia, '#dia-demo'],
    ['/panel', 'el menú de la cuenta', clic('button[aria-label$=": tu cuenta"]')], '/votar', '/comunicacion', '/comunicacion#participantes', '/mi-perfil', '/ayuda',
    '/manual/indice', '/manual/participante', '/manual/participante?buscar=firma', '/metodologia', '/manifiesto', '/auditoria', '/auditoria#participantes', '/auditoria#referentes',
    ['/comunicacion#participantes', 'un borrador en el redactor', recuperarElBorrador, 'dialog'],
    ['/comunicacion#participantes', 'una búsqueda que sale en otro grupo', cambiar('#buscar-personas', 'Lucía Méndez')],
    ['/comunicacion#participantes', 'una palabra de más en la búsqueda', cambiar('#buscar-personas', 'Pérez zzzz')]] },
  { rol: 'Participante', fase: 'Publicación', activar: true, rutas: ['/panel', '/publicar', ['/publicar', 'un borrador que no se firmó', cerrarSinFirmar],
    ['/panel', 'el aviso de que no se guarda', dejarSinSitio]] },
  { rol: null, rutas: ['/manual/participante'] },
  { rol: 'Participante', fase: 'Clasificación', activar: true, rutas: ['/panel', '/publicar', '/auditoria#comparaciones', '/auditoria#participantes', '/auditoria#administracion'] },
  { rol: 'Gestor', fase: 'Verificación', rutas: ['/panel-gestor', '/verificacion', '/mi-perfil', ['/panel-gestor', 'un aviso y una visita por leer', recibirAvisoYVisita]] },
  { rol: 'Anfitrión', fase: 'Registro', rutas: ['/panel-anfitrion', '/espacio', ['/espacio', 'cambios sin guardar', cambiar('#nombre-del-comicio', 'Asamblea de otoño')],
    ['/espacio', 'una excepción en el ámbito', exceptuar], '/permisos'] },
  { rol: 'Técnico', rutas: ['/panel-tecnico', '/espacios', '/comunicacion#participantes'] },
  { rol: 'Propietario', rutas: ['/panel-propietario', '/servicio', ['/servicio', 'cambios por revisar', cambiar('#umbral-minimo', '150')], '/permisos'] }
];

console.log('\n— El detector ve lo que no llega a 44 o pisa a otro —');
{
  // Casos puestos en una página en blanco, con las clases de la aplicación:
  // el detector ha de ver en cada uno lo suyo y nada más.
  const CASOS = [
    ['un botón de 44', '<button class="boton boton-secundario boton-44">Guardar</button>', []],
    ['un botón de 36, que con el dedo mide 44', '<button class="boton boton-secundario boton-36">Copiar</button>', []],
    ['un botón de 36 que no crece', '<button class="boton boton-secundario" style="--alto-del-boton: 2.25rem">Copiar</button>', ['corta']],
    ['un enlace suelto, con su diana', '<a href="#x" class="diana">Volver a Inicio</a>', []],
    ['un enlace suelto, sin diana', '<a href="#x">Volver a Inicio</a>', ['corta']],
    ['un enlace en una frase', '<p>Una frase con <a href="#x">un enlace</a> dentro.</p>', ['texto']],
    ['un enlace en una frase, a 4 px de una diana', '<a href="#x" class="diana block w-fit">Volver</a><p class="mt-1"><a href="#x">Un enlace</a> en una frase.</p>', ['texto', 'pisada']],
    ['la ficha de un número que se pulsa', '<button class="ficha ficha-cosa ficha-enlazada">7</button>', []],
    ['dos dianas a 8 px', '<a href="#x" class="diana block w-fit">Uno</a><a href="#x" class="diana block w-fit mt-2">Dos</a>', ['corta', 'pisada']]
  ];
  const page = await nuevaSesion({ tactil: true });
  const vistos = [];
  for (const [que, html, espera] of CASOS) {
    await page.evaluate((h) => {
      document.querySelector('#banco-dedo')?.remove();
      const d = document.createElement('div');
      d.id = 'banco-dedo';
      d.style.cssText = 'position: fixed; inset: 0; z-index: 9999; padding: 120px 40px; background: var(--color-fondo); text-wrap: wrap;';
      d.innerHTML = h;
      document.body.append(d);
    }, html);
    const cosas = await page.evaluate(MEDIR, '#banco-dedo');
    const salen = ['texto', 'corta', 'pisada'].filter((p) => cosas.some((c) => juzgar(c)[p]));
    vistos.push({ que, bien: cosas.length > 0 && salen.join() === espera.join(), salen });
  }
  const mal = vistos.filter((v) => !v.bien);
  ok(mal.length === 0, `el detector ve en cada caso lo suyo y nada más (${vistos.length - mal.length} de ${vistos.length})`
    + (mal.length ? ': ' + mal.map((v) => `${v.que} → ${v.salen.join(', ') || 'nada'}`).join('; ') : ''));
  await page.close();
}

console.log('\n— Con el dedo, 44 × 44, de pie y tumbado —');
{
  const TAMANOS = [[320, 568], [390, 844], [768, 1024], [844, 390], [1180, 820]];
  // Un tamaño por pestaña, a la vez.
  const porTamano = await Promise.all(TAMANOS.map(async ([ancho, alto]) => {
    const vistas = [];
    for (const v of VISITAS) {
      const page = await nuevaSesion({ viewport: { width: ancho, height: alto }, tactil: true });
      if (v.rol) {
        await entrar(page, v.rol, v.fase);
        if (v.activar) await activarCuenta(page);
      }
      for (const entrada of v.rutas) {
        const [ruta, abierto, abrir, dentro] = Array.isArray(entrada) ? entrada : [entrada];
        await page.goto(URL + '/#' + ruta); await quieto(page);
        if (abrir) await abrir(page);
        vistas.push({ donde: `${v.rol ?? 'sin sesión'} en ${ruta}${abierto ? `, con ${abierto}` : ''}`, cosas: await page.evaluate(MEDIR, dentro), amplian: await page.evaluate(AMPLIAN) });
        if (abrir) await page.keyboard.press('Escape');
      }
      await page.close();
    }
    return { tamano: `${ancho} × ${alto}`, vistas };
  }));
  for (const { tamano, vistas } of porTamano) {
    const cosas = vistas.flatMap((v) => v.cosas.map((c) => ({ ...c, donde: v.donde }))), sueltas = cosas.filter((c) => !c.texto);
    const cortas = cosas.filter((c) => juzgar(c).corta), pisadas = cosas.filter((c) => juzgar(c).pisada);
    const amplian = vistas.flatMap((v) => v.amplian.map((nombre) => `${v.donde}: «${nombre}»`));
    ok(vistas.length >= 48 && sueltas.length >= 1000 && cortas.length === 0,
       `a ${tamano}, en ${vistas.length} vistas, las ${sueltas.length} cosas que se pulsan sueltas miden 44 × 44 como poco desde su centro`
       + (cortas.length ? ': ' + cortas.slice(0, 6).map((c) => `${c.donde}: ${decir(c)}`).join(' | ') : ''));
    ok(pisadas.length === 0, `  y ninguna diana pisa lo que se ve de otra, ni de los ${cosas.length - sueltas.length} enlaces de una frase`
       + (pisadas.length ? ': ' + pisadas.slice(0, 6).map((c) => `${c.donde}: ${decir(c)}`).join(' | ') : ''));
    ok(amplian.length === 0, '  y nada de lo que se pulsa deja que dos toques seguidos amplíen la página'
       + (amplian.length ? ` (${amplian.length} sí): ` + amplian.slice(0, 6).join(' | ') : ''));
  }
}

console.log('\n— Se pulsa en la diana, fuera de la caja —');
{
  // «Por qué», la nota del Inicio del Gestor: 24 px de alto. Un toque 8 px por
  // debajo de su caja la abre.
  const page = await ir('Gestor', 'Verificación', null, { tactil: true });
  await page.goto(URL + '/#/panel-gestor'); await quieto(page);
  const nota = page.locator('.desplegable-nota').first();
  await nota.scrollIntoViewIfNeeded();
  const caja = await nota.boundingBox();
  await page.touchscreen.tap(caja.x + caja.width / 2, caja.y + caja.height + 8);
  await quieto(page);
  // Sin diana, el toque cae en lo de debajo, que puede llevar a otra página.
  const abierta = await page.evaluate(() => document.querySelector('.desplegable-nota')?.getAttribute('aria-expanded') ?? `fuera de la página: ${location.hash}`);
  ok(caja.height < 30 && abierta === 'true', `un toque 8 px por debajo de «Por qué» (de ${Math.round(caja.height)} px de alto) la abre: aria-expanded=${abierta}`);
  await page.close();
}

console.log('\n— Lo que va dentro de un campo, también —');
{
  // La cruz que vacía un buscador va en el relleno del campo, que con el dedo
  // no da para 44 con aire: se queda en 36 y llega a 44 por fuera, sin quitarle
  // al campo ninguno de sus puntos.
  const page = await ir('Anfitrión', 'Registro', null, { tactil: true });
  await page.goto(URL + '/#/permisos'); await quieto(page);
  await page.locator('#buscar-permisos').fill('Ana');
  await quieto(page);
  const cruz = page.getByRole('button', { name: 'Limpiar búsqueda' });
  const vista = (await cruz.boundingBox())?.height;
  const cosas = await page.evaluate(MEDIR, 'app-buscador');
  const suya = cosas.find((c) => c.nombre === 'Limpiar búsqueda'), campo = cosas.find((c) => c.nombre === 'Ana');
  ok(vista === 36 && suya && campo && !juzgar(suya).corta && !juzgar(suya).pisada && !juzgar(campo).corta && !juzgar(campo).pisada,
     `la cruz del buscador, de ${vista} px dentro del campo, se pulsa en ${suya ? `${suya.alto} × ${suya.ancho}` : 'nada'}, y ni ella ni el campo pisan al otro`
     + (suya && campo ? ` (${decir(suya)}; ${decir(campo)})` : ''));
  await page.close();
}

console.log('\n— Con el ratón, todo a su medida —');
{
  // Sin el dedo, nada crece: el botón de 36 mide 36, la pestaña 36, el rol de
  // una fila de los permisos lo suyo, y la diana no tiene seudoelemento.
  const medir = async (tactil) => {
    const page = await ir('Participante', 'Votación', null, { tactil });
    await activarCuenta(page);
    await page.goto(URL + '/#/comunicacion#participantes'); await quieto(page);
    const m = await page.evaluate(() => ({
      grueso: matchMedia('(pointer: coarse)').matches,
      boton36: document.querySelector('.boton-36')?.getBoundingClientRect().height,
      pestana: document.querySelector('.pestana')?.getBoundingClientRect().height,
      marca: getComputedStyle(document.querySelector('a[data-logotipo]'), '::after').content
    }));
    await page.close();
    const permisos = await ir('Anfitrión', 'Votación', '/#/permisos', { tactil });
    m.rol = await permisos.evaluate(() => document.querySelector('table select')?.getBoundingClientRect().height);
    await permisos.close();
    return m;
  };
  const raton = await medir(false), dedo = await medir(true);
  ok(!raton.grueso && raton.boton36 === 36 && raton.pestana === 36 && raton.rol < 36 && raton.marca === 'none'
     && dedo.grueso && dedo.boton36 === 44 && dedo.pestana === 44 && dedo.rol === 44 && dedo.marca === '""',
     `con el ratón, el botón de 36 mide ${raton.boton36}, la pestaña ${raton.pestana}, el rol de una fila de los permisos ${raton.rol} y la marca no lleva diana (${raton.marca}); `
     + `con el dedo, ${dedo.boton36}, ${dedo.pestana}, ${dedo.rol} y con diana (${dedo.marca})`);
}

await fin();
