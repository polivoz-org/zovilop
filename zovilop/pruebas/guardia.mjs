// El Inicio del Técnico hace de parte de guardia, y cada sala tiene su
// guardián. Sin el parte, una casa podría quedarse sin quien coteje, o un
// comicio sin votos, y el Técnico no lo sabría a tiempo.
//
// El Inicio tiene dos bloques: las casas que piden atención, con su motivo y su
// puerta, y la visita, que se abre y se cierra donde se anuncia.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { provocarFallo, ventana, confirmarCalendario, URL, svc, svcCon, comp, hasta, hastaQueElServicio, conColores, entrar as acceder, volverAEntrar, abrirNavegador, quieto, asentado, desplazamientoAcabado, aLaVista, dosFotogramas, alAncho, ESPACIADO, transicionesAcabadas, desplegarCasa, porRevisar, visitarConMotivo, sinGestoraEnElClubAlpino, apagado } from './comun.mjs';
import { instanteDelOlvidoDe } from '../src/services/calendario.ts';
import { FASES } from '../src/services/reglas.ts';
import { motivosDeIncidencia } from '../src/services/vigilancia.ts';

const { ok, nuevaSesion, ir, fin } = await abrirNavegador({ width: 1500, height: 1400 });

// El Técnico, que despliega las casas.
const comoTecnico = (sala, opciones) => ir('Técnico', null, sala, opciones);

// Despliega casas nuevas: nacen con Anfitrión pero sin Gestor, así que piden
// atención.
const desplegar = async (page, pares) => {
  await page.goto(URL + '/#/espacios'); await quieto(page);
  for (const [org, anf] of pares) await desplegarCasa(page, org, anf);
};
// Lo último anunciado: la región de estado fija del aviso común.
const dicho = async (page) => {
  const region = page.locator('app-aviso [role="status"]');
  return await region.count() ? (await region.textContent()) ?? '' : '(sin región de estado)';
};
// El aviso de la navegación, si lo hay, y la ruta que lleva la barra.
const avisado = async (page) => {
  const aviso = page.locator('[data-aviso-navegacion]');
  return await aviso.count() ? (await aviso.textContent()).trim() : '';
};
const rutaDe = (page) => new globalThis.URL(page.url()).hash;
const panel = async (page) => {
  await page.goto(URL + '/#/panel-tecnico'); await quieto(page);
  return page.locator('main').innerText();
};
// Las cifras del reparto de una pantalla (la casa visitada por el Técnico o la
// cadena de la Dirección): su letra, su tamaño y lo que ocupan juntas.
const cifras = (page) => page.evaluate(() => {
  const dd = document.querySelector('main [data-reparto] [data-cifra]');
  const cajas = [...document.querySelectorAll('main [data-reparto] > *')].map((e) => e.getBoundingClientRect());
  const s = dd && getComputedStyle(dd);
  return { letra: s ? s.fontFamily.split(',')[0].replace(/["']/g, '').trim() : null, tamano: s ? parseFloat(s.fontSize) : 0,
           ancho: cajas.length ? Math.round(Math.max(...cajas.map((c) => c.right)) - Math.min(...cajas.map((c) => c.left))) : 0 };
});
// Cada cifra de un Inicio y lo que cuenta: si la cifra va encima, en qué color
// va su rótulo y lo que dice. De los elementos con texto y sin hijos, la cifra
// es el de letra mayor, y su rótulo, el primero de los demás.
const ordenDeLasCifras = (page) => page.evaluate(() =>
  [...document.querySelectorAll('main :is([data-cifras], [data-reparto]) > *, main [data-cuenta-del-servicio] p:has([data-cifra])')].map((pieza) => {
    const hojas = [...pieza.querySelectorAll('*')].filter((e) => !e.children.length && e.textContent.trim());
    if (hojas.length < 2) return { dice: pieza.textContent.trim(), reparto: false, encima: false, color: null };
    const letra = (e) => parseFloat(getComputedStyle(e).fontSize);
    const cifra = hojas.reduce((a, e) => letra(e) > letra(a) ? e : a);
    const rotulo = hojas.find((e) => e !== cifra);
    return { dice: [cifra, rotulo].map((e) => e.textContent.trim()).join(' '), reparto: !!pieza.closest('[data-reparto]'),
             encima: cifra.getBoundingClientRect().bottom <= rotulo.getBoundingClientRect().top + 1, color: getComputedStyle(rotulo).color };
  }));
// «1 Técnico», «0 Gestores»: el rótulo concuerda con su cifra. «con voto» no
// tiene número que concordar.
const concuerda = ({ dice }) => {
  const [n, ...resto] = dice.split(' ');
  const rotulo = resto.join(' ');
  return rotulo === 'con voto' || (Number(n) === 1 ? !rotulo.endsWith('s') : rotulo.endsWith('s'));
};
let cifrasDeLaVisita = null;
let ordenDeLaVisita = null;

console.log('\n— Dos bloques con nombre, y la ausencia se dice —');
{
  const page = await comoTecnico();
  const t = await panel(page);
  // En versales, el epígrafe: la frase de arriba también dice «las casas».
  ok(/^LAS CASAS$/m.test(t), 'el Inicio se organiza en «Las casas»…');
  ok(/LA VISITA/i.test(t), '…y «La visita»');
  ok(/Sin visita en curso/.test(t), 'sin conexión, se dice que no hay visita');
  ok(!/Registro administrativo/.test(t) && !/Nombra otro Anfitrión/.test(t), 'y sus destinos no se ofrecen a quien no está dentro de ninguna casa');

  console.log('\n— El encabezado no toma prestada la fase de una casa ajena —');
  const fasesDelEncabezado = async () => {
    const encabezado = await page.locator('app-inicio-tecnico app-encabezado').textContent();
    return FASES.filter((f) => encabezado.includes(f)).join(', ');
  };
  ok(await fasesDelEncabezado() === '', 'sin visita, el encabezado del Inicio no dice ninguna fase');
  await svc(page, (s) => s.visitarComicio(s.comiciosDelServicio()[0].id, 'Revisión de soporte') === 'ok');
  const t1 = await panel(page);
  const d = await svc(page, (s) => ({ fase: s.fase(), org: s.nombreDeLaCasa(), comicio: s.nombreDelComicio() }));
  ok(await fasesDelEncabezado() === '', `con visita, tampoco: la fase no es suya${await fasesDelEncabezado() ? ` (dice ${await fasesDelEncabezado()})` : ''}`);
  ok(t1.includes(d.org) && t1.includes(d.comicio), `la fase va con nombre y apellidos: «${d.org} · ${d.comicio}»`);
  ok(new RegExp(d.fase, 'i').test(t1), `y con la fase de esa casa (${d.fase})`);
  // Con los datos de partida no hay nada que atender, y la nota de la DEMO dice
  // cómo llega.
  const piden = await svc(page, (s) => { s.viajarDias(7); return s.comiciosConIncidencias(); });
  ok(/Nada que atender/.test(t) && /Adelanta el día con «DEMO»/.test(t) && piden > 0,
     `sin nada que atender, la nota de la DEMO manda adelantar el día, y a la semana hay ${piden} comicios que lo piden`);
  await page.close();
}

console.log('\n— La lista del Inicio es la del servicio, no un resumen —');
{
  const page = await comoTecnico();
  await desplegar(page, [['Cooperativa La Espiga', 'Nuria Cabo'], ['Peña Ciclista El Puerto', 'Damián Sanz']]);
  const t = await panel(page);
  const d = await svc(page, (s) => ({
    piden: s.comiciosQuePidenAtencion().map(c => ({ nombre: c.nombre, motivos: c.motivos.map(m => m.etiqueta), porques: c.motivos.map(m => m.porque), grave: c.motivos.some(m => m.grave) })),
    total: s.comiciosDelServicio().length,
    conIncidencias: s.comiciosConIncidencias(),
    diagnosticadas: s.diagnosticoDeLosComicios().length,
    sinIncidencias: s.diagnosticoDeLosComicios().filter(e => e.incidencias === 0).length
  }));
  ok(d.piden.length === d.conIncidencias, `${d.conIncidencias} comicios piden atención`);

  // El Inicio resta: `comiciosDelServicio()` menos las incidencias de
  // `diagnosticoDeLosComicios()`. Solo vale con un diagnóstico por comicio; si
  // no, daría un número falso.
  ok(d.diagnosticadas === d.total,
     `hay un diagnóstico por comicio y ni uno más (${d.diagnosticadas} de ${d.total})`);
  // Contados uno a uno, sin repetir la aritmética que se juzga.
  ok(d.sinIncidencias === d.total - d.conIncidencias,
     `los comicios en orden, contados uno a uno, son los que la resta promete (${d.sinIncidencias})`);
  for (const c of d.piden) {
    ok(t.includes(c.nombre), `«${c.nombre}» aparece en el Inicio`);
    for (const m of c.motivos) ok(new RegExp(m, 'i').test(t), `  y con su motivo: ${m}`);
    // El porqué, a la vista: un `title` no sale en pantallas táctiles.
    for (const p of c.porques) ok(t.includes(p + '.'), `  y por qué pide atención: «${p}»`);
  }
  ok(await page.locator('app-inicio-tecnico li [title]').count() === 0, 'y ninguna chapa guarda su motivo en un `title`');
  // El rótulo cuenta comicios, como el diagnóstico (con la siembra, «casas»
  // diría seis donde hay cuatro).
  ok(new RegExp(`${d.total} comicios · ${d.total - d.conIncidencias} en orden`, 'i').test(t),
     `el recuento cuadra: ${d.total} comicios, ${d.total - d.conIncidencias} en orden`);

  // El orden lo fija `reglas`, sobre `parteDeGuardia`, con una mezcla que aquí
  // no hay. Lo de la pantalla es que pinte el parte en el orden del servicio:
  // cada casa después de la anterior.
  const sitios = d.piden.map(c => t.indexOf(c.nombre));
  ok(sitios.length > 1 && sitios.every((x, i) => x >= 0 && (i === 0 || x > sitios[i - 1])),
     `y el Inicio las pinta en el orden del parte: ${d.piden.map(c => c.nombre).join(', ')}`);

  await page.goto(URL + '/#/espacios'); await quieto(page);
  const enTabla = await page.locator('table').first().innerText();
  const etiquetas = [...new Set(d.piden.flatMap(c => c.motivos))];
  ok(etiquetas.length > 0 && etiquetas.every(e => new RegExp(e, 'i').test(enTabla)), `y la tabla de Espacios llama igual a sus incidencias: ${etiquetas.join(', ')}`);
  await page.close();
}

// Los mensajes sin leer, una fila más del parte: tras lo que aún tiene remedio
// y antes de lo que ya no lo tiene. Con las casas en orden, son lo único que
// atender, y no se dice que no haya nada.
console.log('\n— Los mensajes sin leer salen en el parte, en su puesto —');
{
  const page = await comoTecnico();
  await svc(page, (s) => s.enCasa('1', c => ({ ...c, correo: [{ id: 'al-tecnico', de: { miembro: 'Lucía Méndez' }, para: { personal: s.miNombre() },
    grupo: 'tecnicos', cuerpo: 'Me voy de la casa a fin de mes. ¿Quién me releva?', enviado: s.ahora(), escrita: s.ahora() }, ...c.correo] })));
  const solo = (await panel(page)).replace(/\s+/g, ' ');
  ok(/Lee lo que te han escrito/.test(solo) && /1 mensaje nuevo/.test(solo) && /en orden\. Cada casa/.test(solo) && !/Nada que atender/.test(solo)
     && await page.locator('[data-casas]').getAttribute('data-acto') === '',
     `con las casas en orden y un mensaje, el parte lo pide: «${solo.match(/LAS CASAS.{0,70}/)?.[0]}…»`);
  await desplegar(page, [['Cooperativa La Espiga', 'Nuria Cabo']]);
  const sinRemedio = await svc(page, (s) => { s.viajarDias(21); return s.comiciosQuePidenAtencion().map(c => c.sinRemedio); });
  await panel(page);
  const filas = await page.locator('[data-casas] > ul > li').evaluateAll((lis) => lis.map((li) => li.hasAttribute('data-mensajes-del-parte')));
  ok(sinRemedio.includes(true) && sinRemedio.includes(false) && filas.length === sinRemedio.length + 1 && filas.indexOf(true) === sinRemedio.indexOf(true),
     `y con casas que atender, va tras las que tienen remedio (${sinRemedio.indexOf(true)}) y antes de las que ya no (puesto ${filas.indexOf(true) + 1} de ${filas.length})`);
  await page.locator('[data-mensajes-del-parte]').getByRole('link', { name: 'Abrir Comunicación' }).click(); await quieto(page);
  await panel(page);
  ok(await page.locator('[data-mensajes-del-parte]').count() === 0, 'leídos en Comunicación, la fila se va');
  await page.close();
}

// El fundador nace con su código por entregar, y hasta activar su cuenta no
// configura, no nombra Gestores ni coteja. El parte lo dice aparte, como cosa
// del Técnico, y «Sin Gestor» no promete que coteje su Anfitrión.
console.log('\n— El Anfitrión que aún no ha activado su cuenta, en el parte —');
{
  const page = await comoTecnico();
  await desplegar(page, [['Cooperativa La Espiga', 'Nuria Cabo']]);
  const id = await svc(page, (s) => s.comiciosDelServicio().find(e => e.anfitrion === 'Nuria Cabo')?.id);
  const parte = () => svcCon(page, (s, id) => (s.comiciosQuePidenAtencion().find(c => c.id === id)?.motivos ?? [])
    .map(m => m.etiqueta + ': ' + m.porque + (m.grave ? ' (grave)' : '')), id);
  const recien = await parte();
  ok(recien.includes('Anfitrión sin activar: Hasta que active su cuenta con el código que le entrega un Técnico, no configura el comicio, no nombra Gestores ni coteja altas')
     && recien.includes('Sin Gestor: Nadie puede cotejar las altas'),
     `recién desplegada, la casa pide su código, como aviso mientras está Programada: ${recien.join('; ')}`);
  ok(new RegExp('Anfitrión sin activar').test(await panel(page)), 'y el Inicio lo dice con el mismo nombre');

  const codigo = await svcCon(page, (s, id) => s.codigoPorEntregar(s.casaDelComicio(id)), id);
  await volverAEntrar(page, 'Anfitrión', 'Programado');
  const campo = page.getByRole('textbox', { name: 'Código personal' });
  await campo.fill(codigo); await campo.press('Enter'); await asentado(page, 800);
  const activada = await svc(page, (s) => s.miNombre() === 'Nuria Cabo' && s.estadoDeLaCuenta(s.miNombre()).estado === 'VERIFICADA');
  await volverAEntrar(page, 'Técnico');
  const activa = await parte();
  ok(activada && !activa.some(m => m.startsWith('Anfitrión sin activar'))
     && activa.includes('Sin Gestor: Solo su Anfitrión coteja las altas'),
     `activada su cuenta, la incidencia se va y quien coteja es ella: ${activa.join('; ')}`);
  await page.close();
}

console.log('\n— Un nombre de casa repetido se dice al escribirlo —');
{
  const page = await comoTecnico('/#/espacios');
  const otra = await svc(page, (s) => Object.values(s._casas())[0].nombre);
  const campo = page.locator('#nombre-de-la-organizacion');
  await campo.fill(otra.toUpperCase() + ' ');
  const aviso = page.locator('#nombre-repetido');
  ok(await aviso.count() === 1 && (await aviso.innerText()).includes(`«${otra}»`) && await campo.getAttribute('aria-invalid') === 'true',
     `escribir «${otra.toUpperCase()}» avisa ya de que la casa existe, con su nombre: «${otra}»`);
  await page.locator('#anfitrion-de-la-casa').fill('Nuria Cabo');
  await confirmarCalendario(page);
  ok(await apagado(page.getByRole('button', { name: 'Desplegar la casa', exact: true })), 'y no deja desplegar la casa');
  await campo.fill('Cooperativa La Espiga');
  ok(await aviso.count() === 0 && !(await apagado(page.getByRole('button', { name: 'Desplegar la casa', exact: true }))),
     'con un nombre nuevo, el aviso se va y el botón se enciende');
  // Ni uno del propio servicio: el correo de la casa pasaría por el suyo.
  await campo.fill('servicio  ZOVILOP');
  const delServicio = page.locator('#nombre-del-servicio');
  ok(await delServicio.count() === 1 && /lo usa el propio servicio/.test(await delServicio.innerText())
     && await campo.getAttribute('aria-invalid') === 'true'
     && await apagado(page.getByRole('button', { name: 'Desplegar la casa', exact: true })),
     'ni el del propio servicio, que lleva su correo: se dice al escribirlo y no deja desplegar');
  await page.close();
}

console.log('\n— «Desplegar la casa», apagado, dice qué falta y lleva a cada campo —');
{
  // La casilla del calendario, la última, es la que más se pasa por alto. Lo que
  // falta se dice en el tono de las indicaciones (un formulario vacío no empieza
  // en rojo); lo que está mal, en rojo.
  const page = await comoTecnico('/#/espacios');
  const { linea, frase, grave, id } = porRevisar(page, '#crear');
  const boton = page.getByRole('button', { name: 'Desplegar la casa', exact: true });
  const llevar = async (nombre) => {
    const enlace = linea.getByRole('button', { name: nombre, exact: true });
    if (!await enlace.count()) return `sin «${nombre}» en la frase`;
    // Lleva con un desplazamiento suave, que la firma de la pantalla no ve.
    await enlace.click(); await desplazamientoAcabado(page);
    return page.evaluate(() => {
      const e = document.activeElement;
      const r = e.getBoundingClientRect();
      return r.top >= 0 && r.bottom <= innerHeight ? e.id : `${e.id}, fuera de la vista`;
    });
  };
  ok(await frase() === 'Para desplegar la casa, faltan la organización, el Anfitrión y la confirmación del calendario.' && await grave() === false,
     `vacío, dice lo que falta, sin rojo: «${await frase()}»`);
  ok(await apagado(boton) && !!await id() && await boton.getAttribute('aria-describedby') === await id(),
     'y el botón apagado la señala, para quien llega a él con el teclado');
  // Un nombre largo se parte en su botón y el punto no baja solo: se estrecha la
  // frase hasta que la línea acabe tras «calendario».
  const punto = await linea.evaluate((host) => {
    const boton = [...host.querySelectorAll('button')].at(-1);
    const signo = boton?.querySelector('[aria-hidden="true"]');
    const cola = signo && [...signo.parentElement.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim());
    if (!cola) return 'sin punto tras el último nombre';
    const texto = boton.closest('[data-por-revisar] > span');
    const r = document.createRange(); r.selectNodeContents(cola);
    texto.style.flex = 'none';
    texto.style.width = (r.getBoundingClientRect().right - boton.getBoundingClientRect().left + 1) + 'px';
    const a = r.getClientRects(), p = signo.getBoundingClientRect();
    const ultima = a[a.length - 1];
    const centro = (c) => (c.top + c.bottom) / 2;
    const junto = Math.abs(centro(ultima) - centro(p)) < ultima.height / 2 && p.left >= ultima.right - 1;
    texto.style.width = ''; texto.style.flex = '';
    return junto ? '' : `«${cola.textContent}» va a la altura ${Math.round(centro(ultima))} y su punto a la ${Math.round(centro(p))}`;
  });
  ok(punto === '', 'y un nombre que no cabe se parte dentro de su botón, con su punto pegado a la última palabra' + (punto ? `: ${punto}` : ''));
  const otra = await svc(page, (s) => Object.values(s._casas())[0].nombre);
  await page.locator('#nombre-de-la-organizacion').fill(otra);
  await page.getByLabel('Zona horaria', { exact: true }).fill('Marte/Olimpo'); await quieto(page);
  ok(await frase() === 'Para desplegar la casa, revisa la organización y la zona horaria, y falta el Anfitrión.' && await grave() === true,
     `lo que está mal, primero y en rojo, y lo que falta, después: «${await frase()}»`);
  ok(await llevar('el Anfitrión') === 'anfitrion-de-la-casa', 'cada nombre lleva a su campo: el Anfitrión');
  ok(await llevar('la zona horaria') === 'despliegue-huso', '  y la zona horaria');
  await page.locator('#anfitrion-de-la-casa').fill('Identidad olvidada'); await quieto(page);
  ok(await frase() === 'Para desplegar la casa, revisa la organización, el Anfitrión y la zona horaria.',
     `un Anfitrión que firmaría como nadie no falta: está mal, «${await frase()}»`);
  await page.locator('#nombre-de-la-organizacion').fill('Cooperativa La Espiga');
  await page.locator('#anfitrion-de-la-casa').fill('Nuria Cabo');
  await page.getByLabel('Zona horaria', { exact: true }).fill('UTC'); await quieto(page);
  ok(await frase() === 'Para desplegar la casa, falta la confirmación del calendario.' && await grave() === false,
     `con todo escrito, la casilla del calendario: «${await frase()}»`);
  await page.evaluate(() => scrollTo(0, 0));
  ok(await llevar('la confirmación del calendario') === 'despliegue-confirmacion', '  y lleva a ella, a la vista y con el foco');
  await page.keyboard.press('Space'); await quieto(page);
  ok(await linea.count() === 0 && !(await apagado(boton)) && await boton.getAttribute('aria-describedby') === null,
     'marcada desde allí con la barra espaciadora, la frase se va y el botón se enciende');
  await page.close();
}

console.log('\n— En Espacios, las casas primero; desplegar, debajo y a un botón —');
{
  // La tabla se usa a diario y el despliegue rara vez: la explicación de la
  // visita va al pie de la tabla, bajo «Cómo se hace», y el formulario,
  // después.
  const page = await comoTecnico('/#/espacios');
  const orden = await page.evaluate(() => {
    const tabla = [...document.querySelectorAll('table')].find((t) => /Visita/.test(t.querySelector('thead')?.textContent || ''));
    const recuadro = document.querySelector('app-espacios section[data-metodo]');
    return {
      tabla: tabla ? tabla.getBoundingClientRect().top : -1,
      recuadro: recuadro ? recuadro.getBoundingClientRect().top : -1,
      crear: document.querySelector('#crear')?.getBoundingClientRect().top ?? -1,
      dice: recuadro?.innerText ?? ''
    };
  });
  ok(orden.tabla > 0 && orden.tabla < orden.crear,
     `la tabla de las casas va antes que el formulario (${Math.round(orden.tabla)} frente a ${Math.round(orden.crear)})`);
  ok(orden.recuadro > orden.tabla && orden.recuadro < orden.crear && /no es entrar en ninguna cuenta/.test(orden.dice),
     'y lo que permite una visita, al pie de la tabla y no delante de ella');

  await page.locator('[data-ir-a-desplegar]').click(); await desplazamientoAcabado(page);
  const d = await page.evaluate(() => ({ foco: document.activeElement?.id, arriba: document.querySelector('#crear').getBoundingClientRect().top, alto: innerHeight }));
  ok(d.foco === 'nombre-de-la-organizacion', `«Desplegar una casa» lleva al formulario con el foco en su primer campo (${d.foco})`);
  ok(d.arriba >= 0 && d.arriba < d.alto / 2, `y lo pone a la vista (${Math.round(d.arriba)} px)`);
  // En una ventana baja (320 × 256, la de WCAG con el zoom al 400 %), con la
  // sección arriba el campo quedaría bajo la barra de abajo: se trae el campo,
  // y lo enfocado se ve entero, entre las dos barras (WCAG 2.4.11).
  const ventana = page.viewportSize();
  await page.setViewportSize({ width: 320, height: 256 }); await asentado(page, 300);
  await page.evaluate(() => scrollTo(0, 0)); await asentado(page, 200);
  await page.locator('[data-ir-a-desplegar]').click(); await desplazamientoAcabado(page);
  const bajo = await page.evaluate(() => {
    const campo = document.activeElement.getBoundingClientRect();
    return { foco: document.activeElement.id, arriba: campo.top, abajo: campo.bottom,
             barra: document.querySelector('app-barra-aplicacion header')?.getBoundingClientRect().bottom ?? 0,
             navegacion: document.querySelector('.navegacion-inferior')?.getBoundingClientRect().top ?? innerHeight };
  });
  ok(bajo.foco === 'nombre-de-la-organizacion' && bajo.arriba >= bajo.barra && bajo.abajo <= bajo.navegacion,
     `a 320 × 256, el campo enfocado se ve entero entre las barras (de ${Math.round(bajo.arriba)} a ${Math.round(bajo.abajo)} px; la de abajo empieza en ${Math.round(bajo.navegacion)})`);
  await page.setViewportSize(ventana); await asentado(page, 300);

  // Un acto, un nombre: el botón que lleva a la sección, su título y el que
  // la envía dicen el mismo verbo.
  const verbos = await page.evaluate(() => ['[data-ir-a-desplegar]', '#titulo-crear', '#crear button[type="submit"]']
    .map((s) => document.querySelector(s)?.textContent.trim().split(/\s+/)[0] ?? '—'));
  ok(new Set(verbos).size === 1, `el botón que lleva a la sección, su título y el que la envía dicen lo mismo (${verbos.join(', ')})`);

  // Al desplegar, el botón se apaga: el foco sube a la casa nueva.
  await desplegarCasa(page, 'Cooperativa La Espiga', 'Nuria Cabo');
  const foco = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.tagName);
  ok(/^Visitar Cooperativa La Espiga/.test(foco || ''), `y al desplegar, el foco sube al «Visitar» de la casa nueva: «${foco}»`);
  ok(/^Has desplegado la casa «Cooperativa La Espiga»\./.test(await dicho(page)), `y el aviso lo dice con el mismo verbo: «${(await dicho(page)).slice(0, 60)}…»`);
  await page.close();
}

// La incidencia que explica el manual se encuentra por su nombre en pantalla.
// Se compara sin cifras, que son de cada casa.
console.log('\n— El manual del Técnico nombra las incidencias como sus pantallas —');
{
  const delServicio = motivosDeIncidencia({
    id: 'x', sinAnfitrion: true, anfitrionSinActivar: true, sinGestor: true, censoInsuficiente: true, comicioInviable: true,
    participacionBaja: true, participacionPct: 42, umbral: 60, incidencias: 6
  }).map(m => m.etiqueta);
  const seccion = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'manuales', 'tecnico.md'), 'utf8')
    .split(/^## /m).find(t => t.startsWith('6. El diagnóstico')) || '';
  const delManual = [...seccion.matchAll(/^\| \*\*(.+?)\*\* \|/gm)].map(m => m[1]);
  const sinCifras = (e) => e.replace(/\d+/g, '#');
  ok(delServicio.length === 6 && delManual.length === 6,
     `seis en el servicio (${delServicio.length}) y seis en el manual (${delManual.length})`);
  const distintas = delManual.filter(e => !delServicio.map(sinCifras).includes(sinCifras(e)));
  ok(!distintas.length, distintas.length ? `el manual nombra incidencias que las pantallas no: ${distintas.join(', ')}`
                                         : `con los mismos nombres: ${delManual.join(', ')}`);
}

