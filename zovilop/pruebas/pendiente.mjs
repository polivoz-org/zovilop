// Lo que se teclea en una pantalla de configuración se conserva hasta
// guardarlo, y no se guarda solo. Así, quien sale a mirar otra pantalla no
// pierde lo escrito ni firma un cambio sin querer.
//
// El formulario del comicio, el del marco del servicio, el nombre de la casa,
// la convocatoria de otro comicio y el despliegue de una casa conservan lo
// tecleado en la pestaña y lo devuelven al volver, con un aviso. No deben
// guardar por su cuenta, pasar de un comicio o una cuenta a otra, ni devolver
// lo que ya está comprometido. Si algo impide guardar, la barra lo dice junto
// al botón.
import { URL, svc, svcCon, comp, abrirNavegador, quieto, asentado, dosFotogramas, desplazamientoAcabado, ventana, dobleClic, elegirOpcion, enteroEnLaVentana, apagado, hasta } from './comun.mjs';

const { ok, ir, fin } = await abrirNavegador({ width: 1400, height: 1400 });

const CLAVE = 'zovilop.formularios';
const almacenado = (page) => page.evaluate((k) => JSON.parse(sessionStorage.getItem(k) ?? 'null'), CLAVE);

// `ngModel` escribe los campos un instante después de montarlos: se espera a
// que el nombre tenga texto.
const comicioEnPantalla = async (page) => {
  await page.waitForFunction(() => (document.querySelector('#nombre-del-comicio')?.value ?? '') !== '');
  const campos = await page.evaluate(() => ({
    nombre: document.querySelector('#nombre-del-comicio').value,
    votos: document.querySelector('#votos-por-participante').value,
    caracteres: document.querySelector('#maximo-de-caracteres').value,
    umbral: document.querySelector('#umbral-de-participacion').value,
    aviso: !!document.querySelector('[data-borrador="comicio"]')
  }));
  const ambito = await comp(page, (c) => c.ambito, 'app-configuracion');
  return { ...campos, ambito };
};
const comicioGuardado = (page) => svc(page, (s) => ({
  nombre: s.nombreDelComicio(), cfg: s.config(), ambito: s.ambitoDe(s.comicioActivo())
}));
// Salir y volver, que monta el formulario de nuevo.
const salirYVolver = async (page, fuera, ruta) => {
  await page.goto(URL + fuera); await quieto(page);
  await page.goto(URL + ruta); await quieto(page);
};

// Un borrador con la forma completa, sobre lo guardado y con un cambio, en la
// pestaña de quien está en la sesión o a nombre de otra cuenta.
const sembrarBorrador = (page, cambio, de) => svcCon(page, (s, [k, cambio, de]) => {
  const cfg = s.config(), a = s.ambitoDe(s.comicioActivo());
  sessionStorage.setItem(k, JSON.stringify([{ de: de ?? s.miNombre(), formulario: 'comicio', donde: s.comicioActivo(), valor: {
    comicio: s.nombreDelComicio(), enunciado: s.enunciadoDelComicio(), votosPorParticipante: cfg.votosPorParticipante, maxCaracteres: cfg.maxCaracteres,
    umbralParticipacion: cfg.umbralParticipacion,
    ambito: { vinculos: a.vinculos ?? null, incluidos: [...(a.incluidos ?? [])], excluidos: [...(a.excluidos ?? [])] },
    ...cambio
  } }]));
}, [CLAVE, cambio, de]);
const avisoDelBorrador = async (page) => {
  const aviso = page.locator('[data-borrador="comicio"]');
  return await aviso.count() ? (await aviso.innerText()).replace(/\s+/g, ' ').trim() : '';
};

// El formulario de un comicio en Registro, donde todo se puede cambiar, en una
// sola pestaña: cada parte empieza por lo que quedó guardado en la anterior.
const page = await ir('Anfitrión', 'Registro', '/#/espacio');

console.log('\n— El formulario del comicio conserva lo tecleado al salir y al recargar —');
{
  const antes = await comicioGuardado(page);
  const primera = await comicioEnPantalla(page);
  ok(!primera.aviso && primera.nombre === antes.nombre, `sin nada a medias, el formulario enseña lo guardado («${primera.nombre}»), sin aviso`);

  await page.locator('#nombre-del-comicio').fill('Salidas de primavera');
  await page.locator('#maximo-de-caracteres').fill(String(antes.cfg.maxCaracteres + 100));
  await page.locator('#umbral-de-participacion').fill(String(antes.cfg.umbralParticipacion + 5));
  await elegirOpcion(page, 'Ámbito', 'Solo estos vínculos');
  await salirYVolver(page, '/#/panel-anfitrion', '/#/espacio');
  const vuelta = await comicioEnPantalla(page);
  ok(vuelta.nombre === 'Salidas de primavera' && vuelta.caracteres === String(antes.cfg.maxCaracteres + 100)
     && vuelta.umbral === String(antes.cfg.umbralParticipacion + 5) && Array.isArray(vuelta.ambito.vinculos),
     `salir y volver devuelve lo tecleado: el nombre, los ${vuelta.caracteres} caracteres, el umbral del ${vuelta.umbral} % y el ámbito por vínculos`);
  ok(vuelta.aviso && /Cambios sin guardar/.test(await avisoDelBorrador(page)),
     'y lo dice: «Cambios sin guardar», con la vuelta a lo guardado al lado');
  const intacto = await comicioGuardado(page);
  ok(intacto.nombre === antes.nombre && intacto.cfg.maxCaracteres === antes.cfg.maxCaracteres && intacto.ambito.vinculos === null,
     'sin guardar nada por su cuenta: el servicio sigue con lo que tenía');

  await page.reload(); await quieto(page);
  const recargada = await comicioEnPantalla(page);
  ok(recargada.nombre === 'Salidas de primavera' && recargada.aviso, 'recargar la página tampoco se lo lleva');

  console.log('\n— Volver a lo guardado lo tira, y deja el foco en el primer campo —');
  await page.getByRole('button', { name: 'Volver a lo guardado' }).click();
  await page.locator('[data-borrador="comicio"]').waitFor({ state: 'detached' });
  const tras = await comicioEnPantalla(page);
  ok(tras.nombre === antes.nombre && tras.caracteres === String(antes.cfg.maxCaracteres) && tras.umbral === String(antes.cfg.umbralParticipacion)
     && tras.ambito.vinculos === null && !tras.aviso,
     `el nombre vuelve a «${tras.nombre}», con sus ${tras.caracteres} caracteres, su umbral del ${tras.umbral} % y su ámbito, y el aviso se va`);
  ok(await page.evaluate(() => document.activeElement?.id) === 'nombre-del-comicio',
     'el foco va al nombre, en vez de caer al principio de la página con el botón que desaparece');
  ok(await almacenado(page) === null, 'y en la pestaña no queda nada a medias');

  // Escribir y deshacer a mano no deja nada: cuenta si difiere.
  await page.locator('#maximo-de-caracteres').fill(String(antes.cfg.maxCaracteres + 50));
  ok(await almacenado(page) !== null, 'teclear deja el borrador en la pestaña');
  await page.locator('#maximo-de-caracteres').fill(String(antes.cfg.maxCaracteres));
  ok(await almacenado(page) === null, 'y dejar el campo como estaba no deja nada pendiente');
}

