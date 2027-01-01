// Nada de lo que escribe la gente se sale de su caja, aunque una palabra sea
// más larga que el renglón. Lo que se sale tapa lo de al lado o no se lee
// entero.
//
// Esa palabra es una URL o un nombre del largo máximo sin espacios. La hoja
// de estilos la parte solo cuando no cabe (`overflow-wrap`, en el cuerpo),
// también donde la caja se ajusta a lo que lleva (`wrap-anywhere`: un botón,
// la burbuja de un aviso), y las tarjetas del duelo no se ajustan a nada
// (`min-w-0`). Lo que la pantalla repite de lo escrito sin tope (la palabra que
// sobra en una búsqueda) se cita por su principio (`citaCorta`).
//
// Escribe así lo de cada rol y recorre sus pantallas de 320 a 1400 px, y a 320
// con la letra muy grande: nada pasa del borde de su caja ni de lo que lo
// recorta, y la página no se desplaza de lado. Se cuentan los trozos mirados,
// para no aprobar una pantalla que ya no los enseña. En el duelo, las dos
// tarjetas van del mismo ancho.
//
// Lo mismo con lo que dice un campo bajo él, en una celda que no parte
// renglón: el motivo de declinar un alta, también a 1280 y 1920 px. Y la
// fila de la casa visitada en el parte del Técnico, con el texto espaciado.
//
// Que los textos de la aplicación no se partan por en medio lo vigila `enteras`.
import { URL, svc, entrar, abrirNavegador, quieto, asentado, activarCuenta, atrasarDuelo, atrasarFirma, confirmarCalendario, dosFotogramas, comp, MUY_GRANDE, ESPACIADO, desplegarCasa, visitarConMotivo, letraDelNavegador } from './comun.mjs';

const { ok, nuevaSesion, fin } = await abrirNavegador({ width: 1400, height: 844 });

// Una dirección con rastro de campaña, en un dominio reservado para ejemplos,
// con un trozo sin dónde partir («=», «&» y «_» no parten) más largo que el
// renglón de una tableta, y nombres del largo máximo, de una pieza. Los lugares
// y las instituciones son los del escenario, inventados.
const DIRECCION = 'https://www.ateneodevaldebruma.example/actividades/asambleageneral?utm_source=boletinmensual&utm_medium=correoelectronico&utm_campaign=presupuestosparticipativos2026';
const CASA = 'Asociaciónculturalyrecreativadelbarriodelaslomas';
const COMICIO = 'Asambleageneralextraordinariadesociosdelateneo26';
const ORGANIZACION = 'Federacióncomarcaldelasasociacionesdetorrecierzo';
const VINCULO = 'Departamentodeinnovaciónydesarrollorural';

// Teléfono estrecho, iPhone, tableta, portátil, escritorio, y el estrecho con
// la letra muy grande.
const VISTAS = [[320, ''], [390, ''], [768, ''], [1024, ''], [1400, ''], [320, MUY_GRANDE]];
const nombre = ([ancho, letra]) => `${ancho}${letra ? '/' + letra : ''}`;
const ponerVista = async (page, [ancho, letra], alto = 844) => {
  await page.setViewportSize({ width: ancho, height: alto });
  await page.evaluate((l) => { document.documentElement.style.fontSize = l; }, letra);
  await dosFotogramas(page); await quieto(page);
};