console.log('\n— Se entra en una casa desde el propio Inicio —');
{
  const page = await comoTecnico();
  await desplegar(page, [['Cooperativa La Espiga', 'Nuria Cabo']]);
  await panel(page);
  ok(!await svc(page, (s) => s.conectada()), 'de partida no hay visita');

  const fila = page.locator('li').filter({ hasText: 'Cooperativa La Espiga' }).first();
  await fila.getByRole('button', { name: /^Visitar/ }).click();
  // Antes, el motivo: la casa verá por qué entra. Llega en blanco, aunque el
  // comicio pida atención: lo que se firma lo escribe quien lo firma.
  const pregunta = page.locator('dialog[data-motivo-de-la-visita]');
  await pregunta.waitFor({ state: 'visible', timeout: 5000 });
  const motivos = await svc(page, (s) => s.comiciosQuePidenAtencion().find(c => c.nombre === 'Cooperativa La Espiga').motivos);
  const campo = pregunta.locator('#motivo-de-la-visita');
  ok(!await svc(page, (s) => s.conectada()) && motivos.length > 0 && await campo.inputValue() === '',
     `«Visitar» pregunta antes el motivo, en blanco, aunque la casa tenga ${motivos.length} incidencias: «${await campo.inputValue()}»`);
  ok(await page.evaluate(() => document.activeElement?.id) === 'motivo-de-la-visita', 'con el foco en el motivo');
  // En blanco no se entra: lo dice bajo el campo, que conserva el foco.
  await campo.fill('   ');
  await pregunta.locator('[data-iniciar-la-visita]').click(); await asentado(page, 300);
  ok(!await svc(page, (s) => s.conectada())
     && /Escribe el motivo/.test(await pregunta.locator('#motivo-de-la-visita-error').innerText())
     && await campo.getAttribute('aria-invalid') === 'true'
     && await page.evaluate(() => document.activeElement?.id) === 'motivo-de-la-visita',
     'sin motivo no se abre la visita: lo dice bajo el campo, con el foco en él');
  // Con Intro el foco no se mueve: el error se anuncia, y otra vez en cada
  // intento, aunque diga lo mismo.
  const alerta = pregunta.getByRole('alert');
  const primera = await alerta.elementHandle();
  await campo.press('Enter');
  await hasta(page, (vieja) => !vieja.isConnected && document.querySelectorAll('[role="alert"]').length === 1, primera);
  ok(await primera.evaluate((e) => !e.isConnected) && await alerta.count() === 1 && /^Escribe el motivo/.test(await alerta.innerText()),
     '  y se anuncia en cada intento, también con Intro');
  // Escape la retira sin entrar, y el foco vuelve a «Visitar».
  await page.keyboard.press('Escape');
  await pregunta.waitFor({ state: 'detached', timeout: 5000 });
  ok(!await svc(page, (s) => s.conectada())
     && await page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? '').then(n => /^Visitar Cooperativa La Espiga/.test(n)),
     'Escape la cierra sin entrar, con el foco de vuelta en «Visitar»');
  await visitarConMotivo(page, fila.getByRole('button', { name: /^Visitar/ }));
  await asentado(page, 1100);
  const d = await svc(page, (s) => ({ dentro: s.conectada(), org: s.nombreDeLaCasa() }));
  ok(d.dentro, 'con su motivo, «Iniciar la visita» la abre');
  ok(d.org === 'Cooperativa La Espiga', `y en la casa correcta: ${d.org}`);
  const t = await page.locator('main').innerText();
  ok(/Visitada/.test(t), 'la fila lo dice, en vez de ofrecer otra vez la puerta');
  // El botón pulsado desaparece: el foco pasa al acto siguiente, salir.
  ok(await page.evaluate(() => document.activeElement?.textContent?.trim()) === 'Finalizar visita',
     'y el foco pasa a «Finalizar visita», el acto que viene');
  ok(/Visita a «Cooperativa La Espiga» iniciada/.test(await dicho(page)), 'y queda anunciado');
  const lasDeEntrada = await svc(page, (s) => s.registro().filter(a => /^Inicia la visita a «/.test(a.accion)).map(a => a.accion));
  ok(lasDeEntrada.length === 1 && lasDeEntrada[0] === 'Inicia la visita a «Cooperativa La Espiga»: Revisión de soporte',
     `con su acta firmada en la casa visitada, y su motivo: «${lasDeEntrada[0]}»`);
  ok((await page.locator('[data-motivo-de-la-visita]').innerText()).includes('«Revisión de soporte»'),
     'y el bloque de la visita dice por qué, como lo lee la casa');

  console.log('\n— Y se sale desde donde se anuncia —');
  const t0 = await panel(page);
  ok(await page.getByRole('button', { name: /Finalizar visita/i }).count() === 1 && /Finalizar visita/.test(t0),
     'el Inicio la termina en él, con «Finalizar visita», sin mandar a otra pantalla');
  await page.getByRole('button', { name: /Finalizar visita/i }).click();
  await asentado(page, 1000);
  ok(!await svc(page, (s) => s.conectada()), 'el botón del Inicio la cierra');
  const t1 = await page.locator('main').innerText();
  ok(/Visita a «.+» finalizada/.test(await dicho(page)), 'y lo dice');
  ok(/Sin visita en curso/.test(t1), 'y el bloque vuelve a su ausencia explicada');
  ok(await page.evaluate(() => document.activeElement?.textContent?.trim()) === 'Sin visita en curso',
     'con el foco en su título, y no en el principio de la página');
  await page.close();
}