console.log('\n— Guardar lo da por cerrado —');
{
  const antes = await comicioGuardado(page);
  await page.locator('#maximo-de-caracteres').fill(String(antes.cfg.maxCaracteres + 50));
  await page.getByRole('button', { name: /Guardar este comicio/i }).click();
  await page.locator('[data-resultado="comicio"]').getByText(/Comicio guardado/).waitFor();
  ok(await almacenado(page) === null, 'guardar lo quita');
  await salirYVolver(page, '/#/panel-anfitrion', '/#/espacio');
  const tras = await comicioEnPantalla(page);
  ok(!tras.aviso && tras.caracteres === String(antes.cfg.maxCaracteres + 50),
     'y al volver se ve lo guardado, sin aviso de nada pendiente');
}

// El botón de guardar va al final de cuatro secciones. Con algo sin guardar, su
// barra se clava abajo y conserva el resultado hasta el cambio siguiente.
// El segundo clic de un doble clic no vuelve a guardar: diría «Nada que
// guardar» con el acta recién firmada.
console.log('\n— Un doble clic en «Guardar» guarda una vez, y lo dice —');
{
  const actas = () => svc(page, (s) => s.registro().filter(a => a.accion.startsWith('Actualiza la configuración del comicio')).length);
  const antes = await actas();
  const umbral = await svc(page, (s) => s.config().umbralParticipacion);
  await page.locator('#umbral-de-participacion').fill(String(umbral + (umbral > 90 ? -5 : 5)));
  await dobleClic(page, page.getByRole('button', { name: 'Guardar este comicio', exact: true })); await asentado(page, 500);
  const dicho = (await page.locator('[data-resultado="comicio"]').innerText()).trim();
  ok(await actas() === antes + 1 && /^Comicio guardado/.test(dicho), `una sola acta (${await actas() - antes}), y el resultado dice que se guardó: «${dicho}»`);
}

console.log('\n— La barra de guardar baja con quien recorre el formulario —');
{
  await page.setViewportSize({ width: 1400, height: 800 });
  await salirYVolver(page, '/#/panel-anfitrion', '/#/espacio');
  const antes = await comicioGuardado(page);
  await comicioEnPantalla(page);
  const barra = page.locator('[data-barra="comicio"]');
  const aLaVista = () => enteroEnLaVentana(barra);
  ok(await barra.getAttribute('data-clavada') === null && !(await aLaVista()),
     'sin nada que guardar, la barra se queda al pie del formulario, fuera de la vista');
  await page.locator('#nombre-del-comicio').fill(antes.nombre + ' de otoño');
  await page.evaluate(() => scrollTo(0, 0)); await quieto(page);
  ok(await barra.getAttribute('data-clavada') !== null && await aLaVista(),
     'con un cambio, se clava abajo y se ve desde lo alto de la página');
  ok(/Cambios sin guardar/.test(await barra.innerText()), 'y dice que hay cambios sin guardar');
  await page.getByRole('button', { name: 'Guardar este comicio', exact: true }).click();
  await page.locator('[data-resultado="comicio"]').getByText(/Comicio guardado/).waitFor();
  ok(await aLaVista() && await page.evaluate(() => document.activeElement?.textContent.trim()) === 'Guardar este comicio',
     'guardado, el resultado sigue a la vista, y el foco en el botón');
  // Aquí solo ha cambiado el nombre, lo único que se cambia con la Votación
  // abierta: el resultado no habla de los límites ni del censo.
  const dicho = (await page.locator('[data-resultado="comicio"]').innerText()).trim();
  ok(dicho === 'Comicio guardado. Los cambios valen desde ahora.', `guardado solo el nombre, no da por cambiado nada más: «${dicho}»`);
  await page.locator('#maximo-de-caracteres').fill(String(antes.cfg.maxCaracteres + 50));
  await page.getByRole('button', { name: 'Volver a lo guardado' }).click(); await quieto(page);
  ok(await barra.getAttribute('data-clavada') === null, 'y volver a lo guardado la devuelve a su sitio');
  // En pantalla baja va en el sitio de la navegación, y cuando el cambio está
  // guardado se lo devuelve sola: si no, desde el formulario no habría por
  // dónde salir.
  await page.setViewportSize({ width: 910, height: 438 });
  await page.locator('#nombre-del-comicio').fill(antes.nombre);
  await page.evaluate(() => scrollTo(0, 0)); await quieto(page);
  const hayNavegacion = () => getComputedStyle(document.querySelector('app-navegacion-inferior nav')).visibility === 'visible';
  const apartada = !(await page.evaluate(hayNavegacion));
  await page.getByRole('button', { name: 'Guardar este comicio', exact: true }).click();
  await page.locator('[data-resultado="comicio"]').getByText(/Comicio guardado/).waitFor();
  ok(apartada && await aLaVista() && await hasta(page, hayNavegacion),
     'en pantalla baja, donde aparta la navegación, el resultado se lee en su sitio y la navegación vuelve sola');
  await page.setViewportSize({ width: 1400, height: 800 });
}

