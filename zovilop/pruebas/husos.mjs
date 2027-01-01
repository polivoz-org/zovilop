// Un documento sellado no depende de quien lo mira, ni de su huso horario.
//
// La fecha y la hora de cada fila van en UTC: si siguieran el huso de la
// pestaña, el mismo comicio daría una huella distinta en cada sitio y no
// podría compararse.
//
// Se siembra una vez y se copia el estado: la DEMO ancla su calendario al día
// en que se abre, y en Kiritimati (+14 h) puede ser otro día. Así solo cambia
// desde dónde se lee.
//
// Lo que sí se escribe para quien mira es la hora de un plazo: son las 12:00
// de la zona del comicio, y se nombra detrás si quien lee está en otra, también
// donde la hora va sola, sin una frase que ya la diga. La chapa de lo que aún
// no ha abierto no lleva hora: dice el día, el del calendario.
//
// Y en ficha, donde la cabecera no se ve, la hora del libro y la de las actas
// llevan detrás su huso, también la fila del libro de la portada.
//
// El viaje de la DEMO mueve días de la zona de quien mira, sin tocar la hora
// local: por encima de un cambio de hora, el día y la hora que da el control
// son los del reloj de la DEMO, y el salto de fase sigue llegando a la
// siguiente.
import { URL, svc, svcCon, entrar, volverAEntrar, nuevaPagina, abrirNavegador, quieto, activarCuenta, leerCSV, alAncho } from './comun.mjs';
import { horaDeLaZona } from '../src/services/calendario.ts';

const { b, fallos, ok, fin } = await abrirNavegador({ width: 1280, height: 900 });

// Incluye los extremos, Midway (−11 h) y Kiritimati (+14 h): con ellos cualquier
// hora sembrada cruza la medianoche por algún lado. Y Auckland (+12 o +13 h),
// donde el mediodía de UTC ya es el día siguiente.
const HUSOS = ['Europe/Madrid', 'Asia/Tokyo', 'Pacific/Kiritimati', 'Pacific/Auckland', 'Pacific/Midway', 'America/Sao_Paulo'];
const DOCS = ['participantes', 'contribuciones', 'comparaciones', 'referentes', 'administracion'];

// La huella de cada uno es la de su contenido, que cada pestaña calcula: la
// publicada viaja en el estado copiado, y sería la misma en cualquier huso.
const leer = (page) => svc(page, (s) => ({
  huso: Intl.DateTimeFormat().resolvedOptions().timeZone,
  comparaciones: s.sellado('comparaciones').csv,
  huellas: {
    participantes: s.sellado('participantes').huella, contribuciones: s.sellado('contribuciones').huella,
    comparaciones: s.sellado('comparaciones').huella, referentes: s.sellado('referentes').huella,
    administracion: s.sellado('administracion').huella
  }
}));

const enAuditoria = async (huso) => {
  const page = await nuevaPagina(b, fallos, { etiqueta: huso ?? 'local', huso });
  await entrar(page, 'Participante', 'Clasificación');
  await page.goto(URL + '/#/auditoria'); await quieto(page);
  return page;
};

console.log('\n— El mismo estado guardado, leído desde seis husos —');
const origen = await enAuditoria('UTC');
const base = await leer(origen);
// La clave (`CLAVE_ESTADO`, en `sesion.ts`) se busca en el almacén por su
// principio, que hoy es toda ella: la única de la sesión que empieza así.
const [CLAVE, estado] = await origen.evaluate(() => {
  const k = Object.keys(sessionStorage).find(x => x.startsWith('zovilop-estado'));
  return [k, k ? sessionStorage.getItem(k) : null];
});
ok(typeof CLAVE === 'string', `el estado se guarda en «${CLAVE}»`);

