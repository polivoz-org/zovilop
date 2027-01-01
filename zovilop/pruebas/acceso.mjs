// La pantalla de acceso, rol y después fase, no nombra ninguna organización:
// cada rol llega a donde debe y cada fase, a la casa que la enseña. Quien
// visita la DEMO viene a ver una fase, y no sabe qué casa está en ella.
//
// Y fuera hay una sola barra, la de la portada, el manifiesto y la metodología,
// que es la de dentro: sobre la página, cerrada por un filete de tinta, con la
// marca, las lecturas (la que se lee, marcada) y la salida. Con sesión no
// ofrece «Acceder»: lleva a la sala que la fase tiene abierta o al Inicio.
// Y «Volver…», sin caja, lleva su flecha a ras de la columna.
import { URL, CLAVES, COLORES, abrirNavegador, asentado, dobleClic, quieto, hasta, svc, activarCuenta, volverAEntrar, comp } from './comun.mjs';
import { CASAS as SEMBRADAS } from '../src/services/datos-demo.ts';

const { ok, nuevaSesion, ir, fin } = await abrirNavegador({ width: 1280, height: 900 });

// Las casas, de la siembra: que no se nombre ninguna vale para todas, también
// para una nueva, que escrita a mano no se miraría.
const CASAS = Object.values(SEMBRADAS).map((c) => c.nombre);
const noNombraNinguna = (texto, donde) => {
  const nombradas = CASAS.filter((casa) => texto.toLowerCase().includes(casa.toLowerCase()));
  ok(nombradas.length === 0, `${donde} no se nombra ninguna casa, de ${CASAS.length}${nombradas.length ? `: sale ${nombradas.join(', ')}` : ''}`);
};
const FASES = ['Registro', 'Verificación', 'Publicación', 'Votación', 'Clasificación'];
// Qué casa enseña cada fase, según la siembra.
const CASA_DE = { 'Registro': 'Club Alpino Brezalta', 'Verificación': 'Coral de Torrecierzo', 'Publicación': 'Coral de Torrecierzo', 'Votación': 'Ateneo de Valdebruma', 'Clasificación': 'Asociación Vecinal Puente Verde' };

// «Volver…» es un botón sin caja que abre su renglón: su flecha va a ras de la
// columna, como el título y las filas, porque el botón mete en el margen su
// relleno y su borde (`a-ras`, styles.css); si solo metiera el relleno, la
// flecha quedaría 1 px adentro. Cuánto se aparta la flecha del borde de lo que
// la contiene, en px.
const flechaARas = (page, nombre) => page.getByRole('button', { name: nombre }).evaluate((bt) => {
  let col = bt.parentElement;
  while (/^(inline|contents)/.test(getComputedStyle(col).display)) col = col.parentElement;
  const s = getComputedStyle(col);
  const izq = col.getBoundingClientRect().left + parseFloat(s.borderLeftWidth) + parseFloat(s.paddingLeft);
  return Math.round((bt.querySelector('svg').getBoundingClientRect().left - izq) * 10) / 10;
});

