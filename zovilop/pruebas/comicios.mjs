// Los comicios de una casa no se mezclan: cada uno tiene su censo, su calendario
// y sus votos. Si se confundieran, los votos de uno contarían en otro, y votaría
// quien queda fuera de su ámbito.
//
// El censo, los roles y la clave son de la casa; el calendario, las
// contribuciones, los votos y el ámbito, del comicio. Dos comicios de una casa
// comparten las cuentas, van por fases distintas y cada uno mira lo que dice su
// ámbito.
import { URL, svc, entrar, abrirNavegador, asentado, quieto, hasta, dosFotogramas, letraDelNavegador, volverAEntrar, sinGestoraEnElClubAlpino,
  enLaSalaDeVotar, activarCuenta, filasDeAcceso, aPapel, aPantalla } from './comun.mjs';
import { avisoFueraDelCenso } from '../src/components/ui/avisos.ts';
import { COMICIOS } from '../src/services/datos-demo.ts';

const { ok, ir, nuevaSesion, fin } = await abrirNavegador({ width: 1400, height: 1100 });

console.log('\n— El modelo: cuatro casas, seis comicios —');
{
  const page = await nuevaSesion();
  const d = await svc(page, (s) => {
    // Los censos, como los lee la Anfitriona del Ateneo, que es la casa que se
    // mira.
    s.entrarConRol('Anfitrión', '1');
    return {
      orgs: Object.values(s._casas()).map(o => ({ id: o.id, nombre: o.nombre, clave: o.claveDeAlta })),
      comicios: Object.values(s._comicios()).map(c => ({ id: c.id, casa: c.casa, nombre: c.nombre, fase: s.faseDe(c.id), censo: s.censoDelComicio(c.id).map(p => p.nombre) }))
    };
  });
  ok(d.orgs.length === 4, `${d.orgs.length} organizaciones`);
  ok(d.comicios.length === 6, `${d.comicios.length} comicios`);
  const ateneo = d.comicios.filter(c => c.casa === '1');
  ok(ateneo.length === 2, 'el Ateneo celebra dos comicios a la vez');
  ok(new Set(ateneo.map(c => c.fase)).size === 2, 'en fases distintas: ' + ateneo.map(c => c.fase).join(' y '));
  for (const c of d.comicios) console.log(`     ${c.id}  org ${c.casa}  ${c.fase.padEnd(13)} ${c.nombre} (${c.censo.length})`);

  // El caso que sostiene el modelo.
  const general = ateneo.find(c => c.id === '1');
  const comision = ateneo.find(c => c.id === '5');
  ok(general.censo.includes('Juan Bonito Bueno'), 'Juan Bonito Bueno está en la asamblea general');
  ok(!comision.censo.includes('Juan Bonito Bueno'), 'y NO está en la comisión: su vínculo no entra en el ámbito');
  ok(comision.censo.includes('Elena Ríos') && comision.censo.includes('Pedro Gómez'), 'sí están quienes tienen los vínculos del ámbito');
  ok(comision.censo.length < general.censo.length, `censos distintos de las mismas cuentas: ${general.censo.length} y ${comision.censo.length}`);
  console.log('     comisión: ' + comision.censo.join(', '));

  // La clave la ve su Anfitriona, en su configuración.
  const clave = await svc(page, (s) => ({ c1: s.claveDeCasa(s.casaDelComicio('1')), c5: s.claveDeCasa(s.casaDelComicio('5')), org1: s.claveDeCasa('1') }));
  ok(clave.c1.length === 6 && clave.c1 === clave.c5 && clave.c1 === clave.org1, `la clave es de la casa, no del comicio: los dos del Ateneo la comparten, ${clave.c1}`);
  await page.close();
}

// La fila de la configuración, en «En la casa», dice lo que aún se ajusta:
// todo en el Registro, la ratio y el umbral en la Publicación, y nada desde la
// Votación, cuando solo lleva a consultar la configuración y a convocar.
const FILA_DE_LA_CONFIGURACION = {
  'Registro': ['Configura el comicio', /^Ajusta el enunciado, la ratio de votos, la extensión de las contribuciones, el umbral y el ámbito/],
  'Publicación': ['Configura el comicio', /^Ajusta la ratio de votos y el umbral hasta que se abra la Votación/],
  'Votación': ['Consulta la configuración', /^La de este comicio está fijada: rige como estaba al abrirse la Votación\. Desde ella convocas otro comicio de la casa\./],
  'Clasificación': ['Consulta la configuración', /^La de este comicio está fijada/]
};
const miraSuFila = async (page, fase) => {
  const [titulo, dice] = FILA_DE_LA_CONFIGURACION[fase];
  const [suyo, fila] = Object.entries(await filasDeAcceso(page)).find(([t]) => t.startsWith(titulo)) ?? [];
  ok(fila?.destino === '#/espacio' && dice.test(fila.texto), `en ${fase}, «${suyo}» lleva a la configuración (${fila?.destino}) y dice lo que aún se ajusta: «${fila?.texto}»`);
};

