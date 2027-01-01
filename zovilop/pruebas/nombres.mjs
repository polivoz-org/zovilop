// Cada campo de las pantallas de configuración se anuncia con su nombre, y
// los campos sin los que su acto no se hace, como obligatorios. Todos, con la
// misma vara (`aria-required`, que no hace saltar el aviso del navegador).
//
// Se mide en el árbol de accesibilidad y no en el fuente: un `label` sin `for`
// parece un rótulo y no nombra a nadie. Donde un rótulo se abrevia o manda
// sobre dos campos, como «Ratio de votos» en el marco del servicio, que acota
// de cuánto a cuánto, el nombre va en `aria-label`, como en la cabecera de las
// tablas. Se miran también los buscadores (`searchbox` para el navegador) y los
// campos que solo existen tras pulsar algo.
import { abrirNavegador, URL, quieto, asentado, alAncho, activarCuenta, sinSignos, dosFotogramas } from './comun.mjs';

const { ok, ir, nuevaSesion, fin } = await abrirNavegador({ width: 1400, height: 1400 });

// Lo que el navegador expone a un lector de pantalla, por CDP. Fuera los huecos
// Month/Day/Year de cada campo de fecha; el campo entero es «Date».
const INTERESAN = ['textbox', 'searchbox', 'spinbutton', 'combobox', 'listbox', 'checkbox', 'slider', 'switch', 'radio', 'Date'];

const campos = async (page) => {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Accessibility.enable');
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  await cdp.detach();

  const porId = new Map(nodes.map(n => [n.nodeId, n]));
  const dentroDeUnaFecha = (n) => {
    for (let p = porId.get(n.parentId); p; p = porId.get(p.parentId)) {
      if (p.role?.value === 'Date') return true;
    }
    return false;
  };

  return nodes
    .filter(n => !n.ignored && INTERESAN.includes(n.role?.value) && !dentroDeUnaFecha(n))
    .map(n => ({ rol: n.role.value, nombre: (n.name?.value || '').trim(),
                 obligatorio: (n.properties ?? []).some(p => p.name === 'required' && p.value?.value === true) }));
};

// Los campos que se nombran, y solo esos, se anuncian como obligatorios.
const obligatorios = (cs, nombres, donde) => {
  // Sin mirar las mayúsculas: un rótulo en versales las lleva en el árbol.
  const dichos = cs.filter(c => c.obligatorio).map(c => c.nombre).sort();
  const llanos = (l) => l.map(n => n.toLowerCase()).sort().join('|');
  ok(llanos(dichos) === llanos(nombres),
     `${donde}: se anuncian como obligatorios ${nombres.map(n => `«${n}»`).join(' y ')}, y ningún otro (${dichos.join(', ') || 'ninguno'})`);
};

// Ningún campo mudo. Una pantalla sin campos falla: no habría nada que comprobar.
const todosSeAnuncian = (cs, donde) => {
  const mudos = cs.filter(c => !c.nombre);
  ok(cs.length > 0 && mudos.length === 0,
     mudos.length
       ? `${donde}: ${mudos.length} de ${cs.length} campos no se anuncian con ningún nombre (${mudos.map(c => c.rol).join(', ')})`
       : `${donde}: los ${cs.length} campos se anuncian con un nombre`);
};

// Ni dos que digan lo mismo, como cada pareja de mínimo y máximo bajo un solo
// rótulo.
const ningunoSeLlamaIgual = (cs, donde) => {
  const repes = [...new Set(cs.map(c => c.nombre))]
    .map(n => ({ n, veces: cs.filter(c => c.nombre === n).length }))
    .filter(p => p.veces > 1);
  ok(cs.length > 0 && repes.length === 0,
     repes.length
       ? `${donde}: ${repes.length} nombres los llevan dos campos o más: ` + repes.map(p => `«${p.n}» ${p.veces} veces`).join('; ')
       : `${donde}: los ${cs.length} nombres son distintos entre sí`);
};

// Cada rótulo visible cabe en el nombre que se oye de su campo: cada palabra
// suya empieza alguna del nombre («part.» cabe en «participante»). Si hay dos
// campos bajo un rótulo (un mínimo y un máximo), responde `ningunoSeLlamaIgual`.
const palabras = (t) => t.toLowerCase().replace(/[^a-zá-úñ ]/g, ' ').split(/\s+/).filter(Boolean);

