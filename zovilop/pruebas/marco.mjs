// Al estrechar el marco del servicio, la pantalla dice a quién descoloca.
//
// El marco acota lo que configura cada Anfitrión. Estrecharlo no reescribe lo
// configurado (un comicio en marcha tiene reglas anunciadas), así que deja casas
// fuera, y la Dirección ha de saber cuáles antes de guardar. Solo ella lo
// define, también en el servicio.
//
// Y cómo se ven las pantallas largas de ajustes, el Servicio y la
// Configuración del comicio: sus secciones, su índice y su barra de guardar.
import { URL, svc, svcCon, abrirNavegador, quieto, asentado, entrar, hasta, dobleClic, COLORES, comp, dosFotogramas, desplazamientoAcabado, alAncho, ventana, enteroEnLaVentana, hastaQueLaSala, apagado, seccion } from './comun.mjs';
import { MARCO_POR_DEFECTO, PRECIO_MAXIMO_POR_USUARIO, RANGOS_DEL_MARCO, SUELO_DE_CARACTERES } from '../src/services/reglas.ts';
import { MONEDAS } from '../src/services/moneda.ts';

const { ok, nuevaSesion, ir, fin } = await abrirNavegador({ width: 1400, height: 1000 });

const enElServicio = () => ir('Propietario', null, '/#/servicio', { viewport: { width: 1500, height: 1600 } });
// Lo escrito en el componente por detrás se avisa a Angular (va sin zona); si
// no, el repaso de desarrollo vería el botón con el marco de antes.
const cmp = (page, fn) => comp(page, (c, f) => {
  const r = eval('(' + f + ')')(c);
  window.ng.applyChanges(c);
  return r;
}, 'app-servicio', fn.toString());
const botonDeGuardar = (page) => page.getByRole('button', { name: /^GUARDAR EL MARCO DEL SERVICIO$/i });
const guardar = (page) => botonDeGuardar(page).click();
const volverALoGuardado = async (page) => { await page.getByRole('button', { name: 'Volver a lo guardado' }).click(); await quieto(page); };
// Cuántas veces ha firmado un cambio del marco el registro de un comicio.
const actasDelMarco = (page) => svc(page, (s) => s.actasDe('1').filter(a => a.accion.startsWith('Actualiza el marco')).length);

await seccion('Elegir moneda cambia la unidad, no la cifra', enElServicio(), async (page) => {
  const selector = page.getByLabel('Moneda en la que se factura el servicio');
  // Las dos cifras del pie: lo facturado (en el color del texto) y lo de los
  // comicios abiertos (en el suave).
  const facturado = page.locator('[data-cifra="facturado"]');
  const enCurso = page.locator('[data-cifra="en-curso"]');
  const cifras = async (loc) => (await loc.innerText()).replace(/[^0-9]/g, '');

  const cursoEnEuros = await enCurso.innerText();
  const cifraCurso = await cifras(enCurso);
  const facturadoEnEuros = await facturado.innerText();
  const cifraFacturado = await cifras(facturado);

  await selector.selectOption('USD'); await asentado(page, 300);
  const cursoEnDolares = await enCurso.innerText();
  const facturadoEnDolares = await facturado.innerText();

  // Cambiar de moneda no aplica tipo de cambio: se comparan los dígitos.
  ok(await cifras(enCurso) === cifraCurso,
     `la cifra no cambia al pasar de euros a dólares: «${cursoEnEuros}» → «${cursoEnDolares}»`);
  ok(cursoEnEuros !== cursoEnDolares, 'pero sí cómo se escribe: no es la misma cadena');
  ok(/\$/.test(cursoEnDolares) && !/€/.test(cursoEnDolares), 'y ya no lleva el símbolo del euro');

  // Lo facturado también: una sola moneda para todo, sin conversión.
  ok(await cifras(facturado) === cifraFacturado && cifraFacturado.length > 1,
     `lo facturado tampoco se convierte: «${facturadoEnEuros}» → «${facturadoEnDolares}»`);
  ok(/\$/.test(facturadoEnDolares) && !/€/.test(facturadoEnDolares),
     `pero sí cambia de unidad, y el euro se va de la pantalla: «${facturadoEnDolares}»`);

  // El peso chileno, que no lleva decimales.
  await selector.selectOption('CLP'); await asentado(page, 300);
  const enPesos = await enCurso.innerText();
  ok(!/[.,]\d\d(\D|$)/.test(enPesos), `y el peso chileno sale sin decimales: «${enPesos}»`);
  // Todas las de la tabla, en una lista y en su orden.
  const ofrecidas = await selector.locator('option').evaluateAll((os) => os.map((o) => o.value));
  ok(ofrecidas.join() === MONEDAS.map(m => m.codigo).join() && await selector.locator('optgroup').count() === 0,
     `las ${MONEDAS.length} monedas se despliegan en una sola lista, en el orden de su tabla (${ofrecidas.length})`);

  // El tope es un parámetro, no un cobro: lleva los decimales escritos, no los
  // de la moneda, o la fórmula dejaría de cuadrar.
  const tope = page.getByLabel('Precio máximo por participante y comicio');
  await tope.fill('1.5'); await asentado(page, 400);
  const conPesos = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
  ok(/1,5 CLP/.test(conPesos),
     'un tope de 1,5 se lee 1,5 aunque la moneda no lleve decimales');
  ok(!/· 2 CLP ·/.test(conPesos),
     'y no redondeado a 2, que dejaría una fórmula que no multiplica');

  // Cada fila cuenta como se ve, en la moneda del formulario: cada total es la
  // suma de lo que dicen sus filas, sin los decimales que el peso no tiene.
  await tope.fill('4.1'); await asentado(page, 400);
  const sumas = await page.locator('table tbody tr').evaluateAll(trs => trs.reduce((s, tr) => {
    // El precio, sin la tarifa que dice debajo una factura emitida con otra.
    const v = Number(tr.querySelector('td:last-child').firstChild.textContent.replace(/[^0-9]/g, ''));
    return /Abierto/.test(tr.innerText) ? { ...s, curso: s.curso + v, abiertas: s.abiertas + 1 } : { ...s, liquidado: s.liquidado + v };
  }, { curso: 0, liquidado: 0, abiertas: 0 }));
  const totales = { curso: Number(await cifras(enCurso)), liquidado: Number(await cifras(facturado)) };
  ok(sumas.abiertas > 0 && totales.curso === sumas.curso && totales.liquidado === sumas.liquidado,
     `con 4,1 CLP, «En curso» (${totales.curso}) y lo facturado (${totales.liquidado}) son la suma de lo que dicen sus filas (${sumas.curso} y ${sumas.liquidado})`);

  // Elegir no es guardar.
  const guardado = await svc(page, (s) => s.marco().moneda);
  ok(guardado === 'EUR', 'y nada de esto se ha guardado: el marco vivo sigue en euros');
  await volverALoGuardado(page);

  console.log('\n— Devolver los rangos a su valor de fábrica —');
  const boton = page.getByRole('button', { name: 'Restablecer los valores de fábrica' });
  // Los cinco campos numéricos de esta tarjeta.
  const tarjeta = page.getByRole('region', { name: 'Marco de participación' });
  const casillas = tarjeta.locator('input[type=number]');

  // De partida el marco es el de fábrica: el botón va apagado.
  ok(await apagado(boton), 'con el marco de fábrica puesto, el botón está apagado');
  ok(await casillas.count() === 5, `la tarjeta tiene los cinco campos (${await casillas.count()})`);
  // Su flecha es un dibujo del repertorio, con el trazo de los demás iconos, y
  // no un carácter de la letra.
  const flecha = await boton.evaluate((e) => ({ dibujos: e.querySelectorAll('svg').length, texto: e.textContent.replace(/\s+/g, ' ').trim() }));
  ok(flecha.dibujos === 1 && flecha.texto === 'Restablecer los valores de fábrica',
     `su flecha es un icono del repertorio, no una letra (${flecha.dibujos} ${flecha.dibujos === 1 ? 'dibujo' : 'dibujos'}, «${flecha.texto}»)`);

  // Se mueven los cinco, tecleando: con uno pasaría un botón que solo
  // restaurara ese, y un cambio por detrás no repinta.
  for (let i = 0; i < 5; i++) {
    const casilla = casillas.nth(i);
    await casilla.fill(String(Number(await casilla.inputValue()) + 1));
  }
  // Y precio y moneda, de otra tarjeta, que el botón no debe tocar.
  await page.getByLabel('Precio máximo por participante y comicio').fill('7.5');
  await page.getByLabel('Moneda en la que se factura el servicio').selectOption('USD');
  await asentado(page, 300);
  ok(!(await apagado(boton)), 'movidos los cinco, el botón se enciende');

  await boton.click(); await asentado(page, 300);

  const tras = await cmp(page, (c) => ({ ...c.propuesta }));
  const movidos = RANGOS_DEL_MARCO.filter(campo => tras[campo] !== MARCO_POR_DEFECTO[campo]);
  ok(movidos.length === 0,
     `los cinco vuelven a su valor de fábrica${movidos.length ? ': siguen movidos ' + movidos.join(', ') : ''}`);

  ok(tras.precioMaxPorUsuario === 7.5 && tras.moneda === 'USD',
     'y el precio máximo y la moneda se quedan como estaban: el botón no sale de su tarjeta');
  ok(await apagado(boton), 'y vuelve a apagarse, porque ya no queda nada que devolver');
  ok(await page.evaluate(() => document.activeElement?.id === 'votos-minimo'),
     'con el foco en la primera casilla, como al volver a lo guardado: el botón apagado no lo retiene');

  // Restablecer no guarda: en esta pantalla nada se escribe sin Guardar.
  const vivo = await svc(page, (s) => ({ ...s.marco() }));
  ok(vivo.precioMaxPorUsuario !== 7.5 && vivo.moneda === 'EUR',
     'y nada de esto se ha guardado: el marco vivo sigue como estaba, sin pasar por Guardar');
});