// Lo que se sale. Los renglones de cada trozo con lo escrito, frente al interior
// de la caja que los forma (la primera que no es `inline`) y frente al primer
// antecesor que recorta o se desplaza. Se omite lo invisible, lo solo para el
// lector de pantalla, los campos de escritura y lo recortado con puntos
// suspensivos. Y si la página se desplaza de lado.
const DESBORDES = (marcas) => {
  const fuera = [];
  let vistos = 0;
  const oculto = (e) => {
    for (let a = e; a && a !== document.body; a = a.parentElement) {
      if (getComputedStyle(a).clipPath === 'inset(50%)') return true;
    }
    return false;
  };
  const quien = (e) => `<${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}${[...e.classList].slice(0, 3).map((c) => '.' + c).join('')}>`;
  const textos = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let t = textos.nextNode(); t; t = textos.nextNode()) {
    if (!marcas.some((m) => t.data.includes(m.slice(0, 16)))) continue;
    const e = t.parentElement;
    if (!e || !e.getClientRects().length || !e.checkVisibility()
        || e.closest('.sr-only, [aria-hidden="true"], textarea, input, select') || oculto(e)) continue;
    const r = document.createRange(); r.selectNodeContents(t);
    const renglones = [...r.getClientRects()].filter((q) => q.width > 0);
    if (!renglones.length) continue;
    let caja = e;
    while (caja.parentElement && /^(inline|contents)/.test(getComputedStyle(caja).display)) caja = caja.parentElement;
    const s = getComputedStyle(caja);
    if (s.textOverflow === 'ellipsis') continue;
    vistos++;
    const c = caja.getBoundingClientRect();
    const izq = c.left + parseFloat(s.borderLeftWidth) + parseFloat(s.paddingLeft);
    const der = c.right - parseFloat(s.borderRightWidth) - parseFloat(s.paddingRight);
    const desde = Math.min(...renglones.map((q) => q.left)), hasta = Math.max(...renglones.map((q) => q.right));
    let recorte = null;
    for (let a = caja.parentElement; a && a !== document.body; a = a.parentElement) {
      if (getComputedStyle(a).overflowX !== 'visible') { recorte = a; break; }
    }
    const rr = recorte?.getBoundingClientRect();
    const que = `«${t.data.trim().slice(0, 24)}…» en ${quien(caja)}`;
    if (desde < izq - 1 || hasta > der + 1) fuera.push(`${que}: va de ${Math.round(desde)} a ${Math.round(hasta)} en una caja de ${Math.round(izq)} a ${Math.round(der)}`);
    else if (rr && (desde < rr.left - 1 || hasta > rr.right + 1)) fuera.push(`${que}: pasa del borde de ${quien(recorte)} (${Math.round(hasta)} > ${Math.round(rr.right)})`);
  }
  return { vistos, fuera, sobra: document.documentElement.scrollWidth - document.documentElement.clientWidth };
};

// Una pantalla a todos los anchos (o a los que se pidan); devuelve los trozos
// vistos en el que menos.
const recorrer = async (page, rotulo, marcas, vistas = VISTAS) => {
  const malos = new Map();
  let vistos = Infinity;
  for (const v of vistas) {
    await ponerVista(page, v);
    const m = await page.evaluate(DESBORDES, marcas);
    vistos = Math.min(vistos, m.vistos);
    const apuntar = (p) => malos.set(p, [...(malos.get(p) ?? []), nombre(v)]);
    for (const f of m.fuera) apuntar(f);
    if (m.sobra > 0) apuntar(`la página se desplaza de lado ${m.sobra} px`);
  }
  await ponerVista(page, [1400, '']);
  ok(vistos > 0 && malos.size === 0,
     `${rotulo}: lo escrito, en ${vistos === Infinity ? 0 : vistos} ${vistos === 1 ? 'trozo' : 'trozos'}, no pasa de su caja ni ensancha la página a ningún ancho`
     + (malos.size ? `: ${[...malos].slice(0, 4).map(([p, en]) => `${p} [${en.join(', ')}]`).join('; ')}` : ''));
  return vistos === Infinity ? 0 : vistos;
};
const ir = async (page, ruta) => { await page.goto(URL + ruta); await quieto(page); };
const llamar = (page, cuerpo) => svc(page, new Function('s', cuerpo));
const siguienteFase = (page) => svc(page, (s) => s.viajarDias(s.diasDeFase()));