console.log('\n— Cada aviso se anuncia, y uno anterior no borra el más reciente —');
{
  // Entrar y salir en pocos segundos: el temporizador del aviso de entrar no
  // borra el de salir. Con reloj falso.
  const page = await comoTecnico(null, { reloj: true });
  await desplegar(page, [['Cooperativa El Trigal', 'Rita Saura']]);
  await panel(page);
  await visitarConMotivo(page, page.locator('li').filter({ hasText: 'Cooperativa El Trigal' }).first().getByRole('button', { name: /^Visitar/ }));
  await asentado(page, 300);
  ok(/Visita a «.+» iniciada y anunciada en la casa\./.test(await dicho(page)), `entrar se anuncia: «${await dicho(page)}»`);
  await page.clock.fastForward(2500);
  await page.getByRole('button', { name: /Finalizar visita/i }).click(); await asentado(page, 300);
  await page.clock.fastForward(2000); await dosFotogramas(page);
  ok(/Visita a «.+» finalizada\./.test(await dicho(page)), `y el de salir sigue ahí cuando al de entrar ya le tocaba irse: «${await dicho(page)}»`);
  await page.clock.fastForward(4000); await asentado(page, 200);
  ok((await dicho(page)).trim() === '', 'hasta que le toca a él');
  await page.close();
}

console.log('\n— El Inicio del Técnico da el día de la visita cuando no es hoy —');
{
  // La visita dura hasta que se finaliza, de un día a otro si hace falta: pasado
  // el día, la hora sola sería de otro.
  const page = await comoTecnico();
  await svc(page, (s) => s.visitarComicio(s.comiciosDelServicio()[0].id, 'Revisión de soporte') === 'ok');
  await panel(page);
  const hoy = (await page.locator('[data-desde-la-visita]').innerText()).replace(/\s+/g, ' ').trim();
  ok(/^De visita desde las \d{2}:\d{2}, a la vista de la casa$/.test(hoy), `hoy, la hora sola: «${hoy}»`);
  await svc(page, (s) => s.viajarDias(3));
  await panel(page);
  const despues = (await page.locator('[data-desde-la-visita]').innerText()).replace(/\s+/g, ' ').trim();
  ok(/^De visita desde el \d{2}\/\d{2}\/\d{4} a las \d{2}:\d{2}, a la vista de la casa$/.test(despues),
     `tres días después, con su día: «${despues}»`);
  await page.close();
}

console.log('\n— Pasar a otro comicio de la casa visitada no anuncia otra visita —');
{
  // La visita es a la casa: «Visitar» en otro de sus comicios la lleva
  // consigo, con su hora y sin actas, y el aviso dice que sigue, no que empieza.
  const page = await comoTecnico();
  const ids = await svc(page, (s) => {
    const casa = s.comiciosDelServicio().find(e => s.comiciosDelServicio().filter(x => x.casa === e.casa).length > 1).casa;
    const [uno, otro] = s.comiciosDelServicio().filter(e => e.casa === casa);
    s.visitarComicio(uno.id, 'Revisión de soporte');
    return { uno: uno.id, otro: otro.id, comicio: otro.nombre, casa: s.nombreDeCasa(casa), actas: s.registro().length };
  });
  await page.goto(URL + '/#/espacios'); await quieto(page);
  await page.locator(`[data-acceder="${ids.otro}"]`).click(); await asentado(page, 600);
  const d = await svc(page, (s) => ({ activo: s.comicioActivo(), dentro: s.conectada() }));
  ok(d.activo === ids.otro && d.dentro, `«Visitar» en «${ids.comicio}» pasa a ese comicio, con la visita abierta`);
  ok((await dicho(page)).trim() === `Sigues de visita en «${ids.casa}», ahora en «${ids.comicio}».`,
     `y lo dice así, sin anunciar otra visita: «${(await dicho(page)).trim()}»`);
  await page.close();
}

console.log('\n— El comicio que no llega a votarse también pide atención —');
{
  // Con dos contribuciones vigentes, quien firma una no tiene pareja ajena y el
  // techo común vale cero: la sala de votación anuncia que no llega a votarse,
  // y el parte también. Salvo si las dejó así un olvido con votos ya dados:
  // esos no se deshacen.
  const page = await comoTecnico();
  const d = await svc(page, (s) => {
    const congelado = s.comiciosDelServicio().find(e => ['Votación', 'Clasificación'].includes(s.faseDe(e.id)));
    s.visitarComicio(congelado.id, 'Revisión de soporte');
    const { contribuciones: base, libro } = s.comicio(s.comicioActivo());
    // Una lista de una o de dos no tiene votos: sin libro.
    const mirar = (vivas) => {
      s.enComicio(s.comicioActivo(), _c => ({ ..._c, contribuciones: base.slice(0, vivas), libro: [] }));
      const parte = s.diagnosticoDeLosComicios().find(e => e.id === congelado.id);
      const motivos = s.comiciosQuePidenAtencion().find(c => c.id === congelado.id);
      return {
        vivas: s.contribucionesVivas(), techo: s.limiteEfectivo(),
        reparto: s.comparacionesPosibles(), inviable: parte.comicioInviable,
        senalado: (motivos?.motivos ?? []).some(m => m.etiqueta === 'Comicio inviable')
      };
    };
    const r = [1, 2, 3, 4].map(mirar);
    // Congelada la lista entera y ya votada, un olvido deja dos vigentes.
    s.enComicio(s.comicioActivo(), _c => ({ ..._c, libro, contribuciones: base.map((p, i) => i < 2 ? p : { id: p.id, firmada: p.firmada, estado: 'retirada' }) }));
    const olvidadas = { vivas: s.contribucionesVivas(), filas: s.comicio(s.comicioActivo()).contribuciones.length,
      inviable: s.diagnosticoDeLosComicios().find(e => e.id === congelado.id).comicioInviable };
    s.enComicio(s.comicioActivo(), _c => ({ ..._c, contribuciones: base }));
    return { casa: s.nombreDeCasa(s.casaDelComicio(congelado.id)), r, olvidadas };
  });
  const con = (n) => d.r.find(x => x.vivas === n);
  ok(con(1).inviable && con(1).techo === 0, `en «${d.casa}», con una sola contribución sigue siendo inviable`);
  ok(con(2).reparto === 0 && con(2).techo === 0,
     'con DOS vigentes el reparto de quien firma es cero, así que no vota nadie');
  ok(con(2).inviable, 'y el parte lo señala');
  ok(con(2).senalado, 'con su motivo, del mismo vocabulario que los demás');
  ok(con(3).reparto === 1 && !con(3).inviable, 'con tres hay una comparación y el comicio vive');
  ok(con(4).reparto === 3 && !con(4).inviable, 'y con cuatro, tres');
  ok(d.olvidadas.vivas === 2 && d.olvidadas.filas > 3 && !d.olvidadas.inviable,
     `congelada con ${d.olvidadas.filas}, ya votada y con dos vigentes tras el olvido, no sale inviable: un olvido no deshace los votos dados`);
  await page.close();
}

console.log('\n— La visita dice cómo está poblada la casa, que es el diagnóstico —');
{
  const page = await comoTecnico();
  await svc(page, (s) => s.visitarComicio(s.comiciosDelServicio()[0].id, 'Revisión de soporte') === 'ok');
  const t = await panel(page);
  const r = await svc(page, (s) => s.reparteDeLaCasa());
  ok(new RegExp(`${r.anfitriones}\\s+Anfitri(ón|ones)`).test(t), `${r.anfitriones} Anfitriones`);
  ok(new RegExp(`${r.gestores}\\s+Gestor(es)?`).test(t), `${r.gestores} Gestores`);
  // Quienes tienen voto, que no son solo los Participantes: también el
  // Anfitrión y los Gestores cotejados. Por eso no se rotulan «Participantes».
  ok(new RegExp(`${r.participantes}\\s+con voto`).test(t) && !/\d+\s+Participantes?\b/.test(t),
     `${r.participantes} con voto, y no «Participantes», que es un rol`);
  cifrasDeLaVisita = await cifras(page);
  ordenDeLaVisita = await ordenDeLasCifras(page);
  // Quienes pueden publicar y votar: sin altas sin activar ni el Técnico
  // (socio del Ateneo, pero no vota).
  const casa = await svc(page, (s) => ({
    conVoto: s.censoDeLaCasa().filter(u => u.cuenta.estado === 'VERIFICADA' && u.cuenta.rol !== 'Técnico').length,
    tecnicos: s.censoDeLaCasa().filter(u => u.cuenta.rol === 'Técnico').length
  }));
  ok(casa.tecnicos > 0 && r.participantes === casa.conVoto,
     `y los contados con voto son los que pueden votar: ni las altas sin activar ni el Técnico socio (${r.participantes})`);
  await page.close();
}
{
  // Una casa recién desplegada no tiene Gestor: el cero se ve.
  const page = await comoTecnico();
  await desplegar(page, [['Cooperativa La Espiga', 'Nuria Cabo']]);
  await panel(page);
  const fila = page.locator('li').filter({ hasText: 'Cooperativa La Espiga' }).first();
  await visitarConMotivo(page, fila.getByRole('button', { name: /^Visitar/ }));
  await asentado(page, 1100);
  const t = await page.locator('main').innerText();
  const r = await svc(page, (s) => s.reparteDeLaCasa());
  ok(r.gestores === 0, 'la casa nueva no tiene Gestor');
  ok(/0\s+Gestores/.test(t), 'y el cero se ve en el reparto de la visita');
  // Un cero en Anfitriones o Gestores es una falta, y va en color de aviso.
  const enAviso = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('main [data-reparto] li')].map(li =>
    [li.querySelector('span:last-child')?.textContent.trim(), li.querySelector('[data-cifra]')?.classList.contains('text-aviso')])));
  const sinGestor = await enAviso();
  ok(sinGestor['Gestores'] === true && sinGestor['Anfitrión'] === false, `en color de aviso, y el Anfitrión que sí hay, no (${JSON.stringify(sinGestor)})`);
  await svc(page, (s) => {
    const anfitriona = Object.entries(s.cuentasDe(s.casaActiva())).find(([, e]) => e.rol === 'Anfitrión')[0];
    s.enMiembro(s.casaActiva(), anfitriona, m => ({ ...m, rol: 'Participante' }));
  });
  await asentado(page, 300);
  const sinNadie = await enAviso();
  ok(sinNadie['Anfitriones'] === true && sinNadie['Gestores'] === true, `y sin Anfitrión, también su cero (${JSON.stringify(sinNadie)})`);
  await page.close();
}

console.log('\n— La Dirección sin Técnicos ve su cero en color de aviso —');
{
  // Sin Técnicos nadie visita las casas: en la cadena de confianza, un cero
  // ahí es una falta.
  const page = await ir('Propietario');
  const tecnicos = await svc(page, (s) => {
    for (const casa of Object.values(s._casas()))
      for (const m of casa.miembros) if (m.rol === 'Técnico') s.nombrar(casa.id, m.nombre, 'Participante');
    return s.reparteDelServicio().tecnicos;
  });
  const sinGestor = await sinGestoraEnElClubAlpino(page);
  await page.goto(URL + '/#/panel-propietario'); await quieto(page);
  const cadena = await page.evaluate(() => [...document.querySelectorAll('main [data-reparto] li')].map(li =>
    ({ dice: [...li.children].map(c => c.textContent.trim()).join(' '), aviso: li.querySelector('[data-cifra]')?.classList.contains('text-aviso') })));
  ok(tecnicos === 0 && cadena[0]?.dice === '0 Técnicos' && cadena[0]?.aviso && cadena.slice(1).every(c => !c.aviso),
     `con su único Técnico pasado a Participante, «${cadena[0]?.dice}» va en color de aviso, y las demás cifras no`);
  const inicio = await page.locator('main').innerText();
  ok(sinGestor && /Tiene incidencias uno/.test(inicio) && !/lo ve un Técnico/.test(inicio),
     'y con un comicio sin Gestor, no dice que el detalle lo ve un Técnico: no queda ninguno');
  await page.close();
}