await seccion('Un cambio que no descoloca a nadie se guarda sin ceremonia', enElServicio(), async (page) => {
  ok(await cmp(page, (c) => c.fuera().length) === 0, 'de partida, ningún comicio está fuera del marco');
  // Ensanchar no deja a nadie fuera.
  await cmp(page, (c) => { c.propuesta.caracteresMax = 2000; });
  await guardar(page); await asentado(page, 800);
  ok(await cmp(page, (c) => !c.porConfirmar()), 'ensanchar no pregunta nada');
  ok(await cmp(page, (c) => c.servicio.marco().caracteresMax) === 2000, 'y se guarda');
  ok(/Marco del servicio guardado/.test(await page.locator('main').innerText()), 'y lo dice');
  // En una región de estado ya presente: una que llega con su texto no suele
  // anunciarse.
  ok(/Marco del servicio guardado/.test(await page.locator('[data-resultado="marco"][role="status"]').innerText()), 'y lo anuncia a quien no ve la pantalla');

  console.log('\n— Estrecharlo sí pregunta, y nombra a quién descoloca —');
  const antes = await cmp(page, (c) => c.servicio.marco().votosMin);
  // Los comicios sembrados usan 15 o 20 votos por participante; el marco va de
  // 10 a 30.
  await cmp(page, (c) => { c.propuesta.votosMin = 25; c.propuesta.votosMax = 30; });
  const fuera = await cmp(page, (c) => c.fuera());
  ok(fuera.length > 0, `${fuera.length} comicios quedarían fuera con la ratio de 25 a 30`);
  // Un comicio concluido ya no tiene qué ajustar, y el servicio no lo borra: si
  // contara, quedaría fuera para siempre.
  const concluidos = await cmp(page, (c) => Object.values(c.servicio._comicios())
    .filter(x => c.servicio.faseDe(x.id) === 'Clasificación').map(x => x.nombre));
  ok(concluidos.length > 0 && fuera.every(f => !concluidos.includes(f.comicio)),
     `y no cuenta los concluidos (${concluidos.join(', ')}), aunque su ratio también quede fuera`);

  await guardar(page); await asentado(page, 800);
  ok(await cmp(page, (c) => c.porConfirmar()), 'el primer clic solo pregunta');
  ok(await cmp(page, (c) => c.servicio.marco().votosMin) === antes, 'y NO ha guardado nada aún');
  const macizos = await page.locator('main .boton-primario:visible').allInnerTexts();
  ok(macizos.join() === 'Sí, guardarlo', `con un solo botón principal, el que lo guarda (${macizos.join(' · ')})`);

  const t = await page.locator('main').innerText();
  ok(new RegExp(`¿Guardar el marco nuevo\\? Quedan fuera de él ${fuera.length} comicios`, 'i').test(t.replace(/\n/g, ' ')), 'lo pregunta, y dice cuántos quedan fuera');
  for (const f of fuera.slice(0, 3)) {
    ok(t.includes(f.nombre) && t.includes(f.comicio), `  y cuál: ${f.nombre} · ${f.comicio}`);
    ok(f.motivos.some(m => t.includes(m)), `  y por qué: ${f.motivos[0]}`);
  }
  ok(/Conservan su configuración/.test(t), 'y qué les pasa: nada, hasta que sus Anfitriones la ajusten');

  console.log('\n— Cancelar no guarda; confirmar sí —');
  const enFoco = () => page.evaluate(() => {
    const a = document.activeElement;
    return a?.hasAttribute('data-por-confirmar') ? 'pregunta' : a?.getAttribute('data-guardar') === 'marco' ? 'guardar' : a?.tagName;
  });
  ok(await enFoco() === 'pregunta', `la pregunta sustituye al botón, y el foco entra en ella (${await enFoco()})`);
  await page.getByRole('button', { name: /^No, seguir editándolo$/i }).click(); await asentado(page, 600);
  ok(await cmp(page, (c) => c.servicio.marco().votosMin) === antes, `cancelar deja el marco como estaba (${antes})`);
  ok(await cmp(page, (c) => !c.porConfirmar()), 'y cierra la pregunta');
  ok(await enFoco() === 'guardar', `con el foco de vuelta en «Guardar» (${await enFoco()})`);
  await guardar(page); await asentado(page, 700);
  await page.keyboard.press('Escape'); await asentado(page, 600);
  ok(await cmp(page, (c) => !c.porConfirmar()) && await cmp(page, (c) => c.servicio.marco().votosMin) === antes && await enFoco() === 'guardar',
     `Escape desiste igual, sin guardar y con el foco en «Guardar» (${await enFoco()})`);

  await guardar(page); await asentado(page, 700);
  await page.getByRole('button', { name: /^Sí, guardarlo$/i }).click(); await asentado(page, 800);
  ok(await cmp(page, (c) => c.servicio.marco().votosMin) === 25, 'confirmar sí lo guarda');
  ok(await enFoco() === 'guardar', `y también deja el foco en «Guardar» (${await enFoco()})`);
  const dicho = await page.locator('main').innerText();
  ok(/Quedan fuera de él \d+ comicios, que conservan su configuración/.test(dicho), 'y el aviso posterior repite a cuántos afecta, no solo que se guardó');
});