// Una pestaña en otro huso con ese estado, como la deja una recarga: en la
// puerta, con el estado en su almacén.
const conElEstado = async (huso, etiqueta = huso) => {
  const page = await nuevaPagina(b, fallos, { etiqueta, huso });
  await page.goto(URL + '/#/login'); await quieto(page);
  await page.evaluate(([k, v]) => sessionStorage.setItem(k, v), [CLAVE, estado]);
  await page.reload(); await quieto(page);
  return page;
};
ok(typeof estado === 'string' && estado.length > 1000, `el estado sellado ocupa ${Math.round((estado?.length ?? 0) / 1024)} KiB`);

// Control positivo: el documento tiene que llevar horas para que la prueba
// signifique algo.
const filas = base.comparaciones.split('\n').filter(l => /^"\d+"/.test(l));
const conHora = filas.filter(l => /"\d{2}\/\d{2}\/\d{4}","\d{2}:\d{2}:\d{2}"/.test(l));
ok(filas.length > 100 && conHora.length === filas.length,
   `comparaciones.csv trae fecha y hora en sus ${filas.length} filas: hay algo que el huso pueda mover`);
await origen.close();

for (const huso of HUSOS) {
  const page = await conElEstado(huso);
  await page.goto(URL + '/#/auditoria'); await quieto(page);
  const otro = await leer(page);
  // Que la emulación se aplique; si no, se compararía UTC con UTC.
  ok(otro.huso === huso, `la pestaña lee de verdad desde ${huso} (dice «${otro.huso}»)`);
  const cambian = DOCS.filter(k => otro.huellas[k] !== base.huellas[k]);
  ok(cambian.length === 0,
     `y desde ${huso} los cinco documentos sellados dan la misma huella que en UTC`
     + (cambian.length ? `: cambian ${cambian.join(', ')}` : ''));
  // La chapa de la DEMO dice su día, una fecha sin hora: el de `hoy`, no el
  // que caería en la zona de quien mira.
  const hoy = await svc(page, (s) => s.hoy());
  const chapa = (await page.locator('.chapa-dia').first().textContent()).replace(/^·\s*/, '').trim();
  ok(chapa.endsWith(`${hoy.slice(8, 10)}/${hoy.slice(5, 7)}`), `y su chapa dice el día de la DEMO, ${hoy}: «${chapa}»`);
  // Y la banda, que lo dice con el año.
  const banda = (await page.locator('#dia-demo [role="status"] .font-semibold').first().textContent()).trim();
  ok(banda.endsWith(`${hoy.slice(8, 10)}/${hoy.slice(5, 7)}/${hoy.slice(0, 4)}`), `y la banda, también: «${banda}»`);
  await page.close();
}

console.log('\n— Y la tabla de la sala dice lo que dice el archivo —');
{
  // Si la tabla siguiera el huso de quien mira, contradiría al archivo.
  const page = await conElEstado('Pacific/Kiritimati', 'tabla');
  for (const [pestana, columnas] of [['comparaciones', [1, 2]], ['administracion', [1, 2]]]) {
    await page.goto(URL + `/#/auditoria#${pestana}`); await quieto(page);
    const primera = await page.locator('main table tbody tr').first()
      .locator('td').allInnerTexts().then(v => v.map(t => t.trim()));
    const delArchivo = leerCSV(await svcCon(page, (s, documento) => s.sellado(documento).csv, pestana)).find(f => f[0] === '1');
    const enTabla = columnas.map(i => primera[i]).join(' ');
    const enArchivo = columnas.map(i => delArchivo?.[i]).join(' ');
    ok(!!delArchivo && /\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}:\d{2}/.test(enArchivo),
       `${pestana}: la primera fila del archivo trae fecha y hora (${enArchivo})`);
    ok(enTabla === enArchivo,
       `${pestana}: y la tabla enseña lo mismo desde Kiritimati (${enTabla})`);
  }
  await page.close();
}