console.log('\n— Con la votación abierta, el Inicio dice que todo quedó fijo —');
{
  // El Anfitrión de dos comicios, la asamblea, que vota, y la comisión, en
  // Publicación, en una sola pestaña.
  const page = await ir('Anfitrión', 'Votación');
  // Hasta cuándo se vota y que ya no queda nada que ajustar; su «Por qué», qué
  // quedó fijo: el umbral también, comprometido con la ratio al abrirse la
  // Votación.
  const ahora = (await page.locator('[data-ahora]').textContent()).replace(/\s+/g, ' ');
  ok(/^La votación está abierta hasta el .+, y la configuración de este comicio ya está fijada\./.test(ahora.trim()),
     `su Inicio dice hasta cuándo se vota, y que nada se ajusta ya: «${ahora.trim().slice(0, 110)}…»`);
  ok(/La ratio, el umbral, la extensión, el ámbito y el enunciado rigen como estaban al abrirse la Votación\./.test(ahora),
     `y su «Por qué», qué quedó fijo y desde cuándo: «${ahora.trim()}»`);
  await miraSuFila(page, 'Votación');

  // El servicio convoca dentro de los inicios que ofrece el formulario: uno a un
  // año, o a cincuenta, quedaría Programado sin forma de retirarlo.
  console.log('\n— No se convoca más allá de los doce próximos inicios —');
  const d = await svc(page, (s) => {
    const ofrecidos = s.iniciosConvocables('UTC', 0);
    const lejos = (dias) => ({ fecha: new Date(Date.parse(ofrecidos[0].fecha) + dias * 86400000).toISOString().slice(0, 10), huso: 'UTC', diaDeCierre: 0 });
    const antes = Object.values(s._comicios()).length;
    const nombre = 'Comisión del año que viene';
    return {
      ofrecidos: ofrecidos.length,
      ultimo: s.motivosSinConvocar(nombre, ofrecidos.at(-1))[0] ?? null,
      siguiente: s.motivosSinConvocar(nombre, lejos(7 * ofrecidos.length))[0] ?? null,
      aUnAno: s.convocarComicio(nombre, lejos(364)) === 'ok',
      aCincuenta: s.convocarComicio(nombre, lejos(50 * 364)) === 'ok',
      nuevos: Object.values(s._comicios()).length - antes
    };
  });
  ok(d.ofrecidos === 12 && d.ultimo === null,
     `el formulario ofrece ${d.ofrecidos} inicios, y el último se puede convocar`);
  ok(d.siguiente === 'calendario-lejano' && d.aUnAno === false && d.aCincuenta === false && d.nuevos === 0,
     `el siguiente ya no («${d.siguiente}»), ni uno a un año ni a cincuenta: el servicio no convoca ninguno`);

  // La Anfitriona está en los dos censos, y los ve en filas: deja un borrador
  // en la comisión, que sigue en Publicación, y la fila lo dice desde la
  // asamblea. Firmado, ya no espera nada.
  console.log('\n— La fila de cada comicio dice lo que espera en él —');
  const comision = page.locator('app-comicios-casa [data-comicio]', { hasText: 'Comisión de local y servicios' });
  ok(await comision.locator('[data-pendiente]').count() === 0, 'sin borrador en la comisión, su fila no espera nada: firmar es libre');
  await svc(page, (s) => { s.entrarEnComicio('5'); s.guardarBorradorPropio('Que el local abra también los domingos por la mañana.', null); s.entrarEnComicio('1'); return null; });
  await asentado(page, 300);
  ok((await comision.locator('[data-pendiente]').innerText()).trim() === 'Borrador sin firmar',
     'con un borrador en ella, la fila de la comisión dice «Borrador sin firmar»');

  console.log('\n— Un Anfitrión de dos comicios pasa de uno a otro —');
  const cuerpo = await page.locator('body').innerText();
  ok(/COMICIOS DE LA CASA/i.test(cuerpo), 'su Inicio enseña los comicios de la casa');
  ok(/Asamblea general/.test(cuerpo) && /Comisión de local y servicios/.test(cuerpo), 'los dos, por su nombre');
  // Fila a fila: la Anfitriona es del censo de los dos, y «Estás aquí» va solo
  // en el que mira, el del `aria-current`.
  const filas = await page.locator('[data-comicio]').evaluateAll(bs => bs.map(b => ({
    actual: b.getAttribute('aria-current') === 'true', aqui: /Estás aquí/.test(b.innerText) })));
  ok(filas.length >= 2 && filas.filter(f => f.aqui).length === 1 && filas.every(f => f.aqui === f.actual),
     `y marca en cuál está, solo en ese: ${filas.map(f => (f.aqui ? 'aquí' : '—') + (f.actual ? '*' : '')).join(' · ')}`);
  // La fase del comicio que se mira, en el tramo en curso de su calendario.
  const fase = () => page.locator('[aria-label="Calendario comprometido"] [aria-current=step] [data-hito]').innerText();
  const antes = await fase();
  await page.getByRole('button', { name: /Comisión de local y servicios/ }).click();
  await asentado(page, 900);
  const despues = await fase();
  ok(antes && despues && antes !== despues, `cambia de comicio y de fase: ${antes} → ${despues}`);
  const s2 = await svc(page, (s) => ({ espacio: s.comicioActivo(), org: s.casaActiva(), casa: s.nombreDeLaCasa(), censo: s._censoNumerado().map(p => p.nombre),
    cotejo: s.censoDeLaCasa().length, fase: s.fase(), vivas: s.contribucionesVivas() }));
  ok(s2.espacio === '5' && s2.org === '1', 'misma casa, otro comicio');
  ok(s2.casa === 'Ateneo de Valdebruma', 'la casa no cambia de nombre al cambiar de comicio');
  ok(!s2.censo.includes('Juan Bonito Bueno'), 'y el censo que ve es el de la comisión');
  // El cotejo es de la casa: desde la comisión, la lista sigue siendo la de la
  // casa entera, o el Gestor perdería de vista a quien espera.
  ok(s2.cotejo > s2.censo.length, `la lista de cotejo abarca la casa entera (${s2.cotejo}), no solo el comicio (${s2.censo.length})`);

  // Con menos de tres contribuciones y la sala aún abierta, el comicio no se
  // votará, y ninguna cifra de la configuración lo cambia: lo que puede el
  // Anfitrión es animar a la casa a firmar. El «Ahora» lleva a su tablón, con el
  // redactor a mano. La comisión del Ateneo está en la Publicación con dos.
  console.log('\n— Con la lista corta, el «Ahora» lleva a escribir a la casa —');
  const dice = (await page.locator('app-ahora [data-ahora]').first().textContent()).replace(/\s+/g, ' ').trim();
  const acto = (await page.locator('[data-siguiente-paso]').textContent()).trim();
  ok(s2.fase === 'Publicación' && s2.vivas === 2 && /La lista aún no llega a votarse/.test(dice) && dice.includes(`Hoy hay ${s2.vivas} contribuciones`)
     && /con menos de tres el comicio no se vota/.test(dice)
     && /Un aviso a la casa puede animarla a firmar antes de que se cierre la sala de publicación, el/.test(dice)
     && !/Decide a quién concierne|dentro de -/.test(dice) && acto === 'Escribir un aviso a la casa',
     `la comisión del Ateneo, en ${s2.fase} con ${s2.vivas}: su «Ahora» lo dice y ofrece «${acto}»`);
  await page.locator('[data-siguiente-paso]').click(); await quieto(page);
  ok(page.url().endsWith('#/comunicacion#avisos') && await page.locator('[data-vista="avisos"]').getAttribute('aria-current') === 'page'
     && await page.getByLabel('Nuevo aviso').isVisible(),
     `y lleva a los avisos de la casa, con el campo del aviso nuevo (${page.url().split('#').slice(1).join('#')})`);

  // El Anfitrión de un comicio entra en él aunque no sea de su censo, y la
  // lista de los comicios de la casa no lleva una copia propia de la regla.
  console.log('\n— El Anfitrión de un comicio entra en él sin ser de su censo —');
  await page.goto(URL + '/#/panel-anfitrion'); await quieto(page);
  const h = await svc(page, (s) => {   // Lucía Méndez, de Atención al socio
    const suya = () => s.comiciosDeLaCasa().find(x => x.nombre === 'Comisión de biblioteca');
    const convoca = s.convocarComicio('Comisión de biblioteca', s.iniciosConvocables('UTC', 0, 1)[0]) === 'ok'
      && s.declararAmbito(suya().id, { vinculos: ['Biblioteca'], incluidos: [], excluidos: [] }) === 'ok';
    return { convoca, yo: s.miNombre(), c: suya() };
  });
  ok(h.convoca && h.c && h.c.anfitrion === h.yo, `${h.yo} convoca la comisión de biblioteca y es su Anfitriona`);
  ok(h.c && !h.c.delCenso && h.c.esAnfitrion, 'no es de su censo, y la lista de comicios lo sabe: es su Anfitriona');
  await quieto(page);
  const boton = page.locator('app-comicios-casa button', { hasText: 'Comisión de biblioteca' });
  ok(await boton.isEnabled(), 'su botón está abierto');
  ok(/Eres su Anfitrión/.test(await boton.innerText()), 'y dice por qué: «Eres su Anfitrión»');
  await boton.click();
  await asentado(page, 900);
  const dentro = await svc(page, (s) => s.comicioActivo());
  ok(dentro === h.c.id, `y entra: la sesión está en el comicio ${dentro}`);
  await page.close();
}