// La pregunta solo la responde «Sí, guardarlo», no un doble clic en
// «Guardar». Editar la cierra, porque cambia a quién descoloca.
await seccion('Un doble clic no salta la pregunta, y editar la cierra', enElServicio(), async (page) => {
  const antes = await cmp(page, (c) => c.servicio.marco().votosMin), actasAntes = await actasDelMarco(page);
  const guardarMarco = botonDeGuardar(page);
  await page.locator('#votos-minimo').fill('25'); await asentado(page, 300);
  await guardarMarco.dblclick(); await asentado(page, 800);
  ok(await cmp(page, (c) => c.porConfirmar()) && await cmp(page, (c) => c.servicio.marco().votosMin) === antes
     && await actasDelMarco(page) === actasAntes,
     'un doble clic en «Guardar» abre la pregunta y no la responde: nada guardado ni firmado');
  ok(await hasta(page, () => document.activeElement?.hasAttribute('data-por-confirmar')),
     'y el foco queda en la pregunta, que es lo que se contesta');
  // Y con el de una persona, más lento que el repintado: para su segundo clic,
  // la página ya se desplazó hasta la pregunta y bajo el puntero no queda
  // ningún control. Ese clic no responde nada ni se lleva el foco al cuerpo de
  // la página (`noEncadenarClics`, en atajo.ts). `dblclick()` manda los dos
  // seguidos, y solo con la máquina cargada llega a repintarse entre medias.
  await page.keyboard.press('Escape'); await asentado(page, 400);
  await guardarMarco.scrollIntoViewIfNeeded();
  const pulsado = await guardarMarco.boundingBox();
  await dobleClic(page, guardarMarco); await asentado(page, 800);
  const trasElSegundo = await page.evaluate(([x, y]) => {
    const debajo = document.elementFromPoint(x, y), foco = document.activeElement;
    return { control: !!debajo?.closest('a[href], button, input, select, textarea, summary, label'),
             enLaPregunta: !!foco?.hasAttribute('data-por-confirmar'), foco: foco?.tagName.toLowerCase() ?? '' };
  }, [pulsado.x + pulsado.width / 2, pulsado.y + pulsado.height / 2]);
  ok(await cmp(page, (c) => c.porConfirmar()) && await cmp(page, (c) => c.servicio.marco().votosMin) === antes
     && await actasDelMarco(page) === actasAntes,
     'un doble clic de persona, con su segundo clic tras el repintado, tampoco la responde');
  ok(!trasElSegundo.control && trasElSegundo.enLaPregunta,
     `y aunque ese clic cae donde ya no hay ningún control, el foco sigue en la pregunta (en <${trasElSegundo.foco}>${trasElSegundo.control ? ', y esta vez cayó en un control: el caso no se ensaya' : ''})`);
  await page.locator('#votos-minimo').fill('10'); await asentado(page, 300);
  ok(await cmp(page, (c) => !c.porConfirmar()),
     'editar el formulario cierra la pregunta: ya no habla de este marco');
  await page.locator('#votos-minimo').fill('25'); await asentado(page, 300);
  await guardar(page); await asentado(page, 700);
  await page.locator('#umbral-minimo').fill('150'); await asentado(page, 300);
  ok(await cmp(page, (c) => !c.porConfirmar()), 'también con un umbral imposible, que deja el marco sin guardar');
  ok(await cmp(page, (c) => { c.porConfirmar.set(true); c.confirmar(); return c.servicio.marco().votosMin; }) === antes
     && await actasDelMarco(page) === actasAntes,
     '«Sí, guardarlo» mira lo mismo que «Guardar»: con el marco incoherente no guarda nada');
  ok(await svc(page, (s) => s.motivoSinMarco({ umbralParticipacionMin: 150 })) === 'incoherente',
     'y el servicio dice por qué no cabe, sin que la pantalla lo deduzca');
  await volverALoGuardado(page);

  // Un doble clic de persona, no el de `dblclick()`: su segundo clic cae en lo
  // que la pantalla puso tras el primero. En el teléfono, la pregunta trae
  // «Volver a lo guardado» bajo el dedo que pulsó «Guardar»; sin pregunta, el
  // segundo clic diría «Nada que guardar» con el marco recién guardado.
  console.log('\n— Un doble toque no deshace el cambio, y sin pregunta guarda una vez —');
  await page.setViewportSize({ width: 390, height: 844 }); await asentado(page, 300);
  await page.locator('#votos-minimo').fill('25'); await asentado(page, 300);
  await dobleClic(page, guardarMarco); await asentado(page, 600);
  ok(await cmp(page, (c) => c.porConfirmar() && c.propuesta.votosMin === 25) && await actasDelMarco(page) === actasAntes,
     'a 390 px, un doble toque en «Guardar» deja la pregunta abierta y el cambio puesto, sin guardar nada');
  await page.getByRole('button', { name: /^No, seguir editándolo$/i }).click(); await asentado(page, 400);
  // En la ventana de un teléfono con las barras de su navegador, la pregunta no
  // cabe entera: se lee desde su principio, y no desde la mitad.
  await page.setViewportSize({ width: 390, height: 664 }); await asentado(page, 300);
  await guardar(page); await asentado(page, 600);
  const alAbrirse = await page.evaluate(() => {
    const barra = document.querySelector('app-barra-aplicacion').getBoundingClientRect().bottom;
    const { top, bottom } = document.querySelector('#fuera-del-marco').getBoundingClientRect();
    return { barra: Math.round(barra), top: Math.round(top), bottom: Math.round(bottom), alto: innerHeight };
  });
  ok(alAbrirse.top >= alAbrirse.barra && alAbrirse.bottom < alAbrirse.alto / 2,
     `y a 390 × 664, donde no cabe entera, se lee desde su primera frase (de ${alAbrirse.top} a ${alAbrirse.bottom} px, bajo la barra, que acaba a ${alAbrirse.barra})`);
  await page.getByRole('button', { name: /^No, seguir editándolo$/i }).click(); await asentado(page, 400);
  await volverALoGuardado(page);
  // Rebajar el umbral mínimo no deja ningún comicio fuera: no hay pregunta.
  await page.setViewportSize({ width: 1500, height: 1600 }); await asentado(page, 300);
  const umbral = await cmp(page, (c) => c.propuesta.umbralParticipacionMin);
  await page.locator('#umbral-minimo').fill(String(umbral - 5)); await asentado(page, 300);
  await dobleClic(page, guardarMarco); await asentado(page, 600);
  const dice = (await page.locator('[data-resultado="marco"]').innerText()).trim();
  ok(await actasDelMarco(page) === actasAntes + 1 && /^Marco del servicio guardado/.test(dice),
     `y sin pregunta, un doble clic guarda una vez y lo dice: «${dice}»`);
});

// El botón de guardar va al final del precio, lejos del umbral, arriba. Con
// cambios sin guardar, su barra se clava al pie de la ventana; mientras la
// pregunta del marco espera, vuelve a su sitio debajo de ella.
await seccion('La barra del marco baja con quien recorre la pantalla, y la pregunta la devuelve a su sitio', enElServicio(), async (page) => {
  await page.setViewportSize({ width: 1400, height: 800 });
  const barra = page.locator('[data-barra="marco"]');
  const clavada = async () => await barra.getAttribute('data-clavada') !== null;
  const aLaVista = () => enteroEnLaVentana(barra);
  ok(!(await clavada()) && !(await aLaVista()),
     'sin nada que guardar, la barra se queda al pie del precio, fuera de la vista');
  await page.locator('#umbral-minimo').fill('55');
  await page.evaluate(() => scrollTo(0, 0)); await quieto(page);
  ok(await clavada() && await aLaVista() && /Cambios sin guardar/.test(await barra.innerText()),
     'con un cambio, se clava abajo, se ve desde lo alto y dice que hay cambios sin guardar');

  await cmp(page, (c) => { c.propuesta.votosMin = 25; c.propuesta.votosMax = 30; });
  await guardar(page); await asentado(page, 700);
  const pregunta = await page.locator('[data-por-confirmar]').boundingBox();
  const caja = await barra.boundingBox();
  ok(!(await clavada()) && pregunta && caja && caja.y >= pregunta.y + pregunta.height,
     'mientras pregunta, la barra vuelve a su sitio, debajo de la pregunta');
  await page.getByRole('button', { name: /^No, seguir editándolo$/i }).click(); await asentado(page, 600);
  ok(await clavada(), 'y respondida, con los cambios aún sin guardar, se vuelve a clavar');
  await volverALoGuardado(page);
  ok(!(await clavada()), 'volver a lo guardado la devuelve a su sitio');
  // Guardado desde lo alto un cambio que no pregunta, sigue clavada con su
  // resultado hasta el cambio siguiente: si no, el aviso quedaría al pie.
  const suelo = await svc(page, (s) => s.marco().umbralParticipacionMin);
  await page.locator('#umbral-minimo').fill(String(suelo - 5));
  await page.evaluate(() => scrollTo(0, 0)); await quieto(page);
  await barra.getByRole('button', { name: /^GUARDAR EL MARCO DEL SERVICIO$/i }).click(); await asentado(page, 700);
  ok(suelo > 5 && await svc(page, (s) => s.marco().umbralParticipacionMin) === suelo - 5
     && await clavada() && await aLaVista() && /Marco del servicio guardado/.test(await barra.innerText()),
     `bajado el suelo del umbral a ${suelo - 5} y guardado, la barra sigue clavada, con «Marco del servicio guardado» a la vista`);

  // El índice lleva a cada sección con el foco en su título; la cuenta del
  // Inicio, a la del precio por su fragmento.
  console.log('\n— El índice lleva a cada sección, y la cuenta del Inicio, a la del precio —');
  for (const [boton, titulo] of [['Precio', 'titulo-precio'], ['Garantías', 'titulo-garantias'], ['Marco', 'titulo-marco']]) {
    await page.locator('app-indice-local').getByRole('button', { name: boton, exact: true }).click(); await desplazamientoAcabado(page);
    const llegada = await page.evaluate((id) => ({ foco: document.activeElement?.id, arriba: document.getElementById(id).getBoundingClientRect().top }), titulo);
    ok(llegada.foco === titulo && llegada.arriba >= 0 && llegada.arriba < 400,
       `«${boton}» pone su sección a la vista con el foco en su título (${llegada.foco}, a ${Math.round(llegada.arriba)} px)`);
  }
  await page.goto(URL + '/#/panel-propietario'); await quieto(page);
  await page.getByRole('link', { name: /El desglose, comicio a comicio/ }).click(); await asentado(page, 800);
  const precio = await page.evaluate(() => ({ ruta: location.hash, foco: document.activeElement?.id, arriba: document.getElementById('precio')?.getBoundingClientRect().top ?? -1 }));
  ok(precio.ruta.startsWith('#/servicio') && precio.foco === 'titulo-precio' && precio.arriba >= 0 && precio.arriba < 400,
     `desde el Inicio, «El desglose, comicio a comicio» lleva al precio con el foco en su título (${precio.foco})`);
});

