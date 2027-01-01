// El aviso de que esto es una DEMO sale una vez por pestaña, dice lo que se
// encargó y no se puede apartar durante tres segundos. Quien no lo leyera
// podría tomar la DEMO por un servicio real y confiarle un comicio.
//
// Lo pide con `conAviso`, como `accesible` para auditarlo abierto: las demás lo
// apartan con la marca de quien ya lo vio, que pone `nuevaPagina`.
//
// Los tres segundos se esperan sin reloj falso: lo que se comprueba es el plazo.
// Y se miden con las horas que apunta la propia página al abrirse el aviso y al
// cambiar cada cifra: medidos desde aquí, incluirían lo que tarda la
// comprobación en enterarse, que con la máquina cargada es medio segundo.
import { URL, abrirNavegador, quieto, transicionesAcabadas } from './comun.mjs';

const { ok, nuevaSesion, fin } = await abrirNavegador({ width: 1400, height: 1100 });

// Abierto de verdad, por `open`: el elemento siempre está en el árbol y lo que
// decide es `showModal()`, así que su presencia no dice nada.
const abierto = (page) => page.evaluate(() => {
  const d = document.querySelector('app-aviso-demo dialog');
  return !!(d && d.open);
});

const glifo = (page) => page.evaluate(() => {
  const b = document.querySelector('app-aviso-demo button');
  return b ? b.textContent.trim() : null;
});

const esperarGlifo = (page, g) => page.waitForFunction(
  (g) => document.querySelector('app-aviso-demo button')?.textContent.trim() === g,
  g, { timeout: 15_000 });

// La cuenta, apuntada en la página según pasa: cada apertura del aviso, en el
// propio «showModal()», que arranca la cuenta justo detrás, y cada cifra nueva
// en cuanto el botón la pinta. Con `performance.now()`: las horas de la
// página, no las de esta comprobación.
const apuntar = () => {
  if (window.__cuenta) return;
  const cuenta = window.__cuenta = [];
  const cifra = () => document.querySelector('app-aviso-demo button')?.textContent.trim() ?? null;
  let ultima = null;
  const abrir = HTMLDialogElement.prototype.showModal;
  HTMLDialogElement.prototype.showModal = function () {
    if (this.closest('app-aviso-demo')) {
      ultima = cifra();
      cuenta.push({ abre: true, g: ultima, t: performance.now() });
    }
    return abrir.call(this);
  };
  new MutationObserver(() => {
    const g = cifra();
    if (g === ultima) return;
    ultima = g;
    if (g !== null) cuenta.push({ g, t: performance.now() });
  }).observe(document, { subtree: true, childList: true, characterData: true });
};
// En la pestaña ya abierta y en las cargas que vengan: entre pantallas de la
// aplicación el documento es el mismo, y el apunte sigue.
const apuntarLaCuenta = async (page) => {
  await page.addInitScript(apuntar);
  await page.evaluate(apuntar);
  return page;
};

// La última apertura, con la cifra que enseñaba al abrirse y la hora de cada
// cifra que vino después.
const laCuenta = (page) => page.evaluate(() => {
  const c = window.__cuenta;
  const i = c.findLastIndex((e) => e.abre);
  if (i < 0) return { aperturas: 0 };
  const despues = c.slice(i + 1);
  const cuando = (g) => despues.find((e) => e.g === g)?.t ?? null;
  return { aperturas: c.filter((e) => e.abre).length, empieza: c[i].g,
           horas: [c[i].t, cuando('2'), cuando('1'), cuando('×')] };
});

const esperarAviso = (page) => page.waitForFunction(
  () => !!document.querySelector('app-aviso-demo dialog')?.open, null, { timeout: 15_000 });