// El rótulo que se ve: `innerText`, sin lo oculto a ese ancho (el Anfitrión los
// lleva enteros, la Dirección los suyos de mínimo y máximo).
const cadaRotuloSeOyeEnSuCampo = async (page, donde) => {
  const pares = await page.$$eval('label', ls => {
    // Los campos que se ven: el que elige un fichero va oculto tras su botón.
    const todos = [...document.querySelectorAll('label, input:not([type=hidden]), select, textarea')]
      .filter(e => e.tagName === 'LABEL' || e.checkVisibility());
    return ls.map(l => {
      const mios = [];
      for (let k = todos.indexOf(l) + 1; k < todos.length && todos[k].tagName !== 'LABEL'; k++) mios.push(todos[k]);
      if (mios.length !== 1) return null;
      const c = mios[0];
      return { rotulo: l.innerText.trim(), nombre: c.getAttribute('aria-label') || [...(c.labels || [])].map(l => l.textContent.trim()).join(' ') || c.getAttribute('placeholder') || '' };
    }).filter(Boolean);
  });

  // Al rótulo abreviado se le exige un nombre más largo, o «Votos por part.» se
  // cumpliría a sí mismo.
  const abreviado = (t) => /\w\.\s*$|\w\.\s/.test(t);
  const sordos = pares.filter(p =>
    !p.nombre ||
    (abreviado(p.rotulo) && p.nombre.length <= p.rotulo.length) ||
    !palabras(p.rotulo).every(t => palabras(p.nombre).some(w => w.startsWith(t))));

  ok(pares.length > 0 && sordos.length === 0,
     sordos.length
       ? `${donde}: ${sordos.length} de ${pares.length} rótulos no se oyen en su campo: ` +
         sordos.map(p => `se ve «${p.rotulo}» y se oye ${JSON.stringify(p.nombre)}`).join('; ')
       : `${donde}: los ${pares.length} rótulos de un solo campo se oyen en él: ` +
         pares.map(p => `«${p.rotulo}»→«${p.nombre}»`).join(', '));
};