// El índice marca la última sección cuyo principio pasó la línea de lectura, un
// cuarto de pantalla bajo la barra; al final de la página, la última, aunque su
// principio no llegue a la línea; y la que se pulsa, aunque la siguiente
// también la haya pasado. Se mira en la Configuración del comicio.
await seccion('El índice marca la sección en lectura, y al final, la última', ir('Anfitrión', 'Votación', '/#/espacio'), async (page) => {
  const marcada = () => page.evaluate(() =>
    document.querySelector('app-indice-local [aria-current="location"]')?.getAttribute('data-seccion') ?? null);
  // «Participación» a 100 px bajo la barra: por encima de la línea, que está a
  // un cuarto de lo que queda de pantalla.
  const linea = await page.evaluate(() => {
    const barra = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    const seccion = document.getElementById('participacion');
    scrollTo(0, scrollY + seccion.getBoundingClientRect().top - barra - 100);
    return { barra: Math.round(barra), linea: Math.round(barra + (innerHeight - barra) / 4) };
  });
  await desplazamientoAcabado(page);
  const enMedio = await marcada();
  ok(enMedio === 'participacion',
     `con «Participación» 100 px bajo la barra (${linea.barra} px), y la línea a ${linea.linea}, marca «${enMedio}»`);
  await page.locator('app-indice-local').getByRole('button', { name: 'Calendario', exact: true }).click(); await desplazamientoAcabado(page);
  ok(await marcada() === 'calendario', `pulsado «Calendario» en el índice, lo marca a él: «${await marcada()}»`);
  await alAncho(page, 1400, 1300);
  const pulsadas = [];
  for (const boton of await page.locator('app-indice-local [data-seccion]').all()) {
    await boton.click(); await desplazamientoAcabado(page);
    pulsadas.push(`${await boton.getAttribute('data-seccion')}: ${await marcada()}`);
  }
  ok(pulsadas.length > 3 && pulsadas.every((p) => /^(\S+): \1$/.test(p)),
     `y a 1300 px de alto, cada entrada pulsada se marca a sí misma: ${pulsadas.join(', ')}`);
  await alAncho(page, 1400, 1200);
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await dosFotogramas(page);
  const alFinal = await page.evaluate(() => ({
    garantias: Math.round(document.getElementById('garantias').getBoundingClientRect().top),
    linea: Math.round((parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0)
      + (innerHeight - (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0)) / 4) }));
  ok(await marcada() === 'garantias',
     `al final de la página, marca la última, «Garantías» (a ${alFinal.garantias} px, con la línea a ${alFinal.linea}): «${await marcada()}»`);
});