console.log('\n— En el teléfono, la fila pulsada sigue a la vista —');
{
  // Lo de encima de la lista cambia con el comicio. Con la página arriba del
  // todo, Chromium no ancla el desplazamiento, y lo que crece empujaría la
  // fila, con su foco, bajo la navegación de abajo.
  const page = await ir('Anfitrión', 'Votación', null, { viewport: { width: 390, height: 844 } }); await quieto(page);
  const fila = page.locator('[data-comicio]').filter({ hasText: 'Comisión de local y servicios' });
  await fila.focus();
  const arriba = await page.evaluate(() => scrollY === 0);
  await page.keyboard.press('Enter');
  await asentado(page, 700);
  const d = await fila.evaluate((e) => {
    const r = e.getBoundingClientRect();
    const abajo = innerHeight - (parseFloat(getComputedStyle(document.documentElement).scrollPaddingBottom) || 0);
    const encima = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return { activa: e.getAttribute('aria-current') === 'true', foco: document.activeElement === e,
             top: Math.round(r.top), bottom: Math.round(r.bottom), abajo: Math.round(abajo), libre: !!encima && e.contains(encima) };
  });
  ok(arriba && d.activa && d.foco && d.top >= 0 && d.bottom <= d.abajo && d.libre,
     `Intro en «Comisión de local y servicios», con la página arriba, entra en ella y su fila queda con el foco a la vista (${d.top}–${d.bottom} px, hasta ${d.abajo})`);
  await page.close();
}