// Llegar a la portada con el aviso abierto. En «rapido» se espera al aviso y no
// a «quieto», que acaba con la cuenta corriendo: los tres intentos de cerrarlo
// tienen que caber antes del aspa.
const enLaPortada = async ({ rapido = false, ...opciones } = {}) => {
  const page = await apuntarLaCuenta(await nuevaSesion(opciones));
  await page.goto(URL + '/#/', { waitUntil: rapido ? 'domcontentloaded' : 'load' });
  if (rapido) await esperarAviso(page); else await quieto(page);
  return page;
};

console.log('\n— Al entrar en la portada, el aviso sale y tapa la pantalla —');
{
  const page = await enLaPortada({ conAviso: true });
  ok(await abierto(page), 'el aviso está abierto nada más llegar a la portada');

  // El texto encargado, entero: con trozos sueltos pasaría un aviso al que le
  // faltara la mitad de en medio.
  const ENCARGO = 'Esto es una demo de la plataforma propuesta en Polivoz: diseño para un '
    + 'diálogo democratizador mediante comparación por pares. Cualquier implementación '
    + 'real necesitará un servidor completo, más desarrollado. El código se entrega sin '
    + 'condiciones, como un prototipo inacabado y sin garantías, y está publicado en GitHub.';
  const { dicho, enlaces } = await page.evaluate(() => {
    const texto = (e) => e.textContent.replace(/\u2060|\s*\(se abre en otra pestaña\)/g, '').replace(/\s+/g, ' ').trim();
    const p = document.querySelector('#aviso-demo-texto');
    return { dicho: texto(p), enlaces: [...p.querySelectorAll('a')].map(a => ({
      texto: texto(a),
      href: a.getAttribute('href'),
      destino: a.getAttribute('target'),
      rel: a.getAttribute('rel'),
      diagonal: !!a.querySelector('svg path[d^="m4.5 19.5 15-15"]'),
      unida: a.querySelector('.whitespace-nowrap').textContent.endsWith('\u2060')
    })) };
  });
  ok(dicho === ENCARGO, 'y dice exactamente lo que se encargó' + (dicho === ENCARGO ? '' : `; dice: «${dicho}»`));

  console.log('\n— Los tres enlaces, y todos fuera de esta pestaña —');
  const ESPERADOS = [
    ['demo', 'https://es.wikipedia.org/wiki/Demo_(inform%C3%A1tica)'],
    ['Polivoz: diseño para un diálogo democratizador mediante comparación por pares',
     'https://doi.org/10.5281/zenodo.18703650'],
    ['GitHub', 'https://github.com/polivoz-org/zovilop']
  ];
  ok(enlaces.length === 3, `el aviso lleva tres enlaces y solo tres (lleva ${enlaces.length})`);
  ok(enlaces.every((e) => e.diagonal), '  y los tres dicen a la vista que salen, con la flecha en diagonal');
  // Chromium no parte entre la flecha y el punto; Safari, sí. Por eso se mira
  // la unión y no el renglón.
  ok(enlaces.every((e) => e.unida), '  unida a lo que la sigue, para que en Safari el punto no abra renglón');
  for (const [i, [texto, href]] of ESPERADOS.entries()) {
    ok(enlaces[i]?.texto === texto, `el enlace ${i + 1} es «${texto}»` + (enlaces[i]?.texto === texto ? '' : ` (es «${enlaces[i]?.texto}»)`));
    ok(enlaces[i]?.href === href, `y apunta a ${href}` + (enlaces[i]?.href === href ? '' : ` (apunta a ${enlaces[i]?.href})`));
  }
  ok(enlaces.every(e => e.destino === '_blank'), 'los tres abren en otra pestaña');
  // Sin `noopener`, la pestaña que se abre alcanza a esta por `window.opener`.
  ok(enlaces.every(e => (e.rel || '').includes('noopener')), 'y ninguno le deja a la nueva un asa sobre esta');

  // Se encargó enlazar la primera aparición de «demo»; si se enlazara una
  // segunda, lo de arriba pasaría igual.
  const antes = await page.evaluate(() => {
    const hasta = document.createRange();
    hasta.setStart(document.querySelector('#aviso-demo-texto'), 0);
    hasta.setEndBefore(document.querySelector('#aviso-demo-texto a'));
    return hasta.toString();
  });
  ok(!/demo/.test(antes), `y enlaza la primera aparición de «demo», no otra: antes solo dice «${antes.trim()}»`);

  await page.close();
}