// Lo que se ve de las secciones, del índice y de la barra de guardar
// (styles.css). Cada sección abre con un filete del texto y, al saltar a ella
// desde el índice, se detiene con 24 px de aire bajo lo clavado arriba. Por
// debajo de 1024 px, las entradas del índice van subrayadas en el gris de los
// controles y miden 24 px como poco; desde 1024, ocupan su columna, y la de
// la sección en curso lleva la raya del primario. La barra de guardar, clavada,
// va en la superficie; en un teléfono de pie no pisa la navegación, y tumbado
// va a lo ancho, en su sitio.
console.log('\n— Las secciones, su índice y la barra de guardar, como dicen sus reglas —');
{
  const PANTALLAS = [
    { que: 'la Configuración', rol: 'Anfitrión', fase: 'Registro', ruta: '/#/espacio', saltos: ['Calendario', 'Participación'],
      campo: '#nombre-del-comicio', barra: 'comicio', guardar: /^Guardar este comicio$/i },
    { que: 'el Servicio', rol: 'Propietario', fase: undefined, ruta: '/#/servicio', saltos: ['Precio', 'Marco'],
      campo: '#umbral-minimo', barra: 'marco', guardar: /^Guardar el marco del servicio$/i }];
  const abrir = async (p, viewport) => {
    const page = await nuevaSesion({ viewport, etiqueta: `${p.que}, ${viewport.width} × ${viewport.height}` });
    // Sin animar el salto: se mide donde se detiene.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await entrar(page, p.rol, p.fase);
    await page.goto(URL + p.ruta); await quieto(page);
    await page.mouse.move(1, 1);
    return page;
  };
  const cambiar = async (page, p) => {
    const c = page.locator(p.campo);
    await c.fill(p.campo === '#umbral-minimo' ? String(Number(await c.inputValue()) + 1) : (await c.inputValue()) + ' de otoño');
    await quieto(page);
  };

  const filetes = [], aires = [], subrayados = [], columnas = [], rayas = [];
  for (const p of PANTALLAS) {
    for (const viewport of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
      const page = await abrir(p, viewport);
      const ancho = viewport.width;
      if (ancho === 1280) {
        filetes.push(...await page.evaluate((colores) => {
          const { rgb, token } = (0, eval)(colores)();
          return [...document.querySelectorAll('.seccion-ajustes')].filter((e) => e.checkVisibility()).map((e) => {
            const s = getComputedStyle(e);
            return { nombre: e.querySelector('h2')?.textContent.trim(), bien: s.borderTopStyle === 'solid' && s.borderTopWidth === '1px'
              && rgb(s.borderTopColor) === token('--color-texto') };
          });
        }, COLORES));
        // La entrada de la sección en curso, recién abierta la pantalla: la
        // primera.
        const entradas = await page.locator('.indice-local').evaluateAll((es, colores) => {
          const { rgb, token } = (0, eval)(colores)();
          return es.map((e) => {
            const m = getComputedStyle(e).boxShadow.match(/^(.*?)\s+((?:-?[\d.]+px\s*){3,4})inset$/);
            return { nombre: e.textContent.trim(), ancho: Math.round(e.getBoundingClientRect().width), columna: Math.round(e.closest('ul').getBoundingClientRect().width),
                     actual: e.hasAttribute('aria-current'), raya: !!m && rgb(m[1]) === token('--color-primario') && m[2].startsWith('3px 0px') };
          });
        }, COLORES);
        columnas.push(...entradas.map((e) => ({ ...e, que: p.que })));
        rayas.push(...entradas.filter((e) => e.actual).map((e) => ({ ...e, que: p.que })));
      } else {
        subrayados.push(...await page.locator('.indice-local').evaluateAll((es, colores) => {
          const { rgb, token } = (0, eval)(colores)();
          return es.map((e) => {
            const s = getComputedStyle(e);
            return { nombre: e.textContent.trim(), alto: Math.round(e.getBoundingClientRect().height),
                     subrayada: s.textDecorationLine.includes('underline') && rgb(s.textDecorationColor) === token('--color-borde-control') };
          });
        }, COLORES));
      }
      for (const salto of p.saltos) {
        const boton = page.locator('app-indice-local').getByRole('button', { name: salto, exact: true });
        const id = await boton.getAttribute('data-seccion');
        await boton.click(); await desplazamientoAcabado(page);
        // Lo clavado arriba: lo fijo o pegajoso que empieza en lo alto.
        aires.push({ que: p.que, salto, ancho, ...await page.evaluate((i) => {
          const clavado = [...document.querySelectorAll('body *')].filter((e) => ['fixed', 'sticky'].includes(getComputedStyle(e).position) && e.checkVisibility())
            .map((e) => e.getBoundingClientRect()).filter((r) => r.top <= 1 && r.bottom > 0 && r.height < innerHeight / 2);
          const abajo = Math.max(0, ...clavado.map((r) => r.bottom));
          return { aire: Math.round(document.getElementById(i).getBoundingClientRect().top - abajo), clavado: Math.round(abajo) };
        }, id) });
      }
      await page.close();
    }
  }
  const sinFilete = filetes.filter((f) => !f.bien);
  ok(filetes.length >= 6 && sinFilete.length === 0,
     `las ${filetes.length} secciones de la Configuración y del Servicio abren con un filete de 1 px del color del texto`
     + (sinFilete.length ? `; no: ${sinFilete.map((f) => `«${f.nombre}»`).join(', ')}` : ''));
  const sinAire = aires.filter((a) => Math.abs(a.aire - 24) > 1);
  ok(aires.length === 8 && sinAire.length === 0,
     `al saltar desde el índice, cada sección se detiene a 24 px de lo clavado arriba: ${aires.map((a) => `«${a.salto}» a ${a.ancho} px, a ${a.aire} de ${a.clavado}`).join('; ')}`);
  const flojas = subrayados.filter((e) => !e.subrayada || e.alto < 24);
  ok(subrayados.length >= 6 && flojas.length === 0,
     `a 390 px, las ${subrayados.length} entradas del índice van subrayadas en el gris de los controles y miden 24 px como poco`
     + (flojas.length ? `; no: ${flojas.map((e) => `«${e.nombre}» (${e.alto} px${e.subrayada ? '' : ', sin su subrayado'})`).join(', ')}` : ''));
  const estrechas = columnas.filter((e) => e.ancho !== e.columna);
  ok(columnas.length >= 6 && estrechas.length === 0,
     `a 1280 px, las ${columnas.length} entradas del índice ocupan su columna, de ${columnas[0]?.columna} px`
     + (estrechas.length ? `; no: ${estrechas.map((e) => `«${e.nombre}», de ${e.ancho}`).join(', ')}` : ''));
  ok(rayas.length === 2 && rayas.every((e) => e.raya),
     `  y la de la sección en curso lleva la raya de 3 px del primario: ${rayas.map((e) => `«${e.nombre}», en ${e.que}${e.raya ? '' : ' (sin ella)'}`).join('; ')}`);

  // La barra de guardar, clavada con un cambio sin guardar.
  const fondos = [];
  for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }, { width: 1280, height: 900 }]) {
    const page = await abrir(PANTALLAS[0], viewport);
    await cambiar(page, PANTALLAS[0]);
    fondos.push({ ...viewport, ...await page.locator('[data-barra="comicio"]').evaluate((e, colores) => {
      const { rgb, token } = (0, eval)(colores)();
      const r = e.getBoundingClientRect();
      return { clavada: e.hasAttribute('data-clavada'), fondo: rgb(getComputedStyle(e).backgroundColor), superficie: token('--color-superficie'),
               izquierda: Math.round(r.left), derecha: Math.round(r.right) };
    }, COLORES) });
    await page.close();
  }
  const sinFondo = fondos.filter((f) => !f.clavada || f.fondo !== f.superficie);
  ok(fondos.length === 3 && sinFondo.length === 0,
     `en la Configuración, con un cambio sin guardar, la barra clavada va en la superficie a ${fondos.map((f) => `${f.width} × ${f.height}`).join(', ')}`
     + (sinFondo.length ? `; no: ${sinFondo.map((f) => `${f.width} × ${f.height}, en ${f.fondo}`).join(', ')}` : ''));
  const baja = fondos.find((f) => f.height === 390);
  ok(baja.izquierda === 0 && baja.derecha === baja.width,
     `  y en pantalla baja, a ${baja.width} × ${baja.height}, va a lo ancho: de ${baja.izquierda} a ${baja.derecha} px`);

  // De pie, la barra va sobre la navegación, y un toque en «Guardar» cae en él.
  for (const p of PANTALLAS) {
    const page = await abrir(p, { width: 390, height: 844 });
    await cambiar(page, p);
    await page.evaluate(() => scrollTo(0, 200)); await dosFotogramas(page);
    const guardar = page.locator(`[data-barra="${p.barra}"]`).getByRole('button', { name: p.guardar });
    const m = await guardar.evaluate((g) => {
      const r = g.getBoundingClientRect(), barra = g.closest('[data-barra]').getBoundingClientRect();
      const nav = document.querySelector('app-navegacion-inferior nav').getBoundingClientRect();
      return { nombre: g.textContent.trim(), barra: Math.round(barra.bottom), navegacion: Math.round(nav.top),
               cae: g.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)) };
    });
    ok(m.barra <= m.navegacion && m.cae,
       `en ${p.que}, a 390 × 844 con un cambio sin guardar, la barra acaba a ${m.barra} px, sobre la navegación (a ${m.navegacion}), y un toque en el centro de «${m.nombre}» cae en él`);
    await page.close();
  }
}

await seccion('Los comicios descolocados conservan lo suyo', enElServicio(), async (page) => {
  // La configuración guardada de cada comicio, por su identificador: la
  // Dirección no mira ninguno.
  const configuraciones = (c) => Object.fromEntries(Object.values(c.servicio._comicios())
    .map(({ id }) => [id, JSON.stringify(c.servicio.comicio(id)?.config ?? null)]));
  const antes = await cmp(page, configuraciones);
  await cmp(page, (c) => { c.propuesta.votosMin = 25; c.propuesta.votosMax = 30; });
  await guardar(page); await asentado(page, 700);
  await page.getByRole('button', { name: /^Sí, guardarlo$/i }).click(); await asentado(page, 800);
  const tras = await cmp(page, configuraciones);
  const movidos = Object.keys(antes).filter(id => antes[id] !== tras[id]);
  ok(Object.keys(antes).length > 1 && Object.values(antes).every(v => v !== 'null') && movidos.length === 0,
     `ninguno de los ${Object.keys(antes).length} comicios ve reescrita su configuración guardada`
     + (movidos.length ? `: cambian ${movidos.join(', ')}` : ''));
  ok(await cmp(page, (c) => c.fuera().length) > 0, 'y los que quedaron fuera siguen contándose como descolocados');
  // Guardar otra vez, sin cambios, no vuelve a preguntar por los que ya
  // quedaron fuera: el estrechamiento ya está hecho.
  await guardar(page); await asentado(page, 700);
  const dice = (await page.locator('[data-resultado="marco"]').innerText()).trim();
  ok(await cmp(page, (c) => !c.porConfirmar()) && dice === 'Nada que guardar: el marco ya estaba así, y no se firma ninguna acta.'
     && await page.locator('[data-barra="marco"]').getAttribute('data-clavada') !== null,
     `y guardarlo otra vez, sin cambios, ni pregunta ni lo da por guardado, y lo dice en la barra, aún clavada: «${dice}»`);
  // Ni al cambiar la moneda, que no descoloca a nadie.
  await page.getByLabel('Moneda en la que se factura el servicio').selectOption('USD');
  await guardar(page); await asentado(page, 700);
  ok(await cmp(page, (c) => !c.porConfirmar() && c.servicio.marco().moneda) === 'USD',
     'y cambiar solo la moneda se guarda sin preguntar otra vez por ellos');
  // Subir el umbral mínimo tampoco sube el suyo, y la nota del campo no dice
  // que ningún comicio exija menos.
  await page.locator('#umbral-minimo').fill('70');
  await guardar(page); await asentado(page, 700);
  await page.getByRole('button', { name: /^Sí, guardarlo$/i }).click(); await asentado(page, 800);
  const { minimo, menores } = await cmp(page, (c) => {
    const minimo = c.servicio.marco().umbralParticipacionMin;
    return { minimo, menores: Object.values(c.servicio._comicios()).filter(({ id }) => c.servicio.comicio(id).config.umbralParticipacion < minimo).length };
  });
  const nota = (await page.locator('#umbral-minimo-ayuda').innerText()).trim();
  ok(minimo === 70 && menores > 0 && nota === 'Ningún Anfitrión puede fijar uno menor.',
     `con el umbral mínimo en el ${minimo} %, ${menores} comicios conservan uno menor, y la nota habla de lo que fije cada Anfitrión: «${nota}»`);
});

