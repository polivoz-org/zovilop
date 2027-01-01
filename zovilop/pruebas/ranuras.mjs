// En los Inicios y los carteles, cada icono, cifra, barra y botón está en su sitio.
//
// Las filas de un Inicio, «Ahora» y los carteles reciben icono, cifra, barra y
// botón por ranuras. Un bloque `@if` va entero a una sola ranura: si su
// contenido apunta a varias, Angular lo manda todo a la de por defecto. El
// texto no cambia, así que esta comprobación mira de quién cuelga cada cosa, no
// qué dice.
//
// Mira además la forma de cada pantalla:
//   - el orden del cartel de una puerta cerrada: qué pasa, hasta cuándo, qué
//     hacer mientras;
//   - las secciones, filas y filetes de los Inicios y de la sala de
//     publicación;
//   - la puerta, la portada y la metodología, con la misma gramática, y las
//     cuatro bandas de la portada, con la misma anatomía;
//   - lo que se lee, como un impreso;
//   - el perfil y el buzón;
//   - lo que no es aviso ni acto pendiente, sin caja;
//   - los botones de un solo signo, cuadrados.
//
// Tarda varios minutos, repartidos entre sus secciones y sus pantallas.
import { URL, svc, entrar, abrirNavegador, quieto, asentado, alAncho, desplazamientoAcabado, hasta, activarCuenta, atrasarFirma, transicionesAcabadas, COLORES, conColores, cotejarLaSesion, agotarElTecho } from './comun.mjs';
import { oracionesDe } from '../herramientas/estilo.mjs';

const { ok, nuevaSesion, ir, fin } = await abrirNavegador({ width: 390, height: 844 });

const sesion = () => nuevaSesion({ viewport: { width: 1500, height: 1300 } });

// Los párrafos de la pantalla que pasan de tres oraciones, el tope de un bloque
// (`diseno/estilo.md`), tal como se pintan: los que arman su texto por piezas
// solo se cuentan así.
const parrafosLargos = async (page) => (await page.locator('main p:visible').allInnerTexts())
  .filter((t) => oracionesDe(t.replace(/\s+/g, ' ')).length > 3).map((t) => `«${t.slice(0, 60)}…»`);