// Toda la casa entra en cada comicio, y quien no es de su censo, solo a leerlo.
// Cada uno de los demás en cuyo censo está quien mira dice lo que espera: los
// duelos por juzgar en una Votación, o el borrador sin firmar en una
// Publicación. Lo del comicio en que se está lo dice su Inicio. En el de quien
// participa, los comicios van plegados en un selector junto al título, que dice
// cuántos esperan algo: arriba manda lo que toca hacer.
console.log('\n— Quien no es del censo lo ve, y entra a leerlo sin firmar ni votar —');
{
  const page = await ir('Participante', 'Votación');
  ok(await activarCuenta(page), 'quien participa activa su cuenta');
  const asamblea = await svc(page, (s) => ({ nombre: s.nombreDelComicio(), quedan: s.comparacionesPorJuzgar() }));
  const selector = page.getByRole('button', { name: /^Comicios de la casa/ });
  ok(await selector.getAttribute('aria-expanded') === 'false', 'los comicios de la casa esperan plegados en un selector');
  ok((await selector.innerText()).trim() === 'Comicios de la casa' && await page.locator('[data-pendiente]').count() === 0,
     'en la asamblea, nada marcado: lo que le espera en ella lo dice su Inicio');
  await selector.click(); await asentado(page, 300);
  const cuerpo = await page.locator('body').innerText();
  ok(/Comisión de local y servicios/.test(cuerpo), 've que la comisión existe');
  ok(/Mantenimiento, Informática, Biblioteca, Atención al socio/.test(cuerpo), 'y a quién concierne');
  ok(/No estás en su censo\s*Leerlo/.test(cuerpo), 'y que no es suya, aunque puede leerla');
  // En el escritorio, cada nombre en un renglón, y la cifra del censo junto a
  // su «en el censo». El censo es una caja (se parte dentro solo si no cabe ni
  // sola): se cuentan los renglones de su texto.
  const partidos = await page.evaluate(() => [...document.querySelectorAll('app-comicios-casa [data-comicio]')].flatMap((b) => {
    const nombre = b.querySelector('[data-nombre]'), censo = b.querySelector('[data-censo]');
    const renglones = Math.round(nombre.getBoundingClientRect().height / parseFloat(getComputedStyle(nombre).lineHeight));
    const texto = document.createRange(); texto.selectNodeContents(censo);
    const delCenso = new Set([...texto.getClientRects()].filter((q) => q.width > 0).map((q) => Math.round(q.top))).size;
    return [renglones > 1 && `${nombre.textContent.trim()} en ${renglones} renglones`,
            delCenso > 1 && `«${censo.textContent.trim()}» partido`].filter(Boolean);
  }));
  ok(!partidos.length, 'a 1400 px, cada comicio con su nombre en un renglón y el censo sin partir' + (partidos.length ? ': ' + partidos.join(', ') : ''));
  // Ningún botón apagado: toda la casa entra en cada comicio.
  const apagados = await page.locator('app-comicios-casa [data-comicio]:disabled').count();
  ok(apagados === 0, 'ninguna fila está apagada: toda la casa entra en cada comicio');
  await page.getByRole('button', { name: /Comisión de local y servicios/ }).click();
  await asentado(page, 900);
  const dentro = await svc(page, (s) => ({ donde: s.comicioActivo(), motivo: s.motivoSinParticipar(),
    porque: s.porQueFueraDelCenso(), registro: s.registro().length }));
  dentro.aviso = avisoFueraDelCenso(dentro.porque);
  ok(dentro.donde === '5', `y entra en la comisión: la sesión está en el comicio ${dentro.donde}`);
  const foco = await page.evaluate(() => ({ en: document.activeElement?.tagName, dice: document.activeElement?.textContent.trim() }));
  ok(foco.en === 'H1' && foco.dice === 'Comisión de local y servicios', `y el foco va al título, que la nombra: «${foco.dice}» (${foco.en})`);
  ok(dentro.motivo === 'fuera-del-censo' && /No estás en el censo de este comicio/.test(dentro.aviso),
     `donde no firma ni vota, y se le dice por qué: «${dentro.aviso}»`);
  ok(dentro.registro > 0, `pero lee su registro administrativo: ${dentro.registro} actas`);
  const marca = (await selector.innerText()).replace(/\s+/g, ' ').trim();
  ok(asamblea.quedan > 0 && /^Comicios de la casa ?1 pendiente$/.test(marca), `desde la comisión, el selector plegado dice que uno espera algo: «${marca}»`);
  await selector.click(); await asentado(page, 300);
  const fila = page.locator('app-comicios-casa [data-comicio]', { hasText: asamblea.nombre });
  const dicho = (await fila.locator('[data-pendiente]').innerText()).trim();
  ok(dicho === `${asamblea.quedan} duelos por juzgar`, `y la fila de la asamblea, cuántos duelos le quedan: «${dicho}»`);
  await page.close();
}