console.log('\n— Sin visita, ningún comicio se da por visitado —');
{
  // El Técnico arranca fuera de toda casa: el comicio que pide atención ofrece
  // «Visitar», no «Visitada».
  const page = await comoTecnico();
  const base = await svc(page, (s) => {
    const casa = s.casaDelComicio('1');
    const gestora = Object.entries(s.cuentasDe(casa)).find(([, e]) => e.rol === 'Gestor')[0];
    s.enMiembro(casa, gestora, m => ({ ...m, rol: 'Participante' }));
    return { id: '1', fuera: s.comicioActivo() === '' && s.casaActiva() === '', visita: s.conectada(),
             pide: s.comiciosQuePidenAtencion().some(c => c.id === '1') };
  });
  await panel(page);
  const fila = page.locator('li').filter({ has: page.locator(`[data-acceder="${base.id}"]`) });
  ok(base.fuera && !base.visita && base.pide && await fila.count() === 1 && !/Visitada|De visita/.test(await page.locator('main').innerText()),
     'sin Gestora, la Asamblea general pide atención, y su fila ofrece «Visitar»: el Técnico no está en ninguna casa');
  await page.close();
}

// Un desplazamiento lateral interno no se ve, y esconde la última columna, la
// del botón. Se mira con incidencias, que es cuando menos cabe: las chapas
// ensanchan la columna del Estado hasta meterla bajo la de la Visita. El porqué
// de cada una se lee en la tabla, no en un «title».
console.log('\n— En un escritorio, la tabla de acceso cabe entera, botón incluido, y cada incidencia dice por qué —');
{
  const page = await comoTecnico();
  await desplegar(page, [['Cooperativa La Espiga', 'Nuria Cabo']]);
  for (let i = 0; i < 3; i++) {
    await page.getByRole('button', { name: 'Avanzar una semana' }).click(); await quieto(page);
  }
  const motivos = await svc(page, (s) => s.comiciosQuePidenAtencion().flatMap(c => c.motivos.map(m => m.etiqueta + '|' + m.porque)));
  ok(motivos.length >= 3, `hay incidencias de verdad en las casas: ${motivos.length}`);
  for (const ancho of [1024, 1280]) {
    await alAncho(page, ancho, 900);
    const d = await page.evaluate(() => {
      const t = [...document.querySelectorAll('table')].find((x) => /Visita/.test(x.querySelector('thead')?.textContent || ''));
      const marco = t?.closest('.marco-tabla');
      const estado = [...t.querySelectorAll('thead th')].find(th => /Estado/.test(th.textContent || ''));
      const clavada = t.querySelector('thead th:last-child');
      return marco && {
        pide: marco.scrollWidth, tiene: marco.clientWidth,
        estadoLibre: estado.getBoundingClientRect().right <= clavada.getBoundingClientRect().left + 1,
        botonDentro: t.querySelector('tbody td:last-child button')?.getBoundingClientRect().right <= marco.getBoundingClientRect().right + 1,
        texto: t.innerText.replace(/\s+/g, ' '),
        titulos: t.querySelectorAll('[title]').length
      };
    });
    // El Estado las cuenta con el nombre del manual y del parte. «Aviso», en la
    // pantalla del Técnico, es el de su visita y el que flota tras un acto.
    ok(/\b\d+ incidencias?\b/.test(d.texto) && !/\b\d+ avisos?\b/.test(d.texto),
       `a ${ancho} px, el Estado las cuenta como incidencias, no como avisos: ${(d.texto.match(/\b\d+ (incidencias?|avisos?)\b/g) ?? []).join(', ')}`);
    ok(!!d && d.pide <= d.tiene + 1, `y la tabla no se desplaza de lado: pide ${d && d.pide} y tiene ${d && d.tiene}`);
    ok(!!d && d.estadoLibre && d.botonDentro, 'y la columna del Estado no queda debajo de la de la Visita, cuyo botón se ve entero');
    const ocultos = motivos.map(m => m.split('|')).filter(([e, p]) => !d.texto.toUpperCase().includes(e.toUpperCase()) || !d.texto.includes(p));
    ok(!ocultos.length, ocultos.length ? `incidencias sin su porqué a la vista: ${ocultos.map(o => o[0]).join(', ')}`
                                       : 'y cada incidencia se lee con su porqué, dentro de la tabla');
    ok(d.titulos === 0, `y ninguno se esconde en un «title» (${d.titulos})`);
  }
  await page.close();
}

// Donde no cabe, la tabla se desplaza en su carril, con la columna de la Visita
// clavada y una sombra mientras quede algo. Con el espaciado de fábrica cabe
// desde que deja las fichas; con el de quien lee (WCAG 1.4.12), que ensancha
// lo escrito y no el corte, a 768 px ya no. En el teléfono no se clava: solo
// se vería el número de fila.
console.log('\n— Donde no cabe, el botón de la visita no se va con ella —');
{
  const page = await comoTecnico('/#/espacios', { viewport: { width: 768, height: 900 } });
  await page.addStyleTag({ content: ESPACIADO });
  await dosFotogramas(page);
  const marco = page.locator('.marco-tabla').filter({ has: page.locator('th', { hasText: 'Visita' }) });
  const d = await marco.evaluate((m) => ({ pide: m.scrollWidth, tiene: m.clientWidth }));
  ok(d.pide > d.tiene, `a 768 px y con el espaciado de quien lee, la tabla sí se desplaza (pide ${d.pide} y tiene ${d.tiene}), que es lo que se mira`);
  const botones = marco.locator('tbody td:last-child button');
  const vistos = async () => {
    let n = 0;
    for (let i = 0; i < await botones.count(); i++) if (await aLaVista(botones.nth(i))) n++;
    return n;
  };
  const total = await botones.count();
  ok(total > 0 && await vistos() === total, `los ${total} botones de la visita se ven sin desplazar la tabla`);
  const sombra = (opacidad) => page.waitForFunction(([o]) => getComputedStyle(
    document.querySelector('.accion-fija tbody td:last-child'), '::before').opacity === o, [opacidad],
    { timeout: 3000 }).then(() => true, () => false);
  ok(await sombra('1'), 'y una sombra avisa de que la tabla sigue por debajo de ellos');
  await marco.evaluate((m) => { m.scrollLeft = m.scrollWidth; });
  ok(await sombra('0'), 'que se retira al llegar al final, cuando ya no hay nada debajo');
  ok(await vistos() === total, 'y los botones siguen donde estaban');

  // La celda clavada es opaca y copia el fondo de su fila (cabecera y cuerpo,
  // dos temas). Si uno de los dos cambia solo, queda de otro color. Opaca por
  // sí misma: transparente, también «copiaría» el de su fila, el que se ve a
  // través, con las columnas que pasan por debajo.
  //
  // El fondo visible: el suyo o el del primer antepasado opaco, con los
  // translúcidos fundidos.
  const fondos = () => marco.evaluate(conColores(({ rgb, fondoDe }, m) => {
    const fondo = (el) => fondoDe(el).slice(0, 3).map(Math.round).join(',');
    const th = m.querySelector('thead th:last-child'), td = m.querySelector('tbody td:last-child');
    return { cabecera: fondo(th.previousElementSibling), clavadaCabecera: fondo(th),
             fila: fondo(td.previousElementSibling), clavadaFila: fondo(td),
             propios: [th, td].map((c) => Number(rgb(getComputedStyle(c).backgroundColor).split(',')[3])) };
  }));
  for (const tema of ['claro', 'oscuro']) {
    // Con las transiciones acabadas: el fondo se funde al cambiar de tema.
    await page.evaluate((t) => document.documentElement.classList.toggle('dark', t === 'oscuro'), tema);
    await transicionesAcabadas(page);
    const f = await fondos();
    ok(f.propios.every((a) => a === 255),
       `en tema ${tema}, la celda clavada pinta su propio fondo, sin transparencia (alfa ${f.propios.join(' y ')} de 255)`);
    ok(f.clavadaCabecera === f.cabecera && f.clavadaFila === f.fila,
       `en tema ${tema}, la celda clavada lleva el fondo de su fila: cabecera ${f.clavadaCabecera} sobre ${f.cabecera}, cuerpo ${f.clavadaFila} sobre ${f.fila}`);
  }
  await page.evaluate(() => document.documentElement.classList.remove('dark'));

  await page.setViewportSize({ width: 390, height: 900 });
  const posicion = await marco.evaluate((m) => getComputedStyle(m.querySelector('tbody td:last-child')).position);
  ok(posicion === 'static', `en un teléfono la columna no se clava (${posicion})`);
  await page.close();
}

// Lo que ocupa una fila entera va al ancho del carril, no al de la tabla
// (`ancho-del-carril`, styles.css): con la tabla desplazada de lado, las
// incidencias de una casa se quedan donde están. Se miran las de una casa
// recién desplegada, sin Gestor, a 768 px y con la tabla al final. Con el
// espaciado de fábrica la tabla cabe: se le pone el de quien lee (WCAG
// 1.4.12), con el que no.
console.log('\n— Con la tabla desplazada de lado, las incidencias de una casa no se van con ella —');
{
  const page = await comoTecnico();
  await desplegar(page, [['Casa del Carril', 'Rosa Carril']]);
  await page.setViewportSize({ width: 768, height: 900 });
  await page.goto(URL + '/#/espacios'); await quieto(page);
  await page.addStyleTag({ content: ESPACIADO });
  await dosFotogramas(page);
  const marco = page.locator('.marco-tabla').filter({ has: page.locator('th', { hasText: 'Visita' }) });
  const sitio = () => marco.evaluate((m) => {
    const listas = [...m.querySelectorAll('tbody td[colspan] ul')].filter((u) => u.checkVisibility());
    const borde = m.getBoundingClientRect().left;
    return { desplazado: m.scrollLeft, cabe: m.scrollWidth <= m.clientWidth, listas: listas.length,
             desdeElBorde: listas.map((u) => Math.round(u.getBoundingClientRect().left - borde)) };
  });
  const antes = await sitio();
  await marco.evaluate((m) => { m.scrollLeft = m.scrollWidth; }); await dosFotogramas(page);
  const tras = await sitio();
  ok(!antes.cabe && tras.desplazado > 0 && tras.listas > 0 && tras.desdeElBorde.every((x, i) => x >= 0 && x === antes.desdeElBorde[i]),
     `a 768 px, con la tabla desplazada ${tras.desplazado} px hasta el final, cada lista de incidencias sigue a ${tras.desdeElBorde.join(', ')} px del borde del marco, como antes de desplazarla (${antes.desdeElBorde.join(', ')})`);
  await page.close();
}

// El parte cuenta los roles en la casa y el voto en el censo del comicio
// (`vigilancia.ts`): la comisión del Ateneo deja fuera a su Gestora y no está
// «Sin Gestor»; restringida a una sola persona, su censo es corto aunque la
// casa tenga muchas cuentas con voto.
console.log('\n— El parte mira la casa para los roles, y el comicio para el voto —');
{
  const page = await comoTecnico();
  const d = await svc(page, (s) => {
    const parte = () => s.diagnosticoDeLosComicios().find(e => e.id === '5');
    const comision = Object.values(s._comicios()).find(x => x.id === '5');
    const estados = s.cuentasDe(comision.casa), censo = s.censoDe('5');
    const casa = s.censoDeLaCasaDe(comision.casa);
    const gestores = (lista) => lista.filter(u => estados[u.nombre]?.rol === 'Gestor').map(u => u.nombre);
    const antes = { fase: s.faseDe('5'), enElCenso: gestores(censo), enLaCasa: gestores(casa), censo: censo.length,
      sinGestor: parte().sinGestor, corto: parte().censoInsuficiente };
    // Un vínculo que en la casa tiene una sola persona.
    const porVinculo = new Map();
    for (const u of casa) porVinculo.set(u.vinculo, [...(porVinculo.get(u.vinculo) ?? []), u.nombre]);
    const [solo] = [...porVinculo].find(([, nombres]) => nombres.length === 1) ?? [];
    s.enComicio('5', _c => ({ ..._c, ambito: { vinculos: [solo], incluidos: [], excluidos: [] } }));
    return { antes, despues: { vinculo: solo, casa: casa.length, censo: s.censoDe('5').length, corto: parte().censoInsuficiente } };
  });
  ok(d.antes.enElCenso.length === 0 && d.antes.enLaCasa.length > 0 && d.antes.sinGestor === false,
     `la comisión deja fuera de su censo a ${d.antes.enLaCasa.join(', ')}, y el parte no la da «Sin Gestor»: el rol es de la casa`);
  ok(d.antes.fase === 'Publicación' && d.antes.censo >= 2 && d.antes.corto === false,
     `con ${d.antes.censo} personas en su censo, en ${d.antes.fase}, su censo no es corto`);
  ok(d.despues.censo === 1 && d.despues.casa > 2 && d.despues.corto === true,
     `restringida a «${d.despues.vinculo}», con una sola persona de las ${d.despues.casa} de la casa, el parte la da por censo corto`);
  await page.close();
}

console.log('\n— Y el perfil del personal del servicio habla de su puesto —');
// Los contadores («0/1», «0/20») se buscan con el espacio que los rodea en el
// marcado. Primero se comprueba que en el perfil del Participante sí están.
const CONTADOR = /^\s*\d+\s*\/\s*\d+\s*$/;
{
  const page = await ir('Participante', 'Votación', '/#/mi-perfil');
  ok(await page.getByText(CONTADOR).count() === 2, 'el perfil de quien participa sí cuenta contribuciones y comparaciones');
  await page.close();
}
for (const [rol, puesto] of [['Técnico', 'Personal del servicio'], ['Propietario', 'Dirección del servicio']]) {
  const page = await ir(rol, null, '/#/mi-perfil');
  const t = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
  const casas = await svc(page, (s) => Object.values(s._casas()).map(c => c.nombre));
  ok(t.toUpperCase().includes(puesto.toUpperCase()), `${rol}: su perfil dice dónde está, «${puesto}»`);
  ok(casas.length > 1 && casas.every(c => !t.toUpperCase().includes(c.toUpperCase())), 'y no el nombre de ninguna casa: no es de ninguna');
  ok(!/vínculo/i.test(t), 'ni un vínculo que decida en qué comicios entra');
  ok(await page.getByText(CONTADOR).count() === 0, 'ni contadores de contribuciones y comparaciones que no puede hacer');
  ok(/no publicas ni votas/.test(t), 'y lo dice: no publica ni vota');
  if (rol === 'Propietario') {
    ok(!/Tus votos se anulan|dejar antes el rol/.test(t) && /no deja rastro que olvidar/.test(t),
       'y el olvido no le pide dejar un rol del que no lo releva nadie: no tiene rastro que olvidar');
  } else {
    // Donde iría el botón, un renglón con su candado y no otra caja roja dentro
    // de la zona: no es un error. Y solo el relevo del rol propio, no el de los
    // otros roles.
    const sin = await page.evaluate(() => {
      const p = document.querySelector('[data-zona-de-peligro] [data-sin-olvido]');
      return p && { texto: p.innerText.replace(/\s+/g, ' ').trim(), candado: !!p.querySelector('svg'),
        cajas: document.querySelectorAll('[data-zona-de-peligro] app-recuadro').length };
    });
    ok(!!sin && /a un Técnico lo releva la Dirección/.test(sin.texto) && !/\ba un (Gestor|Anfitrión)\b/.test(sin.texto)
       && sin.candado && sin.cajas === 0,
       `el Técnico sí: que antes lo releve la Dirección, en un renglón con su candado y sin caja dentro de la zona${sin ? ` («${sin.texto}», ${sin.cajas} cajas)` : ' (no está)'}`);
    // Y la zona no le cuenta como suyo lo que el olvido borra a quien vota:
    // no tiene votos ni contribución, y el censo de su casa lo lista sin voto.
    const suyas = ['Tus votos se anulan', 'Tu contribución se retira', 'Tu cuenta desaparece', 'Solo en esta casa', 'Tu nombre se tacha'].filter((f) => t.includes(f));
    ok(suyas.length === 0 && /no publicas ni votas, y el censo de tu casa te incluye sin voto/.test(t),
       `  sin enumerarle lo que borra a quien participa${suyas.length ? ` (le dice: ${suyas.join(', ')})` : ''}`);
  }
  await page.close();
}

