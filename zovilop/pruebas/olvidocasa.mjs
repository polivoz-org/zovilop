// En una casa con varios comicios, el derecho al olvido borra a quien se va,
// solo en esa casa, y no mueve a nadie más. Si quedara su nombre, no habría
// olvido, y si se corrieran los números del censo, cada voto sería de otro.
//
// Comprueba que:
//   - el hueco queda en el censo congelado de su comicio, y en ningún otro;
//   - los documentos publicados conservan números y huellas;
//   - la fila anulada no se reconstruye por su par ni se confunde con otra
//     baja (su sentido sí se deduce rehaciendo el sorteo: lo ataca `rehacer`);
//   - su cuenta en otra casa sigue.
import { URL, svc, svcCon, comp, entrar, abrirNavegador, quieto, asentado, hasta, pausaEntreToques, activarCuenta, volverAEntrar, leerCSV, hastaQueElServicio, huellaHex, parDeCampos, descripcionDe, descargar, CLAVES } from './comun.mjs';
import { NOMBRE_TACHADO_EN_EL_LIBRO, contarVotos, perteneceAlAmbito } from '../src/services/reglas.ts';
import { huellaDeLasHojas, leerLista } from '../src/components/transparencia/lista-publicada.ts';
const { ok, nuevaSesion, ir, fin } = await abrirNavegador({ width: 1400, height: 1000 });

// El cierre de sesión confirma el olvido, no solo un repintado.
const olvidoHecho = async (p) =>
  ok(await hastaQueElServicio(p, (s) => s.miNombre() === '', undefined, 20_000), 'el olvido cierra la sesión');

const page = await nuevaSesion();

console.log('\n— El ámbito decide por el vínculo de quien tiene cuenta —');
{
  // La fila que deja un olvido ya no entra por ningún ámbito: sigue en los
  // censos que la tenían al congelarse, que la citan por su número (abajo, por
  // el camino real).
  // El ámbito de dentro: sin sesión, el servicio no lo sirve.
  const ambitos = await svc(page, (s) => ({ asamblea: s.comicio('1').ambito, comision: s.comicio('5').ambito }));
  const viva = { id: 10, nombre: 'Alguien', vinculo: 'General' };
  ok(perteneceAlAmbito(viva, ambitos.asamblea) === true, '«General» entra en la asamblea, que es de toda la casa');
  ok(perteneceAlAmbito(viva, ambitos.comision) === false, 'y no en la comisión: no está en su ámbito');
}

console.log('\n— Por el camino real: se va alguien de la asamblea —');
await entrar(page, 'Participante', 'Votación');

const foto = () => svc(page, (s) => ({
  asamblea: s.censoDelComicio('1').map(p => p.nombre),
  comision: s.censoDelComicio('5').map(p => p.nombre),
  huecos: s.censoDeLaCasaDe(s.casaActiva()).filter(u => u.nombre === 'Identidad olvidada')
    .map(u => ['1', '5'].filter(id => s.comicio(id).congelacion?.censo.some(f => f.fila === u.id)))
}));
// El censo descargable, que en Votación ya está publicado.
const censo = () => svc(page, (s) => {
  const { csv, publicada, huella, alterado } = s.sellado('participantes');
  return { csv, huella: publicada, actual: huella, alterado };
});
const censoAntes = await censo();

const antes = await foto();
ok(antes.asamblea.includes('Juan Bonito Bueno'), 'está en la asamblea');
ok(!antes.comision.includes('Juan Bonito Bueno'), 'y no en la comisión');
const posAntes = antes.asamblea.indexOf('Juan Bonito Bueno');

await activarCuenta(page);
await page.goto(URL + '/#/mi-perfil'); await quieto(page);
const borrar = page.getByRole('button', { name: /Eliminar mi rastro/ });
ok(await borrar.count() > 0, 'la pantalla de perfil ofrece ejercerlo');
await borrar.click(); await asentado(page, 400);
const enFoco = () => page.evaluate(() => document.activeElement?.getAttribute('role') || document.activeElement?.textContent?.trim());
ok(await enFoco() === 'slider', `al preguntar, el foco está en la barra (${await enFoco()})`);
ok((await page.locator('[data-olvido]').innerText()).startsWith('¿Eliminar tu rastro de esta casa? El borrado es inmediato y no se deshace.')
   && (await descripcionDe(page.getByRole('slider'))).endsWith('¿Eliminar tu rastro de esta casa? Desaparecerás de esta casa en el acto: tu nombre, tu contribución y tus votos. No hay vuelta atrás.'),
   'que lleva encima la pregunta y la dice, tras cómo se confirma, con lo que se pierde y que no hay vuelta atrás');
await page.keyboard.press('Escape'); await asentado(page, 300);
ok(await page.locator('[data-olvido]').count() === 0 && await enFoco() === 'Eliminar mi rastro',
   `Escape desiste y devuelve el foco al botón (${await enFoco()})`);
// El olvido cierra la sesión, y el cierre descarta lo que se dejó a medias en
// cualquier casa: la pregunta lo dice, como el botón de cerrarla.
await svc(page, (s) => s.guardarBorradorDeMensaje('Lucía Méndez', 'Antes de irme, quería contarte'));
await borrar.click(); await asentado(page, 400);
const aMedias = 'También cierra tu sesión, y descarta lo que dejaste a medias: tu mensaje sin enviar a Lucía Méndez.';
ok((await page.locator('[data-olvido]').innerText()).replace(/\s+/g, ' ').includes(aMedias) && (await descripcionDe(page.getByRole('slider'))).endsWith(aMedias),
   `con algo a medias, la pregunta y la barra dicen que se descarta: «${aMedias}»`);
await page.getByRole('button', { name: 'No, conservar mi cuenta' }).click(); await asentado(page, 300);
ok(await enFoco() === 'Eliminar mi rastro', `«No, conservar mi cuenta» también (${await enFoco()})`);
// Si el servicio lo rechaza al confirmar, la barra se va con el foco, que pasa a
// lo que dice por qué, sin caer al principio de la página. Y no es además una
// alerta: se oiría dos veces.
await svc(page, (s) => { window.olvidarDeVerdad = s.ejercerElOlvido; s.ejercerElOlvido = () => 'sin-alcance'; });
await borrar.click(); await asentado(page, 400);
await page.locator('[role="slider"]').first().press('End');
ok(await hasta(page, () => document.activeElement?.hasAttribute('data-olvido-rechazado')) && /^No se ha borrado nada/.test(await enFoco())
   && await page.getByRole('alert').count() === 0, `un rechazo se lleva la barra y toma el foco, que lo dice una vez: «${await enFoco()}»`);
await svc(page, (s) => { s.ejercerElOlvido = window.olvidarDeVerdad; });
await page.goto(URL + '/#/panel'); await quieto(page);
await page.goto(URL + '/#/mi-perfil'); await quieto(page);
await borrar.click(); await asentado(page, 400);
await page.locator('[role="slider"]').first().press('End');
await olvidoHecho(page);
// La portada deja constancia fija, arriba y hasta «Entendido»: quien lo ejerció
// ya no es de la casa ni puede comprobarlo en otro sitio. Se anuncia y se lee
// una sola vez, sin un aviso flotante que la repita.
const constancia = page.locator('[data-constancia]');
const acuse = (await constancia.getByRole('alert').innerText()).trim();
ok(/^Has ejercido tu derecho al olvido en «Ateneo de Valdebruma»: .*Tu sesión se ha cerrado\.$/.test(acuse)
   && await page.getByText('Has ejercido tu derecho al olvido').count() === 1,
   `y la portada deja constancia, una vez y con la casa: «${acuse}»`);
await constancia.getByRole('button', { name: 'Entendido' }).click(); await asentado(page, 300);
ok(await constancia.count() === 0 && await page.evaluate(() => document.activeElement?.tagName === 'H1'),
   '«Entendido» se la lleva, y el foco va al título');

// El olvido cierra la sesión: se entra como la Anfitriona.
await volverAEntrar(page, 'Anfitrión', 'Votación');
const despues = await foto();
ok(despues.asamblea.length === antes.asamblea.length, 'la asamblea conserva el tamaño de su censo');
ok(despues.asamblea.indexOf('Identidad olvidada') === posAntes, `y el hueco cae donde estaba (posición ${posAntes})`);
ok(despues.comision.length === antes.comision.length, 'la comisión no se entera: no era de su censo');
ok(despues.huecos.length === 1 && despues.huecos[0].join() === '1',
   'su fila queda en la casa, sin nombre, y solo la cita el censo congelado del comicio del que era: ' + JSON.stringify(despues.huecos[0]));

// El hueco está en el censo, pero sin cuenta, y Permisos y Verificación no lo
// listan: lo dicen sus pantallas, y lo aparta un solo filtro del servicio.
// Buscándolo no queda ninguna fila, y el nombre solo sale citado, como lo
// buscado que no sale.
for (const [ruta, pieza, vacia] of [
  ['/#/permisos', 'app-permisos', '«Identidad olvidada» no sale en las cuentas de la casa.'],
  ['/#/verificacion', 'app-verificacion', '«Identidad olvidada» no sale en la cola.']
]) {
  await page.goto(URL + ruta); await quieto(page);
  const filas = await comp(page, (c) => c.filas().map(f => f.nombre), pieza);
  await page.locator(`${pieza} input[type="search"]`).fill('Identidad olvidada'); await asentado(page);
  const enPantalla = (await page.locator(`${pieza} tbody`).allInnerTexts()).join('\n').trim();
  const vistas = await page.locator(`${pieza} tbody tr[data-fila]`).count();
  ok(filas.length > 10 && !filas.includes('Identidad olvidada') && vistas === 0 && enPantalla === vacia,
     `${ruta.slice(3)} lista ${filas.length} cuentas de la casa y ninguna es la identidad olvidada, ni buscándola: «${enPantalla}»`);
}

// El libro cuadra: quien se fue no había votado, así que son dos sumandos. Con
// la votación abierta no se sirve ni el documento ni su recuento, que espera a
// lo mismo: se cuenta el de dentro.
{
  const l = await svc(page, (s) => {
    const libro = s.comicio(s.comicioActivo()).libro;
    const cuantas = (tipo) => libro.filter(f => f.tipo === tipo).length;
    return { servido: s.libroComparaciones(), csv: s.sellado('comparaciones').csv, publico: s.resultadosPublicos(),
      filas: libro.length, emparejamientos: cuantas('emparejamiento'), votos: cuantas('voto'), anuladas: cuantas('anulado') };
  });
  ok(!l.publico && l.csv === '' && l.servido.filas === 0, 'con la votación abierta, el libro no se sirve, ni como documento ni en cifras');
  ok(l.anuladas === 0 && l.emparejamientos + l.votos === l.filas,
     `y su desglose cierra sin filas anuladas: ${l.emparejamientos} + ${l.votos} = ${l.filas} acciones`);
}

console.log('\n— Y el censo descargable conserva todos sus números —');
{
  // Transparencia dice que un olvido no mueve ningún número: los demás
  // documentos los citan, y correrlos atribuiría lo escrito a otra persona.
  const censoDespues = await censo();
  const filas = (csv) => leerCSV(csv).slice(1);
  const fA = filas(censoAntes.csv), fD = filas(censoDespues.csv);

  ok(fA.length > 0 && fD.length === fA.length, `el documento conserva sus ${fA.length} filas`);

  // Que cada persona conserve su número (la columna seguiría del 1 en adelante
  // aunque se rebarajara).
  const idPorNombre = (f) => Object.fromEntries(f.map(x => [x[1], x[0]]));
  const antesM = idPorNombre(fA), despuesM = idPorNombre(fD);
  const seFue = Object.keys(antesM).filter(n => !(n in despuesM));
  ok(seFue.length === 1, `sale exactamente un nombre del censo: ${seFue.join(', ') || 'ninguno'}`);
  const quedan = Object.entries(antesM).filter(([n]) => n !== seFue[0]);
  ok(quedan.length > 0 && quedan.every(([n, id]) => despuesM[n] === id),
     `y los otros ${quedan.length} conservan su identificador, uno a uno`);

  const cambiadas = fA.map((f, i) => [f, fD[i]]).filter(([a, d]) => JSON.stringify(a) !== JSON.stringify(d));
  ok(cambiadas.length === 1, `cambia una sola fila, no dos ni ninguna (${cambiadas.length})`);
  ok(cambiadas[0]?.[1]?.[1] === 'Identidad olvidada',
     `y es la de quien se fue: pasa a «${cambiadas[0]?.[1]?.[1]}» conservando el número ${cambiadas[0]?.[1]?.[0]}`);

  // Sin blancos en el vínculo (serían cuentas sin cotejar): quien se va deja
  // una raya.
  ok(fD.every(f => f[2] && f[2].trim()),
     `ninguna de las ${fD.length} filas va sin vínculo, tampoco la olvidada`);

  ok(!censoAntes.alterado, 'antes del olvido, el documento reproducía su huella publicada');
  ok(censoDespues.huella === censoAntes.huella,
     'la huella publicada no se mueve: sigue acreditando el censo que se congeló');
  ok(censoDespues.actual !== censoDespues.huella && censoDespues.alterado,
     'y la del documento de hoy sí cambia, que es la diferencia que la sala cuenta en vez de tapar');
}