console.log('\n— Con un solo comicio no se dibuja la lista —');
{
  const page = await ir('Participante', 'Clasificación');
  ok(!/COMICIOS DE LA CASA/i.test(await page.locator('body').innerText()), 'Puente Verde no la enseña: no hay nada que elegir');
  await page.close();
}

console.log('\n— La cola del Gestor lista la casa entera —');
{
  const g = await ir('Gestor', 'Votación', '/#/verificacion');
  const cuentas = await svc(g, (s) => s.censoDeLaCasa().length);
  // Por tramos: se abren todos antes de contar, con tope (tramos de 25), para
  // que un botón que no se fuera no diera vueltas hasta el plazo del ejecutor.
  const masCola = g.locator('[data-ver-mas-cola]');
  for (let vueltas = Math.ceil(cuentas / 25); vueltas > 0 && await masCola.count(); vueltas--) { await masCola.click(); await quieto(g); }
  const filas = await g.locator('table tbody tr').count();
  ok(filas === cuentas && await masCola.count() === 0, `su pantalla lista las ${cuentas} cuentas de la casa, y el botón se va`);
  await g.close();
}

console.log('\n— De un comicio en curso, a la sección de la que habla el «Ahora» —');
for (const [fase, habla, calla, fragmento, rotulo] of [
  // Habla de lo que está en tres secciones: lleva a la primera, y lo demás se
  // encuentra al bajar.
  ['Registro', /Prepara el comicio.*Decide a quién concierne/, /Repasa la ratio y el umbral/, 'este-comicio', 'Este comicio'],
  // Ya no se le pide el ámbito, que se congeló al abrirse.
  ['Publicación', /Repasa la ratio y el umbral/, /Decide a quién concierne|dentro de -/, 'participacion', 'Participación']]) {
  // Llevan a su sección, no a lo alto de la Configuración.
  const page = await ir('Anfitrión', fase);
  await miraSuFila(page, fase);
  const dice = (await page.locator('app-ahora [data-ahora]').first().textContent()).replace(/\s+/g, ' ');
  ok(habla.test(dice) && !calla.test(dice), `en ${fase}, su «Ahora» habla de lo que toca: «${dice.trim().slice(0, 140)}…»`);
  await page.locator('[data-siguiente-paso]').click(); await quieto(page);
  await hasta(page, (f) => !!document.activeElement?.closest(`#${f}`), fragmento);
  const caja = await page.locator(`#${fragmento}`).boundingBox();
  ok(page.url().endsWith(`#/espacio#${fragmento}`)
     && await page.evaluate(() => document.activeElement?.matches('h2, h3') && document.activeElement.textContent.trim()) === rotulo
     && !!caja && caja.y >= 0 && caja.y < 1100 / 2,
     `en ${fase}, su acto lleva a «${rotulo}» (${page.url().split('#').slice(1).join('#')}), arriba (y=${Math.round(caja?.y)}) y con el foco en su encabezado`);
  await page.close();
}