console.log('\n— Y su hermana la Dirección, con el mismo esquema —');
{
  // Como en la visita del Técnico, las cifras cuentan: no es un menú de
  // casillas al mismo sitio.
  const page = await ir('Propietario');
  const t = await page.locator('main').innerText();
  const r = await svc(page, (s) => s.reparteDelServicio());
  for (const [rol, rotulo, n] of [['Técnicos', 'Técnicos?', r.tecnicos], ['Anfitriones', 'Anfitri(ón|ones)', r.anfitriones],
    ['Gestores', 'Gestor(es)?', r.gestores], ['Con voto', 'con voto', r.participantes]]) {
    ok(new RegExp(`${n}\\s+${rotulo}`).test(t), `${rol}: ${n}`);
  }
  // La última cuenta a quien tiene voto, y lo dice: rotulada «Participantes»,
  // no cuadraría con la cifra del mismo nombre en Permisos, que cuenta un rol.
  const delRol = await svc(page, (s) => s.censoDelServicio().filter(f => f.cuenta.rol === 'Participante').length);
  ok(delRol !== r.participantes && !/\d+\s+Participantes?\b/.test(t),
     `y no la llama «Participantes»: con voto hay ${r.participantes}, y Participantes, en Permisos, ${delRol}`);
  // El mismo esquema, también a la vista: la casa visitada cuenta a los suyos
  // con la letra y el tamaño de la cadena, y sus tres cifras no ocupan más que
  // las cuatro de esta.
  const cadena = await cifras(page);
  const v = cifrasDeLaVisita;
  ok(v && cadena.letra && cadena.tamano > 0 && v.letra === cadena.letra && v.tamano === cadena.tamano && v.ancho > 0 && v.ancho <= cadena.ancho,
     `las cifras de la visita van como las de la cadena: en ${v?.letra} de ${v?.tamano} px (la cadena, en ${cadena.letra} de ${cadena.tamano}), y juntas en ${v?.ancho} px (la cadena, en ${cadena.ancho})`);
  // Y todas en un orden, el de la actividad y la cuenta: la cifra y, debajo,
  // lo que cuenta, en el color del texto, que la completa («4 Gestores»).
  const piezas = [...await ordenDeLasCifras(page), ...(ordenDeLaVisita ?? [])];
  const desordenadas = piezas.filter((p) => !p.encima || p.color !== piezas[0].color);
  const sinConcordar = piezas.filter((p) => p.reparto && !concuerda(p));
  ok(ordenDeLaVisita?.length === 3 && piezas.length >= 13 && desordenadas.length === 0 && sinConcordar.length === 0,
     `en los Inicios de la Dirección y del Técnico, las ${piezas.length} cifras llevan debajo lo que cuentan, en el color del texto y concordando: ${piezas.filter((p) => p.reparto).map((p) => p.dice).join(', ')}` +
     (desordenadas.length ? `; no: ${desordenadas.map((p) => `«${p.dice}» (${p.encima ? p.color : 'el rótulo encima'})`).join(', ')}` : '') +
     (sinConcordar.length ? `; sin concordar: ${sinConcordar.map((p) => p.dice).join(', ')}` : ''));
  const real = await svc(page, (s) => ({
    tecnicos: s.censoDelServicio().filter(f => f.cuenta.rol === 'Técnico').length,
    casas: s.comiciosDelServicio().length,
    deUnaCasa: s.censoDelServicio().filter(f => f.casa === '1' && f.cuenta.rol === 'Anfitrión').length
  }));
  ok(r.tecnicos === real.tecnicos, 'las cifras son del censo del servicio entero');
  ok(r.anfitriones !== real.deUnaCasa, `y no de una casa suelta (${r.anfitriones} en el servicio frente a ${real.deUnaCasa} en una sola)`);

  // Ni lleva a las actas de ninguna casa: la Dirección no está en ninguna, y
  // su Transparencia no es suya.
  ok(await svc(page, (s) => s.comicioActivo() === '' && s.casaActiva() === '')
     && await page.locator('main a[href*="auditoria"]').count() === 0,
     'ni ofrece las actas de ninguna casa: la Dirección no está en ninguna');
  await page.close();
}

console.log('\n— La Dirección sabe cómo van los comicios, pero no baja al campo —');
{
  const page = await comoTecnico();   // Técnico: despliega dos casas sin Gestor
  await desplegar(page, [['Cooperativa La Espiga', 'Nuria Cabo'], ['Peña Ciclista El Puerto', 'Damián Sanz']]);
  await volverAEntrar(page, 'Propietario');
  const t = await page.locator('main').innerText();
  // Los nombres de las casas, del servicio: así se vigilan todas.
  const d = await svc(page, (s) => ({ con: s.comiciosConIncidencias(), total: s.comiciosDelServicio().length,
    casas: [...new Set(s.comiciosDelServicio().map(e => s.nombreDeCasa(e.casa)))] }));
  ok(d.con > 0, `${d.con} de ${d.total} comicios piden atención`);
  ok(new RegExp(`Tienen incidencias ${d.con} de los ${d.total} comicios\\. El detalle lo ve un Técnico en su parte de guardia\\.`).test(t.replace(/\n/g, ' ')),
     'y su Inicio lo dice, y quién ve el detalle');
  ok(d.casas.length >= 4 && d.casas.every(c => c && c.length > 3),
     `el servicio conoce ${d.casas.length} casas por su nombre: ${d.casas.join(', ')}`);
  // Ninguna, ni un enlace a sus actas.
  const asoman = d.casas.filter(c => t.includes(c));
  ok(asoman.length === 0 && !/\bVisitar\b/.test(t),
     `sin lista ni puertas: atenderlas es del Técnico, no de quien dirige${asoman.length ? ` (asoman ${asoman.join(', ')})` : ''}`);
  await page.close();
}

// El guardián decide antes de que se descargue el código de la sala: con una
// estrategia de precarga o un `import` directo, cualquiera se traería el Inicio
// de la Dirección.
//
// El control negativo cuenta los trozos pedidos al entrar; con todo precargado
// diría «cero» en vacío. Por eso el positivo exige ver bajar el trozo de las
// salas que sí se abren.
console.log('\n— La sala que no te toca ni siquiera se te descarga —');
{
  const page = await ir('Participante', 'Votación');
  const pedidos = [];
  page.on('request', r => { if (/\.m?js(\?|$)/.test(r.url())) pedidos.push(r.url()); });

  // Navegación interna: recargar traería el paquete inicial entero.
  const irA = async (sala) => {
    pedidos.length = 0;
    await page.evaluate((s) => { location.hash = '#/' + s; }, sala);
    await asentado(page, 1500);
    return { hash: await page.evaluate(() => location.hash), trozos: pedidos.length };
  };

  for (const sala of ['auditoria', 'mi-perfil', 'votar']) {
    const r = await irA(sala);
    ok(r.hash === '#/' + sala, `un Participante entra en /${sala}`);
    ok(r.trozos > 0, `y su código se descarga entonces (${r.trozos} trozo(s))`);
  }

  for (const sala of ['servicio', 'espacios', 'permisos']) {
    const r = await irA(sala);
    ok(r.hash === '#/panel', `/${sala} no es suya: vuelve a ${r.hash}`);
    ok(r.trozos === 0, `y no se descarga ni un trozo de esa sala (${r.trozos})`);
  }
  await page.close();
}

// ---------------------------------------------------------------------------
// `PrecargarLasPublicas` trae en segundo plano el manifiesto, la metodología y
// los manuales mientras se lee la portada: entrar no pide ningún trozo (el
// control positivo de arriba demuestra que este recuento los ve).
console.log('\n— Lo público ya está descargado antes de que se pida —');
{
  const page = await nuevaSesion({ viewport: { width: 1400, height: 1000 } });
  // Sin sesión, desde la portada. Se espera a que la precarga acabe: el
  // enrutador apunta en cada ruta el componente que trajo.
  ok(await hastaQueElServicio(page, (s) =>
    ['manifiesto', 'metodologia', 'manual/:fichero'].every((p) => !!window.ng.getComponent(document.querySelector('app-root')).enrutador.config.find((c) => c.path === p)?._loadedComponent)),
  'la portada precarga el manifiesto, la metodología y los manuales');

  const pedidos = [];
  page.on('request', r => { if (/\.m?js(\?|$)/.test(r.url())) pedidos.push(r.url()); });

  for (const sala of ['manifiesto', 'metodologia', 'manual/participante']) {
    pedidos.length = 0;
    await page.evaluate((s) => { location.hash = '#/' + s; }, sala);
    await asentado(page, 1500);
    const hash = await page.evaluate(() => location.hash);
    ok(hash === '#/' + sala, `cualquiera entra en /${sala}, que no tiene guardián`);
    ok(pedidos.length === 0,
       `y no pide nada al entrar: ya se había precargado (${pedidos.length} trozo(s))`);
  }
  await page.close();
}

// La lectura en segundo plano que no llega se calla, porque la pantalla en que
// se está no ha fallado, y se vuelve a pedir en la navegación siguiente.
console.log('\n— Y si una lectura en segundo plano no llega, la pantalla no dice que haya fallado —');
{
  const page = await nuevaSesion({ etiqueta: 'precarga' });
  const llegada = (p) => hastaQueElServicio(page, (s, p) =>
    !!window.ng.getComponent(document.querySelector('app-root')).enrutador.config.find((c) => c.path === p)?._loadedComponent, p);
  // El trozo de la metodología, por la ruta que lo importa: su nombre lo pone
  // la compilación.
  const trozo = await svc(page, () => String(window.ng.getComponent(document.querySelector('app-root')).enrutador.config
    .find((c) => c.path === 'metodologia').loadComponent).match(/chunk-[\w-]+\.js/)?.[0]);
  await provocarFallo(page, '**/' + trozo, 404);
  await page.goto('about:blank'); await page.goto(URL + '/#/'); await quieto(page);
  const otra = await llegada('manual/:fichero');
  await ventana(page, 500, 'que el trozo que no llega no saque el aviso de un error inesperado');
  ok(!!trozo && otra && await page.locator('[data-fallo-inesperado]').count() === 0,
     `sin la metodología (${trozo}), la portada no dice que algo haya fallado`);
  await page.unroute('**/' + trozo);
  await page.evaluate(() => { location.hash = '#/login'; }); await quieto(page);
  ok(await llegada('metodologia'), 'y con la red de vuelta, la navegación siguiente la trae');
  await page.close();
}

console.log('\n— Una dirección que no existe devuelve a casa, no a la calle —');
{
  const page = await nuevaSesion({ etiqueta: 'errata' });
  await page.goto(URL + '/#/no-existe'); await quieto(page);
  ok(rutaDe(page) === '#/', `sin sesión, a la portada (${rutaDe(page)})`);
  ok(await avisado(page) === 'Esa dirección no existe: estás en la portada.', 'y avisa de que la dirección no existía');
  await volverAEntrar(page, 'Gestor', 'Votación');
  await page.goto(URL + '/#/no-existe'); await quieto(page);
  ok(rutaDe(page) === '#/panel-gestor', `con sesión, a su Inicio (${rutaDe(page)})`);
  const aviso = page.locator('[data-aviso-navegacion]');
  ok(await avisado(page) === 'Esa dirección no existe: estás en Inicio.', `y avisa de por qué está ahí: «${await avisado(page)}»`);
  ok(await aviso.isVisible() && await aviso.getAttribute('role') === 'alert', 'con la burbuja a la vista, y anunciada al aparecer');
  // Sin espera fija: se le pregunta hasta que se va, con un tope holgado.
  await aviso.waitFor({ state: 'detached', timeout: 6000 }).catch(() => {});
  ok(await avisado(page) === '', 'que se va sola');
  await page.goto(URL + '/#/panel-gestor'); await quieto(page);
  await page.goto(URL + '/#/votar'); await quieto(page);
  ok(await avisado(page) === '', 'y una dirección que sí existe no dice nada');
  await page.close();
}

console.log('\n— Y su aviso se distingue sobre lo que va en la tinta —');
{
  // En la portada, el cierre y el pie van en la tinta en los dos temas, y el
  // aviso flotante cae sobre ellos al llegar al final de la página. En el tema
  // claro la caja del aviso es también de la tinta, y sin su filete claro su
  // texto se leería como un renglón más de lo que tapa: el filete ha de llegar
  // a 3:1 con la caja y con lo que tapa. Arriba, sobre la página, no hace
  // falta: allí la caja se recorta sola. El reloj va parado, para que el aviso
  // no se vaya mientras se baja.
  for (const [ancho, alto] of [[390, 844], [1280, 800]]) {
    const page = await nuevaSesion({ viewport: { width: ancho, height: alto }, reloj: true, etiqueta: `aviso-en-la-tinta-${ancho}` });
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto(URL + '/#/no-existe'); await quieto(page);
    await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' })); await dosFotogramas(page);
    const m = await page.locator('[data-aviso-navegacion]').evaluate(conColores(({ rgba, razon, fondoDe }, aviso) => {
      const r = aviso.getBoundingClientRect();
      const debajo = document.elementsFromPoint(r.left + r.width / 2, r.top + 2).find((e) => !e.closest('[data-avisos-abajo]'));
      const s = getComputedStyle(aviso);
      const filete = s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 1 ? rgba(s.outlineColor) : null;
      const caja = rgba(s.backgroundColor), fondo = fondoDe(debajo);
      const d = (x) => Math.round(x * 10) / 10;
      return { enLaTinta: !!debajo?.closest('[data-cierre], app-pie'), caja: d(razon(caja, fondo)),
               filete: filete ? [d(razon(filete, caja)), d(razon(filete, fondo))] : null };
    }));
    ok(m.enLaTinta && m.filete?.every((x) => x >= 3),
       `a ${ancho} px, al final de la portada, sobre lo que va en la tinta (caja a ${m.caja}:1 con lo que tapa), su filete llega a ${m.filete?.join(':1 con la caja y a ')}:1 con lo que tapa`);
    await page.close();
  }
}