console.log('\n— Una fila reparte por tres ranuras a la vez —');
{
  // La de los votos en plena votación: cuenta junto al título, barra de avance
  // y texto, cada uno en su ranura.
  const page = await sesion();
  await entrar(page, 'Participante', 'Votación');
  await activarCuenta(page);
  await page.goto(URL + '/#/panel'); await quieto(page);
  const r = await page.evaluate(() => {
    const t = [...document.querySelectorAll('li[app-entrada]')].find(a => a.querySelector('h3')?.textContent.trim() === 'Tus votos');
    if (!t) return null;
    const h3 = t.querySelector('h3'), p = t.querySelector('p');
    // La chapa de la cuenta: «3/20» a la vista, y al oído, «3 de 20».
    const cont = [...t.querySelectorAll('[cifra]')].find(s => /^\s*\d+\s*\/\s*\d+\s*$/.test(s.querySelector('[aria-hidden="true"]')?.textContent ?? ''));
    const barra = t.querySelector('[data-avance]');
    // El enlace del título se estira hasta cubrir la fila: un clic en el
    // párrafo cae en él.
    p.scrollIntoView({ block: 'center' });
    const caja = p.getBoundingClientRect();
    const debajo = document.elementFromPoint(caja.left + caja.width / 2, caja.top + caja.height / 2);
    return {
      contadorJuntoAlTitulo: !!(cont && cont.parentElement === h3.parentElement),
      letra: cont ? getComputedStyle(cont).fontFamily : '',
      barraFueraDelParrafo: !!(barra && !p.contains(barra)),
      barraAntesDelParrafo: !!(barra && (barra.compareDocumentPosition(p) & Node.DOCUMENT_POSITION_FOLLOWING)),
      parrafoEmpiezaPorSuFrase: /^[A-ZÁÉÍÓÚ¡]/.test(p.innerText.trim()),
      enlaces: [...t.querySelectorAll('a')].map(a => a.textContent.trim()),
      cubre: !!debajo && debajo === h3.querySelector('a')
    };
  });
  ok(!!r, 'el Inicio de quien vota enseña la fila de sus votos');
  // Dentro del título, la cifra llevaría su letra y el título se anunciaría con
  // ella.
  ok(r && r.contadorJuntoAlTitulo, 'el contador de votos va al lado del título, no dentro de él ni del texto');
  ok(r && /^['"]?Inter/.test(r.letra), `y se pinta con la letra del texto, no con la de los títulos (${r && r.letra})`);
  ok(r && r.barraFueraDelParrafo, 'la barra de avance no ha caído dentro del párrafo');
  ok(r && r.barraAntesDelParrafo, 'y va delante de él');
  ok(r && r.parrafoEmpiezaPorSuFrase, 'el párrafo empieza por su frase y no por las otras dos ranuras');
  // Un solo enlace, con el nombre del título y no el del párrafo.
  ok(r && r.enlaces.length === 1 && r.enlaces[0] === 'Tus votos',
     `un solo enlace, el título, que se anuncia por su nombre (${r && JSON.stringify(r.enlaces)})`);
  ok(r && r.cubre, 'y se pulsa en cualquier punto de la fila: un clic en el párrafo cae en él');
  // Salvo en su «Por qué», que queda encima y se pulsa aparte: sobre él, la
  // fila no se da por señalada. Señalada, su título se subraya y su flecha da
  // el paso, se pase por el título o por el párrafo.
  const fila = page.locator('li[app-entrada]').filter({ has: page.locator('h3', { hasText: /^Tus votos$/ }) });
  const realce = async () => {
    await transicionesAcabadas(page);
    return fila.evaluate((t) => ({
      subrayado: getComputedStyle(t.querySelector('.entrada-enlace')).textDecorationLine.includes('underline'),
      paso: getComputedStyle(t.querySelector('.entrada-enlace .flecha')).translate !== 'none'
    }));
  };
  await page.mouse.move(1, 1);
  const sinSenalar = await realce();
  await fila.locator('.entrada-enlace').hover();
  const enElTitulo = await realce();
  // El párrafo queda bajo la caja del enlace, que cubre la fila: el ratón se
  // lleva a su centro sin esperar a que sea él quien reciba el clic.
  await fila.locator(':scope > div > p').hover({ force: true });
  const enElParrafo = await realce();
  await fila.locator('app-desplegable button').hover();
  const enPorQue = await realce();
  ok(!sinSenalar.subrayado && !sinSenalar.paso && enElTitulo.subrayado && enElTitulo.paso && enElParrafo.subrayado && enElParrafo.paso
     && !enPorQue.subrayado && !enPorQue.paso,
     `y con el ratón en el título o en el párrafo, el título se subraya y su flecha da el paso; sobre su «Por qué», que se pulsa aparte, ni lo uno ni lo otro (${JSON.stringify({ sinSenalar, enElTitulo, enElParrafo, enPorQue })})`);
  await page.close();
}

console.log('\n— Una insignia condicional cae en su ranura, no en el texto —');
{
  // «Ahora» en el Inicio del Gestor: la cifra de su cola, junto al título.
  const page = await sesion();
  await entrar(page, 'Gestor', 'Verificación');
  const r = await page.evaluate(() => {
    const t = document.querySelector('[data-ahora]');
    if (!t) return null;
    const h2 = t.querySelector('h2'), p = t.querySelector('p:not(.epigrafe)');
    const ins = [...t.querySelectorAll('span')].find(s => /por cotejar/.test(s.textContent));
    return { juntoAlTitulo: !!(ins && ins.parentElement === h2.parentElement), fueraDelParrafo: !!(ins && !p.contains(ins)) };
  });
  ok(!!r && r.juntoAlTitulo, 'la insignia «por cotejar» del Gestor va junto al título');
  ok(!!r && r.fueraDelParrafo, 'y no dentro del texto');
  await page.close();
}

console.log('\n— El cartel de una sala: el sello junto al título, cuándo en su primera frase y el acto de la fase, bajo la barra de todas —');
{
  // Qué pasa, en el título; desde o hasta cuándo, en la primera frase; y qué
  // hacer mientras: el acto que la fase tiene abierto, con el nombre que le da
  // «Ahora», o «Volver a Inicio». Sin caja, con el sello junto al título, al
  // ancho de lectura. La barra es una para todas, y el nombre de la sala va en
  // el encabezado que esta proyecta.
  const mirar = (page) => page.evaluate(() => {
    const c = document.querySelector('app-cartel');
    if (!c) return null;
    const caja = getComputedStyle(c.querySelector('div'));
    const p = c.querySelector('p');
    const sello = c.querySelector('[data-sello]').getBoundingClientRect(), h2 = c.querySelector('h2').getBoundingClientRect();
    const svg = c.querySelector('[data-sello] svg').getBoundingClientRect();
    // Junto al primer renglón del título, que es el único si cabe en uno.
    const renglon = parseFloat(getComputedStyle(c.querySelector('h2')).lineHeight);
    return {
      titulo: c.querySelector('h2').textContent.trim(),
      frase: p.innerText.trim().split(/(?<=\.)\s/)[0],
      caja: caja.borderTopWidth !== '0px' || caja.backgroundColor !== 'rgba(0, 0, 0, 0)',
      alineado: getComputedStyle(p).textAlign,
      sello: `${Math.round(sello.width)}×${Math.round(sello.height)}`, icono: `${Math.round(svg.width)}×${Math.round(svg.height)}`,
      junto: sello.right <= h2.left && Math.abs((sello.top + sello.height / 2) - (h2.top + renglon / 2)) < 1,
      ancho: Math.round(c.querySelector('div').getBoundingClientRect().width),
      barra: document.querySelector('app-barra-aplicacion header')?.innerText.replace(/\s+/g, ' ').trim(),
      sala: document.querySelector(':is(app-votacion, app-publicacion) app-encabezado h1[data-titulo]')?.textContent.trim(),
      // Se descoloca el de la ranura, marcado por su atributo; un enlace en
      // mitad de la frase es texto y va bien puesto.
      dentroDelParrafo: p.querySelectorAll('a[accion]').length,
      botones: [...c.querySelectorAll('a')].filter(a => !p.contains(a))
        .map(a => ({ texto: a.textContent.trim(), nivel: (a.className.match(/boton-(primario|secundario)/) || [])[1] }))
    };
  });
  const FECHA = /\d{2}\/\d{2}\/\d{4} a las \d{2}:\d{2}/;
  for (const [fase, ruta, titulo, comienza, suBoton, nivel, antes] of [
    ['Verificación', 'votar', 'La votación aún no se ha abierto', /^Se abrirá el /, /^Volver a Inicio$/, 'secundario'],
    ['Verificación', 'publicar', 'La publicación aún no se ha abierto', /^Se abrirá el /, /^Volver a Inicio$/, 'secundario'],
    ['Publicación', 'votar', 'La votación aún no se ha abierto', /^Se abrirá el /, /^Escribir mi contribución$/, 'primario'],
    ['Votación', 'publicar', 'La publicación se cerró', /^El plazo venció el /, /^(Empezar a votar|Seguir votando)$/, 'primario'],
    ['Votación', 'votar', 'Ya has emitido todos tus votos', /^La clasificación se publicará en Referentes el /, /^Volver a Inicio$/, 'secundario', agotarElTecho],
    ['Clasificación', 'votar', 'La votación se cerró', /^Se cerró el /, null, 'primario']
  ]) {
    const page = await sesion();
    await entrar(page, 'Participante', fase);
    if (!await activarCuenta(page)) await svc(page, (s) => s.activarConCodigo('123456') === 'ok');
    if (antes) await antes(page);
    await page.goto(URL + '/#/' + ruta); await quieto(page);
    const r = await mirar(page), largos = await parrafosLargos(page), sala = `Sala de ${ruta === 'votar' ? 'votación' : 'publicación'}`;
    // Concluida la votación, su rótulo concuerda con lo que queda publicado.
    const boton = suBoton ?? (await svc(page, (s) => s.documentosCaducados()) ? /^Por qué ya no se publica$/ : /^Ver los Referentes$/);
    const mal = !r ? ['no hay cartel'] : [
      !(/^Zovilop/.test(r.barra ?? '') && /\bInicio\b/.test(r.barra)) && `la barra dice «${r.barra}»`,
      r.sala !== sala && `el encabezado dice «${r.sala}»`,
      !(r.ancho > 0 && r.ancho <= 672) && `mide ${r.ancho} px de ancho`,
      r.dentroDelParrafo > 0 && 'el botón ha caído en el párrafo',
      largos.length > 0 && `pasa de tres oraciones ${largos.join(', ')}`,
      r.titulo !== titulo && `el título es «${r.titulo}»`,
      !(comienza.test(r.frase) && FECHA.test(r.frase)) && `la primera frase es «${r.frase}»`,
      /fase de/.test(r.frase) && 'repite la fase',
      r.caja && 'va en una caja',
      r.alineado !== 'start' && r.alineado !== 'left' && `el texto va ${r.alineado}`,
      (r.sello !== '40×40' || r.icono !== '24×24') && `sello de ${r.sello} con icono de ${r.icono}`,
      !r.junto && 'el sello no va junto al título',
      (r.botones.length !== 1 || !boton.test(r.botones[0].texto) || r.botones[0].nivel !== nivel)
        && `botones: ${r.botones.map(x => `${x.texto} (${x.nivel})`).join(', ')}`
    ].filter(Boolean);
    ok(mal.length === 0, `en ${fase}, la ${sala.toLowerCase()}, bajo la barra de todas: «${titulo}», sin caja y con su sello junto al título, cuándo en la primera frase y un solo botón, en ${nivel}${r && r.botones[0] ? ` («${r.botones[0].texto}»)` : ''}`
      + (mal.length ? `; no: ${mal.join('; ')}` : ''));
    await page.close();
  }
}

console.log('\n— La puerta de la cuenta sin código dice en un párrafo a quién acudir, y en otro, hasta cuándo y por qué —');
{
  // Con un código anulado y en la Publicación, que es cuando más tiene que
  // decir.
  const page = await sesion();
  await entrar(page, 'Participante', 'Publicación');
  await svc(page, (s) => s.enMiembro(s.casaActiva(), s.miNombre(), (m) => ({ ...m, alta: { estado: 'PENDIENTE', codigoAnulado: Date.UTC(2026, 0, 1, 10) } })));
  await page.goto(URL + '/#/votar'); await quieto(page);
  const dichos = (await page.locator('app-activar-cuenta section .space-y-2 > p').allInnerTexts()).map((t) => t.replace(/\s+/g, ' '));
  ok(dichos.length === 2 && /^Tu código anterior quedó anulado .* Acude a .*\.$/.test(dichos[0])
     && /^La Votación se abrirá el .* entrarás en su censo\. Sin tu código no se vota, .*\.$/.test(dichos[1]) && (await parrafosLargos(page)).length === 0,
     `en dos párrafos de tres oraciones como mucho: ${dichos.map((t) => `«${t}»`).join(' ')}`);
  await page.close();
}

console.log('\n— Y el de un documento por publicar, igual: qué pasa en el título y cuándo en su primera frase —');
{
  // La fecha no va en el título: cada pestaña la diría a su modo. A 390 px el
  // título ocupa hasta dos renglones, y el sello va con el primero: centrado en
  // el bloque, el candado quedaría entre los dos.
  const page = await ir('Anfitrión', 'Publicación');
  let deDos = 0;
  const FECHA = /\d{2}\/\d{2}\/\d{4} a las \d{2}:\d{2}/;
  for (const [pestana, titulo, cuando] of [
    ['participantes', 'El censo aún no se ha publicado', 'al abrirse la Votación'],
    ['contribuciones', 'La lista de contribuciones aún no se ha publicado', 'al cerrarse la votación'],
    ['comparaciones', 'El libro de Comparaciones aún no se ha publicado', 'al cerrarse la votación'],
    ['referentes', 'La clasificación aún no se ha publicado', 'al cerrarse la votación']
  ]) {
    await page.goto(URL + '/#/auditoria#' + pestana); await quieto(page);
    const r = await page.evaluate(() => {
      const c = document.querySelector('app-cartel');
      const h2 = c.querySelector('h2'), renglon = parseFloat(getComputedStyle(h2).lineHeight);
      const s = c.querySelector('[data-sello]').getBoundingClientRect(), t = h2.getBoundingClientRect();
      return {
        titulo: h2.textContent.trim(), renglones: Math.round(t.height / renglon),
        junto: s.right <= t.left, desfase: Math.round(((s.top + s.height / 2) - (t.top + renglon / 2)) * 10) / 10,
        frase: c.querySelector('p').innerText.trim().split(/(?<=\.)\s/)[0]
      };
    });
    const largos = await parrafosLargos(page);
    if (r.renglones === 2) deDos++;
    const mal = [
      largos.length > 0 && `pasa de tres oraciones ${largos.join(', ')}`,
      r.titulo !== titulo && `el título es «${r.titulo}»`,
      r.renglones > 2 && `ocupa ${r.renglones} renglones`,
      !(r.junto && Math.abs(r.desfase) < 1) && `el sello va a ${r.desfase} px del primer renglón${r.junto ? '' : ', y no a su lado'}`,
      !(/^Se publicará el /.test(r.frase) && FECHA.test(r.frase) && r.frase.includes(cuando)) && `la primera frase es «${r.frase}»`
    ].filter(Boolean);
    ok(mal.length === 0, `${pestana}: «${titulo}», con el sello a la altura de su primer renglón, y la fecha, ${cuando}, en la primera frase`
      + (mal.length ? `; no: ${mal.join('; ')}` : ''));
  }
  ok(deDos >= 1, `y ${deDos} de los cuatro títulos ocupan dos renglones`);
  await page.close();
  // Con la lista ya congelada, el de Contribuciones dice más.
  const votando = await ir('Participante', 'Votación');
  await votando.goto(URL + '/#/auditoria#contribuciones'); await quieto(votando);
  const largos = await parrafosLargos(votando);
  ok(await votando.locator('[data-lista-congelada]').count() === 1 && largos.length === 0,
     `y en la Votación, con la lista congelada, tampoco pasa ninguno de tres oraciones${largos.length ? `: ${largos.join(', ')}` : ''}`);
  await votando.close();
}

// Lo que se ve de las secciones de un Inicio, de sus filas, de «Ahora» y del
// filete (styles.css):
//   - cada sección abre con la raya del texto y lleva su epígrafe a 1 rem,
//     debajo, en los cinco Inicios;
//   - sus filas van separadas por filetes finos, sin ninguno por fuera, y su
//     «Por qué» no pasa de su ancho;
//   - el foco de teclado se ve en el título de la fila, también con el ratón
//     encima;
//   - «Ahora», con acto, abre su caja con el filete grueso del acento, y «Las
//     casas», del Técnico, sin nada que atender, es una sección más, sin caja.
console.log('\n— Las secciones de un Inicio, sus filas, «Ahora» y el filete se ven como dicen —');
{
  const MIRAR = conColores(({ rgb, token }) => {
    const vistas = (sel) => [...document.querySelectorAll(sel)].filter((e) => e.checkVisibility());
    const raya = (e) => {
      const s = getComputedStyle(e);
      return { quien: (e.querySelector('h2, h3')?.textContent ?? '').trim(), ancho: parseFloat(s.borderTopWidth),
               color: rgb(s.borderTopColor), aire: parseFloat(s.paddingTop) };
    };
    return {
      texto: token('--color-texto'), acento: token('--color-acento'), borde: token('--color-borde'),
      // Las secciones de la pantalla, salvo la caja del acto: su raya y a
      // cuánto de ella queda su epígrafe.
      secciones: vistas('main section:not([data-acto])').map((e) => {
        const s = getComputedStyle(e), ep = e.querySelector('.epigrafe');
        return { ...raya(e), quien: (ep?.textContent ?? '').trim(), casas: e.hasAttribute('data-casas'),
                 epigrafe: ep ? Math.round((ep.getBoundingClientRect().top - e.getBoundingClientRect().top - parseFloat(s.borderTopWidth)) * 100) / 100 : null,
                 fondo: rgb(s.backgroundColor), lado: parseFloat(s.borderLeftWidth), sinSombra: s.boxShadow === 'none' };
      }),
      filetes: vistas('.filete').map(raya),
      ahora: vistas('.ahora').map((e) => { const s = getComputedStyle(e); return { acto: e.hasAttribute('data-acto'), fondo: rgb(s.backgroundColor),
        borde: parseFloat(s.borderTopWidth), filete: rgb(s.borderTopColor), lado: parseFloat(s.borderLeftWidth), colorDelLado: rgb(s.borderLeftColor),
        relleno: parseFloat(s.paddingTop), sinSombra: s.boxShadow === 'none' }; }),
      accesos: vistas('ul:has(> [app-entrada])').map((l) => {
        const sl = getComputedStyle(l);
        return {
          // Los filetes de la lista, por fuera: ninguno cuando abre su
          // sección, justo bajo su epígrafe.
          abre: !!l.previousElementSibling?.classList.contains('epigrafe'), fuera: [parseFloat(sl.borderTopWidth), parseFloat(sl.borderBottomWidth)],
          filas: [...l.children].map((li) => {
            const s = getComputedStyle(li), d = li.querySelector(':scope > div > app-desplegable');
            // A la vista: fuera de ella, `elementFromPoint` no encuentra nada.
            d?.scrollIntoView({ block: 'center' });
            const caja = d?.getBoundingClientRect(), fila = li.getBoundingClientRect();
            // 40 px a la derecha del «Por qué», un clic cae en la fila: en su
            // enlace.
            const alLado = caja && document.elementFromPoint(caja.right + 40, caja.top + caja.height / 2);
            return { titulo: li.querySelector('.entrada-enlace')?.textContent.trim(), raya: parseFloat(s.borderBottomWidth), color: rgb(s.borderBottomColor),
                     aire: [parseFloat(s.paddingTop), parseFloat(s.paddingBottom)],
                     fila: fila.width, porque: caja?.width ?? null, alLado: alLado ? alLado.closest('.entrada-enlace') === li.querySelector('.entrada-enlace') : null };
          })
        };
      })
    };
  });
  const vistos = { secciones: [], filetes: [], ahora: [], accesos: [] };
  let colores = null;
  const sesiones = [
    ['Participante', 'Votación', ['/#/panel', '/#/mi-perfil', '/#/ayuda']],
    ['Gestor', 'Registro', ['/#/panel-gestor']],
    ['Anfitrión', 'Votación', ['/#/panel-anfitrion']],
    ['Propietario', null, ['/#/panel-propietario']],
    ['Técnico', null, ['/#/panel-tecnico']]
  ];
  let foco = null;
  for (const [rol, fase, rutas] of sesiones) {
    const page = await sesion();
    await page.setViewportSize({ width: 1280, height: 1000 });
    await entrar(page, rol, fase);
    if (rol === 'Participante') { await page.goto(URL + '/#/panel'); await quieto(page); await activarCuenta(page); }
    for (const ruta of rutas) {
      await page.goto(URL + ruta); await quieto(page);
      await page.mouse.move(1, 1); await transicionesAcabadas(page);
      const m = await page.evaluate(MIRAR);
      colores = colores ?? m;
      for (const k of Object.keys(vistos)) vistos[k].push(...m[k].map((x) => ({ ...x, donde: ruta.slice(3) })));
      // El foco de teclado en el enlace de «Tus votos»: su anillo, del acento,
      // alrededor del título; y con el ratón encima, también.
      if (ruta === '/#/panel') {
        const enlace = page.locator('li[app-entrada]', { has: page.locator('h3', { hasText: /^Tus votos$/ }) }).locator('.entrada-enlace');
        const anillo = () => enlace.evaluate(conColores(({ rgb }, a) => {
          const s = getComputedStyle(a);
          return { visible: a.matches(':focus-visible'), trazo: s.outlineStyle, ancho: parseFloat(s.outlineWidth), color: rgb(s.outlineColor) };
        }));
        // Una tecla antes, para que el foco puesto se vea como de teclado.
        await page.keyboard.press('Shift'); await enlace.focus(); await transicionesAcabadas(page);
        const solo = await anillo();
        await enlace.hover(); await transicionesAcabadas(page);
        foco = { solo, conRaton: await anillo() };
      }
    }
    await page.close();
  }
  const { texto, acento, borde } = colores;
  // Los cinco Inicios: el de quien participa (3 secciones), el del Gestor con
  // su clave de alta (4), el del Anfitrión con los comicios de la casa (4),
  // el de la Dirección (4) y el del Técnico (2).
  const deInicio = vistos.secciones.filter((x) => x.donde.startsWith('panel'));
  const inicios = [...new Set(deInicio.map((x) => x.donde))];
  const seccionesMal = deInicio.filter((x) => !x.quien || x.ancho !== 1 || x.color !== texto || x.aire !== 16 || x.epigrafe !== 16);
  ok(inicios.length === 5 && deInicio.length >= 17 && seccionesMal.length === 0,
     `las ${deInicio.length} secciones de los ${inicios.length} Inicios abren con 1 px del color del texto y llevan su epígrafe 16 px debajo: ${inicios.map((d) => `${d} (${deInicio.filter((x) => x.donde === d).map((x) => x.quien).join(', ')})`).join('; ')}`
     + (seccionesMal.length ? `; no: ${seccionesMal.map((x) => `«${x.quien}», en ${x.donde} (${x.ancho} px, ${x.color}, ${x.aire} de aire, epígrafe a ${x.epigrafe})`).join('; ')}` : ''));
  const anilloBien = (a) => !!a && a.visible && a.trazo === 'solid' && a.ancho >= 2 && a.color === acento;
  ok(anilloBien(foco?.solo) && anilloBien(foco?.conRaton),
     `  con el foco de teclado en «Tus votos», su título lleva el anillo del acento (${foco?.solo.ancho} px, ${foco?.solo.color}), también con el ratón encima (${foco?.conRaton.ancho} px, ${foco?.conRaton.color})`);
  const filetesMal = vistos.filetes.filter((x) => x.ancho !== 1 || x.color !== texto || x.aire !== 16);
  ok(vistos.filetes.length >= 20 && filetesMal.length === 0,
     `  y los ${vistos.filetes.length} filetes de los Inicios, el perfil y la ayuda, con 1 px del color del texto y 16 de aire`
     + (filetesMal.length ? `; no: ${filetesMal.map((x) => `«${x.quien}», en ${x.donde} (${x.ancho} px, ${x.color}, ${x.aire})`).join('; ')}` : ''));
  const listas = vistos.accesos;
  const sinRaya = listas.flatMap((l) => l.filas.slice(0, -1).filter((f) => f.raya !== 1 || f.color !== borde).map((f) => `«${f.titulo}», en ${l.donde}`));
  // Por fuera, nada: ni filete en la lista que abre su sección, ni raya bajo
  // la última fila, ni aire sobre la primera o bajo la última.
  const porFuera = listas.flatMap((l) => [
    ...(l.abre && (l.fuera[0] !== 0 || l.fuera[1] !== 0) ? [`la lista de ${l.donde} lleva filetes por fuera (${l.fuera.join(' y ')} px)`] : []),
    ...(l.filas.at(-1).raya !== 0 ? [`«${l.filas.at(-1).titulo}», la última de ${l.donde}, cierra con raya`] : []),
    ...(l.filas[0].aire[0] !== 0 || l.filas.at(-1).aire[1] !== 0 ? [`las de ${l.donde} dejan aire por fuera (${l.filas[0].aire[0]} px arriba, ${l.filas.at(-1).aire[1]} abajo)`] : [])
  ]);
  const anchos = listas.flatMap((l) => l.filas.filter((f) => f.porque !== null && (f.porque > f.fila / 4 || !f.alLado)).map((f) => `«${f.titulo}», en ${l.donde} (${Math.round(f.porque)} de ${Math.round(f.fila)} px)`));
  const porques = listas.flatMap((l) => l.filas.filter((f) => f.porque !== null));
  ok(listas.length >= 4 && listas.every((l) => l.abre) && sinRaya.length === 0,
     `las filas de los Inicios (lo propio de quien participa y los accesos del Gestor, del Anfitrión y de la Dirección) van separadas por 1 px del color del borde (${listas.map((l) => `${l.filas.length} en ${l.donde}`).join(', ')})`
     + (sinRaya.length ? `; sin él: ${sinRaya.join(', ')}` : ''));
  ok(porFuera.length === 0,
     `  y por fuera, nada: su lista va justo bajo el epígrafe de su sección, sin filetes propios, y ni la primera fila deja aire encima ni la última, raya o aire debajo`
     + (porFuera.length ? `; no: ${porFuera.join('; ')}` : ''));
  ok(porques.length >= 4 && anchos.length === 0,
     `  y su «Por qué» no pasa de su ancho: ${porques.map((f) => `${Math.round(f.porque)} px`).join(', ')}, y un clic 40 px a su derecha cae en la fila`
     + (anchos.length ? `; no: ${anchos.join('; ')}` : ''));
  const conActo = vistos.ahora.filter((x) => x.acto);
  ok(conActo.length >= 1 && conActo.every((x) => x.borde === 3 && x.filete === acento && x.lado === 1 && x.colorDelLado === borde && x.sinSombra),
     `«Ahora», con acto, abre su caja con el filete del acento, de 3 px, y la cierra con 1 px del borde: ${conActo.map((x) => `${x.borde} px en ${x.filete}, y ${x.lado} en ${x.colorDelLado}`).join('; ')}`);
  // «Las casas», sin nada que atender, no es el acto: una sección como las
  // demás (ya contada arriba, con su raya y su epígrafe), sin caja.
  const casas = deInicio.find((x) => x.casas);
  ok(casas && casas.donde === 'panel-tecnico' && casas.fondo.endsWith(',0') && casas.lado === 0 && casas.ancho === 1 && casas.color === texto && casas.sinSombra,
     `  y «Las casas», del Técnico, sin nada que atender, va sin caja, como una sección más: sin fondo (${casas?.fondo}), sin bordes a los lados, sin sombra y bajo el filete del texto (${casas?.ancho} px, ${casas?.color})`);
}

// La sala de publicación se lee como un Inicio (publicacion.component.ts): «Tu
// contribución», lo que se escribe y se firma, y «Antes de firmar» abren con
// la raya del texto, a la misma altura en el escritorio, y llevan su epígrafe a
// 1 rem. El formulario va sin caja: la hoja es el campo en que se escribe, al
// ancho de su sección, y lo nombra el epígrafe. Al firmar, la sección lleva la
// chapa del Inicio, «Firmada», sin que su epígrafe se mueva. Y con la sala
// cerrada, quien firmó lee su contribución en la misma sección.
console.log('\n— La sala de publicación, por secciones: filete y epígrafe, y el formulario sin caja —');
{
  const MIRAR = conColores(({ rgb, token }) => {
    const de = (e) => {
      const s = getComputedStyle(e), r = e.getBoundingClientRect(), ep = e.querySelector('.epigrafe');
      return { arriba: Math.round(r.top * 100) / 100, raya: parseFloat(s.borderTopWidth), color: rgb(s.borderTopColor), aire: parseFloat(s.paddingTop),
               epigrafe: ep ? Math.round((ep.getBoundingClientRect().top - r.top - parseFloat(s.borderTopWidth)) * 100) / 100 : null,
               rotulo: (ep?.textContent ?? '').trim(), titular: ep?.tagName === 'H2',
               lados: [s.borderRightWidth, s.borderBottomWidth, s.borderLeftWidth].map(parseFloat), fondo: rgb(s.backgroundColor), sinSombra: s.boxShadow === 'none' };
    };
    const seccion = document.querySelector('main section[aria-labelledby="tu-contribucion"]');
    const aparte = document.querySelector('main aside[aria-labelledby="antes-de-firmar"]');
    const formulario = seccion?.querySelector('form'), sf = formulario && getComputedStyle(formulario);
    const caja = document.querySelector('#contenido-contribucion'), chapa = seccion?.querySelector('[data-firmada]');
    return {
      texto: token('--color-texto'), seccion: seccion && de(seccion), aparte: aparte && de(aparte),
      formulario: sf && { bordes: [sf.borderTopWidth, sf.borderRightWidth, sf.borderBottomWidth, sf.borderLeftWidth].map(parseFloat), fondo: rgb(sf.backgroundColor),
                          relleno: [sf.paddingTop, sf.paddingRight, sf.paddingBottom, sf.paddingLeft].map(parseFloat), sinSombra: sf.boxShadow === 'none' },
      // Lo que le falta a la caja de escribir para llenar su sección.
      holgura: seccion && caja ? Math.round(seccion.getBoundingClientRect().width - caja.getBoundingClientRect().width) : null,
      // Su nombre, el del epígrafe: lo que se lee encima.
      nombrada: !!caja && caja.getAttribute('aria-labelledby') === seccion?.querySelector('h2')?.id && !caja.hasAttribute('aria-label'),
      chapa: chapa ? { dice: chapa.textContent.trim(), aLaDerecha: chapa.getBoundingClientRect().left > seccion.querySelector('.epigrafe').getBoundingClientRect().right } : null
    };
  });
  const abre = (x, texto) => !!x && x.titular && x.raya === 1 && x.color === texto && x.aire === 16 && x.epigrafe === 16;
  const sinCaja = (x) => !!x && x.lados.every((l) => l === 0) && x.fondo.endsWith(',0') && x.sinSombra;
  const como = (x) => x ? `«${x.rotulo}»: ${x.raya} px en ${x.color}, ${x.aire} de aire, epígrafe a ${x.epigrafe}, lados ${x.lados.join('/')}, fondo ${x.fondo}` : 'no está';

  const page = await sesion();
  await page.setViewportSize({ width: 1280, height: 1000 });
  await entrar(page, 'Participante', 'Publicación');
  await page.goto(URL + '/#/publicar'); await quieto(page); await activarCuenta(page);
  await page.locator('#contenido-contribucion').waitFor();
  await page.mouse.move(1, 1); await transicionesAcabadas(page);
  const a = await page.evaluate(MIRAR);
  ok(abre(a.seccion, a.texto) && a.seccion.rotulo === 'Tu contribución' && abre(a.aparte, a.texto) && a.aparte.rotulo === 'Antes de firmar'
     && sinCaja(a.seccion) && sinCaja(a.aparte) && Math.abs(a.seccion.arriba - a.aparte.arriba) < 0.5,
     `en el escritorio, «Tu contribución» y «Antes de firmar» abren con 1 px del color del texto, a la misma altura, y llevan su epígrafe 16 px debajo, sin caja`
     + (abre(a.seccion, a.texto) && abre(a.aparte, a.texto) && sinCaja(a.seccion) && sinCaja(a.aparte) ? '' : ` — ${como(a.seccion)}; ${como(a.aparte)}`)
     + (a.seccion && a.aparte && Math.abs(a.seccion.arriba - a.aparte.arriba) >= 0.5 ? ` — una a ${a.seccion.arriba} px y la otra a ${a.aparte.arriba}` : ''));
  const f = a.formulario;
  ok(!!f && f.bordes.every((x) => x === 0) && f.relleno.every((x) => x === 0) && f.fondo.endsWith(',0') && f.sinSombra && a.holgura === 0,
     `  el formulario va sin caja (sin borde, fondo, relleno ni sombra), y la de escribir llena su sección: la hoja es el campo`
     + (f ? ` (bordes ${f.bordes.join('/')}, relleno ${f.relleno.join('/')}, fondo ${f.fondo}; a la caja le faltan ${a.holgura} px)` : ' (no hay formulario)'));
  ok(a.nombrada && await page.getByRole('textbox', { name: 'Tu contribución' }).count() === 1 && a.chapa === null,
     `  la caja de escribir se llama como su sección, «Tu contribución», que es lo que se lee encima; y sin firmar, la sección no lleva chapa${a.chapa ? ` (dice «${a.chapa.dice}»)` : ''}`);

  // Se firma por pantalla, con la espera ya cumplida.
  await page.locator('#contenido-contribucion').fill('Que las actas se publiquen en la semana siguiente a cada asamblea.');
  await page.locator('#firma-contribucion').fill(await svc(page, (s) => s.miNombre()));
  await atrasarFirma(page); await asentado(page, 300);
  await page.locator('button[data-acto="firmar"]').click();
  await page.getByRole('slider').focus(); await page.keyboard.press('End');
  ok(await hasta(page, () => !!document.querySelector('main [data-acuse]')), '  firmada por pantalla, llega su acuse');
  await page.mouse.move(1, 1); await transicionesAcabadas(page);
  const z = await page.evaluate(MIRAR);
  ok(z.chapa?.dice === 'Firmada' && z.chapa.aLaDerecha && abre(z.seccion, z.texto) && Math.abs(z.seccion.arriba - z.aparte.arriba) < 0.5,
     `  y la sección lleva la chapa del Inicio, «${z.chapa?.dice ?? ''}», a la derecha de su epígrafe, que sigue a 16 px de su raya (${z.seccion?.epigrafe})`);
  await page.close();

  // La sala cerrada, para quien firmó: la misma sección, con su raya y su
  // epígrafe, y a su derecha el número y, si salió en Referentes, su chapa;
  // fuera del cuarto, ninguna.
  const cerrada = await sesion();
  await cerrada.setViewportSize({ width: 1280, height: 1000 });
  await entrar(cerrada, 'Participante', 'Clasificación');
  await cerrada.goto(URL + '/#/publicar'); await quieto(cerrada);
  await cerrada.mouse.move(1, 1); await transicionesAcabadas(cerrada);
  const c = await cerrada.evaluate(MIRAR);
  const fichas = await cerrada.locator('main section[aria-labelledby="tu-contribucion"] > div:first-child').evaluate((d) => ({
    numero: !!d.querySelector('[data-ficha="contribucion"]'), estado: d.querySelector('[data-chapa]')?.textContent.trim() ?? '' }));
  const debida = await svc(cerrada, (s) => s.referentes().some((r) => r.firmante === s.miNombre()) ? 'Referente' : '');
  ok(abre(c.seccion, c.texto) && c.seccion.rotulo === 'Tu contribución' && sinCaja(c.seccion) && fichas.numero && fichas.estado === debida,
     `y con la sala cerrada, quien firmó lee su contribución en la misma sección: su raya, su epígrafe 16 px debajo y, a la derecha, su número y, si salió en Referentes, su chapa («${fichas.estado}»)`
     + (abre(c.seccion, c.texto) && sinCaja(c.seccion) ? '' : ` — ${como(c.seccion)}`));
  // Y no lleva cartel: el acto de la fase va al pie de su contribución, el
  // mismo que daría el cartel.
  const acto = await svc(cerrada, (s) => s.documentosCaducados()) ? 'Por qué ya no se publica' : 'Ver los Referentes';
  const pie = await cerrada.locator('main section[aria-labelledby="tu-contribucion"]').evaluate((e) => ({ columna: Math.round(e.getBoundingClientRect().width),
    botones: [...e.querySelectorAll('a.boton')].map((a) => ({ texto: a.textContent.trim(), primario: a.classList.contains('boton-primario'), ancho: Math.round(a.getBoundingClientRect().width) })) }));
  ok(pie.botones.length === 1 && pie.botones[0].texto === acto && pie.botones[0].primario && pie.botones[0].ancho < pie.columna / 2,
     `  y a su pie, un botón, en primario, con el nombre que le da «Ahora», «${acto}», y a su ancho, no al de la columna (${pie.botones.map((b) => `«${b.texto}», ${b.ancho}`).join(', ')} de ${pie.columna} px)`);
  const largos = await parrafosLargos(cerrada);
  ok(largos.length === 0, `  sin ningún párrafo de más de tres oraciones${largos.length ? `: ${largos.join(', ')}` : ''}`);
  await cerrada.close();
}

// Lo que se ve sin sesión sigue la gramática de dentro: filetes, y no cajas.
console.log('\n— Sin sesión, filetes y no cajas: la puerta por filas, y las figuras de la portada y la metodología —');
{
  // Una caja, medida: su raya de arriba y las otras tres, su fondo, su sombra
  // y, si lo lleva, a cuánto queda su epígrafe de la raya. Los colores se leen
  // donde está la caja: el cierre de la portada va en oscuro.
  const MEDIR = (colores) => {
    const { rgb } = (0, eval)(colores)();
    const px = parseFloat, dos = (n) => Math.round(n * 100) / 100;
    // Lo que se lee del epígrafe: sin lo que solo sale en papel, o solo en
    // pantalla (la calculadora de la metodología, en papel, es un ejemplo).
    const leido = (e) => {
      let t = '';
      const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
      for (let n; (n = w.nextNode());) if (n.parentElement.checkVisibility()) t += n.data;
      return t.trim();
    };
    const caja = (e, epigrafe = e.querySelector('.epigrafe, [class*="sm:epigrafe"]')) => {
      const s = getComputedStyle(e), r = e.getBoundingClientRect();
      const de = (n) => rgb(getComputedStyle(e).getPropertyValue(n).trim());
      return { arriba: dos(r.top), izquierda: dos(r.left), ancho: dos(r.width), raya: px(s.borderTopWidth), color: rgb(s.borderTopColor), aire: px(s.paddingTop),
               lados: [s.borderRightWidth, s.borderBottomWidth, s.borderLeftWidth].map(px), abajo: rgb(s.borderBottomColor),
               fondo: rgb(s.backgroundColor), sinSombra: s.boxShadow === 'none', esquina: px(s.borderTopLeftRadius),
               rotulo: epigrafe ? leido(epigrafe) : '', epigrafe: epigrafe ? dos(epigrafe.getBoundingClientRect().top - r.top - px(s.borderTopWidth)) : null,
               mayusculas: epigrafe ? getComputedStyle(epigrafe).textTransform === 'uppercase' : null,
               tinta: de('--color-texto'), pelo: de('--color-borde'), hoja: de('--color-superficie'), acento: de('--color-acento') };
    };
    // Lo que separa cada fila de la siguiente, y lo que queda fuera: antes de
    // la primera y tras la última.
    const filas = (lista) => {
      const b = [...lista.children].map((li) => { const e = getComputedStyle(li); return { arriba: px(e.borderTopWidth), abajo: px(e.borderBottomWidth), deArriba: rgb(e.borderTopColor), deAbajo: rgb(e.borderBottomColor) }; });
      return { cuantas: b.length, entre: b.slice(0, -1).map((x, i) => `${x.abajo + b[i + 1].arriba} px de ${x.abajo ? x.deAbajo : b[i + 1].deArriba}`), fuera: b.length ? b[0].arriba + b.at(-1).abajo : null };
    };
    const paso = (bt) => {
      const c = caja(bt, null), n = bt.querySelector('[data-nombre]'), numero = bt.querySelector('.numero-de-paso'), sn = numero && getComputedStyle(numero);
      return { ...c, bordes: [c.raya, ...c.lados], nombre: n.textContent.trim(), cerrada: bt.ariaDisabled === 'true', subrayado: getComputedStyle(n).textDecorationLine === 'underline',
               cursor: getComputedStyle(bt).cursor, llena: Math.abs(bt.getBoundingClientRect().width - bt.parentElement.getBoundingClientRect().width) < 0.5,
               numero: sn ? `${rgb(sn.color)} con borde ${rgb(sn.borderTopColor)}` : null };
    };
    return { caja, filas, paso, dos };
  };
  // Cada mirada es una función que recibe la medida y los colores.
  const mirar = (pagina, que) => pagina.evaluate(([f, m, c]) => (0, eval)(`(${f})`)((0, eval)(`(${m})`), c), [que.toString(), MEDIR.toString(), COLORES]);
  const abre = (x, color, aire = 16) => !!x && x.raya === 1 && x.color === color && x.aire === aire;
  const sinCaja = (x) => !!x && x.lados.every((l) => l === 0) && x.fondo.endsWith(',0') && x.sinSombra;
  const como = (x) => x ? `«${x.rotulo}»: ${x.raya} px en ${x.color}, ${x.aire} de aire, epígrafe a ${x.epigrafe}, lados ${x.lados.join('/')}, fondo ${x.fondo}` : 'no está';

  // ── La puerta: el rol ──
  const puerta = (medir, colores) => {
    const { caja, filas, paso, dos } = medir(colores);
    const titulo = document.querySelector('main h1[data-subtitulo]');
    return {
      titulo: dos(titulo.getBoundingClientRect().left),
      grupos: [...document.querySelectorAll('main [role="group"]')].map((g) => ({
        ...caja(g), nombrado: g.getAttribute('aria-labelledby') === g.querySelector('.epigrafe')?.id,
        filas: filas(g.querySelector('ul')), pasos: [...g.querySelectorAll('ul > li > button')].map(paso) })),
      fases: [...document.querySelectorAll('main app-fases ol > li > button')].map(paso)
    };
  };
  const page = await sesion();
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto(URL + '/#/login'); await quieto(page);
  await page.mouse.move(1, 1); await transicionesAcabadas(page);
  const a = await mirar(page, puerta);
  const [casa, servicio] = a.grupos;
  ok(a.grupos.length === 2 && casa.rotulo === 'En una organización' && servicio.rotulo === 'En el servicio' && a.grupos.every((g) => g.nombrado && abre(g, g.tinta) && g.epigrafe === 16 && sinCaja(g))
     && Math.abs(casa.arriba - servicio.arriba) < 0.5,
     'en la puerta, los dos grupos de roles abren con 1 px del color del texto, a la misma altura, y llevan debajo, a 16 px, el epígrafe que los nombra, sin caja'
     + (a.grupos.every((g) => abre(g, g.tinta) && g.epigrafe === 16 && sinCaja(g)) ? '' : ` — ${a.grupos.map(como).join('; ')}`));
  const todos = a.grupos.flatMap((g) => g.pasos);
  ok(casa.pasos.map((x) => x.nombre).join() === 'Participante,Gestor,Anfitrión' && servicio.pasos.map((x) => x.nombre).join() === 'Técnico,Propietario'
     && a.grupos.every((g) => g.filas.cuantas === g.pasos.length && g.filas.fuera === 0 && g.filas.entre.every((x) => x === `1 px de ${g.pelo}`)),
     `  sus roles van en filas, separadas por un filete de pelo y sin ninguno fuera: ${a.grupos.map((g) => `${g.pasos.length} filas, ${[...new Set(g.filas.entre)].join(' · ')} entre ellas y ${g.filas.fuera} px fuera`).join('; ')}`);
  ok(todos.every((x) => x.bordes.every((l) => l === 0) && x.fondo.endsWith(',0') && x.sinSombra && x.llena && !x.subrayado && !x.cerrada && x.cursor === 'pointer')
     && a.grupos.every((g) => g.pasos.every((x) => x.izquierda === g.izquierda)),
     '  cada fila es un botón sin borde, fondo ni sombra, que la llena de lado a lado y empieza a ras de su filete; en reposo, su nombre no va subrayado');

  // Con el ratón encima, el nombre se subraya, y solo el suyo. La fila no
  // cambia de fondo: lo que da paso se dice como un enlace.
  const gestor = page.getByRole('button', { name: /^Gestor/ });
  await gestor.hover(); await transicionesAcabadas(page);
  const e = (await mirar(page, puerta)).grupos.flatMap((g) => g.pasos);
  ok(e.filter((x) => x.subrayado).map((x) => x.nombre).join() === 'Gestor' && e.every((x) => x.fondo.endsWith(',0') && x.bordes.every((l) => l === 0)),
     `  con el ratón encima se subraya su nombre, y solo el suyo (${e.filter((x) => x.subrayado).map((x) => x.nombre).join() || 'ninguno'}), sin fondo ni borde`);

  // ── La puerta: la fase ──
  await gestor.click(); await quieto(page);
  await page.locator('main app-fases ol > li > button').first().waitFor();
  await page.mouse.move(1, 1); await transicionesAcabadas(page);
  const f = await mirar(page, puerta);
  ok(f.fases.length === 5 && f.fases.every((x) => x.izquierda === f.titulo && x.bordes.every((l) => l === 0) && x.fondo.endsWith(',0') && x.sinSombra && x.llena && !x.subrayado),
     `  y las fases, en el paso siguiente, son las mismas filas: ${f.fases.length}, sin borde, fondo ni sombra, a ras del título (a ${f.titulo} px; ${[...new Set(f.fases.map((x) => x.izquierda))].join(', ')})`);
  const tercera = page.locator('main app-fases ol > li > button').nth(2);
  await tercera.hover(); await transicionesAcabadas(page);
  const g = (await mirar(page, puerta)).fases;
  ok(g.filter((x) => x.subrayado).length === 1 && g[2].subrayado && g[2].numero === `${g[2].acento} con borde ${g[2].acento}` && g.every((x, i) => i === 2 || x.numero === f.fases[i].numero)
     && g.every((x) => x.fondo.endsWith(',0')),
     `  con el ratón encima, «${g[2].nombre}» se subraya y su número toma el acento (${g[2].numero}); las demás no cambian (${f.fases[0].numero}), y ninguna toma fondo`);
  await page.close();

  // ── La portada ──
  // Sus cuatro bandas tienen la misma anatomía: las abre un filete de tinta,
  // como a las secciones de los Inicios; debajo, su número y su epígrafe, que
  // es su título; la frase que se afirma, en la letra de los títulos y en doce
  // palabras como mucho, y la figura, tras un filete de pelo y sin caja, con
  // su pie. Sus párrafos no pasan de tres oraciones. Quien lee solo las frases
  // se lleva el argumento; una frase más larga ya sería un párrafo.
  const portada = (medir, colores) => {
    const { caja } = medir(colores);
    const llano = (e) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim();
    const palabras = (t) => t.split(' ').filter((x) => /[\p{L}\p{N}]/u.test(x)).length;
    const bandas = [...document.querySelectorAll('main > section[aria-labelledby]:not([data-cierre])')].map((seccion) => {
      const rejilla = seccion.firstElementChild, titulo = rejilla.querySelector(':scope > h2'), columna = rejilla.lastElementChild;
      const numero = titulo?.querySelector('.numero-de-paso'), frase = columna.querySelector(':scope > p'), figura = columna.querySelector(':scope > figure');
      const parrafos = [...columna.querySelectorAll(':scope > p, :scope > ul > li')].filter((x) => x !== frase && x.checkVisibility());
      return {
        filete: caja(rejilla, titulo), nombrada: !!titulo && seccion.getAttribute('aria-labelledby') === titulo.id,
        numero: llano(numero), callado: numero?.getAttribute('aria-hidden') === 'true', titulo: llano(titulo).replace(/^\d+\s*/, ''),
        frase: llano(frase), palabras: palabras(llano(frase)), primera: columna.firstElementChild === frase,
        // En la letra de los títulos, la de remate, y mayor que la del cuerpo.
        deTitulo: getComputedStyle(frase).fontFamily === getComputedStyle(document.querySelector('main h1')).fontFamily && parseFloat(getComputedStyle(frase).fontSize) >= 22,
        figura: figura ? { ...caja(figura, null), pie: llano(figura.querySelector(':scope > figcaption')) } : null,
        tras: figura ? !!(frase.compareDocumentPosition(figura) & Node.DOCUMENT_POSITION_FOLLOWING) : false,
        largos: parrafos.filter((x) => (llano(x).match(/[.!?](?=\s|$)/g) ?? []).length > 3).map((x) => llano(x).slice(0, 30))
      };
    });
    const lecturas = document.querySelector('[data-cierre] nav');
    const forma = (a) => { const e = getComputedStyle(a); return `${e.fontSize} ${e.fontWeight} ${Math.round(a.getBoundingClientRect().height)} px ${e.textDecorationLine}`; };
    return {
      bandas,
      formula: caja(document.querySelector('[data-formula]').parentElement, null),
      garantias: [...document.querySelectorAll('section[aria-labelledby="sin-anonimato"] ul[role="list"] > li')].map((li) => caja(li, null)),
      cierre: {
        epigrafe: llano(lecturas?.querySelector('.epigrafe')), nombrada: !!lecturas && lecturas.getAttribute('aria-labelledby') === lecturas.querySelector('.epigrafe')?.id,
        enlaces: [...(lecturas?.querySelectorAll('a') ?? [])].map((a) => ({ texto: llano(a), destino: a.classList.contains('destino'), forma: forma(a) })),
        deLaBarra: [...document.querySelectorAll('app-barra-publica nav a')].map(forma),
        primarios: [...document.querySelectorAll('[data-cierre] a.boton')].map(llano)
      }
    };
  };
  const fuera = await sesion();
  await fuera.setViewportSize({ width: 1280, height: 1000 });
  await fuera.goto(URL + '/#/'); await quieto(fuera);
  // La fórmula va plegada: se despliega para medir su caja.
  await fuera.getByRole('button', { name: 'Cómo se calcula' }).click();
  await fuera.mouse.move(1, 1); await transicionesAcabadas(fuera);
  const p = await mirar(fuera, portada);
  const TITULOS = ['El gesto', 'Quién te lee', 'El calendario manda', 'Sin anonimato'];
  ok(p.bandas.length === 4 && p.bandas.every((x, i) => abre(x.filete, x.filete.tinta) && x.filete.epigrafe === 16 && x.filete.mayusculas && sinCaja(x.filete)
       && x.nombrada && x.numero === String(i + 1) && x.callado && x.titulo === TITULOS[i]),
     `en la portada, las cuatro bandas abren con un filete de tinta y llevan debajo, a 16 px, su número y su epígrafe, que les da nombre: ${p.bandas.map((x) => `${x.numero}, «${x.titulo}»`).join('; ')}`
     + (p.bandas.every((x) => abre(x.filete, x.filete.tinta) && x.filete.epigrafe === 16 && sinCaja(x.filete)) ? '' : ` — ${p.bandas.map((x) => como(x.filete)).join('; ')}`));
  ok(p.bandas.every((x) => x.primera && x.deTitulo && x.palabras > 0 && x.palabras <= 12),
     `  cada una afirma primero su frase, en la letra de los títulos y en doce palabras como mucho (${p.bandas.map((x) => x.palabras).join(', ')}): ${p.bandas.map((x) => `«${x.frase}»`).join(' ')}`);
  ok(p.bandas.every((x) => !!x.figura && x.tras && abre(x.figura, x.figura.pelo) && sinCaja(x.figura) && x.figura.esquina === 0 && x.figura.pie.length > 0),
     `  y enseña después su figura, sin caja: la abre un filete de pelo, con 16 px de aire, y lleva su pie (${p.bandas.map((x) => `«${x.figura?.pie.slice(0, 28)}…»`).join(' ')})`
     + (p.bandas.every((x) => !!x.figura && abre(x.figura, x.figura.pelo) && sinCaja(x.figura)) ? '' : ` — ${p.bandas.map((x) => como(x.figura)).join('; ')}`));
  const largos = p.bandas.flatMap((x) => x.largos);
  ok(largos.length === 0, `  ninguno de sus párrafos pasa de tres oraciones${largos.length ? `: «${largos.join('…», «')}…»` : ''}`);
  const fo = p.formula;
  ok(fo.raya === 1 && fo.color === fo.pelo && fo.lados.join() === '0,1,0' && fo.abajo === fo.pelo && fo.fondo.endsWith(',0') && fo.sinSombra && fo.esquina === 0,
     `  la fórmula, desplegada, va entre dos filetes de pelo, sin lados ni fondo (arriba ${fo.raya} px de ${fo.color}; los otros, ${fo.lados.join('/')})`);
  ok(p.garantias.length === 3 && p.garantias.every((x) => x.raya === 0 && sinCaja(x) && x.aire === 0),
     `  y las garantías del libro son ${p.garantias.length} notas a su pie, sin caja ni filete`);
  // El cierre: un solo botón principal y, bajo su epígrafe, las lecturas con
  // la forma de los destinos de la barra, sin filas ni cajas que pulsar.
  const ci = p.cierre;
  ok(ci.primarios.join() === 'Entrar en la DEMO' && ci.nombrada && ci.epigrafe === 'O léelo antes'
     && ci.enlaces.length === 3 && ci.enlaces.every((x) => x.destino && x.forma === ci.deLaBarra[0]) && new Set(ci.deLaBarra).size === 1,
     `  el cierre lleva un solo botón principal y, bajo «${ci.epigrafe}», las lecturas con la forma de los destinos de la barra (${ci.enlaces.map((x) => x.texto).join(', ')}: ${ci.enlaces[0]?.forma})`);

  // ── La metodología ──
  await fuera.goto(URL + '/#/metodologia'); await quieto(fuera);
  await fuera.mouse.move(1, 1); await transicionesAcabadas(fuera);
  const calc = await mirar(fuera, (medir, colores) => {
    const { caja } = medir(colores);
    const figura = document.querySelector('main [data-calculadora]');
    return { figura: { ...caja(figura), etiqueta: figura.tagName, leyenda: figura.querySelector('.epigrafe')?.tagName },
             contadores: [...figura.querySelectorAll('.rounded-control')].map((x) => ({ ...caja(x, null), botones: x.querySelectorAll('button').length })) };
  });
  const fi = calc.figura;
  ok(fi.etiqueta === 'FIGURE' && fi.leyenda === 'FIGCAPTION' && fi.rotulo === 'Pruébalo' && abre(fi, fi.pelo) && fi.epigrafe === 16 && sinCaja(fi) && fi.esquina === 0,
     `en la metodología, la calculadora es una figura del texto, sin caja: la abre un filete de pelo y lleva su epígrafe, «${fi.rotulo}», 16 px debajo`
     + (abre(fi, fi.pelo) && fi.epigrafe === 16 && sinCaja(fi) ? '' : ` — ${como(fi)}`));
  ok(calc.contadores.length === 2 && calc.contadores.every((x) => x.raya === 1 && x.lados.join() === '1,1,1' && x.color === x.pelo && x.fondo === x.hoja && x.esquina === 4 && x.botones === 2),
     `  y las hojas son sus dos contadores, que es lo que se pulsa: borde de 1 px, esquina de control (${calc.contadores.map((x) => x.esquina).join('/')} px) y el fondo de una hoja`);
  // En papel, que no se pulsa, es un ejemplo: con ese epígrafe, sin la
  // invitación a mover los votos ni los botones, y con lo que marcan los
  // contadores.
  await fuera.emulateMedia({ media: 'print' });
  const ejemplo = await fuera.evaluate(() => {
    const f = document.querySelector('main [data-calculadora]');
    let rotulo = '';
    const w = document.createTreeWalker(f.querySelector('figcaption'), NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode());) if (n.parentElement.checkVisibility()) rotulo += n.data;
    return { rotulo: rotulo.trim(), invita: [...f.querySelectorAll('p')].some((p) => /Mueve los votos/.test(p.textContent) && p.checkVisibility()),
             botones: [...f.querySelectorAll('button')].filter((x) => x.checkVisibility()).length,
             cifras: [...f.querySelectorAll('[data-contador]')].filter((o) => o.checkVisibility()).map((o) => o.textContent.trim()) };
  });
  await fuera.emulateMedia({ media: 'screen' });
  ok(ejemplo.rotulo === 'Un ejemplo' && !ejemplo.invita && ejemplo.botones === 0 && ejemplo.cifras.join() === '3,1',
     `  en papel, que no se pulsa, es un ejemplo: «${ejemplo.rotulo}», sin la invitación a mover los votos${ejemplo.invita ? ' (sale)' : ''} ni botones (${ejemplo.botones}), con lo que marcan sus contadores (${ejemplo.cifras.join(' y ')})`);
  await fuera.close();
}

// Lo que se lee, también: los manuales, el manifiesto y la metodología.
console.log('\n— Lo que se lee, como un impreso: las secciones abren con su filete de tinta, y las tablas son libros —');
{
  // Del documento de la página:
  //   - el filete que abre cada sección (el `hr` que la precede o el borde de
  //     su título), con el aire de encima, desde lo que se lee antes (sin la
  //     columna del índice, que va al lado), y el de debajo, hasta el título;
  //   - cada tabla, con sus filetes y sus celdas;
  //   - la entradilla.
  const LEER = conColores(({ rgb, token }) => {
    const px = parseFloat, dos = (n) => Math.round(n * 100) / 100;
    const tam = (v) => { const e = document.createElement('span'); e.style.fontSize = v; document.body.append(e); const r = getComputedStyle(e).fontSize; e.remove(); return r; };
    const t = { tinta: token('--color-texto'), pelo: token('--color-borde'), suave: token('--color-texto-suave'), micro: tam('var(--text-micro)'), entradilla: tam('var(--text-entradilla)') };
    const articulo = document.querySelector('article.manual, article.ensayo');
    const enRejilla = getComputedStyle(articulo).display === 'grid';
    const secciones = [...articulo.querySelectorAll(':scope > h2')].map((h) => {
      const hr = h.previousElementSibling?.tagName === 'HR' ? h.previousElementSibling : null;
      const raya = hr ?? h, st = getComputedStyle(raya), r = raya.getBoundingClientRect();
      let antes = raya.previousElementSibling;
      while (antes && enRejilla && antes.matches('.lateral-manual')) antes = antes.previousElementSibling;
      return { titulo: h.textContent.trim(), conHr: !!hr, raya: `${px(st.borderTopWidth)} px ${st.borderTopStyle} de ${rgb(st.borderTopColor)}`,
               doble: hr ? px(getComputedStyle(h).borderTopWidth) : 0, encima: antes ? dos(r.top - antes.getBoundingClientRect().bottom) : null,
               debajo: dos(hr ? h.getBoundingClientRect().top - r.bottom : px(getComputedStyle(h).paddingTop)) };
    });
    const texto = articulo.querySelector(':scope > p').getBoundingClientRect().left;
    const tablas = [...articulo.querySelectorAll('table')].map((tb) => {
      const st = getComputedStyle(tb), sc = getComputedStyle(tb.querySelector('thead tr'));
      const filas = [...tb.querySelectorAll('tbody tr')].map((tr) => { const x = getComputedStyle(tr);
        return { arriba: px(x.borderTopWidth), abajo: px(x.borderBottomWidth), deArriba: rgb(x.borderTopColor), deAbajo: rgb(x.borderBottomColor) }; });
      const celdas = [...tb.querySelectorAll('th, td')].map((c) => getComputedStyle(c));
      const td = tb.querySelector('tbody td');
      return { fichas: st.display !== 'table',
               abre: `${px(st.borderTopWidth)} px de ${rgb(st.borderTopColor)}`, cierra: `${px(st.borderBottomWidth)} px de ${rgb(st.borderBottomColor)}`,
               cabecera: `${px(sc.borderBottomWidth)} px de ${rgb(sc.borderBottomColor)}`,
               rotulos: [...tb.querySelectorAll('th')].every((th) => { const x = getComputedStyle(th); return x.fontSize === t.micro && rgb(x.color) === t.tinta && x.fontWeight === '600'; }),
               entre: filas.slice(0, -1).map((x, i) => `${x.abajo + filas[i + 1].arriba} px de ${x.abajo ? x.deAbajo : filas[i + 1].deArriba}`),
               fuera: filas[0].arriba + filas.at(-1).abajo,
               sinRejilla: celdas.every((x) => [x.borderTopWidth, x.borderRightWidth, x.borderBottomWidth, x.borderLeftWidth].every((w) => px(w) === 0) && rgb(x.backgroundColor).endsWith(',0')),
               aRas: Math.abs(td.getBoundingClientRect().left + px(getComputedStyle(td).paddingLeft) - texto) < 0.5 };
    });
    const entrada = articulo.querySelector(':scope > h1 + p, :scope > header > h1 + p'), ce = entrada && getComputedStyle(entrada);
    return { t, secciones, tablas, entradilla: ce ? `${ce.fontSize} en ${rgb(ce.color) === t.suave ? 'el gris del texto' : rgb(ce.color)}, ${ce.textAlign}` : null };
  });
  const libro = (x, t) => x.abre === `2 px de ${t.tinta}` && x.cierra === `1 px de ${t.pelo}` && x.entre.every((y) => y === `1 px de ${t.pelo}`) && x.fuera === 0 && x.sinRejilla;
  const enLibro = (x, t) => libro(x, t) && !x.fichas && x.cabecera === `1 px de ${t.tinta}` && x.rotulos && x.aRas;
  const cerca = (a, b) => a !== null && Math.abs(a - b) < 0.5;
  const entradilla = (t) => `${t.entradilla} en el gris del texto, start`;

  const page = await sesion();
  await entrar(page, 'Participante', 'Votación');
  // ── Los manuales: el del Participante, escrito con un `hr` antes de cada
  // sección, y el índice, que no los trae ──
  const vistos = {};
  for (const [clave, conHr] of [['participante', true], ['indice', false]]) {
    await page.goto(URL + '/#/manual/' + clave);
    await page.locator('article.manual h2').first().waitFor(); await quieto(page);
    const m = vistos[clave] = await page.evaluate(LEER);
    const malas = m.secciones.filter((x) => x.conHr !== conHr || x.raya !== `1 px solid de ${m.t.tinta}` || x.doble !== 0 || !cerca(x.encima, 40) || !cerca(x.debajo, 16));
    ok(m.secciones.length >= 5 && malas.length === 0,
       `en el manual ${conHr ? 'del Participante, cada una de sus ' + m.secciones.length + ' secciones abre con la raya del documento' : 'índice, que no trae rayas, cada una de sus ' + m.secciones.length + ' secciones abre con el borde de su título'}: 1 px del color del texto, con 40 px de aire encima y el título 16 px debajo${conHr ? ', que no dibuja otra' : ''}`
       + (malas.length ? ` — ${malas.slice(0, 3).map((x) => `«${x.titulo}»: ${x.raya}, ${x.encima} encima y ${x.debajo} debajo${x.doble ? ', y otra en el título' : ''}`).join('; ')}` : ''));
    ok(m.entradilla === entradilla(m.t),
       `  su primera frase es la entradilla, como la de una pantalla: ${m.entradilla}`);
  }
  const indice = vistos.indice;
  ok(indice.tablas.length === 3 && indice.tablas.every((x) => enLibro(x, indice.t)),
     `  y las ${indice.tablas.length} tablas del índice son libros: las abre un filete de 2 px del color del texto, la cabecera va en letra menuda (${indice.t.micro}) sobre 1 px del mismo, el pelo separa las filas y las cierra, sin rejilla ni fondo, y la primera columna, a ras del texto`
     + (indice.tablas.every((x) => enLibro(x, indice.t)) ? '' : ` — ${indice.tablas.map((x) => `abre ${x.abre}, cabecera ${x.cabecera}, cierra ${x.cierra}, entre ${[...new Set(x.entre)].join('/')}, fuera ${x.fuera}, rejilla ${!x.sinRejilla}, a ras ${x.aRas}`).join('; ')}`));

  // Al lado del texto, el índice no lleva filete: es una columna, como la de
  // los ajustes, y su entrada en curso, como la de aquellos, va hundida y con
  // la raya de 3 px del primario.
  await page.goto(URL + '/#/manual/participante');
  await page.locator('article.manual h2').first().waitFor(); await quieto(page);
  await page.locator('nav.indice-manual [data-seccion]').filter({ hasText: /^\s*5\./ }).first().click(); await desplazamientoAcabado(page);
  await page.mouse.move(1, 1); await transicionesAcabadas(page);
  const lado = await page.evaluate(() => {
    const lateral = document.querySelector('.lateral-manual'), en = lateral.querySelector('.indice-manual button[aria-current]');
    const sonda = document.createElement('button'); sonda.className = 'indice-local'; sonda.setAttribute('aria-current', 'location');
    lateral.parentElement.append(sonda);
    const a = getComputedStyle(en), b = getComputedStyle(sonda);
    const v = { raya: parseFloat(getComputedStyle(lateral).borderTopWidth), en: en.textContent.trim(), propia: [a.boxShadow, a.backgroundColor], ajustes: [b.boxShadow, b.backgroundColor] };
    sonda.remove();
    return v;
  });
  ok(lado.raya === 0 && /^5\./.test(lado.en) && lado.propia.join() === lado.ajustes.join() && /3px 0px 0px 0px inset/.test(lado.propia[0]),
     `  al lado del texto, el índice no lleva filete (${lado.raya} px), y su entrada en curso («${lado.en}») va como la de los índices de los ajustes: ${lado.propia.join(' sobre ')}`);

  // En el teléfono, el buscador y el índice son una sección más: la abre su
  // filete de tinta, con su epígrafe 16 px debajo, tras 40 px de aire. En papel,
  // sin el buscador, que no sale, ese filete no lleva debajo el pelo que en
  // pantalla los separa.
  await alAncho(page, 390, 844);
  const enColumna = () => page.evaluate(conColores(({ rgb, token }) => {
    const lateral = document.querySelector('.lateral-manual'), st = getComputedStyle(lateral), r = lateral.getBoundingClientRect();
    const epigrafe = [...lateral.querySelectorAll('.epigrafe')].find((e) => e.getClientRects().length);
    const indice = getComputedStyle(lateral.querySelector('.indice-manual'));
    return { tinta: token('--color-texto'), raya: `${parseFloat(st.borderTopWidth)} px de ${rgb(st.borderTopColor)}`, aire: parseFloat(st.paddingTop),
             epigrafe: epigrafe ? Math.round(epigrafe.getBoundingClientRect().top - r.top - parseFloat(st.borderTopWidth)) : null, rotulo: epigrafe?.textContent.trim(),
             encima: Math.round(r.top - lateral.previousElementSibling.getBoundingClientRect().bottom), pelo: parseFloat(indice.borderTopWidth) };
  }));
  const movil = await enColumna();
  ok(movil.raya === `1 px de ${movil.tinta}` && movil.aire === 16 && movil.epigrafe === 16 && movil.encima === 40 && movil.pelo === 1,
     `  a 390 px, el buscador y el índice son una sección más: 40 px de aire, ${movil.raya}, y su epígrafe («${movil.rotulo}») 16 px debajo; dentro, el pelo (${movil.pelo} px) separa el índice del buscador`);
  await page.emulateMedia({ media: 'print' });
  const papel = await enColumna();
  await page.emulateMedia({ media: 'screen' });
  ok(papel.raya === `1 px de ${papel.tinta}` && papel.pelo === 0 && papel.rotulo === 'En este manual' && papel.epigrafe === 16,
     `  en papel, sin el buscador, el filete abre el índice, con su epígrafe 16 px debajo y sin el pelo que lo separaba del buscador (${papel.pelo} px)`);

  // En el teléfono, las tablas en fichas guardan los filetes del libro: el
  // grueso abre la primera, el pelo las separa y cierra la última, y ninguna
  // ficha lleva otro.
  await page.goto(URL + '/#/manual/indice');
  await page.locator('article.manual h2').first().waitFor(); await quieto(page);
  const fichas = await page.evaluate(LEER);
  ok(fichas.tablas.length === 3 && fichas.tablas.every((x) => x.fichas && libro(x, fichas.t)),
     `  a 390 px, las ${fichas.tablas.length} tablas del índice van en fichas con los filetes del libro: abre ${fichas.tablas[0]?.abre}, separa y cierra el pelo, y ninguna ficha lleva otro fuera (${fichas.tablas.map((x) => x.fuera).join('/')} px)`);
  await page.close();

  // ── El manifiesto y la metodología: sus secciones, su entradilla y, en la
  // segunda, sus dos tablas, la del suavizado y la de cuánto acierta ──
  const fuera = await sesion();
  for (const [ruta, nombre] of [['/manifiesto', 'el manifiesto'], ['/metodologia', 'la metodología']]) {
    await fuera.goto(URL + '/#' + ruta); await quieto(fuera);
    const me = await fuera.evaluate(LEER);
    ok(me.secciones.length >= 3 && me.secciones.every((x) => !x.conHr && x.raya === `1 px solid de ${me.t.tinta}` && x.encima >= 39.5 && cerca(x.debajo, 16)),
       `en ${nombre}, las ${me.secciones.length} secciones abren igual: 1 px del color del texto, con 40 px de aire encima como poco y el título 16 px debajo`
       + (me.secciones.every((x) => x.raya === `1 px solid de ${me.t.tinta}` && x.encima >= 39.5 && cerca(x.debajo, 16)) ? '' : ` — ${me.secciones.map((x) => `«${x.titulo}»: ${x.raya}, ${x.encima} y ${x.debajo}`).join('; ')}`));
    ok(me.entradilla === entradilla(me.t) && me.entradilla === vistos.participante.entradilla,
       `  su entradilla, del tamaño y el gris de la de los manuales (${me.entradilla})`);
    if (ruta === '/metodologia') {
      ok(me.tablas.length === 2 && me.tablas.every((x) => enLibro(x, me.t)),
         `  y sus dos tablas, la del suavizado y la de cuánto acierta, son libros, como las de los manuales: ${me.tablas.map((x) => `abre ${x.abre}, cabecera ${x.cabecera}, cierra ${x.cierra}`).join('; ')}`
         + (me.tablas.every((x) => enLibro(x, me.t)) ? '' : ` — ${me.tablas.map((x) => `entre ${[...new Set(x.entre)].join('/')}, fuera ${x.fuera}, rejilla ${!x.sinRejilla}, a ras ${x.aRas}`).join('; ')}`));
    }
  }
  await fuera.close();
}

// El perfil y el buzón, también: cada sección del perfil abre con su filete y
// su epígrafe, y dentro el pelo separa las filas sin abrirlas ni cerrarlas,
// como en un Inicio. El derecho al olvido es una sección más, sin caja: lo
// único rojo es su acto. Y los mensajes van en un libro, como las tablas.
console.log('\n— El perfil y el buzón, como impresos: el olvido, una sección más, y los mensajes, un libro —');
{
  // Del perfil: lo que separa las filas de cada grupo de ajustes, y la sección
  // del olvido, con todo lo que lleva rojo dentro (letra, fondo, borde o
  // viñeta). El epígrafe se compara con una sonda de la utilidad.
  const PERFIL = conColores(({ rgb, token }) => {
    const px = parseFloat;
    const t = { tinta: token('--color-texto'), pelo: token('--color-borde'), peligro: token('--color-peligro') };
    const sonda = document.createElement('p'); sonda.className = 'epigrafe'; document.querySelector('main').append(sonda);
    const ep = getComputedStyle(sonda);
    const comoEpigrafe = (h) => { const x = getComputedStyle(h); return ['fontSize', 'fontWeight', 'textTransform', 'letterSpacing', 'color'].every((k) => x[k] === ep[k]); };
    const grupos = ['en-este-dispositivo', 'en-tu-cuenta'].map((id) => {
      const s = document.querySelector(`section[aria-labelledby="${id}"]`);
      const cuerpo = s.querySelector('.filas-separadas') ?? s.querySelector('h2').nextElementSibling;
      const filas = cuerpo.matches('.filas-separadas') ? [...cuerpo.children].filter((f) => f.checkVisibility()) : [cuerpo];
      const st = getComputedStyle(cuerpo), a = getComputedStyle(filas[0]), z = getComputedStyle(filas.at(-1));
      return { id, filas: filas.length, fuera: px(st.borderTopWidth) + px(st.borderBottomWidth),
               debajo: Math.round(cuerpo.getBoundingClientRect().top - cuerpo.previousElementSibling.getBoundingClientRect().bottom),
               aire: px(a.paddingTop) + px(z.paddingBottom), cierra: px(z.borderBottomWidth),
               entre: filas.slice(0, -1).map((f) => { const x = getComputedStyle(f); return `${px(x.borderBottomWidth)} px de ${rgb(x.borderBottomColor)}`; }) };
    });
    const zona = document.querySelector('section[aria-labelledby="derecho-al-olvido"]'), sz = getComputedStyle(zona), h = zona.querySelector('h2');
    const rojo = (c) => rgb(c) === t.peligro;
    const rojos = [zona, ...zona.querySelectorAll('*')].filter((e) => e.checkVisibility()).flatMap((e) => {
      const x = getComputedStyle(e), m = e.tagName === 'LI' ? getComputedStyle(e, '::marker') : null;
      const que = [rojo(x.color) && 'letra', rojo(x.backgroundColor) && 'fondo',
        ['Top', 'Right', 'Bottom', 'Left'].some((l) => px(x[`border${l}Width`]) > 0 && rojo(x[`border${l}Color`])) && 'borde',
        m && rojo(m.color) && 'viñeta'].filter(Boolean);
      return que.length ? [`${e.tagName.toLowerCase()} «${e.textContent.replace(/\s+/g, ' ').trim().slice(0, 30)}» (${que.join(', ')})`] : [];
    });
    const olvido = { zona: zona.hasAttribute('data-zona-de-peligro'), raya: `${px(sz.borderTopWidth)} px de ${rgb(sz.borderTopColor)}`, aire: px(sz.paddingTop),
                     caja: px(sz.borderRightWidth) + px(sz.borderBottomWidth) + px(sz.borderLeftWidth) + px(sz.paddingRight) + px(sz.paddingBottom) + px(sz.paddingLeft),
                     fondo: rgb(sz.backgroundColor), esquinas: sz.borderRadius,
                     titulo: h.textContent.trim(), epigrafe: comoEpigrafe(h) && !h.querySelector('svg'), rojos };
    sonda.remove();
    return { t, grupos, olvido };
  });
  const sinCaja = (o, t) => o.raya === `1 px de ${t.tinta}` && o.aire === 16 && o.caja === 0 && o.fondo.endsWith(',0') && o.esquinas === '0px'
    && o.titulo === 'Derecho al olvido' && o.epigrafe;
  const comoEs = (o) => `${o.raya}, ${o.aire} de aire, ${o.caja} px de lados y relleno, fondo ${o.fondo}, esquinas ${o.esquinas}, título «${o.titulo}»${o.epigrafe ? ' en epígrafe' : ' que no es epígrafe'}`;
  for (const [rol, fase] of [['Participante', 'Votación'], ['Gestor', 'Votación'], ['Propietario', null]]) {
    const page = await sesion();
    await entrar(page, rol, fase);
    await page.goto(URL + '/#/mi-perfil'); await quieto(page);
    await page.mouse.move(1, 1); await transicionesAcabadas(page);
    const { t, grupos, olvido } = await page.evaluate(PERFIL);
    if (rol === 'Participante') {
      const [disp, cuenta] = grupos;
      ok(disp.filas === 4 && disp.fuera === 0 && disp.debajo === 16 && disp.aire === 0 && disp.cierra === 0 && disp.entre.every((x) => x === `1 px de ${t.pelo}`)
         && cuenta.filas === 1 && cuenta.fuera === 0 && cuenta.debajo === 16 && cuenta.aire === 0,
         `en el perfil, el pelo separa las ${disp.filas} filas de «En este dispositivo» sin abrirlas ni cerrarlas: la primera, 16 px bajo su nota y sin aire encima, y la última, sin aire ni raya debajo; y la de «En tu cuenta», 16 px bajo el epígrafe y sin filetes`
         + ` (${grupos.map((g) => `${g.id}: ${g.fuera} px fuera, ${g.debajo} debajo, ${g.aire} de aire, cierra ${g.cierra}, entre ${[...new Set(g.entre)].join('/') || '—'}`).join('; ')})`);
      ok(olvido.zona && sinCaja(olvido, t) && olvido.rojos.length === 1 && /^button «Eliminar mi rastro» \(fondo\)$/.test(olvido.rojos[0]),
         `  el derecho al olvido es una sección más, sin caja: ${comoEs(olvido)}; y lo único rojo es su acto: ${olvido.rojos.join(', ') || 'nada'}`);
    } else {
      ok(olvido.zona === (rol === 'Gestor') && sinCaja(olvido, t) && olvido.rojos.length === 0,
         rol === 'Gestor'
           ? `  con un rol de confianza (Gestor), la misma sección, y sin acto no lleva nada rojo: ${comoEs(olvido)}${olvido.rojos.length ? `; rojo: ${olvido.rojos.join(', ')}` : ''}`
           : `  y la de la Dirección, que no deja rastro, igual y sin nada rojo: ${comoEs(olvido)}${olvido.rojos.length ? `; rojo: ${olvido.rojos.join(', ')}` : ''}`);
    }
    await page.close();
  }

  // Del buzón: lo último de su sección, que es la lista de los mensajes o, sin
  // ninguno que enseñar, el libro con su renglón; a ras de los filtros.
  const BUZON = conColores(({ rgb, token }) => {
    const px = parseFloat;
    const t = { tinta: token('--color-texto'), pelo: token('--color-borde'), suave: token('--color-texto-suave') };
    const buzon = document.querySelector('[data-buzon]'), el = buzon.lastElementChild, st = getComputedStyle(el);
    const linea = el.matches('ul') ? null : el.querySelector('p'), sl = linea && getComputedStyle(linea);
    return { t, lista: el.matches('ul'), vacio: el.hasAttribute('data-buzon-vacio'),
             abre: `${px(st.borderTopWidth)} px de ${rgb(st.borderTopColor)}`, cierra: `${px(st.borderBottomWidth)} px de ${rgb(st.borderBottomColor)}`,
             caja: px(st.borderLeftWidth) + px(st.borderRightWidth) + px(st.paddingLeft) + px(st.paddingRight), fondo: rgb(st.backgroundColor), esquinas: st.borderRadius,
             aRas: Math.abs(el.getBoundingClientRect().left - buzon.querySelector('[role="group"]').getBoundingClientRect().left) < 0.5,
             filas: el.matches('ul') ? [...el.children].map((f) => { const x = getComputedStyle(f);
               return { lados: px(x.paddingLeft) + px(x.paddingRight), arriba: px(x.borderTopWidth), abajo: px(x.borderBottomWidth), de: rgb(x.borderBottomColor) }; }) : [],
             linea: sl && `«${linea.textContent.trim()}», ${sl.fontStyle === 'italic' ? 'en cursiva' : 'en redonda'} y ${rgb(sl.color) === t.suave ? 'gris' : rgb(sl.color)}`,
             enlace: el.querySelector('a')?.textContent.trim() ?? null };
  });
  const enLibro = (x) => x.abre === `2 px de ${x.t.tinta}` && x.cierra === `1 px de ${x.t.pelo}` && x.caja === 0 && x.fondo.endsWith(',0') && x.esquinas === '0px' && x.aRas;
  const comoVa = (x) => `abre ${x.abre}, cierra ${x.cierra}, ${x.caja} px de lados y relleno, fondo ${x.fondo}, esquinas ${x.esquinas}${x.aRas ? ', a ras' : ', no a ras'}`;
  const page = await sesion();
  await entrar(page, 'Participante', 'Votación');
  // Sin el correo sembrado: el buzón, vacío.
  await svc(page, (s) => { s.enCasa(s.casaActiva(), _c => ({ ..._c, correo: [] })); return null; });
  await page.goto(URL + '/#/comunicacion'); await quieto(page);
  const vacio = await page.evaluate(BUZON);
  ok(!vacio.lista && vacio.vacio && enLibro(vacio) && vacio.linea === '«Aún no hay mensajes recibidos.», en cursiva y gris' && vacio.enlace === 'Escribir a los Gestores',
     `el buzón vacío es un libro sin filas, como una tabla vacía: ${comoVa(vacio)}; su renglón, ${vacio.linea}, y el enlace «${vacio.enlace}»`);

  await svc(page, (s) => ['¿La clave de alta vale también para mi hermana?', 'Ya está, gracias.', 'Perdón por la insistencia.']
    .every((texto) => s.enviar('María González', texto, 'gestores') === 'ok'));
  await page.getByRole('button', { name: /^Enviados/ }).click();
  await page.locator('#buscar-mensajes-resultado').filter({ hasText: 'Se ven 3 de 3 mensajes enviados.' }).waitFor(); await quieto(page);
  const lleno = await page.evaluate(BUZON);
  const filasBien = lleno.filas.length === 3 && lleno.filas.every((f, i) => f.lados === 0 && f.arriba === 0 && (i === 2 ? f.abajo === 0 : f.abajo === 1 && f.de === lleno.t.pelo));
  ok(lleno.lista && enLibro(lleno) && filasBien,
     `  los mensajes, en su libro: ${comoVa(lleno)}; el pelo separa los ${lleno.filas.length} y la última no dibuja otro, y el texto, sin relleno a los lados, va a ras del de la página`
     + (filasBien ? '' : ` — filas: ${lleno.filas.map((f) => `${f.lados} de lados, ${f.arriba}/${f.abajo} px`).join('; ')}`));

  await page.locator('#buscar-mensajes').fill('inexistente');
  await page.getByText('«inexistente» no sale en los mensajes enviados.', { exact: true }).waitFor(); await quieto(page);
  const nada = await page.evaluate(BUZON);
  ok(!nada.lista && !nada.vacio && enLibro(nada) && nada.linea === '««inexistente» no sale en los mensajes enviados.», en cursiva y gris' && nada.enlace === null,
     `  y sin coincidencias, el mismo libro, con su renglón (${nada.linea}) y sin el enlace del buzón vacío: ${comoVa(nada)}`);
  await page.close();
}

// Y lo que no es aviso ni acto pendiente va sin caja: la fórmula del precio y
// los totales del servicio, el recuento y el ámbito congelado de la
// configuración, el filtro de la muestra plegada y, en las salas, la tarjeta
// que pide activar la cuenta, que es la puerta de la sala y va como su cartel.
console.log('\n— Sin caja: cifras, recuentos, filtros y la puerta de una sala —');
{
  // De cada elemento, su caja, su sitio y su letra. Sin caja: sin fondo, lados,
  // esquinas ni relleno a los lados.
  const cajas = (donde) => donde.evaluateAll(conColores(({ rgb }, es) => es.map((e) => {
    const s = getComputedStyle(e), px = parseFloat, r = e.getBoundingClientRect();
    return { fondo: rgb(s.backgroundColor), esquinas: s.borderRadius, lados: px(s.borderLeftWidth) + px(s.borderRightWidth),
             relleno: px(s.paddingLeft) + px(s.paddingRight), aire: px(s.paddingTop), arriba: `${px(s.borderTopWidth)} px de ${rgb(s.borderTopColor)}`,
             abajo: `${px(s.borderBottomWidth)} px de ${rgb(s.borderBottomColor)}`, x: Math.round(r.left), y: Math.round(r.top),
             letra: `${s.fontFamily.split(',')[0].replace(/["']/g, '')} a ${s.fontSize}, en ${rgb(s.color)}` };
  })));
  const cajaDe = async (donde) => (await cajas(donde))[0];
  const sinCaja = (c) => !!c && c.fondo.endsWith(',0') && c.esquinas === '0px' && c.lados === 0 && c.relleno === 0;
  const comoEs = (c) => c ? `fondo ${c.fondo}, esquinas ${c.esquinas}, ${c.lados} px de lados y ${c.relleno} de relleno, arriba ${c.arriba}, abajo ${c.abajo}` : 'no está';

  // ── El servicio: la fórmula entre dos filetes de pelo, sus términos sin
  // caja (en una columna, filas que el pelo separa) y los totales como las
  // cifras del Inicio de la Dirección ──
  const page = await sesion();
  await entrar(page, 'Propietario');
  const PELO = `1 px de ${await page.evaluate(conColores(({ token }) => token('--color-borde')))}`, sinRaya = (raya) => raya.startsWith('0 px');
  const cifras = async () => [(await cajaDe(page.locator('[data-cifra="facturado"]')))?.letra, (await cajaDe(page.locator('[data-cifra="en-curso"]')))?.letra];
  await page.goto(URL + '/#/panel-propietario'); await quieto(page);
  const enElInicio = await cifras();
  await page.goto(URL + '/#/servicio'); await quieto(page);
  await page.mouse.move(1, 1); await transicionesAcabadas(page);
  const figura = await cajaDe(page.locator('[data-figura-del-precio]')), rejilla = await cajaDe(page.locator('[data-terminos]'));
  const terminos = await cajas(page.locator('[data-terminos] > *'));
  ok(sinCaja(figura) && figura.arriba === PELO && figura.abajo === PELO && sinCaja(rejilla)
     && terminos.length === 4 && terminos.every((c) => c.fondo.endsWith(',0') && c.lados === 0 && c.esquinas === '0px') && new Set(terminos.map((c) => c.y)).size === 1,
     `en el servicio, la fórmula del precio va entre dos filetes de pelo y sin caja (${comoEs(figura)}), y sus ${terminos.length} términos, en fila y sin caja ni celdas: ${comoEs(rejilla)}`);
  const totales = await cajas(page.locator('[data-totales], [data-totales] > *')), enElServicio = await cifras();
  ok(totales.length === 3 && totales.every(sinCaja) && enElServicio.join() === enElInicio.join() && enElInicio[0] !== enElInicio[1],
     `  y los totales, sin caja y como en el Inicio de la Dirección: lo facturado, ${enElServicio[0]}, y lo que está en curso, ${enElServicio[1]}`);
  await alAncho(page, 320, 900);
  const filas = await cajas(page.locator('[data-terminos] > *'));
  ok(filas.length === 4 && new Set(filas.map((c) => c.x)).size === 1 && filas.slice(0, -1).every((c) => c.abajo === PELO)
     && sinRaya(filas.at(-1).abajo) && sinRaya(filas[0].arriba) && filas[0].aire === 0,
     `  a 320 px, los términos van en una columna de filas que el pelo separa (${[...new Set(filas.slice(0, -1).map((c) => c.abajo))].join('/')}), sin raya sobre la primera ni bajo la última`);
  await page.close();

  // ── La configuración: el recuento del ámbito, bajo su raya de pelo; y,
  // congelado, el ámbito en su renglón con candado ──
  const conf = await sesion();
  await entrar(conf, 'Anfitrión', 'Registro');
  await conf.goto(URL + '/#/espacio'); await quieto(conf);
  const recuento = await cajaDe(conf.locator('[data-recuento]'));
  ok(sinCaja(recuento) && recuento.arriba === PELO && sinRaya(recuento.abajo) && recuento.aire === 20,
     `en la configuración, el recuento del ámbito va bajo su raya de pelo, como la suma de una cuenta, y sin caja (${comoEs(recuento)}, ${recuento?.aire} px de aire)`);
  await conf.close();
  const fija = await sesion();
  await entrar(fija, 'Anfitrión', 'Votación');
  await fija.goto(URL + '/#/espacio'); await quieto(fija);
  const ambito = fija.locator('[data-ambito-congelado]').first(), congelado = await cajaDe(ambito.locator('xpath=../..'));
  const candado = await ambito.evaluate((p) => {
    const icono = p.parentElement.parentElement.querySelector(':scope > svg, :scope > app-icono svg');
    return !!icono && icono.getBoundingClientRect().right <= p.getBoundingClientRect().left;
  });
  ok(sinCaja(congelado) && candado,
     `  y congelado, el ámbito («${(await ambito.innerText()).trim()}») va en su renglón, con el candado delante y sin caja: ${comoEs(congelado)}`);
  await fija.close();

  // ── La muestra plegada: el filtro puesto, como en el documento, un renglón
  // sin caja sobre el libro ──
  const muestra = await sesion();
  await entrar(muestra, 'Participante', 'Registro');
  await cotejarLaSesion(muestra);
  await muestra.goto(URL + '/#/auditoria#comparaciones'); await quieto(muestra);
  await muestra.locator('app-muestra summary').click(); await asentado(muestra, 300);
  await muestra.locator('app-muestra app-tabla-comparaciones button').first().click(); await asentado(muestra, 300);
  const filtro = await cajaDe(muestra.locator('app-muestra button', { hasText: 'Ver el libro entero' }).first().locator('xpath=..'));
  ok(sinCaja(filtro) && sinRaya(filtro.arriba) && sinRaya(filtro.abajo),
     `en la muestra plegada, el filtro puesto es un renglón sin caja, como el del documento: ${comoEs(filtro)}`);
  await muestra.close();

  // ── En las salas, la tarjeta que pide activar la cuenta es su puerta: va
  // como el cartel, sin caja ni ámbar, con el sello neutro junto al título ──
  const sala = await sesion();
  await entrar(sala, 'Participante', 'Votación');
  await sala.goto(URL + '/#/votar'); await quieto(sala);
  const suCaja = await cajaDe(sala.locator('app-activar-cuenta section'));
  const puerta = suCaja && await sala.evaluate(conColores(({ rgb, token }) => {
    const seccion = document.querySelector('app-activar-cuenta section');
    const sello = seccion.querySelector('[data-sello]'), h = seccion.querySelector('h2'), p = h && seccion.querySelector('h2 ~ div p, div > p');
    const ss = sello && getComputedStyle(sello), sh = getComputedStyle(h), rs = sello?.getBoundingClientRect(), rh = h.getBoundingClientRect();
    const ambar = [token('--color-aviso'), token('--color-aviso-fondo'), token('--color-aviso-borde')];
    const enAmbar = [seccion, ...seccion.querySelectorAll('*')].filter((e) => { const x = getComputedStyle(e);
      return [x.color, x.backgroundColor, x.borderTopColor].some((c) => ambar.includes(rgb(c))) && e.checkVisibility(); }).map((e) => e.tagName.toLowerCase());
    const sonda = (prop, v) => { const e = document.createElement('span'); e.style[prop] = v; document.body.append(e); const r = getComputedStyle(e)[prop]; e.remove(); return r; };
    return { titulo: h.textContent.trim(),
             sello: ss && `${rs.width}×${rs.height}, esquinas ${ss.borderRadius === sonda('borderRadius', 'var(--radius-control)') ? 'de control' : ss.borderRadius}, ${rgb(ss.backgroundColor) === token('--color-superficie-hundida') ? 'hundido' : rgb(ss.backgroundColor)}, en ${rgb(ss.color) === token('--color-texto') ? 'tinta' : rgb(ss.color)}`,
             alLado: !!rs && rh.left >= rs.right && rh.top < rs.bottom, letra: sh.fontSize === sonda('fontSize', 'var(--text-titulo-3)') && rgb(sh.color) === token('--color-texto'),
             frase: p && rgb(getComputedStyle(p).color) === token('--color-texto-suave'), enAmbar };
  }));
  ok(!!puerta && sinCaja(suCaja) && puerta.titulo === 'Activa tu cuenta' && puerta.sello === '40×40, esquinas de control, hundido, en tinta' && puerta.alLado && puerta.letra && puerta.frase && puerta.enAmbar.length === 0,
     `en la sala de votación, sin la cuenta activada, la puerta va como el cartel de una sala cerrada: sin caja (${comoEs(suCaja)}), el sello (${puerta?.sello}) junto a «${puerta?.titulo}», en la letra del cartel, la frase en gris y nada en ámbar${puerta?.enAmbar.length ? ` (lo está: ${puerta.enAmbar.join(', ')})` : ''}`);
  await sala.close();
}

console.log('\n— Las hojas que se posan sobre la página: la misma cabecera, la misma aspa y, al pie, el acto primero —');
{
  // Una hoja (el redactor, la lista de atajos, la tarjeta del acceso) y su
  // aspa:
  //   - cómo es;
  //   - cuánto queda su icono del borde del texto;
  //   - cuánto se aparta su centro del centro del primer renglón de lo que
  //     lleva al lado (el canal, el título o la marca);
  //   - las rayas de lado a lado por encima de `hasta`, que serían una franja
  //     de cabecera.
  const HOJA = conColores(({ rgb, token }, [sel, junto, hasta]) => {
    const hoja = document.querySelector(sel);
    const aspa = hoja?.querySelector('.aspa'), icono = aspa?.querySelector('svg'), vecino = hoja?.querySelector(junto);
    if (!aspa || !icono || !vecino) return null;
    const s = getComputedStyle(hoja), sa = getComputedStyle(aspa);
    const r = hoja.getBoundingClientRect(), ra = aspa.getBoundingClientRect(), ri = icono.getBoundingClientRect();
    const izquierda = r.left + parseFloat(s.borderLeftWidth) + parseFloat(s.paddingLeft), derecha = r.right - parseFloat(s.borderRightWidth) - parseFloat(s.paddingRight);
    const rango = document.createRange(); rango.selectNodeContents(vecino);
    const primero = [...rango.getClientRects()].find((q) => q.width > 0);
    const tope = hoja.querySelector(hasta).getBoundingClientRect().top;
    const rayas = [...hoja.querySelectorAll('*')].filter((e) => {
      const q = e.getBoundingClientRect(), x = getComputedStyle(e);
      return q.bottom <= tope + 0.5 && q.width >= 0.9 * (derecha - izquierda) && (parseFloat(x.borderTopWidth) > 0 || parseFloat(x.borderBottomWidth) > 0);
    }).map((e) => e.tagName.toLowerCase());
    const fondo = rgb(sa.backgroundColor);
    return { aspa: `${Math.round(ra.width)}×${Math.round(ra.height)}, ${fondo.endsWith(',0') ? 'sin fondo' : fondo}, en ${rgb(sa.color) === token('--color-texto') ? 'tinta' : rgb(sa.color)}, con un icono de ${Math.round(ri.width)} px`,
             nombre: aspa.getAttribute('aria-label'), aRas: Math.round((derecha - ri.right) * 10) / 10,
             centrada: Math.round(((ra.top + ra.height / 2) - (primero.top + primero.height / 2)) * 10) / 10,
             primerRenglon: ra.top < primero.bottom && ra.bottom > primero.top, rayas };
  });
  const hojaDe = (pagina, ...donde) => pagina.evaluate(HOJA, donde);
  const dice = (h) => h ? `aspa de ${h.aspa}, su icono a ${h.aRas} px del borde del texto y su centro a ${h.centrada} px del centro del primer renglón${h.rayas.length ? `; rayas: ${h.rayas.join(', ')}` : ''}` : 'no está';
  const buena = (h) => !!h && h.aspa === '36×36, sin fondo, en tinta, con un icono de 20 px' && Math.abs(h.aRas) <= 0.5 && Math.abs(h.centrada) <= 2 && h.primerRenglon && h.rayas.length === 0;

  // ── El redactor: el canal y el aspa en el primer renglón; el título debajo,
  // a todo el ancho; y al pie, «Enviar» primero ──
  const page = await sesion();
  await entrar(page, 'Participante', 'Votación');
  await page.goto(URL + '/#/comunicacion#gestores'); await quieto(page);
  await page.getByRole('button', { name: /^Escribir a / }).first().click();
  await page.getByRole('textbox', { name: 'Texto del mensaje' }).waitFor();
  await page.mouse.move(1, 1); await asentado(page, 300); await transicionesAcabadas(page);
  const redactor = await hojaDe(page, 'dialog[open] .dialogo-tarjeta', '[data-canal]', 'textarea');
  const cabecera = await page.evaluate(() => {
    const hoja = document.querySelector('dialog[open] .dialogo-tarjeta'), s = getComputedStyle(hoja);
    const ancho = hoja.getBoundingClientRect().width - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) - parseFloat(s.borderLeftWidth) - parseFloat(s.borderRightWidth);
    const h3 = hoja.querySelector('h3'), canal = hoja.querySelector('[data-canal]');
    const campo = hoja.querySelector('textarea').getBoundingClientRect();
    const botones = [...hoja.querySelectorAll('button')].filter((e) => ['Enviar', 'Cancelar'].includes(e.textContent.trim())).map((e) => ({ nombre: e.textContent.trim(), izquierda: e.getBoundingClientRect().left }));
    return { debajo: h3.getBoundingClientRect().top >= canal.getBoundingClientRect().bottom, entero: Math.abs(h3.getBoundingClientRect().width - ancho) <= 1,
             orden: botones.map((e) => e.nombre).join(' y '), aRas: Math.abs(botones[0].izquierda - campo.left) < 1, despues: botones.length === 2 && botones[1].izquierda > botones[0].izquierda };
  });
  ok(buena(redactor) && redactor.nombre === 'Cerrar' && cabecera.debajo && cabecera.entero,
     `el redactor: en el primer renglón, el canal y el aspa (${dice(redactor)}); debajo, el título, a todo el ancho; sin franja ni raya bajo la cabecera`);
  ok(cabecera.orden === 'Enviar y Cancelar' && cabecera.aRas && cabecera.despues,
     `  y al pie, como en toda la aplicación, el acto primero y a ras del campo, y su alternativa después: ${cabecera.orden}`);
  await page.keyboard.press('Escape'); await asentado(page, 300);

  // ── La lista de atajos: el título y el aspa en el primer renglón, sin pie,
  // y al abrirse, el foco en el título ──
  await page.goto(URL + '/#/metodologia'); await quieto(page);
  await page.locator('footer [data-ver-atajos]').click(); await asentado(page, 300);
  await page.mouse.move(1, 1); await transicionesAcabadas(page);
  const atajos = await hojaDe(page, 'dialog[data-atajos] .dialogo-tarjeta', '#titulo-atajos', 'dl');
  const lista = await page.evaluate(() => ({
    botones: [...document.querySelectorAll('dialog[data-atajos] button')].map((e) => e.getAttribute('aria-label') || e.textContent.trim()),
    foco: document.activeElement?.id
  }));
  ok(buena(atajos) && atajos.nombre === 'Cerrar' && lista.botones.join(' y ') === 'Cerrar y Atajos de una tecla' && lista.foco === 'titulo-atajos',
     `la lista de atajos: en el primer renglón, el título y el aspa (${dice(atajos)}); sin pie, que no tiene acto (sus botones: ${lista.botones.join(' y ')}); y al abrirse, el foco en el título (${lista.foco})`);
  await page.close();

  // ── La tarjeta del acceso, que es otra hoja: la misma aspa, junto a la
  // marca ──
  const acceso = await sesion();
  const tarjeta = await hojaDe(acceso, 'main', 'main > div:first-child > p', 'h1');
  ok(buena(tarjeta) && tarjeta.nombre === 'Volver a la portada' && tarjeta.aspa === redactor?.aspa && tarjeta.aspa === atajos?.aspa,
     `y la tarjeta del acceso lleva la misma aspa, junto a la marca: ${dice(tarjeta)}`);
  await acceso.close();
}