console.log('\n— Panel 1: el rol —');
// Sin entrar, en una sola pestaña, de un paso al siguiente.
const page = await nuevaSesion();
{
  const texto = await page.locator('main').innerText();
  ok(/Elige un rol/.test(texto), 'el encabezado pide un rol');
  ok(/EN UNA ORGANIZACIÓN/i.test(texto), 'grupo «En una organización»');
  ok(/EN EL SERVICIO/i.test(texto), 'grupo «En el servicio»');
  ok(/Después eliges en qué fase entras\./.test(texto), 'que anuncia el paso siguiente sin dar las fases por las de un solo comicio');
  noNombraNinguna(texto, 'en los roles');
  // Un botón cada uno: primero los de organización, después los del servicio.
  const orden = await page.locator('main button').allInnerTexts();
  const soloRoles = orden.filter(t => /^(Participante|Gestor|Anfitrión|Técnico|Propietario)/.test(t)).map(t => t.split('\n')[0]);
  ok(JSON.stringify(soloRoles) === JSON.stringify(['Participante', 'Gestor', 'Anfitrión', 'Técnico', 'Propietario']),
    'un botón por rol, en su orden: ' + soloRoles.join(', '));
  ok(await page.getByRole('button', { name: /Reiniciar la DEMO/ }).count() === 1, 'reinicio de la DEMO disponible');
  // Quien llega sin saber por dónde empezar encuentra una sugerencia: el
  // recorrido más corto, votar. Pulsada, da los dos pasos (más abajo).
  const sugerencia = page.locator('[data-primer-recorrido]');
  const sugiere = (await sugerencia.innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
  ok(await sugerencia.isVisible() && sugiere === '¿Es tu primera vez? Prueba a votar',
     `sugiere un primer recorrido: «${sugiere}»`);

  // Reiniciar borra todo lo hecho en la pestaña: pide confirmación. El foco lo
  // pone la pantalla al pintar la pregunta, y se espera a que llegue.
  const enfocado = (patron) => hasta(page, (p) => new RegExp(p).test(document.activeElement?.textContent?.trim() ?? ''), patron.source);
  const sinPregunta = () => hasta(page, () => !document.querySelector('[data-confirmar-reinicio]'));
  await page.getByRole('button', { name: /Reiniciar la DEMO/ }).click(); await enfocado(/^No, dejarla como está$/);
  const enFoco = await page.evaluate(() => document.activeElement?.textContent?.trim());
  ok(await page.locator('[data-confirmar-reinicio]').isVisible() && enFoco === 'No, dejarla como está',
     `el primer clic pregunta, con el foco en «No»: «${enFoco}»`);
  await page.getByRole('button', { name: 'No, dejarla como está' }).click();
  await sinPregunta(); await enfocado(/^Reiniciar la DEMO/);
  ok(await page.locator('[data-confirmar-reinicio]').count() === 0 && await page.getByRole('button', { name: /Reiniciar la DEMO/ }).count() === 1,
     'y «No» lo deja todo como estaba');
  const vuelta = await page.evaluate(() => document.activeElement?.textContent?.trim());
  ok(/^Reiniciar la DEMO/.test(vuelta ?? ''), `con el foco de vuelta en el enlace: «${vuelta}»`);
  await page.keyboard.press('Enter'); await enfocado(/^No, dejarla como está$/);
  ok(await page.locator('[data-confirmar-reinicio]').isVisible(), 'Intro sobre el enlace vuelve a preguntar');
  await page.keyboard.press('Escape'); await sinPregunta(); await enfocado(/^Reiniciar la DEMO/);
  ok(await page.locator('[data-confirmar-reinicio]').count() === 0
     && /^Reiniciar la DEMO/.test(await page.evaluate(() => document.activeElement?.textContent?.trim()) ?? ''),
     'y Escape desiste, también con el foco de vuelta en el enlace');
  await page.evaluate(() => { window.marcaSinRecargar = true; });
  await page.getByRole('button', { name: /Reiniciar la DEMO/ }).click(); await asentado(page, 200);
  await Promise.all([page.waitForEvent('load'), page.getByRole('button', { name: 'Sí, reiniciar' }).click()]);
  await quieto(page);
  ok(await page.evaluate(() => !window.marcaSinRecargar), '«Sí, reiniciar» vuelve a empezar');
}

// Quien abre un enlace a una sala llega al acceso sin pasar por la portada: que
// es una DEMO, con organizaciones ficticias, se lee sin bajar, también en un
// teléfono.
console.log('\n— Y quien llega por un enlace lee, sin bajar, que es una DEMO —');
{
  const porEnlace = await nuevaSesion({ viewport: { width: 390, height: 844 }, etiqueta: 'acceso por un enlace' });
  await porEnlace.goto(URL + '/#/votar'); await quieto(porEnlace);
  const d = await porEnlace.evaluate(() => {
    const p = document.querySelector('[data-es-una-demo]');
    return { hash: location.hash, dice: p?.textContent.trim() ?? '', abajo: p ? Math.round(p.getBoundingClientRect().bottom) : Infinity, alto: innerHeight };
  });
  ok(d.hash === '#/login' && d.dice === 'Es una DEMO, con organizaciones ficticias.' && d.abajo <= d.alto,
     `a 390 × 844, el acceso lo dice a la vista: «${d.dice}» (acaba a ${d.abajo} px de ${d.alto})`);
  await porEnlace.close();
}

console.log('\n— Panel 2: la fase, y nada más —');
{
  await page.getByRole('button', { name: /^Participante/ }).click();
  await asentado(page, 300);
  const texto = await page.locator('main').innerText();
  ok(/Elige una fase/.test(texto), 'el encabezado pide una fase');
  // Sin esto, quien firma en la Publicación buscaría su texto en la Votación.
  const cadaUna = (await page.locator('[data-cada-una]').innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
  ok(cadaUna === 'Cada una es de un comicio distinto. Para seguir uno, entra y mueve el día con «DEMO».' && await page.getByRole('list', { name: 'Las fases', exact: true }).count() === 1,
     `y dice que cada una es de otro comicio, también al oído, y cómo se sigue uno: «${cadaUna}»`);
  ok(await page.locator('[data-primer-recorrido]').count() === 0, 'la sugerencia del primer recorrido se queda en los roles');
  noNombraNinguna(texto, 'en las fases');
  // El nombre de cada botón es la fase a secas; lo abierto en ella va como
  // descripción.
  const botones = await page.locator('main button').evaluateAll((els) => els.map((e) => ({
    nombre: (e.getAttribute('aria-label') || e.innerText).trim(),
    describe: e.getAttribute('aria-describedby') ? document.getElementById(e.getAttribute('aria-describedby'))?.textContent.trim() : null
  })));
  const fases = botones.filter(bt => FASES.includes(bt.nombre));
  ok(JSON.stringify(fases.map(f => f.nombre)) === JSON.stringify(FASES), 'las fases en orden: ' + fases.map(f => f.nombre).join(', '));
  ok(fases.every(f => f.describe), 'y cada una dice debajo qué está abierto en ella');
  const resto = botones.filter(bt => !FASES.includes(bt.nombre)).map(bt => bt.nombre);
  ok(resto.length === 1 && /Volver a los roles/.test(resto[0]), 'nada más que las cinco fases y el volver: ' + JSON.stringify(resto));
  const flecha = await flechaARas(page, /Volver a los roles/);
  ok(Math.abs(flecha) <= 0.5, `la flecha de «Volver a los roles» va a ras de la columna de las fases (a ${flecha} px)`);
  // Volver deshace la elección.
  await page.getByRole('button', { name: /Volver a los roles/ }).click();
  await asentado(page, 250);
  ok(/Elige un rol/.test(await page.locator('main').innerText()) && await page.locator('[data-primer-recorrido]').isVisible(),
     'el volver regresa a los roles, con su sugerencia');
}

console.log('\n— Volver desde el registro regresa a las fases —');
{
  // Se llega por la sugerencia, que da los dos pasos de una vez.
  await page.locator('[data-primer-recorrido] button').click();
  await asentado(page, 350);
  const pasos = await page.getByRole('list', { name: 'Pasos del acceso' }).innerText();
  ok(/Participante/.test(pasos) && /Votación/.test(pasos) && /Retomar mi cuenta/.test(await page.locator('main').innerText()),
     `la sugerencia elige el rol y la fase, y lleva a la cuenta (${pasos.replace(/\s+/g, ' ')})`);
  const flecha = await flechaARas(page, /Volver a las fases/);
  ok(Math.abs(flecha) <= 0.5, `la flecha de «Volver a las fases» va a ras de la columna del alta (a ${flecha} px)`);
  await page.getByRole('button', { name: /Volver a las fases/ }).click();
  await asentado(page, 250);
  ok(/Elige una fase/.test(await page.locator('main').innerText()), 'vuelve a las fases');
  await page.getByRole('button', { name: /^Clasificación$/ }).click();
  await asentado(page, 350);
  ok(/Entrar en mi cuenta/i.test(await page.locator('main').innerText()), 'y la nueva fase manda sobre la anterior');
}

// El acceso se retrata como las demás pantallas: con «atrás», «adelante» o al
// recargar vuelve al paso en que se dejó, con lo escrito, y no a «Elige un
// rol», sin rol, fase, clave ni vínculo.
console.log('\n— El acceso vuelve al paso en que se dejó, con lo escrito —');
{
  await page.getByRole('button', { name: /Volver a las fases/ }).click(); await quieto(page);
  await page.getByRole('button', { name: /^Registro$/ }).click(); await quieto(page);
  await page.locator('#clave-de-alta').fill(CLAVES['Registro']); await quieto(page);
  await page.locator('#vinculo-de-alta').fill('Refugio y rutas'); await quieto(page);
  const estado = () => comp(page, (c) => {
    return { paso: c.paso(), rol: c.rol(), fase: c.faseElegida(), clave: c.clave(), vinculo: c.vinculo(),
             campo: document.querySelector('#vinculo-de-alta')?.value ?? null };
  }, 'app-acceso');
  const dejado = await estado();
  await page.goto(URL + '/#/metodologia'); await quieto(page);
  await page.goBack(); await quieto(page);
  const vuelta = await estado();
  ok(dejado.paso === 'registro' && JSON.stringify(vuelta) === JSON.stringify(dejado),
     `con «atrás» vuelve al alta del ${vuelta.rol}, en ${vuelta.fase}, con la clave y el vínculo escritos («${vuelta.campo}»)`);
  await page.reload(); await quieto(page);
  ok(JSON.stringify(await estado()) === JSON.stringify(dejado), '  y al recargar, igual');
}

// Los manuales entran por un rol: la dirección lo trae, con la fase si acaso,
// y el acceso los pulsa por quien llega, como si los eligiera. Lo que no se
// puede elegir no se pulsa, y «atrás» no vuelve a entrar. La portada no: su
// cierre ofrece una sola entrada, sin rol, y los roles los presenta el acceso
// en su primer paso.
console.log('\n— La dirección trae el rol y la fase, y el acceso los pulsa —');
{
  const leer = () => page.evaluate(() => ({
    hash: decodeURIComponent(location.hash),
    subtitulo: document.querySelector('[data-subtitulo]')?.textContent.trim() ?? null,
    pasos: document.querySelector('ol[aria-label="Pasos del acceso"]')?.textContent.replace(/\s+/g, ' ').trim() ?? ''
  }));
  // Desde la portada, como se llega: otra pantalla, y un acceso nuevo.
  const llegar = async (pedido) => {
    await page.goto(URL + '/#/'); await quieto(page);
    await page.goto(URL + '/#/login' + pedido); await quieto(page);
    return leer();
  };
  const gestor = await llegar('?rol=Gestor');
  ok(gestor.subtitulo === 'Elige una fase' && /Gestor/.test(gestor.pasos),
     `«?rol=Gestor» abre las fases del Gestor, sin entrar: «${gestor.subtitulo}» (${gestor.pasos})`);
  const alta = await llegar('?rol=Participante&fase=Registro');
  ok(alta.subtitulo === 'Crea tu cuenta de Participante' && /Registro/.test(alta.pasos),
     `«?rol=Participante&fase=Registro» lleva al alta en la casa en Registro: «${alta.subtitulo}» (${alta.pasos})`);
  const nadie = await llegar('?rol=Alcalde&fase=Registro');
  ok(nadie.subtitulo === 'Elige un rol', `un rol que no existe no se pulsa, ni su fase: «${nadie.subtitulo}»`);

  // Los cargos entran, como al pulsar su fila.
  await page.goto(URL + '/#/'); await quieto(page);
  await page.goto(URL + '/#/login?rol=Anfitri%C3%B3n&fase=Verificaci%C3%B3n');
  const dentro = await hasta(page, () => location.hash === '#/panel-anfitrion');
  const anfitrion = await svc(page, (s) => ({ rol: s.miRol(), fase: s.fase() }));
  ok(dentro && anfitrion.rol === 'Anfitrión' && anfitrion.fase === 'Verificación',
     `«?rol=Anfitrión&fase=Verificación» entra como Anfitrión en un comicio en Verificación (${JSON.stringify(anfitrion)})`);
  await page.goto(URL + '/#/'); await quieto(page);
  await page.goto(URL + '/#/login?rol=T%C3%A9cnico');
  const tecnico = await hasta(page, () => location.hash === '#/panel-tecnico');
  ok(tecnico && await svc(page, (s) => s.miRol()) === 'Técnico', '«?rol=Técnico» entra como Técnico, que no elige fase');
  // «Atrás» vuelve al acceso como se dejó, sin volver a entrar.
  await page.goBack(); await quieto(page);
  const atras = await leer();
  ok(atras.hash === '#/login?rol=Técnico' && atras.subtitulo === 'Elige un rol',
     `  y «atrás» vuelve al acceso sin pulsar otra vez (${atras.hash}, «${atras.subtitulo}»)`);

  // Con el acceso ya abierto, otra dirección suya (un enlace pegado en la
  // misma pestaña) lo crea de nuevo (`ReusoDeLaPantalla`, en `app.routes.ts`):
  // se pulsa lo que pide, y «atrás» vuelve a la anterior como se dejó.
  await llegar('?rol=Participante&fase=Votaci%C3%B3n');
  await page.evaluate(() => { location.hash = '#/login?rol=Gestor'; }); await quieto(page);
  const pegada = await leer();
  await page.goBack(); await quieto(page);
  const anterior = await leer();
  ok(pegada.subtitulo === 'Elige una fase' && /Gestor/.test(pegada.pasos) && /Participante/.test(anterior.pasos) && /Votación/.test(anterior.pasos),
     `con el acceso abierto, otra dirección se pulsa igual («${pegada.subtitulo}», ${pegada.pasos}), y «atrás» vuelve a la anterior como se dejó (${anterior.pasos})`);

  // En la portada, el cierre ofrece una sola entrada a la DEMO, y sin rol:
  // cinco filas de roles serían cinco decisiones más justo al entrar, y el
  // acceso las vuelve a ofrecer en su primer paso. Lo demás que enlaza son las
  // lecturas de la barra, con sus nombres y en su orden, también en el
  // teléfono, donde la barra solo conserva la primera.
  for (const ancho of [1280, 390]) {
    await page.setViewportSize({ width: ancho, height: 900 });
    await page.goto(URL + '/#/'); await quieto(page);
    const cierre = await page.evaluate(() => {
      const enlaces = [...document.querySelectorAll('[data-cierre] a[href]')].filter((a) => a.checkVisibility())
        .map((a) => ({ texto: a.textContent.trim(), destino: a.getAttribute('href') }));
      return { entradas: enlaces.filter((e) => e.destino.startsWith('#/login')), otros: enlaces.filter((e) => !e.destino.startsWith('#/login')),
               botones: [...document.querySelectorAll('[data-cierre] button')].filter((b) => b.checkVisibility()).length,
               deLaBarra: [...document.querySelectorAll('app-barra-publica nav a')].map((a) => ({ texto: a.textContent.trim(), destino: a.getAttribute('href') })) };
    });
    ok(cierre.entradas.length === 1 && cierre.entradas[0].destino === '#/login' && cierre.entradas[0].texto === 'Entrar en la DEMO' && cierre.botones === 0,
       `a ${ancho} px, el cierre de la portada ofrece una sola entrada a la DEMO, «${cierre.entradas[0]?.texto}», sin rol (${cierre.entradas.map((e) => e.destino).join(', ')})`);
    ok(cierre.deLaBarra.length === 3 && JSON.stringify(cierre.otros) === JSON.stringify(cierre.deLaBarra),
       `  y enlaza las lecturas de la barra, con sus nombres y en su orden: ${cierre.otros.map((e) => e.texto).join(', ')}`);
  }
  await page.locator('[data-cierre] a[href="#/login"]').click(); await quieto(page);
  const desdeLaPortada = await leer();
  ok(desdeLaPortada.hash === '#/login' && desdeLaPortada.subtitulo === 'Elige un rol',
     `  y la entrada lleva al primer paso del acceso, que es quien presenta los roles: «${desdeLaPortada.subtitulo}»`);
}
await page.close();

// La fase en curso del comicio en que se ha entrado, por los dos lados: el
// tramo que el calendario del Inicio marca en curso (`aria-current="step"`) y
// el servicio. Buscar la fase en el texto aprueba con cualquiera, porque el
// calendario nombra siempre las cinco; y la casa no la distingue, porque la
// Verificación y la Publicación son dos comicios de la misma.
const llegaASuCasa = async (page, rol, fase, inicio) => {
  ok(page.url().endsWith('#/' + inicio), `${fase}: el ${rol} entra en su Inicio (${page.url()})`);
  ok((await page.locator('body').innerText()).toLowerCase().includes(CASA_DE[fase].toLowerCase()), `${fase} → ${CASA_DE[fase]}`);
  const pantalla = (await page.locator('[aria-label="Calendario comprometido"] [aria-current="step"] [data-hito]').innerText()).trim();
  const servicio = await svc(page, (s) => s.fase());
  ok(pantalla === fase && servicio === fase,
     `${fase}: el ${rol} está en un comicio en esa fase (en curso en su calendario, ${pantalla}; para el servicio, ${servicio})`);
};

console.log('\n— Cada fase cae en su casa, para los dos cargos; los roles del servicio no pasan por la fase —');
{
  const page = await nuevaSesion();
  for (const [rol, inicio] of [['Anfitrión', 'panel-anfitrion'], ['Gestor', 'panel-gestor']]) {
    for (const fase of FASES) { await volverAEntrar(page, rol, fase); await llegaASuCasa(page, rol, fase, inicio); }
  }
  for (const [rol, inicio] of [['Técnico', 'panel-tecnico'], ['Propietario', 'panel-propietario']]) {
    await volverAEntrar(page, rol);
    ok(page.url().endsWith('#/' + inicio), `${rol}: entra directamente en ${inicio} (${page.url()})`);
  }
  await page.close();
}

console.log('\n— Participante: la puerta que abre cada fase —');
const PUERTA = { 'Registro': /Crear cuenta/, 'Verificación': /Retomar mi cuenta/, 'Publicación': /Retomar mi cuenta/, 'Votación': /Retomar mi cuenta/, 'Clasificación': /Entrar en mi cuenta/ };
{
  const page = await nuevaSesion();
  for (const fase of FASES) {
    await page.goto(URL + '/#/login'); await quieto(page);
    await page.getByRole('button', { name: /^Participante/ }).click();
    await asentado(page, 250);
    await page.getByRole('button', { name: new RegExp('^' + fase + '$') }).click();
    await asentado(page, 400);
    // El alta empieza por la clave de alta; retomar una cuenta no la pide.
    const clave = page.locator('#clave-de-alta');
    ok(await clave.count() === (fase === FASES[0] ? 1 : 0), `${fase}: ${fase === FASES[0] ? 'el alta pide' : 'retomar una cuenta no pide'} la clave`);
    if (await clave.count()) { await clave.fill(CLAVES[fase]); await asentado(page, 350); }
    const texto = await page.locator('main').innerText();
    ok(new RegExp(PUERTA[fase].source, 'i').test(texto) && !/ya no admite altas/i.test(texto), `${fase}: ${PUERTA[fase].source}, sin dar la puerta por cerrada`);
    // Las altas son de la casa: el aviso las cierra con el último Registro de la
    // casa, no con una fase del comicio por el que se entra (en la DEMO, ninguna
    // de estas casas tiene otro en Registro).
    if (fase !== 'Registro') {
      ok(texto.includes('su última fase de ' + FASES[0]),
         `${fase}: el aviso cierra las altas con la última fase de ${FASES[0]} de la casa`);
    }
    noNombraNinguna(texto, `${fase}: en el registro`);
    // Y entra.
    await page.getByRole('button', { name: PUERTA[fase] }).click();
    await asentado(page, 800);
    await llegaASuCasa(page, 'Participante', fase, 'panel');
  }
  await page.close();
}

// Una fase puede ser de una casa que ya no admite altas y no tiene la cuenta de
// la DEMO, por el día movido o por un olvido: su puerta lo dice, y nada de lo
// de antes promete que por ella se entra.
console.log('\n— Donde la puerta del Participante está cerrada, no se promete entrar —');
{
  const page = await ir('Participante', 'Publicación');
  const cerrada = await svc(page, (s) => {
    const primera = () => s.fasesConRol('Participante').find(f => s.accesoParticipante(s.casaDelComicio(s.comicioEnFase(f))) === 'cerrado');
    for (let dia = 0; dia < 28 && !primera(); dia++) s.viajarDias(1);
    s.cerrarSesion();
    return primera() ?? null;
  });
  const nota = async (rol) => {
    await page.goto(URL + '/#/'); await quieto(page); await page.goto(URL + '/#/login'); await quieto(page);
    await page.getByRole('button', { name: new RegExp('^' + rol) }).click(); await quieto(page);
    return (await page.locator('main').innerText()).replace(/\s+/g, ' ').match(/Solo salen las fases[^.]*\./)?.[0] ?? '—';
  };
  const cargo = await nota('Anfitrión'), suya = await nota('Participante');
  ok(cargo === 'Solo salen las fases que tienen ahora un comicio en el que entrar como Anfitrión.' && suya === 'Solo salen las fases que tienen ahora un comicio.',
     `con el día movido, la nota de las fases promete entrar a un cargo, y a quien participa, no: «${cargo}» y «${suya}»`);
  if (cerrada) await page.getByRole('button', { name: new RegExp('^' + cerrada + '$') }).click();
  await quieto(page);
  const puerta = (await page.locator('[data-subtitulo]').innerText()).trim();
  ok(puerta === 'Esta organización ya no admite altas', `  y en ${cerrada ?? 'ninguna fase'}, la puerta le dice por qué no entra: «${puerta}»`);
  await page.close();

  // Tras el olvido en la casa que vota, el acceso no vuelve a sugerirla.
  const olvidada = await ir('Participante', 'Votación');
  await activarCuenta(olvidada);
  const olvido = await svc(olvidada, (s) => s.ejercerElOlvido());
  await olvidada.goto(URL + '/#/login'); await quieto(olvidada);
  const sugerencias = await olvidada.locator('[data-primer-recorrido]').count();
  await olvidada.getByRole('button', { name: /^Participante/ }).click(); await quieto(olvidada);
  await olvidada.getByRole('button', { name: /^Votación$/ }).click(); await quieto(olvidada);
  const suPuerta = (await olvidada.locator('[data-subtitulo]').innerText()).trim();
  ok(olvido === 'ok' && suPuerta === 'Esta organización ya no admite altas' && sugerencias === 0,
     `y tras el olvido en la casa que vota (${olvido}), que ya no le abre («${suPuerta}»), el acceso no sugiere la Votación (${sugerencias})`);
  await olvidada.close();

  // Ni a quien siguió la sugerencia y concluyó la asamblea para ver el
  // resultado: en la Votación queda la comisión, que no incluye a su cuenta.
  const concluida = await ir('Participante', 'Votación');
  await concluida.getByRole('button', { name: /^Siguiente fase/ }).click(); await quieto(concluida);
  await svc(concluida, (s) => s.cerrarSesion()); await quieto(concluida);
  await concluida.goto(URL + '/#/login'); await quieto(concluida);
  const repetidas = await concluida.locator('[data-primer-recorrido]').count();
  await volverAEntrar(concluida, 'Participante', 'Votación');
  const alEntrar = (await concluida.locator('main').innerText()).match(/No estás en el censo de este comicio/)?.[0] ?? 'nada';
  ok(alEntrar !== 'nada' && repetidas === 0,
     `y con la asamblea concluida, por la Votación se entra donde no se vota («${alEntrar}»), y el acceso no la sugiere (${repetidas})`);
  await concluida.close();
}

console.log('\n— Fuera hay una sola barra, la de dentro, y con sesión ofrece su salida —');
{
  // La barra, como está: su caja, la marca, los destinos y la salida, que es
  // lo último, a la derecha.
  const barra = (page) => page.evaluate((COLORES) => {
    const { rgb, token } = (0, eval)(COLORES)();
    const cabecera = document.querySelector('app-barra-publica header'), e = getComputedStyle(cabecera);
    const marca = cabecera.querySelector('[data-logotipo]'), salida = cabecera.querySelector('[data-salida]');
    const enlaces = [...cabecera.querySelectorAll('a')];
    const r = salida.getBoundingClientRect(), c = cabecera.getBoundingClientRect();
    // Los renglones de la barra: sus piezas a la vista, por la altura de su
    // centro.
    const centros = [marca, ...cabecera.querySelectorAll('nav a'), salida].filter((x) => x.checkVisibility())
      .map((x) => { const b = x.getBoundingClientRect(); return (b.top + b.bottom) / 2; });
    return {
      renglones: centros.filter((y, i) => centros.every((z, j) => j >= i || Math.abs(z - y) > 12)).length, alto: Math.round(c.height),
      filete: `${e.borderBottomWidth} de ${rgb(e.borderBottomColor)}`, tinta: `1px de ${token('--color-texto')}`,
      fondo: rgb(e.backgroundColor), pagina: token('--color-fondo'), clavada: e.position === 'sticky',
      marca: { texto: marca.textContent.trim(), destino: marca.getAttribute('href') },
      nav: cabecera.querySelector('nav')?.getAttribute('aria-label') ?? null,
      destinos: [...cabecera.querySelectorAll('nav a')].map((a) => ({ texto: a.textContent.trim(), destino: a.getAttribute('href'), actual: a.getAttribute('aria-current'), visible: a.checkVisibility() })),
      salida: { texto: salida.innerText.trim(), destino: salida.getAttribute('href'), ultima: enlaces.at(-1) === salida,
                derecha: Math.round(r.right), aLaDerecha: r.left > c.left + c.width / 2 },
      ancho: document.documentElement.clientWidth, larga: document.documentElement.scrollWidth
    };
  }, COLORES);
  const PAGINAS = [['', 'la portada'], ['manifiesto', 'el manifiesto'], ['metodologia', 'la metodología']];
  const enCadaUna = async (page) => {
    const barras = {};
    for (const [ruta] of PAGINAS) {
      await page.goto(URL + '/#/' + ruta); await quieto(page);
      barras[ruta || 'portada'] = await barra(page);
    }
    return barras;
  };
  const LECTURAS = [['Manifiesto', '#/manifiesto'], ['Metodología', '#/metodologia'], ['Manuales', '#/manual/indice']];
  const dice = (d) => d.map((x) => x.texto + (x.actual ? ' (en curso)' : '')).join(', ');

  const page = await nuevaSesion();
  const fuera = await enCadaUna(page);
  const todas = Object.values(fuera);
  // La misma caja en las tres, que es la de la barra de dentro: sobre la
  // página, sin fondo propio, y cerrada por un filete de tinta.
  ok(todas.every((b) => b.filete === b.tinta && b.fondo === b.pagina),
     `en la portada, el manifiesto y la metodología, la barra va sobre la página y la cierra un filete de tinta (${[...new Set(todas.map((b) => b.filete))].join(' · ')})`);
  ok(todas.every((b) => b.nav === 'Principal' && JSON.stringify(b.destinos.map((d) => [d.texto, d.destino])) === JSON.stringify(LECTURAS) && b.destinos.every((d) => d.visible)),
     `  con los mismos destinos en el mismo orden, las lecturas: ${dice(fuera.portada.destinos)}`);
  ok(fuera.portada.destinos.every((d) => d.actual === null)
     && dice(fuera.manifiesto.destinos) === 'Manifiesto (en curso), Metodología, Manuales' && dice(fuera.metodologia.destinos) === 'Manifiesto, Metodología (en curso), Manuales'
     && [fuera.manifiesto, fuera.metodologia].every((b) => b.destinos.filter((d) => d.actual).every((d) => d.actual === 'page')),
     `  y cada lectura marca la suya: ${dice(fuera.manifiesto.destinos)} · ${dice(fuera.metodologia.destinos)}; la portada, ninguna`);
  ok(fuera.portada.marca.texto === 'Zovilop' && fuera.portada.marca.destino === null && !fuera.portada.clavada
     && [fuera.manifiesto, fuera.metodologia].every((b) => b.marca.texto === 'Zovilop' && b.marca.destino === '#/' && b.clavada),
     '  la marca lleva a la portada desde las lecturas, donde la barra se clava; en la portada no es un enlace, y la barra se va con la página');
  ok(todas.every((b) => b.salida.texto === 'Acceder' && b.salida.destino === '#/login' && b.salida.ultima && b.salida.aLaDerecha && b.renglones === 1),
     `sin sesión, las tres ofrecen «${fuera.portada.salida.texto}» (${fuera.portada.salida.destino}), lo último de la barra, a la derecha de su único renglón`);

  await volverAEntrar(page, 'Participante', 'Votación');
  await activarCuenta(page);
  const dentro = await enCadaUna(page);
  ok(Object.values(dentro).every((b) => b.salida.texto === 'Ir a votar' && b.salida.destino === '#/votar' && b.salida.ultima),
     `con sesión de Participante en Votación, las tres ofrecen «${dentro.portada.salida.texto}» (${dentro.portada.salida.destino})`);
  await page.close();

  // La más larga, a 320 px: la página no se ensancha. En el teléfono, los
  // destinos se van de la barra de las lecturas, que va clavada y se queda en
  // la marca y la salida, en un renglón: con un destino más serían dos, a costa
  // de la lectura. La de la portada, que se va con la página, conserva el
  // manifiesto; las tres lecturas las enlaza su cierre.
  const estrecha = await ir('Participante', 'Clasificación', null, { viewport: { width: 320, height: 640 } });
  const enTelefono = await enCadaUna(estrecha);
  const c = enTelefono.portada;
  ok(Object.values(enTelefono).every((b) => b.salida.texto === 'Ver los Referentes' && b.salida.destino === '#/auditoria#referentes' && b.salida.derecha <= b.ancho && b.larga <= b.ancho),
     `y en Clasificación, a ${c.ancho} px, «${c.salida.texto}» (${c.salida.destino}) cabe en las tres: en la portada acaba a ${c.salida.derecha} px y la página mide ${c.larga}`);
  const aLaVista = (b) => b.destinos.filter((d) => d.visible).map((d) => d.texto).join(', ') || 'ninguno';
  ok([enTelefono.manifiesto, enTelefono.metodologia].every((b) => aLaVista(b) === 'ninguno' && b.renglones === 1 && b.clavada) && enTelefono.manifiesto.alto === enTelefono.metodologia.alto,
     `  la barra de las lecturas, clavada, se queda en la marca y la salida, en un renglón (${enTelefono.manifiesto.alto} px), también con la salida más larga`);
  ok(aLaVista(c) === 'Manifiesto' && !c.clavada,
     `  y la de la portada, que se va con la página, conserva un destino: ${aLaVista(c)}`);
  await estrecha.close();
}

// Cada paso ocupa el sitio del anterior, y el segundo clic de un doble clic cae
// en lo que trajo el primero: en una fase, en un rol, en «Retomar mi cuenta» o
// en el otro «Volver». No lo pulsa.
for (const [ancho, alto] of [[1280, 900], [390, 844]]) {
  console.log(`\n— A ${ancho} px, un doble clic no elige lo que nadie ha leído —`);
  const page = await nuevaSesion({ viewport: { width: ancho, height: alto }, etiqueta: 'doble clic' });
  const donde = async () => `${(await page.locator('[data-subtitulo]').allInnerTexts()).join() || 'dentro'}, ${await svc(page, (s) => s.miRol() ?? 'sin sesión')}`;
  // Cada vez, un acceso sin estrenar: se llega desde la portada.
  const acceso = async (...pasos) => {
    await svc(page, (s) => { if (s.haySesion()) s.cerrarSesion(); });
    await page.goto(URL + '/#/'); await quieto(page); await page.goto(URL + '/#/login'); await quieto(page);
    for (const paso of pasos) { await page.getByRole('button', { name: new RegExp('^' + paso) }).click(); await quieto(page); }
  };
  const FASES_SIN_ELEGIR = /^Elige una fase, sin sesión$/, ROLES_SIN_ELEGIR = /^Elige un rol, sin sesión$/;
  for (const [pasos, boton, llega] of [[[], 'Participante', FASES_SIN_ELEGIR], [[], 'Gestor', FASES_SIN_ELEGIR], [[], 'Anfitrión', FASES_SIN_ELEGIR],
    [['Participante'], 'Clasificación', /^Retoma tu cuenta de Participante, sin sesión$/],
    [['Participante'], 'Volver a los roles', ROLES_SIN_ELEGIR], [['Participante', 'Votación'], 'Volver a las fases', FASES_SIN_ELEGIR]]) {
    await acceso(...pasos);
    await dobleClic(page, page.getByRole('button', { name: new RegExp('^' + boton) })); await asentado(page, 400);
    const esta = await donde();
    ok(llega.test(esta), `en «${boton}», no pasa de lo que trae el primero (${esta})`);
  }
  await acceso(); await page.goto(URL + '/#/'); await quieto(page);
  await dobleClic(page, page.getByRole('link', { name: 'Entrar en la DEMO' }).first()); await asentado(page, 400);
  const entra = await donde();
  ok(ROLES_SIN_ELEGIR.test(entra), `y en «Entrar en la DEMO», de la portada, al primer paso (${entra})`);
  await page.close();
}

// Quien pulsa «Prueba a votar» llega a votar, y no a su Inicio: la sala activa la
// cuenta y sirve el duelo. Si antes vuelve a las fases, ya eligió otro recorrido.
console.log('\n— «Prueba a votar» acaba en un duelo, y en otra fase, en el Inicio —');
{
  const page = await nuevaSesion({ etiqueta: 'atajo' });
  const pulsar = async (...nombres) => { for (const name of nombres) { await page.getByRole('button', { name }).click(); await quieto(page); } };
  await pulsar('Prueba a votar', 'Volver a las fases', /^Clasificación$/, 'Entrar en mi cuenta');
  const enOtraFase = page.url().split('/#')[1];
  await page.goto(URL + '/#/login'); await quieto(page);
  await pulsar('Prueba a votar', 'Retomar mi cuenta');
  const llega = page.url().split('/#')[1];
  await activarCuenta(page);
  const duelo = await hasta(page, () => document.querySelectorAll('app-votacion [data-duelo]').length === 2);
  ok(enOtraFase === '/panel' && llega === '/votar' && duelo,
     `lleva a la sala de votación (${llega}), que activa la cuenta y ${duelo ? 'enseña' : 'no enseña'} un duelo; en otra fase, lleva a ${enOtraFase}`);
  await page.close();
}

// La página que pedía un enlace sigue apuntada al recargar: el teléfono
// descarta la pestaña, y quien vuelve a ella entraría en su Inicio.
console.log('\n— Y al recargar, recuerda la página que se pedía —');
{
  const page = await nuevaSesion({ etiqueta: 'destino' });
  await page.goto('about:blank'); await page.goto(URL + '/#/auditoria#comparaciones'); await quieto(page);
  await page.getByRole('button', { name: /^Gestor/ }).click(); await quieto(page);
  await page.reload(); await quieto(page);
  const dice = (await page.locator('[data-destino]').allInnerTexts()).join();
  await page.getByRole('button', { name: /^Clasificación$/ }).click(); await quieto(page);
  ok(/^Al entrar irás a Transparencia\./.test(dice) && page.url().endsWith('/#/auditoria#comparaciones'),
     `con el rol escogido, sigue diciendo adónde lleva («${dice}»), y al entrar, llega (${page.url().split('/#')[1]})`);
  await page.close();
}

await fin();