console.log('\n— En el duelo, cada tarjeta en su mitad, diga lo que diga la otra —');
{
  // Solo una lleva la dirección: no se ensancha ni echa a la otra. Lado a lado
  // desde 768 px, y tumbado desde 640.
  const page = await nuevaSesion({ etiqueta: 'duelo' });
  await entrar(page, 'Participante', 'Votación');
  ok(await activarCuenta(page), 'la cuenta queda activada, que es cuando la sala sirve un duelo');
  await ir(page, '/#/votar');
  const puesta = await comp(page, (c, d) => {
    const par = c.pareja();
    if (!par) return false;
    c.pareja.set([{ ...par[0], texto: `Mirad ${d} antes de votar.` }, par[1]]);
    return true;
  }, 'app-votacion', DIRECCION);
  ok(puesta, 'hay un duelo servido, y una de las dos lleva la dirección');
  const malas = [];
  let lado = 0;
  for (const [v, alto] of [...VISTAS.map((v) => [v, 844]), [[740, ''], 360], [[667, ''], 375]]) {
    await ponerVista(page, v, alto);
    const t = await page.evaluate(() => [...document.querySelectorAll('[data-duelo]')].map((e) => e.getBoundingClientRect())
      .map((r) => ({ ancho: r.width, arriba: r.top, der: r.right })));
    const m = await page.evaluate(DESBORDES, [DIRECCION]);
    const juntas = t.length === 2 && Math.abs(t[0].arriba - t[1].arriba) < 1;
    if (juntas) lado++;
    const que = [
      t.length !== 2 && `${t.length} tarjetas`,
      t.length === 2 && Math.abs(t[0].ancho - t[1].ancho) > 1 && `una de ${Math.round(t[0].ancho)} px y otra de ${Math.round(t[1].ancho)}`,
      t.some((x) => x.der > v[0] + 1) && 'una pasa del borde de la ventana',
      !m.vistos && 'no se ve la dirección',
      ...m.fuera,
      m.sobra > 0 && `la página se desplaza de lado ${m.sobra} px`
    ].filter(Boolean);
    if (que.length) malas.push(`a ${nombre(v)}×${alto}: ${que.join(', ')}`);
  }
  ok(malas.length === 0 && lado >= 5,
     `a los ${VISTAS.length + 2} anchos, las dos tarjetas miden lo mismo, ${lado} veces lado a lado, y la dirección se parte en la suya`
     + (malas.length ? `: ${malas.slice(0, 4).join('; ')}` : ''));
  await page.close();
}

console.log('\n— Lo que firma y escribe el Participante, en todas las salas donde sale —');
{
  // Todas las contribuciones con la dirección antes de congelar la lista, la
  // propia firmada en el servicio y un mensaje por pantalla; luego, Votación y
  // Clasificación.
  const page = await nuevaSesion({ etiqueta: 'participante' });
  await entrar(page, 'Participante', 'Publicación');
  ok(await activarCuenta(page), 'la cuenta queda activada');
  await llamar(page, `s.enComicio(s.comicioActivo(), _c => ({ ..._c, contribuciones: ((ps) => ps.map((p) => ({ ...p, texto: p.texto.slice(0, 200) + ' ' + ${JSON.stringify(DIRECCION)} })))(_c.contribuciones) }));`);
  await ir(page, '/#/publicar'); await atrasarFirma(page);
  ok(await llamar(page, `return s.publicar(${JSON.stringify(`Mirad ${DIRECCION} antes de votar.`)}, s.miNombre()) === 'ok';`), 'la contribución propia, con la dirección, queda firmada');
  await ir(page, '/#/comunicacion#gestores');
  await page.getByRole('button', { name: /^Escribir/ }).first().click(); await asentado(page, 300);
  await page.locator('textarea').last().fill(`Mirad ${DIRECCION}`);
  await page.keyboard.press('Control+Enter'); await asentado(page, 500);
  ok(await svc(page, (s) => s.correoDe(s.casaActiva()).some((m) => m.cuerpo.includes('ateneodevaldebruma'))), 'y un mensaje a los Gestores, con la dirección, sale');
  let vistos = 0;
  await siguienteFase(page);
  await ir(page, '/#/votar');
  vistos += await recorrer(page, 'Votación, /#/votar', [DIRECCION]);
  // Se vota el duelo, para que el libro de Comparaciones tenga qué filtrar.
  const par = await comp(page, (c) => c.pareja().map((p) => p.id), 'app-votacion');
  await atrasarDuelo(page);
  ok(await llamar(page, `return s.votar(${JSON.stringify(par[0])}, ${JSON.stringify(par[1])}) === 'ok';`), `y se vota el duelo de la ${par[0]} y la ${par[1]}`);
  await siguienteFase(page);
  ok(await svc(page, (s) => s.fase()) === 'Clasificación', 'y el comicio llega a la Clasificación');
  for (const ruta of ['/#/publicar', '/#/auditoria#contribuciones', '/#/auditoria#referentes']) {
    await ir(page, ruta);
    vistos += await recorrer(page, `Clasificación, ${ruta}`, [DIRECCION]);
  }
  // El libro de Comparaciones filtrado por la que ganó, que encabeza el filtro
  // con su texto.
  await ir(page, `/#/auditoria?duelos=${par[0]}#comparaciones`);
  vistos += await recorrer(page, `Clasificación, el libro de Comparaciones con los duelos de la ${par[0]}`, [DIRECCION]);
  await ir(page, '/#/comunicacion');
  await page.getByRole('button', { name: /^Enviados/ }).click(); await quieto(page);
  vistos += await recorrer(page, 'Clasificación, /#/comunicacion, los enviados', [DIRECCION]);
  ok(vistos >= 8, `en total, ${vistos} trozos de lo escrito mirados en las salas del Participante`);
  await page.close();
}