// Cada «Por qué» se ve así y se oye con el título de su sección: con el
// mismo nombre, Configuración tendría seis botones que no dicen de qué son. Se
// mira a 1024 px, donde las notas se pliegan; a 1400 van al margen, sin botón.
//
// Lo que se oye, del árbol que lee el lector de pantalla. Un nombre con «: »
// sale entre comillas simples: «- 'button "…"'».
const losPorQue = async (page) => [...(await page.locator('main').ariaSnapshot()).matchAll(/- '?button "(Por qué[^"]*)"/g)].map((m) => m[1]);
const cadaPorQueConSuTitulo = async (page, ruta, titulos) => {
  console.log(`\n— Y cada «Por qué», con el título de su sección: ${ruta} —`);
  const porQue = page.getByRole('button', { name: /^Por qué/ });
  const anchos = [];
  for (const ancho of [1024, 1400]) {
    await page.setViewportSize({ width: ancho, height: 1400 }); await asentado(page, 300);
    anchos.push({ ancho, botones: await porQue.count(), notas: await page.locator('[data-nota] > [data-desplegable]').evaluateAll(
      (ps) => ps.filter((p) => p.checkVisibility()).length) });
  }
  const [plegadas, anchas] = anchos;
  await alAncho(page, 1024, 1400);
  const nombres = await losPorQue(page);
  const vistos = await porQue.allInnerTexts();
  const esperados = titulos.map((t) => `Por qué ${t}`);
  ok(nombres.length === esperados.length && nombres.every((n, i) => n === esperados[i]),
     `${ruta}: a 1024 px, ${esperados.length} «Por qué», uno por sección, que se oyen con su título: ${nombres.join(' · ')}`);
  ok(new Set(nombres).size === nombres.length && vistos.length === nombres.length && vistos.every((v) => v.trim() === 'Por qué'),
     '  ninguno se oye igual que otro, y todos se ven «Por qué», que es como empieza lo que se oye');
  const primero = porQue.first();
  await primero.click(); await asentado(page, 200);
  const panel = page.locator(`#${await primero.getAttribute('aria-controls')}`);
  ok(await primero.getAttribute('aria-expanded') === 'true' && await panel.isVisible(),
     '  pulsado, se abre y lo dice');
  const margen = ruta === '/#/espacio' ? 'todas al margen' : 'al margen, y la del precio al pie';
  ok(plegadas.notas === 0 && anchas.botones === (ruta === '/#/espacio' ? 0 : 1) && anchas.notas === titulos.length - anchas.botones,
     `  a 1400 px, ${margen}, a la vista y sin «Por qué»${ruta === '/#/espacio' ? '' : ', salvo la del título, que siempre va plegada'} (a 1024: ${plegadas.notas} a la vista; a 1400: ${anchas.notas} a la vista y ${anchas.botones} ${anchas.botones === 1 ? 'plegada' : 'plegadas'})`);
  await alAncho(page, 1400, 1400);
};

// Y lo mismo en botones y enlaces con nombre propio. Un `aria-label` sustituye
// al texto: sirve para completarlo y rompe si dice otra cosa, porque quien usa
// la voz dice lo que ve (WCAG 2.5.3). Lo que se oye empieza por lo que se lee,
// entero y seguido, sin contar tildes ni signos, y añade detrás lo que falte.
// Quedan fuera los botones de un signo suelto, que son iconos.
//
// El criterio pide en el nombre el rótulo, no lo que lo explica: si el botón
// lleva dentro su descripción (`aria-describedby`), lo que se lee como rótulo
// es lo de fuera de ella y de lo escondido al oído. Así van las fases del
// acceso: «Registro», con su número de paso y su nota como descripción.
const deNombrePropio = { vistos: [], sordos: [] };
const loQueSeLeeSeOye = async (page, donde) => {
  const suyos = await page.evaluate(() => [...document.querySelectorAll(
    'button[aria-label], a[aria-label], [role=button][aria-label], [role=switch][aria-label], [role=tab][aria-label]')]
    .filter(e => e.getClientRects().length && /\p{L}{2}|\p{N}/u.test(e.innerText))
    .map(e => {
      const notas = (e.getAttribute('aria-describedby') || '').split(/\s+/)
        .map(id => id && document.getElementById(id)).filter(n => n && e.contains(n));
      let se_lee = e.innerText;
      if (notas.length) {
        const partes = [];
        const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
        for (let n = w.nextNode(); n; n = w.nextNode()) {
          if (!notas.some(d => d.contains(n)) && !n.parentElement.closest('[aria-hidden="true"]')) partes.push(n.textContent);
        }
        se_lee = partes.join(' ');
      }
      return { se_lee: se_lee.trim().replace(/\s+/g, ' '), se_oye: e.getAttribute('aria-label'),
               nota: notas.map(n => n.textContent.trim().replace(/\s+/g, ' ')).join(' ') };
    }));
  deNombrePropio.vistos.push(...suyos);
  deNombrePropio.sordos.push(...suyos.filter(c => !sinSignos(c.se_oye).startsWith(sinSignos(c.se_lee)))
    .map(c => `${donde}: se lee «${c.se_lee}» y se oye «${c.se_oye}»`));
  return suyos;
};

console.log('\n— El marco del servicio: seis cuadros de número bajo cuatro rótulos, y el desplegable de la moneda —');
{
  const page = await ir('Propietario', null, '/#/servicio');

  const cs = await campos(page);
  todosSeAnuncian(cs, 'el marco del servicio');
  ningunoSeLlamaIgual(cs, 'el marco del servicio');
  await cadaRotuloSeOyeEnSuCampo(page, 'el marco del servicio');

  // Las tres cifras, con los nombres y en el orden de la sala del Anfitrión,
  // que configura las suyas dentro del marco (abajo, a 390 px, los mismos). Y
  // cada una se lee como lo que su campo admitirá allí, «de 10 a 30»: entre los
  // dos campos, «a», no una raya, que entre cifras se lee «menos»; el umbral
  // solo tiene suelo, y escribe su techo.
  const marco = await page.locator('#marco').evaluate((seccion) => {
    const sinCifras = (el) => { const c = el.cloneNode(true); c.querySelectorAll('app-cifra').forEach((x) => x.remove()); return c.textContent.replace(/\s+/g, ' ').trim(); };
    return { rotulos: [...seccion.querySelectorAll('.rotulo-campo')].map((r) => r.innerText.trim().toLowerCase()),
             entre: [...seccion.querySelectorAll('[role=group]')].map(sinCifras),
             techo: [...seccion.querySelector('#umbral-minimo').closest('app-cifra').parentElement.children]
               .filter((e) => e.localName !== 'app-cifra').map((e) => e.textContent.replace(/\s+/g, ' ').trim()).join(' ') };
  });
  ok(marco.rotulos.join('|') === 'ratio de votos|extensión|umbral de participación',
     `el marco nombra sus tres cifras como la sala del Anfitrión, y en su orden: ${marco.rotulos.join(', ')}`);
  ok(marco.entre.join('|') === 'a|a' && marco.techo === '% a 100 %',
     `  y cada una se lee como lo que admitirá: «${marco.entre.join('», «')}» entre sus dos campos, y el umbral, «${marco.techo}»`);

  // Un rango al revés lo dicen sus dos casillas, y con el motivo, en cuanto
  // se sale del rango: a medio escribir (el «5» de un «50»), o al pasar a su
  // pareja, aún no está escrito, y no se marca.
  const max = page.getByLabel('Ratio de votos: máximo');
  const antes = await max.inputValue();
  await max.fill('5'); await dosFotogramas(page);
  const escribiendo = await page.$$eval('main input[type=number]', es => es.filter(e => e.getAttribute('aria-invalid') === 'true').length);
  await page.getByLabel('Ratio de votos: mínimo').focus(); await dosFotogramas(page);
  const enSuPareja = await page.$$eval('main input[type=number]', es => es.filter(e => e.getAttribute('aria-invalid') === 'true').length);
  ok(escribiendo === 0 && enSuPareja === 0 && await page.locator('#error-votos').count() === 0,
     'a medio escribir el máximo, y al pasar al mínimo, el rango no se marca aún');
  await page.getByLabel('Ratio de votos: mínimo').blur(); await dosFotogramas(page);
  const invalidos = await page.$$eval('main input[type=number]', es => es.filter(e => e.getAttribute('aria-invalid') === 'true').map(e => e.getAttribute('aria-label')));
  ok(invalidos.join(' | ') === 'Ratio de votos: mínimo | Ratio de votos: máximo'
     && (await page.locator('#error-votos').innerText()) === 'El mínimo ha de ser menor que el máximo.',
     `un máximo de 5 votos marca el par, y solo el par, con su motivo: ${invalidos.join(' | ')}`);
  await max.fill(antes); await max.blur(); await dosFotogramas(page);
  ok(await page.locator('#error-votos').count() === 0, 'y al deshacerlo vuelve la explicación de siempre');

  await cadaPorQueConSuTitulo(page, '/#/servicio', ['Configuración del servicio', 'Marco de participación', 'Precio del servicio', 'Marco de garantías']);

  // La Dirección reparte roles en todas las casas, y hay quien está en tres: su
  // nombre solo no distingue sus tres campos.
  console.log('\n— Y en su reparto de roles, la misma persona en varias casas —');
  await page.goto(URL + '/#/permisos'); await quieto(page);
  const nombres = await page.locator('main select').evaluateAll(ss => ss.map(s => s.getAttribute('aria-label')));
  const repes = nombres.filter((n, i) => nombres.indexOf(n) !== i);
  ok(nombres.length > 10 && repes.length === 0 && nombres.every(n => / en ./.test(n)),
     repes.length ? `se repiten: ${[...new Set(repes)].join('; ')}` : `los ${nombres.length} desplegables dicen de quién y en qué casa: ${nombres[0]}`);
  await page.close();
}

console.log('\n— La sala del Anfitrión: su calendario y sus tres rótulos —');
{
  const page = await ir('Anfitrión', 'Registro', '/#/espacio');

  const cs = await campos(page);
  todosSeAnuncian(cs, 'la sala del Anfitrión');
  ningunoSeLlamaIgual(cs, 'la sala del Anfitrión');

  // El calendario comprometido es una lista con nombre, y cada tramo dice su
  // fase. Se lee del árbol: una lista sin nombre serían cinco fechas sueltas.
  const lista = page.getByRole('list', { name: 'Calendario comprometido' });
  const tramos = await lista.getByRole('listitem').evaluateAll(els => els.map(e => e.querySelector('[data-hito]')?.textContent.trim()));
  const esperados = ['Registro', 'Verificación', 'Publicación', 'Votación', 'Clasificación'];
  ok(tramos.join() === esperados.join(),
     `el calendario comprometido se anuncia como lista, con un tramo por fase: ${tramos.join(', ')}`);
  ok(await lista.locator('[aria-current="step"]').count() === 1,
     'y marca en cuál de ellos está el comicio');

  // Abreviados o enteros, los rótulos de los tres parámetros se oyen en su campo.
  await cadaRotuloSeOyeEnSuCampo(page, 'la sala del Anfitrión');

  // Lo que admite cada campo va debajo de él, y se oye con él; detrás, cuándo
  // queda comprometido, que es hasta cuándo se puede cambiar; y, bajo los
  // votos, lo que se sigue de la cifra: cuántas contribuciones exigirá y cuánto
  // lleva votarlos.
  const describen = await page.$$eval('input[type=number]', es => es.map(e =>
    (e.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean).map((id) => document.getElementById(id)?.textContent.replace(/\s+/g, ' ').trim() || '')));
  const rangos = describen.map(([r]) => r ?? '');
  ok(rangos.length === 3 && rangos.every(r => /^Admite de?l? \d+\s?%?\s?a(l)? \d+/.test(r)),
     `cada parámetro dice lo que admite el marco, y su campo lo anuncia: ${rangos.join(' · ')}`);
  ok(describen.every((d) => /^Se fija al abrirse la (Votación|Publicación)\.$/.test(d[1])),
     `  y, detrás, cuándo se fija: ${describen.map((d) => d[1] || '(nada)').join(' · ')}`);
  ok(describen.map((d) => d.length).join() === '3,2,2' && /^Para \d+ votos harán falta \d+ contribuciones\.\s*Votar \d+ veces lleva entre \S+ y \S+ minutos\.$/.test(describen[0][2]),
     `  y los votos, lo que se sigue de la cifra: «${describen[0][2] ?? '(nada)'}»; los otros dos, nada más`);
  // El que se sale del marco lo dice él, no los otros dos.
  const caracteres = page.getByLabel('Extensión de cada contribución, en caracteres');
  await caracteres.fill('5000'); await dosFotogramas(page);
  const aMedias = await page.$$eval('input[type=number]', es => es.filter(e => e.getAttribute('aria-invalid')).length);
  const tono = await page.locator('#rango-caracteres').getAttribute('data-tono');
  ok(aMedias === 0 && tono === null, 'con el foco aún en el campo, la cifra no se marca: quizá no está escrita entera');
  await caracteres.blur(); await dosFotogramas(page);
  const marcados = await page.$$eval('input[type=number]', es => es.map(e => e.getAttribute('aria-invalid')));
  ok(marcados.join() === ',true,' && await page.locator('#rango-caracteres').getAttribute('data-tono') === 'peligro',
     `5000 caracteres marca su campo, y solo ese: ${marcados.map(m => m ?? '—').join(' · ')}`);
  await caracteres.fill('500'); await dosFotogramas(page);
  ok(await caracteres.getAttribute('aria-invalid') === null, 'y deja de marcarlo al volver dentro');
  // En un teléfono, con un campo por fila, también enteros.
  await page.setViewportSize({ width: 390, height: 844 });
  const enteros = await page.$$eval('label', ls => ls.map(l => l.innerText.trim().toLowerCase()).filter(t => /ratio|extensión|umbral/.test(t)));
  ok(enteros.join('|') === 'ratio de votos|extensión|umbral de participación',
     `a 390 px, sin abreviar: ${enteros.join(', ')}`);
  await cadaRotuloSeOyeEnSuCampo(page, 'la sala del Anfitrión a 390 px');

  await cadaPorQueConSuTitulo(page, '/#/espacio', ['Este comicio', 'Calendario', 'Participación', 'Ámbito', 'La organización', 'Marco de garantías']);

  // La convocatoria del Anfitrión va plegada: su calendario solo existe al
  // abrirla, con nombre del comicio, día, zona, inicio y casilla de confirmación.
  console.log('\n— Y la convocatoria del siguiente —');
  await page.getByRole('button', { name: /^Preparar una convocatoria$/ }).click();
  await quieto(page);
  const alConvocar = await campos(page);
  todosSeAnuncian(alConvocar, 'convocar otro comicio');
  ningunoSeLlamaIgual(alConvocar, 'convocar otro comicio');
  await cadaRotuloSeOyeEnSuCampo(page, 'convocar otro comicio');
  await page.close();
}

console.log('\n— El reparto de roles: un desplegable igual por persona —');
{
  const page = await ir('Anfitrión', 'Votación', '/#/permisos');

  const cs = await campos(page);
  todosSeAnuncian(cs, 'el reparto de roles');
  ningunoSeLlamaIgual(cs, 'el reparto de roles');

  // Cada uno dice de quién es el rol que cambia: viéndolos lo dice la fila,
  // oyéndolos no.
  const filas = await page.$$eval('table tbody tr', trs => trs.map(tr => {
    const sel = tr.querySelector('select');
    if (!sel) return null;
    const tds = [...tr.querySelectorAll('td')];
    return { quien: (tds[1]?.textContent || '').trim().split('\n')[0].trim(), nombre: sel.getAttribute('aria-label') || '' };
  }).filter(Boolean));

  const ajenos = filas.filter(f => !f.quien || !f.nombre.includes(f.quien));
  ok(filas.length > 0 && ajenos.length === 0,
     ajenos.length
       ? `${ajenos.length} de los ${filas.length} selectores no nombran a la persona de su fila: ` +
         ajenos.map(f => `la de ${f.quien} dice ${JSON.stringify(f.nombre)}`).join('; ')
       : `los ${filas.length} selectores nombran a la persona de su fila: ${filas.slice(0, 3).map(f => `«${f.nombre}»`).join(', ')}…`);

  await page.close();
}

console.log('\n— La puerta: lo primero que rellena quien llega —');
{
  // En el Registro, que es donde la puerta pide algo: la clave de alta.
  const page = await nuevaSesion();
  await page.getByRole('button', { name: /^Participante/ }).click();
  await page.getByRole('button', { name: /^Registro$/ }).waitFor();
  const fases = (await loQueSeLeeSeOye(page, 'acceso')).filter(c => c.nota);
  ok(fases.length === 5 && fases.every(c => c.se_lee === c.se_oye && c.nota.length > 10),
     `las ${fases.length} fases se oyen como su rótulo y su nota va de descripción: ${fases.map(c => `«${c.se_oye}»`).join(', ')}`);
  await page.getByRole('button', { name: /^Registro$/ }).click();
  await asentado(page, 900);

  const cs = await campos(page);
  todosSeAnuncian(cs, 'la puerta');
  obligatorios(cs, ['Clave de alta'], 'la puerta');
  await cadaRotuloSeOyeEnSuCampo(page, 'la puerta');

  await page.close();
}

console.log('\n— Publicar: el campo donde se escribe lo que se somete a juicio —');
{
  // El formulario solo existe para una cuenta activa; la de la DEMO llega con el
  // código emitido, y la comprobación la activa.
  const page = await ir('Participante', 'Publicación', '/#/panel');
  ok(await activarCuenta(page), 'la cuenta se activa con el código que dicta el Inicio: sin él no habría formulario que medir');

  await page.goto(URL + '/#/publicar'); await quieto(page);

  const cs = await campos(page);
  todosSeAnuncian(cs, 'publicar');
  obligatorios(cs, ['Tu contribución', 'Tu firma'], 'publicar');
  ningunoSeLlamaIgual(cs, 'publicar');
  await cadaRotuloSeOyeEnSuCampo(page, 'publicar');

  await page.close();
}

console.log('\n— El buscador de actas: `input type=search` no es un `textbox` —');
{
  const page = await ir('Participante', 'Clasificación', '/#/auditoria');
  await page.getByRole('link', { name: /Registro administrativo/ }).first().click();
  await asentado(page, 1200);

  const cs = await campos(page);
  const buscadores = cs.filter(c => c.rol === 'searchbox');
  ok(buscadores.length === 1 && !!buscadores[0].nombre,
     buscadores.length !== 1
       ? `el registro administrativo tendría que tener un buscador y tiene ${buscadores.length}`
       : `el buscador de actas se anuncia «${buscadores[0].nombre}»`);
  todosSeAnuncian(cs, 'el registro administrativo');

  await page.close();
}

console.log('\n— Crear una casa: el Técnico funda con dos nombres —');
{
  const page = await ir('Técnico', null, '/#/espacios');

  const cs = await campos(page);
  todosSeAnuncian(cs, 'crear una casa');
  obligatorios(cs, ['Organización', 'Anfitrión: nombre y apellidos', 'Zona horaria'], 'crear una casa');
  ningunoSeLlamaIgual(cs, 'crear una casa');
  await cadaRotuloSeOyeEnSuCampo(page, 'crear una casa');

  await page.close();
}

console.log('\n— Los campos que solo existen tras pulsar —');
{
  // En reposo, esta pantalla solo tiene el buscador: los otros dos campos nacen
  // y mueren con un clic.
  const page = await ir('Gestor', 'Verificación', '/#/verificacion');

  // Los botones que abren el campo, emiten el código o declinan el alta dicen de
  // quién son: por su rótulo, habría varios iguales.
  const actos = await page.getByRole('button', { name: /^((Cotejar|Corregir) el vínculo de|Emitir código para|Declinar el alta de) / })
    .evaluateAll(bs => bs.map(b => b.getAttribute('aria-label')));
  ok(actos.length > 3 && new Set(actos).size === actos.length && actos.some(a => a.startsWith('Emitir')) && actos.some(a => a.startsWith('Declinar')),
     `los ${actos.length} botones de cotejo de la cola se llaman distinto: ${actos.slice(0, 3).join('; ')}…`);
  await page.getByRole('button', { name: /^(Cotejar|Corregir) el vínculo de / }).first().click();
  await asentado(page, 500);
  const alCotejar = await campos(page);
  todosSeAnuncian(alCotejar, 'cotejar un vínculo');
  obligatorios(alCotejar, [actos.find((a) => / el vínculo de /.test(a)).replace(/^\w+ el v/, 'V')], 'cotejar un vínculo');

  await page.reload(); await quieto(page);
  await page.getByRole('button', { name: /^Declinar el alta de / }).first().click();
  await asentado(page, 500);
  const alDeclinar = await campos(page);
  todosSeAnuncian(alDeclinar, 'declinar una cuenta');
  obligatorios(alDeclinar, [actos.find((a) => a.startsWith('Declinar')).replace('Declinar', 'Motivo para declinar')], 'declinar una cuenta');

  await page.close();
}

// En los Inicios, el «Por qué» de una tarjeta se oye con su título, y el de
// «Ahora», con el del acto: el del Gestor cambia de título con la fase. Quien
// coteja ha de tener la cuenta activada para que «Ahora» le pida cotejar.
console.log('\n— Y los «Por qué» de los Inicios, con su tarjeta o con su acto —');
{
  const casos = [
    ['Participante', 'Registro', 'Por qué Tu contribución'],
    ['Gestor', 'Verificación', 'Por qué Es tu turno: coteja las altas'],
    ['Gestor', 'Votación', 'Por qué Coteja las altas']
  ];
  for (const [rol, fase, esperado] of casos) {
    const inicio = rol === 'Gestor' ? '/#/panel-gestor' : '/#/panel';
    const page = await ir(rol, fase, inicio);
    await alAncho(page, 1024, 1400);
    if (rol === 'Gestor') {
      await activarCuenta(page);
      await page.goto(URL + inicio); await quieto(page);
    }
    const nombres = await losPorQue(page);
    ok(nombres.includes(esperado) && nombres.every((n) => n !== 'Por qué'),
       `${rol} en ${fase}: se oye «${esperado}», y ningún «Por qué» suelto (${nombres.join(' · ') || 'ninguno'})`);
    await page.close();
  }
}

// Cada pantalla se recorre una vez, con quien la mira, y de ella salen tres
// barridos: los botones con nombre propio, los nombres de todos los controles y
// lo que dice «panel».
//
// Ningún control se oye igual que otro que hace otra cosa. Solo valen repetidos
// los que hacen lo mismo, como los filtros del libro y del registro. Un nombre
// con «: » sale entre comillas simples: «- 'button "…"'».
const MISMO_ACTO = /: ver sus (duelos|votos|actos)$/;
const PANTALLAS = [
  [null, null, ['/#/', '/#/login', '/#/manifiesto', '/#/metodologia']],
  ['Participante', 'Votación', ['/#/panel', '/#/votar', '/#/auditoria#comparaciones', '/#/mi-perfil', '/#/comunicacion', '/#/ayuda',
    ...['participante', 'gestor', 'anfitrion', 'tecnico', 'propietario'].map(m => `/#/manual/${m}`)]],
  // En el teléfono, la barra de la sala se queda en su salida, «Inicio».
  ['Participante', 'Votación', ['/#/votar'], { viewport: { width: 390, height: 844 } }],
  ['Participante', 'Clasificación', ['/#/panel', '/#/auditoria#referentes', '/#/publicar']],
  // El Inicio de cada rol por su dirección: a un Gestor o un Anfitrión,
  // `/#/panel` le monta el de participación, que ya recorre el Participante.
  ['Gestor', 'Verificación', ['/#/panel-gestor', '/#/verificacion', '/#/comunicacion', '/#/auditoria#administracion']],
  ['Anfitrión', 'Registro', ['/#/panel-anfitrion', '/#/espacio', '/#/permisos']],
  ['Técnico', null, ['/#/panel-tecnico', '/#/espacios']],
  ['Propietario', null, ['/#/panel-propietario', '/#/servicio', '/#/permisos']]
];
console.log('\n— Y en cada pantalla, lo que se lee se oye, y ningún control se oye igual que otro —');
{
  const repetidos = [], dichos = [];
  let controles = 0, pantallas = 0;
  for (const [rol, fase, rutas, opciones] of PANTALLAS) {
    const page = rol ? await ir(rol, fase, rutas[0], opciones) : await nuevaSesion();
    for (const ruta of rutas) {
      if (!rol || ruta !== rutas[0]) { await page.goto(URL + ruta); await quieto(page); }
      const donde = `${rol ?? 'sin sesión'} ${ruta}`;
      pantallas++;
      await loQueSeLeeSeOye(page, donde);
      const nombres = [...(await page.locator('body').ariaSnapshot()).matchAll(/- '?(?:button|textbox|combobox|checkbox|slider|spinbutton|searchbox) "([^"]+)"/g)]
        .map(m => m[1]).filter(n => !MISMO_ACTO.test(n));
      controles += nombres.length;
      repetidos.push(...nombres.filter((n, i) => nombres.indexOf(n) !== i).map(n => `${donde}: «${n}»`));
      // Lo que se lee, lo que se oye y el título de la pestaña.
      for (const t of await page.evaluate(() => [document.title, document.body.innerText,
        ...[...document.querySelectorAll('[aria-label], [title]')].flatMap(e => [e.getAttribute('aria-label'), e.getAttribute('title')])])) {
        const m = (t || '').match(/.{0,30}\bpanel(es)?\b.{0,30}/i);
        if (m) dichos.push(`${donde}: «${m[0].trim()}»`);
      }
    }
    await page.close();
  }
  const { vistos, sordos } = deNombrePropio;
  ok(vistos.length > 10 && sordos.length === 0,
     sordos.length
       ? `${sordos.length} de ${vistos.length} no se oyen como se leen: ${[...new Set(sordos)].join('; ')}`
       : `los ${vistos.length} botones y enlaces con nombre propio de ${pantallas} pantallas, y del acceso, se oyen como se leen`);
  ok(vistos.some(c => /^Siguiente fase/.test(c.se_lee) && /^Siguiente fase: avanzar \d+ d[ií]as?, hasta que cambie la fase$/.test(c.se_oye)),
     'y el salto de la banda del día dice primero lo que se ve, y después cuántos días salta');
  ok(['−7', '−1', '+1', '+7'].every(cifra => vistos.some(c => c.se_lee === cifra && c.se_oye.startsWith(cifra + ': '))),
     'y los botones del día también: «−7» se oye «−7: retroceder una semana»');
  ok(controles > 50 && repetidos.length === 0,
     repetidos.length ? `se oyen repetidos: ${[...new Set(repetidos)].join('; ')}` : `y los ${controles} controles de las pantallas recorridas se oyen cada uno con su nombre`);
  // La pantalla de cada rol se llama Inicio, y «al panel» mandaría a un sitio
  // que no está en ninguna barra.
  ok(pantallas > 20 && dichos.length === 0,
     dichos.length ? `dicen «panel»: ${[...new Set(dichos)].join('; ')}` : `y ninguna de las ${pantallas} pantallas dice «panel»`);
}

await fin();