console.log('\n— Y lo olvidado antes del cierre no deja huellas que nunca se publicaron —');
{
  // El libro y Referentes se publican al concluir: un olvido de antes los
  // cambia antes de que nadie los vea, y al cerrarse salen sin el aviso de una
  // huella anterior, que no existió.
  const d = await svc(page, (s) => {
    s.viajarDias(s.diasDeFase());
    return { fase: s.fase(), libro: s.sellado('comparaciones').csv };
  });
  await page.goto(URL + '/#/auditoria#referentes'); await quieto(page);
  const avisos = await page.locator('app-referentes [data-huella-cambiada]').count();
  ok(d.fase === 'Clasificación' && d.libro !== '' && !/huella SHA-256 publicada al cierre/.test(d.libro) && avisos === 0,
     `ya en la ${d.fase}, ni el libro descargado ni Referentes hablan de una huella del cierre que cambió (${avisos} avisos)`);
}

console.log('\n— Y una retirada no renumera un comicio ya en marcha —');
{
  // Las contribuciones: su número sale de una permutación sembrada por la
  // semilla y la huella de la lista; si la retirada se llevara su hoja,
  // rehacerla las renumeraría todas. En Clasificación, donde la cuenta de la
  // DEMO firma.
  const p2 = await ir('Participante', 'Clasificación');

  const listaAntes = await svc(p2, (s) => ({
    yo: s.miNombre(),
    numero: String(s.numeroEnElCenso({ nombre: s.miNombre() })),
    contribuciones: s._contribucionesNumeradas().map(p => ({ id: p.id, texto: p.texto })),
    mias: s._contribucionesNumeradas().filter(p => p.propia).map(p => p.id),
    comparaciones: s.sellado('comparaciones').csv,
    publicada: s.listaHuellaPublicada(),
    publicadas: { participantes: s.sellado('participantes').publicada, contribuciones: s.sellado('contribuciones').publicada,
                  referentes: s.sellado('referentes').publicada, comparaciones: s.sellado('comparaciones').huella },
    registro: s.sellado('administracion').csv,
    // Los Referentes que se publicaron: puesto, «Pts» y «Vis» de cada uno.
    referentes: s.sellado('referentes').csv.split('\n').filter(l => !l.startsWith('#')).slice(1)
  }));
  const total = listaAntes.contribuciones.length;
  ok(listaAntes.mias.length === 1, `la cuenta firma la contribución número ${listaAntes.mias.join(', ')}, así que hay algo que retirar`);
  ok(total > 1, `y son ${total} en total, de modo que renumerar tendría a quién afectar`);

  // Con el día de la DEMO movido atrás, a antes del cierre: el acta del olvido
  // llevará una hora anterior, y es posterior igual, porque el sello del cierre
  // no la cuenta. Abajo, los documentos dicen por qué cambiaron.
  await svc(p2, (s) => s.viajarDias(-7));
  await p2.goto(URL + '/#/mi-perfil'); await quieto(p2);
  const borrar2 = p2.getByRole('button', { name: /Eliminar mi rastro/ });
  ok(await borrar2.count() > 0, 'y la pantalla de perfil ofrece ejercer el olvido');
  const avisaba = (await p2.locator('[data-zona-de-peligro]').innerText()).replace(/\s+/g, ' ');
  await borrar2.click(); await asentado(p2, 400);
  // Esta vez, con el dedo o el ratón, y sin arrastrar.
  const barra2 = p2.locator('[role="slider"]').first();
  await barra2.click({ position: { x: 200, y: 28 } }); await asentado(p2, 150);
  ok(/Pulsa otra vez: Eliminar mi rastro/i.test(await barra2.innerText()) && await p2.locator('[data-olvido]').count() === 1,
     'un toque en la barra la arma y no borra nada');
  await pausaEntreToques(p2);
  await barra2.click({ position: { x: 200, y: 28 } });
  await olvidoHecho(p2);
  ok(await svc(p2, (s) => s.miNombre() === ''), 'y el segundo toque ejerce el olvido, que cierra la sesión');
  await volverAEntrar(p2, 'Anfitrión', 'Clasificación');

  const listaDespues = await svc(p2, (s) => ({
    contribuciones: s._contribucionesNumeradas().map(p => ({ id: p.id, texto: p.texto })),
    comparaciones: s.sellado('comparaciones').csv,
    publicada: s.listaHuellaPublicada(),
    csv: s.sellado('contribuciones').csv,
    documentos: {
      contribuciones: [s.sellado('contribuciones').publicada, s.sellado('contribuciones').huella, s.sellado('contribuciones').alterado],
      referentes: [s.sellado('referentes').publicada, s.sellado('referentes').huella, s.sellado('referentes').alterado]
    },
    registro: s.sellado('administracion').csv
  }));

  const [semilla, semillaDespues] = [listaAntes, listaDespues].map(l => l.comparaciones.match(/semilla del sorteo: ([0-9a-f]{64})/)?.[1]);
  ok(!!semilla && semillaDespues === semilla,
     `la semilla del sorteo, publicada con los resultados, no se mueve (${semilla?.slice(0, 8)}…), y con ella tampoco el barajado que numera`);
  ok(listaDespues.publicada === listaAntes.publicada,
     'la huella publicada tampoco: sigue acreditando la lista que se congeló');
  ok(huellaDeLasHojas(leerLista(listaDespues.csv)) === listaDespues.publicada,
     'y la de hoy tampoco: el texto retirado sale del documento, pero su hoja se queda, y la lista de hojas da la misma huella');
  // Contribuciones y Referentes salieron al cierre: su huella publicada se
  // conserva, como la del censo, y la de hoy va aparte.
  for (const doc of ['contribuciones', 'referentes']) {
    const antes = listaAntes.publicadas[doc];
    const [publicada, hoy, alterado] = listaDespues.documentos[doc];
    ok(publicada === antes && hoy !== publicada && alterado,
       `${doc}.csv conserva la huella que publicó al cierre (${antes.slice(0, 8)}…), y la de hoy es otra (${hoy.slice(0, 8)}…)`);
  }

  const porId = (l) => Object.fromEntries(l.map(p => [p.id, p.texto]));
  const a = porId(listaAntes.contribuciones), d = porId(listaDespues.contribuciones);
  ok(listaDespues.contribuciones.length === total, 'no se pierde ninguna: la retirada deja hueco, no vacío');
  const movidas = Object.keys(a).filter(id => a[id] !== d[id]);
  ok(movidas.length === 1,
     `y cambia un solo número de los ${total}: los otros ${total - 1} siguen señalando el mismo texto`);
  ok(movidas.length === 1 && movidas[0] === listaAntes.mias[0] && d[movidas[0]] === '[Retirada por su autor]',
     `el que cambia es el suyo, el número ${movidas[0]}, y lo conserva`);

  // Que lo diga la sección de Contribuciones (Participantes tiene su propio
  // aviso): con las hojas del archivo, la lista sigue dando su huella, y la
  // retirada publica la suya sin sal.
  await p2.goto(URL + '/#/auditoria#contribuciones'); await quieto(p2);
  const t2 = await p2.locator('main').innerText();
  const reglas2 = await p2.locator('[data-reglas-de-la-lista]').innerText();
  ok(/Cada texto, con su firma/.test(reglas2) && /La lista da su huella/.test(reglas2) && !(await p2.$('[data-lista-cambiada]')),
     'y la sala de Transparencia comprueba la lista entera con las hojas del archivo, también la de la retirada: sigue dando la huella de la congelación');
  const retiradaEnElArchivo = leerCSV(await svc(p2, (s) => s.sellado('contribuciones').csv)).slice(1).find(f => f[0] === movidas[0]);
  ok(!!retiradaEnElArchivo && retiradaEnElArchivo[3] === '' && /^[0-9a-f]{64}$/.test(retiradaEnElArchivo[4]),
     `y en el archivo la retirada, la ${movidas[0]}, conserva su hoja y no publica su sal`);
  ok(retiradaEnElArchivo?.[2] === listaAntes.numero && avisaba.includes('su número permanece, sin texto y con tu número del censo como firma.'),
     `  y en «Firma», el número del censo de quien se fue, el ${listaAntes.numero}, como le avisaba su perfil`);
  ok(new RegExp(`(^|\\n)\\s*${movidas[0]}\\s+\\[Retirada por su autor\\]`).test(t2),
     `y la tabla lo enseña conservando su número ${movidas[0]}, que es la promesa vista desde fuera`);

  // Y el registro administrativo: las actas en que se tachó su nombre conservan
  // su hoja con otra sal, la cadena da a lo de antes los mismos eslabones, y los
  // sellos de la congelación y del cierre siguen cuadrando.
  const [cabA, ...antesR] = leerCSV(listaAntes.registro), [cabD, ...despuesR] = leerCSV(listaDespues.registro);
  const celda = (cab, nombre) => (f) => f[cab.indexOf(nombre)];
  const [eslA, eslD, salA, salD, hojaA, hojaD, actorD, accionD] = [[cabA, 'Eslabón'], [cabD, 'Eslabón'], [cabA, 'Sal'], [cabD, 'Sal'], [cabA, 'Hoja'], [cabD, 'Hoja'],
    [cabD, 'Actor'], [cabD, 'Acción']].map(([cab, nombre]) => celda(cab, nombre));
  const tachadas = despuesR.filter((f, i) => i < antesR.length && salD(f) !== salA(antesR[i]));
  ok(despuesR.length > antesR.length && antesR.every((f, i) => eslA(f) === eslD(despuesR[i])),
     `el registro sigue con sus ${antesR.length} actas de antes y sus eslabones, y añade lo de después: ${despuesR.length - antesR.length}`);
  ok(tachadas.length > 0 && tachadas.every(f => /^[0-9a-f]{32}$/.test(salD(f)) && hojaD(f) === hojaA(antesR[despuesR.indexOf(f)]) && (actorD(f) + accionD(f)).includes('Identidad olvidada')),
     `las ${tachadas.length} actas en que se tachó su nombre conservan su hoja y cambian de sal, con la identidad olvidada en su lugar`);
  const delOlvido = despuesR.findLastIndex(f => actorD(f) === 'Identidad olvidada' && /^Ejerce el derecho al olvido/.test(accionD(f)));
  ok(delOlvido >= antesR.length && tachadas.every(f => despuesR.indexOf(f) < delOlvido),
     'y el acta del olvido va después de todas ellas');
  await p2.goto(URL + '/#/auditoria#administracion'); await quieto(p2);
  const reglasR = await p2.locator('[data-reglas-del-registro]').innerText();
  ok(/Ninguna acta cambió/.test(reglasR) && /Cadena sin romper/.test(reglasR) && /Igual desde la Votación/.test(reglasR)
     && /Igual desde el cierre/.test(reglasR) && await p2.locator('[data-reglas-del-registro] .text-peligro').count() === 0,
     'y la sala rehace la cadena con el archivo: lo que cambió lo explica el olvido, y los dos sellos siguen en ella');
  await p2.locator('#buscar-actas').fill('Ejerce el derecho al olvido'); await asentado(p2);
  const citadas = await p2.evaluate(() => {
    const celda = [...document.querySelectorAll('app-administracion tbody td:last-child')].find((td) => /^\s*Ejerce el derecho al olvido/.test(td.textContent));
    return [celda?.textContent.match(/[0-9a-f]{64}/g)?.length, celda?.querySelectorAll('[data-en-grupos]').length];
  });
  ok(citadas[0] > 1 && citadas[1] === citadas[0], `y su acta enseña en grupos cada huella que cita, y no solo la primera: ${citadas[1]} de ${citadas[0]}`);

  // Y Referentes enseña las dos clasificaciones: la de hoy, en su tabla, y la
  // que se publicó al concluir, con sus puestos, sus «Pts» y sus «Vis» de
  // entonces, que guardó el cierre.
  await p2.goto(URL + '/#/auditoria#referentes'); await quieto(p2);
  const tablas = await p2.evaluate(() => {
    const filas = (tabla) => [...(tabla?.querySelectorAll('tbody tr') ?? [])].map(tr => [...tr.querySelectorAll('td')].slice(0, 3)
      .map(td => td.textContent.replace(/\s+/g, ' ').trim()).join(' '));
    const todas = [...document.querySelectorAll('app-referentes app-tabla-referentes')];
    return { alConcluir: filas(todas.find(t => t.closest('[data-al-concluir]'))), hoy: filas(todas.find(t => !t.closest('[data-al-concluir]'))) };
  });
  const publicadas = listaAntes.referentes.map(l => leerCSV(l)[0].slice(0, 3).join(' '));
  ok(tablas.alConcluir.length > 0 && tablas.alConcluir.join(' | ') === publicadas.join(' | '),
     `Referentes enseña también los que se publicaron al concluir, con sus puestos, «Pts» y «Vis»: ${tablas.alConcluir.join(' | ')}`);
  ok(tablas.hoy.length > 0 && tablas.hoy.join(' | ') !== tablas.alConcluir.join(' | '),
     `y, aparte, los de hoy, sin los votos de quien se fue: ${tablas.hoy.join(' | ')}`);
  const niveles = await p2.evaluate(() => [...document.querySelectorAll('h1, h2, h3, h4, h5, h6')].filter((h) => h.getClientRects().length).map((h) => Number(h.tagName[1])));
  ok(niveles.length > 2 && niveles.every((n, i) => n <= (niveles[i - 1] ?? 0) + 1), `con los títulos de uno en uno: ${niveles.map((n) => `h${n}`).join(', ')}`);

  // Los cuatro sellos, con una regla: la huella publicada, con su rótulo, y la
  // de este archivo, con el suyo, que es la de lo que se descarga (como en
  // `sello`, sin olvido); bajo la tabla, el porqué.
  const malos = [];
  for (const [doc, publicada] of Object.entries(listaAntes.publicadas)) {
    await p2.goto(URL + '/#/auditoria#' + doc); await quieto(p2);
    // Los grupos de ocho van en piezas sin blancos entre sí.
    const sello = await p2.evaluate(() => {
      const caja = document.querySelector('app-huella');
      const texto = (s) => caja.querySelector(s)?.textContent.replace(/\s+/g, ' ').trim() ?? '';
      return {
        publicada: texto('[data-huella-publicada]').replace(/ /g, ''),
        fichero: texto('[data-huella]').replace(/ /g, ''),
        rotulos: [texto('[data-sello-publicada]'), texto('[data-sello-huella]')].map((t) => t.split(':')[0]).join(' | '),
        porque: !!document.querySelector('[data-huella-cambiada]'),
        comoLosDemas: (() => {
          const e = document.querySelector('[data-huella-cambiada]');
          if (!e) return false;
          const sonda = document.createElement('span'); sonda.className = 'text-aviso'; document.body.append(sonda);
          const aviso = getComputedStyle(sonda).color; sonda.remove();
          const s = getComputedStyle(e);
          return s.color === aviso && parseFloat(s.borderTopWidth) === 0 && /^(transparent|rgba\(\d+, \d+, \d+, 0\))$/.test(s.backgroundColor);
        })()
      };
    });
    const descargada = huellaHex((await descargar(p2, p2.locator('app-huella').getByRole('button', { name: /^Descargar \.csv/ }))).octetos);
    const mal = [
      sello.publicada !== publicada && `la publicada es «${sello.publicada.slice(0, 8)}…» y no ${publicada.slice(0, 8)}…`,
      sello.fichero !== descargada && `la del fichero es «${sello.fichero.slice(0, 8)}…» y la de lo descargado, ${descargada.slice(0, 8)}…`,
      sello.fichero === publicada && 'la del fichero es la publicada',
      sello.rotulos !== 'SHA-256 publicada | SHA-256 de este archivo' && `los rótulos son «${sello.rotulos}»`,
      !sello.porque && 'bajo la tabla no dice por qué',
      sello.porque && !sello.comoLosDemas && 'el porqué no va en el color del aviso y sin caja'
    ].filter(Boolean);
    if (mal.length) malos.push(`${doc}: ${mal.join('; ')}`);
  }
  ok(!malos.length,
     'los cuatro sellos dan la huella publicada y la de este archivo, cada una con su rótulo, y la de este archivo es la de '
     + 'lo que se descarga; bajo la tabla, el porqué, en el color del aviso y sin caja' + (malos.length ? ` — no: ${malos.join(' · ')}` : ''));
  await p2.close();
}