await seccion('Y el marco solo lo define la Dirección', ir('Anfitrión', 'Registro'), async (page) => {
  // La pantalla solo se abre al Propietario; el servicio también se niega.
  const r = await svc(page, (s) => {
    const antes = s.marco().umbralParticipacionMin;
    const ok = s.configurarServicio({ umbralParticipacionMin: 99 }) === 'ok';
    return { rol: s.miRol(), ok, antes, despues: s.marco().umbralParticipacionMin };
  });
  ok(r.ok === false, `un ${r.rol} no define el marco del servicio`);
  ok(r.antes === r.despues, `y el marco no se mueve (${r.antes}%)`);

  // La ruta también sigue cerrada.
  await page.goto(URL + '/#/servicio'); await quieto(page);
  ok(page.url().split('#')[1] !== '/servicio', `y la puerta tampoco se abre (lleva a ${page.url().split('#')[1]})`);
});

await seccion('Un marco imposible ni se ofrece', enElServicio(), async (page) => {
  // Se escribe en el campo, y cada casilla se busca por su nombre. Tocar el
  // objeto por detrás no despierta la detección de cambios; y por su posición,
  // con otro orden en la pantalla se teclearía en otra, y el botón se apagaría
  // por lo que dijera ella y no por unos votos del revés.
  const minimo = page.getByLabel('Ratio de votos: mínimo', { exact: true });
  const maximo = page.getByLabel('Ratio de votos: máximo', { exact: true });
  const boton = botonDeGuardar(page);
  const estado = () => cmp(page, (c) => ({ votos: [c.propuesta.votosMin, c.propuesta.votosMax], caracteres: c.propuesta.caracteresMin,
                                          valido: c.marcoValido(), fallos: Object.keys(c.fallos()).filter(k => c.fallos()[k]) }));
  const deVotos = (min, max) => hasta(page, ([a, z]) => {
    const c = window.ng.getComponent(document.querySelector('app-servicio'));
    return c.propuesta.votosMin === a && c.propuesta.votosMax === z;
  }, [min, max]);
  const antes = await estado();
  ok(antes.valido && antes.fallos.length === 0 && !(await apagado(boton)),
     `de partida, el marco es válido y se puede guardar (votos de ${antes.votos.join(' a ')})`);

  await minimo.fill('30'); await maximo.fill('10'); await deVotos(30, 10);
  const alReves = await estado();
  ok(alReves.votos.join() === '30,10' && !alReves.valido && alReves.fallos.join() === 'votos',
     `un mínimo de votos por encima del máximo (${alReves.votos.join(' y ')}) no es un marco, y lo que falla son los votos: ${alReves.fallos.join(', ') || 'nada'}`);
  ok(await apagado(boton), 'y el botón se apaga');
  await minimo.fill(String(antes.votos[0])); await maximo.fill(String(antes.votos[1])); await deVotos(...antes.votos);
  ok((await estado()).valido && !(await apagado(boton)), '  y con los votos al derecho vuelve a encenderse: lo apagaban ellos');

  // El suelo de caracteres, aparte: un mínimo por debajo tampoco es un marco.
  const suelo = SUELO_DE_CARACTERES;
  await page.getByLabel('Extensión de cada contribución, en caracteres: desde', { exact: true }).fill(String(suelo - 40));
  await hastaQueLaSala(page, (c, n) => c.propuesta.caracteresMin === n, 'app-servicio', suelo - 40);
  const bajo = await estado();
  ok(bajo.caracteres === suelo - 40 && !bajo.valido && bajo.fallos.join() === 'caracteres' && await apagado(boton),
     `un mínimo de caracteres por debajo del suelo (${bajo.caracteres}, bajo ${suelo}) tampoco, y también apaga el botón: falla ${bajo.fallos.join(', ') || 'nada'}`);

  // Un botón apagado no es un cerrojo: `configAdmisible` contrasta cada comicio
  // con el marco, y uno incoherente bloquearía a todos los Anfitriones. Ni con
  // decimales, que el acta escribiría con punto y el techo truncaría.
  console.log('\n— Y tampoco se acepta por detrás, que es donde importa —');
  const IMPOSIBLES = { 'los votos del revés': { votosMin: 30, votosMax: 10 }, 'los caracteres del revés': { caracteresMin: 900, caracteresMax: 280 },
    'un umbral del 140 %': { umbralParticipacionMin: 140 }, '10,5 votos mínimos': { votosMin: 10.5 }, '99,9 caracteres mínimos': { caracteresMin: 99.9 },
    'un umbral del 50,5 %': { umbralParticipacionMin: 50.5 } };
  const r = await svcCon(page, (s, imposibles) => {
    const foto = () => JSON.stringify([s.marco(), Object.keys(s._comicios()).map(id => s.actasDe(id).length)]);
    const antes = foto();
    const cuelan = Object.entries(imposibles).filter(([, marco]) => s.configurarServicio(marco) === 'ok').map(([que]) => que);
    return { cuelan, intacto: foto() === antes, coherente: s.configurarServicio({ votosMin: 3, votosMax: 25 }) === 'ok', votos: [s.marco().votosMin, s.marco().votosMax] };
  }, IMPOSIBLES);
  ok(!r.cuelan.length && r.intacto,
     `el servicio rechaza un marco con ${Object.keys(IMPOSIBLES).join(', con ')}, sin tocar el guardado ni dejar acta${r.cuelan.length ? `; cuela con ${r.cuelan.join(', con ')}` : ''}`);
  ok(r.coherente && r.votos.join() === '3,25', `y uno coherente sí se guarda, y queda escrito (${r.votos.join('–')} votos)`);
});