console.log('\n— La hora de un plazo dice de qué zona es, si quien lee está en otra —');
{
  // La DEMO siembra sus comicios en Europe/Madrid. Desde Nueva York, unas 12:00
  // a secas se leerían como hora local. Se miran las horas que van solas; desde
  // Madrid ninguna nombra la zona. La zona se nombra como en la prosa, con su
  // nombre corriente («hora de Madrid»).
  const ZONA = 'Europe/Madrid', HORA = horaDeLaZona(ZONA);
  for (const huso of ['America/New_York', ZONA]) {
    const ajena = huso !== ZONA;
    const nombraLaSuya = (texto) => /a las 12:00/.test(texto) && (ajena ? texto.includes(`a las 12:00, ${HORA}`) : !texto.includes(HORA));
    const page = await nuevaPagina(b, fallos, { etiqueta: `plazos ${huso}`, huso });
    // El inicio del comicio, que el Inicio del Gestor da en Programado. El Club
    // Alpino, con el día de la DEMO una semana atrás, aún no ha abierto su
    // Registro.
    await entrar(page, 'Gestor', 'Registro');
    await svc(page, (s) => s.viajarDias(-7));
    await page.goto(URL + '/#/panel-gestor'); await quieto(page);
    const fase = await svc(page, (s) => s.fase());
    const texto = ((await page.locator('main [data-ahora]').first().innerText()).match(/Nada que cotejar hasta el .+?(?=, cuando)/) || [''])[0];
    ok(fase === 'Programado' && nombraLaSuya(texto),
       `desde ${huso}, el Inicio del Gestor ${ajena ? 'nombra' : 'calla'} la zona del inicio: «${texto}»`);
    await svc(page, (s) => s.volverAHoy());

    await volverAEntrar(page, 'Participante', 'Registro');
    // Lo que se ve, sin lo que solo se oye: el día de la semana va abreviado a
    // la vista y entero al oído (`app-dia`).
    const visto = (e) => { const c = e.cloneNode(true); c.querySelectorAll('.sr-only').forEach((n) => n.remove()); return c.textContent.replace(/\s+/g, ' ').trim(); };
    const [desde, chapas, calendario, oidos] = await Promise.all([
      page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone),
      page.locator('main li[app-entrada] [cifra]').evaluateAll((es, f) => es.map((0, eval)(f)), visto.toString()),
      page.locator('main [data-hito]').evaluateAll((es, f) => Object.fromEntries(es.map((e) =>
        [e.textContent.trim(), (0, eval)(f)(e.nextElementSibling)])), visto.toString()),
      page.locator('main li[app-entrada] [cifra] .sr-only').allTextContents()]);
    ok(desde === huso, `la pestaña lee de verdad desde ${huso} (dice «${desde}»)`);
    // Las dos chapas del Inicio, la de la contribución y la de los votos, dicen
    // solo el día en que se abrirán, el del calendario, que es el de la zona del
    // comicio: sin la hora, no hay zona que nombrar.
    const dias = ['Publicación', 'Votación'].map((f) => `Se abrirá el ${(calendario[f] ?? '').replace(/^desde el /, '')}`);
    ok(chapas.length === 2 && chapas.every((t, i) => t === dias[i] && !/a las/.test(t)),
       `desde ${huso}, las dos chapas del Inicio dicen solo el día, el del calendario: ${chapas.map((t) => `«${t}»`).join(' y ')}`);
    ok(oidos.length === 2 && oidos.every((d) => /^(lunes|martes|miércoles|jueves|viernes|sábado|domingo),$/.test(d.trim())),
       `  y al oído, el día de la semana entero: ${oidos.map((d) => `«${d.trim().replace(/,$/, '')}»`).join(' y ')}`);
    // Las horas que van solas: la de cuatro sellos y la de una regla.
    const horas = [];
    await volverAEntrar(page, 'Participante', 'Clasificación');
    for (const doc of ['participantes', 'contribuciones', 'comparaciones', 'referentes']) {
      await page.goto(URL + '/#/auditoria#' + doc); await quieto(page);
      horas.push([`el sello de ${doc}`, await page.locator('main [data-datos]').first().innerText()]);
    }
    await volverAEntrar(page, 'Participante', 'Publicación');
    await page.goto(URL + '/#/publicar'); await quieto(page);
    await activarCuenta(page); await quieto(page);
    const reglas = await page.locator('#reglas-de-la-sala').innerText();
    horas.push(...reglas.split('\n').filter((t) => /^Editable hasta/.test(t)).map((t) => ['la regla', t]));
    ok(horas.length === 5, `desde ${huso}, cinco horas que van solas: cuatro sellos y una regla (${horas.length})`);
    for (const [donde, t] of horas) {
      const texto = t.replace(/\s+/g, ' ').trim();
      ok(nombraLaSuya(texto), `desde ${huso}, ${donde} ${ajena ? 'nombra' : 'calla'} la zona del comicio: «${texto}»`);
    }
    await page.close();
  }
}