console.log('\n— El olvido alcanza la actividad de todos los comicios de la casa —');
{
  const p = await ir('Participante', 'Clasificación');
  const r = await svc(p, s => {
    const origen = s.comicioActivo(), org = s.casaActiva(), yo = s.miNombre();
    const anfitrion = s.anfitrionDe(org);
    const datos = structuredClone(s.comicio(origen));
    // El mismo autor y votante en un comicio concluido, que no es el de la
    // sesión.
    const pares = datos.contribuciones.filter(x => x.estado === 'vigente' && x.firmante !== yo).slice(0, 2);
    const n = datos.libro.reduce((m, f) => Math.max(m, f.n), 0) + 1;
    datos.libro.push(
      { n, duelo: n, fechada: Date.now(), votante: yo, tipo: 'emparejamiento', contendientes: [pares[0].id, pares[1].id], sal: '0'.repeat(32) },
      { n: n + 1, duelo: n, fechada: Date.now(), votante: yo, tipo: 'voto', gana: pares[0].id, sal: '1'.repeat(32) });
    // Y una carta suya al Anfitrión, en el correo de la casa.
    s.enCasa(org, c => ({ ...c, correo: [...c.correo, { id: 'prueba', de: { miembro: yo }, para: { miembro: anfitrion }, grupo: 'anfitrion',
      cuerpo: 'Texto privado de prueba', enviado: Date.now() }] }));
    const enFase = fase => Object.values(s._comicios()).find(c => s.faseDe(c.id) === fase);
    // Cada clon lleva la configuración y el calendario del comicio cuya fase
    // toma: sin calendario no hay fase.
    const clones = [['olvido-cerrado', s.comicio(origen)], ['olvido-registro', enFase('Registro')],
      ['olvido-publicacion', enFase('Publicación')]];
    // Los abiertos, sin el libro del original: uno con votos no baja de su
    // Votación (`instanteDe`), sea cual sea su calendario. Y todos, sin lo que
    // el original escribió en sus fronteras: cada clon congela y cierra lo suyo,
    // con lo que lleva, cuando su calendario lo dice (`alDia`).
    s._comicios.update(cs => ({ ...cs, ...Object.fromEntries(clones.map(([id, de]) => [id, {
      ...structuredClone(id === 'olvido-cerrado' ? datos : { ...datos, libro: [] }), id,
      config: structuredClone(de.config), calendario: de.calendario,
      congelacion: null, cierre: null }])) }));
    // En el registro de la casa, las tres actas con que nace cada clon (su
    // calendario, su semilla, que es la del original, con su huella, y su
    // configuración, la que declaró el original) y un acta suya que además lo
    // nombra en lo que guarda escrito.
    s.enCasa(org, c => {
      const ultima = c.registro.reduce((m, a) => Math.max(m, a.n), 0);
      const huella = c.registro.find(a => a.tipo === 'semilla' && a.comicio === origen).huella;
      const cifras = c.registro.find(a => a.tipo === 'configuracion-al-nacer' && a.comicio === origen).cifras;
      return { ...c, registro: [...c.registro,
        ...clones.flatMap(([id], i) => [{ n: ultima + 1 + 3 * i, fechada: Date.now(), firma: anfitrion, tipo: 'calendario', comicio: id },
          { n: ultima + 2 + 3 * i, fechada: Date.now(), firma: anfitrion, tipo: 'semilla', comicio: id, huella },
          { n: ultima + 3 + 3 * i, fechada: Date.now(), firma: anfitrion, tipo: 'configuracion-al-nacer', comicio: id, cifras }]),
        { n: ultima + 1 + 3 * clones.length, fechada: Date.now(), firma: yo, tipo: 'declinacion', sujeto: 'Alguien de fuera', motivo: 'Lo pide ' + yo }] };
    });
    s.alDia();
    const cerrados = [origen, 'olvido-cerrado'];
    // Los documentos de cada comicio se leen con la sesión en él: la del
    // Anfitrión, que sigue en la casa cuando la otra cuenta ya se ha ido.
    const propia = s._sesion();
    const foto = id => {
      s._sesion.set({ nombre: anfitrion, puesto: 'Anfitrión', comicio: id, modoParticipacion: false });
      return {
        censo: s._censoNumerado().map(x => [x.nombre, x.id]),
        pubs: s._contribucionesNumeradas().map(x => [x.estable, x.id, x.firmante, x.texto]),
        censoHash: s.sellado('participantes').publicada, listaHash: s.listaHuellaPublicada(),
        libroHash: s.sellado('comparaciones').huella, sello: s.selloComparaciones(),
        votosAjenos: s.comicio(id).libro.filter(x => x.tipo !== 'anulado' && x.votante !== yo),
        anuladas: s.comicio(id).libro.filter(x => x.tipo === 'anulado').length,
        libro: s.comicio(id).libro
      };
    };
    const antes = Object.fromEntries(cerrados.map(id => [id, foto(id)]));
    const ajenos = () => JSON.stringify([Object.values(s._comicios()).filter(c => c.casa !== org),
      Object.values(s._casas()).filter(c => c.id !== org)]);
    const otrasCasas = ajenos();
    s._sesion.set(propia);
    const hecho = s.ejercerElOlvido() === 'ok';
    const cerrado = !s.haySesion() && s._sesion() === null;
    const despues = Object.fromEntries(cerrados.map(id => [id, foto(id)]));
    s._sesion.set(null);
    const limpio = clones.every(([id]) => !JSON.stringify(s.comicio(id)).includes(yo) && !JSON.stringify(s.actasDe(id)).includes(yo))
      && !JSON.stringify(s.casa(org).registro).includes(yo);
    const noCongeladas = ['olvido-registro', 'olvido-publicacion'].every(id =>
      !s.comicio(id).contribuciones.some(x => x.firmante === yo || x.estado === 'retirada'));
    const sinCuenta = !s.cuentasDe(org)[yo];
    const carta = s.correoDe(org).find(m => m.cuerpo === 'Texto privado de prueba');
    const cartaSinNombre = carta?.de === 'Identidad olvidada' && carta?.para === anfitrion
      && !s.correoDe(org).some(m => m.de === yo || m.para === yo || m.cuerpo.includes(yo));
    return { hecho, cerrado, yo, antes, despues, limpio, noCongeladas,
      sinCuenta, cartaSinNombre, ajenosIguales: otrasCasas === ajenos() };
  });
  ok(r.hecho && r.cerrado, 'el olvido cierra la sesión: no queda nadie, ni comicio en que estar');
  ok(r.limpio && r.sinCuenta, 'también desaparecen su nombre y sus votos de los demás comicios de la casa, y de ella, su cuenta');
  ok(r.cartaSinNombre, 'su carta al Anfitrión se queda en el buzón de quien la recibió, firmada por la identidad olvidada, y su nombre no queda en ningún mensaje');
  ok(r.noCongeladas, 'antes de la congelación se retira la contribución sin dejar hueco');
  ok(r.ajenosIguales, 'los datos y cuentas de las otras organizaciones permanecen idénticos');
  const votosDe = (libro) => [...contarVotos(libro).values()].reduce((n, x) => n + x.aFavor, 0);
  for (const id of Object.keys(r.antes)) {
    const a = r.antes[id], d = r.despues[id];
    ok(a.censo.length > 1 && a.censo.filter(([n]) => n !== r.yo)
      .every(([n, i]) => d.censo.some(([nn, ii]) => nn === n && ii === i)),
      id + ': las demás personas conservan todos sus identificadores');
    ok(a.pubs.some(x => x[2] === r.yo) && a.pubs.every(([oid, i, autor, texto]) =>
      d.pubs.some(([od, j, ad, td]) => oid === od && i === j &&
        (autor === r.yo ? ad === 'Identidad olvidada' && td === '[Retirada por su autor]' : autor === ad && texto === td))),
      id + ': se retira su texto manteniendo todos los números de contribución');
    ok(a.censoHash === d.censoHash && a.listaHash === d.listaHash &&
      d.sello?.huella === (a.sello?.huella ?? a.libroHash),
      id + ': se conservan los tres compromisos publicados antes del borrado');
    ok(JSON.stringify(a.votosAjenos) === JSON.stringify(d.votosAjenos) && d.anuladas > a.anuladas &&
      votosDe(d.libro) < votosDe(a.libro), id + ': se anulan los votos propios y se conservan los de los demás');
  }
  await p.reload(); await quieto(p);
  const persistido = await svc(p, s => !JSON.stringify(s.comicio('olvido-cerrado')).includes('Juan Bonito Bueno')
    && s.correoDe(s.comicio('olvido-cerrado').casa).some(m => m.cuerpo === 'Texto privado de prueba' && m.de === 'Identidad olvidada'));
  ok(persistido, 'el borrado en los demás comicios sobrevive a una recarga');
  await p.close();
}

console.log('\n— Y el desglose del libro vuelve a cerrar cuando hay filas anuladas —');
{
  // Las filas de quien se va no se borran, pero dejan de ser actos: el desglose
  // las cuenta como tercer sumando. En el comicio concluido, donde la cuenta de
  // la DEMO votó.
  const p = await ir('Participante', 'Clasificación');
  const r = await svc(p, (s, atrasarDuelo, atrasarSala, olvidarComo) => {
    const desglose = () => {
      const cabecera = s.sellado('comparaciones').csv.split('\n').filter(x => x.startsWith('#')).join(' ');
      return {
        sumandos: [...cabecera.matchAll(/(\d+) (?:emparejamientos propuestos|votos emitidos|filas anuladas)/g)]
          .map(x => Number(x[1])),
        filas: s.libroComparaciones().filas,
        anonimizadas: s.libroComparaciones().anonimizadas
      };
    };
    // Lo lee el Anfitrión, que sigue en la casa: el olvido cierra la otra sesión.
    const quien = s.miNombre();
    s._sesion.set({ nombre: s.anfitrionDe(s.casaActiva()), puesto: 'Anfitrión', comicio: s.comicioActivo(), modoParticipacion: false });
    return { antes: desglose(), hecho: olvidarComo(s, quien), despues: desglose() };
  });
  ok(r.hecho && r.despues.anonimizadas > 0,
     `se marcha quien había votado: ${r.despues.anonimizadas} filas quedan anuladas`);
  ok(r.antes.sumandos.length === 2 && r.despues.sumandos.length === 3,
     `el desglose pasa de dos sumandos a tres: ${r.antes.sumandos.join(' + ')} → ${r.despues.sumandos.join(' + ')}`);
  ok(r.despues.sumandos.reduce((a, b) => a + b, 0) === r.despues.filas,
     `y la suma cierra: ${r.despues.sumandos.join(' + ')} = ${r.despues.filas} acciones`);
  ok(r.despues.filas === r.antes.filas, 'sin que se haya borrado una sola fila, que es el trato');
  await p.close();
}