// Concluido un comicio, el Inicio ofrece convocar el siguiente: el botón lleva
// a la convocatoria abierta, con el foco en su primer campo.
console.log('\n— De un comicio concluido, a convocar el siguiente —');
{
  const page = await ir('Anfitrión', 'Clasificación');
  await miraSuFila(page, 'Clasificación');
  const acto = page.locator('[data-siguiente-paso]');
  ok(/El comicio ha concluido/.test(await page.locator('[data-ahora]').innerText()) && /Convocar otro comicio/.test(await acto.innerText()),
     'su Inicio dice que el comicio ha concluido y ofrece convocar otro');
  await acto.click(); await quieto(page);
  await hasta(page, () => document.activeElement?.id === 'nombre-del-nuevo-comicio');
  ok(page.url().endsWith('#/espacio#convocar'), `y lleva a la configuración, a su convocatoria: ${page.url().split('#').slice(1).join('#')}`);
  const caja = await page.locator('#convocar').boundingBox();
  ok(await page.evaluate(() => document.activeElement?.labels?.[0]?.textContent.trim()) === 'Nombre del nuevo comicio'
     && !!caja && caja.y >= 0 && caja.y < 1100 / 2,
     `abierta, en lo alto de la vista (y=${Math.round(caja?.y)}) y con el foco en el nombre del comicio que nace`);
  await page.close();

  // Con la ventana baja y la letra grande, el campo no cabe bajo el título de
  // la sección: a 320 × 256 con la letra del navegador a 28 px quedaría por
  // debajo de la vista, con el foco dentro. Se trae lo justo: entero y sin nada
  // encima (la navegación de abajo), y su rótulo, que con él no cabe, asoma
  // encima.
  const baja = await nuevaSesion({ viewport: { width: 320, height: 256 } });
  await letraDelNavegador(baja, 28);
  await entrar(baja, 'Anfitrión', 'Clasificación');
  await baja.locator('[data-siguiente-paso]').focus();
  await baja.keyboard.press('Enter'); await quieto(baja);
  await hasta(baja, () => document.activeElement?.id === 'nombre-del-nuevo-comicio');
  await dosFotogramas(baja);
  const campo = await baja.evaluate(() => {
    const el = document.activeElement, r = el.getBoundingClientRect(), rotulo = el.labels[0].getBoundingClientRect();
    const x = (r.left + r.right) / 2, libre = [r.top + 2, r.bottom - 2].every((y) => el.contains(document.elementFromPoint(x, y)));
    return { arriba: Math.round(r.top), abajo: Math.round(r.bottom), alto: innerHeight, libre, rotulo: Math.round(rotulo.bottom) };
  });
  ok(campo.arriba >= 0 && campo.abajo <= campo.alto && campo.libre && campo.rotulo > 0,
     `y a 320 × 256 con la letra del navegador a 28 px, el campo enfocado se ve entero (de ${campo.arriba} a ${campo.abajo} px, en ${campo.alto}), ${campo.libre ? 'sin nada' : 'con algo'} encima, con su rótulo encima (acaba a ${campo.rotulo} px)`);
  await baja.close();
}