console.log('\n— Y una con un «%» roto, también —');
{
  // Un «%» que no escapa nada, o una letra cortada a medias al copiar el
  // enlace. El enrutador de Angular no la sabe leer, y caería en la portada sin
  // decir nada, también con la sesión abierta (NG04018).
  const page = await ir('Gestor', 'Votación', null, { etiqueta: 'direcciones' });
  const dicho = () => avisado(page), hash = () => rutaDe(page);
  await page.goto(URL + '/#/%E0%A4%A'); await quieto(page);
  ok(hash() === '#/panel-gestor' && await dicho() === 'Esa dirección no existe: estás en Inicio.',
     `una dirección que no se lee lleva al Inicio, y lo dice (${hash()}, «${await dicho()}»)`);
  // Con la sala bien escrita, a la sala: lo roto es la búsqueda, que se lee
  // tal cual.
  await page.goto(URL + '/#/manual/gestor?buscar=votaci%C3%B'); await quieto(page);
  const titulo = (await page.locator('h1').first().textContent()).trim();
  ok(hash().startsWith('#/manual/gestor?') && titulo === 'Manual del Gestor',
     `una búsqueda cortada a medias abre el manual que se pedía (${hash()}, «${titulo}»)`);
  await page.goto(URL + '/#/auditoria#%'); await quieto(page);
  ok(hash().startsWith('#/auditoria#'), `y un documento roto, Transparencia (${hash()})`);

  console.log('\n— Y una con paréntesis, que la aplicación no usa —');
  // Angular lee los paréntesis como salidas con nombre o grupos dentro de la
  // ruta. Con una salida que no hay fallaría la navegación entera (NG04002);
  // con un grupo, la redirección (NG04019); y sin cerrar, se caería en la
  // portada.
  for (const direccion of ['#/auditoria(aux:x)', '#/votar/(x)']) {
    await page.goto(URL + '/#/manual/gestor'); await quieto(page);
    await page.goto(URL + '/' + direccion); await quieto(page);
    ok(hash() === '#/panel-gestor' && await dicho() === 'Esa dirección no existe: estás en Inicio.',
       `«${direccion}» lleva al Inicio, y lo dice (${hash()}, «${await dicho()}»)`);
  }
  await page.goto(URL + '/#/votar(('); await quieto(page);
  ok(hash() === '#/votar' && await dicho() === '«votar((» no existe, pero se parece a «votar»: estás en «Sala de votación».',
     `y sin cerrar, la sala que se parece (${hash()}, «${await dicho()}»)`);

  console.log('\n— Una errata en la dirección lleva a la sala que se quería —');
  await page.goto(URL + '/#/manual/gestor'); await quieto(page);
  await page.goto(URL + '/#/votr'); await quieto(page);
  ok(hash() === '#/votar', `«#/votr» lleva a la sala de votación (${hash()})`);
  ok(await dicho() === '«votr» no existe, pero se parece a «votar»: estás en «Sala de votación».', 'y dice cómo se escribe');
  // La sala conserva su guardián: los permisos no son del Gestor.
  await page.goto(URL + '/#/permsos'); await quieto(page);
  ok(hash() === '#/panel-gestor', `y la sala adivinada decide como si se hubiera escrito bien (${hash()})`);
  // Y a una que a su vez redirige, también.
  await page.goto(URL + '/#/manuales'); await quieto(page);
  ok(hash() === '#/manual/indice', `«#/manuales» lleva al índice de los manuales (${hash()})`);
  ok(await dicho() === '«manuales» no existe, pero se parece a «manual»: estás en «Manuales de uso».',
     `y el aviso nombra la página a la que se llega, no la ruta: «${await dicho()}»`);
  await page.goto(URL + '/#/espacioz'); await quieto(page);
  ok(hash() === '#/panel-gestor', 'lo que se parece a dos salas lleva al panel');
  // Las mayúsculas no cuentan en la sala. En el documento, sí: «#Referentes» no
  // es ninguno, y la sala abre por el último publicado (`pestanas.ts`), que en
  // la Votación es el censo.
  await page.goto(URL + '/#/VOTAR'); await quieto(page);
  ok(hash() === '#/votar', `«#/VOTAR» lleva a la sala de votación (${hash()})`);
  await page.goto(URL + '/#/auditoria#Referentes'); await quieto(page);
  const documento = await page.evaluate(() => document.querySelector('app-pestanas [aria-current="page"]')?.textContent.trim() ?? '');
  const roto = /No se ha podido abrir esa pantalla/.test(await page.locator('body').innerText());
  ok(/^#\/auditoria#/.test(hash()) && documento === 'Participantes' && !roto,
     `«#/auditoria#Referentes» abre Transparencia por el último publicado, «${documento}»${roto ? ', pero la pantalla no se abre' : ''}`);
  // «inicio» depende de la sesión y no se adivina: una errata suya no lleva a
  // una redirección que el enrutador no encadena.
  await page.goto(URL + '/#/inicoi'); await quieto(page);
  ok(hash() === '#/panel-gestor' && await dicho() === 'Esa dirección no existe: estás en Inicio.',
     `«#/inicoi» no se adivina como «inicio»: lleva al Inicio y lo dice (${hash()}, «${await dicho()}»)`);
  // Ni es el Inicio lo que sigue a «inicio»: también se avisa. Primero, otra
  // página, para que se vaya el aviso de la errata.
  await page.goto(URL + '/#/manual/gestor'); await quieto(page);
  await page.goto(URL + '/#/inicio/x'); await quieto(page);
  ok(hash() === '#/panel-gestor' && await dicho() === 'Esa dirección no existe: estás en Inicio.',
     `«#/inicio/x» no es «inicio»: lleva al Inicio y lo dice (${hash()}, «${await dicho()}»)`);

  // Entrar en una sala del rol devuelve al modo de rol a quien estaba en modo
  // participación, y el Inicio de participación enciende ese modo a quien llega
  // a él, también por la dirección: el menú es el de lo que se hace ahí.
  console.log('\n— Cada sala pone el modo que le toca, y el menú con él —');
  const menu = () => page.locator('app-barra-aplicacion a.destino').allInnerTexts().then(t => t.map(x => x.trim()));
  await svc(page, (s) => s.cambiarModoParticipacion(true));
  await page.goto(URL + '/#/verificacion'); await quieto(page);
  const enLaSala = { modo: await svc(page, (s) => s.enModoParticipacion()), menu: await menu() };
  ok(!enLaSala.modo && enLaSala.menu.includes('Verificación') && !enLaSala.menu.includes('Votar'),
     `en modo participación, entrar en Verificación vuelve al modo de Gestor, con su menú: ${enLaSala.menu.join(', ')}`);
  await page.goto(URL + '/#/panel'); await quieto(page);
  const enElPanel = { modo: await svc(page, (s) => s.enModoParticipacion()), menu: await menu() };
  ok(enElPanel.modo && enElPanel.menu.includes('Votar') && enElPanel.menu.includes('Publicar') && !enElPanel.menu.includes('Verificación'),
     `y llegar a #/panel por la dirección enciende el modo participación, con su menú: ${enElPanel.menu.join(', ')}`);
  await page.close();
}

console.log('\n— El aviso de una llegada se retira al irse a otra página —');
{
  // El aviso «estás en…» no sigue en otra página si se va a ella antes
  // de que se retire solo.
  const page = await ir('Gestor', 'Votación', '/#/auditoriaa', { etiqueta: 'aviso-de-llegada' });
  const dicho = () => avisado(page);
  ok((await dicho()).startsWith('«auditoriaa» no existe'), `llega a Transparencia con su aviso: «${await dicho()}»`);
  await page.locator('app-pestanas').getByRole('link', { name: 'Contribuciones', exact: true }).click(); await quieto(page);
  ok((await dicho()).startsWith('«auditoriaa» no existe'), 'otro documento de Transparencia no es otra página: sigue');
  await page.getByRole('link', { name: 'Inicio', exact: true }).first().click(); await quieto(page);
  ok(await dicho() === '', `en otra página, ya no: «${await dicho()}»`);
  // La redirección de un guardián, igual: llega con él y se va al irse.
  await page.goto(URL + '/#/permisos'); await quieto(page);
  ok((await dicho()).endsWith('estás en Inicio.') && rutaDe(page) === '#/panel-gestor',
     `una sala de otro rol devuelve a Inicio, con su aviso: «${await dicho()}»`);
  await page.getByRole('link', { name: 'Transparencia', exact: true }).first().click(); await quieto(page);
  ok(await dicho() === '', `y en Transparencia ya no dice que se está en Inicio: «${await dicho()}»`);
  await page.close();
}

console.log('\n— «Visitar» y «Finalizar visita» se pasan el foco el uno al otro —');
{
  // Se sustituyen en la misma celda: el foco del pulsado pasa al otro.
  const page = await comoTecnico('/#/espacios', { etiqueta: 'foco-espacios' });
  const enFoco = () => page.evaluate(() => {
    const a = document.activeElement;
    return a?.hasAttribute('data-finalizar') ? 'finalizar ' + a.getAttribute('data-finalizar')
      : a?.hasAttribute('data-acceder') ? 'acceder ' + a.getAttribute('data-acceder') : a?.tagName;
  });
  const boton = page.locator('button[data-acceder]').first();
  const id = await boton.getAttribute('data-acceder');
  const nombres = await page.locator('button[data-acceder]').evaluateAll(bs => bs.map(b => b.getAttribute('aria-label')));
  ok(nombres.length > 1 && new Set(nombres).size === nombres.length && nombres.every(n => /^Visitar ./.test(n)),
     `cada «Visitar» dice a qué casa y comicio: ${nombres.slice(0, 2).join('; ')}…`);
  await visitarConMotivo(page, boton); await asentado(page, 400);
  const rotulo = (await page.locator(`button[data-finalizar="${id}"]`).innerText()).trim();
  ok(await enFoco() === 'finalizar ' + id && rotulo === 'Finalizar visita',
     `visitar deja el foco en «${rotulo}» de la misma casa, con el rótulo de su Inicio (${await enFoco()})`);
  await page.locator('button[data-acceder="4"]').click();   // Puente Verde, otra casa
  const nota = (await page.locator('#nota-de-la-visita').innerText()).replace(/\s+/g, ' ').trim();
  ok(/Tu visita a «Ateneo de Valdebruma» terminará, y tu salida quedará firmada en su registro\.$/.test(nota),
     `  y la pregunta que abre otra dice que esa termina: «${nota}»`);
  await page.keyboard.press('Escape'); await asentado(page, 300);
  await page.locator(`button[data-finalizar="${id}"]`).click(); await asentado(page, 400);
  ok(await enFoco() === 'acceder ' + id, `y finalizar, en «Visitar» (${await enFoco()})`);
  await page.close();
}