console.log('\n— Y tachar un nombre no se lleva por delante el de quien se queda —');
{
  // El nombre de quien se va aparece dentro de las actas, y una sustitución
  // literal alcanzaría a un nombre ajeno que lo contenga. Se siembra ese choque:
  // un censado cuyo nombre empieza por el de la visita.
  const p = await ir('Participante', 'Clasificación');
  const r = await svc(p, (s) => {
    const elComicio = s.comicioActivo(), laCasa = s.casaActiva();
    const quien = s.miNombre();
    const vecino = quien + ' Ferrer';
    s.enCasa(laCasa, _c => ({ ..._c, miembros: [..._c.miembros, { id: _c.miembros.reduce((n, m) => Math.max(n, m.id), 0) + 1,
      nombre: vecino, vinculo: 'General', rol: 'Participante', alta: { estado: 'VERIFICADA' } }] }));
    // Dos actas más en el registro de la casa, que el del comicio lee al final:
    // su número en él es su sitio.
    const leidas = s.actasDe(elComicio).length;
    const idVecino = String(leidas + 1), idQuien = String(leidas + 2);
    s.enCasa(laCasa, _c => ({ ..._c, registro: (log => { const ultima = log.reduce((m, a) => Math.max(m, a.n), 0); return [...log,
      { n: ultima + 1, fechada: Date.now(), firma: 'Dirección de Zovilop', tipo: 'codigo', sujeto: vecino },
      { n: ultima + 2, fechada: Date.now(), firma: 'Dirección de Zovilop', tipo: 'codigo', sujeto: quien }
    ]; })(_c.registro) }));
    // Por su número, no por ser las últimas: la marcha también añade la suya.
    const dice = () => {
      const log = s.actasDe(elComicio);
      const busca = (id) => (log.find(a => a.id === id) || {}).accion;
      return { vecino: busca(idVecino), quien: busca(idQuien) };
    };
    const antes = dice();
    const hecho = s.ejercerElOlvido() === 'ok';
    return { quien, vecino, antes, despues: dice(), hecho };
  });
  ok(r.hecho, `se marcha ${r.quien} de una casa donde hay censado un «${r.vecino}»`);
  ok(r.despues.vecino === r.antes.vecino && r.despues.vecino.includes(r.vecino),
     `y el acta de quien se queda sigue nombrándolo entero: «${r.despues.vecino}»`);
  ok(r.despues.quien !== r.antes.quien && !r.despues.quien.includes(r.quien),
     `la de quien se fue, en cambio, queda tachada: «${r.despues.quien}»`);
  await p.close();
}

console.log('\n— Su nombre se tacha también en las contribuciones de los demás, sin renumerar ninguna —');
{
  // Al congelarse, la lista se ordena por sus hojas, y de ese orden, barajado,
  // salen los números. Otra persona lo nombra al principio de la suya, y un
  // ancla («Izar…») queda entre su nombre y la identidad olvidada: con la lista
  // por su texto, la tachada pasaría delante del ancla. Por su hoja, nada se
  // mueve.
  const p = await ir('Participante', 'Clasificación');
  const r = await svc(p, (s, atrasarDuelo, atrasarSala, olvidarComo) => {
    const elComicio = s.comicioActivo(), quien = s.miNombre();
    s._sesion.set({ nombre: s.anfitrionDe(s.casaActiva()), puesto: 'Anfitrión', comicio: elComicio, modoParticipacion: false });
    const numeros = () => Object.fromEntries(s._contribucionesNumeradas().map(x => [x.estable, x.id]));
    const iguales = (a, b) => Object.keys(a).length > 1 && Object.entries(a).every(([id, n]) => b[id] === n);
    const [nombra, ancla] = s.comicio(elComicio).contribuciones.filter(x => x.estado === 'vigente' && x.firmante !== quien);
    s.enComicio(elComicio, _c => ({ ..._c, contribuciones: (l => l.map(x => x.id === nombra.id ? { ...x, texto: `${quien} lo vería bien: ${x.texto}` }
      : x.id === ancla.id ? { ...x, texto: 'Izar la bandera del barrio en las fiestas.' } : x))(_c.contribuciones) }));
    const antes = numeros();
    const hecho = olvidarComo(s, quien);
    const despues = numeros();
    const suya = s.comicio(elComicio).contribuciones.find(x => x.id === nombra.id);
    // Si se congelara de nuevo, con las hojas de hoy, los números no se
    // moverían: la tachada conserva la suya.
    const escrita = s.comicio(elComicio).congelacion;
    s.enComicio(elComicio, _c => ({ ..._c, congelacion: null }));
    s.congelaLosQueVotan();
    const deNuevo = numeros();
    s.enComicio(elComicio, _c => ({ ..._c, congelacion: escrita }));
    return { quien, autor: nombra.firmante, hecho, texto: suya.texto, firma: suya.firmante,
      quietos: iguales(antes, despues), seMoverian: !iguales(antes, deNuevo),
      queda: JSON.stringify(s.comicio(elComicio).contribuciones).includes(quien), csv: s.sellado('contribuciones').csv, publicada: s.listaHuellaPublicada(),
      hoja: suya.hoja, hojaDeAntes: nombra.hoja, otraSal: !!suya.sal && suya.sal !== nombra.sal };
  });
  ok(r.hecho, `se marcha ${r.quien}, a quien ${r.autor} nombra al principio de su contribución`);
  ok(r.texto.startsWith('Identidad olvidada lo vería bien:') && r.firma === r.autor && !r.queda,
     `su nombre se tacha allí, como en el correo, y la contribución sigue firmada por ${r.firma}: «${r.texto.slice(0, 40)}…»`);
  ok(r.quietos && !r.seMoverian,
     'y ninguna contribución cambia de número, que está escrito desde la congelación: ni congelada de nuevo se movería, porque las hojas no cambian con lo que se tacha');
  ok(huellaDeLasHojas(leerLista(r.csv)) === r.publicada && r.hoja === r.hojaDeAntes && r.otraSal,
     'y la tachada conserva la hoja de lo que se firmó, con otra sal: la lista de hojas sigue dando la huella de la congelación');
  await p.close();
}

console.log('\n— Y la fila anulada no devuelve el duelo que se tachó —');
{
  // El par que publica el libro es una huella de lo que la fila publica: quien
  // vota, la acción, la fecha y la hora. Conservado tras el olvido, el de una
  // fila anulada se desharía probando las acciones posibles. El ataque se prueba
  // sobre el documento de antes (encuentra) y el de después (no). La fórmula se
  // escribe a mano, como en `rehacer`. Y lo guardado no lleva dónde esconderlo.
  const p = await ir('Participante', 'Clasificación');
  const d = await svc(p, (s, atrasarDuelo, atrasarSala, olvidarComo) => {
    const elComicio = s.comicioActivo(), yo = s.miNombre();
    s._sesion.set({ nombre: s.anfitrionDe(s.casaActiva()), puesto: 'Anfitrión', comicio: elComicio, modoParticipacion: false });
    const numero = String(s.numeroEnElCenso({ nombre: yo }));
    const suyas = s.comicio(elComicio).libro.filter(l => l.votante === yo);
    const antes = s.sellado('comparaciones').csv;
    olvidarComo(s, yo);
    return { yo, numero, suyas, antes, tras: s.sellado('comparaciones').csv,
      anuladas: s.comicio(elComicio).libro.filter(l => l.tipo === 'anulado'), contribuciones: s._contribucionesNumeradas().length };
  });

  // ID, Fecha, Hora, Acción, Votante, Par.
  const filasDe = (csv) => leerCSV(csv).slice(1);
  const par = (votante, accion, fecha, hora) => parDeCampos(votante, accion, `${fecha} ${hora}`);
  const ids = Array.from({ length: d.contribuciones }, (_, i) => String(i + 1));
  const acciones = [];
  for (const a of ids) for (const b of ids) if (a !== b) acciones.push(`${a} vs. ${b}`);
  for (const a of ids) acciones.push(`Gana ${a}`);
  // Las filas de un documento cuyo par sale de alguna acción de quien se fue,
  // a la hora de la fila.
  const reconstruye = (filas) => filas.filter(f => acciones.some(a => par(d.numero, a, f[1], f[2]) === f[5])).length;
  const ordinales = new Set(d.suyas.map(f => String(f.n)));
  // El ID del documento es el sitio de la fila, que en esta siembra coincide
  // con su ordinal: las suyas se buscan por él.
  const antes = filasDe(d.antes).filter(f => f[4] === d.numero), tras = filasDe(d.tras).filter(f => ordinales.has(f[0]));

  ok(d.suyas.length > 0 && antes.length === d.suyas.length && tras.length === d.suyas.length
     && tras.every(f => f[3] === 'Anulado por derecho al olvido' && f[4] === d.numero),
     `se marcha quien tenía ${d.suyas.length} filas en el libro, y quedan ${tras.length} anuladas, con su número del censo`);

  const conLasViejas = reconstruye(antes);
  ok(conLasViejas > 0,
     `el ataque reconstruye ${conLasViejas} de las ${antes.length} filas de antes,`
     + ` probando ${acciones.length} acciones por fila: la comprobación no es vacía`);

  const conLasNuevas = reconstruye(tras);
  ok(conLasNuevas === 0,
     `y ninguna de las ${tras.length} anuladas${conLasNuevas ? ` (salvo ${conLasNuevas})` : ''}`);

  const viejos = new Set(antes.map(f => f[5]));
  ok(tras.every(f => f[5] && !viejos.has(f[5])),
     'ninguna fila anulada conserva el par con el que se publicó');
  ok(tras.every(f => f[5] === par(f[4], f[3], f[1], f[2]) || tras.some(g => g[5] === f[5] && g[5] === par(g[4], g[3], g[1], g[2]))),
     'y el nuevo sale de lo que la fila anulada publica, como el de cualquier otra');
  const duelos = new Set(d.suyas.map(f => f.duelo));
  ok(new Set(tras.map(f => f[5])).size <= duelos.size && new Set(d.anuladas.map(f => f.duelo)).size === duelos.size,
     `y las anuladas siguen en sus ${duelos.size} duelos: el ordinal que las une no decía nada, y se queda como estaba`);

  // La cadena: cada fila conserva su hoja y su eslabón, las dos últimas
  // columnas, así que el acuse de cualquier voto, de antes o de después, sigue
  // en el libro. La anulada pierde su sal, y sin ella su hoja no se rehace
  // probando lo que decía, ni con el par que publicaba antes.
  const encadenadas = (filas) => filas.map(f => f.slice(7).join(' ')).join();
  ok(encadenadas(filasDe(d.tras)) === encadenadas(filasDe(d.antes)) && filasDe(d.antes).length === filasDe(d.tras).length,
     `y ninguna hoja ni ningún eslabón del libro cambia: los ${filasDe(d.tras).length} siguen, y con ellos los acuses de quienes votaron`);
  const hojaCon = (sal, accion, suPar) => huellaHex(`${sal}:"${accion}","${suPar}"`), parDeAntes = new Map(antes.map(f => [f[0], f[5]]));
  const deducible = tras.filter(f => acciones.some(a => hojaCon('', a, parDeAntes.get(f[0])) === f[7])).length;
  ok(antes.every(f => /^[0-9a-f]{32}$/.test(f[6]) && hojaCon(f[6], f[3], f[5]) === f[7]) && tras.every(f => f[6] === '') && deducible === 0,
     'las anuladas publican su hoja sin su sal, y probar las acciones no la rehace');

  // Ningún campo donde quepan la firma, los contendientes, quién ganó o la sal.
  const campos = [...new Set(d.anuladas.flatMap(f => Object.keys(f)))].sort().join();
  ok(d.anuladas.length === d.suyas.length && ['duelo,escrita,fechada,fila,hoja,n,tipo', 'duelo,fechada,fila,hoja,n,tipo'].includes(campos)
     && d.anuladas.every((f, i) => f.n === d.suyas[i].n && f.duelo === d.suyas[i].duelo && f.fechada === d.suyas[i].fechada)
     && !JSON.stringify(d.anuladas).includes(d.yo),
     `y lo guardado de cada una es su ordinal, su duelo, su hora, su fila del censo y su hoja, y nada más: ${campos}`);
  await p.close();
}