// La muestra plegada del libro, la que se ve antes de publicarse, guarda sus
// horas en UTC: desde cualquier huso dice las mismas bajo «Hora (UTC)».
console.log('\n— La muestra del libro da su hora en UTC desde cualquier huso —');
for (const huso of ['UTC', 'America/Los_Angeles', 'Pacific/Kiritimati']) {
  const page = await nuevaPagina(b, fallos, { etiqueta: `muestra ${huso}`, huso });
  await entrar(page, 'Participante', 'Votación');
  await page.goto(URL + '/#/auditoria#comparaciones'); await quieto(page);
  const hora = await page.evaluate(() => {
    const fila = document.querySelector('app-muestra app-tabla-comparaciones tbody tr');
    return fila ? [...fila.querySelectorAll('td')].map((td) => td.textContent.trim()).slice(1, 3).join(' ') : '';
  });
  ok(hora === '09/03/2026 17:13:28', `desde ${huso}, la primera fila de la muestra dice «${hora}», la de su dato`);
  await page.close();
}

// En ficha, la cabecera se aparta de la vista y con ella el «(UTC)» de la
// hora: sin él, la del libro se leería como la de quien mira, y en la portada
// es la de su propio duelo. En ficha lleva detrás su huso; en fila lo dice la
// cabecera, y la hora va sola.
console.log('\n— En ficha, la hora de un documento dice su huso, que en fila dice la cabecera —');
{
  // Por cada tabla con hora: si su cabecera se ve y qué sigue a la hora.
  const mirar = (page) => page.evaluate(() => [...document.querySelectorAll('main table')].flatMap((t) => {
    const td = t.querySelector('tbody td[data-huso]');
    const th = [...t.querySelectorAll('th')].find((c) => c.textContent.trim() === 'Hora (UTC)');
    if (!td || !th) return [];
    const tras = getComputedStyle(td, '::after').content;
    return [{ cabecera: getComputedStyle(th.closest('thead')).clipPath === 'none' && th.getBoundingClientRect().width > 1,
              // Sin recortar: un blanco tras la hora se vería delante del huso.
              tras: /^".*"$/.test(tras) ? tras.slice(1, -1) : '', hora: td.textContent }];
  }));
  const juzgar = async (page, donde, ancho) => {
    await alAncho(page, ancho, 900);
    const [t] = await mirar(page);
    const enFicha = t && !t.cabecera;
    ok(!!t && /^\d{2}:\d{2}:\d{2}$/.test(t.hora) && (enFicha ? t.tras === '\u00a0UTC' : t.tras === ''),
       `${donde}, a ${ancho} px, ${!t ? 'no hay hora' : enFicha ? `en ficha, la hora dice su huso: «${t.hora}${t.tras.replace('\u00a0', ' ')}»` : `en fila, la dice la cabecera y la hora va sola: «${t.hora}${t.tras}»`}`);
    return enFicha;
  };
  const portada = await nuevaPagina(b, fallos, { etiqueta: 'huso en ficha' });
  await portada.goto(URL + '/#/'); await quieto(portada);
  // En ficha en el teléfono; en fila desde la tableta, a todo el ancho de su
  // banda.
  const fichas = [];
  for (const ancho of [390, 900, 1400]) fichas.push(await juzgar(portada, 'en la portada', ancho));
  ok(fichas.join() === 'true,false,false', `  y la portada pasa por los dos modos: ficha a 390 px, fila a 900 y a 1400 (${fichas.join(', ')})`);
  await portada.close();
  const page = await nuevaPagina(b, fallos, { etiqueta: 'huso en ficha' });
  await entrar(page, 'Participante', 'Clasificación');
  for (const doc of ['comparaciones', 'administracion']) {
    await page.goto(URL + '/#/auditoria#' + doc); await quieto(page);
    const modos = [await juzgar(page, `en ${doc}`, 390), await juzgar(page, `en ${doc}`, 1400)];
    ok(modos.join() === 'true,false', `  y ${doc} pasa por los dos modos: ficha a 390 px y fila a 1400 (${modos.join(', ')})`);
  }
  await page.close();
}