console.log('\n— Un enlace que pide sesión lleva a su página después de entrar —');
{
  const page = await nuevaSesion();
  await page.goto(URL + '/#/ayuda'); await quieto(page);
  ok(/#\/login/.test(page.url()), 'sin sesión, la ayuda manda a la puerta: ' + page.url());
  ok(/pide entrar con un rol/.test(await page.locator('body').innerText()), 'y la puerta dice por qué se ha llegado a ella');
  ok((await page.locator('[data-destino]').innerText()).includes('Al entrar irás a Centro de ayuda'), 'y dice, sin irse, adónde llevará entrar');
  ok(await page.locator('[data-primer-recorrido]').count() === 0, '  y no sugiere otro recorrido: ya hay adónde ir');
  await acceder(page, 'Técnico');
  ok(/#\/ayuda$/.test(page.url()), 'al entrar, se llega a la página pedida y no al Inicio: ' + page.url());
  await volverAEntrar(page, 'Técnico');
  ok(/#\/panel-tecnico$/.test(page.url()), 'y el destino se gasta: la siguiente entrada vuelve al Inicio: ' + page.url());
  await page.close();
}
{
  // Transparencia no se abre a la cuenta que nace sin cotejar: la puerta del
  // alta la promete con esa condición.
  const page = await nuevaSesion();
  await page.goto(URL + '/#/auditoria'); await quieto(page);
  await page.getByRole('button', { name: /^Participante/ }).click(); await asentado(page, 400);
  await page.getByRole('button', { name: /^Registro$/ }).click(); await asentado(page, 400);
  const promesa = (await page.locator('[data-destino]').innerText()).replace(/\s+/g, ' ').trim();
  ok(promesa.startsWith('Al entrar irás a Transparencia si ya han cotejado tu identidad, y si no, a tu Inicio.'),
     `y Transparencia, a quien crea su cuenta, con su condición: «${promesa}»`);
  await page.close();
}

console.log('\n— Las salas de un rol también recuerdan adónde se iba —');
{
  const page = await nuevaSesion();
  await page.goto(URL + '/#/espacios'); await quieto(page);
  ok(/#\/login/.test(page.url()), 'sin sesión, la sala del Técnico manda a la puerta');
  const txt = await page.locator('body').innerText();
  ok(/solo para el rol Técnico: entra con él/.test(txt), 'y la puerta dice para quién es: ' + (txt.match(/Esa página[^\n]*/) || [''])[0]);
  const marcados = await page.locator('button:has([data-abre-la-pedida])').allInnerTexts();
  ok(marcados.length === 1 && /^Técnico/.test(marcados[0].trim()), 'y señala el botón que la abre, y solo ese: ' + marcados.length);
  await acceder(page, 'Técnico');
  ok(/#\/espacios$/.test(page.url()), 'al entrar con ese rol, se llega a ella: ' + page.url());
  await page.goto(URL + '/#/votar'); await quieto(page);
  ok(/#\/panel-tecnico$/.test(page.url()), 'una sala ajena devuelve a su Inicio');
  ok(/Esa página es solo para los roles Participante, Gestor y Anfitrión: estás en Inicio/.test(await page.locator('body').innerText()),
     'y lo dice, en vez de saltar en silencio');
  await page.close();
}

console.log('\n— Una sala de casa, pedida sin casa, dice por qué manda a elegirla —');
{
  const page = await comoTecnico('/#/auditoria');
  ok(/#\/espacios$/.test(page.url()), 'el Técnico sin visita en curso va a la lista de casas');
  ok(/Esa página es de una casa concreta: visita una y llegarás a ella/.test(await page.locator('body').innerText()), 'y se le dice por qué');
  ok((await page.locator('[data-destino]').innerText()).includes('Al visitar una casa, irás a Transparencia'), 'y la lista dice, sin irse, adónde llevará visitar');
  await visitarConMotivo(page, page.locator('[data-acceder]').first());
  await asentado(page, 900);
  ok(/#\/auditoria$/.test(page.url()), 'al visitar una casa, llega a la sala que pedía: ' + page.url());
  ok(await svc(page, s => !!s.conectada()), 'con la visita abierta');
  await page.goto(URL + '/#/espacios'); await quieto(page);
  await page.locator('[data-finalizar]').first().click(); await asentado(page, 500);
  await visitarConMotivo(page, page.locator('[data-acceder]').first()); await asentado(page, 700);
  ok(/#\/espacios$/.test(page.url()), 'y el destino se gasta: el siguiente acceso se queda en la lista');

  console.log('\n— Y la lista de casas deja quedarse en ella —');
  // El aviso de la llegada va en el mismo sitio que el de un acto, y encima.
  await comp(page, (c) => c.avisoDeNavegacion.texto.set('Lo que se dijo al llegar.'), 'app-root'); await quieto(page);
  const alLlegar = await avisado(page);
  await page.locator('[data-finalizar]').first().click(); await asentado(page, 500);
  ok(alLlegar && await avisado(page) === '' && /finalizada/.test(await dicho(page)),
     `lo que dice un acto retira lo que se dijo al llegar, que lo taparía: «${(await dicho(page)).trim()}»`);
  await page.goto(URL + '/#/permisos'); await quieto(page);
  const rotulo = page.locator('[data-destino]');
  ok(/irás a Permisos/.test(await rotulo.innerText()), 'nombra la sala pedida');
  await rotulo.getByRole('button', { name: 'Quedarme en la lista' }).click();
  ok(await rotulo.waitFor({ state: 'detached', timeout: 3000 }).then(() => true, () => false), 'al renunciar, el rótulo se va');
  ok(await page.evaluate(() => document.activeElement?.hasAttribute('data-acceder')), 'con el foco en el primer «Visitar»');
  await visitarConMotivo(page, page.locator('[data-acceder]').first()); await asentado(page, 700);
  ok(/#\/espacios$/.test(page.url()), 'y visitar deja en la lista');
  await page.close();
}

console.log('\n— El Inicio de participación, pedido por quien no participa —');
{
  const page = await comoTecnico('/#/panel');
  ok(/#\/panel-tecnico$/.test(page.url()), 'el Técnico vuelve a su Inicio');
  ok(/Esa página es de quien vota en una casa: estás en Inicio/.test(await page.locator('body').innerText()), 'y se le dice por qué');
  await page.close();
}

// Sin sesión, la puerta no promete ese Inicio a quien no participa: sin la
// lista de roles, se lo prometería también al Técnico y a la Dirección, que al
// entrar rebotarían al suyo con ese aviso (tras recargar sin almacén).
console.log('\n— Y sin sesión, la puerta lo promete solo a quien participa —');
for (const [rol, fase, llega] of [['Propietario', null, '/panel-propietario'], ['Gestor', 'Votación', '/panel']]) {
  const page = await nuevaSesion();
  await page.goto(URL + '/#/panel'); await quieto(page);
  const txt = await page.locator('body').innerText();
  ok(/#\/login/.test(page.url()) && /Esa página es solo para los roles Participante, Gestor y Anfitrión: entra con uno de ellos/.test(txt),
     'el Inicio de participación manda a la puerta, que dice para quién es: ' + (txt.match(/Esa página[^\n]*/) || [''])[0]);
  const marcados = (await page.locator('button:has([data-abre-la-pedida])').allInnerTexts()).map((t) => t.trim().split('\n')[0]);
  ok(marcados.join(', ') === 'Participante, Gestor, Anfitrión', 'y señala los tres roles de casa, y solo esos: ' + marcados.join(', '));
  await acceder(page, rol, fase);
  ok(page.url().endsWith('#' + llega) && !/Esa página/.test(await page.locator('body').innerText()),
     `${rol === 'Gestor' ? 'el Gestor llega a él' : 'la Dirección entra en su Inicio'}, sin rebotar con un aviso: ${page.url()}`);
  await page.close();
}

// Con una página que pide sesión, Espacios: los manuales se leen sin ella.
console.log('\n— La puerta deja renunciar al destino —');
{
  const page = await nuevaSesion();
  await page.goto(URL + '/#/espacios'); await quieto(page);
  const rotulo = page.locator('[data-destino]');
  ok(/Al entrar irás a Espacios\./.test(await rotulo.innerText()), 'nombra la página pedida: ' + (await rotulo.innerText()).trim());
  await rotulo.getByRole('button', { name: 'Cambiar a mi Inicio' }).click();
  ok(await rotulo.waitFor({ state: 'detached', timeout: 3000 }).then(() => true, () => false), 'y al renunciar, el rótulo se va');
  ok(await page.evaluate(() => document.activeElement?.hasAttribute('data-subtitulo')), 'con el foco en el subtítulo de la puerta');
  ok(await page.locator('[data-primer-recorrido]').isVisible(), '  y, sin destino, la puerta sugiere el primer recorrido');
  await acceder(page, 'Técnico');
  ok(/#\/panel-tecnico$/.test(page.url()), 'y entrar lleva a su Inicio: ' + page.url());
  await page.close();
}

console.log('\n— Quien se va de la puerta sin entrar deja de ir allí —');
{
  const page = await nuevaSesion();
  await page.goto(URL + '/#/ayuda'); await quieto(page);
  await page.goto(URL + '/#/metodologia'); await quieto(page);
  await page.goto(URL + '/#/login'); await quieto(page);
  ok(await page.locator('[data-abre-la-pedida]').count() === 0, 'la puerta ya no señala nada');
  await acceder(page, 'Técnico');
  ok(/#\/panel-tecnico$/.test(page.url()), 'y entrar lleva al Inicio, no a la ayuda de antes: ' + page.url());
  await page.close();
}

// La visita es de la casa, y se anuncia en todos sus comicios («Soporte
// técnico en curso en esta casa»). Cambiar de puesto la conserva; cerrar la
// sesión la termina, como promete el manual.
console.log('\n— La visita se anuncia en toda la casa, y cerrar la sesión la termina —');
{
  const page = await comoTecnico();
  await svc(page, (s) => s.visitarComicio('5', 'Revisión de soporte') === 'ok');   // la comisión del Ateneo
  await volverAEntrar(page, 'Anfitrión', 'Votación');   // la asamblea, comicio 1
  const d = await svc(page, (s) => ({ donde: s.comicioActivo(), visita: s.soporteEnCurso()?.tecnico ?? null }));
  ok(d.donde === '1' && !!d.visita, `desde la asamblea se ve la visita de ${d.visita} a la comisión`);
  ok(/Soporte técnico en curso en esta casa/.test((await page.locator('main div:has([data-ahora]) ~ app-soporte-activo').allInnerTexts()).join()),
     'y el Inicio de la Anfitriona la anuncia, tras lo que le toca hacer ahora');
  // La termina también quien cierra con otro puesto, y el menú lo dice antes.
  await page.getByRole('button', { name: /: tu cuenta$/ }).click(); await quieto(page);
  const cerrar = page.locator('app-barra-aplicacion [data-descartes] + button');
  await cerrar.click(); await asentado(page, 300);
  const avisa = await page.locator('app-barra-aplicacion [data-descartes]').innerText({ timeout: 2000 }).then((t) => t.trim(), () => 'nada, y la cierra');
  ok(avisa === `En la DEMO, cerrar la sesión finaliza la visita de soporte de ${d.visita}, y su salida quedará firmada en el registro de la casa que visita.`,
     `y a la Anfitriona, «Cerrar sesión» le dice antes que la termina: «${avisa}»`);
  if (await svc(page, (s) => s.haySesion())) { await cerrar.click(); await asentado(page, 300); }
  await page.reload(); await quieto(page);
  const tras = await svc(page, (s) => ({ abiertas: Object.values(s._casas()).filter(c => c.visita).length,
    salidas: s.actasDe('5').filter(a => a.accion === 'Finaliza la visita').length }));
  ok(tras.abiertas === 0, 'cerrar la sesión la termina: no queda ninguna visita abierta, también tras recargar');
  ok(tras.salidas === 1, 'y la comisión registra una sola salida');
  await page.close();
}

// Volver a la pantalla de acceso no la termina (manual del Técnico, «Qué es
// regla y qué es escenario»): el Técnico que vuelve la retoma donde la dejó,
// con su hora, y la termina con un acto. Ni queda anunciada sin nadie que la
// vea en su Inicio, ni se firma otra entrada encima de la abierta. Y quien deja
// de ser Técnico no sigue de visita.
console.log('\n— El Técnico que vuelve por la pantalla de acceso retoma su visita —');
{
  // Las visitas abiertas en todo el servicio y las actas de visita de la Coral.
  const estado = (page) => svc(page, (s) => ({
    abiertas: Object.values(s._casas()).map(c => c.visita?.tecnico).filter(Boolean),
    actas: s.actasDe('2').map(a => `${a.actor}: ${a.accion}`).filter(a => /: (Inicia|Finaliza) la visita/.test(a))
  }));
  const page = await comoTecnico();
  await svc(page, (s) => s.visitarComicio('2', 'Revisión de soporte') === 'ok');   // la Coral
  const desde = await svc(page, (s) => s.soporteEnCurso()?.desde);
  await volverAEntrar(page, 'Gestor', 'Votación');   // la asamblea del Ateneo, otra casa
  await volverAEntrar(page, 'Técnico');
  const d = await svc(page, (s) => ({ donde: s.comicioActivo(), enLaCoral: s.casaActiva() === s.casaDelComicio('2'),
    conectado: s.conectada(), desde: s.soporteEnCurso()?.desde }));
  ok(d.enLaCoral && d.conectado && d.desde === desde,
     `vuelve a la Coral, conectado y con la hora de su entrada (${JSON.stringify({ ...d, desde: d.desde === desde })})`);
  const t = await panel(page);
  ok(/LA VISITA\s+Coral de Torrecierzo/i.test(t) && await page.getByRole('button', { name: 'Finalizar visita' }).count() === 1,
     'y su Inicio la muestra, con su «Finalizar visita»');
  await page.getByRole('button', { name: 'Finalizar visita' }).click(); await asentado(page, 500);
  const cierre = await estado(page);
  ok(cierre.abiertas.length === 0 && cierre.actas.length === 2 && /Inicia/.test(cierre.actas[0]) && /Finaliza/.test(cierre.actas[1]),
     `al finalizarla, la Coral firma una entrada y una salida, sin otra visita abierta: ${cierre.actas.join(' · ')}`);

  await svc(page, (s) => s.visitarComicio('2', 'Revisión de soporte') === 'ok');
  await volverAEntrar(page, 'Propietario');
  const devuelto = await svc(page, (s) => s.nombrar(s.casaDelComicio('4'), 'Amparo Gil', 'Técnico') === 'ok'
    && s.nombrar(s.casaDelComicio('1'), 'Miguel Serrano', 'Participante') === 'ok');
  const r = await estado(page);
  ok(devuelto && r.abiertas.length === 0 && r.actas.at(-1) === 'Miguel Serrano: Finaliza la visita',
     `devuelto a Participante, su visita se cierra a su nombre y nadie la sigue anunciando (${JSON.stringify({ devuelto, ...r })})`);
  await volverAEntrar(page, 'Técnico');
  const otro = await svc(page, (s) => ({ yo: s.miNombre(), conectado: s.conectada() }));
  ok(otro.yo === 'Amparo Gil' && !otro.conectado, `y el Técnico que entra es quien lo es, sin visita (${JSON.stringify(otro)})`);
  // Firmó en Puente Verde antes de ser Técnica. De visita en su casa,
  // Referentes le dice dónde quedó, sin enviarla a una sala que a su rol no se
  // le abre.
  await svc(page, (s) => s.visitarComicio('4', 'Revisión de soporte'));
  await page.goto(URL + '/#/auditoria#referentes'); await quieto(page);
  const lugar = (await page.locator('main p').filter({ hasText: /^\s*Tu contribución, la/ }).allInnerTexts()).join().replace(/\s+/g, ' ').trim();
  ok(/quedó en el puesto \d+ de \d+/.test(lugar) && await page.locator('main a[href="#/publicar"]').count() === 0,
     `y de visita en su casa, lee dónde quedó lo que firmó sin que la envíen a la sala de publicación: «${lugar}»`);
  await page.close();
}

// Desplegada una casa con su zona, el formulario vuelve a lo que dice su nota: la
// zona del navegador y el domingo, no los de la casa anterior.
console.log('\n— Tras desplegar, el calendario vuelve a lo que propone su nota —');
{
  const page = await comoTecnico('/#/espacios');
  const navegador = await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone);
  await page.locator('#nombre-de-la-organizacion').fill('Peña de Ultramar');
  await page.locator('#anfitrion-de-la-casa').fill('Nieves Arribas');
  await page.getByLabel('Día de inicio y cierre').selectOption({ label: 'Lunes' });
  await confirmarCalendario(page, { huso: 'America/New_York' });
  await page.getByRole('button', { name: 'Desplegar la casa', exact: true }).click();
  await asentado(page, 800);
  const zona = await page.getByLabel('Zona horaria', { exact: true }).inputValue();
  const dia = await page.getByLabel('Día de inicio y cierre').evaluate((s) => s.options[s.selectedIndex]?.textContent.trim());
  ok(zona === navegador && dia === 'Domingo' && /La zona propuesta es la de tu navegador, y el día, domingo/.test(await page.locator('main').innerText()),
     `desplegada, propone otra vez la zona del navegador (${zona}) y el domingo (${dia}), como dice la nota`);
  await page.close();
}

// La Dirección dirige desde fuera: no carga ninguna casa, y su Inicio no nombra
// ninguna. Transparencia es de cada casa, y la Dirección no está en ninguna,
// así que no se le abre; Permisos, sí.
console.log('\n— La Dirección no entra en la Transparencia de ninguna casa —');
{
  const page = await ir('Propietario', null, '/#/auditoria#administracion');
  ok(/panel-propietario/.test(page.url()), `pedir Transparencia la devuelve a su Inicio (${page.url().replace(URL, '')})`);
  const porQue = await avisado(page);
  ok(porQue === 'Transparencia es de cada casa, y la Dirección no está en ninguna: estás en Inicio.',
     `y le dice por qué, en vez de saltar en silencio: «${porQue}»`);
  await page.goto(URL + '/#/permisos'); await quieto(page);
  ok(/\/permisos/.test(page.url()), 'y Permisos, que sí es suyo, sigue abierto');
  ok(await page.locator('main a[href*="auditoria"]').count() === 0,
     'sin enlace a un registro que no le abre: dice dónde queda firmado');
  await page.close();
}

// Sin sesión, el acceso sabe con qué roles se llega a Transparencia: si no, se la
// prometería también a la Dirección, y entrar la dejaría en su Inicio sin más.
console.log('\n— Sin sesión, Transparencia dice con qué roles se llega —');
{
  const page = await nuevaSesion();
  await page.goto(URL + '/#/auditoria#referentes'); await quieto(page);
  const dicho = await avisado(page);
  ok(dicho === 'Esa página es solo para los roles Participante, Gestor, Anfitrión y Técnico: entra con uno de ellos y llegarás a ella.',
     `el acceso lo dice antes de elegir: «${dicho}»`);
  await acceder(page, 'Propietario');
  ok(/panel-propietario/.test(page.url()), `y entrando como Dirección se va a su Inicio, como avisó (${page.url().replace(URL, '')})`);
  await page.close();
}

// La lista del Técnico: cada fila dice la fase de su propio comicio, no la del
// activo; y si alguna incidencia de la casa es grave, su recuento lleva el
// color de las graves, aunque las demás sean avisos.
console.log('\n— En la lista de casas, cada fila con su fase, y el recuento con el color de la más grave —');
{
  const page = await comoTecnico('/#/espacios');
  const enLaLista = () => page.evaluate(() => [...document.querySelectorAll('tbody tr')].flatMap(tr => {
    const celdas = tr.querySelectorAll('td');
    if (celdas.length < 6) return [];
    return [{ id: celdas[0].textContent.trim(), fase: celdas[3].textContent.trim(),
              recuento: tr.querySelector('td[data-en-linea="estado"] [data-chapa]')?.getAttribute('data-chapa') ?? null }];
  }));
  const fases = () => svc(page, (s) => Object.fromEntries(s.comiciosDelServicio().map(x => [x.id, s.faseDe(x.id)])));
  const antes = { lista: await enLaLista(), fases: await fases() };
  ok(antes.lista.length >= 6 && new Set(antes.lista.map(f => f.fase)).size >= 4 && antes.lista.every(f => f.fase === antes.fases[f.id]),
     `cada fila dice la fase de su comicio: ${antes.lista.map(f => `${f.id} ${f.fase}`).join(', ')}`);
  // Se viaja hasta que una casa tenga una incidencia grave, y la Dirección le
  // quita su Gestor, que es una leve: la mezcla no depende del día de hoy. Las
  // incidencias de cada diagnóstico, como en la pantalla (`motivosDeIncidencia`).
  const grave = (d) => motivosDeIncidencia(d).some(m => m.grave);
  let dias = 0, diagnosticos = await svc(page, (s) => s.diagnosticoDeLosComicios());
  while (dias < 60 && !diagnosticos.some(grave)) {
    diagnosticos = await svc(page, (s) => { s.viajarDias(1); return s.diagnosticoDeLosComicios(); });
    dias++;
  }
  const casa = diagnosticos.find(grave)?.id ?? null;
  await volverAEntrar(page, 'Propietario');
  await svcCon(page, (s, id) => {
    for (const [nombre, e] of Object.entries(s.cuentasDe(s.casaDelComicio(id)))) if (e.rol === 'Gestor') s.nombrar(s.casaDelComicio(id), nombre, 'Participante');
  }, casa);
  await volverAEntrar(page, 'Técnico');
  await page.goto(URL + '/#/espacios'); await quieto(page);
  const mezcla = (await svc(page, (s) => s.diagnosticoDeLosComicios()))
    .filter(d => { const g = motivosDeIncidencia(d).map(m => m.grave); return g.includes(true) && g.includes(false); })
    .map(d => d.id);
  const tras = { lista: await enLaLista(), fases: await fases() };
  const conGrave = tras.lista.filter(f => mezcla.includes(f.id));
  ok(casa && mezcla.includes(casa) && conGrave.length === mezcla.length && conGrave.every(f => f.recuento === 'grave'),
     `${dias} días después y sin su Gestor, la casa ${casa} tiene una incidencia grave y otra leve, y su recuento va en el color de las graves: ${conGrave.map(f => `${f.id} ${f.recuento}`).join(', ')}`);
  ok(tras.lista.every(f => f.fase === tras.fases[f.id]), 'y cada fila sigue con la fase de su comicio');
  await page.close();
}

// Lo de un comicio (censo, lista y participación) deja el parte al cumplir su
// olvido programado: concluido y pasados sus días, ya no publica nada, y ya no
// tiene remedio. Se mira el día antes y el día después del primero de esos
// olvidos, y pasado el último; lo de la casa no se toca.
console.log('\n— Al cumplir su olvido programado, lo de un comicio deja el parte —');
{
  const page = await comoTecnico();
  const DIA = 86400000;
  // Lo que se mira tras cada viaje: los comicios, su diagnóstico, el parte y
  // la hora. Lo suyo de cada comicio sale de su diagnóstico, en Node, como lo
  // dicen las pantallas (`motivosDeIncidencia`).
  const tras = (dias) => svcCon(page, (s, n) => {
    if (n) s.viajarDias(n);
    return { ids: s.comiciosDelServicio().map(e => e.id), diagnosticos: s.diagnosticoDeLosComicios(), ahora: s.ahora(),
      parte: s.comiciosQuePidenAtencion().map(d => d.id) };
  }, dias);
  const suyo = (v, id) => {
    const d = v.diagnosticos.find(x => x.id === id);
    return d ? motivosDeIncidencia(d).map(m => m.etiqueta).filter(e => /^(Censo corto|Comicio inviable|Participación)/.test(e)) : [];
  };
  const deLaCasa = (v) => v.diagnosticos.map(d => [d.id, d.sinAnfitrion, d.anfitrionSinActivar, d.sinGestor].join()).join(';');
  // El olvido de cada uno, con la regla del calendario: a las 12:00 del último
  // día del plazo, en su zona.
  const concluidos = await svc(page, (s) => {
    let dias = 0;
    while (dias < 120 && s.comiciosDelServicio().some(e => s.faseDe(e.id) !== 'Clasificación')) { s.viajarDias(1); dias++; }
    return { dias, calendarios: s.comiciosDelServicio().map(e => [e.id, s.calendarioDe(e.id)]) };
  });
  const olvidos = new Map(concluidos.calendarios.map(([id, c]) => [id, instanteDelOlvidoDe(c)]));
  const olvidoDe = (id) => olvidos.get(id);
  const alConcluir = await tras(0);
  const conLoSuyo = alConcluir.ids.filter(id => suyo(alConcluir, id).length).sort((a, b) => olvidoDe(a) - olvidoDe(b));
  const primero = conLoSuyo[0], ultimo = conLoSuyo[conLoSuyo.length - 1];
  const laVispera = await tras(Math.floor((olvidoDe(primero) - alConcluir.ahora) / DIA) - 1);
  const antes = { suyo: suyo(laVispera, primero), parte: laVispera.parte };
  const elDiaDespues = await tras(2);
  const pendientes = conLoSuyo.filter(id => olvidoDe(id) > elDiaDespues.ahora);
  const despues = { suyo: suyo(elDiaDespues, primero), pendientes: pendientes.length,
    siguen: pendientes.every(id => suyo(elDiaDespues, id).length > 0 && elDiaDespues.parte.includes(id)) };
  const alFinal = await tras(Math.ceil((olvidoDe(ultimo) - elDiaDespues.ahora) / DIA) + 1);
  const r = { dias: concluidos.dias, conLoSuyo, primero, antes, despues,
    alFinal: alFinal.ids.filter(id => suyo(alFinal, id).length),
    casa: deLaCasa(alConcluir) === deLaCasa(alFinal), parte: alFinal.parte.length,
    ...await svc(page, (s) => ({ enOrden: s.comiciosDelServicio().length - s.comiciosConIncidencias(), total: s.comiciosDelServicio().length })) };
  ok(r.conLoSuyo.length >= 2, `${r.dias} días después concluyen los ${r.total}, y ${r.conLoSuyo.length} con alguna incidencia suya: ${r.conLoSuyo.join(', ')}`);
  ok(r.antes.suyo.length > 0 && r.antes.parte.includes(r.primero),
     `el día antes de su olvido, el comicio ${r.primero} sigue en el parte por lo suyo: ${r.antes.suyo.join(', ')}`);
  ok(r.despues.suyo.length === 0 && r.despues.siguen,
     `  y el día después ya no lo dice, mientras los ${r.despues.pendientes} que aún no cumplen el suyo siguen`);
  ok(r.alFinal.length === 0 && r.casa,
     'cumplidos todos, ningún comicio dice ya nada de lo suyo, y lo de cada casa sigue como estaba');
  const t = (await panel(page)).replace(/\s+/g, ' ');
  ok(r.parte === 0 && t.includes('Nada que atender') && !t.includes('Adelanta el día') && t.includes(`${r.total} comicios · ${r.enOrden} en orden`) && r.enOrden === r.total,
     `con las casas en orden, el Inicio del Técnico no tiene nada que atender: «${t.match(/\d+ comicios · \d+ en orden/)?.[0]}»`);
  await svc(page, (s) => s.volverAHoy());
  await page.close();
}

// «Censo corto» cuenta, fijado el censo, las cuentas con voto en la Votación y,
// concluido, las que lo tenían al cierre, aunque alguna se vaya después: la
// participación que publica Referentes, en cambio, va sin quien se fue. En tres
// casas nuevas, con su fundadora y Juan Bonito Bueno, que en la primera no
// activa su cuenta a tiempo, en la segunda se va en plena Votación y en la
// tercera, después del cierre. Esas dos llevan una tercera cuenta con voto:
// cada contribución pide un firmante distinto, y con menos de tres su censo ya
// sería corto.
console.log('\n— «Censo corto» cuenta lo que guardó el cierre, y dice lo que tiene el censo fijado —');
{
  const page = await comoTecnico();
  const r = await svc(page, (s) => {
    // El diagnóstico del comicio, del que Node saca su «Censo corto».
    const corto = (id) => s.diagnosticoDeLosComicios().find(x => x.id === id) ?? null;
    const delTecnico = s._sesion();
    const como = (quien, rol, id) => s._sesion.set({ nombre: quien, puesto: rol, comicio: id, modoParticipacion: false });
    const comoTecnico = () => s._sesion.set(delTecnico);
    const hasta = (id, fase) => { for (let i = 0; i < 60 && s.faseDe(id) !== fase; i++) s.viajarDias(1); };
    const inicio = s.iniciosConvocables('UTC', 0, 1)[0];
    const casas = ['Ana Prueba', 'Berta Prueba', 'Celia Prueba'].map(fundadora => {
      s.desplegar('Casa de ' + fundadora, fundadora, inicio, 'Junta');
      const e = s.comiciosDelServicio().find(x => x.anfitrion === fundadora);
      return { id: e.id, fundadora, codigo: s.codigoPorEntregar(s.casaDelComicio(e.id)), clave: Object.values(s._casas()).find(o => o.id === e.casa).claveDeAlta };
    });
    for (const c of casas) { como(c.fundadora, 'Anfitrión', c.id); s.activarConCodigo(c.codigo); }
    hasta(casas[0].id, 'Registro');
    for (const c of casas) {
      s.cerrarSesion(); s.crearCuenta('General', c.id, c.clave);
      como(c.fundadora, 'Anfitrión', c.id);
      c.deJuan = s.emitirCodigo('Juan Bonito Bueno', 'Junta');
    }
    const aTiempo = casas.slice(1).map(c => {
      como('Juan Bonito Bueno', 'Participante', c.id);
      s.enCasa(s.casaActiva(), _c => ({ ..._c, miembros: [..._c.miembros,
        { id: _c.miembros.length + 1, nombre: 'Carla Prueba', vinculo: 'Junta', rol: 'Participante', alta: { estado: 'VERIFICADA' } }] }));
      return s.activarConCodigo(c.deJuan) === 'ok';
    }).every(Boolean);
    comoTecnico();
    hasta(casas[0].id, 'Votación');
    const enVotacion = casas.map(c => corto(c.id));
    como('Juan Bonito Bueno', 'Participante', casas[1].id);
    const olvido = s.ejercerElOlvido() === 'ok';
    comoTecnico();
    const trasOlvido = corto(casas[1].id);
    hasta(casas[0].id, 'Clasificación');
    const alCierre = { corto: corto(casas[0].id), verificados: s.participacionDelComicio(casas[0].id)?.verificados };
    como('Juan Bonito Bueno', 'Participante', casas[0].id);
    const tarde = s.activarConCodigo(casas[0].deJuan) === 'ok';
    comoTecnico();
    const trasActivar = { corto: corto(casas[0].id), verificados: s.participacionDelComicio(casas[0].id)?.verificados };
    como('Juan Bonito Bueno', 'Participante', casas[2].id);
    const seVa = s.ejercerElOlvido() === 'ok';
    comoTecnico();
    const trasIrse = { corto: corto(casas[2].id), verificados: s.participacionDelComicio(casas[2].id)?.verificados };
    s.volverAHoy();
    return { codigos: casas.every(c => c.deJuan), aTiempo, enVotacion, olvido, trasOlvido, alCierre, tarde, trasActivar, seVa, trasIrse };
  });
  // Lo que dice «Censo corto» de un diagnóstico (`motivosDeIncidencia`).
  const corto = (d) => d ? motivosDeIncidencia(d).find(m => m.etiqueta === 'Censo corto')?.porque ?? null : null;
  r.enVotacion = r.enVotacion.map(corto);
  r.trasOlvido = corto(r.trasOlvido);
  r.alCierre.corto = corto(r.alCierre.corto);
  r.trasActivar.corto = corto(r.trasActivar.corto);
  r.trasIrse.corto = corto(r.trasIrse.corto);
  const fijado = 'Su censo fijado tiene menos de tres cuentas con voto: sin tres firmantes, la lista no llega a las tres contribuciones que hacen falta para votar';
  ok(r.codigos && r.aTiempo, 'en tres casas nuevas, Juan Bonito Bueno recibe su código; en la segunda y en la tercera lo activa a tiempo');
  ok(r.enVotacion[0] === fijado && r.enVotacion[1] === null && r.enVotacion[2] === null,
     `en la Votación, la primera tiene el censo corto, con su fundadora sola con voto («${r.enVotacion[0]}»), y las otras dos, no`);
  ok(r.olvido && r.trasOlvido === fijado,
     'si Juan se va en plena Votación, la segunda lo tiene, y el motivo dice lo que tiene su censo fijado, no con cuántas se fijó');
  ok(r.alCierre.corto === fijado && r.alCierre.verificados === 1,
     'concluida la primera, el censo corto sigue, y la participación cuenta una cuenta con voto');
  ok(r.tarde && r.trasActivar.corto === fijado && r.trasActivar.verificados === 1,
     'si después Juan activa su código, ni el parte ni la participación cambian: los dos cuentan lo que guardó el cierre');
  ok(r.seVa && r.trasIrse.corto === null && r.trasIrse.verificados === 2,
     `y si se va de la tercera ya concluida, el parte no le da un censo corto, porque el suyo tenía tres cuentas con voto al cerrarse; la participación cuenta ${r.trasIrse.verificados}`);
  await page.close();
}

await fin();