// El Anfitrión coteja como un Gestor (servicio y manual), para que una casa sin
// Gestor pueda dar altas: la sala de Verificación no lo devuelve a su Inicio.
console.log('\n— En una casa sin Gestor, el Anfitrión coteja desde su Inicio —');
{
  const page = await ir('Propietario');
  ok(await sinGestoraEnElClubAlpino(page),
     'la Dirección deja al Club Alpino sin Gestora');
  await volverAEntrar(page, 'Participante', 'Registro', { departamento: 'Escalada' });
  await volverAEntrar(page, 'Anfitrión', 'Registro');
  ok(await page.locator('[data-siguiente-paso]').filter({ hasText: /Cotejar las altas/ }).count() === 1,
     'el Inicio del Anfitrión le ofrece cotejar las altas, porque la casa no tiene Gestor');
  const suyo = await page.locator('main').textContent();
  ok(/Sin Gestor/.test(suyo) && !/[TtSs]us? Gestor/.test(suyo), `y no habla de «tu Gestor», que no lo hay: «${(suyo.match(/\S+ Gestor\b/g) ?? ['—']).join('», «')}»`);
  await page.getByRole('link', { name: /^Coteja las altas/ }).click(); await quieto(page);
  const casa = await svc(page, (s) => s.nombreDeLaCasa());
  ok(page.url().includes('#/verificacion') && (await page.locator('main [data-miga]').first().textContent()).trim() === casa,
     `y la sala de Verificación le abre la puerta, la de ${casa}, en vez de devolverlo a su Inicio`);
  const fila = page.locator('table tbody tr').filter({ hasText: 'Juan Bonito Bueno' });
  await fila.getByRole('button', { name: /^Emitir código para /i }).click(); await asentado(page, 400);
  await fila.locator('[data-paso="confirmar"]').click(); await asentado(page, 700);
  const r = await svc(page, (s) => ({ estado: s.estadoDeLaCuenta('Juan Bonito Bueno').estado, propio: s.motivoSinCodigo(s.miNombre()) }));
  ok(r.estado === 'CODIGO_EMITIDO', 'emite el código del alta que esperaba');
  ok(r.propio === 'propio', 'y la suya no la coteja: nadie coteja su propia cuenta');
  await page.close();
}