console.log('\n— Los botones de un solo signo, cuadrados; y el rótulo que parte renglón, con el aire de uno —');
{
  // Los botones (`.boton`) a la vista cuyo rótulo visible es un signo o
  // ninguno, y su caja. Con el relleno de un botón con rótulo, irían de 40 a
  // 46 px de ancho por 36 de alto.
  const SIGNOS = () => [...document.querySelectorAll('.boton')]
    .filter((e) => e.checkVisibility() && [...e.innerText.trim()].length <= 1)
    .map((e) => { const r = e.getBoundingClientRect(); return { nombre: e.getAttribute('aria-label') || e.innerText.trim(), ancho: r.width, alto: r.height }; });
  const CLASES = [['la cruz que desiste', /^Cancelar$/], ['el visto del vínculo', /^Cotejar vínculo$/], ['la cruz del buscador', /^Limpiar búsqueda$/],
                  ['el sobre del directorio', /^Escribir a /], ['el − y el + de la calculadora', /^Un voto (menos|más) /], ['el aspa del acceso', /^Volver a la portada$/]];
  const vistas = new Set(), torcidos = [];
  let botones = 0, estados = 0;
  const mirar = async (page, donde) => {
    for (const ancho of [1400, 390]) {
      await alAncho(page, ancho, 900);
      estados++;
      for (const h of await page.evaluate(SIGNOS)) {
        botones++;
        const clase = CLASES.find(([, re]) => re.test(h.nombre));
        if (clase) vistas.add(clase[0]);
        if (Math.abs(h.ancho - h.alto) > 0.5) torcidos.push(`«${h.nombre}», ${donde}, a ${ancho} px: ${Math.round(h.ancho)}×${Math.round(h.alto)}`);
      }
    }
  };
  // El botón que desiste de renovar la clave de alta: a su ancho va en un
  // renglón y, apretado, se parte en dos. Partido, guarda arriba y abajo el
  // aire que tiene en uno, en vez de tocar los bordes de su caja.
  const AIRE = (e, ancho) => {
    e.style.maxWidth = ancho;
    const r = e.getBoundingClientRect();
    const rango = document.createRange(); rango.selectNodeContents(e);
    const q = [...rango.getClientRects()].filter((t) => t.width > 0);
    e.style.maxWidth = '';
    return { renglones: new Set(q.map((t) => Math.round(t.top))).size,
             arriba: Math.round((Math.min(...q.map((t) => t.top)) - r.top) * 10) / 10, abajo: Math.round((r.bottom - Math.max(...q.map((t) => t.bottom))) * 10) / 10 };
  };
  // El acceso, con su aspa; la cola de cotejo, buscando, con el vínculo a medio
  // corregir y pidiendo el motivo de declinar.
  const cola = await nuevaSesion();
  await mirar(cola, 'en el acceso');
  await entrar(cola, 'Gestor', 'Verificación');
  await cola.goto(URL + '/#/verificacion'); await quieto(cola);
  await cola.locator('#buscar-cola').fill('a'); await asentado(cola, 300);
  await mirar(cola, 'en la cola, buscando');
  await cola.getByRole('button', { name: 'Limpiar búsqueda' }).click(); await asentado(cola, 300);
  for (const [que, abrir] of [['corrigiendo un vínculo', /^(Cotejar|Corregir) el vínculo de /],  ['al declinar', /^Declinar el alta de /]]) {
    await cola.getByRole('button', { name: abrir }).first().click(); await asentado(cola, 300);
    await mirar(cola, `en la cola, ${que}`);
    await cola.locator('main button[aria-label="Cancelar"]').click(); await asentado(cola, 300);
  }
  await cola.close();
  // La clave de alta, al pedir renovarla.
  const casa = await ir('Anfitrión', 'Registro', '/#/espacio');
  await casa.locator('[data-renovar]').click(); await asentado(casa, 300);
  const desiste = casa.locator('[data-renovar-si] + button');
  const uno = await desiste.evaluate(AIRE, ''), dos = await desiste.evaluate(AIRE, '7rem');
  await casa.close();
  // El directorio, donde en el teléfono el sobre va sin su rótulo, y la
  // calculadora de la metodología.
  const buzon = await ir('Participante', 'Votación', '/#/comunicacion#participantes');
  await mirar(buzon, 'en el directorio');
  await buzon.goto(URL + '/#/metodologia'); await quieto(buzon);
  await mirar(buzon, 'en la calculadora');
  await buzon.close();
  const faltan = CLASES.filter(([n]) => !vistas.has(n)).map(([n]) => n);
  ok(torcidos.length === 0 && faltan.length === 0,
     `en ${estados} estados, a 1400 y a 390 px, los ${botones} botones de un solo signo son cuadrados: ${[...vistas].join(', ')}`
     + `${torcidos.length ? `; no lo son ${torcidos.length}: ${torcidos.slice(0, 6).join('; ')}` : ''}${faltan.length ? `; no se vio ${faltan.join(', ')}` : ''}`);
  ok(uno.renglones === 1 && dos.renglones === 2 && Math.abs(uno.arriba - dos.arriba) <= 0.5 && Math.abs(uno.abajo - dos.abajo) <= 0.5,
     `«No, dejarla como está», en ${uno.renglones} renglón a su ancho y en ${dos.renglones} apretado, guarda el mismo aire arriba (${uno.arriba} y ${dos.arriba} px) y abajo (${uno.abajo} y ${dos.abajo} px)`);
}