console.log('\n— El foco cae en la tarjeta, y el anillo azul solo en los controles —');
{
  const page = await enLaPortada({ conAviso: true, rapido: true });

  // Sin «autofocus» en la tarjeta, «showModal()» enfocaría el botón de la
  // cuenta, lo único que aún no se puede usar.
  ok(await page.evaluate(() => document.activeElement === document.querySelector('app-aviso-demo [data-tarjeta-aviso]')),
     'al abrirse, el foco está en la tarjeta y no en el botón que aún no sirve');

  // La tarjeta no lleva anillo (no es un control); los controles de dentro sí,
  // en el azul del acento. Con las transiciones acabadas: a medias,
  // «outline-color» devuelve el de partida.
  const anillo = async (sel) => {
    await transicionesAcabadas(page);
    return page.evaluate((sel) => {
      const s = getComputedStyle(document.querySelector(sel));
      return `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor}`;
    }, sel);
  };
  // El azul es el del token `acento`, leído de la hoja para que no se quede
  // atrás si cambia.
  const AZUL = await page.evaluate(() => {
    const sonda = document.createElement('i');
    sonda.style.outline = '2px solid var(--color-acento)';
    document.body.appendChild(sonda);
    const s = getComputedStyle(sonda);
    const leido = `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor}`;
    sonda.remove();
    return leido;
  });
  ok(/^solid 2px \S/.test(AZUL), `el anillo azul se lee del token acento (${AZUL})`);

  const tarjeta = await anillo('app-aviso-demo [data-tarjeta-aviso]');
  ok(!/solid 2px/.test(tarjeta), `la tarjeta enfocada no se rodea de azul (${tarjeta})`);

  await page.keyboard.press('Tab');
  ok(await anillo('app-aviso-demo button') === AZUL, 'el botón, al tabular, sí lleva el anillo azul');
  await page.keyboard.press('Tab');
  ok(await anillo('#aviso-demo-texto a') === AZUL, 'y el primer enlace también');

  await page.close();
}