console.log('\n— El viaje de la DEMO conserva la hora real, también por encima de un cambio de hora —');
{
  // En Madrid, donde el domingo 25/10/2026 los relojes se atrasan una hora.
  // Cada caso, en su pestaña, con el reloj falso empezando en su instante.
  // El día que dice la banda, como se ve: «mar, 27/10/2026» (`app-dia`).
  const lo = (page) => svc(page, (s) => {
    const control = window.ng.getComponent(document.querySelector('app-dia-demo app-dia'));
    const hora = new Intl.DateTimeFormat('es-ES', { hour: '2-digit', minute: '2-digit' });
    return { dia: `${control.abreviado()}, ${control.escrita()}`, fase: s.fase(), hoy: s.hoy(),
             // La hora del reloj de la DEMO y la del reloj de verdad, en el mismo
             // instante, y si el de la DEMO cae en el día que dice el control.
             demo: hora.format(s.ahora()), real: hora.format(Date.now()), enSuDia: s.esDeHoy(s.ahora()) };
  });
  const viajar = (page, dias) => svcCon(page, (s, d) => s.viajarDias(d === 'fase' ? s.diasDeFase() : d), dias);
  for (const [desde, dias, dia, como] of [
    ['2026-10-20T15:32:00Z', 7, 'mar, 27/10/2026', 'el martes a las 17:32, siete días adelante'],
    ['2026-10-19T22:30:00Z', 7, 'mar, 27/10/2026', 'el martes a las 00:30, siete días adelante'],
    ['2026-10-30T22:30:00Z', -7, 'vie, 23/10/2026', 'el viernes a las 23:30, siete días atrás']
  ]) {
    const page = await nuevaPagina(b, fallos, { etiqueta: 'cambio de hora', huso: 'Europe/Madrid', reloj: Date.parse(desde) });
    await entrar(page, 'Participante', 'Publicación');
    await viajar(page, dias);
    const d = await lo(page);
    ok(d.dia === dia && d.demo === d.real && d.enSuDia,
       `${como}: el control da «${d.dia} ${d.demo}», con la hora real (${d.real}), y el reloj de la DEMO cae en ese día`);
    await page.close();
  }
  // Y saltar de fase en fase cruza el cambio de hora sin quedarse corto: de la
  // Publicación a la Votación, el sábado 24, y de ahí al cierre, el sábado 31.
  const page = await nuevaPagina(b, fallos, { etiqueta: 'cambio de hora', huso: 'Europe/Madrid', reloj: Date.parse('2026-10-20T15:32:00Z') });
  await entrar(page, 'Participante', 'Publicación');
  const fases = [(await lo(page)).fase];
  for (let i = 0; i < 2; i++) { await viajar(page, 'fase'); fases.push((await lo(page)).fase); }
  const d = await lo(page);
  ok(fases.join(' → ') === 'Publicación → Votación → Clasificación' && d.hoy === '2026-10-31' && d.demo === d.real,
     `«Siguiente fase» llega a cada una por encima del cambio de hora: ${fases.join(' → ')}, el ${d.dia} a las ${d.demo}`);
  await page.close();
}

await fin();