console.log('\n— El nombre de la casa y del comicio, por las salas del Anfitrión —');
{
  const page = await nuevaSesion({ etiqueta: 'anfitrión' });
  await entrar(page, 'Anfitrión', 'Registro');
  ok(await llamar(page, `return s.renombrarCasa(${JSON.stringify(CASA)}) === 'ok';`)
     && await llamar(page, `return s.renombrarComicio(${JSON.stringify(COMICIO)}) === 'ok';`),
     `la casa se llama «${CASA}» y el comicio, «${COMICIO}», de ${CASA.length} y ${COMICIO.length} caracteres`);
  // En Transparencia, el censo. El registro administrativo, que en el Registro
  // es lo que se enseña al llegar, va en una tabla que se desplaza de lado si
  // una pieza no se parte, como el nombre de una casa sin espacios en el acta
  // que la renombra: así lo recorre `actas`.
  for (const ruta of ['/#/panel', '/#/espacio', '/#/permisos', '/#/comunicacion', '/#/auditoria#participantes', '/#/mi-perfil']) {
    await ir(page, ruta);
    // Copiada, la convocatoria dice de qué comicio es, junto a su botón.
    if (ruta === '/#/espacio') { await page.locator('[data-convocatoria] [data-copiar]').click(); await quieto(page); }
    await recorrer(page, `Anfitrión, ${ruta}`, [CASA, COMICIO]);
  }
  // Renombrarla a medias y volver: el botón que devuelve el nombre lo lleva
  // entero, y se ajusta a lo que lleva.
  await ir(page, '/#/espacio');
  await page.locator('#nombre-de-la-casa').fill('Otro nombre a medias');
  await ir(page, '/#/panel');
  await ir(page, '/#/espacio');
  ok((await page.locator('[data-borrador="casa"] button').textContent())?.trim() === `Volver a «${CASA}»`,
     'la casa renombrada a medias se recupera, con un botón que vuelve a su nombre');
  await recorrer(page, 'Anfitrión, /#/espacio con la casa renombrada a medias', [CASA]);
  await page.close();
}

console.log('\n— El vínculo de una cuenta, en la cola de cotejo —');
{
  const page = await nuevaSesion({ etiqueta: 'gestor' });
  await entrar(page, 'Gestor', 'Registro');
  await llamar(page, `s.enCasa(s.casaActiva(), _c => ({ ..._c, miembros: _c.miembros.map((m, i) => i < 3 ? { ...m, vinculo: ${JSON.stringify(VINCULO)} } : m) }));`);
  await ir(page, '/#/verificacion');
  await recorrer(page, 'Gestor, /#/verificacion', [VINCULO]);
  await page.close();
}

console.log('\n— Lo que dice el campo del motivo al declinar un alta, dentro de su celda —');
{
  // La celda de las acciones no parte renglón, para no separar sus botones; lo
  // de debajo del campo del motivo sí: quién lo leerá, lo que falta y el tope,
  // dentro del ancho del campo. En un renglón, pasaría del borde de la tabla o
  // de la ventana, que se desplazaría de lado. A los anchos de siempre y a los
  // de un portátil y una pantalla grande, donde la tabla ya no va en fichas.
  const NOTA = 'Que se entienda solo, sin el contexto de hoy';
  const FALTA = 'Escribe el motivo: un alta no se declina sin él.';
  const anchos = [...VISTAS, [1280, ''], [1920, '']];
  for (const rol of ['Gestor', 'Anfitrión']) {
    const page = await nuevaSesion({ etiqueta: `declinar, ${rol}` });
    await entrar(page, rol, 'Verificación');
    await ir(page, '/#/verificacion');
    const fila = page.locator('tbody tr').filter({ has: page.locator('[data-paso="declinar"]') }).first();
    await fila.locator('[data-paso="declinar"]').click(); await quieto(page);
    // Sin motivo, el acto no se firma: lo que falta sale bajo el campo.
    await page.locator('#motivo-de-declinar').press('Enter'); await quieto(page);
    ok(await page.locator('#motivo-de-declinar-error').count() === 1 && await page.locator('#motivo-de-declinar-nota').count() === 1,
       `${rol}: con el formulario de declinar abierto y sin motivo, el campo dice lo que falta y quién lo leerá`);
    // «Hasta 60» a secas: en la página, un espacio duro lo une a «caracteres».
    const sinMotivo = await recorrer(page, `${rol}, /#/verificacion, al declinar sin motivo`, [NOTA, FALTA, 'Hasta 60'], anchos);
    // Y con el motivo en el tope, que lo dice con la frase más larga.
    await page.locator('#motivo-de-declinar').fill('No consta en el libro de socios ni la conoce nadie de su cuerda');
    await quieto(page);
    const enElTope = await recorrer(page, `${rol}, /#/verificacion, al declinar con el motivo en el tope`, [NOTA, 'Has llegado al límite de 60'], anchos);
    ok(sinMotivo === 3 && enElTope === 2,
       `  y se miran todos: quién lo leerá, lo que falta y el tope (${sinMotivo}), y con el motivo en el tope, dos (${enElTope})`);
    await page.close();
  }
}