// Sin techo, una tarifa enorme haría infinita la liquidación, que se guardaría
// como null, y la recarga descartaría la sesión entera.
await seccion('La tarifa tiene techo, y lo dice su campo', enElServicio(), async (page) => {
  const r = await svcCon(page, (s, techo) => {
    const antes = JSON.stringify(s.marco());
    return {
      enorme: s.configurarServicio({ precioMaxPorUsuario: 4e306 }) === 'ok',
      encima: s.configurarServicio({ precioMaxPorUsuario: techo + 0.5 }) === 'ok',
      intacto: JSON.stringify(s.marco()) === antes
    };
  }, PRECIO_MAXIMO_POR_USUARIO);
  ok(PRECIO_MAXIMO_POR_USUARIO === 1e6 && r.enorme === false && r.encima === false && r.intacto,
     'el servicio rechaza una tarifa por encima del millón por participante, sin tocar el marco');

  const campo = page.locator('#precio-maximo');
  const error = page.locator('#error-precio');
  const boton = botonDeGuardar(page);
  // La cuenta del ejemplo y los totales, con la tarifa guardada.
  const cuentas = () => page.evaluate(() => [document.querySelector('[data-cuenta]')?.innerText,
    ...[...document.querySelectorAll('[data-cifra]')].map(e => e.innerText)].join(' | ').replace(/\s+/g, ' '));
  const conLaGuardada = await cuentas();
  await campo.fill('4e306'); await campo.blur(); await dosFotogramas(page); await asentado(page, 300);
  ok(await apagado(boton) && /no puede pasar de/i.test(await error.innerText()),
     `teclearla apaga el botón y el campo dice por qué: «${await error.innerText()}»`);
  await campo.fill('10000000'); await ventana(page, 300, 'una tarifa fuera de rango no se previsualiza');
  ok(await apagado(boton) && await cuentas() === conLaGuardada,
     'y una fuera de rango no se previsualiza: la cuenta del ejemplo y los totales siguen con la guardada');
  await campo.fill('4e306'); await campo.blur(); await dosFotogramas(page);
  ok(await campo.getAttribute('aria-invalid') === 'true' && await campo.getAttribute('aria-describedby') === 'error-precio precio-maximo-ayuda'
     && await campo.getAttribute('max') === '1000000',
     'el campo se marca no válido, apunta a su explicación (y detrás, a cómo se escribirá) y anuncia su máximo');
  await campo.fill('-1'); await campo.blur(); await dosFotogramas(page); await asentado(page, 300);
  ok(await apagado(boton) && /negativ/.test(await error.innerText()),
     `una tarifa negativa, igual: «${await error.innerText()}»`);
  // Vacío no es un error: el servicio lo lee como cero. Pero declara gratuito
  // el servicio, y se dice bajo el campo en cuanto queda vacío, como su
  // descripción.
  const vacio = page.locator('[data-precio-vacio]');
  await campo.fill(''); await asentado(page, 300);
  ok(!(await apagado(boton)) && await error.count() === 0 && /gratuito/.test(await vacio.innerText())
     && (await campo.getAttribute('aria-describedby')).split(' ').includes('precio-vacio'),
     `vaciado, se puede guardar, y el campo dice lo que significa: «${(await vacio.innerText()).trim()}»`);
  await campo.fill('1000000'); await asentado(page, 300);
  ok(!(await apagado(boton)) && await error.count() === 0 && await campo.getAttribute('aria-invalid') === null
     && await vacio.count() === 0,
     'el millón justo sí vale, y la nota del vacío se va');
  await boton.click(); await asentado(page, 500);

  // Con la tarifa máxima, la liquidación se guarda y se recupera.
  const antes = await svc(page, (s) => {
    s.viajarDias(60);
    const e = s.estadoServicio();
    return { tarifa: s.marco().precioMaxPorUsuario, liquidado: e.liquidado, cerrados: e.detalle.filter(f => f.liquidado).length };
  });
  ok(antes.tarifa === 1e6 && antes.cerrados > 0 && Number.isFinite(antes.liquidado) && antes.liquidado > 0,
     `guardada, los comicios que concluyen se liquidan con una cifra finita (${antes.cerrados} cerrados)`);
  await page.reload(); await quieto(page);
  const tras = await svc(page, (s) => ({ rol: s.miRol(), tarifa: s.marco().precioMaxPorUsuario, liquidado: s.estadoServicio().liquidado }));
  ok(tras.rol === 'Propietario' && tras.tarifa === 1e6 && tras.liquidado === antes.liquidado,
     'y tras recargar la sesión sigue ahí, con la misma liquidación');
});

await seccion('Lo que no se configura, el servicio no lo guarda: no basta con no enseñarlo',
  ir('Anfitrión', 'Votación', null, { viewport: { width: 1400, height: 1200 } }), async (page) => {
  // Firmas difuminadas y mensajería no se ajustan: son reglas, como la espera
  // del voto, y no van en la configuración. Pedirlas apagadas por detrás no
  // añade nada, ni impide guardar lo demás.
  const d = await svc(page, (s) => {
    const admitido = s.configurarComicio({ firmasDifuminadas: false, mensajeria: false }) === 'ok';
    return { admitido, firmas: 'firmasDifuminadas' in s.config(), mensajeria: 'mensajeria' in s.config() };
  });
  ok(d.admitido,
     'la llamada se admite: lo que cambia es lo que el servicio deja pasar, no si deja llamar');
  ok(!d.firmas && !d.mensajeria,
     'y no entran en la configuración: el antifaz y la mensajería no son casillas que alguien pueda apagar');
});

await seccion('Las cifras del comicio son enteras, también por detrás',
  ir('Anfitrión', 'Registro', null, { viewport: { width: 1400, height: 1200 } }), async (page) => {
  // El campo marca «12.5» como paso inválido, pero solo el servicio lo impide:
  // el techo truncaría la ratio en silencio. En Registro, donde aún se cambia.
  const d = await svc(page, (s) => {
    const antes = { cfg: JSON.stringify(s.config()), actas: s.registro().length };
    const r = {
      votos: s.configurarComicio({ votosPorParticipante: 12.5 }) === 'ok',
      caracteres: s.configurarComicio({ maxCaracteres: 333.3 }) === 'ok',
      umbral: s.configurarComicio({ umbralParticipacion: 55.5 }) === 'ok',
      guardable: s.configGuardable({ ...s.config(), votosPorParticipante: 12.5 })
    };
    r.intacto = JSON.stringify(s.config()) === antes.cfg && s.registro().length === antes.actas;
    r.entera = s.configurarComicio({ votosPorParticipante: 12 }) === 'ok' && s.config().votosPorParticipante === 12;
    return r;
  });
  ok(!d.votos && !d.caracteres && !d.umbral && !d.guardable && d.intacto,
     'el servicio no guarda 12,5 votos, 333,3 caracteres ni un umbral del 55,5 %, ni deja acta');
  ok(d.entera, 'y la misma ratio sin decimales sí se guarda');

  await page.goto(URL + '/#/espacio'); await quieto(page);
  const votos = page.locator('#votos-por-participante');
  // Lo que la pantalla deduce de la ratio, bajo su campo: con la guardada,
  // cuántas contribuciones harán falta.
  const cuenta = async () => (await page.locator('#alcance-de-los-votos').innerText()).trim();
  const conLaGuardada = await cuenta();
  await votos.fill('12.5'); await votos.blur(); await dosFotogramas(page); await asentado(page, 400);
  const rango = (await page.locator('#rango-votos').innerText()).trim();
  ok(/sin decimales/.test(rango) && await votos.getAttribute('aria-invalid') === 'true',
     `la pantalla lo acusa en el campo, con su porqué: «${rango}»`);
  ok(/^Para 12 votos/.test(conLaGuardada) && await cuenta() === '',
     `y no hace cuentas con una ratio que no se guardaría, como con la guardada: «${conLaGuardada}»`);
  ok(await apagado(page.getByRole('button', { name: /^Guardar este comicio$/i })), 'y el botón de guardar se apaga');
  await votos.fill(''); await asentado(page, 400);
  ok(await cuenta() === '', 'ni con el campo vacío');
});

// Un comicio en marcha se queda fuera a propósito; uno nuevo no ha prometido
// nada, y `desplegar` lo mete en el marco, como `convocarComicio`.
await seccion('Una casa desplegada después de estrechar el marco nace dentro',
  ir('Propietario', null, null, { viewport: { width: 1400, height: 1200 } }), async (page) => {
  const d = await svc(page, (s) => {
    s.configurarServicio({ votosMin: 10, votosMax: 15, caracteresMin: 100, caracteresMax: 300 });
    // Despliega la Dirección, con el método de la pantalla del Técnico.
    const creada = s.desplegar('Casa de la comprobación', 'Anfitriona de prueba', s.iniciosConvocables('UTC', 0, 1)[0]) === 'ok';
    const nueva = s.comiciosDelServicio().find(e => e.anfitrion === 'Anfitriona de prueba');
    if (!creada || !nueva) return null;
    const limites = s.calendarioDe(nueva.id).limites.map(Date.parse);
    return { marco: { ...s.marco() }, nace: s.comicio(nueva.id).config, dias: [1, 2, 3].map(i => (limites[i + 1] - limites[i]) / 86400000),
      // Que el servicio no la señale.
      motivos: s.comiciosFueraDelMarco(s.marco()).find(f => f.nombre === 'Casa de la comprobación')?.motivos ?? [] };
  });
  ok(!!d, 'se despliega una casa con el marco ya estrecho');
  const { marco, nace } = d;
  ok(nace.votosPorParticipante >= marco.votosMin && nace.votosPorParticipante <= marco.votosMax,
     `nace con ratio ${nace.votosPorParticipante}, dentro de ${marco.votosMin}–${marco.votosMax}`);
  ok(nace.maxCaracteres >= marco.caracteresMin && nace.maxCaracteres <= marco.caracteresMax,
     `y con ${nace.maxCaracteres} caracteres, dentro de ${marco.caracteresMin}–${marco.caracteresMax}`);
  // Los plazos no son del marco: el calendario de cuatro semanas, una por fase.
  ok(d.dias.every((n) => n === 7), `y sus fases duran una semana cada una (${d.dias.join(', ')} días): eso lo fija su calendario`);
  ok(d.motivos.length === 0,
     `y el servicio no la señala como fuera del marco (${d.motivos.join('; ') || 'ningún motivo'})`);
});