console.log('\n— Las preguntas que confirman: en el tono del aviso, su primera frase en seminegra y, debajo, el acto y su alternativa, con borde, de 36 px y cada uno de su ancho —');
{
  // Una pregunta (`fondo`) y sus dos botones, por su nombre:
  //   - su tono, comparado con sondas puestas a su lado (la de la DEMO va en la
  //     tinta);
  //   - el peso de su primera frase;
  //   - la forma, el alto y el ancho de cada botón;
  //   - si van debajo de todo lo que dice, el primero a ras de su texto.
  const PREGUNTA = conColores(({ rgb }, [fondoSel, nombres]) => {
    const fondo = document.querySelector(fondoSel);
    if (!fondo) return null;
    const sonda = (clase) => {
      const testigo = document.createElement('span'); testigo.className = clase; fondo.parentElement.append(testigo);
      const c = getComputedStyle(testigo), r = { fondo: rgb(c.backgroundColor), letra: rgb(c.color) };
      testigo.remove();
      return r;
    };
    const aviso = sonda('recuadro-aviso'), primario = sonda('boton-primario'), peligro = sonda('boton-peligro');
    const botones = nombres.map((n) => [...fondo.querySelectorAll('button')].find((e) => e.textContent.trim() === n));
    if (botones.some((e) => !e)) return { faltan: nombres.filter((_, i) => !botones[i]).join(' y ') };
    const textos = [];
    const w = document.createTreeWalker(fondo, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode());) {
      if (!n.textContent.trim() || n.parentElement.closest('button, select')) continue;
      const r = document.createRange(); r.selectNodeContents(n);
      const q = [...r.getClientRects()].filter((x) => x.width > 0);
      if (q.length) textos.push({ n, q });
    }
    const primera = textos[0].n.parentElement;
    const forma = (e) => {
      const s = getComputedStyle(e), r = e.getBoundingClientRect();
      const antes = e.style.width; e.style.width = 'max-content';
      const suyo = e.getBoundingClientRect().width;
      e.style.width = antes;
      const relleno = rgb(s.backgroundColor);
      const borde = parseFloat(s.borderTopWidth) > 0 && !rgb(s.borderTopColor).endsWith(',0');
      return { forma: relleno === primario.fondo ? 'macizo' : relleno === peligro.fondo ? 'rojo' : borde ? 'con borde' : 'sin borde',
               alto: Math.round(r.height), suyo: Math.abs(r.width - suyo) <= 1, izquierda: r.left, arriba: r.top };
    };
    const [acto, otra] = botones.map(forma);
    const rects = textos.flatMap((t) => t.q);
    return { tono: rgb(getComputedStyle(fondo).backgroundColor) === aviso.fondo && rgb(getComputedStyle(primera).color) === aviso.letra,
             peso: Number(getComputedStyle(primera).fontWeight), primera: textos[0].n.textContent.trim(), acto, otra,
             debajo: Math.min(acto.arriba, otra.arriba) >= Math.max(...rects.map((x) => x.bottom)) - 0.5,
             aRas: Math.abs(acto.izquierda - Math.min(...rects.map((x) => x.left))) <= 1,
             despues: otra.izquierda > acto.izquierda || otra.arriba > acto.arriba };
  });
  const boton = (b) => `${b.forma}, de ${b.alto} px${b.suyo ? ' y de su ancho' : ', estirado'}`;
  const cuenta = (p, nombres) => !p ? 'no está' : p.faltan ? `le faltan ${p.faltan}`
    : `${p.tono ? 'en el tono del aviso' : 'fuera del tono del aviso'}, «${p.primera}» de peso ${p.peso}; «${nombres[0]}», ${boton(p.acto)}, y «${nombres[1]}», ${boton(p.otra)}; ${p.debajo ? 'debajo de lo que dice' : 'junto a lo que dice'}${p.aRas ? ', a ras de su texto' : ''}`;
  const buena = (p, acto) => !!p && !p.faltan && p.tono && p.peso >= 600 && p.acto.forma === acto && p.otra.forma === 'con borde'
    && p.acto.alto === 36 && p.otra.alto === 36 && p.acto.suyo && p.otra.suyo && p.debajo && p.aRas && p.despues;
  const casos = [
    ['el marco del servicio que deja comicios fuera', 'Propietario', null, '/servicio', async (p) => {
      await p.locator('#votos-minimo').fill('25'); await asentado(p, 300);
      await p.getByRole('button', { name: /^Guardar el marco del servicio$/i }).click();
    }, '[data-por-confirmar]', ['Sí, guardarlo', 'No, seguir editándolo'], 'macizo'],
    ['nombrar Gestor a alguien', 'Anfitrión', 'Votación', '/permisos', async (p) => {
      await p.locator('tbody tr:has(select)').filter({ hasText: 'Ana Martínez' }).first().locator('select').selectOption('Gestor');
    }, 'tr:has(#pregunta-de-permisos)', ['Sí, nombrar Gestor', 'No, dejarlo como está'], 'macizo'],
    ['emitir un código personal', 'Gestor', 'Verificación', '/verificacion', async (p) => {
      await p.getByRole('button', { name: /^Emitir código para / }).first().click();
    }, 'tr:has(#pregunta-del-codigo)', ['Sí, emitir el código', 'No, dejar el alta en la cola'], 'macizo'],
    ['renovar la clave de alta', 'Anfitrión', 'Registro', '/espacio', async (p) => {
      await p.locator('[data-renovar]').click();
    }, '[data-confirmar-renovacion]', ['Sí, renovarla', 'No, dejarla como está'], 'macizo'],
    ['reiniciar la DEMO', null, null, '/login', async (p) => {
      await p.getByRole('button', { name: 'Reiniciar la DEMO con los datos de partida' }).click();
    }, '[data-confirmar-reinicio]', ['Sí, reiniciar', 'No, dejarla como está'], 'rojo']
  ];
  for (const [que, rol, fase, ruta, abrir, fondo, nombres, acto] of casos) {
    const page = await nuevaSesion({ viewport: { width: 1500, height: 900 } });
    if (rol) await entrar(page, rol, fase);
    await page.goto(URL + '/#' + ruta); await quieto(page);
    await abrir(page); await asentado(page, 500);
    for (const ancho of [1500, 390]) {
      await alAncho(page, ancho, 900);
      await page.mouse.move(1, 1); await transicionesAcabadas(page);
      const p = await page.evaluate(PREGUNTA, [fondo, nombres]);
      ok(buena(p, acto), `${que}, a ${ancho} px: ${cuenta(p, nombres)}`);
    }
    await page.close();
  }

  // Tras la barra que confirma el olvido, el botón que desiste, igual: con
  // borde, de 36 px y de su ancho, debajo de la barra y a ras de ella.
  const page = await ir('Participante', 'Votación', null, { viewport: { width: 1500, height: 900 } });
  await activarCuenta(page);
  await page.goto(URL + '/#/mi-perfil'); await quieto(page);
  await page.locator('[data-olvidar]').click(); await asentado(page, 500);
  for (const ancho of [1500, 390]) {
    await alAncho(page, ancho, 900);
    await page.mouse.move(1, 1); await transicionesAcabadas(page);
    const o = await page.evaluate(conColores(({ rgb }) => {
      const caja = document.querySelector('[data-olvido]'), barra = caja?.querySelector('app-deslizador');
      const e = [...(caja?.querySelectorAll('button') ?? [])].find((x) => x.textContent.trim() === 'No, conservar mi cuenta');
      if (!barra || !e) return null;
      const s = getComputedStyle(e), r = e.getBoundingClientRect(), rb = barra.getBoundingClientRect();
      const antes = e.style.width; e.style.width = 'max-content';
      const suyo = e.getBoundingClientRect().width;
      e.style.width = antes;
      return { conBorde: parseFloat(s.borderTopWidth) > 0 && !rgb(s.borderTopColor).endsWith(',0'), alto: Math.round(r.height), suyo: Math.abs(r.width - suyo) <= 1,
               debajo: r.top >= rb.bottom - 0.5, aRas: Math.abs(r.left - rb.left) <= 1 };
    }));
    ok(!!o && o.conBorde && o.alto === 36 && o.suyo && o.debajo && o.aRas,
       `y tras la barra que confirma el olvido, a ${ancho} px, «No, conservar mi cuenta» ${o ? `${o.conBorde ? 'con borde' : 'sin borde'}, de ${o.alto} px${o.suyo ? ' y de su ancho' : ', estirado'}, ${o.debajo ? 'debajo de la barra' : 'junto a la barra'}${o.aRas ? ' y a ras de ella' : ''}` : 'no está'}`);
  }
  await page.close();
}

await fin();