console.log('\n— Se van DOS de la misma casa, y los documentos siguen distinguiéndolas —');
{
  // Dos bajas en una casa dejan dos «Identidad olvidada», y resolver por nombre
  // da siempre la primera (ver `indiceDelCenso`). La atribución por nombre se
  // escribe a mano como control de que la comprobación no es vacía.
  const p = await ir('Participante', 'Clasificación');

  const d = await svc(p, (s, atrasarDuelo, atrasarSala, olvidarComo) => {
    const yo = s.miNombre();
    const suya = (u) => s.cuentasDe(s.casaActiva())[u.nombre]?.rol === 'Participante' && u.nombre !== yo;
    // Dos que publicaron y votaron (libro y contribuciones) y una tercera que no
    // publicó (censo).
    const conPub = s.participantes().filter(u => suya(u) && u.firmo === true && u.votosDados > 0).slice(0, 2);
    const sinPub = s.participantes().find(u => suya(u) && u.firmo === false);
    if (conPub.length < 2 || !sinPub) return { faltan: true };
    const van = [...conPub, sinPub];
    const antes = {
      quienes: van.map(u => ({ fila: u.id, nombre: u.nombre, publico: u.firmo })),
      autores: s._contribucionesNumeradas().map(x => ({ id: x.id, fila: s.numeroEnElCenso({ nombre: x.firmante }) })),
      libro: s.comicio(s.comicioActivo()).libro.map(l => ({ duelo: l.duelo, fila: s.numeroEnElCenso({ nombre: l.votante ?? 'Identidad olvidada', filaOlvidada: l.fila }) }))
    };
    for (const u of van) olvidarComo(s, u.nombre);
    return {
      antes,
      // Lo guardado tal cual: la autoría se resuelve aquí.
      censo: s.participantes().map(u => ({ fila: u.id, estable: u.fila, nombre: u.nombre, publico: u.firmo })),
      pubs: s._contribucionesNumeradas().map(x => ({ id: x.id, autor: x.firmante, sello: x.filaOlvidada })),
      // La anulada no guarda firma: se lee firmada por la identidad olvidada.
      filas: s.comicio(s.comicioActivo()).libro.map(l => ({ duelo: l.duelo, votante: l.votante ?? 'Identidad olvidada', sello: l.fila }))
    };
  });
  ok(!d.faltan, 'la casa tiene dos personas con actividad y una sin publicar para el caso');

  // Dos maneras de saber qué fila del censo firma algo: por el nombre, que es
  // el control, y por el sello si lo hay.
  const porNombre = (nombre) => (d.censo.find(u => u.nombre === nombre) || { fila: 0 }).fila;
  const porSello = (nombre, sello) => sello === undefined ? porNombre(nombre)
    : (d.censo.find(u => u.estable === sello) || { fila: 0 }).fila;

  const filasDe = (quien) => d.antes.libro.filter(l => l.fila === quien.fila).length;
  const reparto = (resolver) => d.antes.quienes.map(q => ({
    fila: q.fila, tenia: filasDe(q),
    hoy: d.filas.filter(l => resolver(l.votante, l.sello) === q.fila).length
  }));
  const viejo = reparto(porNombre), nuevo = reparto(porSello);

  const juntadas = viejo.filter(r => r.tenia !== r.hoy).length;
  ok(juntadas > 0,
     `resolviendo por el nombre, ${juntadas} de las ${viejo.length} filas del censo`
     + ` reciben una cuenta que no es la suya: ${viejo.map(r => `${r.tenia}→${r.hoy}`).join(', ')}`);
  ok(nuevo.every(r => r.tenia === r.hoy),
     `y con el sello cada una conserva exactamente las suyas: ${nuevo.map(r => r.hoy).join(', ')}`);

  const movidas = (resolver) => d.antes.autores.filter(a => {
    const hoy = d.pubs.find(x => x.id === a.id);
    return hoy && resolver(hoy.autor, hoy.sello) !== a.fila;
  }).length;
  ok(movidas(porNombre) > 0, `por el nombre, ${movidas(porNombre)} contribución cambia de autor al marcharse sus vecinas`);
  ok(movidas(porSello) === 0, 'y con el sello ninguna contribución cambia de autor');

  const publicaHoy = (fila) => d.censo.find(u => u.fila === fila).publico;
  const cambiadas = d.antes.quienes.filter(q => publicaHoy(q.fila) !== q.publico);
  ok(cambiadas.length === 0,
     '«¿ha publicado?» dice de cada una lo mismo que antes: '
     + d.antes.quienes.map(q => `fila ${q.fila} ${publicaHoy(q.fila)}`).join(', '));

  // El sello sobrevive a una recarga: un campo que la lectura de lo guardado no
  // conociera descartaría la sesión entera.
  await p.reload(); await quieto(p);
  const tras = await svc(p, (s) => ({
    sellosLibro: [...new Set(s.comicio(s.comicioActivo()).libro.filter(l => l.fila !== undefined).map(l => l.fila))].sort((a, b) => a - b),
    sellosPubs: s._contribucionesNumeradas().filter(x => x.filaOlvidada !== undefined).length,
    autores: s._contribucionesNumeradas().map(x => ({ id: x.id, fila: s.numeroEnElCenso({ nombre: x.firmante, filaOlvidada: x.filaOlvidada }) }))
  }));
  const esperados = [...new Set(d.filas.filter(l => l.sello !== undefined).map(l => l.sello))].sort((a, b) => a - b);
  ok(esperados.length > 0 && JSON.stringify(tras.sellosLibro) === JSON.stringify(esperados),
     `tras recargar, el libro conserva los ${esperados.length} sellos: ${esperados.join(', ')}`);
  ok(tras.sellosPubs === d.pubs.filter(x => x.sello !== undefined).length,
     `y las ${tras.sellosPubs} contribuciones retiradas siguen sabiendo de quién eran`);
  ok(tras.autores.every(a => {
    const antes = d.antes.autores.find(x => x.id === a.id);
    return !antes || antes.fila === a.fila;
  }), 'de modo que ninguna contribución cambia de autor al recargar la página');
  await p.close();
}

// Las filas de quien se va quedan como anuladas. Leídas como emparejamientos
// vacíos, el libro las contaría como duelos abandonados y, al compartir clave,
// como repeticiones.
console.log('\n— Los duelos anulados no pasan por duelos sin votar ni repetidos —');
{
  const p = await ir('Participante', 'Clasificación', '/#/auditoria#comparaciones');   // Puente Verde: la cuenta DEMO votó
  // El libro nombra a cada votante por su número del censo, que el olvido no
  // mueve: con él se filtran sus filas antes y después.
  const antes = await comp(p, (c) => {
    const numero = String(c.miNumero());
    const l = c.libro();
    return { numero, suyas: c.comparacionesLeidas().filter(v => v.votante === numero).length,
      sinVotar: l.sinVotar, anuladas: l.anuladas, repetidos: l.repetidos };
  }, 'app-comparaciones');
  ok(antes.suyas > 1 && antes.anuladas === 0 && antes.repetidos === 0,
     `la cuenta DEMO tiene ${antes.suyas} duelos en el libro, y ninguno anulado ni repetido`);
  ok(await svc(p, (s) => s.ejercerElOlvido() === 'ok'), 'y ejerce el derecho al olvido');

  await volverAEntrar(p, 'Anfitrión', 'Clasificación');
  await p.goto(URL + '/#/auditoria#comparaciones'); await quieto(p);
  const tras = await comp(p, (c) => {
    const l = c.libro();
    return { sinVotar: l.sinVotar, anuladas: l.anuladas, repetidos: l.repetidos, propias: l.propias,
      cumplen: l.reglas.every(r => r.cumple) };
  }, 'app-comparaciones');
  ok(tras.anuladas === antes.suyas, `el libro cuenta sus ${tras.anuladas} duelos como anulados`);
  ok(tras.sinVotar === antes.sinVotar,
     `y no como emparejamientos sin votar, que siguen siendo ${tras.sinVotar}`);
  ok(tras.repetidos === 0 && tras.propias === 0 && tras.cumplen,
     'ni como repetidos: las dos reglas del libro siguen cumplidas');
  ok(new RegExp(`${antes.suyas} duelos anulados por derecho al olvido`).test(await p.locator('main').innerText()),
     'y la cuenta que encabeza la tabla los nombra aparte');

  await comp(p, new Function('c', `c.filtrarPorVotante('${Number(antes.numero)}');`), 'app-comparaciones');
  await asentado(p, 500);
  const resumen = await comp(p, (c) => c.resumenFiltro(), 'app-comparaciones');
  ok(resumen === `0 votos emitidos y ${antes.suyas} duelos anulados por derecho al olvido`,
     `filtrados los suyos, la barra lo dice así: «${resumen}»`);
  const filas = await p.locator('app-tabla-comparaciones tbody tr').allInnerTexts();
  ok(filas.length === antes.suyas && filas.every(f => /anulado por derecho al olvido/.test(f) && !/sin votar/i.test(f)),
     `y cada una de sus ${filas.length} filas se lee «anulado», como en el documento, no «sin votar»`);
  await p.close();
}

// El censo se publica al abrirse la Votación. Quien se va antes sale de la
// lista provisional sin hueco ni sello, y se publica la lista ya limpia.
console.log('\n— Un olvido antes de la Votación no sella el censo provisional —');
{
  const p = await ir('Participante', 'Publicación');   // la Coral, con el comicio 2 en Publicación
  const antes = await svc(p, (s) => {
    s.activarConCodigo('123456');
    const yo = s.miNombre();
    return { yo, comicio: s.comicioActivo(), fase: s.fase(), verificada: s.miCuentaActivada(),
             delCenso: s._censoNumerado().some(u => u.nombre === yo), olvido: s.ejercerElOlvido() === 'ok' };
  });
  ok(antes.fase === 'Publicación' && antes.verificada && antes.delCenso && antes.olvido,
     `la cuenta DEMO, activada y del censo de la Coral, se va en ${antes.fase}`);

  await volverAEntrar(p, 'Gestor', 'Publicación');
  const tras = await svc(p, (s) => ({
    comicio: s.comicioActivo(), publico: s.censoPublico(), sello: s.comicio(s.comicioActivo()).congelacion, alterado: s.sellado('participantes').alterado,
    olvidadas: s.censoDeLaCasaDe(s.casaActiva()).filter(u => u.nombre === 'Identidad olvidada').length,
    censos: s.comiciosDe(s.casaActiva()).map(c => s.censoDelComicio(c.id).map(u => u.nombre))
  }));
  ok(tras.comicio === antes.comicio && !tras.publico, 'de vuelta en el mismo comicio, su censo sigue sin publicarse');
  ok(tras.sello === null && !tras.alterado, 'y la lista provisional no se congela, ni se avisa de que se alteró');
  ok(tras.olvidadas === 0 && tras.censos.every(c => !c.includes(antes.yo) && !c.includes('Identidad olvidada')),
     'la fila se retira sin dejar hueco en ninguno de los dos comicios de la casa');

  await p.getByRole('button', { name: /hasta que cambie la fase$/ }).click(); await asentado(p, 600);
  const votacion = await svc(p, (s) => ({ fase: s.fase(), publico: s.censoPublico(), alterado: s.sellado('participantes').alterado }));
  ok(votacion.fase === 'Votación' && votacion.publico && !votacion.alterado,
     'al abrirse la Votación se publica el censo, y su documento reproduce la huella que se publica');
  await p.goto(URL + '/#/auditoria#participantes'); await quieto(p);
  ok(!/alguien ejerció su derecho al olvido/.test(await p.locator('main').innerText()),
     'y Participantes no cuenta un olvido posterior a una publicación que no había ocurrido');
  await p.close();
}

// Una fila olvidada solo está en los comicios donde dejó hueco, no en uno de
// toda la casa cuyo censo aún no ha salido.
console.log('\n— Ni la fila olvidada entra en el censo de un comicio que aún no ha salido —');
{
  const p = await ir('Anfitrión', 'Votación');   // el Ateneo, con la asamblea en Votación
  ok(await svc(p, (s) => s.convocarComicio('Asamblea extraordinaria', s.iniciosConvocables('Europe/Madrid', 3)[0]) === 'ok'),
     'la Anfitriona del Ateneo convoca una asamblea extraordinaria, de toda la casa');
  await volverAEntrar(p, 'Participante', 'Votación');
  ok(await svc(p, (s) => { s.activarConCodigo('123456'); return s.ejercerElOlvido() === 'ok'; }),
     'la cuenta DEMO, del censo publicado de la asamblea, ejerce el olvido');
  await volverAEntrar(p, 'Anfitrión', 'Votación');
  const d = await svc(p, (s) => {
    const nueva = s.comiciosDe(s.casaActiva()).find(c => c.nombre === 'Asamblea extraordinaria');
    const fila = s.censoDeLaCasaDe(s.casaActiva()).find(u => u.nombre === 'Identidad olvidada');
    return { fase: s.faseDe(nueva.id),
             huecos: s.comiciosDe(s.casaActiva()).filter(c => c.congelacion?.censo.some(f => f.fila === fila?.id)).map(c => c.id),
             enLaAsamblea: s.censoDelComicio('1').some(u => u.nombre === 'Identidad olvidada'),
             enLaNueva: s.censoDelComicio(nueva.id).some(u => u.nombre === 'Identidad olvidada') };
  });
  ok(d.enLaAsamblea && JSON.stringify(d.huecos) === '["1"]',
     `la asamblea conserva su fila, y es el único censo que la cita: ${JSON.stringify(d.huecos)}`);
  ok(d.fase === 'Programado' && !d.enLaNueva,
     `y la asamblea extraordinaria, ${d.fase}, no cuenta en su censo a la identidad olvidada`);
  await p.close();
}