console.log('\n— El de otra cuenta, y lo que no tiene forma de formulario, no se recuperan —');
{
  const antes = await comicioGuardado(page);
  const con = async (cambio, de) => {
    await sembrarBorrador(page, { comicio: 'Otro nombre', maxCaracteres: antes.cfg.maxCaracteres + 50, ...cambio }, de);
    await page.reload(); await quieto(page);
    return comicioEnPantalla(page);
  };
  // Con dos cambios: si solo se descartara el mal formado, volvería el otro. El
  // bien formado vuelve con los dos: sin él, los demás no dirían nada.
  const bueno = await con({});
  ok(bueno.aviso && bueno.nombre === 'Otro nombre' && bueno.caracteres === String(antes.cfg.maxCaracteres + 50), 'un borrador escrito en la pestaña con la forma del formulario vuelve al recargar');
  for (const [que, cambio, de] of [
    ['el de otra cuenta, en la misma pestaña', {}, 'Otra Persona'],
    ['una cifra que es texto', { maxCaracteres: '900' }],
    ['un ámbito sin listas', { ambito: { vinculos: null } }],
    ['un nombre que no cabe en el campo', { comicio: 'x'.repeat(49) }],
    ['un enunciado que no cabe en el campo', { enunciado: 'x'.repeat(121) }],
    ['un enunciado que no es texto', { enunciado: null }],
    // Leída como lista, daría una excepción por letra.
    ['una lista que es texto', { ambito: { vinculos: null, incluidos: [], excluidos: 'Irene Sanz' } }]
  ]) {
    const tras = await con(cambio, de);
    ok(!tras.aviso && tras.nombre === antes.nombre && tras.caracteres === String(antes.cfg.maxCaracteres),
       `con ${que}, el borrador entero se descarta y vuelve lo guardado`);
  }
  await page.evaluate((k) => sessionStorage.setItem(k, '{ esto no es JSON'), CLAVE);
  await page.reload(); await quieto(page);
  const roto = await comicioEnPantalla(page);
  ok(!roto.aviso && roto.nombre === antes.nombre, 'y lo que ni se puede leer tampoco tumba la pantalla');
}

console.log('\n— Deshecho a mano lo recuperado, lo que se teclee después es nuevo —');
{
  // Como en el marco: devuelto a mano lo que se dejó a medias, ya no queda nada
  // recuperado, y el cambio siguiente no se da por dejado a medias.
  const antes = await comicioGuardado(page);
  await page.locator('#nombre-del-comicio').fill(antes.nombre + ' y travesías');
  await salirYVolver(page, '/#/panel-anfitrion', '/#/espacio');
  await comicioEnPantalla(page);
  ok(/Los dejaste a medias/.test(await avisoDelBorrador(page)), `«${antes.nombre} y travesías» vuelve, dejado a medias`);
  await page.locator('#nombre-del-comicio').fill(antes.nombre); await asentado(page, 200);
  ok(await avisoDelBorrador(page) === '' && await almacenado(page) === null, 'devuelto a mano su nombre, no queda nada a medias');
  await page.locator('#maximo-de-caracteres').fill(String(antes.cfg.maxCaracteres + 50)); await asentado(page, 200);
  const aviso = await avisoDelBorrador(page);
  ok(/Cambios sin guardar/.test(aviso) && !/a medias/.test(aviso), `y los caracteres cambiados después son un cambio nuevo: «${aviso}»`);

  // El campo y el servicio cuentan el nombre en una línea: un blanco al final
  // no lo alarga, y el borrador no se ha de perder por él.
  const largo = 'Asamblea extraordinaria de la temporada de otoño'.slice(0, 48).padEnd(48, 'x') + ' ';
  await page.locator('#nombre-del-comicio').fill(largo);
  await page.reload(); await quieto(page);
  const tras = await comicioEnPantalla(page);
  ok(tras.aviso && tras.nombre.trim() === largo.trim() && tras.caracteres === String(antes.cfg.maxCaracteres + 50),
     `con 48 letras y un blanco al final, al recargar vuelve lo tecleado: «${tras.nombre}»`);
  // El que un olvido alargó al tachar un nombre no cabe, y vuelve igual: por él
  // se perdería lo demás.
  const tachado = 'Homenaje a Identidad olvidada en la sala de la ribera';
  await svcCon(page, (s, comicio) => s.guardarBorradorDeFormulario('comicio', { ...s.borradorDeFormulario('comicio'), comicio }), tachado);
  await page.reload(); await quieto(page);
  const alargado = await comicioEnPantalla(page);
  ok(alargado.aviso && alargado.nombre === tachado && alargado.caracteres === tras.caracteres && /el nombre/.test(await page.locator('#por-revisar-comicio').innerText()),
     `con los ${tachado.length} que le deja un olvido, también, y la barra dice que se revise`);
  await page.getByRole('button', { name: 'Volver a lo guardado' }).click();
  await page.locator('[data-borrador="comicio"]').waitFor({ state: 'detached' });
}

console.log('\n— Ni el orden de los vínculos ni un blanco al final del nombre son un cambio —');
{
  // Guardados dos vínculos, quitar el primero y volver a ponerlo lo pasa al
  // final: el mismo ámbito. Y el nombre se guarda sin blancos de más.
  const antes = await comicioGuardado(page);
  await elegirOpcion(page, 'Ámbito', 'Solo estos vínculos'); await asentado(page, 200);
  // Cada botón, por su sitio en la lista, que no cambia al escoger.
  const botones = page.locator('[data-vinculos] button');
  const nombres = async () => (await botones.allInnerTexts()).map(v => v.split(' · ')[0].trim());
  for (const i of [0, 1]) { await botones.nth(i).click(); await asentado(page, 150); }
  await page.getByRole('button', { name: /Guardar este comicio/i }).click();
  await page.locator('[data-resultado="comicio"]').getByText(/Comicio guardado/).waitFor();
  const guardados = (await comicioGuardado(page)).ambito.vinculos ?? [];
  ok(guardados.length === 2, `con dos vínculos guardados: ${guardados.join(' y ')}`);
  const primero = botones.nth((await nombres()).indexOf(guardados[0]));
  await primero.click(); await asentado(page, 150);
  await primero.click(); await asentado(page, 200);
  const enPantalla = await comp(page, (c) => c.ambito.vinculos, 'app-configuracion');
  ok(enPantalla.join() !== guardados.join() && [...enPantalla].sort().join() === [...guardados].sort().join()
     && await avisoDelBorrador(page) === '' && await almacenado(page) === null,
     `quitar y volver a poner «${guardados[0]}» lo deja detrás (${enPantalla.join(', ')}), y no es un cambio que guardar`);
  await page.locator('#nombre-del-comicio').fill(antes.nombre + ' '); await ventana(page, 200, 'un blanco al final no es un cambio que guardar');
  ok(await avisoDelBorrador(page) === '' && await almacenado(page) === null, `ni «${antes.nombre} », con un blanco al final`);
}