// El enunciado: lo que pregunta un comicio. Lo leen quien vota, sobre cada
// duelo y bajo el título de su Inicio; quien firma, sobre la caja de escribir,
// que lo cuenta en su descripción, y quien lee el resultado, donde salen las
// contribuciones. Su Anfitrión lo fija hasta que se abre la Publicación;
// después, el campo lo enseña sin dejarlo editar, y el servicio no lo cambia
// aunque se le pida fuera de la pantalla.
console.log('\n— El enunciado se lee en el Inicio, en la sala, sobre cada duelo y con los resultados, y se fija al abrirse la Publicación —');
{
  const enunciado = (id) => COMICIOS[id].enunciado;
  const limpio = async (locator) => (await locator.innerText()).replace(/\s+/g, ' ').trim();
  const votante = await nuevaSesion();
  await enLaSalaDeVotar(votante);
  ok(await limpio(votante.locator('[data-pregunta-del-duelo]')) === `Elige la que mejor responde a: ${enunciado('1')}`,
     `sobre el duelo de la asamblea, su pregunta: «${await limpio(votante.locator('[data-pregunta-del-duelo]'))}»`);
  ok(await votante.locator('[data-pregunta-del-duelo]').evaluate((p) =>
    !!(p.compareDocumentPosition(document.querySelector('[data-duelo]')) & Node.DOCUMENT_POSITION_FOLLOWING)),
     '  antes de las dos tarjetas, que se juzgan por ella');
  await votante.goto(URL + '/#/panel'); await quieto(votante);
  ok(await limpio(votante.locator('app-cabecera-comicio [data-frase]')) === enunciado('1'),
     '  y en su Inicio, bajo el título del comicio');
  await votante.close();

  // Quien firma en el repertorio de la Coral, con la cuenta activada para
  // que la sala le abra la caja de escribir.
  const firmante = await nuevaSesion();
  await entrar(firmante, 'Participante', 'Publicación');
  await activarCuenta(firmante);
  await firmante.goto(URL + '/#/publicar'); await quieto(firmante);
  const caja = firmante.locator('#contenido-contribucion');
  ok(await limpio(firmante.locator('[data-enunciado]')) === `Responde a: ${enunciado('2')}`,
     `la sala de publicación del repertorio lo pone sobre la caja de escribir: «${await limpio(firmante.locator('[data-enunciado]'))}»`);
  ok((await caja.getAttribute('aria-describedby') ?? '').split(' ').includes('enunciado-de-la-sala'),
     '  y la caja lo cuenta en su descripción, que se oye al entrar en ella');
  await firmante.close();

  // Quien llega a los resultados por un enlace no pasa por el Inicio: los dos
  // documentos que enseñan las contribuciones dicen a qué responden, también en
  // papel, y los otros tres no lo repiten.
  const lector = await ir('Participante', 'Clasificación', '/#/auditoria#referentes');
  const dicen = {};
  for (const documento of ['referentes', 'contribuciones', 'participantes', 'comparaciones', 'administracion']) {
    await lector.goto(URL + '/#/auditoria#' + documento); await quieto(lector);
    const dicho = lector.locator('app-transparencia [data-enunciado]');
    dicen[documento] = await dicho.count() ? await limpio(dicho) : '';
    if (documento === 'contribuciones') { await aPapel(lector); dicen.enPapel = await dicho.isVisible(); await aPantalla(lector); }
  }
  ok(dicen.referentes === `Responden a: ${enunciado('4')}` && dicen.contribuciones === dicen.referentes && dicen.enPapel
     && !dicen.participantes && !dicen.comparaciones && !dicen.administracion,
     `concluido, Referentes y Contribuciones dicen lo que preguntaba, y los demás documentos no: ${JSON.stringify(dicen)}`);
  await lector.close();

  // Un comicio sin enunciado: el tema es libre, y nada lo finge. Su
  // Anfitrión, en Registro, lo fija desde su configuración, y su Inicio lo
  // pone bajo el título.
  const libre = await ir('Anfitrión', 'Registro');
  const frase = libre.locator('app-cabecera-comicio [data-frase]');
  ok(!COMICIOS['3'].enunciado && await frase.count() === 0,
     'el Programa de salidas, sin enunciado, no pone ninguna frase bajo su título');
  await libre.goto(URL + '/#/espacio'); await quieto(libre);
  ok(await limpio(libre.locator('#nota-del-enunciado')) === 'Opcional: una pregunta abierta y concreta, la que leen quien contribuye y quien compara, como «¿Qué mejorarías de las fiestas?». Se fija al abrirse la Publicación.',
     `  su configuración ofrece fijarlo, con una pauta y un ejemplo, y dice hasta cuándo: «${await limpio(libre.locator('#nota-del-enunciado'))}»`);
  const PREGUNTA = '¿Qué salidas hacemos esta temporada?';
  await libre.locator('#enunciado-del-comicio').fill(PREGUNTA);
  await libre.getByRole('button', { name: 'Guardar este comicio', exact: true }).click();
  await libre.locator('[data-resultado="comicio"]').getByText(/^Comicio guardado/).waitFor();
  await libre.goto(URL + '/#/panel-anfitrion'); await quieto(libre);
  ok(await frase.count() === 1 && await limpio(frase) === PREGUNTA,
     `  y, guardado, su Inicio lo pone bajo el título: «${await frase.count() ? await limpio(frase) : ''}»`);
  await libre.close();

  // Con la Publicación abierta, la Anfitriona de la Coral lo ve fijado.
  const anfitriona = await ir('Anfitrión', 'Publicación');
  await anfitriona.goto(URL + '/#/espacio'); await quieto(anfitriona);
  const fijado = anfitriona.locator('[data-enunciado-fijado]');
  ok(await limpio(fijado) === enunciado('2') && await anfitriona.locator('#enunciado-del-comicio').count() === 0,
     `en su configuración, el enunciado del repertorio se lee entero, sin campo que editar: «${await limpio(fijado)}»`);
  ok(await limpio(anfitriona.locator('#nota-del-enunciado')) === 'Fijado: la Publicación ya se abrió, y las contribuciones le responden.',
     '  y dice por qué');
  const intento = await svc(anfitriona, (s) => {
    const antes = s.registro().length;
    return { motivo: s.enunciarComicio('¿Y si cambiamos la pregunta?'), queda: s.enunciadoDelComicio(), actas: s.registro().length - antes };
  });
  ok(intento.motivo === 'enunciado-fijado' && intento.queda === enunciado('2') && intento.actas === 0,
     `  ni el servicio lo cambia aunque se le pida: «${intento.motivo}», y sin acta`);
  await anfitriona.close();
}

await fin();