// El perfil promete que el nombre desaparece, también de las excepciones de
// los ámbitos.
console.log('\n— El nombre olvidado sale también de los ámbitos —');
{
  const p = await ir('Participante', 'Registro');   // el alta en el Club Alpino
  const d = await svc(p, (s) => {
    const yo = s.miNombre();
    const id = s.comicioActivo();
    // La excepción, como la dejaría la configuración del Anfitrión.
    s.enComicio(id, c => ({ ...c, ambito: { ...c.ambito, excluidos: [yo, 'Irene Sanz'] } }));
    // La marca de lectura de su buzón, a mano porque nadie le ha escrito aún;
    // con la forma real: de quién y de qué casa.
    const casa = s.casaActiva();
    const esSuya = (m, donde) => m.de === yo && m.alcance === donde;
    s.aparte.leido.update(m => [...m, { de: yo, alcance: casa, hasta: Date.now() }]);
    // Su cuenta en otra casa, que el olvido no alcanza, sigue con su buzón y su
    // sala de publicación.
    const otra = Object.values(s._comicios()).find(c => c.casa !== casa && s.cuentasDe(c.casa)[yo]);
    s.aparte.leido.update(m => [...m, { de: yo, alcance: otra.casa, hasta: 1 }]);
    s.enComicio(otra.id, c => ({ ...c, salasDeFirma: { ...c.salasDeFirma, [yo]: 1 } }));
    const marcada = s.aparte.leido().some(m => esSuya(m, casa));
    const olvido = s.ejercerElOlvido() === 'ok';
    return { yo, casa, olvido, marcada, ambito: s.comicio(id).ambito, sigueMarcada: s.aparte.leido().some(m => esSuya(m, casa)),
             otraMarca: s.aparte.leido().find(m => esSuya(m, otra.casa))?.hasta, otraSala: s.comicio(otra.id).salasDeFirma[yo] };
  });
  ok(d.olvido, `${d.yo} ejerce el olvido`);
  ok(!d.ambito.excluidos.includes(d.yo) && d.ambito.excluidos.includes('Irene Sanz'),
     'su nombre sale de las excepciones del ámbito, y las de los demás se quedan');
  ok(d.marcada && !d.sigueMarcada, 'y de las marcas de lectura de su buzón');
  ok(d.otraMarca === 1 && d.otraSala === 1,
     'pero no de su cuenta en otra casa: lo leído allí y su sala de publicación se quedan');
  await p.reload(); await quieto(p);
  ok(await svcCon(p, (s, casa) => !JSON.stringify({
       ambitos: s.comiciosDe(casa).map(c => c.ambito),
       cuentas: s.cuentasDe(casa), censo: s.censoDeLaCasaDe(casa)
     }).includes('Juan Bonito Bueno'), d.casa),
     'ni lo devuelve la sesión guardada de la casa al recargar');
  await p.close();
}

// El nombre es clave de roles, mensajes, excepciones, marcas de lectura,
// relojes y borradores. Se recorre todo lo que guarda la casa y lo que queda en
// la pestaña fuera de ella, también lo que otra persona dejó a medias, en vez de
// enumerar las claves.
console.log('\n— Y su nombre no queda en nada de lo que guarda la casa —');
for (const fase of ['Publicación', 'Clasificación']) {
  const p = await ir('Participante', fase);
  // En la Publicación, con la cuenta activada: sin ella la sala de publicación
  // no se abre, y no habría llave con su nombre que buscar. En la Clasificación
  // ya no se firma.
  if (fase === 'Publicación') {
    await p.goto(URL + '/#/panel'); await quieto(p);
    ok(await activarCuenta(p), 'en la Publicación, activa su cuenta, que es lo que deja abrir la sala de publicación');
  }
  const d = await svc(p, (s) => {
    const yo = s.miNombre(), org = s.casaActiva(), comicio = s.comicioActivo(), enFase = s.fase();
    // Lo que deja una visita: la sala de publicación abierta, un borrador y la
    // marca de lectura del buzón.
    s.abrirSalaDeFirma();
    const sala = Object.hasOwn(s.comicio(comicio).salasDeFirma, yo);
    s.guardarBorradorPropio('Un borrador que no llegó a firmarse.', s.borradorPropio()?.firma ?? null);
    s.aparte.leido.update(m => [...m, { de: yo, alcance: org, hasta: Date.now() }]);
    // Otra persona lo nombra en su contribución, y en lo que deja a medias.
    const nombra = s.comicio(comicio).contribuciones.find(x => x.estado === 'vigente' && x.firmante !== yo);
    s.enComicio(comicio, c => ({ ...c, contribuciones: c.contribuciones.map(x => x.id === nombra.id ? { ...x, texto: `${x.texto} Que lo coordine ${yo}.` } : x) }));
    const mia = s._sesion();
    s._sesion.set({ ...mia, nombre: nombra.firmante });
    s.guardarBorradorPropio(`Que lo coordine ${yo}.`, null);
    s.guardarBorradorDeMensaje(yo, `${yo}, ¿vienes a la sesión?`);
    s.guardarBorradorDeFormulario('aviso', `Las llaves las tiene ${yo}.`);
    s._sesion.set(mia);
    const deLaOtra = () => [s.aparte.borradores(), s.aparte.mensajes(), s.aparte.formularios()].map(l => l.filter(b => b.de === nombra.firmante).length).join();
    // Control: todas llevan el nombre.
    const llevaba = [s.estadoEntero(), s.aparte.borradores(), s.aparte.leido(), s.aparte.mensajes(), s.aparte.formularios()].every(v => JSON.stringify(v).includes(yo))
      && deLaOtra() === '1,1,1';
    const olvido = s.ejercerElOlvido() === 'ok';
    // Lo que guarda la casa, sin lo de las demás, donde sigue teniendo cuenta.
    const estado = s.estadoEntero();
    const deLaCasa = { ...estado, servicio: { ...estado.servicio,
      casas: { [org]: estado.servicio.casas[org] },
      comicios: Object.fromEntries(Object.entries(estado.servicio.comicios).filter(([, c]) => c.casa === org)),
      avisosApagados: estado.servicio.avisosApagados.filter(c => c.casa === org) } };
    const leidoEnLaCasa = s.aparte.leido().filter(m => m.alcance === org);
    const donde = [];
    const busca = (v, ruta) => {
      if (typeof v === 'string') { if (v.includes(yo)) donde.push(ruta); return; }
      if (Array.isArray(v)) return v.forEach((x, i) => busca(x, `${ruta}[${i}]`));
      if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) {
        if (k.includes(yo)) donde.push(`${ruta} (clave)`);
        busca(x, `${ruta}.${k}`);
      }
    };
    busca(deLaCasa, 'estado');
    busca(s.aparte.borradores(), 'borradores');
    busca(leidoEnLaCasa, 'leído');
    busca(s.aparte.mensajes(), 'mensajes a medio escribir');
    busca(s.aparte.formularios(), 'formularios a medio rellenar');
    const tachada = s.comicio(comicio).contribuciones.find(x => x.id === nombra.id)?.texto.endsWith('Que lo coordine Identidad olvidada.');
    return { yo, fase: enFase, sala, llevaba, olvido, tachada, autora: nombra.firmante, siguen: deLaOtra() === '1,1,1',
      donde: donde.slice(0, 5), n: donde.length };
  });
  if (fase === 'Publicación') ok(d.sala, `y la sala de publicación se abre de verdad, con su nombre en la llave`);
  ok(d.tachada && d.siguen, `${d.autora} lo nombraba en su contribución, y allí queda tachado; y lo que dejó a medias sigue siendo suyo`);
  ok(d.llevaba && d.olvido, `en ${d.fase}, ${d.yo} está en el estado, en un borrador y en su buzón, y ejerce el olvido`);
  ok(d.n === 0, `y su nombre no queda en nada de lo que guarda la casa${d.n ? `: ${d.n} sitios, como ${d.donde.join(', ')}` : ''}`);
  await p.close();
}

// Tampoco dentro de lo que escribe la casa: su nombre, el de un comicio o un
// vínculo. El vínculo cambia a la vez en las filas, los ámbitos y los censos
// fijados, y un censo publicado que lo lleva conserva sus números y su
// huella, aunque ella no esté en él. Y el correo entre el personal del
// servicio, que no es de ninguna casa, también pierde su nombre.
console.log('\n— Ni en los nombres y vínculos que escribe la casa, ni en el correo del personal —');
{
  const p = await ir('Anfitrión', 'Publicación');   // Rosa Iglesias, en la Coral
  const nombra = await svc(p, (s) => {
    const casa = s.casaActiva();
    const junta = Object.values(s._comicios()).find(c => c.casa === casa && c.id !== s.comicioActivo()).id;
    return { casa, hecho: [s.renombrarComicio('Repertorio de Nuria Cano') === 'ok', s.renombrarCasa('Coral de Nuria Cano') === 'ok',
      s.cotejarVinculo('Ismael Prat', 'Equipo de Nuria Cano') === 'ok',
      s.declararAmbito(junta, { vinculos: ['Equipo de Nuria Cano', 'Secretaría', 'Dirección musical'], incluidos: [], excluidos: [] }) === 'ok'] };
  });
  ok(nombra.hecho.every(Boolean),
     'la Anfitriona de la Coral nombra a Nuria Cano en el comicio, en la casa, en el vínculo de Ismael Prat y en el ámbito de la Junta');
  await volverAEntrar(p, 'Propietario');
  const carta = await svc(p, (s) => {
    const enviada = s.enviar('Miguel Serrano', 'Revisa la queja de Nuria Cano, de la Coral.', 'tecnicos') === 'ok';
    const esLaCarta = (m) => m.cuerpo.startsWith('Revisa la queja de');
    return { enviada, delServicio: s.correoEntreElPersonal().some(esLaCarta),
             deUnaCasa: Object.values(s._casas()).some(c => s.correoDe(c.id).some(esLaCarta)) };
  });
  ok(carta.enviada && carta.delServicio && !carta.deUnaCasa,
     'la Dirección escribe al Técnico sobre ella, y la carta se guarda en el correo del servicio, que no es de ninguna casa');
  await volverAEntrar(p, 'Anfitrión', 'Publicación');
  const d = await svc(p, (s, atrasarDuelo, atrasarSala, olvidarComo) => {
    const casa = s.casaActiva(), repertorio = s.comicioActivo();
    const junta = Object.values(s._comicios()).find(c => c.casa === casa && c.id !== repertorio).id;
    // Doce días después, el Repertorio ha concluido y la Junta vota, con su
    // censo fijado: Ismael Prat, con su vínculo, está en él; Nuria Cano, no.
    s.viajarDias(12);
    const fases = [s.faseDe(repertorio), s.faseDe(junta)];
    s.entrarEnComicio(junta);
    const numeros = () => JSON.stringify(s._censoNumerado().map(u => [u.id, u.nombre]));
    const ismael = () => s._censoNumerado().find(u => u.nombre === 'Ismael Prat')?.vinculo;
    const antes = { numeros: numeros(), huella: s.sellado('participantes').publicada, ismael: ismael(),
      nuria: s._censoNumerado().some(u => u.nombre === 'Nuria Cano') };
    const olvido = olvidarComo(s, 'Nuria Cano');
    const despues = { numeros: numeros(), huella: s.sellado('participantes').publicada, alterado: s.sellado('participantes').alterado, ismael: ismael() };
    const fila = s.censoDeLaCasaDe(casa).find(u => u.nombre === 'Ismael Prat');
    const deLaJunta = s.comicio(junta);
    const vinculos = { fila: fila.vinculo, ambito: deLaJunta.ambito.vinculos, fijado: deLaJunta.congelacion.censo.find(f => f.fila === fila.id).vinculo };
    s.entrarEnComicio(repertorio);
    const cabecera = s.sellado('comparaciones').csv.split('\n').filter(l => l.startsWith('#'));
    const nombres = { casa: s.nombreDeLaCasa(), comicio: s.nombreDelComicio(), sello: s.selloComparaciones(),
      acta: s.actasDe(s.comicioActivo()).some(a => a.accion === 'Renombra el comicio «Repertorio de temporada» como «Repertorio de Identidad olvidada»') };
    // Lo que guarda la casa, sin lo de las demás, y la carta de la Dirección.
    const estado = s.estadoEntero();
    const deLaCasa = { casa: estado.servicio.casas[casa],
      comicios: Object.values(estado.servicio.comicios).filter(c => c.casa === casa) };
    const cartaHoy = s.correoEntreElPersonal()
      .find(m => m.para === 'Miguel Serrano' && m.cuerpo.startsWith('Revisa la queja de'))?.cuerpo;
    s.entrarEnComicio(junta);
    return { fases, antes, olvido, despues, vinculos, cabecera, nombres, queda: JSON.stringify(deLaCasa).includes('Nuria Cano'),
             carta: cartaHoy };
  });
  ok(d.fases.join() === 'Clasificación,Votación' && d.antes.ismael === 'Equipo de Nuria Cano' && !d.antes.nuria,
     'doce días después el Repertorio ha concluido y la Junta vota: su censo lleva a Ismael Prat con ese vínculo, y a ella no');
  ok(d.olvido && !d.queda, 'Nuria Cano ejerce el olvido, y su nombre no queda en nada de lo que guarda la casa');
  ok(d.nombres.casa === 'Coral de Identidad olvidada' && d.nombres.comicio === 'Repertorio de Identidad olvidada' && d.nombres.acta,
     'ni en el nombre de la casa ni en el del comicio, que dicen lo mismo que su acta');
  ok(d.vinculos.fila === 'Equipo de Identidad olvidada' && d.vinculos.ambito.includes('Equipo de Identidad olvidada')
     && d.vinculos.fijado === 'Equipo de Identidad olvidada' && d.despues.ismael === 'Equipo de Identidad olvidada',
     'el vínculo de Ismael Prat cambia a la vez en su fila, en el ámbito de la Junta, en su censo fijado y en el que se publica');
  ok(d.despues.numeros === d.antes.numeros && d.despues.huella === d.antes.huella && d.despues.alterado,
     'y la Junta no renumera a nadie: su huella publicada se queda, y el censo de hoy ya no la da');
  ok(d.cabecera[0] === '#,"comparaciones · Repertorio de Identidad olvidada · Coral de Identidad olvidada"'
     && !d.cabecera.some(l => /se llamaba/.test(l)) && d.cabecera.includes(`#,"– ${NOMBRE_TACHADO_EN_EL_LIBRO}"`)
     && d.nombres.sello?.comicio === 'Repertorio de Identidad olvidada'
     && d.nombres.sello?.casa === 'Coral de Identidad olvidada',
     'el libro del Repertorio la tacha en su cabecera y en su sello, y lo dice sin darlo por un cambio de nombre');
  ok(d.carta === 'Revisa la queja de Identidad olvidada, de la Coral.',
     `y la carta de la Dirección al Técnico, que no es de ninguna casa, también la pierde: «${d.carta}»`);
  await p.goto(URL + '/#/auditoria#participantes'); await quieto(p);
  const porque = (await p.locator('app-participantes [data-huella-cambiada]').textContent() ?? '').replace(/\s+/g, ' ');
  ok(/Donde figuraba su nombre, en su puesto o dentro de un vínculo, queda una identidad olvidada/.test(porque),
     'el censo de la Junta explica por qué su huella cambió, aunque ella no estuviera en él');
  await p.close();
}