console.log('\n— La organización que nace, por las salas del Técnico y de la Dirección —');
{
  const page = await nuevaSesion({ etiqueta: 'técnico' });
  await entrar(page, 'Técnico');
  await ir(page, '/#/espacios');
  await page.locator('#nombre-de-la-organizacion').fill(ORGANIZACION);
  await page.locator('#anfitrion-de-la-casa').fill('Ana Pérez Ruiz');
  await confirmarCalendario(page);
  await page.locator('#anfitrion-de-la-casa').press('Enter'); await asentado(page, 500);
  ok(await llamar(page, `return Object.values(s._casas()).some((o) => o.nombre === ${JSON.stringify(ORGANIZACION)});`), `la organización «${ORGANIZACION}» nace`);
  for (const ruta of ['/#/espacios', '/#/panel']) {
    await ir(page, ruta);
    await recorrer(page, `Técnico, ${ruta}`, [ORGANIZACION]);
  }
  await page.close();

  const dir = await nuevaSesion({ etiqueta: 'propietario' });
  await entrar(dir, 'Propietario');
  await llamar(dir, `s.enCasa(Object.keys(s._casas())[0], _c => ({ ..._c, nombre: ${JSON.stringify(ORGANIZACION)} }));`);
  // Su Inicio no nombra ninguna casa ni enlaza a sus actas.
  for (const ruta of ['/#/servicio', '/#/permisos']) {
    await ir(dir, ruta);
    await recorrer(dir, `Propietario, ${ruta}`, [ORGANIZACION]);
  }
  await dir.close();
}

// Durante una visita, la fila de la casa visitada en el parte del Técnico
// lleva «Visitada» y «Escribir al Anfitrión»: su caja encoge y parte renglón,
// y la página no se desplaza de lado a 320 px, tampoco con el texto espaciado
// que pide WCAG 1.4.12.
console.log('\n— El parte del Técnico, de visita, cabe a 320 px con el texto espaciado —');
{
  const page = await nuevaSesion({ etiqueta: 'técnico de visita' });
  await entrar(page, 'Técnico');
  await ir(page, '/#/espacios');
  await desplegarCasa(page, 'Cooperativa La Espiga', 'Nuria Cabo');
  await ir(page, '/#/panel-tecnico');
  await visitarConMotivo(page, page.locator('app-inicio-tecnico li').filter({ hasText: 'Cooperativa La Espiga' }).first().getByRole('button', { name: /^Visitar/ }));
  await ir(page, '/#/panel-tecnico');
  await page.addStyleTag({ content: ESPACIADO });
  for (const ancho of [320, 360]) {
    await page.setViewportSize({ width: ancho, height: 844 }); await dosFotogramas(page); await quieto(page);
    const d = await page.evaluate(() => ({ ancho: document.documentElement.scrollWidth, ventana: innerWidth,
      visita: !!document.querySelector('app-inicio-tecnico [data-casas] [data-chapa="en-curso"]'),
      escribir: !!document.querySelector('app-inicio-tecnico [data-casas] [data-escribir-al-anfitrion]') }));
    ok(d.visita && d.escribir && d.ancho <= d.ventana,
       `a ${ancho} px con el texto espaciado, la fila de la casa visitada${d.visita && d.escribir ? ', con «Visitada» y «Escribir al Anfitrión»,' : ', sin las dos piezas,'} cabe: la página mide ${d.ancho} px de ${d.ventana}`);
  }
  await page.close();
}