console.log('\n— Cerrar la sesión se lo lleva —');
{
  // Con el ámbito por vínculos guardado, cerrarla cambia el formulario antes de
  // que se vaya, y lo que anote entonces tampoco ha de quedar.
  const antes = await comicioGuardado(page);
  await page.locator('#maximo-de-caracteres').fill(String(antes.cfg.maxCaracteres + 50));
  ok(await almacenado(page) !== null, 'con un cambio pendiente en la pestaña');
  await svc(page, (s) => s.cerrarSesion());
  await page.waitForURL(/#\/$/);
  ok(await almacenado(page) === null, 'cerrar la sesión lo borra: quien entre después no hereda nada');
  await page.close();
}

console.log('\n— Es de su comicio: el de al lado no lo hereda —');
{
  // La Coral celebra dos: el 2, en Publicación, y el 6, en Verificación. En
  // Publicación la extensión ya está comprometida; el umbral, no.
  const page = await ir('Anfitrión', 'Publicación', '/#/espacio');
  const enDos = await comicioGuardado(page);
  await comicioEnPantalla(page);
  const otroUmbral = enDos.cfg.umbralParticipacion + (enDos.cfg.umbralParticipacion > 90 ? -5 : 5);
  await page.locator('#umbral-de-participacion').fill(String(otroUmbral));
  const pasarA = async (id) => {
    await page.goto(URL + '/#/panel-anfitrion'); await quieto(page);
    await svcCon(page, (s, id) => s.entrarEnComicio(id), id);
    await page.goto(URL + '/#/espacio'); await quieto(page);
    return comicioEnPantalla(page);
  };
  const seis = await pasarA('6');
  ok(!seis.aviso && seis.umbral === String((await comicioGuardado(page)).cfg.umbralParticipacion),
     `en el comicio 6 el formulario enseña lo suyo (${seis.umbral} %), sin aviso`);
  const dos = await pasarA('2');
  ok(dos.aviso && dos.umbral === String(otroUmbral),
     'y al volver al 2, lo que quedó a medias allí sigue allí');

  console.log('\n— Si la fase avanza con la pantalla abierta, la ratio y el umbral vuelven a lo comprometido —');
  const { votosPorParticipante: ratio, umbralParticipacion: umbral } = enDos.cfg;
  await page.locator('#votos-por-participante').fill(String(ratio >= 95 ? ratio - 5 : ratio + 1)); await asentado(page, 200);
  ok(/Los dejaste a medias/.test(await avisoDelBorrador(page)), `en la Publicación, la ratio de ${ratio} y el umbral del ${umbral} %, cambiados y sin guardar`);
  await svc(page, (s) => s.viajarDias(s.diasDeFase())); await asentado(page, 900);
  const dice = (await page.locator('[data-barra="comicio"]').innerText()).replace(/\s+/g, ' ');
  for (const [campo, valor, comprometido] of [['#votos-por-participante', ratio, `la ratio queda fijada en ${ratio}`],
    ['#umbral-de-participacion', umbral, `el umbral queda fijado en el ${umbral} %`]]) {
    const d = await page.locator(campo).evaluate((e) => ({ valor: e.value, apagado: e.disabled }));
    ok(d.apagado && d.valor === String(valor) && dice.includes(comprometido),
       `al avanzar la fase, el campo apagado vuelve a ${d.valor}, y la barra lo dice: «${comprometido}»`);
  }
  ok(await avisoDelBorrador(page) === '' && await almacenado(page) === null, 'y no queda nada sin guardar');
  await page.close();
}

console.log('\n— La ratio comprometida y el ámbito congelado no se recuperan —');
{
  // En Votación ya no se tocan: un borrador que los cambie no puede ponerlos en
  // pantalla.
  const page = await ir('Anfitrión', 'Votación', '/#/espacio');
  const antes = await comicioGuardado(page);
  await comicioEnPantalla(page);
  await sembrarBorrador(page, { votosPorParticipante: antes.cfg.votosPorParticipante + 7, ambito: { vinculos: ['Inventado'], incluidos: [], excluidos: [] } });
  await page.reload(); await quieto(page);
  const tras = await comicioEnPantalla(page);
  ok(tras.votos === String(antes.cfg.votosPorParticipante), `el campo apagado enseña la ratio comprometida (${tras.votos})`);
  ok(JSON.stringify(tras.ambito) === JSON.stringify(antes.ambito), 'y el ámbito, el declarado');
  ok(!tras.aviso && await almacenado(page) === null, 'sin otra cosa que difiera, no queda nada pendiente ni aviso que dar');
  await page.close();
}

console.log('\n— Si la fase congela lo recuperado con la pantalla abierta, ya no se da por dejado a medias —');
{
  // Lo recuperado es solo el ámbito: al congelarse vuelve al declarado, y lo que
  // se cambie después es nuevo.
  const page = await ir('Anfitrión', 'Verificación', '/#/espacio');
  const antes = await comicioGuardado(page);
  await comicioEnPantalla(page);
  await elegirOpcion(page, 'Ámbito', 'Solo estos vínculos');
  await salirYVolver(page, '/#/panel-anfitrion', '/#/espacio');
  await comicioEnPantalla(page);
  ok(/Los dejaste a medias/.test(await avisoDelBorrador(page)), 'el ámbito escogido vuelve, dejado a medias');
  await svc(page, (s) => s.viajarDias(s.diasDeFase())); await asentado(page, 900);
  ok(await avisoDelBorrador(page) === '' && await almacenado(page) === null,
     'la fase congela el ámbito, y con él se van el aviso y el borrador');
  const umbral = antes.cfg.umbralParticipacion === 100 ? 99 : antes.cfg.umbralParticipacion + 1;
  await page.locator('#umbral-de-participacion').fill(String(umbral)); await asentado(page, 300);
  const aviso = await avisoDelBorrador(page);
  ok(/Cambios sin guardar/.test(aviso) && !/a medias/.test(aviso),
     `y un umbral cambiado después es un cambio nuevo: «${aviso}»`);
  await page.close();
}

console.log('\n— Y lo dice a la vista, con el foco en «Guardar este comicio» —');
{
  // El campo que se cierra suelta el foco, y la barra, sin nada que guardar, se
  // iría al final del formulario con el aviso dentro.
  const page = await ir('Anfitrión', 'Verificación', '/#/espacio');
  await comicioEnPantalla(page);
  await page.locator('#enunciado-del-comicio').fill('¿Qué cantamos en primavera?'); await asentado(page, 300);
  await svc(page, (s) => s.viajarDias(s.diasDeFase())); await asentado(page, 900);
  const barra = page.locator('[data-barra="comicio"]'), dice = (await barra.innerText()).replace(/\s+/g, ' ').trim();
  ok(/La fase ha avanzado con la pantalla abierta: el (?:enunciado queda como se fijó|comicio sigue sin enunciado)\./.test(dice) && await barra.getAttribute('data-clavada') !== null,
     `la barra sigue fija con su aviso: «${dice}»`);
  const foco = await page.evaluate(() => document.activeElement?.getAttribute('data-guardar') ?? document.activeElement?.tagName);
  ok(foco === 'comicio', `y el foco, que estaba en el enunciado, pasa a «Guardar este comicio» (${foco})`);
  await svc(page, (s) => s.viajarDias(-7)); await asentado(page, 600);
  ok(await page.locator('#enunciado-del-comicio').isEditable() && !/La fase ha avanzado/.test(await barra.innerText()),
     'de vuelta a la fase de antes, el enunciado se reabre y la barra deja de darlo por fijado');
  await page.close();
}

console.log('\n— Al volver, también dice qué cambios dejados a medias ya no se guardarán —');
{
  const page = await ir('Anfitrión', 'Verificación', '/#/espacio');
  await comicioEnPantalla(page);
  await page.locator('#enunciado-del-comicio').fill('¿Qué cantamos en primavera?'); await asentado(page, 300);
  await page.goto(URL + '/#/panel-anfitrion'); await quieto(page);
  await svc(page, (s) => s.viajarDias(s.diasDeFase())); await asentado(page, 600);
  await page.goto(URL + '/#/espacio'); await quieto(page); await comicioEnPantalla(page);
  const barra = page.locator('[data-barra="comicio"]'), dice = (await barra.innerText()).replace(/\s+/g, ' ').trim();
  ok(/La fase ha avanzado desde que dejaste estos cambios a medias: el (?:enunciado queda como se fijó|comicio sigue sin enunciado)\./.test(dice) && await barra.getAttribute('data-clavada') !== null,
     `lo dice la barra, fija: «${dice}»`);
  await salirYVolver(page, '/#/panel-anfitrion', '/#/espacio'); await comicioEnPantalla(page);
  ok(!/La fase ha avanzado/.test(await barra.innerText()), 'y en la visita siguiente ya no lo repite');
  await page.close();
}

console.log('\n— En la Clasificación, el umbral comprometido no se recupera —');
{
  // El nombre sigue abierto y vuelve; el umbral, comprometido al abrirse la
  // Votación, no.
  const page = await ir('Anfitrión', 'Clasificación', '/#/espacio');
  const antes = await comicioGuardado(page);
  await comicioEnPantalla(page);
  const otro = antes.cfg.umbralParticipacion >= 95 ? 50 : antes.cfg.umbralParticipacion + 5;
  await sembrarBorrador(page, { comicio: antes.nombre + ' (borrador)', umbralParticipacion: otro });
  await page.reload(); await quieto(page);
  const tras = await comicioEnPantalla(page);
  ok(tras.nombre === antes.nombre + ' (borrador)' && tras.umbral === String(antes.cfg.umbralParticipacion),
     `vuelve el nombre tecleado, y el campo apagado sigue en el ${tras.umbral} % comprometido, no en el ${otro}`);
  await page.close();
}

console.log('\n— El marco del servicio, igual —');
{
  const page = await ir('Propietario', null, '/#/servicio');
  const antes = await svc(page, (s) => s.marco());
  const maximo = page.getByLabel('Ratio de votos: máximo');
  const moneda = page.getByLabel('Moneda en la que se factura el servicio');
  const otraMoneda = antes.moneda === 'ARS' ? 'EUR' : 'ARS';
  const enPantalla = async () => {
    await page.waitForFunction(() => (document.querySelector('#umbral-minimo')?.value ?? '') !== '');
    return { maximo: await maximo.inputValue(), moneda: await moneda.inputValue(),
             aviso: await page.locator('[data-borrador="marco"]').count() > 0 };
  };
  ok(!(await enPantalla()).aviso, 'sin nada a medias, sin aviso');
  await maximo.fill(String(antes.votosMax + 5));
  await moneda.selectOption(otraMoneda);
  await salirYVolver(page, '/#/panel-propietario', '/#/servicio');
  const vuelta = await enPantalla();
  ok(vuelta.maximo === String(antes.votosMax + 5) && vuelta.moneda === otraMoneda && vuelta.aviso,
     `salir y volver devuelve el máximo de ${vuelta.maximo} votos y la moneda ${vuelta.moneda}, con su aviso`);
  const intacto = await svc(page, (s) => s.marco());
  ok(intacto.votosMax === antes.votosMax && intacto.moneda === antes.moneda, 'sin guardar nada por su cuenta');
  await page.reload(); await quieto(page);
  ok((await enPantalla()).maximo === String(antes.votosMax + 5), 'recargar tampoco se lo lleva');

  await page.getByRole('button', { name: 'Volver a lo guardado' }).click();
  await page.locator('[data-borrador="marco"]').waitFor({ state: 'detached' });
  const tirado = await enPantalla();
  ok(tirado.maximo === String(antes.votosMax) && tirado.moneda === antes.moneda && !tirado.aviso,
     'volver a lo guardado lo tira y se va el aviso');
  ok(await page.evaluate(() => document.activeElement?.id) === 'votos-minimo' && await almacenado(page) === null,
     'con el foco en la primera casilla y nada en la pestaña');

  // Deshacerlo a mano también lo da por descartado: un cambio nuevo es de
  // ahora, no «dejado a medias».
  await maximo.fill(String(antes.votosMax + 5));
  await salirYVolver(page, '/#/panel-propietario', '/#/servicio');
  await enPantalla();
  await maximo.fill(String(antes.votosMax)); await asentado(page, 300);
  ok(!(await enPantalla()).aviso && await almacenado(page) === null, 'devolverlo a mano a lo guardado lo descarta');
  await maximo.fill(String(antes.votosMax + 1)); await asentado(page, 300);
  const deAhora = (await page.locator('[data-borrador="marco"]').innerText()).replace(/\s+/g, ' ');
  ok(/Cambios sin guardar\./.test(deAhora) && !/a medias/.test(deAhora), `y lo tecleado después no se anuncia como dejado a medias: «${deAhora}»`);
  await page.getByRole('button', { name: 'Volver a lo guardado' }).click();
  await page.locator('[data-borrador="marco"]').waitFor({ state: 'detached' });

  await maximo.fill(String(antes.votosMax + 5));
  await page.getByRole('button', { name: /Guardar el marco del servicio/i }).click();
  await page.locator('[data-resultado="marco"]').getByText(/guardado/).waitFor();
  ok(await almacenado(page) === null, 'y guardar lo da por cerrado');
  await salirYVolver(page, '/#/panel-propietario', '/#/servicio');
  const guardado = await enPantalla();
  ok(!guardado.aviso && guardado.maximo === String(antes.votosMax + 5), 'al volver, lo guardado y sin aviso');

  // Un borrador con una moneda que no existe no tiene la forma del marco: se
  // descarta entero, sin dejar la moneda en blanco ni nada «a medias».
  await svcCon(page, (s, k) => {
    const marco = s.marco();
    sessionStorage.setItem(k, JSON.stringify([{ de: s.miNombre(), formulario: 'marco', donde: '', valor: {
      ...marco, votosMax: marco.votosMax + 2, moneda: 'ZZZ' } }]));
  }, CLAVE);
  await page.reload(); await quieto(page);
  const roto = await enPantalla();
  ok(!roto.aviso && roto.moneda === antes.moneda && roto.maximo === String(antes.votosMax + 5),
     `uno con la moneda «ZZZ» se descarta entero: vuelve lo guardado (${roto.moneda}, ${roto.maximo} votos), sin aviso`);

  // Un precio vacío cuenta como cero: con la tarifa guardada en 0, vaciar su
  // casilla no es un cambio que guardar.
  await svc(page, (s) => s.configurarServicio({ precioMaxPorUsuario: 0 }) === 'ok');
  await page.reload(); await quieto(page);
  await page.locator('#precio-maximo').fill(''); await asentado(page, 300);
  ok(!(await enPantalla()).aviso && await almacenado(page) === null, 'con la tarifa guardada en 0, vaciar su casilla no deja nada sin guardar');
  await page.close();
}

// La convocatoria de otro comicio, el nombre de la casa y el despliegue de una
// casa nueva se conservan igual, el calendario con lo elegido y confirmado, y
// cada uno tiene su vuelta atrás.
console.log('\n— La convocatoria, el nombre de la casa y el despliegue, igual —');
{
  const page = await ir('Anfitrión', 'Registro', '/#/espacio');
  const casa = await svc(page, (s) => s.nombreDeLaCasa());
  await page.waitForFunction(() => (document.querySelector('#nombre-de-la-casa')?.value ?? '') !== '');
  ok(await page.locator('[data-borrador]').count() === 0, 'sin nada a medias, ningún aviso');
  await page.locator('#nombre-de-la-casa').fill(casa + ' Cultural');
  await page.locator('[data-preparar-convocatoria]').click();
  await page.locator('#nombre-del-nuevo-comicio').fill('Presupuestos de 2027');
  // Otro día que el que propone la casa, que cambia con el día en que se abre
  // la DEMO: si no, conservarlo no diría nada.
  const propio = await svc(page, (s) => s.preferenciasDeCalendario());
  const otroDia = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'][((propio?.diaDeCierre ?? 0) + 3) % 7];
  await page.locator('#convocatoria-dia').selectOption({ label: otroDia }); await asentado(page, 300);
  const inicios = await page.locator('#convocatoria-inicio option').evaluateAll((os) => os.map((o) => o.value));
  await page.locator('#convocatoria-inicio').selectOption(inicios[2]); await dosFotogramas(page);
  await page.locator('#convocatoria-confirmacion').check(); await asentado(page, 300);
  const enPantalla = async () => {
    await page.waitForFunction(() => (document.querySelector('#nombre-de-la-casa')?.value ?? '') !== '');
    return page.evaluate(() => ({
      casa: document.querySelector('#nombre-de-la-casa').value,
      convocatoria: document.querySelector('#nombre-del-nuevo-comicio')?.value ?? null,
      dia: document.querySelector('#convocatoria-dia')?.selectedOptions[0]?.textContent.trim() ?? null,
      inicio: document.querySelector('#convocatoria-inicio')?.value ?? null,
      confirmada: document.querySelector('#convocatoria-confirmacion')?.checked ?? null,
      avisos: [...document.querySelectorAll('[data-borrador]')].map((e) => e.dataset.borrador)
    }));
  };
  for (const [como, volver] of [['salir y volver', () => salirYVolver(page, '/#/panel-anfitrion', '/#/espacio')],
                                ['recargar', async () => { await page.reload(); await quieto(page); }]]) {
    await volver();
    const v = await enPantalla();
    ok(v.casa === casa + ' Cultural' && v.avisos.includes('casa'), `${como} devuelve el nombre de la casa a medias («${v.casa}»), con su aviso`);
    ok(v.convocatoria === 'Presupuestos de 2027' && v.dia === otroDia && v.inicio === inicios[2] && v.confirmada && v.avisos.includes('convocatoria'),
       `  y la convocatoria abierta, con su nombre, el ${otroDia.toLowerCase()}, el inicio del ${v.inicio} y el calendario confirmado, con su aviso`);
  }
  ok(await svc(page, (s) => s.nombreDeLaCasa()) === casa && await svc(page, (s) => s.comicioConEseNombre('Presupuestos de 2027')) === '',
     'sin renombrar ni convocar nada por su cuenta');
  await page.locator('[data-borrador="casa"]').getByRole('button').click(); await asentado(page, 300);
  await page.locator('#convocar').getByRole('button', { name: 'Cancelar' }).click(); await asentado(page, 300);
  const tirado = await enPantalla();
  ok(tirado.casa === casa && tirado.convocatoria === null && !tirado.avisos.length && await almacenado(page) === null,
     `volver al nombre de la casa y cancelar la convocatoria lo descartan: «${tirado.casa}», sin convocatoria abierta ni nada en la pestaña`);
  // Y abrirla otra vez, sin salir, la abre vacía: el nombre cancelado no
  // vuelve, ni al campo ni a la pestaña.
  await page.locator('[data-preparar-convocatoria]').click(); await asentado(page, 300);
  const reabierta = await enPantalla();
  ok(reabierta.convocatoria === '' && !reabierta.avisos.length && await almacenado(page) === null,
     `  y abrirla otra vez la abre vacía («${reabierta.convocatoria}»), sin aviso ni nada en la pestaña`);
  await page.locator('#convocar').getByRole('button', { name: 'Cancelar' }).click(); await asentado(page, 300);
  await salirYVolver(page, '/#/panel-anfitrion', '/#/espacio');
  const despues = await enPantalla();
  ok(despues.casa === casa && despues.convocatoria === null && !despues.avisos.length, 'y al volver no reaparecen');
  await page.close();

  // El despliegue de una casa nueva, del Técnico.
  const tecnico = await ir('Técnico', null, '/#/espacios');
  await tecnico.locator('#nombre-de-la-organizacion').fill('Cooperativa La Huerta');
  await tecnico.locator('#anfitrion-de-la-casa').fill('Lucía Ferrer');
  await tecnico.locator('#vinculo-del-anfitrion').fill('Consejo rector');
  await tecnico.locator('#despliegue-confirmacion').check(); await asentado(tecnico, 300);
  await salirYVolver(tecnico, '/#/panel-tecnico', '/#/espacios');
  await tecnico.waitForFunction(() => (document.querySelector('#nombre-de-la-organizacion')?.value ?? '') !== '');
  const alta = () => tecnico.evaluate(() => ({
    campos: ['#nombre-de-la-organizacion', '#anfitrion-de-la-casa', '#vinculo-del-anfitrion'].map((c) => document.querySelector(c).value),
    confirmada: document.querySelector('#despliegue-confirmacion')?.checked ?? null,
    aviso: !!document.querySelector('[data-borrador="despliegue"]')
  }));
  const v = await alta();
  ok(v.campos.join(' · ') === 'Cooperativa La Huerta · Lucía Ferrer · Consejo rector' && v.confirmada && v.aviso,
     `el despliegue vuelve como se dejó: ${v.campos.join(' · ')}, con el calendario confirmado y su aviso`);
  ok(await svc(tecnico, (s) => s.casaConEseNombre('Cooperativa La Huerta')) === '', '  sin desplegar nada por su cuenta');
  await tecnico.getByRole('button', { name: 'Empezar de nuevo' }).click(); await asentado(tecnico, 300);
  const vacio = await alta();
  ok(vacio.campos.every((c) => c === '') && !vacio.confirmada && !vacio.aviso && await almacenado(tecnico) === null
     && await tecnico.evaluate(() => document.activeElement?.id) === 'nombre-de-la-organizacion',
     '«Empezar de nuevo» lo vacía, sin nada en la pestaña y con el foco en su primer campo');
  await tecnico.close();
}

// Pulsa un nombre de la lista y cuenta dónde acaba su campo: antes, fuera de la
// vista; después, dentro y sin tapar.
const llevar = async (page, barra, nombre, destino, desde) => {
  const visto = (sel, barra) => page.evaluate(([sel, barra]) => {
    const r = document.querySelector(sel).getBoundingClientRect();
    const arriba = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    const abajo = Math.min(innerHeight, document.querySelector(barra).getBoundingClientRect().top);
    return r.top >= arriba && r.bottom <= abajo;
  }, [sel, barra]);
  await page.evaluate((d) => scrollTo(0, d === 'final' ? document.documentElement.scrollHeight : 0), desde); await dosFotogramas(page);
  const antes = await visto(destino, barra);
  const boton = page.locator(`${barra} [data-por-revisar]`).getByRole('button', { name: nombre, exact: true });
  if (!(await boton.count())) return { antes, despues: false, foco: false };
  // Lleva al campo con un desplazamiento suave, que la firma de la pantalla no ve.
  await boton.click(); await desplazamientoAcabado(page);
  return { antes, despues: await visto(destino, barra),
           foco: await page.evaluate((sel) => document.activeElement === document.querySelector(sel), destino) };
};
// La frase entera, o nada, sin esperar: que no esté es una respuesta.
const frase = async (lista) => (await lista.count()) ? (await lista.innerText()).replace(/\s+/g, ' ').trim() : '';
const id = async (lista) => (await lista.count()) ? await lista.getAttribute('id') : '(ninguna)';

// La barra dice qué apaga el botón, en el orden de la pantalla, y cada nombre
// lleva a su campo, a la vista y con el foco. También sin cambios, si lo
// guardado quedó fuera de un marco más estrecho.
console.log('\n— Lo que impide guardar, dicho junto al botón y a un clic de su campo —');
{
  const page = await ir('Anfitrión', 'Registro', '/#/espacio');
  await page.setViewportSize({ width: 1400, height: 800 });
  const antes = await comicioGuardado(page);
  const marco = await svc(page, (s) => s.marco());
  await comicioEnPantalla(page);
  const barra = page.locator('[data-barra="comicio"]');
  const lista = barra.locator('[data-por-revisar]');
  const guardar = page.getByRole('button', { name: 'Guardar este comicio', exact: true });
  ok(await lista.count() === 0 && !(await apagado(guardar)), 'con todo en regla, nada que revisar, y el botón se pulsa');

  await page.locator('#nombre-del-comicio').fill('');
  await page.locator('#votos-por-participante').fill(String(marco.votosMax + 1)); await quieto(page);
  // La cifra que aún se escribe no está mal, porque puede que no esté entera,
  // pero se nombra entre lo que falta, sin rojo: el botón apagado dice siempre
  // por qué.
  ok(await frase(lista) === 'Para guardar, faltan el nombre y la ratio.' && await lista.getAttribute('data-grave') === null,
     `con el foco aún en la ratio, la barra la nombra entre lo que falta, sin rojo: «${await frase(lista)}»`);
  ok(await guardar.getAttribute('aria-describedby') === await id(lista),
     'y el botón apagado la tiene por descripción, también mientras se escribe');
  await elegirOpcion(page, 'Ámbito', 'Solo estos vínculos'); await quieto(page);
  // Lo que está mal va delante, y lo que solo falta (un nombre borrado, un
  // vínculo por escoger), detrás.
  ok(await frase(lista) === 'Para guardar, revisa la ratio, y faltan el nombre y un vínculo.' && await lista.getAttribute('data-grave') !== null,
     `con tres cosas que lo impiden, la barra las nombra, en rojo por los votos: «${await frase(lista)}»`);
  ok(await apagado(guardar) && await guardar.getAttribute('aria-describedby') === await id(lista),
     'y el botón apagado la tiene por descripción');
  for (const [nombre, destino, desde] of [
    ['el nombre', '#nombre-del-comicio', 'final'],
    ['la ratio', '#votos-por-participante', 'principio'],
    ['un vínculo', '[data-vinculos] button', 'principio']
  ]) {
    const l = await llevar(page, '[data-barra="comicio"]', nombre, destino, desde);
    ok(!l.antes && l.despues && l.foco,
       `«${nombre}», desde el ${desde} de la página, pone su campo a la vista y le da el foco (${l.antes ? 'ya se veía' : l.despues ? (l.foco ? 'a la vista y con el foco' : 'a la vista, sin el foco') : 'tapado o fuera'})`);
  }

  await page.locator('#nombre-del-comicio').fill(antes.nombre);
  await page.locator('#votos-por-participante').fill(String(antes.cfg.votosPorParticipante)); await quieto(page);
  ok(await frase(lista) === 'Para guardar, falta un vínculo.' && await lista.getAttribute('data-grave') === null,
     `arreglado lo demás, queda lo que falta, sin rojo: «${await frase(lista)}»`);
  await page.locator('[data-vinculos] button').first().click(); await quieto(page);
  ok(await lista.count() === 0 && !(await apagado(guardar)) && await guardar.getAttribute('aria-describedby') === null,
     'y con un vínculo escogido, la lista se va y el botón se enciende, sin descripción que ya no dice nada');

  // Sin tocar nada: el Propietario estrecha el marco por debajo de lo guardado.
  await page.getByRole('button', { name: 'Volver a lo guardado' }).click(); await quieto(page);
  await svc(page, (s) => s._marco.update(c => ({ ...c, caracteresMax: s.config().maxCaracteres - 50 })));
  await asentado(page, 400);
  const texto = (await barra.innerText()).replace(/\s+/g, ' ');
  ok(await barra.getAttribute('data-clavada') === null && await frase(lista) === 'Para guardar, revisa la extensión.'
     && !/Sin cambios por guardar|Cambios sin guardar/.test(texto) && await apagado(guardar),
     `sin cambios y con lo guardado fuera del marco, lo dice igual, sin «Sin cambios por guardar»: «${texto.trim()}»`);
  await page.close();
}
// En el teléfono, lo que falta ocupa el sitio del botón apagado: la barra
// clavada no crece por decirlo.
{
  const page = await ir('Anfitrión', 'Registro', '/#/espacio');
  await page.setViewportSize({ width: 390, height: 844 });
  const antes = await comicioGuardado(page);
  await comicioEnPantalla(page);
  const barra = page.locator('[data-barra="comicio"]');
  const boton = barra.locator(':scope > button');
  await page.locator('#maximo-de-caracteres').fill(String(antes.cfg.maxCaracteres + 50)); await quieto(page);
  const conBoton = Math.round((await barra.boundingBox()).height);
  await page.locator('#votos-por-participante').fill('999');
  await elegirOpcion(page, 'Ámbito', 'Solo estos vínculos'); await quieto(page);
  const sinBoton = Math.round((await barra.boundingBox()).height);
  ok(await boton.isHidden() && await barra.locator('[data-por-revisar]').isVisible() && sinBoton <= conBoton,
     `a 390 px, lo que falta va en lugar del botón apagado: la barra mide ${sinBoton} px, y con el botón, ${conBoton}`);
  await page.locator('#votos-por-participante').fill(String(antes.cfg.votosPorParticipante));
  await page.locator('[data-vinculos] button').first().click(); await quieto(page);
  ok(await boton.isVisible() && !(await apagado(boton)), 'y arreglado, vuelve el botón, encendido');
  await page.close();
}
{
  const page = await ir('Propietario', null, '/#/servicio');
  await page.setViewportSize({ width: 1400, height: 800 });
  const lista = page.locator('[data-barra="marco"] [data-por-revisar]');
  const guardar = page.getByRole('button', { name: 'Guardar el marco del servicio', exact: true });
  await page.locator('#umbral-minimo').fill('120');
  await page.locator('#caracteres-maximo').fill('');
  await page.locator('#precio-maximo').fill('-1'); await page.locator('#precio-maximo').blur(); await quieto(page);
  ok(await frase(lista) === 'Para guardar, revisa la extensión, el umbral y el precio.'
     && await guardar.getAttribute('aria-describedby') === await id(lista),
     `en el marco, igual: «${await frase(lista)}»`);
  const l = await llevar(page, '[data-barra="marco"]', 'la extensión', '#caracteres-maximo', 'final');
  ok(!l.antes && l.despues && l.foco, 'y de un rango con una casilla vacía, lleva a la vacía');
  await page.close();
}

await fin();