// La cuenta de la DEMO no ha cotejado a nadie. Un Gestor relevado, sí: su
// nombre está en las cuentas que cotejó, en los códigos que emitió y en lo que
// cuenta la cola, que no son actas, pero lo publican igual.
console.log('\n— Ni en las cuentas que cotejó, si fue Gestor —');
{
  const p = await ir('Anfitrión', 'Publicación');   // Rosa Iglesias, en la Coral
  const d = await svc(p, (s, atrasarDuelo, atrasarSala, olvidarComo) => {
    const quien = 'Tomás Vela';
    const casa = s.casaActiva();
    const releva = s.nombrar(casa, quien, 'Participante') === 'ok';
    const cuentas = () => s.cuentasDe(casa);
    const cotejadas = Object.entries(cuentas()).filter(([n, c]) => n !== quien
      && [c.emitidoPor, c.cotejadaPor, c.declinadaPor].includes(quien)).map(([n]) => n);
    const olvido = olvidarComo(s, quien);
    const enLaCasa = JSON.stringify({ casa: s.casa(casa), comicios: s.comiciosDe(casa) });
    return { releva, cotejadas, olvido, queda: enLaCasa.includes(quien),
             juan: cuentas()['Juan Bonito Bueno'], nuria: cuentas()['Nuria Cano'] };
  });
  ok(d.releva && d.cotejadas.length >= 3, `la Anfitriona releva a Tomás Vela, que cotejó a ${d.cotejadas.join(', ')}`);
  ok(d.olvido && !d.queda, 'él ejerce el olvido, y su nombre no queda en las cuentas, el censo ni las actas de la casa');
  ok(d.juan?.emitidoPor === 'Identidad olvidada' && d.juan?.codigo === '123456' && d.nuria?.cotejadaPor === 'Identidad olvidada',
     'el código que emitió y las activaciones de las que respondió quedan a nombre de la identidad olvidada, sin perder el código');
  await volverAEntrar(p, 'Anfitrión', 'Publicación');
  await p.goto(URL + '/#/verificacion'); await quieto(p);
  const cola = (await p.locator('main').innerText()).replace(/\s+/g, ' ');
  ok(!cola.includes('Tomás Vela') && /cotejada por Identidad olvidada/.test(cola),
     'y la cola de Verificación ya no lo nombra junto a quien cotejó');
  await p.close();
}

// Lo pegado de otro sitio puede traer la tilde suelta: se lee y se guarda como
// lo tecleado, con la tilde compuesta (`enUnaLinea`). Si no, el olvido, que
// busca el nombre letra a letra, no lo encontraría.
console.log('\n— Ni en lo que se escribió pegando su nombre con la tilde suelta —');
{
  const p = await ir('Anfitrión', 'Publicación');   // Rosa Iglesias, en la Coral
  const d = await svc(p, (s, atrasarDuelo, atrasarSala, olvidarComo) => {
    const quien = 'Tomás Vela', pegado = quien.normalize('NFD');
    const hecho = [pegado !== quien, s.nombrar(s.casaActiva(), quien, 'Participante') === 'ok',
      s.enviar('Nuria Cano', `Habla con ${pegado}, de la secretaría.`, 'participantes') === 'ok',
      s.renombrarComicio(`Repertorio de ${pegado}`) === 'ok', s.renombrarCasa(`Coral de ${pegado}`) === 'ok',
      s.cotejarVinculo('Ismael Prat', `Equipo de ${pegado}`) === 'ok'];
    const olvido = olvidarComo(s, quien);
    const casa = s.casaActiva(), estado = s.estadoEntero();
    const deLaCasa = JSON.stringify({ ...estado, servicio: { ...estado.servicio,
      casas: { [casa]: estado.servicio.casas[casa] },
      comicios: Object.fromEntries(Object.entries(estado.servicio.comicios).filter(([, c]) => c.casa === casa)) } });
    return { hecho, olvido, queda: deLaCasa.normalize('NFC').includes(quien), casa: s.nombreDeLaCasa(),
      comicio: s.nombreDelComicio(), vinculo: s.censoDeLaCasaDe(casa).find(u => u.nombre === 'Ismael Prat')?.vinculo,
      carta: s.correoDe(casa).find(m => m.para === 'Nuria Cano' && m.cuerpo.startsWith('Habla con'))?.cuerpo };
  });
  ok(d.hecho.every(Boolean),
     'la Anfitriona releva a Tomás Vela y, pegando su nombre con la tilde suelta, escribe de él, renombra el comicio y la casa y coteja un vínculo');
  ok(d.olvido && !d.queda, 'él ejerce el olvido, y su nombre no queda en nada de lo que guarda la casa, de ninguna de las dos maneras');
  ok(d.carta === 'Habla con Identidad olvidada, de la secretaría.' && d.casa === 'Coral de Identidad olvidada'
     && d.comicio === 'Repertorio de Identidad olvidada' && d.vinculo === 'Equipo de Identidad olvidada',
     `la carta, los dos nombres y el vínculo lo tachan como si se hubiera tecleado: «${d.carta}»`);
  await p.close();
}

// Lo que guarda la casa puede nombrar a alguien de otra, cuyo nombre contiene el
// suyo: se amparan los censos de todas las casas (`amparados`).
console.log('\n— Ni tacha el nombre de alguien de otra casa que contiene el suyo —');
{
  const p = await ir('Anfitrión', 'Publicación');   // Rosa Iglesias, en la Coral
  const d = await svc(p, (s, atrasarDuelo, atrasarSala, olvidarComo) => {
    const quien = 'Nuria Cano', ajena = 'Nuria Cano Ruiz';
    const casa = s.casaActiva(), comicio = s.comicioActivo();
    const club = Object.values(s._casas()).find(o => o.nombre === 'Club Alpino Brezalta').id;
    s.enCasa(club, c => ({ ...c, miembros: [...c.miembros,
      { id: Math.max(...c.miembros.map(m => m.id)) + 1, nombre: ajena, vinculo: 'General', rol: 'Participante', alta: { estado: 'VERIFICADA' } }] }));
    const carta = s.enviar('Ismael Prat', `${ajena}, del Club Alpino, viene al ensayo; ${quien}, no.`, 'participantes') === 'ok';
    const nombra = s.comicio(comicio).contribuciones.find(x => x.estado === 'vigente' && x.firmante !== quien);
    s.enComicio(comicio, c => ({ ...c, contribuciones: c.contribuciones.map(x => x.id === nombra.id ? { ...x, texto: `${x.texto} Que lo cuente ${ajena}.` } : x) }));
    const olvido = olvidarComo(s, quien);
    return { carta, olvido, autora: nombra.firmante,
      mensaje: s.correoDe(casa).find(m => m.para === 'Ismael Prat' && m.cuerpo.includes('viene al ensayo'))?.cuerpo,
      contribucion: s.comicio(comicio).contribuciones.find(x => x.id === nombra.id)?.texto };
  });
  ok(d.carta && d.olvido, 'Nuria Cano ejerce el olvido; la Anfitriona había escrito de ella y de Nuria Cano Ruiz, del Club Alpino');
  ok(d.mensaje === 'Nuria Cano Ruiz, del Club Alpino, viene al ensayo; Identidad olvidada, no.',
     `la carta tacha solo a quien se va: «${d.mensaje}»`);
  ok(d.contribucion?.endsWith('Que lo cuente Nuria Cano Ruiz.'),
     `y la contribución de ${d.autora}, que nombra a la del Club Alpino, la deja entera`);
  await p.close();
}

// El correo que se cruza el personal del servicio no es de ninguna casa: lo
// guarda el servicio. Quien fue Técnico lo deja al ejercer el olvido, sin su
// nombre, y se lleva su marca de lectura del buzón del servicio y sus avisos.
// Lo que eran las dos partes al escribirse queda con cada mensaje: el relevo no
// lo rotula con una casa.
console.log('\n— Quien fue Técnico deja su correo de servicio, sin su nombre —');
{
  const p = await ir('Propietario');
  const antes = await svc(p, (s) => {
    const quien = 'Ismael Prat', direccion = s.miNombre();
    const coral = Object.values(s._casas()).find(o => o.nombre === 'Coral de Torrecierzo').id;
    const hecho = [s.nombrar(coral, quien, 'Técnico') === 'ok', s.enviar(quien, 'Bienvenido al servicio.', 'tecnicos') === 'ok'];
    // Ya Técnico, lee su buzón, apaga sus avisos y contesta sin visita.
    s._sesion.update(z => ({ ...z, nombre: quien, puesto: 'Técnico' }));
    s.marcarBuzonLeido(); s.alternarAvisosPorCorreo();
    hecho.push(s.enviar(direccion, 'Gracias: ya puedo atender casas.', 'propietario') === 'ok');
    s._sesion.update(z => ({ ...z, nombre: direccion, puesto: 'Propietario' }));
    hecho.push(s.nombrar(coral, quien, 'Participante') === 'ok');
    const suyo = s.mensajesDelServicio().filter(m => m.de === quien || m.para === quien);
    const esSuyo = (m) => m.de === quien || m.para === quien;
    return { hecho, n: suyo.length, delServicio: s.correoEntreElPersonal().filter(esSuyo).length,
      deUnaCasa: Object.values(s._casas()).flatMap(c => s.correoDe(c.id)).filter(esSuyo).length,
      rotulos: [...new Set(suyo.map(m => m.organizacion))].join(),
      leido: s.aparte.leido().some(m => m.de === quien),
      avisos: s._avisosApagados().some(c => c.nombre === quien) };
  });
  ok(antes.hecho.every(Boolean) && antes.n === 2 && antes.delServicio === 2 && antes.deUnaCasa === 0,
     'la Dirección nombra Técnico a Ismael Prat, de la Coral, se escriben, y su correo lo guarda el servicio, no una casa');
  ok(antes.rotulos === 'Servicio Zovilop', `relevado, la Dirección lo sigue leyendo como correo del servicio: «${antes.rotulos}»`);
  ok(antes.leido && antes.avisos, 'siendo Técnico leyó su buzón y apagó los avisos');
  await volverAEntrar(p, 'Anfitrión', 'Publicación');   // la Coral
  const d = await svc(p, (s, atrasarDuelo, atrasarSala, olvidarComo) => {
    const quien = 'Ismael Prat';
    const olvido = olvidarComo(s, quien);
    const correo = [...s.correoEntreElPersonal(), ...Object.values(s._casas()).flatMap(c => s.correoDe(c.id))];
    const sinNombre = s.correoEntreElPersonal().filter(m => m.de === 'Identidad olvidada' || m.para === 'Identidad olvidada');
    return { olvido, correo: correo.filter(m => m.de === quien || m.para === quien || m.cuerpo.includes(quien)).length,
      quedan: sinNombre.map(m => m.cuerpo).sort().join(' | '),
      leido: s.aparte.leido().some(m => m.de === quien),
      avisos: s._avisosApagados().some(c => c.nombre === quien) };
  });
  ok(d.olvido && d.correo === 0, 'ya Participante, ejerce el olvido, y su nombre no queda en ningún mensaje');
  ok(d.quedan === 'Bienvenido al servicio. | Gracias: ya puedo atender casas.',
     `y su correo de Técnico se queda en el servicio, con la identidad olvidada en su lugar: «${d.quedan}»`);
  ok(!d.leido && !d.avisos, 'con su marca de lectura del buzón del servicio y sus avisos apagados');
  await p.close();
}