// Con la letra del navegador a 24 px, en anchos de teléfono, con el dedo y con
// ratón, la cuenta de caracteres y lo que la acompaña parten renglón: en la
// sala de publicación, con el aviso de lo que falta, la página no se desplaza
// de lado; en el redactor, con el atajo, que solo se enseña con ratón, o con lo
// que sobra, la cuenta no se sale de la tarjeta, que recorta lo que desborda.
console.log('\n— La cuenta de caracteres, con la letra grande en un teléfono —');
for (const tactil of [true, false]) {
  const como = tactil ? 'con el dedo' : 'con ratón';
  const page = await nuevaSesion({ etiqueta: `letra grande, ${como}`, tactil });
  await entrar(page, 'Participante', 'Publicación');
  await activarCuenta(page);
  await letraDelNavegador(page, 24); await page.reload(); await quieto(page);
  await ir(page, '/#/publicar');
  await page.locator('#contenido-contribucion').fill('Corta');
  for (const ancho of [320, 360, 375]) {
    await page.setViewportSize({ width: ancho, height: 800 }); await dosFotogramas(page); await quieto(page);
    // La ventana, por `clientWidth`: con el dedo, `innerWidth` crece con lo que
    // desborda.
    const d = await page.evaluate(() => ({ ancho: document.documentElement.scrollWidth, ventana: document.documentElement.clientWidth,
      aviso: /hacen falta al menos/.test(document.querySelector('#limite-contribucion')?.textContent) }));
    ok(d.aviso && d.ancho <= d.ventana, `${como}, a ${ancho} px, el aviso de lo que falta y la cuenta caben en la sala de publicación: la página mide ${d.ancho} px de ${d.ventana}`);
  }
  await ir(page, '/#/comunicacion#gestores');
  await page.getByRole('button', { name: /^Escribir a / }).first().click(); await asentado(page, 500);
  const cuenta = async () => page.evaluate(() => {
    const c = document.querySelector('app-redaccion [data-cuenta]'), t = document.querySelector('app-redaccion .dialogo-tarjeta');
    if (!c || !t) return null;
    const rc = c.getBoundingClientRect(), rt = t.getBoundingClientRect();
    return { fuera: Math.round(Math.max(0, rc.right - rt.right, rt.left - rc.left)),
             con: ['atajo', 'limite'].filter((q) => document.querySelector(`app-redaccion [data-${q}]`)?.checkVisibility()).join() };
  });
  for (const [que, texto, con] of [tactil ? ['sola', 'Hola', ''] : ['con el atajo', 'Hola', 'atajo'], ['con lo que sobra', 'x'.repeat(600), 'limite']]) {
    await page.locator('app-redaccion textarea').fill(texto); await quieto(page);
    for (const ancho of [320, 360, 390]) {
      await page.setViewportSize({ width: ancho, height: 800 }); await dosFotogramas(page); await quieto(page);
      const d = await cuenta();
      ok(!!d && d.fuera === 0 && d.con === con, `${como}, a ${ancho} px, ${que}, la cuenta del redactor no sale de la tarjeta${d ? (d.fuera ? `: sale ${d.fuera} px` : '') : ': no está'}`);
    }
  }
  await page.close();
}