// Una extensión comprometida no se contrasta con el marco (`configAdmisible`),
// se restaura si se toca (`configurarComicio`) y sigue contando como fuera
// (`motivosFueraDelMarco`): las tres cosas a la vez. En la Publicación, con la
// ratio y el umbral aún por comprometer.
await seccion('Lo ya comprometido queda fuera del marco, y fuera se queda',
  ir('Propietario', null, null, { viewport: { width: 1400, height: 1200 } }), async (page) => {
  await svc(page, (s) => s.configurarServicio({ ...s.marco(), caracteresMin: 600, caracteresMax: 1000 }) === 'ok');

  await page.evaluate(() => { location.hash = '#/login'; });
  await asentado(page, 1200);
  await entrar(page, 'Anfitrión', 'Publicación');

  const d = await svc(page, (s) => {
    // La lista es de la Dirección, que ajusta el marco: se pregunta con su puesto.
    const fuera = () => {
      const [rol, comicio] = [s.miRol(), s.nombreDelComicio()];
      s._sesion.update(z => ({ ...z, puesto: 'Propietario' }));
      try {
        return s.comiciosFueraDelMarco(s.marco()).filter(f => f.comicio === comicio).flatMap(f => f.motivos);
      } finally { s._sesion.update(z => ({ ...z, puesto: rol })); }
    };
    const cfg = s.config();
    return {
      comicio: s.nombreDelComicio(), fase: s.fase(), extension: cfg.maxCaracteres,
      fueraAntes: fuera(),
      // Guardar otra cosa, sin tocar la extensión.
      guardable: s.configGuardable({ ...cfg, umbralParticipacion: 70 }),
      guardado: s.configurarComicio({ umbralParticipacion: 70 }) === 'ok',
      umbral: s.config().umbralParticipacion,
      // Intentar ajustarla.
      subir: s.configurarComicio({ maxCaracteres: 700 }) === 'ok',
      extensionDespues: s.config().maxCaracteres,
      fueraDespues: fuera()
    };
  });

  ok(d.fase === 'Publicación' && d.fueraAntes.length > 0,
     `su extensión de ${d.extension} caracteres lo deja fuera: «${d.fueraAntes[0]}»`);
  ok(d.guardable === true && d.guardado === true && d.umbral === 70,
     'y aun así guarda otro ajuste sin tocar la extensión, porque lo comprometido está exento');
  ok(d.subir === true && d.extensionDespues === d.extension,
     `subirla se admite y no cambia nada: sigue en ${d.extensionDespues}, restaurada por ser compromiso vencido`);
  ok(d.fueraDespues.length > 0,
     `así que sigue fuera del marco después de guardar: «${d.fueraDespues[0]}»`);
});

await seccion('Lo que una casa firmó por delante no adelanta a las demás', ir('Anfitrión', 'Votación'), async (page) => {
  // El Anfitrión de una casa adelanta el día, renueva la clave y vuelve: el
  // acta de la renovación es de su casa y queda fechada por delante. Ni un acta
  // del marco ni un comicio convocado en otra casa deben heredar esa hora.
  const d = await svc(page, (s) => {
    const casa = s.casaActiva();
    const ajenos = () => Object.values(s._comicios()).filter(e => e.casa !== casa).map(e => [e.id, s.faseDe(e.id)]);
    const antes = JSON.stringify(ajenos());
    s.viajarDias(5);
    const clave = s.renovarClave();
    s.volverAHoy();
    const trasVolver = JSON.stringify(ajenos());
    s._sesion.set({ nombre: 'Dirección de Zovilop', puesto: 'Propietario', comicio: null });
    const marco = s.configurarServicio({ umbralParticipacionMin: s.marco().umbralParticipacionMin === 40 ? 41 : 40 }) === 'ok';
    const trasMarco = JSON.stringify(ajenos());
    // Y un comicio que nace en otra casa, con su Anfitrión.
    const otra = Object.values(s._comicios()).find(e => e.casa !== casa && s.faseDe(e.id) !== 'Clasificación');
    const suAnfitrion = Object.entries(s.cuentasDe(otra.casa)).find(([, e]) => e.rol === 'Anfitrión')[0];
    s._sesion.set({ nombre: suAnfitrion, puesto: 'Anfitrión', comicio: otra.id, modoParticipacion: false });
    const inicio = s.iniciosConvocables('UTC', 0, 1)[0];
    const convoca = inicio ? s.convocarComicio('Ciclo de otoño', inicio) === 'ok' : false;
    const nacido = Object.values(s._comicios()).find(e => e.nombre === 'Ciclo de otoño');
    const trasConvocar = JSON.stringify(ajenos().filter(([id]) => id !== nacido?.id));
    return { antes, trasVolver, marco, trasMarco, convoca: !!convoca, trasConvocar, clave: !!clave };
  });
  ok(d.clave && d.antes === d.trasVolver, 'tras volver a hoy, las demás casas siguen en su fase');
  ok(d.marco && d.trasMarco === d.antes, `y un cambio del marco no las adelanta${d.trasMarco === d.antes ? '' : `: ${d.antes} → ${d.trasMarco}`}`);
  ok(d.convoca && d.trasConvocar === d.antes, `ni convocar en otra casa${d.trasConvocar === d.antes ? '' : `: ${d.antes} → ${d.trasConvocar}`}`);
});

await seccion('Un comicio convocado por delante en una casa no adelanta a los que nacen en otra', ir('Anfitrión', 'Votación'), async (page) => {
  const d = await svc(page, (s) => {
    const casa = s.casaActiva();
    const ajenos = () => Object.values(s._comicios()).filter(e => e.casa !== casa && !['Ciclo de primavera', 'Ciclo de otoño'].includes(e.nombre))
      .map(e => [e.id, s.faseDe(e.id)]);
    const antes = JSON.stringify(ajenos());
    s.viajarDias(5);
    const ini = s.iniciosConvocables('UTC', 0, 1)[0];
    const adelantado = !!ini && s.convocarComicio('Ciclo de primavera', ini) === 'ok';
    s.volverAHoy();
    const otra = Object.values(s._comicios()).find(e => e.casa !== casa && s.faseDe(e.id) !== 'Clasificación');
    const suAnfitrion = Object.entries(s.cuentasDe(otra.casa)).find(([, e]) => e.rol === 'Anfitrión')[0];
    s._sesion.set({ nombre: suAnfitrion, puesto: 'Anfitrión', comicio: otra.id, modoParticipacion: false });
    const inicio = s.iniciosConvocables('UTC', 0, 1)[0];
    const convoca = !!inicio && s.convocarComicio('Ciclo de otoño', inicio) === 'ok';
    return { antes, adelantado, convoca, despues: JSON.stringify(ajenos()) };
  });
  ok(d.adelantado && d.convoca, 'una casa convoca con el día adelantado, y otra, ya de vuelta en hoy');
  ok(d.despues === d.antes, `y los comicios de la segunda siguen en su fase${d.despues === d.antes ? '' : `: ${d.antes} → ${d.despues}`}`);
});

await fin();