// La marca del olvido es siempre la misma: dos vínculos que nombran a dos
// personas que se van se fundirían en uno, y dos comicios o dos casas se
// llamarían igual. El que chocaría lleva un número (`tachadosDistintos`).
console.log('\n— Dos olvidos no funden dos vínculos en uno ni repiten un nombre —');
{
  const p = await ir('Anfitrión', 'Votación');   // Lucía Méndez, en el Ateneo
  const ateneo = await svc(p, (s, atrasarDuelo, atrasarSala, olvidarComo) => {
    const casa = s.casaActiva(), hecho = s.renombrarCasa('Peña de Juan Pérez') === 'ok';
    return { hecho, olvido: olvidarComo(s, 'Juan Pérez'), nombre: Object.values(s._casas()).find(o => o.id === casa)?.nombre };
  });
  ok(ateneo.hecho && ateneo.olvido && ateneo.nombre === 'Peña de Identidad olvidada',
     'el Ateneo, renombrado «Peña de Juan Pérez», queda como «Peña de Identidad olvidada» tras el olvido de Juan Pérez');
  await volverAEntrar(p, 'Anfitrión', 'Publicación');   // Rosa Iglesias, en la Coral
  const d = await svc(p, (s, atrasarDuelo, atrasarSala, olvidarComo) => {
    const casa = s.casaActiva(), repertorio = s.comicioActivo();
    const junta = Object.values(s._comicios()).find(c => c.casa === casa && c.id !== repertorio).id;
    const hecho = [s.renombrarComicio('Repertorio de Nuria Cano') === 'ok', s.renombrarCasa('Peña de Nuria Cano') === 'ok',
      s.cotejarVinculo('Juan Bonito Bueno', 'Equipo de Nuria Cano') === 'ok', s.cotejarVinculo('Tomás Vela', 'Equipo de Ismael Prat') === 'ok',
      s.declararAmbito(junta, { vinculos: ['Equipo de Nuria Cano'], incluidos: [], excluidos: [] }) === 'ok',
      s.entrarEnComicio(junta), s.renombrarComicio('Repertorio de Ismael Prat') === 'ok'];
    // El censo de la Junta, que sigue en Verificación.
    const censo = () => s._censoNumerado().map(u => u.nombre).join();
    const censos = [censo()], olvidos = [];
    for (const quien of ['Nuria Cano', 'Ismael Prat']) { olvidos.push(olvidarComo(s, quien)); censos.push(censo()); }
    return { hecho, olvidos, censos, fase: s.faseDe(junta), ambito: s.comicio(junta).ambito.vinculos,
      vinculos: ['Juan Bonito Bueno', 'Tomás Vela'].map(n => s.censoDeLaCasaDe(casa).find(u => u.nombre === n)?.vinculo),
      comicios: Object.values(s._comicios()).filter(c => c.casa === casa).map(c => c.nombre), casas: Object.values(s._casas()).map(o => o.nombre),
      casa: s.nombreDeLaCasa(), renombrable: s.motivoSinRenombrarComicio(s.nombreDelComicio()) };
  });
  ok(d.hecho.every(Boolean) && d.fase === 'Verificación' && d.censos[0] === 'Juan Bonito Bueno',
     'la Anfitriona de la Coral coteja «Equipo de Nuria Cano» a Juan Bonito Bueno y «Equipo de Ismael Prat» a Tomás Vela, y ciñe la Junta al primero');
  ok(d.olvidos.every(Boolean) && d.censos.every(c => c === 'Juan Bonito Bueno'),
     `Nuria Cano y después Ismael Prat ejercen el olvido, y nadie entra ni sale de la Junta: ${d.censos.join(' | ')}`);
  ok(d.vinculos[0] === 'Equipo de Identidad olvidada' && d.vinculos[1] === 'Equipo de Identidad olvidada (2)'
     && d.ambito.join() === 'Equipo de Identidad olvidada',
     `los dos vínculos siguen siendo distintos: «${d.vinculos[0]}» y «${d.vinculos[1]}»`);
  ok(d.comicios.join(' | ') === 'Repertorio de Identidad olvidada | Repertorio de Identidad olvidada (2)' && d.renombrable === null,
     `los dos comicios no se llaman igual («${d.comicios.join('», «')}»), y la Junta se sigue configurando con el suyo`);
  ok(d.casa === 'Peña de Identidad olvidada (2)' && new Set(d.casas).size === d.casas.length,
     `ni dos casas: la Coral queda como «${d.casa}», frente a la que fue el Ateneo`);
  await p.close();
}

// El olvido alarga lo que nombra a quien se va. Un vínculo declarado que pasa
// así de su tope no se coteja con el código: la fila lo dice, y cotejado antes
// otro, el código sale.
console.log('\n— El vínculo que el olvido alarga se coteja antes de emitir el código —');
{
  const p = await ir('Anfitrión', 'Registro');   // Marcos Belda, en el Club Alpino
  const quien = 'Juan Bonito Bueno';
  const d = await svcCon(p, (s, clave, atrasarDuelo, atrasarSala, olvidarComo) => {
    const quien = 'Juan Bonito Bueno', comicio = s.comicioActivo(), declarado = 'Avalada por Irene Sanz en la asamblea...';
    const hecho = [declarado.length === 40, s.nombrar(s.casaDelComicio(comicio), 'Irene Sanz', 'Participante') === 'ok'];
    s.cerrarSesion(); hecho.push(s.crearCuenta(declarado, comicio, clave) === 'ok');
    s.cerrarSesion(); s.entrarConRol('Anfitrión', comicio);
    const olvido = olvidarComo(s, 'Irene Sanz');
    const actas = s.registro().length;
    return { hecho, olvido, yo: s.miNombre(), declarado: s.censoDeLaCasaDe(s.casaActiva()).find(u => u.nombre === quien)?.vinculoDeclarado,
      motivo: s.motivoSinCodigo(quien), codigo: s.emitirCodigo(quien), estado: s.estadoDeLaCuenta(quien).estado,
      actas: s.registro().length - actas };
  }, CLAVES.Registro);
  ok(d.hecho.every(Boolean) && d.olvido && d.declarado === 'Avalada por Identidad olvidada en la asamblea...',
     `${quien} se da de alta en el Club Alpino avalado por Irene Sanz, en 40 caracteres, y tras su olvido el vínculo tiene ${d.declarado?.length}`);
  ok(d.yo === 'Marcos Belda' && d.motivo === 'largo' && d.codigo === '' && d.estado === 'PENDIENTE' && d.actas === 0,
     `para ${d.yo}, el código no se emite («${d.motivo}»), y no queda escrito nada`);
  await p.goto(URL + '/#/verificacion'); await quieto(p);
  const fila = p.locator('tbody tr').filter({ hasText: quien });
  ok(await fila.locator('[data-vinculo-por-cotejar]').count() === 1 && await fila.getByRole('button', { name: /^Emitir código/ }).count() === 0,
     'su fila de Verificación pide cotejar antes su vínculo, sin el botón de emitir');
  const despues = await svc(p, (s) => ({ cotejo: s.cotejarVinculo('Juan Bonito Bueno', 'General'),
    motivo: s.motivoSinCodigo('Juan Bonito Bueno'), codigo: s.emitirCodigo('Juan Bonito Bueno') }));
  ok(despues.cotejo === 'ok' && despues.motivo === null && /^\d{6}$/.test(despues.codigo),
     `cotejado antes como «General», el código sale (${despues.codigo})`);
  await p.close();
}

// Y el nombre de un comicio que el olvido alarga no se vuelve a juzgar mientras
// no cambie: el comicio se sigue configurando, y lo tecleado a medias vuelve.
console.log('\n— El comicio cuyo nombre alarga el olvido se sigue configurando —');
{
  const p = await ir('Anfitrión', 'Votación');   // Lucía Méndez, en el Ateneo
  const nombre = 'Asamblea de homenaje a Juan Pérez, otoño 2026';
  const d = await svc(p, (s) => {
    const hecho = [s.entrarEnComicio('5'), s.renombrarComicio('Asamblea de homenaje a Juan Pérez, otoño 2026') === 'ok'];
    const propia = s._sesion();
    s._sesion.set({ ...propia, nombre: 'Juan Pérez', puesto: 'Participante' });
    hecho.push(s.ejercerElOlvido() === 'ok');
    s._sesion.set(propia);
    hecho.push(s.comicioActivo() === '5');
    const hoy = s.nombreDelComicio();
    return { hecho, fase: s.fase(), hoy, motivo: s.motivoSinRenombrarComicio(hoy),
      otro: s.motivoSinRenombrarComicio(hoy + ' bis'), umbral: s.config().umbralParticipacion };
  });
  ok(d.hecho.every(Boolean) && d.fase === 'Publicación' && d.hoy === 'Asamblea de homenaje a Identidad olvidada, otoño 2026',
     `la comisión del Ateneo, llamada «${nombre}», pasa a tener ${d.hoy.length} caracteres tras el olvido de Juan Pérez`);
  ok(d.motivo === null && d.otro === 'nombre-largo', 'su nombre no se vuelve a juzgar, y uno nuevo tan largo sigue sin caber');
  await p.goto(URL + '/#/espacio'); await quieto(p);
  await p.waitForFunction(() => (document.querySelector('#nombre-del-comicio')?.value ?? '') !== '');
  await p.locator('#umbral-de-participacion').fill(String(d.umbral + 10));
  await p.goto(URL + '/#/panel-anfitrion'); await quieto(p);
  await p.goto(URL + '/#/espacio'); await quieto(p);
  await p.waitForFunction(() => (document.querySelector('#nombre-del-comicio')?.value ?? '') !== '');
  const vuelta = await p.evaluate(() => ({ nombre: document.querySelector('#nombre-del-comicio').value,
    umbral: document.querySelector('#umbral-de-participacion').value,
    aviso: document.querySelector('[data-borrador="comicio"]')?.textContent ?? '' }));
  ok(vuelta.nombre === d.hoy && vuelta.umbral === String(d.umbral + 10) && /Cambios sin guardar/.test(vuelta.aviso),
     `el umbral tecleado a medias, ${vuelta.umbral}, vuelve al salir y volver, con su aviso`);
  const antes = await svc(p, (s) => s.registro().length);
  await p.getByRole('button', { name: 'Guardar este comicio', exact: true }).click();
  await p.locator('[data-resultado="comicio"]').getByText(/^Comicio guardado/).waitFor();
  const guardado = await svc(p, (s) => ({ umbral: s.config().umbralParticipacion, nombre: s.nombreDelComicio(),
    actas: s.registro().map(a => a.accion) }));
  const nuevas = guardado.actas.slice(antes);
  ok(guardado.umbral === d.umbral + 10 && guardado.nombre === d.hoy && nuevas.length > 0 && !nuevas.some(a => a.startsWith('Renombra')),
     `y se guarda, con su acta y sin renombrar el comicio: «${nuevas.join(' · ')}»`);
  await p.close();
}

// Con un rol de confianza no se ejerce hasta el relevo (`motivoSinOlvidarse`):
// la sala de publicación cerrada no le dice «Conservas tu derecho al olvido».
// Lo diga como lo diga, su enlace lleva a la sección del perfil que nombra, la
// última, y no arriba.
console.log('\n— La sala cerrada no promete el olvido a quien tiene un rol de confianza —');
{
  const p = await ir('Anfitrión', 'Clasificación');
  const alOlvido = async () => {
    await p.locator('main').getByRole('link', { name: 'derecho al olvido', exact: true }).click(); await quieto(p);
    return p.evaluate(() => {
      const f = document.activeElement, r = f.getBoundingClientRect();
      return { ruta: location.hash.split('#')[1], foco: f.textContent.trim(), seVe: r.top >= 0 && r.bottom <= innerHeight };
    });
  };
  const enSuSeccion = (d) => d.ruta === '/mi-perfil' && d.foco === 'Derecho al olvido' && d.seVe;
  await svc(p, (s) => s.cambiarModoParticipacion(true));
  await p.goto(URL + '/#/publicar'); await quieto(p);
  const conRol = (await p.locator('main').innerText()).replace(/\s+/g, ' ');
  ok(/Para ejercer tu derecho al olvido, antes han de relevarte como Anfitrión\./.test(conRol) && !/Conservas tu derecho al olvido/.test(conRol),
     'en el modo participación, la Anfitriona lee que antes han de relevarla, como en su perfil');
  const suyo = await alOlvido();
  ok(enSuSeccion(suyo), `  y «derecho al olvido» lleva a su sección del perfil, con el foco en su título: ${JSON.stringify(suyo)}`);
  await volverAEntrar(p, 'Participante', 'Clasificación');
  await p.goto(URL + '/#/publicar'); await quieto(p);
  ok(/Conservas tu derecho al olvido\./.test((await p.locator('main').innerText()).replace(/\s+/g, ' ')),
     'y quien solo participa lo conserva');
  const deQuienParticipa = await alOlvido();
  ok(enSuSeccion(deQuienParticipa), `  y el enlace lleva también a su sección: ${JSON.stringify(deQuienParticipa)}`);
  await p.close();
}

// Quien es Técnico en una casa puede tener cuenta en otra, como Participante.
// Desde ella no ejerce el olvido: firmaría con la identidad olvidada sus
// visitas, despliegues y nombramientos, la constancia de quién atendió cada
// casa. Primero ha de relevarlo la Dirección, como dice su manual.
console.log('\n— Quien es Técnico en una casa no ejerce el olvido desde su cuenta en otra —');
{
  const p = await ir('Participante', 'Clasificación');   // Puente Verde
  const d = await svc(p, (s) => {
    const tecnico = 'Miguel Serrano';   // Técnico del Ateneo
    s.enCasa(s.casaActiva(), _c => ({ ..._c, miembros: [..._c.miembros,
      { id: Math.max(..._c.miembros.map(m => m.id)) + 1, nombre: tecnico, vinculo: 'General', rol: 'Participante', alta: { estado: 'VERIFICADA' } }] }));
    s._sesion.update(z => ({ ...z, nombre: tecnico }));
    const actas = s.registro().length;
    return { tecnico, rol: s.rolDeConfianza(), retiene: s.rolQueRetieneElOlvido(), olvido: s.ejercerElOlvido() === 'ok',
      sigue: s.haySesion() && s.censoDeLaCasaDe(s.casaActiva()).some(u => u.nombre === tecnico), actas: s.registro().length - actas };
  });
  ok(d.rol === null && d.retiene === 'Técnico' && !d.olvido && d.sigue && d.actas === 0,
     `${d.tecnico}, Participante en Puente Verde y Técnico del Ateneo, no se olvida: ni sale del censo ni se firma nada`);
  await p.goto(URL + '/#/mi-perfil'); await quieto(p);
  const perfil = (await p.locator('main').innerText()).replace(/\s+/g, ' ');
  ok(/Tu cuenta ejerce un rol de confianza, el de Técnico,/.test(perfil) && /a un Técnico lo releva la Dirección/.test(perfil)
     && await p.getByRole('button', { name: 'Eliminar mi rastro' }).count() === 0,
     'y su perfil se lo dice antes, sin ofrecerle el botón: a un Técnico lo releva la Dirección');
  await p.close();
}

await fin();