console.log('\n— Los avisos que flotan, con un nombre de una pieza —');
{
  // Las burbujas de los avisos, de una pantalla o de la raíz, se ajustan a su
  // texto. Con el nombre de un Anfitrión de una pieza y del largo máximo (lo
  // escribe el Técnico al desplegar la casa), podrían salirse de la ventana
  // por los dos lados. Como flotan, la página no se desplaza: se compara la
  // burbuja con la ventana. Se dejan quietas, sin el plazo que las retira,
  // para mirarlas a todos los anchos.
  const ANFITRION = 'Anfitriónconnombreyapellidossinunsoloespacioquelleguealochentacaracteresjustosya';
  const page = await nuevaSesion({ etiqueta: 'avisos' });
  const cabe = async (selector) => {
    const malos = [];
    for (const v of VISTAS) {
      await ponerVista(page, v);
      const m = await page.evaluate((sel) => {
        const e = document.querySelector(sel);
        if (!e) return 'no está';
        const r = e.getBoundingClientRect();
        const rango = document.createRange(); rango.selectNodeContents(e);
        const renglones = [...rango.getClientRects()].filter((q) => q.width > 0);
        const desde = Math.min(...renglones.map((q) => q.left)), hasta = Math.max(...renglones.map((q) => q.right));
        const ancho = document.documentElement.clientWidth;
        return r.left >= 0 && r.right <= ancho && desde >= r.left && hasta <= r.right ? ''
          : `la burbuja va de ${Math.round(r.left)} a ${Math.round(r.right)} y su texto, de ${Math.round(desde)} a ${Math.round(hasta)}, en ${ancho} px`;
      }, selector);
      if (m) malos.push(`${nombre(v)}: ${m}`);
    }
    await ponerVista(page, [1400, '']);
    return malos;
  };
  await entrar(page, 'Técnico');
  await ir(page, '/#/espacios');
  await page.locator('#nombre-de-la-organizacion').fill('Casa de los avisos');
  await page.locator('#anfitrion-de-la-casa').fill(ANFITRION);
  await confirmarCalendario(page);
  await page.locator('#anfitrion-de-la-casa').press('Enter'); await asentado(page, 300);
  const dicho = (await page.locator('[data-burbuja]').textContent())?.trim() ?? '';
  ok(dicho.includes(`Entrega a ${ANFITRION} su código personal`), 'el aviso del despliegue nombra al Anfitrión, con su nombre de una pieza');
  await comp(page, (c, t) => c.aviso.texto.set(t), 'app-espacios', dicho);
  const enLaPantalla = await cabe('[data-burbuja]');
  ok(enLaPantalla.length === 0, 'y su burbuja cabe en la ventana a todos los anchos' + (enLaPantalla.length ? ': ' + enLaPantalla.join('; ') : ''));
  await comp(page, (c) => c.aviso.texto.set(''), 'app-espacios');
  await comp(page, (c, t) => c.avisoDeNavegacion.texto.set(t), 'app-root', `Sigues la sesión de «${ANFITRION}.json», sin nadie dentro: elige un rol para entrar.`);
  const enLaRaiz = await cabe('[data-aviso-navegacion]');
  ok(enLaRaiz.length === 0, 'y la del aviso de la raíz, con un fichero que lo lleva en el nombre, también' + (enLaRaiz.length ? ': ' + enLaRaiz.join('; ') : ''));
  await page.close();
}

console.log('\n— Lo buscado, citado corto donde se repite —');
{
  // El buscador repite la palabra que deja la lista vacía (`Buscar sin «…»`);
  // las preguntas de la Ayuda, la búsqueda entera en el enlace al manual, y el
  // manual, en su aviso. Con una palabra de cinco mil letras, el botón, que se
  // ensancha con lo que lleva, podría desplazar de lado la página entera.
  const PALABRA = 'Palabraquenosaleenningunapregunta'.repeat(150);
  const corta = PALABRA.slice(0, 40) + '…';
  const page = await nuevaSesion({ etiqueta: 'lo buscado' });
  const dicho = async (selector) => (await page.locator(selector).first().textContent())?.trim() ?? '';
  await entrar(page, 'Participante', 'Publicación');
  await ir(page, '/#/ayuda');
  await page.locator('#buscar-preguntas').fill('firma ' + PALABRA); await asentado(page, 300);
  ok(await dicho('[data-sin-palabra]') === `Buscar sin «${corta}»` && (await dicho('#buscar-preguntas-resultado')).includes(`Sin «${corta}»`),
     `la palabra que sobra se cita cortada a 40 letras, no con sus ${PALABRA.length}: «${(await dicho('[data-sin-palabra]')).slice(0, 60)}…»`);
  ok((await dicho('[data-al-manual] a')).startsWith(`Buscar «firma ${PALABRA.slice(0, 34)}…» en el Manual`),
     'y la búsqueda entera, en el enlace que la lleva al manual');
  await recorrer(page, 'Ayuda, la palabra que deja vacías las preguntas', [PALABRA]);
  await ir(page, '/#/manual/participante?buscar=' + PALABRA);
  ok((await dicho('[data-busqueda] p')).startsWith(`«${corta}» no sale en este manual`),
     'el manual dice que no sale, también citada corta');
  await recorrer(page, 'Manual, la búsqueda que no sale', [PALABRA]);
  await page.close();
}

await fin();