console.log('\n— Durante los tres primeros segundos no hay forma de cerrarlo —');
// Cada salida en su pestaña, para que cada intento tenga los tres segundos
// enteros.
for (const [intento, dicho] of [
  // Escape: un <dialog> modal la atiende sin botones. Este, durante la cuenta,
  // no (`closedby="none"`).
  [(page) => page.keyboard.press('Escape'), 'Escape no lo cierra'],
  // Ni dos o tres seguidos: si solo se rechazara el `cancel`, el navegador
  // dejaría rechazar uno por gesto, y el siguiente lo cerraría.
  [async (page) => { for (let i = 0; i < 3; i++) await page.keyboard.press('Escape'); }, 'ni dos ni tres Escape seguidos lo cierran'],
  // El clic de fuera: la esquina del diálogo, que es hueco y no tarjeta.
  [(page) => page.locator('app-aviso-demo dialog').click({ position: { x: 6, y: 6 } }), 'un clic fuera de la tarjeta tampoco lo cierra']
]) {
  const page = await enLaPortada({ conAviso: true, rapido: true });
  await intento(page);
  ok(await abierto(page), dicho);
  ok(/^[123]$/.test(await glifo(page)), 'y al intentarlo la cuenta seguía corriendo');
  await page.close();
}
{
  // Y con el 1 en pantalla, en el último segundo: el plazo es entero, no
  // «casi». La página apunta qué cifra había al llegar la tecla; si llegó con
  // el aspa ya puesta (la máquina, muy cargada), el intento no cuenta y se
  // repite en otra pestaña, hasta cuatro veces: si ninguna cae con el 1, el
  // borde del plazo no se habría comprobado, y eso suspende.
  const cifras = [];
  let cerrado = null;
  for (let intento = 0; intento < 4 && cerrado === null; intento++) {
    const page = await enLaPortada({ conAviso: true, rapido: true });
    await esperarGlifo(page, '1');
    await page.evaluate(() => document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') window.__cifraAlEscape = document.querySelector('app-aviso-demo button')?.textContent.trim();
    }, { capture: true, once: true }));
    await page.keyboard.press('Escape');
    const cifra = await page.evaluate(() => window.__cifraAlEscape);
    cifras.push(cifra);
    if (cifra === '1') cerrado = !await abierto(page);
    await page.close();
  }
  ok(cerrado === false,
     cerrado === null ? `con el 1 en pantalla, Escape tampoco lo cierra: no se pudo probar, la tecla llegó con ${cifras.map((c) => `«${c}»`).join(', ')}`
       : `con el 1 en pantalla, Escape tampoco lo cierra (al intento ${cifras.length})`);
}
{
  // Y el propio botón, que durante la cuenta enseña una cifra y no hace nada.
  const page = await enLaPortada({ conAviso: true, rapido: true });

  // Antes del clic, lo que anuncia: Playwright lee «aria-disabled» como un
  // lector de pantalla.
  ok(!(await page.locator('app-aviso-demo button').isEnabled()),
     'mientras cuenta, el botón se anuncia como no disponible');
  // Modal, y no solo abierto: si se abriera con `show()`, el tabulador saldría
  // a la portada de debajo y su Intro abriría otra página.
  ok(await page.evaluate(() => document.querySelector('app-aviso-demo dialog')?.matches(':modal')), 'es modal: lo de debajo queda inerte');
  for (let i = 0; i < 8; i++) await page.keyboard.press('Tab');
  ok(await page.evaluate(() => !!document.activeElement?.closest('app-aviso-demo dialog') || document.activeElement === document.body),
     'y el tabulador no sale de él a la portada');

  // El clic a la fuerza: «aria-disabled» no es un cerrojo, el cerrojo está en
  // el oyente del clic.
  await page.locator('app-aviso-demo button').click({ force: true });
  ok(await abierto(page), 'y pulsarlo a la fuerza tampoco lo cierra');
  ok(/^[123]$/.test(await glifo(page)), 'y al intentarlo la cuenta seguía corriendo');
  await page.close();
}

console.log('\n— La cuenta baja 3, 2, 1 y entonces aparece el aspa —');
{
  const page = await enLaPortada({ conAviso: true, rapido: true });
  await esperarGlifo(page, '2');
  const conDos = await page.locator('app-aviso-demo button').getAttribute('aria-label');
  await esperarGlifo(page, '1');
  const conUno = await page.locator('app-aviso-demo button').getAttribute('aria-label');
  await esperarGlifo(page, '×');
  const { empieza, horas } = await laCuenta(page);
  ok(empieza === '3', 'empieza en 3');

  // Un segundo por escalón, con las horas de la página: lo que varía es lo que
  // tarda en pintarse cada cifra, unas decenas de milisegundos.
  const [abre, dos, uno, aspa] = horas;
  const ms = (a, b) => Math.round(b - a);
  for (const [paso, de, a] of [['3 → 2', abre, dos], ['2 → 1', dos, uno], ['1 → ×', uno, aspa]]) {
    ok(a - de > 700 && a - de < 1500, `${paso} tarda un segundo (${ms(de, a)} ms)`);
  }
  // Y el aspa no sale antes de los tres segundos enteros: la cuenta arranca
  // con la apertura, y un temporizador no se adelanta.
  ok(aspa - abre >= 3000 - 5 && aspa - abre < 4500,
     `el aspa llega a los tres segundos de abrirse, ni antes ni mucho después (${ms(abre, aspa)} ms)`);
  // La cifra se ve sola; lo que se oye la dice con su nombre, en singular la
  // última.
  ok(conDos === 'Espera 2 segundos para cerrar este aviso' && conUno === 'Espera 1 segundo para cerrar este aviso',
     `y el botón dice cuánto queda con cada cifra: «${conDos}», «${conUno}»`);
  ok(await abierto(page), 'y con el aspa ya puesta el aviso sigue abierto: nada lo ha cerrado solo');

  await page.locator('app-aviso-demo button').click();
  ok(!(await abierto(page)), 'ahora sí: el aspa lo cierra');

  // Lo de detrás vuelve a ser alcanzable: con el modal abierto el resto está
  // inerte. Distingue cerrar el diálogo de esconderlo. El enlace, el de la
  // barra: el cierre de la portada repite sus lecturas.
  await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Manifiesto', exact: true }).click();
  await quieto(page);
  ok(page.url().includes('/manifiesto'), 'y la portada de debajo vuelve a responder');

  await page.close();
}
{
  // Y pasada la cuenta, Escape lo cierra, como a cualquier diálogo: lo que no
  // atiende Escape es solo la cuenta.
  const page = await enLaPortada({ conAviso: true, rapido: true });
  await esperarGlifo(page, '×');
  await page.keyboard.press('Escape');
  ok(!(await abierto(page)), 'con el aspa, Escape también lo cierra');
  await page.close();
}

console.log('\n— Sale una vez por pestaña, y solo en la portada —');
{
  const page = await apuntarLaCuenta(await nuevaSesion({ conAviso: true }));
  ok(!(await abierto(page)), 'en la pantalla de acceso no sale');

  await page.goto(URL + '/#/'); await quieto(page);
  ok(await abierto(page), 'al entrar en la portada, sí');

  await page.goto(URL + '/#/manifiesto'); await quieto(page);
  ok(!(await abierto(page)), 'en el manifiesto no');

  // Quien vuelve a la portada desde el manifiesto, la metodología o el
  // logotipo ya lo leyó: esperar otra vez tres segundos ante el mismo aviso no
  // le dice nada nuevo. Tampoco al recargar.
  await page.goto(URL + '/#/'); await quieto(page);
  ok(!(await abierto(page)) && (await laCuenta(page)).aperturas === 1,
     'y al volver a la portada en la misma pestaña no vuelve a salir: se abrió una vez');
  // Recargar empieza un documento nuevo, con su propio apunte.
  await page.reload(); await quieto(page);
  ok(!(await abierto(page)) && (await laCuenta(page)).aperturas === 0, '  ni al recargarla');
  await page.close();

  // En una pestaña nueva sí, con su cuenta desde el principio.
  const otra = await enLaPortada({ conAviso: true });
  const cuenta = await laCuenta(otra);
  ok(await abierto(otra) && cuenta.aperturas === 1 && cuenta.empieza === '3',
     `en una pestaña nueva sale otra vez, y su cuenta empieza desde 3 (se abrió ${cuenta.aperturas} vez, con «${cuenta.empieza}»)`);
  await otra.close();
}

console.log('\n— Y la batería lo aparta, que es lo que deja pasar a las otras —');
{
  // Sin `conAviso`, como abren la pestaña las demás.
  const page = await enLaPortada();
  ok(!(await abierto(page)), 'con la marca puesta, el aviso no se abre');
  // «.first()» porque la portada ofrece la puerta dos veces, arriba y abajo. El
  // clic de prueba no pulsa: dice si llegaría, y con el aviso encima no llega.
  ok(await page.getByRole('link', { name: 'Entrar en la DEMO' }).first().click({ trial: true, timeout: 5000 }).then(() => true, () => false),
     'y la portada se puede usar sin tener que esperar ni cerrar nada');
  await page.close();
}

await fin();
