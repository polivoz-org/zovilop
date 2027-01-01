// El compromiso de cada documento público se lee, su tabla se entiende y en
// papel sale entero, apretado como un libro. Con ellos se audita el comicio, y
// una huella a medias o un papel al que le faltan filas no prueban nada.
//
// La huella SHA-256 se lee entera y es la misma pieza en los cinco documentos,
// y en el teléfono cada documento enseña su primera fila al llegar.
// Comparaciones lee en una fila las dos anotaciones de cada voto (par sorteado
// y resultado) sin tocar el documento ni su huella. El método de cada
// documento va al pie, bajo «Cómo se hace».
//
// En papel salen todas las filas, no solo el tramo de la pantalla, y nada que
// se pulse o que solo sirva en la pantalla. Cada tabla empieza en la hoja de su
// título; lo que informa con su fondo lo conserva; la nota de una sección sale
// abierta, y ningún párrafo se parte entre dos hojas ni un título acaba una.
//
// Tarda unos minutos, repartidos entre sus secciones, ninguna de más de unos
// veinte segundos: recorre los cinco documentos en pantalla, en el teléfono y en
// papel.
import { URL, svc, svcCon, comp, conColores, abrirNavegador, quieto, asentado, alAncho, dosFotogramas, entrar, cotejarLaSesion, hasta, activarCuenta, atrasarFirma, letraDelNavegador, elegirOpcion, ESPACIADO, leerCSV, tabularDesdeAntes, aPapel, aPantalla, letraDeLaCasa, filasConLaContribucion, huellaHex, hojaRehecha, parDeCampos, llano, pasarPorElRotulo, GLOBO } from './comun.mjs';
import { ROLES } from '../src/services/tipos.ts';
import { celdaLeida, comparaPuntuacion, cuartoDeMayorConsenso } from '../src/services/nucleo.ts';
import { diferenciaConUTC, diferenciaEnLasHoras } from '../src/components/transparencia/horas-en-utc.ts';
import { MUESTRA_PARTICIPANTES, MUESTRA_CONTRIBUCIONES, MUESTRA_COMPARACIONES, recuentoDeMuestra, votosDeMuestra, firmantesDeMuestra } from '../src/components/transparencia/muestra.ts';
import { VOTOS_DEL_EJEMPLO, clasificacionDelEjemplo, votosDelEjemplo } from '../src/components/comicio-de-ejemplo.ts';

const { ok, nuevaSesion, ir, fin } = await abrirNavegador({ width: 1500, height: 1400 });

// El Anfitrión de Puente Verde, en Clasificación, con todo publicado: en el
// documento que se diga o, si no, en su Inicio.
const enPuenteVerde = (frag) => ir('Anfitrión', 'Clasificación', frag && '/#/auditoria#' + frag);
// Los cinco documentos de Puente Verde, con el nombre con que se descargan: el
// documento y su comicio, «Prioridades del barrio».
const DOCUMENTOS = ['participantes', 'contribuciones', 'comparaciones', 'referentes', 'administracion']
  .map((frag) => [frag, `${frag}-prioridades-del-barrio.csv`]);
const irA = async (page, frag) => {
  await page.goto(URL + '/#/auditoria#' + frag); await quieto(page);
};
// El archivo que se descarga de cada uno.
const csvDe = (page, frag) => svcCon(page, (s, f) => s.sellado(f).csv, frag);

console.log('\n— El ganador de cada fila del libro es el que dice el registro —');
{
  // Que cada fila sea un duelo, y no una anotación, lo comprueba `libro`.
  const page = await enPuenteVerde('comparaciones');
  // La tabla sale por tramos; se despliega entera.
  await comp(page, (c) => c.limite.set(100000), 'app-comparaciones');
  await asentado(page, 600);
  const g = await comp(page, (c) => {
    const anot = c.servicio.comicio(c.servicio.comicioActivo()).libro;
    // Por el par que lleva la tabla, el de su fila en el documento: la fila
    // de cada anotación es la de su ordinal. Y el número público de cada
    // contribución, el que le da la lista.
    const filas = c.libroLeido().filas;
    const par = (i) => filas[i].par;
    const publico = new Map(c.servicio._contribucionesNumeradas().map(p => [p.estable, p.id]));
    const dice = {};
    anot.forEach((a, i) => {
      if (a.tipo === 'voto') dice[par(i)] = publico.get(a.gana);
    });
    const leidas = c.comparacionesLeidas();
    // El orden de la anotación del emparejamiento: el lado en que se enseñó
    // cada una a quien votó.
    const enElRegistro = {};
    anot.forEach((a, i) => {
      if (a.tipo === 'emparejamiento') enElRegistro[par(i)] = a.contendientes.map(x => publico.get(x));
    });
    return {
      discrepan: leidas.filter(v => v.gana !== dice[v.par]).length,
      // La tabla copia el orden del sorteo, así que el ganador cae a un lado o
      // a otro; eso se recuenta abajo.
      copianAlRegistro: leidas.filter(v =>
        (enElRegistro[v.par] || []).join('|') === v.contendientes.join('|')).length,
      ganaElDeLaIzquierda: leidas.filter(v => v.contendientes[0] === v.gana).length,
      ganaElDeLaDerecha: leidas.filter(v => v.contendientes[1] === v.gana).length,
      total: leidas.length
    };
  }, 'app-comparaciones');
  ok(g.discrepan === 0, 'ninguna fila contradice al registro');
  ok(g.copianAlRegistro === g.total,
     `las ${g.total} filas enseñan los contendientes en el orden del registro, que es el lado en que se mostraron`);
  ok(g.ganaElDeLaDerecha > 0 && g.ganaElDeLaIzquierda > 0,
     `y el ganador cae a un lado o a otro: ${g.ganaElDeLaIzquierda} a la izquierda, ${g.ganaElDeLaDerecha} a la derecha, de ${g.total}`);
  const t = await page.locator('tbody').innerText();
  ok((t.match(/GANA \d+/gi) || []).length === g.total, 'cada fila dice en voz alta quién gana');
  await page.close();
}

console.log('\n— El par de cada duelo se rehace con lo que su fila publica —');
{
  // Votante (el número del censo), acción con los números públicos, fecha y
  // hora: cada campo con su longitud delante, unidos por barras, y las quince
  // primeras cifras del SHA-256 (`parPublicado` y el manual del Participante).
  // Sobre lo publicado, probar con el par no delata la numeración interna, que
  // es el orden de firma. En Puente Verde, con filas anuladas por un olvido.
  const page = await enPuenteVerde('comparaciones');
  const { csv, internos } = await svc(page, (s, atrasarDuelo, atrasarSala, olvidarComo) => {
    // Primero se va alguien con votos: sus filas, anuladas, también llevan par.
    const quien = s.comicio(s.comicioActivo()).libro.map(l => l.votante).find(v => v
      && s.cuentasDe(s.casaActiva())[v]?.rol === 'Participante');
    olvidarComo(s, quien);
    return {
      csv: s.sellado('comparaciones').csv,
      // La fila tal como se guarda, para ver que el par no sale de ahí: con el
      // nombre de quien vota, el número estable de cada contribución, los
      // milisegundos del instante y el ordinal que une las dos del duelo.
      internos: s.comicio(s.comicioActivo()).libro.map(l => ({
        votante: l.votante ?? 'Identidad olvidada', duelo: String(l.duelo), iso: new Date(l.fechada).toISOString(),
        accion: l.tipo === 'emparejamiento' ? l.contendientes.join(' vs. ') : l.tipo === 'voto' ? `Gana ${l.gana}` : 'Anulado por derecho al olvido'
      }))
    };
  });
  const [cabecera, ...filas] = leerCSV(csv);
  const parDe = (votante, accion, fecha, hora) => parDeCampos(votante, accion, `${fecha} ${hora}`);
  const porPar = new Map();
  for (const f of filas) (porPar.get(f[5]) ?? porPar.set(f[5], []).get(f[5])).push(f);
  const mal = [...porPar.entries()].filter(([par, [primera]]) => parDe(primera[4], primera[3], primera[1], primera[2]) !== par);
  const anuladas = filas.filter(f => /^Anulado/.test(f[3])).length;
  ok(cabecera.join() === 'ID,Fecha (UTC),Hora (UTC),Acción,Votante,Par,Sal,Hoja,Eslabón' && porPar.size > 0 && mal.length === 0 && anuladas > 0,
     mal.length ? `${mal.length} de ${porPar.size} pares no salen de su fila: ${mal.slice(0, 2).map(([p]) => p).join(', ')}`
                : `los ${porPar.size} pares salen de la primera fila de su duelo, tal como se publica, también los de las ${anuladas} filas anuladas`);
  ok([...porPar.values()].every(g => g.length <= 2 && (g.length === 1 || /^(Gana |Anulado)/.test(g[1][3]))),
     'y cada uno ata a lo sumo dos filas: el emparejamiento y su voto');
  // Con lo que se guarda (el nombre, los números internos, los milisegundos) no
  // sale ninguno: el documento no publica nada que lo lleve dentro.
  const internosConPar = internos.filter(i => porPar.has(i.duelo) || porPar.has(parDeCampos(i.votante, i.accion, i.iso))).length;
  ok(internos.length === filas.length && internosConPar === 0,
     'y ninguno sale de la fila tal como se guarda, con nombres y números internos, ni es el ordinal que une sus dos filas');
  await page.close();
}

console.log('\n— El documento no se ha tocado, y su huella lo acredita —');
{
  const page = await enPuenteVerde();
  for (const [frag, archivo] of DOCUMENTOS) {
    await irA(page, frag);
    // El documento lo da el servicio, y la huella, la sala.
    const csv = await csvDe(page, frag), cuerpo = await page.locator('main').innerText();
    const mostrada = (cuerpo.match(/SHA-256:\s*([0-9a-f]{64})/i) || [])[1] || '';
    ok(mostrada === huellaHex(csv), `${archivo}: la huella de la pantalla es el SHA-256 real del documento`);
    ok(await page.locator('app-huella').count() === 1, `${frag}: un bloque de compromiso, ni cero ni dos`);
  }

  console.log('\n— La huella se lee entera, no recortada —');
  await irA(page, 'comparaciones');
  const d = await page.evaluate(() => {
    const el = document.getElementById('huella-comparaciones');
    const num = el.querySelector('span');
    const cs = getComputedStyle(num);
    return {
      texto: num.innerText.trim(),
      // También en su párrafo: la cifra va en línea, y de una caja en línea
      // las dos medidas son cero.
      recortado: [el, num].some((e) => e.scrollWidth > e.clientWidth + 1),
      tam: parseFloat(cs.fontSize),
      seleccionable: cs.userSelect === 'all' || cs.webkitUserSelect === 'all'
    };
  });
  ok(/^[0-9a-f]{64}$/.test(d.texto), 'los 64 dígitos, sin puntos suspensivos');
  ok(!d.recortado, 'y sin recorte horizontal');
  ok(d.tam >= 12, `en un tamaño legible (${d.tam} px)`);
  ok(d.seleccionable, 'y se selecciona de un clic para pegarla');
  // Duelos y filas, no «votos y anotaciones» ni comparaciones, que son los
  // votos: hay duelos que nadie votó.
  const n = await comp(page, (c) => ({
    duelos: c.comparacionesLeidas().length,
    filas: c.servicio.libroComparaciones().filas
  }), 'app-comparaciones');
  ok((await page.locator('app-huella').innerText()).includes(`${n.duelos} duelos · ${n.filas} filas`),
     `y, antes de descargar el documento, su sello avisa de qué hay dentro: «${n.duelos} duelos · ${n.filas} filas»`);
  await page.close();
}

console.log('\n— El sello, en una caja: los datos, la huella en su renglón, las dos acciones juntas y las notas de la descarga —');
{
  // Las acciones van en el renglón de los datos si la caja mide 40rem y, si
  // no, bajo la huella: nunca a su lado, donde la partirían. Debajo, las notas
  // de la descarga, a la vista en todos los anchos.
  const page = await enPuenteVerde();
  const SELLO = () => {
    const caja = document.querySelector('app-huella');
    const sello = caja.querySelector('.sello-documento');
    const r = (s) => sello.querySelector(s).getBoundingClientRect();
    const datos = r('[data-datos]'), huella = r('[data-sello-huella]'), acciones = r('[data-acciones]'), notas = r('[data-notas-descarga]');
    const grupos = [...sello.querySelectorAll('[data-en-grupos] > span')];
    const raiz = parseFloat(getComputedStyle(document.documentElement).fontSize);
    return {
      archivo: sello.querySelector('[data-datos] .sello')?.textContent.trim(),
      ancho: sello.getBoundingClientRect().width / raiz,
      datos: { arr: datos.top, aba: datos.bottom, der: datos.right },
      huella: { arr: huella.top, aba: huella.bottom },
      acciones: { arr: acciones.top, aba: acciones.bottom, izq: acciones.left },
      notas: { arr: notas.top, aba: notas.bottom },
      botones: [...sello.querySelectorAll('[data-acciones] button')].map((b) => {
        const x = b.getBoundingClientRect();
        return { texto: b.textContent.trim(), centro: x.top + x.height / 2 };
      }),
      renglones: new Set(grupos.map((g) => Math.round(g.getBoundingClientRect().top))).size,
      aLaVista: [...sello.querySelectorAll('[data-copias-sin-olvido], [data-descarga-entera]')].every((e) => e.checkVisibility())
        && !!sello.querySelector('[data-copias-sin-olvido]'),
      reglas: [...caja.querySelectorAll(':scope > div > :not(.sello-documento, p)')].map((e) => ({
        texto: e.textContent.replace(/\s+/g, ' ').trim(), arr: e.getBoundingClientRect().top
      }))
    };
  };
  // Lo que se comprueba en el navegador con el archivo de cada uno, que cierra
  // su sello: las reglas del libro, la lista, el número de cada persona del
  // censo, la clasificación rehecha con el libro y la cadena del registro.
  const REGLAS = {
    comparaciones: [/Ningún duelo repetido/, /Nadie juzgó la suya/, /Nadie pasó del techo/, /Un duelo abierto a la vez/, /Cadena sin romper/],
    contribuciones: [/Cada texto, con su firma/, /La lista da su huella/],
    participantes: [/Cada persona, con su número/],
    referentes: [/La clasificación sale del libro/, /La participación sale del libro/],
    administracion: [/Ninguna acta cambió/, /Cadena sin romper/, /Igual desde la Votación/, /Igual desde el cierre/]
  };
  for (const ancho of [1400, 1024, 390]) {
    await page.setViewportSize({ width: ancho, height: 1000 });
    const malos = [];
    for (const [frag, archivo] of DOCUMENTOS) {
      await irA(page, frag);
      // Con la máquina cargada, la pantalla puede quedarse quieta aún en el
      // documento de antes: se espera al sello de este. No afirma: si no llega,
      // lo dicen las aserciones.
      await hasta(page, (a) => document.querySelector('app-huella [data-datos] .sello')?.textContent.trim() === a, archivo);
      const s = await page.evaluate(SELLO);
      const [descargar, copiar] = s.botones;
      const ancha = s.ancho >= 40;
      const cierra = s.reglas.length === 1 && s.reglas[0].arr >= s.notas.aba - 0.5;
      const mal = [
        s.archivo !== archivo && `el sello leído es el de «${s.archivo}»`,
        !s.aLaVista && 'las notas de la descarga no están a la vista',
        (s.botones.length !== 2 || !/^Descargar \.csv$/.test(descargar.texto) || !/^Copiar huella$/.test(copiar.texto))
          && `acciones: ${s.botones.map((b) => b.texto).join(', ')}`,
        s.botones.length === 2 && Math.abs(descargar.centro - copiar.centro) > 1 && 'las dos acciones no van en un renglón',
        ancha && !(s.acciones.izq >= s.datos.der - 0.5 && s.huella.arr >= Math.max(s.datos.aba, s.acciones.aba) - 0.5)
          && 'con 40rem de caja, las acciones no van en el renglón de los datos, sobre la huella',
        !ancha && !(s.acciones.arr >= s.huella.aba - 0.5) && 'sin 40rem de caja, las acciones no van bajo la huella',
        s.notas.arr < Math.max(s.huella.aba, s.acciones.aba) - 0.5 && 'las notas de la descarga no van bajo la huella y las acciones',
        ancho >= 1024 && s.renglones !== 1 && `la huella va en ${s.renglones} renglones`,
        !(cierra && REGLAS[frag].every((r) => r.test(s.reglas[0].texto))) && 'lo que se comprueba con su archivo no cierra el sello'
      ].filter(Boolean);
      if (mal.length) malos.push(`${frag}: ${mal.join('; ')}`);
    }
    ok(!malos.length,
       `a ${ancho} px, los cinco sellos van en una caja: los datos, la huella`
       + (ancho >= 1024 ? ' en un renglón' : '') + ', «Descargar .csv» y «Copiar huella» juntos'
       + (ancho >= 1024 ? ' en el renglón de los datos' : ' bajo la huella')
       + ' y, debajo, las notas de la descarga, a la vista'
       + '; en los cinco, al pie, lo que se comprueba con el archivo'
       + (malos.length ? `; no: ${malos.join(' · ')}` : ''));
  }
  await page.close();
}

// Las reglas de cada documento van seguidas, separadas a la vista por su
// hueco y su icono, que no se oye: al oído, cada una acaba en un punto oculto,
// o el lector las diría de corrido, como una sola frase.
console.log('\n— Las reglas de cada documento se oyen una a una —');
{
  const page = await enPuenteVerde();
  const vistas = [];
  for (const [frag] of DOCUMENTOS) {
    await irA(page, frag);
    vistas.push(...await page.evaluate(() => [...document.querySelectorAll('app-reglas > span')].map((r) => {
      const punto = r.lastElementChild;
      return { texto: r.textContent.replace(/\s+/g, ' ').trim(), cierra: !!punto?.matches('.sr-only') && punto.textContent === '.' };
    })));
  }
  const sinPunto = vistas.filter((r) => !r.cierra || !r.texto.endsWith('.'));
  ok(vistas.length >= 10 && sinPunto.length === 0,
     `las ${vistas.length} reglas de los cinco documentos acaban, al oído, en su punto${sinPunto.length ? '; no: ' + sinPunto.map((r) => `«${r.texto}»`).join(', ') : ''}`);

  // Las dos tablas que fechan en UTC, el libro y el registro, dicen en su
  // recuento cuánto las separa de la hora del comicio, en la que las salas dan
  // sus plazos (y las dos diferencias, con su día, si cruzan un cambio de hora).
  // El libro lo mide en el calendario del comicio, que encierra sus filas
  // (`diferenciaConUTC`); el registro, en las horas de sus actas, que empiezan
  // con el despliegue de la casa (`diferenciaEnLasHoras`). Las dos, con su
  // unitaria.
  console.log('\n— Las tablas en UTC dicen cuánto las separa de la hora del comicio —');
  const { calendario, horas } = await svc(page, (s) => ({ calendario: s.calendario(), horas: s.registro().map((a) => a.fechada) }));
  const esperadas = {
    comparaciones: `Horas en UTC: ${diferenciaConUTC(calendario)}.`,
    administracion: `Horas en UTC: ${diferenciaEnLasHoras(calendario.huso, horas)}.`
  };
  const dichos = [];
  for (const [frag] of DOCUMENTOS.filter(([f]) => f in esperadas)) {
    await irA(page, frag);
    dichos.push([frag, await page.evaluate(() => [...document.querySelectorAll('main p')]
      .map((p) => p.textContent.replace(/\s+/g, ' ').trim()).find((t) => t.includes('Horas en UTC:')) ?? '')]);
  }
  const callados = dichos.filter(([f, t]) => !t.includes(esperadas[f]));
  ok(dichos.length === 2 && callados.length === 0,
     `el libro y el registro lo dicen en su recuento: «${esperadas.comparaciones}» y «${esperadas.administracion}»`
     + (callados.length ? '; no: ' + callados.map(([f, t]) => `${f}, «${t}»`).join(' · ') : ''));

  console.log('\n— En el teléfono, cada documento enseña su primera fila al llegar —');
  // A 390 × 844 (un teléfono corriente), la primera fila de la tabla empieza
  // por encima de la barra de abajo, con un renglón a la vista como poco, bajo
  // la frase que dice qué es el documento: sin ella, quien abre un enlace
  // compartido no sabría qué mira. Y sin la casa, que ahí no cabe en la barra
  // de arriba, no sabría de quién es: no ha pasado por el Inicio, que la dice.
  await page.setViewportSize({ width: 390, height: 844 });
  const malos = [];
  for (const [frag, archivo] of DOCUMENTOS) {
    await irA(page, frag);
    // Como arriba: al documento pedido, no al de antes.
    await hasta(page, (a) => document.querySelector('app-huella [data-datos] .sello')?.textContent.trim() === a, archivo);
    const m = await page.evaluate(() => {
      scrollTo(0, 0);
      const fila = document.querySelector('main table tbody tr');
      const barra = document.elementFromPoint(innerWidth / 2, innerHeight - 4)?.closest('nav');
      return { archivo: document.querySelector('app-huella [data-datos] .sello')?.textContent.trim(),
               queEs: document.querySelector('[data-que-es]')?.checkVisibility() ?? false,
               casa: document.querySelector('[data-casa-tras-la-miga]')?.getBoundingClientRect().width > 1,
               fila: fila ? fila.getBoundingClientRect().top : null, barra: barra ? barra.getBoundingClientRect().top : null };
    });
    if (m.archivo !== archivo) malos.push(`${frag}: el sello leído es el de «${m.archivo}»`);
    else if (!m.queEs) malos.push(`${frag}: no dice qué es el documento`);
    else if (!m.casa) malos.push(`${frag}: no dice de qué casa es`);
    else if (m.barra === null) malos.push(`${frag}: sin barra de abajo`);
    else if (m.fila === null || m.fila + 24 > m.barra)
      malos.push(`${frag}: la fila empieza a ${m.fila === null ? '—' : Math.round(m.fila)} px y la barra, a ${Math.round(m.barra)}`);
  }
  ok(!malos.length, 'a 390 × 844, los cinco documentos dicen al llegar qué son y de qué casa, y enseñan un renglón de su primera fila sobre la barra de abajo'
     + (malos.length ? `; no: ${malos.join(' · ')}` : ''));
  // Y, bajo el título, el veredicto en su forma corta, de un renglón: sin él,
  // quien llega con el teléfono no distinguiría «cuadran» de «aquí no se
  // mira». La cuenta de las reglas va al pie de cada sello.
  const v = await page.locator('[data-veredicto]').evaluate((e) => ({
    texto: e.innerText.replace(/\s+/g, ' ').trim(), visto: e.checkVisibility(),
    renglones: Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight))
  }));
  ok(v.visto && v.texto === 'Los cinco documentos cuadran.' && v.renglones === 1,
     `y, encima, el veredicto en un renglón (${v.renglones}): «${v.texto}»`);
  await page.close();
}

console.log('\n— Sellada mientras la votación siga abierta —');
{
  // La lectura en una fila no adelanta nada: los votos se publican todos al
  // cerrar la votación.
  const page = await ir('Anfitrión', 'Votación', '/#/auditoria#comparaciones');
  const t = await page.locator('main').innerText();
  ok(/Se publicará el/.test(t), 'durante la Votación no se enseña ninguna comparación');

  // Ni una fila de este comicio: se cuenta fuera de la muestra plegada, que es
  // de un comicio inventado.
  const fueraDeLaMuestra = await page.locator('tbody tr:not(app-muestra tbody tr)').count();
  ok(fueraDeLaMuestra === 0, 'ni una sola fila del comicio');

  const muestra = page.locator('app-muestra');
  ok(await muestra.count() === 1, 'lo que hay es la muestra, y es una sola');
  ok(await muestra.locator('details').first().evaluate(d => !d.open),
     'y llega plegada: se abre a propósito para ver una tabla');

  // La única huella a la vista es la de la semilla del sorteo, que la
  // compromete desde la convocatoria y no se mueve con los votos.
  const semilla = await svc(page, (s) => s.huellaSemilla());
  const huellas = t.match(/[0-9a-f]{64}/g) ?? [];
  ok(huellas.every(h => h === semilla) && huellas.length === 1,
     `y tampoco su huella, que delataría cuántos votos van: solo la de la semilla del sorteo (${semilla.slice(0, 8)}…), que no cambia con ellos`);
  await page.close();
}

console.log('\n— Y hasta que se cierra la votación, la participación dice su umbral, sin cifras ni alarma, y nunca en una caja —');
{
  // Sin votos que contar ni censo cerrado, no se da un recuento provisional ni
  // un aviso por un cero que es lo normal; con la votación abierta, tampoco, que
  // sería un resultado parcial. Concluida, cuenta. Va en un párrafo, sin caja:
  // antes de concluir, al pie del cartel, que da la fecha de la publicación una
  // sola vez; concluida, encima del sello, con el tono del veredicto.
  for (const fase of ['Registro', 'Publicación', 'Votación', 'Clasificación']) {
    const page = await ir('Anfitrión', fase, '/#/auditoria#referentes');
    const dicha = page.locator('app-referentes [data-participacion]');
    const tono = await dicha.getAttribute('data-tono');
    const t = (await dicha.innerText()).replace(/\s+/g, ' ').trim();
    const d = await svc(page, (s) => ({
      umbral: s.config().umbralParticipacion, apertura: s.momentoDelHito('finPublicacion'),
      cierre: s.momentoDelHito('finVotacion'), servida: s.participacionDelComicio(s.comicioActivo())
    }));
    // Ni ella ni nada de lo que la contiene, hasta la sala, lleva fondo o borde.
    const donde = await dicha.evaluate((e) => {
      let caja = '';
      for (let n = e; n && n.tagName !== 'APP-REFERENTES'; n = n.parentElement) {
        const s = getComputedStyle(n);
        if (s.backgroundColor !== 'rgba(0, 0, 0, 0)' || parseFloat(s.borderTopWidth) || parseFloat(s.borderLeftWidth)) caja = n.tagName.toLowerCase();
      }
      const sello = document.querySelector('app-referentes app-huella');
      return { caja, enElCartel: !!e.closest('app-cartel'), antesDelSello: !!sello && !!(e.compareDocumentPosition(sello) & Node.DOCUMENT_POSITION_FOLLOWING) };
    });
    const cuenta = /\d+ de \d+ cuentas? con voto/.test(t);
    if (fase === 'Clasificación') {
      ok(cuenta && ['aviso', 'exito'].includes(tono) && d.servida !== null && !donde.caja && donde.antesDelSello,
         `en ${fase}, cuenta quién ha votado y lo pesa frente al umbral (${tono}), en un párrafo sin caja encima del sello${donde.caja ? ` (y va en ${donde.caja}, con fondo o borde)` : ''}: «${t.slice(0, 64)}…»`);
    } else {
      ok(tono === null && !cuenta && !/La participación (?:no )?lo alcanz/.test(t) && d.servida === null && !donde.caja && donde.enElCartel,
         `en ${fase}, sin recuento provisional ni alarma, tampoco en el servicio, y al pie del cartel, sin caja${donde.caja ? ` (y va en ${donde.caja}, con fondo o borde)` : ''}: «${t.slice(0, 64)}…»`);
      const veces = (await page.locator('app-referentes').innerText()).replace(/\s+/g, ' ').split(d.cierre).length - 1;
      const cuando = fase === 'Votación' ? /^Participación: se publicará con la clasificación\./.test(t) : t.includes(d.apertura);
      ok(t.includes(`${d.umbral} % de las cuentas con voto`) && cuando && veces === 1,
         `y dice el umbral, ${d.umbral} %, y ${fase === 'Votación' ? 'que se publica con la clasificación' : `que se cuenta desde el ${d.apertura}`}; el día de la publicación, el ${d.cierre}, sale una vez${veces === 1 ? '' : `, no ${veces}`}`);
    }
    await page.close();
  }
}

console.log('\n— La tabla de Referentes y su documento llevan las mismas columnas —');
{
  // Si la tabla ganara una columna y el CSV no, la huella acreditaría algo
  // distinto de lo que se mira. El número de cada contribución tiene la suya en
  // el documento, y en la tabla va delante del texto.
  const page = await enPuenteVerde('referentes');
  const tabla = page.locator('table').filter({ hasText: 'Contribución' }).first();
  const cabeceras = (await tabla.locator('thead th').allInnerTexts()).map(t => t.trim());
  const [cabecerasCSV = [], ...filasCSV] = leerCSV(await csvDe(page, 'referentes'));
  ok(cabecerasCSV.join() === '#,Pts,Vis,ID,Contribución,Firma' && cabeceras.join() === cabecerasCSV.filter(c => c !== 'ID').join(),
     `pantalla y documento: ${JSON.stringify(cabeceras)}, y en el documento, el número`);

  // Cada abreviatura dice su nombre entero al pasar por encima, con `data-pista`
  // (el retardo de `title`, cerca de un segundo, lo fija el navegador), y con
  // `aria-label` para el lector de pantalla.
  const titulos = await tabla.locator('thead th').evaluateAll(
    els => els.map(e => [e.textContent.trim(), {
      pista: e.getAttribute('data-pista'), aria: e.getAttribute('aria-label'), title: e.getAttribute('title')
    }]));
  const dice = Object.fromEntries(titulos);
  for (const [rotulo, entero] of [['#', 'Puesto'], ['Pts', 'Puntuación'], ['Vis', 'Visualizaciones']]) {
    ok(dice[rotulo]?.pista === entero, `«${rotulo}» se explica al pasar por encima: «${dice[rotulo]?.pista}»`);
    ok(dice[rotulo]?.aria === entero, `y lo mismo se anuncia por aria-label`);
    ok(dice[rotulo]?.title === null, `sin title, que saldría un segundo después encima del otro`);
  }
  ok(await tabla.locator('th[data-pista]').evaluateAll((ths) => ths.length > 0 && ths.every((e) => getComputedStyle(e, '::after').opacity === '0')),
     'y en reposo ningún globo se ve');

  // La regla, no solo los casos de hoy: ninguna cabecera abreviada sin su nombre
  // entero. «Rol» ya es la palabra entera. Las salas de rol con columna «ID»,
  // que piden cada una su sesión, no se recorren aquí.
  const PALABRAS_CORTAS = ['Rol'];
  const abreviadas = await page.locator('table thead th').evaluateAll((els, palabras) => els
    .map(e => ({ t: e.textContent.trim(), pista: e.getAttribute('data-pista') }))
    .filter(c => (c.t.length <= 3 || c.t === 'ID') && !palabras.includes(c.t)),
    PALABRAS_CORTAS);
  ok(abreviadas.length >= 3, `${abreviadas.length} cabeceras abreviadas en esta pestaña`);
  ok(abreviadas.every(c => c.pista), `y todas llevan su nombre entero: ${abreviadas.map(c => c.t + '→' + c.pista).join(', ')}`);

  const iVis = cabeceras.indexOf('Vis');
  const filas = await tabla.locator('tbody tr').evaluateAll(
    trs => trs.map(tr => [...tr.querySelectorAll('td')].flatMap(td => {
      const copia = td.cloneNode(true), numero = copia.querySelector('[data-duelos]');
      numero?.remove();
      return [...(numero ? [numero.textContent.trim()] : []), copia.textContent.trim()];
    })));
  const esperado = await svc(page, (s) => s.referentes()
    .map(p => (p.aFavor + p.enContra).toString()));
  ok(filas.length > 0 && filas.length === esperado.length, `${filas.length} fila(s) publicadas`);
  ok(JSON.stringify(filas.map(f => f[iVis])) === JSON.stringify(esperado),
     `y su columna Vis son los duelos de cada una (${esperado.join(', ')})`);

  // También los valores: la pantalla y el CSV podrían escribir «2,80» y «2.80».
  ok(filasCSV.length === filas.length, `el documento trae las mismas ${filas.length} fila(s)`);
  for (let i = 0; i < filas.length; i++) {
    ok(JSON.stringify(filasCSV[i]) === JSON.stringify(filas[i]),
       `fila ${i + 1} idéntica en pantalla y en documento: ${JSON.stringify(filas[i].slice(0, 3))}`);
  }

  const iPts = cabeceras.indexOf('Pts');
  ok(filas.every(f => /^\d+,\d{2}$/.test(f[iPts])),
     `la puntuación lleva coma decimal: ${filas.map(f => f[iPts]).join(', ')}`);

  // El índice de libertad de expresión: el suelo del 95 % sobre todas las
  // vigentes, no sobre el cuarto publicado. No el mínimo, que un caso raro
  // arrastra.
  //
  // Se comprueba que la frase dice la cifra, el nombre y el conjunto, y que la
  // cifra es el percentil, por su propiedad: con menos de veinte vigentes el
  // suelo es el mínimo, y una aserción con `Math.min` no los distinguiría.
  const texto = await page.locator('main').innerText();
  const d = await comp(page, ({ servicio: s, comprobacion }) => ({
    ...comprobacion().visibilidad,
    publicadas: s.referentes().length,
    todas: s.clasificacion().map(p => p.vistas),
    porVotos: s.clasificacion().map(p => p.aFavor + p.enContra),
    enLaTabla: s.referentes().map(p => p.vistas)
  }), 'app-referentes');
  const ordenadas = [...d.todas].sort((a, b) => a - b);

  // La visibilidad sale de las anotaciones «A vs. B», no de los votos. En lo
  // sembrado coinciden, porque todo duelo se votó.
  ok(d.todas.length === d.porVotos.length && d.todas.every((v, i) => v === d.porVotos[i]),
     `la visibilidad leída del libro coincide con favor más contra, una a una: [${d.todas.join(', ')}]`);

  ok(d.apartadas === Math.floor(d.vigentes * 0.05),
     `las que se apartan son floor(0,05·${d.vigentes}) = ${d.apartadas}`);
  ok(d.suelo === ordenadas[d.apartadas],
     `el suelo es la ${d.apartadas + 1}.ª menos vista de las ${d.vigentes}: ${d.suelo} de [${ordenadas.join(', ')}]`);
  ok(d.suelo <= Math.min(...d.enLaTabla),
     `y nunca es mayor que el mínimo de lo publicado (${Math.min(...d.enLaTabla)})`);
  ok(new RegExp(`primer cuarto: ${d.publicadas} de ${d.vigentes}`).test(texto)
     && texto.includes('los votos a favor más uno, entre los votos en contra más uno'),
     `la sala dice cuántas publica de cuántas, ${d.publicadas} de ${d.vigentes}, y cómo se puntúan`);
  ok(new RegExp(`al menos ${d.suelo} (visualización|visualizaciones)`).test(texto.replace(/\n/g, ' ')),
     `y dice el índice con su cifra: ${d.suelo}`);
  ok(d.apartadas === 0 || new RegExp(d.apartadas === 1 ? 'se aparta la menos vista de las'
       : `se apartan las ${d.apartadas} menos vistas de las`).test(texto.replace(/\n/g, ' ')),
     `y cuenta las que aparta con su número gramatical: ${d.apartadas}`);
  ok(/índice de libertad de expresión/.test(texto), 'y lo llama por su nombre');
  ok(new RegExp(`sobre las ${d.vigentes} vigentes y no sobre el cuarto`).test(texto.replace(/\n/g, ' ')),
     'y dice sobre qué conjunto se mide, que es lo que se malinterpretaría');
  // Y el índice como lo define el diseño: el mínimo, sin apartar ninguna. La
  // sala lo da junto al suelo cuando pueden separarse, desde veinte; por debajo
  // coinciden, y no lo repite.
  const delMinimo = (texto.replace(/\n/g, ' ').match(/El diseño lo define como la visibilidad mínima[^.]*\./) || [''])[0];
  ok(d.minimo === ordenadas[0], `el mínimo es la visibilidad de la menos vista: ${d.minimo}`);
  ok(d.apartadas
       ? new RegExp(`sin apartar ninguna: aquí, ${d.minimo} (visualización|visualizaciones)\\.$`).test(delMinimo)
       : !delMinimo,
     d.apartadas
       ? `y la sala lo da junto al suelo, con su cifra: «${delMinimo}»`
       : 'y, sin apartadas, no lo repite, porque coincide con el suelo');
  ok(/Una visualización es cada vez que una contribución sale en un duelo, lo gane o lo pierda/.test(texto),
     'y lo cuenta en visualizaciones, no en votos, y dice qué son');
  // La tabla enseña que unas salen el doble que otras: sin su porqué, quien la
  // lee pensaría que a la primera la enseñaron más para que ganara.
  ok(Math.max(...d.enLaTabla) >= 2 * Math.min(...d.enLaTabla) && /van ganando salen más, porque cada una entra en el sorteo con un peso igual a su puntuación\./.test(texto),
     `y por qué unas salen más que otras: ${d.enLaTabla.join(', ')}`);

  await page.close();
}

console.log('\n— Referentes sale del libro: su clasificación, su participación y su visibilidad —');
{
  // La sala rehace el documento que ofrece descargar con el libro de
  // Comparaciones y Contribuciones, no con otra respuesta del servicio. Si el
  // servicio sirviera otro Referentes (otra puntuación en el primer puesto, un
  // votante de más en la cabecera, una cuenta con voto que no está en el
  // censo, otro suelo de la visibilidad), no saldría del libro, y la sala lo
  // diría.
  const page = await enPuenteVerde('referentes');
  const reglas = async () => (await page.locator('[data-reglas-de-referentes]').innerText()).replace(/\s+/g, ' ').trim();
  const descuadre = () => page.locator('[data-referentes-sin-cuadrar]');
  const limpio = await reglas();
  ok(/La clasificación sale del libro/.test(limpio) && /La participación sale del libro/.test(limpio)
     && /La visibilidad sale del libro/.test(limpio) && await descuadre().count() === 0,
     `la sala rehace Referentes con el libro, y cuadra: «${limpio}»`);
  await svc(page, (s) => {
    const sellado = s.sellado.bind(s), servido = sellado('referentes');
    const tocado = { ...servido, csv: servido.csv.split('\n').map((l) => l
      .replace(/^("1",")[^"]*/, (_, antes) => antes + '9,99')
      .replace(/(participación: )(\d+)/, (_, antes, n) => antes + (Number(n) + 1))
      .replace(/(cuentas con voto, por su número del censo: )/, (_, antes) => antes + '99999, ')
      .replace(/(el 95 % ha recibido al menos )(\d+)/, (_, antes, n) => antes + (Number(n) + 1))).join('\n') };
    s.sellado = (documento) => documento === 'referentes' ? tocado : sellado(documento);
  });
  // Otra pantalla y vuelta: la sala se monta de nuevo, y Referentes se
  // comprueba con lo que sirve ahora.
  await page.goto(URL + '/#/panel'); await quieto(page);
  await irA(page, 'referentes');
  const tocado = await reglas();
  const dicho = (await descuadre().innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
  ok(/La clasificación no sale del libro/.test(tocado) && /La participación no sale del libro/.test(tocado)
     && /La visibilidad no sale del libro/.test(tocado),
     `otra puntuación, otra participación y otro suelo ya no salen del libro: «${tocado}»`);
  const enLaTabla = (await page.locator('app-tabla-referentes tbody td').nth(1).innerText()).trim();
  ok(enLaTabla === '9,99', `y la tabla enseña la del archivo: ${enLaTabla}`);
  ok(/^Este documento no sale del libro de Comparaciones: El puesto 1 no es el que sale de él, que da la \d+, con \d+,\d\d de puntuación/.test(dicho)
     && /\. Del libro sale que votaron \d+ de [\d.]+ cuentas? con voto/.test(dicho) && /\. 1 cuenta con voto no está en el censo publicado\. /.test(dicho)
     && /Del libro sale que el 95 % de las \d+ vigentes han recibido al menos \d+ visualizaci(ón|ones), con \d+ apartadas?, y la menos vista, \d+ visualizaci(ón|ones)\.$/.test(dicho),
     `y dice qué no sale: «${dicho}»`);
  await page.close();
}

console.log('\n— De quien firma o vota a su fila del censo, un clic —');
{
  // A mano: el número de quien firma, en Contribuciones y Referentes, abre el
  // censo buscado por él, con la fila que responde a la vista también en un
  // portátil ampliado, donde empieza bajo el borde de la ventana.
  const page = await enPuenteVerde();
  const verdad = await svc(page, (s) => ({
    contribuciones: s._contribucionesNumeradas().filter(p => !p.retirada).map(p => ({ id: p.id, autor: p.firmante })),
    referentes: s.referentes().map(p => ({ id: p.id, autor: p.firmante })),
    censo: s.participantes().map(u => ({ id: String(u.id), nombre: u.nombre }))
  }));
  for (const [frag, lista] of [['referentes', verdad.referentes], ['contribuciones', verdad.contribuciones]]) {
    await irA(page, frag); await alAncho(page, 1093, 526);
    const enlace = page.locator('tbody a[href*="censo="]').first();
    const numero = (await enlace.innerText()).trim();
    const fila = await enlace.evaluate(a => a.closest('tr').querySelector('td :is(span, a)')?.textContent.trim());
    // En Referentes la primera columna es el puesto; en Contribuciones, el número.
    const firmo = (frag === 'referentes' ? lista[Number(fila) - 1] : lista.find(p => p.id === fila))?.autor;
    await enlace.click(); await quieto(page);
    const acaba = await page.locator('tbody tr').first().evaluate((tr) => Math.round(tr.getBoundingClientRect().bottom));
    await page.setViewportSize({ width: 1500, height: 1400 });
    const filas = await page.locator('tbody tr').evaluateAll(trs => trs.map(tr =>
      [...tr.querySelectorAll('td')].slice(0, 2).map(td => td.childNodes[0]?.textContent.trim() || td.innerText.trim())));
    const esperado = verdad.censo.find(u => u.id === numero)?.nombre;
    ok(page.url().includes('#participantes') && await page.locator('#buscar-participantes').inputValue() === '#' + numero,
       `en ${frag}, pulsar el ${numero} abre el censo buscado por «#${numero}»`);
    ok(filas.length === 1 && filas[0][0] === numero && filas[0][1] === esperado && esperado === firmo,
       `  y da con una sola persona, quien firmó: ${filas.map(f => f.join(' ')).join('; ')} (${frag}, número ${fila})`);
    ok(acaba <= 526, `  y a 1093 × 526, su fila se ve al llegar, sin bajar (acaba a ${acaba} px)`);
  }
  await page.getByRole('link', { name: /^Referentes$/i }).first().click(); await quieto(page);
  await page.getByRole('link', { name: /^Participantes$/i }).first().click(); await quieto(page);
  ok(await page.locator('#buscar-participantes').inputValue() === '' && await page.locator('tbody tr').count() === verdad.censo.length,
     `y la pestaña de Participantes vuelve a abrir el censo entero (${verdad.censo.length})`);
  const yo = await svc(page, (s) => s.miNombre());
  const mio = verdad.censo.find(u => u.nombre === yo)?.id;
  const atajo = page.locator('[data-mi-fila]');
  ok(mio && (await atajo.locator('xpath=ancestor::p[1]').innerText()).includes(`el número ${mio} del censo`), `el censo dice el número de quien mira: ${mio}`);
  await atajo.click(); await quieto(page);
  const sola = await page.locator('tbody tr').evaluateAll(trs => trs.map(tr => tr.querySelector('td')?.innerText.trim()));
  ok(await page.locator('#buscar-participantes').inputValue() === '#' + mio && sola.length === 1 && sola[0] === mio
     && await page.locator('tbody app-marca-propia').count() === 1,
     `«Buscar mi fila» deja solo la suya, con su marca: ${sola.join(', ')}`);
  ok(await atajo.count() === 0, 'y, ya buscada, el atajo se retira');
  await irA(page, 'contribuciones');
  const suya = await svc(page, (s) => s._contribucionesNumeradas().find(p => p.propia && !p.retirada)?.id ?? null);
  ok(suya && (await atajo.locator('xpath=ancestor::p[1]').innerText()).includes(`es la ${suya}`), `Contribuciones dice cuál es la de quien mira: ${suya}`);
  await atajo.click(); await quieto(page);
  ok(await page.locator('#buscar-contribuciones').inputValue() === '#' + suya && await page.locator('tbody tr').count() === 1
     && await page.locator('tbody app-marca-propia').count() === 1 && await atajo.count() === 0,
     '«Buscar la mía» la deja sola, con su marca, y el atajo se retira');
  const palabra = await svc(page, (s) => s._contribucionesNumeradas().filter(p => !p.retirada)
    .flatMap(p => p.texto.match(/[\p{L}]{6,}/gu) ?? []).find(w => /[áéíóúñ]/i.test(w)) ?? null);
  await page.locator('#buscar-contribuciones').fill(llano(palabra).toUpperCase()); await quieto(page);
  const enContribuciones = await page.locator('tbody mark').allInnerTexts();
  ok(palabra && enContribuciones.length > 0 && enContribuciones.every(m => llano(m) === llano(palabra)),
     `buscar «${llano(palabra).toUpperCase()}» marca «${enContribuciones[0]}» en ${enContribuciones.length} sitio(s), con su tilde`);
  await irA(page, 'participantes');
  const apellido = verdad.censo.map(u => u.nombre.split(' ').at(-1)).find(w => /[áéíóúñ]/i.test(w));
  await page.locator('#buscar-participantes').fill(llano(apellido)); await quieto(page);
  const enCenso = await page.locator('tbody mark').allInnerTexts();
  ok(enCenso.length > 0 && enCenso.every(m => llano(m) === llano(apellido)),
     `y en el censo, «${llano(apellido)}» marca «${enCenso[0]}»`);

  const clasificadas = verdad.referentes.map(p => String(p.id));
  await irA(page, 'referentes');
  const numeros = await page.locator('tbody a[data-duelos]').allInnerTexts();
  ok(numeros.map(n => n.trim()).join(',') === clasificadas.join(','),
     `cada fila de la clasificación lleva el número de su contribución, en su orden: ${numeros.join(', ')}`);
  const primero = clasificadas[0];
  await page.locator('tbody a[data-duelos]').first().click(); await quieto(page);
  const duelos = await filasConLaContribucion(page, primero);
  ok(page.url().includes('#comparaciones') && await page.getByText('Ver el libro entero').count() === 1
     && duelos.length > 0 && duelos.every(Boolean),
     `pulsar el ${primero} abre el libro de Comparaciones con sus ${duelos.length} duelos, todos suyos`);
  await page.getByText('Ver el libro entero').click(); await quieto(page);
  ok(await page.getByText('Ver el libro entero').count() === 0, '  y «Ver el libro entero» quita el filtro');

  await irA(page, 'contribuciones');
  const enLista = page.locator('tbody a[data-duelos]');
  const ultimo = (await enLista.last().innerText()).trim();
  const conDuelos = await svc(page, (s) => s.contribuciones().filter(p => (p.vistas ?? 0) > 0).length);
  ok(await enLista.count() === conDuelos && conDuelos === await page.locator('tbody tr').count(),
     `en Contribuciones, el número de cada una de las ${await enLista.count()} que el sorteo sacó lleva a sus duelos`);
  await enLista.last().click(); await quieto(page);
  const suyos = await filasConLaContribucion(page, ultimo);
  ok(page.url().includes('#comparaciones') && suyos.length > 0 && suyos.every(Boolean),
     `  y pulsar el ${ultimo} abre el libro con sus ${suyos.length} duelos`);

  await irA(page, 'participantes');
  const cifra = page.locator('tbody a[data-votos]').first();
  const [numero, votos] = await cifra.evaluate(a =>
    [a.closest('tr').querySelector('td span').textContent.trim(), Number(a.textContent.trim())]);
  const conVotos = await svc(page, (s) => s.participantes().filter(u => u.votosDados > 0).length);
  ok(await page.locator('tbody a[data-votos]').count() === conVotos,
     `en el censo, la cifra de votos enlaza en las ${conVotos} filas que tienen alguno`);
  await cifra.click(); await quieto(page);
  const deQuien = await page.locator('app-tabla-comparaciones tbody tr button[aria-label$=": ver sus votos"]').allInnerTexts();
  ok(page.url().includes('#comparaciones') && deQuien.length === Math.min(votos, 60) && deQuien.every(t => t.trim() === numero),
     `  y la del ${numero} abre el libro con sus ${votos} votos, todos suyos (${deQuien.length} filas)`);
  await page.close();
}
{
  // Con poca participación el sorteo puede no sacar nunca una contribución: su
  // número no enlaza a duelos que no tiene, el libro pedido por él lo dice, y su
  // sala se lo dice a quien la firmó.
  const page = await enPuenteVerde();
  const d = await svc(page, (s) => {
    const laUno = s._contribucionesNumeradas().find(p => p.id === '1').estable;
    const deLaUno = (l) => l.tipo === 'emparejamiento' && l.contendientes.includes(laUno);
    const pares = new Set(s.comicio(s.comicioActivo()).libro.filter(deLaUno).map(l => l.duelo));
    s.enComicio(s.comicioActivo(), _c => ({ ..._c, libro: (libro => libro.filter(l => !pares.has(l.duelo)))(_c.libro) }));
    return { pares: pares.size, vistas: s.contribuciones().find(p => String(p.id) === '1')?.vistas };
  });
  await irA(page, 'contribuciones');
  const fila = page.locator('tbody tr').filter({ has: page.locator('td:first-child', { hasText: /^\s*1\s*$/ }) });
  ok(d.pares > 0 && d.vistas === 0 && await fila.count() === 1 && await fila.locator('a[data-duelos]').count() === 0,
     `quitados del libro sus ${d.pares} duelos, el número 1 ya no enlaza a ellos`);
  await page.goto(URL + '/#/auditoria?duelos=1#comparaciones'); await quieto(page);
  const dice = (await page.locator('[data-sin-duelos]').innerText().catch(() => '')).trim();
  ok(dice === 'La contribución 1 no aparece en ningún duelo: el sorteo no la sacó en ninguno.'
     && await page.getByText('Ver el libro entero').count() === 0,
     `y el libro, pedido por su número, lo dice en vez de enseñarse entero como si fuera suyo: «${dice}»`);
  await irA(page, 'participantes'); await page.goBack(); await quieto(page);
  const alVolver = (await page.locator('[data-sin-duelos]').innerText().catch(() => '')).trim();
  ok(alVolver === dice, `  y al volver con «atrás» lo sigue diciendo: «${alVolver}»`);
  const autor = await svc(page, (s) => {
    const suya = s.contribuciones().find(p => String(p.id) === '1');
    s._sesion.update(z => ({ ...z, nombre: suya.firmante, puesto: 'Participante' })); s.cambiarModoParticipacion(false);
    return suya.firmante;
  });
  await page.goto(URL + '/#/publicar'); await quieto(page);
  const sala = (await page.locator('app-publicacion [data-sin-duelos]').innerText().catch(() => '')).trim();
  ok(sala === 'Nadie votó sobre ella: el sorteo no la sacó en ningún duelo.'
     && await page.locator('[data-sus-duelos]').count() === 0,
     `y en su sala, ${autor} lee que ningún duelo la juzgó, sin enlace al libro: «${sala}»`);
  // Y si el libro tiene filas anuladas por un derecho al olvido, que ya no
  // nombran a sus contendientes, no afirma que el sorteo no la sacara.
  await svc(page, (s) => {
    const fila = s.comicio(s.comicioActivo()).libro.find(l => l.tipo !== 'anulado');
    s.enComicio(s.comicioActivo(), _c => ({ ..._c, libro: (libro => libro.map(l => l.duelo === fila.duelo ? { n: l.n, duelo: l.duelo, fechada: l.fechada, tipo: 'anulado' } : l))(_c.libro) }));
  });
  await page.goto(URL + '/#/auditoria?duelos=1#comparaciones'); await quieto(page);
  const anulado = (await page.locator('[data-sin-duelos]').innerText().catch(() => '')).trim();
  ok(/^La contribución 1 no aparece en ningún duelo: o el sorteo no la sacó en ninguno, o quien la juzgó ejerció después su derecho al olvido/.test(anulado),
     `con filas anuladas en el libro, no lo afirma: «${anulado}»`);
  // Y sin un voto que cuente, Referentes no dice que nadie votara si alguno lo
  // anuló un olvido, ni enlaza ningún número a duelos que no tiene.
  const sinVotos = async (anuladas) => {
    await svcCon(page, (s, anuladas) => s.enComicio(s.comicioActivo(), (c) => ({ ...c, libro: c.libro.filter(l => anuladas && l.tipo === 'anulado'),
      cierre: { ...c.cierre, participacion: { ...c.cierre.participacion, votaron: [] } } })), anuladas);
    await irA(page, 'referentes');
    return [(await page.locator('[data-nadie-voto]').innerText()).split(':')[0], await page.locator('app-tabla-referentes a[data-duelos]').count()];
  };
  const [conAnuladas, sinNinguna] = [await sinVotos(true), await sinVotos(false)];
  ok(conAnuladas.join() === 'No queda ningún voto en este comicio,0' && sinNinguna.join() === 'Nadie votó en este comicio,0',
     `sin un voto que cuente, Referentes distingue si alguno se anuló («${conAnuladas[0]}», «${sinNinguna[0]}») y no enlaza a duelos que no hay`);
  await page.close();
}
{
  // El ejemplo plegado no enlaza: su censo es inventado.
  const page = await ir('Anfitrión', 'Votación', '/#/auditoria#referentes');
  await page.getByText('Ver un ejemplo de cómo será esta lista').click(); await asentado(page, 500);
  ok(await page.locator('app-muestra tbody tr').count() > 0 && await page.locator('app-muestra a[href*="censo="]').count() === 0,
     'el ejemplo plegado de la clasificación pinta sus autores sin enlace');
  await page.close();
}

console.log('\n— El documento reproduce la tabla que tiene encima —');
{
  const page = await enPuenteVerde();
  // El CSV antepone un apóstrofo a lo que empieza por «=», «+», «-» o «@», para
  // que no se lea como fórmula; la tabla enseña el texto tal cual. Se comparan
  // los textos, no su protección.
  //
  // La siembra no trae ninguna así: se firma una, a nombre de quien no había
  // firmado, con su número en la lista congelada.
  const protegida = '-Propongo revisar la cuota antes de la próxima asamblea.';
  const firmada = await svc(page, new Function('s', `
    const autor = s.participantes().find(u => u.firmo === false);
    if (!autor) return null;
    s.enComicio(s.comicioActivo(), _c => ({ ..._c, congelacion: { ..._c.congelacion, contribuciones: { ..._c.congelacion.contribuciones, 9999: _c.contribuciones.length + 1 } },
      contribuciones: [..._c.contribuciones, { id: '9999', firmada: Date.now(), estado: 'vigente', firmante: autor.nombre, texto: ${JSON.stringify(protegida)} }] }));
    return s.sellado('contribuciones').csv;`));
  ok(!!firmada && firmada.includes(`"'${protegida}"`),
     'una contribución que empieza por guion sale en el CSV con su apóstrofo delante, neutralizada');
  // Y las tablas leen su archivo: si el servicio les contestara otra cosa, no la
  // enseñarían.
  await svc(page, (s) => {
    const archivos = Object.fromEntries(['participantes', 'contribuciones', 'comparaciones', 'referentes', 'administracion'].map((d) => [d, s.sellado(d)]));
    s.sellado = (d) => archivos[d];
    for (const lista of ['participantes', 'contribuciones', 'registro']) {
      const otras = s[lista]().map((fila) => ({ ...fila, nombre: 'Otra persona', texto: 'Otro texto', actor: 'Otra persona' }));
      s[lista] = () => otras;
    }
  });

  // El censo descargable omite las dos columnas de actividad: sus columnas son
  // las primeras de la tabla. Contribuciones añade dos al final, la sal y la
  // hoja de cada una, que la tabla no enseña: con ellas se rehace la lista
  // congelada. El registro añade tres, la sal, la hoja y el eslabón de cada
  // acta, con los que se rehace su cadena. No entran Referentes, comparado más
  // arriba, ni Comparaciones, que pliega dos anotaciones por fila (lo comprueba
  // `libro`).
  for (const [frag, demas] of [['participantes', []], ['contribuciones', ['Sal', 'Hoja']], ['administracion', ['Sal', 'Hoja', 'Eslabón']]]) {
    await irA(page, frag);
    const tabla = page.locator('main table').first();
    // Entera: la tabla sale por tramos y el documento no. El registro pasa de
    // un tramo.
    for (let vueltas = 0; vueltas < 20; vueltas++) {
      const mas = page.getByRole('button', { name: /Mostrar más/i });
      if (await mas.count() === 0) break;
      await mas.first().click(); await asentado(page, 400);
    }
    const cab = (await tabla.locator('thead th').allInnerTexts()).map(t => t.trim());
    // Sin la marca «Tú», que es de la pantalla (la comprueba `libro`).
    const filas = await tabla.locator('tbody tr').evaluateAll(
      trs => trs.map(tr => [...tr.querySelectorAll('td')].map(td => {
        const copia = td.cloneNode(true);
        copia.querySelectorAll('app-marca-propia').forEach(m => m.remove());
        return copia.textContent.trim();
      })));
    const entero = leerCSV(await csvDe(page, frag)).map(f => f.map(celdaLeida));
    const n = entero[0].length - demas.length;
    ok(JSON.stringify(entero[0].slice(n)) === JSON.stringify(demas),
       `${frag}.csv: ${demas.length ? `lleva además, al final, ${demas.join(', ').replace(/, ([^,]+)$/, ' y $1')}` : 'no lleva columnas que la tabla no tenga'}`);
    const csv = entero.map(f => f.slice(0, n));
    ok(JSON.stringify(csv[0]) === JSON.stringify(cab.slice(0, n)),
       `${frag}.csv: sus ${n} columnas son las de la tabla — ${JSON.stringify(csv[0])}`);
    if (frag !== 'participantes') ok(n === cab.length, `${frag}.csv: y no le falta ninguna`);
    ok(csv.length - 1 === filas.length, `${frag}.csv: ${filas.length} fila(s), las mismas`);
    for (let i = 0; i < filas.length; i++) {
      ok(JSON.stringify(csv[i + 1]) === JSON.stringify(filas[i].slice(0, n)),
         `${frag}.csv fila ${i + 1} idéntica a la tabla: ${JSON.stringify(csv[i + 1].slice(0, 2))}`);
    }
  }
  await page.close();
}

// Que el globo quepa: el nombre entero («Identificador», sobre «ID») es más
// ancho que su columna, que va a lo que lleva (lo mira `numeracion`), y
// centrado asoma de la tabla, que no lo recorta. Se saca de verdad, rótulo a
// rótulo y con el ratón, a 768 px, donde el de la primera columna llega a la
// ventana, y a 1500, con sitio de sobra. Va centrado si así guarda medio rem
// con lo que lo recorta y, si no, corrido lo justo (`pistas.ts`), sin dejar de
// cubrir el centro de su rótulo.
console.log('\n— Y el nombre entero cabe entero, en las cinco pestañas —');
{
  // Rótulos con pista por pestaña, uno a uno: con un suelo común, una pestaña
  // que perdiera los suyos se compensaría con otra.
  const ROTULOS_DE = { participantes: 1, contribuciones: 1, comparaciones: 1, referentes: 3, administracion: 1 };
  const cuantos = Object.values(ROTULOS_DE).reduce((n, x) => n + x, 0);
  for (const anchura of [768, 1500]) {
    const page = await ir('Anfitrión', 'Clasificación', null, { viewport: { width: anchura, height: 1400 }, etiqueta: `globos de las cabeceras a ${anchura} px` });
    let vistos = 0, corridos = 0;
    for (const pestana of ['participantes', 'contribuciones', 'comparaciones', 'referentes', 'administracion']) {
      await irA(page, pestana);
      const rotulos = page.locator('th[data-pista]');
      const n = await rotulos.count();
      ok(n === ROTULOS_DE[pestana], `a ${anchura} px, #${pestana}: están sus ${ROTULOS_DE[pestana]} rótulo(s) con nombre entero (${n})`);
      for (let i = 0; i < n; i++) {
        const th = rotulos.nth(i);
        // Si no sale, lo dice `visto`.
        await pasarPorElRotulo(page, th);
        const g = await th.evaluate(GLOBO);
        vistos++;
        if (!g.cabria) corridos++;
        ok(g.visto && g.cubre && g.justo,
           `  «${g.pista}» sale bajo «${g.rotulo}» y cubre su centro, ${g.cabria ? 'centrado' : `corrido ${Math.round(g.corrido)} px, lo justo para guardar su aire`}`);
        ok(g.sobraIzq >= g.aire - 1 && g.sobraDer >= g.aire - 1,
           `  y cabe de lado (${Math.round(g.ancho)} px de globo; sobran ${Math.round(g.sobraIzq)} por la izquierda y ${Math.round(g.sobraDer)} por la derecha)`);
        ok(g.sobraAbajo > 24, `  y por debajo (${Math.round(g.sobraAbajo)} px)`);
      }
    }
    // A 768, alguno se corre: si no, lo justo quedaría sin mirar.
    ok(vistos === cuantos && (anchura > 768 || corridos > 0),
       `a ${anchura} px, ${vistos} globos medidos, que son los ${cuantos} que hay` + (anchura > 768 ? '' : `, y ${corridos} se corre(n) hacia dentro`));
    await page.close();
  }
}

// En las celdas del cuerpo, el globo sube (`pista-arriba`): abajo, el de la
// última fila caería fuera del contenedor, que lo recorta si la tabla no cabe.
// Encima siempre hay otra fila o la cabecera. Se mide con el globo a la vista,
// como los de las cabeceras: en Permisos, entera y filtrada hasta una persona
// con candado, y en la cola de cotejo, buscada la persona que espera.
console.log('\n— Y el globo de una celda del cuerpo sube, y cabe, también en la última fila —');
{
  const GLOBOS = (els) => els.filter((e) => e.checkVisibility()).map((e) => {
    const s = getComputedStyle(e, '::after'), r = e.getBoundingClientRect();
    let caja = e.parentElement;
    while (caja && getComputedStyle(caja).overflowY === 'visible') caja = caja.parentElement;
    const c = (caja ?? document.documentElement).getBoundingClientRect();
    const arriba = r.top + parseFloat(s.top), abajo = arriba + parseFloat(s.height);
    return { pista: e.getAttribute('data-pista'), encima: abajo <= r.top + 1,
             sobraArriba: Math.round(arriba - c.top), sobraAbajo: Math.round(c.bottom - abajo) };
  });
  const medir = async (page) => {
    await page.addStyleTag({ content: '.pista::after { display: block !important; pointer-events: none !important; }' });
    return page.locator('tbody .pista-arriba[data-pista]').evaluateAll(GLOBOS);
  };
  const decir = (gs) => gs.map((g) => `«${g.pista}», ${g.encima ? 'encima' : 'debajo'}, con ${g.sobraArriba} px arriba y ${g.sobraAbajo} abajo`).join('; ');
  const bien = (gs) => gs.length > 0 && gs.every((g) => g.encima && g.sobraArriba >= 0 && g.sobraAbajo >= 0);

  const page = await ir('Anfitrión', 'Votación', '/#/permisos', { viewport: { width: 1280, height: 900 }, etiqueta: 'globos del cuerpo' });
  const enteros = await medir(page);
  ok(bien(enteros), `en Permisos, los ${enteros.length} globos de las celdas suben y caben en su tabla: ${decir(enteros.slice(-2))}`);
  // La primera celda es el número de fila; el nombre, la segunda.
  const ultimo = await page.locator('tbody tr:has(.pista-arriba[data-pista])').last().locator('td').nth(1).innerText();
  await page.getByRole('searchbox', { name: 'Buscar a una persona' }).fill(ultimo.trim()); await asentado(page, 500);
  const solo = await medir(page);
  ok(solo.length === 1 && bien(solo), `  y con la tabla filtrada hasta ${ultimo.trim()}, el suyo, sobre la cabecera: ${decir(solo)}`);
  await page.goto(URL + '/#/verificacion'); await quieto(page);
  const espera = page.locator('tr:has([data-pista^="Esperando"])').first();
  const quien = await espera.getAttribute('data-fila');
  await page.getByRole('searchbox', { name: 'Buscar en la cola de cotejo' }).fill(quien ?? ''); await asentado(page, 500);
  const cola = (await medir(page)).filter((g) => /^Esperando/.test(g.pista));
  ok(quien && cola.length === 1 && bien(cola), `  y en la cola de cotejo, buscando a ${quien}, que espera: ${decir(cola)}`);
  await page.close();
}

// Donde la maqueta no asegura que quepa centrado, el globo se corre hacia
// dentro (`pistas.ts`): el de «Esperando» en la cola de cotejo, al pie de su
// ficha, a 320 px con la letra del navegador a 24 px, centrado asomaría 10 px
// de la ventana. Se saca de verdad, con el ratón, el teclado y el dedo: el
// corrimiento se pone al salir. A 768 px cabe centrado, y centrado se queda.
//
// Lo recorta la ventana, y no su tabla: el libro va sin caja y, si cabe, no
// recorta nada. El del candado de la fila propia en Permisos, con la letra
// muy grande a 380 px y la celda sin su rótulo, asoma 6 px de su ficha, y se
// ve entero y centrado.
console.log('\n— Y el que centrado asomaría de la ventana se corre hacia dentro: con el ratón, el teclado y el dedo —');
{
  const decir = (g) => `sobran ${Math.round(g.sobraIzq)} px por la izquierda y ${Math.round(g.sobraDer)} por la derecha, corrido ${Math.round(g.corrido)} px`;
  const visible = (page, sel) => hasta(page, (sel) => { const s = getComputedStyle(document.querySelector(sel), '::after'); return s.display === 'block' && s.opacity === '1'; }, sel);
  const EN_ESPERA = 'span.pista[data-pista^="Esperando"]';
  for (const modo of ['el ratón', 'el teclado', 'el dedo']) {
    const page = await nuevaSesion({ viewport: { width: 320, height: 640 }, tactil: modo === 'el dedo', etiqueta: `«Esperando» con ${modo}` });
    await letraDelNavegador(page, 24);
    await entrar(page, 'Anfitrión', 'Verificación');
    await page.goto(URL + '/#/verificacion');
    await page.reload(); await quieto(page);
    const espera = page.locator(EN_ESPERA).first();
    const sacar = async () => {
      await espera.scrollIntoViewIfNeeded();
      if (modo === 'el ratón') await espera.hover();
      else if (modo === 'el dedo') {
        // Posado un rato, como quien lee: el globo sale al soltar. Y sin que el
        // toque enfoque el rótulo, que no todos los navegadores lo hacen.
        await page.evaluate(() => addEventListener('mousedown', (e) => e.preventDefault(), true));
        const r = await espera.boundingBox(), cdp = await page.context().newCDPSession(page);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: r.x + r.width / 2, y: r.y + r.height / 2 }] });
        await page.waitForTimeout(300);   // el dedo, posado: lo que dura es el gesto, y no hay nada que preguntar
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await cdp.detach();
      }
      else {
        // Con el tabulador desde justo antes, como `accesible`, y lo de antes
        // fuera del flujo, que no corre la fila: el globo se encaja en su sitio.
        await tabularDesdeAntes(page, espera);
      }
      await visible(page, EN_ESPERA);
      return espera.evaluate(GLOBO);
    };
    const g = await sacar();
    ok(g.visto && g.sobraIzq >= 0 && g.sobraDer >= 0 && g.cubre && g.corrido < -0.5 && g.enfocado === (modo === 'el teclado'),
       `con ${modo}, a 320 px y la letra del navegador a 24 px, el globo de «Esperando» se corre hacia dentro y cabe en la ventana: ${decir(g)}${g.enfocado ? ', con el foco' : ''}`);
    if (modo === 'el ratón') {
      await page.mouse.move(2, 300); await page.setViewportSize({ width: 768, height: 640 }); await asentado(page, 300);
      const ancho = await sacar();
      ok(ancho.visto && ancho.sobraIzq >= 0 && ancho.sobraDer >= 0 && Math.abs(ancho.corrido) < 0.5,
         `  y a 768 px, donde cabe centrado, va centrado: ${decir(ancho)}`);
    }
    await page.close();
  }

  // El que asoma de su ficha pero no de la ventana: el del candado propio, si
  // la celda no lleva delante su rótulo, que lo aparta del borde. Nada lo
  // recorta, y se alcanza con el puntero también donde asoma.
  {
    const CANDADO = '[data-pista^="Tu propio rol"]';
    const page = await ir('Anfitrión', 'Votación', '/#/permisos', { viewport: { width: 380, height: 900 }, etiqueta: 'candado' });
    await letraDeLaCasa(page, 'muy-grande');
    const candado = page.locator(CANDADO);
    await candado.evaluate((e) => e.closest('td').removeAttribute('data-rotulo'));
    await candado.scrollIntoViewIfNeeded(); await candado.hover(); await visible(page, CANDADO);
    const g = await candado.evaluate(GLOBO);
    const fuera = await candado.evaluate((e) => {
      const s = getComputedStyle(e, '::after'), r = e.getBoundingClientRect(), marco = e.closest('.marco-tabla').getBoundingClientRect();
      const desplaza = s.transform === 'none' ? 0 : new DOMMatrixReadOnly(s.transform).m41;
      const derecha = r.left + e.clientLeft + parseFloat(s.left) + desplaza + parseFloat(s.width), arriba = r.top + e.clientTop + parseFloat(s.top);
      // Un punto del globo más allá del borde de su tabla: lo de debajo del
      // puntero es su rótulo, que es quien pinta el globo.
      return { asoma: Math.round(derecha - marco.right), suyo: derecha > marco.right + 2 && document.elementFromPoint(derecha - 2, arriba + parseFloat(s.height) / 2) === e };
    });
    ok(g.visto && g.sobraIzq >= 0 && g.sobraDer >= 0 && Math.abs(g.corrido) < 0.5 && fuera.asoma > 0 && fuera.suyo,
       `a 380 px, con la letra muy grande y la celda sin su rótulo, el globo del candado propio, en Permisos, asoma ${fuera.asoma} px de su tabla, que no lo recorta, y va centrado y entero: ${decir(g)}`);
    await page.close();
  }

  // Y el que sale sin ningún evento: en el teléfono, tocar la chapa del día
  // abre la hoja con el foco en «−7», sin anillo; una tecla lo hace visible al
  // teclado y saca su globo, que centrado asomaría 38 px por la izquierda.
  const page = await ir('Participante', 'Votación', null, { viewport: { width: 390, height: 800 }, tactil: true, etiqueta: '«−7» tras una tecla' });
  const M7 = '[data-mover="-7"]';
  await page.locator('[data-desplegar-dia]').tap();
  const sinAnillo = await hasta(page, (sel) => document.activeElement === document.querySelector(sel) && !document.activeElement.matches(':focus-visible'), M7);
  await page.keyboard.press('ArrowRight'); await visible(page, M7);
  const g = await page.locator(M7).evaluate(GLOBO);
  ok(sinAnillo && g.visto && g.enfocado && g.sobraIzq >= 0 && g.sobraDer >= 0 && g.cubre && g.corrido > 0.5,
     `y en el teléfono, el de «−7», que sale con una tecla cuando el foco lo puso un toque al abrir la hoja del día, se corre hacia dentro: ${decir(g)}`);
  await page.close();

  // Y el globo que no cabe con todo su aire entre los bordes de la ventana: en
  // la cola de cotejo, a 320 px, el de «Esperando a que active su cuenta» cabe
  // justo con la letra muy grande y el texto espaciado de WCAG 1.4.12; con la
  // letra del navegador a 28 px no cabría en un renglón. Se queda con el aire
  // que quepa, o se parte, sin salirse por arriba; donde cabe, va entero.
  const enRenglones = (n) => `${n} ${n === 1 ? 'renglón' : 'renglones'}`;
  for (const [como, partido] of [['la letra muy grande y el texto espaciado', false], ['la letra del navegador a 28 px', true]]) {
    const pagina = await nuevaSesion({ viewport: { width: 320, height: 640 }, etiqueta: `«Esperando» con ${como}` });
    if (partido) await letraDelNavegador(pagina, 28);
    await entrar(pagina, 'Anfitrión', 'Verificación');
    await pagina.goto(URL + '/#/verificacion');
    await letraDeLaCasa(pagina, partido ? 'normal' : 'muy-grande');
    if (!partido) await pagina.addStyleTag({ content: ESPACIADO });
    const espera = pagina.locator(EN_ESPERA).first();
    const sacar = async () => {
      await espera.scrollIntoViewIfNeeded(); await espera.hover(); await visible(pagina, EN_ESPERA);
      return espera.evaluate(GLOBO);
    };
    const g = await sacar();
    ok(g.visto && g.sobraIzq >= 0 && g.sobraDer >= 0 && g.cubre && g.renglones === (partido ? 2 : 1) && g.sobraArriba >= 0,
       `con ${como}, a 320 px, el globo de «Esperando» cabe en la ventana${partido ? ', partido en dos renglones' : ', en un renglón'}: ${decir(g)}, en ${enRenglones(g.renglones)} y con ${Math.round(g.sobraArriba)} px arriba`);
    if (partido) {
      await pagina.mouse.move(2, 300); await pagina.setViewportSize({ width: 768, height: 640 }); await asentado(pagina, 300);
      const ancho = await sacar();
      ok(ancho.visto && ancho.sobraIzq >= 0 && ancho.sobraDer >= 0 && ancho.renglones === 1,
         `  y a 768 px, donde cabe, vuelve entero: ${decir(ancho)}, en ${enRenglones(ancho.renglones)}`);
    }
    await pagina.close();
  }
}

console.log('\n— Un nombre largo parte en su celda, y uno corto no: el censo y el registro no se esconden de lado —');
{
  // Un nombre y un vínculo largos van de una pieza hasta su tope: sin partir
  // esconderían columnas, y partidos sin más dejarían el «Tú» bajo el nombre. El
  // largo va en la fila propia, que lleva la marca, y en la primera. Se cambia
  // el texto: lo que se mide es la caja.
  const LARGO = 'María de los Ángeles Fernández-Villaverde de la Concepción';
  const page = await ir('Participante', 'Clasificación', '/#/auditoria#participantes', { viewport: { width: 768, height: 900 }, etiqueta: 'nombres largos' });
  const { partidos, tuDebajo } = await page.evaluate(() => {
    const renglones = (el) => {
      const r = document.createRange(); r.selectNodeContents(el);
      const fondos = [...r.getClientRects()].filter((q) => q.width).map((q) => q.bottom);
      return Math.max(...fondos) - Math.min(...fondos) > 2;
    };
    const filas = [...document.querySelectorAll('.tabla-en-fichas tbody tr')];
    // La chapa, y no su elemento, que empieza por el espacio que la aparta: si
    // ella baja, el espacio se queda arriba, junto al nombre.
    const marca = document.querySelector('tbody app-marca-propia [data-chapa]');
    const suyo = marca.closest('td').querySelector('app-marcado').getBoundingClientRect();
    return {
      partidos: filas.flatMap((tr) => [...tr.querySelectorAll('td')].slice(1, 3).map((td) => td.querySelector('app-marcado')).filter(Boolean))
        .filter(renglones).map((m) => m.textContent.trim()),
      tuDebajo: marca.getBoundingClientRect().top >= suyo.bottom - 2
    };
  });
  ok(partidos.length === 0 && !tuDebajo,
     `a 768 px, ningún nombre ni vínculo de la DEMO parte en el censo, y el «Tú» va junto al nombre${partidos.length ? ': parten ' + partidos.join(', ') : ''}${tuDebajo ? '; el «Tú», debajo' : ''}`);

  const medir = async (titulo, celdas) => {
    for (const ancho of [390, 768, 834, 1024, 1280]) {
      await alAncho(page, ancho, 900);
      const d = await page.evaluate((cuales) => {
        const marco = document.querySelector('.tabla-en-fichas');
        const tds = [...marco.querySelectorAll('tbody td')].filter((td) => cuales.includes(td.cellIndex) && td.querySelector('[data-largo]'));
        return { fila: getComputedStyle(marco.querySelector('tbody tr')).display === 'table-row',
                 esconde: marco.scrollWidth - marco.clientWidth,
                 cortadas: tds.filter((td) => td.scrollWidth > td.clientWidth + 1).length };
      }, celdas);
      ok(d.fila === (ancho > 390) && d.esconde <= 1 && d.cortadas === 0,
         `a ${ancho} px, ${ancho > 390 ? 'en fila' : 'en fichas'}, ${titulo} no esconde nada de lado (${d.esconde} px) y va entero${d.cortadas ? ` (${d.cortadas} celdas cortadas)` : ''}`);
    }
  };
  const alargar = (indice, textos) => page.evaluate(([i, [nombre, vinculo]]) => {
    const propia = document.querySelector('tbody app-marca-propia').closest('tr');
    for (const tr of new Set([document.querySelector('tbody tr'), propia])) {
      const m = tr.querySelectorAll('td')[i].querySelector('app-marcado');
      m.textContent = nombre; m.dataset.largo = '';
    }
    if (vinculo) {
      const m = document.querySelector('tbody tr').querySelectorAll('td')[i + 1].querySelector('app-marcado');
      m.textContent = vinculo; m.dataset.largo = '';
    }
  }, [indice, textos]);
  await alargar(1, [LARGO, 'Comisión de Fiestas Patronales y Actividades Culturales del Barrio']);
  await medir('el censo, con el nombre propio y el vínculo largos,', [1, 2]);

  await page.setViewportSize({ width: 768, height: 900 });
  await irA(page, 'administracion');
  await alargar(3, [LARGO]);
  await medir('el registro, con el actor largo, el propio también,', [3]);
  await page.close();
}

console.log('\n— Las cabeceras de la fecha y la hora, con su huso y en un renglón —');
{
  // En el registro, «Fecha (UTC)» no se parte en dos: la acción, larga, no se
  // queda con el sitio de la cabecera. Se cuentan los renglones del texto, no
  // el alto de la celda. Y en papel, en el ancho de un A4 (718 px), igual.
  const page = await enPuenteVerde();
  for (const ancho of [768, 1024, 1280, 'papel']) {
    const papel = ancho === 'papel';
    await page.setViewportSize({ width: papel ? 718 : ancho, height: 900 });
    for (const pestana of ['comparaciones', 'administracion']) {
      await irA(page, pestana);
      if (papel) { await page.emulateMedia({ media: 'print' }); await asentado(page, 200); }
      const cabeceras = await page.locator('thead th').evaluateAll(ths => ths
        .filter(th => th.textContent.includes('(UTC)'))
        .map(th => {
          const r = document.createRange(); r.selectNodeContents(th);
          const tops = [...r.getClientRects()].filter(x => x.width > 0).map(x => Math.round(x.top));
          return { rotulo: th.textContent.trim(), renglones: new Set(tops).size };
        }));
      if (papel) await page.emulateMedia({ media: 'screen' });
      ok(cabeceras.length === 2, `#${pestana} ${papel ? 'en papel, a lo ancho de un A4' : `a ${ancho} px`}: la fecha y la hora llevan su huso (${cabeceras.length} cabeceras)`);
      for (const c of cabeceras) ok(c.renglones === 1, `  «${c.rotulo}», en un renglón (${c.renglones})`);
    }
  }
  await page.close();
}

console.log('\n— Y el autor ve ese mismo número en su contribución —');
{
  // La tercera vista del identificador: la ficha del autor, en otro
  // componente. Si se desviara, buscaría su contribución por un número ajeno.
  const page = await ir('Participante', 'Clasificación', '/#/publicar');
  const ficha = page.locator('span[data-pista="Número público"]');
  ok(await ficha.count() === 1, 'el autor ve la ficha con el identificador de su contribución');
  // Sin el «Número público:» que solo se oye.
  const numero = await ficha.first().evaluate(e => {
    const copia = e.cloneNode(true);
    copia.querySelector('.sr-only')?.remove();
    return copia.textContent.trim();
  });

  // Se compara con el servicio, que dice cuál es la contribución de la cuenta.
  const registro = await svc(page, (s) => {
    const yo = s.miNombre();
    const mia = s._contribucionesNumeradas().find(p => p.firmante === yo);
    return { yo, id: mia ? mia.id : null, csv: s.sellado('contribuciones').csv };
  });
  ok(registro.id !== null, `${registro.yo} firma una contribución en este comicio`);
  ok(numero === String(registro.id),
     `y la ficha enseña su número del registro público: ${numero}`);

  // Está en el documento sellado, el que la huella acredita.
  const fila = leerCSV(registro.csv || '').slice(1).find(f => f[0] === numero);
  ok(!!fila, `y el documento sellado tiene esa fila: ${(fila ?? []).join(',').slice(0, 60)}…`);

  console.log('\n— En papel: en claro, sin botones, con los números en su ficha y los documentos enteros —');
  await irA(page, 'referentes');
  await page.evaluate(() => document.documentElement.classList.add('dark'));
  await aPapel(page);
  const d = await page.evaluate(() => {
    const visible = (e) => !!e?.checkVisibility();
    // Todas las celdas de la primera fila: puesto, contribución y firma tienen
    // cada una su forma, y la regla de impresión ha de alcanzarlas todas.
    const fichas = [...document.querySelectorAll('app-tabla-referentes tbody tr:first-child [data-ficha]')];
    return {
      oscuro: document.documentElement.classList.contains('dark'),
      cabecera: visible(document.querySelector('app-barra-aplicacion header')),
      descargar: visible(document.querySelector('app-huella [data-no-imprimir]')),
      huella: visible(document.querySelector('app-huella [data-huella]')),
      casa: document.querySelector('[data-casa-tras-la-miga]')?.getBoundingClientRect().width > 1,
      miga: document.querySelector('main [data-miga]').textContent.trim(),
      pie: [...document.querySelectorAll('app-pie footer')].some(visible),
      color: fichas.map(f => `${f.dataset.ficha} ${getComputedStyle(f).printColorAdjust}`)
    };
  });
  ok(!d.oscuro, 'al imprimir se quita el tema oscuro: no sale texto claro sobre la hoja blanca');
  ok(!d.cabecera && !d.pie && !d.descargar, 'ni la barra de arriba, ni el pie, ni «Descargar .csv» salen en papel');
  ok(d.huella, 'y la huella sí, que es lo que se imprime para comparar');
  ok(d.casa && d.miga === 'Transparencia · Prioridades del barrio · Asociación Vecinal Puente Verde',
     `y la hoja, sin la barra, dice de qué comicio y de qué casa es: «${d.miga}»${d.casa ? '' : ', pero la casa no se ve'}`);
  ok(d.color.length === 3 && d.color.every(c => c.endsWith(' exact')),
     `las fichas de puesto, contribución y firma conservan su color (${d.color.join(', ')})`);

  // En Comparaciones no sale el atajo a los votos de quien mira. El libro sale
  // entero: en la hoja un «Mostrar más» no trae nada.
  await aPantalla(page);
  await irA(page, 'comparaciones');
  const total = await comp(page, (c) => c.comparacionesFiltradas().length, 'app-comparaciones');
  const filas = () => page.locator('app-tabla-comparaciones tbody tr').count();
  const enPantalla = await filas();
  await aPapel(page);
  // Sin esperar: el navegador compone las hojas en cuanto vuelve `beforeprint`.
  const enPapel = await filas();
  const c = await page.evaluate(() => {
    const propios = document.querySelector('[data-ver-mis-votos]');
    return { hay: !!propios, propios: !!propios?.checkVisibility(),
      botones: [...document.querySelectorAll('app-comparaciones button')].filter(e => e.checkVisibility()).map(e => e.textContent.trim()).filter(t => !/^\d+$/.test(t)) };
  });
  ok(c.hay && !c.propios, 'y en Comparaciones no sale el atajo a los votos propios');
  ok(total > 100 && enPantalla < total && enPapel === total,
     `el libro sale entero en papel: ${enPapel} de ${total} filas, y en pantalla iba por tramos (${enPantalla})`);
  ok(c.botones.length === 0, `y ningún botón sale en la hoja${c.botones.length ? ': ' + c.botones.join(', ') : ''}`);
  await aPantalla(page);
  ok(await hasta(page, (n) => document.querySelectorAll('app-tabla-comparaciones tbody tr').length === n, enPantalla),
     `y al acabar de imprimir, la pantalla vuelve a su tramo (${enPantalla})`);

  // Lo buscado se dice en papel, donde el campo no sale: si no, la tabla acotada
  // se leería como el registro entero. Se escribe en pantalla.
  await irA(page, 'administracion');
  await page.locator('#buscar-actas').fill('Bravo'); await asentado(page);
  await page.emulateMedia({ media: 'print' });
  const a = await page.evaluate(() => {
    const buscador = document.querySelector('app-buscador');
    return { campo: buscador.querySelector('input').checkVisibility(),
      dicho: [...buscador.querySelectorAll('p')].filter(e => e.checkVisibility()).map(e => e.textContent.trim()).join(' ') };
  });
  ok(!a.campo && /Búsqueda: «Bravo»\..*Responden \d+ de \d+ actas/.test(a.dicho),
     `y lo buscado se dice en vez del campo: «${a.dicho}»`);

  // Una página que se lee sale con título y entradilla aunque vayan en un
  // <header>; sin la vuelta al manifiesto ni los botones del ejemplo.
  await page.goto(URL + '/#/metodologia'); await quieto(page);
  const m = await page.evaluate(() => ({
    titulo: document.querySelector('app-metodologia header h1').checkVisibility(),
    vuelta: !!document.querySelector('app-metodologia a[href*="manifiesto"]')?.checkVisibility(),
    botones: [...document.querySelectorAll('app-metodologia button')].filter(e => e.checkVisibility()).length,
    pegado: getComputedStyle(document.querySelector('app-metodologia h2')).breakAfter }));
  ok(m.titulo && !m.vuelta && m.botones === 0,
     'la Metodología sale con su título, sin la vuelta al manifiesto ni los botones del ejemplo');
  ok(m.pegado === 'avoid', `y ningún título se queda al pie de la hoja, separado de lo que encabeza (break-after: ${m.pegado})`);

  // El calendario del Inicio, con sus marcas: son fondos, y sin ellos las fases
  // hechas no dejan rastro.
  await page.goto(URL + '/#/panel'); await quieto(page);
  const marcas = await page.evaluate(() => getComputedStyle(document.querySelector('app-fases ol')).printColorAdjust);
  ok(marcas === 'exact', `y el calendario del comicio conserva sus marcas en papel (${marcas})`);
  await page.close();
}

console.log('\n— En papel, el registro sale entero, no su tramo de sesenta —');
{
  // El registro va por tramos, como el libro, y su tramo pasa por el mismo
  // tope de la impresión. Se cuenta donde tiene más de un tramo: en la Asamblea
  // general, en Votación.
  const page = await ir('Participante', 'Votación', '/#/auditoria#administracion', { etiqueta: 'registro en papel' });
  const total = await comp(page, (c) => c.actasFiltradas().length, 'app-administracion');
  const filas = () => page.locator('app-administracion tbody tr[data-acta]').count();
  const enPantalla = await filas();
  await aPapel(page);
  // Sin esperar, como el navegador al componer las hojas.
  const enPapel = await filas();
  ok(total > 60 && enPantalla === 60 && enPapel === total,
     `el registro sale entero en papel: ${enPapel} de ${total} actas, y en pantalla iba por tramos (${enPantalla})`);
  await aPantalla(page);
  ok(await hasta(page, (n) => document.querySelectorAll('app-administracion tbody tr[data-acta]').length === n, enPantalla),
     `y al acabar de imprimir, la pantalla vuelve a su tramo (${enPantalla})`);
  await page.close();
}

// En papel, las tablas van apretadas como las del manual: medio rem arriba y
// abajo, uno entre columnas y los extremos a ras del texto, y ninguna columna
// guarda sitio para un globo, que en papel no hay. Con el relleno de la
// pantalla, el registro de la casa se iría a doce hojas, con la acción en una
// columna de 200 px, el libro de Comparaciones a dieciséis y el censo a tres.
// El registro lleva además, tras sus actas, sus dos sellos y cómo se
// encadena: una hoja más. Se cuentan las hojas del PDF que compone Chromium, en
// A4 con sus márgenes.
console.log('\n— En papel, los libros, apretados como las tablas del manual —');
{
  const page = await ir('Anfitrión', 'Clasificación', null, { viewport: { width: 718, height: 1000 }, etiqueta: 'libros en papel' });
  // Lo que cada tabla ha de tener, para que las aserciones del papel no se
  // salten en silencio: el registro, su columna de la acción y sus actores, que
  // en pantalla se pulsan; el censo, el «sí» que lleva a la contribución. El
  // libro no lleva enlaces.
  for (const [pestana, nombre, tope, conAccion, conEnlaces] of [['administracion', 'el registro', 8, true, true],
    ['comparaciones', 'el libro de Comparaciones', 12, false, false], ['participantes', 'el censo', 2, false, true]]) {
    await irA(page, pestana);
    await aPapel(page);
    const t = await page.evaluate(() => {
      // La tabla del documento: la de más filas que sale.
      const tabla = [...document.querySelectorAll('main table')].filter((x) => x.checkVisibility()).sort((x, y) => y.rows.length - x.rows.length)[0];
      const px = parseFloat;
      const celdas = [...tabla.rows].flatMap((tr) => [...tr.cells].map((c, i) => ({ c, ultima: i === tr.cells.length - 1 }))).filter(({ c }) => c.colSpan === 1);
      const malas = celdas.filter(({ c, ultima }) => {
        const s = getComputedStyle(c);
        return px(s.paddingTop) !== 8 || px(s.paddingBottom) !== 8 || px(s.paddingLeft) !== 0 || px(s.paddingRight) !== (ultima ? 0 : 16);
      });
      const relleno = (c) => (({ paddingTop: a, paddingRight: d, paddingBottom: z, paddingLeft: i }) => `${a} ${d} ${z} ${i}`)(getComputedStyle(c));
      const ancho = tabla.getBoundingClientRect().width;
      const accion = [...tabla.tHead.rows[0].cells].find((th) => th.firstChild?.textContent.trim() === 'Acción');
      // Lo que en pantalla se pulsa (el actor que acota el registro, el «sí» que
      // lleva a la contribución): en papel, un nombre y una palabra.
      const enlaces = [...tabla.querySelectorAll('a, .enlace')].filter((x) => x.checkVisibility());
      return { filas: tabla.rows.length, celdas: celdas.length, malas: malas.length, mala: malas[0] && `«${malas[0].c.textContent.trim().slice(0, 20)}»: ${relleno(malas[0].c)}`,
               reserva: getComputedStyle(tabla.tHead.rows[0].cells[0]).minWidth,
               accion: accion ? Math.round(accion.getBoundingClientRect().width / ancho * 100) : null,
               enlaces: enlaces.length, subrayados: enlaces.filter((x) => getComputedStyle(x).textDecorationLine !== 'none').length };
    });
    // Las hojas, tal como el navegador las compone para imprimir.
    const pdf = await page.pdf({ format: 'A4', margin: { top: '0.4in', right: '0.4in', bottom: '0.4in', left: '0.4in' } });
    const hojas = (pdf.toString('latin1').match(/\/Type\s*\/Page(?!s)/g) ?? []).length;
    await aPantalla(page);
    ok(t.celdas > 50 && t.malas === 0 && ['auto', '0px'].includes(t.reserva),
       `${nombre}, en papel: sus ${t.celdas} celdas llevan medio rem arriba y abajo, uno entre columnas y nada en los extremos, y la primera columna no guarda sitio para un globo (${t.reserva})`
       + (t.malas ? ` — ${t.malas} con otro relleno, como ${t.mala}` : ''));
    if (conAccion) ok(t.accion !== null && t.accion >= 40, `  y la acción, lo largo del registro, se lleva el ${t.accion ?? '(no la encuentro)'} % del ancho`);
    if (conEnlaces) ok(t.enlaces > 0 && t.subrayados === 0, `  y lo que en pantalla se pulsa (${t.enlaces}) sale sin subrayar: ${t.subrayados ? `${t.subrayados} subrayados` : 'ninguno subrayado'}`);
    ok(hojas > 0 && hojas <= tope, `  ${nombre} de la casa, con sus ${t.filas - 1} filas, sale en ${hojas} ${hojas === 1 ? 'hoja' : 'hojas'} de A4 (${tope} como mucho)`);
  }
  await page.close();
}

console.log('\n— En papel, la hoja acaba con lo último que se ve —');
{
  // El aire de debajo es de la pantalla: en papel, si lo último cae al final
  // de una hoja, abriría otra en blanco. Al ancho de un A4 con sus márgenes, se
  // mide de lo último que se ve (un renglón, un filete o un dibujo) al final.
  const casos = [
    ['Participante', 'Votación', ['/#/panel', '/#/mi-perfil']],
    ['Participante', 'Clasificación', ['/#/auditoria#participantes']],
    ['Anfitrión', 'Registro', ['/#/espacio']],
    [null, null, ['/#/metodologia', '/#/manifiesto']]
  ];
  for (const [rol, fase, rutas] of casos) {
    const page = await nuevaSesion({ viewport: { width: 718, height: 1000 }, etiqueta: 'hoja en blanco' });
    if (rol) await entrar(page, rol, fase);
    for (const ruta of rutas) {
      await page.goto(URL + ruta); await quieto(page);
      await page.emulateMedia({ media: 'print' });
      // En el mismo paso que `beforeprint`, como cuando el navegador compone
      // las hojas.
      const aire = await page.evaluate(() => {
        window.dispatchEvent(new Event('beforeprint'));
        let ultimo = 0;
        const textos = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (let t = textos.nextNode(); t; t = textos.nextNode()) {
          if (!t.data.trim() || t.parentElement.closest('.sr-only')) continue;
          const r = document.createRange(); r.selectNodeContents(t);
          for (const x of r.getClientRects()) if (x.width > 0) ultimo = Math.max(ultimo, x.bottom + scrollY);
        }
        for (const e of document.body.querySelectorAll('*')) {
          const s = getComputedStyle(e), r = e.getBoundingClientRect();
          if (!r.width || !r.height || s.visibility === 'hidden') continue;
          const filete = parseFloat(s.borderBottomWidth) > 0 && s.borderBottomStyle !== 'none';
          if (filete || e instanceof SVGSVGElement || e instanceof HTMLImageElement) ultimo = Math.max(ultimo, r.bottom + scrollY);
        }
        return Math.round(document.documentElement.scrollHeight - ultimo);
      });
      ok(aire <= 24, `${rol ? `${rol} (${fase})` : 'Sin sesión'}, ${ruta.slice(3)}: acaba con lo último que se ve (${aire} px debajo), sin aire que abra otra hoja en blanco`);
      await aPantalla(page);
    }
    await page.close();
  }
}

console.log('\n— En papel, la portada sale en la tinta de la hoja y sin frases partidas —');
{
  // El cierre de la portada va en la tinta en los dos temas (una banda con su
  // propio `.dark`), y el navegador no imprime fondos: sus letras, claras para
  // ir sobre la tinta, saldrían en gris sobre el blanco de la hoja.
  const page = await nuevaSesion({ viewport: { width: 718, height: 1000 }, etiqueta: 'cierre en papel' });
  await page.goto(URL + '/#/'); await quieto(page);
  // Cada letra, fundida sobre el blanco de la hoja, frente a él.
  const razones = () => page.evaluate(conColores(({ rgba, sobre, razon }) => {
    const hoja = [255, 255, 255, 1];
    return [...document.querySelectorAll('[data-cierre] :is(h2, p, .epigrafe)')].filter((e) => e.checkVisibility())
      .map((e) => ({ texto: e.textContent.trim().slice(0, 24), razon: +razon(sobre(rgba(getComputedStyle(e).color), hoja), hoja).toFixed(2) }));
  }));
  await aPapel(page);
  const papel = await razones();
  const cortos = papel.filter((x) => x.razon < 4.5);
  ok(papel.length >= 3 && cortos.length === 0,
     `en papel, los ${papel.length} textos del cierre se leen sobre el blanco de la hoja${cortos.length ? ': no llegan a 4,5:1 ' + cortos.map((x) => `«${x.texto}» (${x.razon}:1)`).join(', ') : ''}`);
  // Y ninguna frase en letra de título se parte entre dos hojas.
  const partibles = await page.evaluate(() => [...document.querySelectorAll('main [class*="text-titulo"]')]
    .filter((e) => e.checkVisibility() && getComputedStyle(e).breakInside !== 'avoid').map((e) => e.textContent.trim().slice(0, 30)));
  ok(partibles.length === 0, `y ninguna frase en letra de título puede partirse entre dos hojas${partibles.length ? ': ' + partibles.join(' | ') : ''}`);
  await aPantalla(page); await dosFotogramas(page);
  const enTinta = await page.locator('[data-cierre]').evaluate((e) => getComputedStyle(e).color);
  const claro = await page.locator('[data-cierre] h2').evaluate(conColores(({ rgba }, e) => {
    const [r, g, bl] = rgba(getComputedStyle(e).color); return (r + g + bl) / 3 > 200;
  }));
  ok(claro, `y en la pantalla, el cierre sigue en la tinta, con su letra clara (${enTinta})`);
  await page.close();
}

// Chromium no pasa entero un párrafo que no llega para dos renglones a cada
// lado del corte. Las hojas se emulan con columnas del alto de una A4 en
// <main>, que Chromium corta como el papel, bajando el texto poco a poco para
// que el corte caiga en cada renglón. Ningún párrafo ni elemento de lista
// queda partido, y tras cada título lo primero que se lee va en su misma hoja.
// Y lo que cierra (la cita del manifiesto, la última fila de una tabla, el
// último elemento de una lista, la frase que cierra el olvido en el perfil de
// un rol de confianza) no pasa solo a otra hoja. Primero, sin las reglas, para
// ver que la emulación caza lo que vigila.
console.log('\n— En papel, ningún párrafo se parte entre dos hojas, ni un título acaba una, ni lo que cierra queda solo —');
{
  // `solos` recoge lo que cierra (`cierran`) y alguna hoja deja sin lo que
  // tiene delante. El texto baja desde lo alto de la página o, con `desde`,
  // desde ese elemento: lo de antes queda quieto, y el corte recorre lo de
  // después renglón a renglón. Si bajara de arriba, un bloque entero que salta
  // de hoja lo movería a saltos, y podría pasar de largo por donde se vigila.
  const hojas = (page, ademas = '', cierran = 'blockquote, li:last-child', desde = null) => page.evaluate(([ademas, cierran, desde]) => {
    const main = document.querySelector('main');
    const cs = getComputedStyle(main);
    const ancho = main.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const alto = 1045;   // una A4 menos los márgenes de Chromium, 0,4 pulgadas
    const enteros = [...main.querySelectorAll('p, dd, figcaption, li:not(:has(ul, ol, table))' + ademas)].filter((e) => e.checkVisibility());
    const ultimos = [...main.querySelectorAll(cierran)].filter((e) => e.checkVisibility() && e.previousElementSibling?.checkVisibility());
    const leido = (n) => n.data.trim() && n.parentElement.checkVisibility() && !n.parentElement.closest('.sr-only');
    const titulos = [...main.querySelectorAll('h1, h2, h3, h4, [class*="text-titulo"]')].filter((e) => e.checkVisibility()).map((t) => {
      const paso = document.createTreeWalker(main, NodeFilter.SHOW_TEXT); paso.currentNode = t;
      let n = paso.nextNode(); while (n && (t.contains(n) || !leido(n))) n = paso.nextNode();
      return [t, n];
    }).filter(([, n]) => n);
    const relleno = document.createElement('div');
    const ancla = desde && main.querySelector(desde);
    if (ancla) ancla.before(relleno); else main.prepend(relleno);
    main.style.cssText = `columns: ${ancho}px; column-gap: 0; column-fill: auto; height: ${alto}px`;
    const izq = main.getBoundingClientRect().left + main.clientLeft + parseFloat(cs.paddingLeft);
    const hoja = (x) => Math.floor((x.left - izq + 1) / ancho);
    const cajas = (e) => [...e.getClientRects()].filter((x) => x.width && x.height);
    const renglones = (e) => { const r = document.createRange(); r.selectNodeContents(e); return cajas(r); };
    const partidos = new Set(), sueltos = new Set(), alPie = new Set(), solos = new Set();
    for (let y = 0; y < alto; y += 9) {
      relleno.style.height = y + 'px';
      for (const e of ultimos) {
        const antes = cajas(e.previousElementSibling), suyas = cajas(e);
        if (antes.length && suyas.length && hoja(suyas[0]) > hoja(antes.at(-1))) solos.add(e);
      }
      for (const e of enteros) {
        if (new Set(cajas(e).map(hoja)).size < 2) continue;
        partidos.add(e);
        // Un renglón solo a un lado del corte: bordes inferiores distintos
        // por hoja.
        const porHoja = new Map();
        for (const x of renglones(e)) porHoja.set(hoja(x), (porHoja.get(hoja(x)) ?? new Set()).add(Math.round(x.bottom / 4)));
        const n = [...porHoja.keys()].sort((a, c) => a - c).map((k) => porHoja.get(k).size);
        if (n[0] === 1 || n.at(-1) === 1) sueltos.add(e);
      }
      for (const [t, n] of titulos) {
        const fin = renglones(t).at(-1), sigue = renglones(n)[0];
        if (fin && sigue && hoja(sigue) > hoja(fin)) alPie.add(t);
      }
    }
    relleno.remove(); main.style.cssText = '';
    const cita = (s) => [...s].map((e) => `«${e.textContent.trim().replace(/\s+/g, ' ').slice(0, 30)}…»`);
    return { enteros: enteros.length, titulos: titulos.length, partidos: cita(partidos), sueltos: cita(sueltos), alPie: cita(alPie),
             filas: enteros.filter((e) => e.tagName === 'TR').length, filasPartidas: cita([...partidos].filter((e) => e.tagName === 'TR')),
             ultimos: ultimos.length, solos: cita(solos), citas: ultimos.filter((e) => e.tagName === 'BLOCKQUOTE').length };
  }, [ademas, cierran, desde]);
  const sinCierre = '@media print { main :is(tbody > tr, li):last-child { break-before: auto !important; }'
    + ' [data-cierre-del-manifiesto] { break-inside: auto !important; } }';
  const sinReglas = '@media print { main :is(p, dd, figcaption, li) { break-inside: auto !important; }'
    + ' main :is(h1, h2, h3, h4, [class*="text-titulo"]) { break-after: auto !important; } }';
  for (const [ruta, de] of [['/', 'de la portada'], ['/metodologia', 'de la metodología'], ['/manifiesto', 'del manifiesto']]) {
    const page = await nuevaSesion({ viewport: { width: 718, height: 1000 }, etiqueta: 'hojas ' + ruta });
    await page.goto(URL + '/#' + ruta); await quieto(page);
    await aPapel(page);
    if (ruta === '/') {
      const sin = await page.addStyleTag({ content: sinReglas });
      const c = await hojas(page);
      await sin.evaluate((e) => e.remove());
      ok(c.sueltos.length > 0 && c.alPie.length > 0,
         `sin las reglas, la emulación encuentra en la portada párrafos con un renglón solo en una hoja (${c.sueltos.length}) y títulos al pie (${c.alPie.length})`);
    }
    const h = await hojas(page);
    ok(h.enteros > 0 && h.partidos.length === 0,
       `en papel, ninguno de los ${h.enteros} párrafos y elementos de lista ${de} se parte entre dos hojas${h.partidos.length ? ': ' + h.partidos.join(' | ') : ''}`);
    ok(h.titulos > 0 && h.alPie.length === 0,
       `  y ninguno de sus ${h.titulos} títulos acaba una hoja${h.alPie.length ? ': ' + h.alPie.join(' | ') : ''}`);
    const listas = h.ultimos - h.citas;
    const cierran = [h.citas ? 'la cita' : '', listas ? `el último elemento de ${listas === 1 ? 'su lista' : `sus ${listas} listas`}` : ''].filter(Boolean).join(' ni ');
    ok(h.solos.length === 0,
       `  ni queda solo en una hoja nada de lo que cierra (${cierran || 'no lleva listas ni cita'})${h.solos.length ? ': ' + h.solos.join(' | ') : ''}`);
    if (ruta === '/manifiesto') {
      // Sin la regla, a alguna altura la cita que lo cierra pasa sola a otra
      // hoja: la emulación lo ve. El corte se busca bajando el bloque que la
      // lleva con el párrafo que la precede (`desde`), con la regla y sin
      // ella: bajado todo desde arriba, lo de antes salta de hoja en bloques,
      // y el corte puede pasar de largo por donde se vigila. El relleno va
      // antes del bloque, no dentro: dentro lo estiraría más que una hoja, y
      // un bloque así se parte aunque la regla lo pida entero.
      const CIERRE = '[data-cierre-del-manifiesto]';
      const con = await hojas(page, '', 'blockquote, li:last-child', CIERRE);
      const sin = await page.addStyleTag({ content: sinCierre });
      const c = await hojas(page, '', 'blockquote, li:last-child', CIERRE);
      await sin.evaluate((e) => e.remove());
      ok(h.citas === 1 && con.citas === 1 && con.solos.length === 0 && c.solos.length > 0,
         `  sin la regla, la emulación deja sola la cita que lo cierra (${c.solos.join(' | ') || 'no la deja'}); con ella, baja con su párrafo${con.solos.length ? `, y no: ${con.solos.join(' | ')}` : ''}`);
    }
    await page.close();
  }
  // Ni las filas de una tabla: las de la cola de cotejo del Gestor, también
  // primero sin la regla.
  const page = await ir('Gestor', 'Verificación', '/#/verificacion', { viewport: { width: 718, height: 1000 }, etiqueta: 'hojas de la cola' });
  await aPapel(page);
  const sin = await page.addStyleTag({ content: '@media print { tr { break-inside: auto !important; } }' });
  const c = await hojas(page, ', tbody tr', 'tbody > tr:last-child');
  await sin.evaluate((e) => e.remove());
  const sinUltima = await page.addStyleTag({ content: sinCierre });
  const u = await hojas(page, ', tbody tr', 'tbody > tr:last-child');
  await sinUltima.evaluate((e) => e.remove());
  const h = await hojas(page, ', tbody tr', 'tbody > tr:last-child');
  ok(h.filas >= 5 && c.filasPartidas.length > 0 && h.filasPartidas.length === 0,
     `en la cola de cotejo, ninguna de sus ${h.filas} filas se parte entre dos hojas${h.filasPartidas.length ? ': ' + h.filasPartidas.join(' | ') : ''}; sin la regla, la emulación parte ${c.filasPartidas.length}`);
  ok(h.ultimos === 1 && h.solos.length === 0 && u.solos.length > 0,
     `  ni la última queda sola en una hoja: baja con la de antes${h.solos.length ? ' — ' + h.solos.join(' | ') : ''}; sin la regla, la emulación la deja sola (${u.solos.join(' | ') || 'no la deja'})`);
  await page.close();
  // Ni la frase que cierra el olvido en el perfil de un rol de confianza, que
  // dice por qué no se ejerce: sin la regla, pasaría sola a otra hoja. Va en un
  // bloque tras la lista; lo que la precede es la lista. Además de bajar todo
  // el perfil, se baja su sección sola (`desde`), para que el corte la
  // recorra entera: lo de antes salta de hoja en bloques.
  {
    const page = await ir('Gestor', 'Verificación', '/#/mi-perfil', { viewport: { width: 718, height: 1000 }, etiqueta: 'hojas del perfil' });
    await aPapel(page);
    const cierra = 'div:has(> [data-sin-olvido])', zona = '[data-zona-de-peligro]';
    const sin = await page.addStyleTag({ content: '@media print { [data-sin-olvido] { break-before: auto !important; } }' });
    const c = await hojas(page, '', cierra, zona);
    await sin.evaluate((e) => e.remove());
    const h = await hojas(page, '', cierra);
    const z = await hojas(page, '', cierra, zona);
    ok(h.enteros > 0 && h.partidos.length === 0 && h.titulos > 0 && h.alPie.length === 0,
       `en el perfil del Gestor, ninguno de sus ${h.enteros} párrafos y elementos de lista se parte entre dos hojas, ni ninguno de sus ${h.titulos} títulos acaba una`
       + (h.partidos.length || h.alPie.length ? ': ' + [...h.partidos, ...h.alPie].join(' | ') : ''));
    ok(h.ultimos === 1 && h.solos.length === 0 && z.solos.length === 0 && c.solos.length > 0,
       `  ni la frase que cierra el olvido queda sola en una hoja: baja con la lista${[...h.solos, ...z.solos].length ? ' — ' + [...h.solos, ...z.solos].join(' | ') : ''}; sin la regla, la emulación la deja sola (${c.solos.join(' | ') || 'no la deja'})`);
    await page.close();
  }
}

// Las chapas y el filtro puesto son fondos que llevan información: en papel
// conservan su color (`exact`), o Chromium, sin gráficos de fondo, los deja en
// el blanco de la hoja, y el filtro, con su letra blanca sobre ella.
console.log('\n— En papel, las chapas y el filtro puesto conservan su color —');
{
  const ajuste = (page, sel) => page.locator(sel).evaluateAll((es) => es.filter((e) => e.checkVisibility())
    .map((e) => ({ texto: e.textContent.replace(/\s+/g, ' ').trim(), ajuste: getComputedStyle(e).printColorAdjust })));
  const decir = (l) => l.map((x) => `«${x.texto}», ${x.ajuste}`).join('; ');
  // En la Publicación, que le deja algo que hacer: sin un acto no hay punto.
  const anfitrion = await ir('Anfitrión', 'Publicación', '/#/panel-anfitrion', { viewport: { width: 1280, height: 900 }, etiqueta: 'chapas en papel' });
  await aPapel(anfitrion);
  const chapas = await ajuste(anfitrion, 'main [data-chapa]'), punto = await ajuste(anfitrion, 'main .ahora > .epigrafe');
  ok(chapas.length >= 3 && [...chapas, ...punto].every((c) => c.ajuste === 'exact') && punto.length === 1,
     `las ${chapas.length} chapas del Inicio del Anfitrión y el punto de lo que toca hacer: ${decir([...chapas, ...punto])}`);
  await anfitrion.close();
  const direccion = await ir('Propietario', null, '/#/permisos', { viewport: { width: 1280, height: 900 }, etiqueta: 'filtro en papel' });
  await direccion.getByRole('button', { name: /^Técnicos/ }).click(); await quieto(direccion);
  await aPapel(direccion);
  const filtro = await ajuste(direccion, 'main .filtro[aria-pressed="true"]');
  ok(filtro.length === 1 && filtro[0].ajuste === 'exact', `  y en Permisos, el filtro puesto: ${decir(filtro)}`);
  await direccion.close();
}

// Y en papel, el duelo de la portada no remite a lo que no sale: ni el aparte
// del botón de entrar, que no se imprime, ni la invitación a elegir o la cuenta
// atrás, que no se siguen. La firma tapada, un fondo, sale como el de una
// ficha: sin él, «Firma:» no iría seguida de nada. Destapada, sale lo que pasó.
console.log('\n— Y en papel, el duelo de la portada no remite a lo que no sale —');
{
  const page = await nuevaSesion({ viewport: { width: 718, height: 1000 }, reloj: true, etiqueta: 'duelo en papel' });
  await page.goto(URL + '/#/'); await quieto(page);
  // Lo que se imprimiría, con la hoja de papel puesta: sin lo que solo se oye,
  // como el anuncio del reloj.
  const enPapel = async () => {
    await page.emulateMedia({ media: 'print' });
    const r = await page.evaluate(() => {
      let texto = '';
      const paso = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT);
      for (let n = paso.nextNode(); n; n = paso.nextNode())
        if (n.parentElement.checkVisibility() && !n.parentElement.closest('.sr-only')) texto += n.data;
      return {
        aparte: /lo que hagas no sale de tu navegador/.test(texto), invitacion: /Pruébalo|se destapan dentro/.test(texto),
        destapado: /El reloj ha destapado/.test(texto), repetir: /Repetir el duelo/.test(texto),
        tapadas: [...document.querySelectorAll('main [data-tapada]')].filter((e) => e.checkVisibility())
          .map((e) => getComputedStyle(e).printColorAdjust || getComputedStyle(e).webkitPrintColorAdjust)
      };
    });
    await page.emulateMedia({ media: 'screen' });
    return r;
  };
  const a = await enPapel();
  ok(!a.aparte && !a.invitacion, 'en papel, sin el botón de entrar no sale su aparte, ni la invitación a elegir'
     + (a.aparte ? ' — sale «Es una DEMO de Polivoz, con datos ficticios…»' : '') + (a.invitacion ? ' — sale «Pruébalo: elige una»' : ''));
  ok(a.tapadas.length === 2 && a.tapadas.every((v) => v === 'exact'),
     `y las dos firmas tapadas salen con su fondo, como una ficha (${a.tapadas.join(', ') || 'ninguna'})`);
  await page.locator('main [data-texto-del-voto]').first().click(); await asentado(page, 300);
  ok(!(await enPapel()).invitacion, 'ni, con el reloj en marcha, su cuenta atrás');
  await page.clock.runFor(5000); await asentado(page, 300);
  const c = await enPapel();
  ok(c.destapado && !c.repetir, `destapadas, sale lo que pasó, y no «Repetir el duelo»${c.destapado ? '' : ' — no sale lo que pasó'}`);
  await page.close();
}

// Las otras dos figuras que en la pantalla se mueven salen en el estado que
// más enseña, se hayan dejado como se hayan dejado, porque la hoja no se
// pulsa: el comicio de ejemplo, al cierre y sin sus opciones, y la fórmula,
// desplegada con su cuenta y sin su botón, como las notas plegadas de la
// aplicación. Al volver a la pantalla, todo sigue como estaba.
console.log('\n— Y en papel, el comicio de ejemplo sale al cierre, y la fórmula, desplegada —');
{
  const page = await nuevaSesion({ viewport: { width: 718, height: 1000 }, etiqueta: 'figuras en papel' });
  await page.goto(URL + '/#/'); await quieto(page);
  await page.locator('[data-ejemplo] label', { hasText: 'Al empezar' }).click();
  // El radio queda marcado en el mismo clic, y las filas y la frase las pinta
  // Angular después, en otra tarea: se espera también a la frase del momento.
  await hasta(page, () => document.querySelector('[data-ejemplo] input:checked')?.closest('label')?.textContent.trim() === 'Al empezar'
    && /^Con los primeros /.test(document.querySelector('[data-ejemplo] [data-frase-del-ejemplo]')?.textContent.trim() ?? ''));
  const figuras = () => page.evaluate(() => {
    const ejemplo = document.querySelector('[aria-labelledby="quien-te-lee"] [data-ejemplo]');
    const visto = (e) => { const c = e.cloneNode(true); c.querySelectorAll('.sr-only').forEach((x) => x.remove()); return c.textContent.replace(/\s+/g, ' ').trim(); };
    const boton = [...document.querySelectorAll('[aria-labelledby="quien-te-lee"] button')].find((b) => /Cómo se calcula/.test(b.textContent));
    return {
      filas: [...ejemplo.querySelectorAll('ol > li')].map((li) => `${visto(li.children[0])}: ${visto(li.children[2])}`),
      frase: ejemplo.querySelector('[data-frase-del-ejemplo]').textContent.replace(/\s+/g, ' ').trim(),
      opciones: [...ejemplo.querySelectorAll('label')].filter((l) => l.checkVisibility()).length,
      formula: !!document.querySelector('main [data-formula]')?.checkVisibility(), cuenta: !!document.querySelector('main [data-cuenta-del-voto]')?.checkVisibility(),
      boton: !!boton?.checkVisibility(), plegada: boton?.getAttribute('aria-expanded') === 'false'
    };
  });
  const pantalla = await figuras();
  await aPapel(page);
  const papel = await figuras();
  await aPantalla(page); await dosFotogramas(page);
  const vuelta = await figuras();
  const cierre = clasificacionDelEjemplo(votosDelEjemplo()).map((f) => `${f.numero}: ${f.duelos}`);
  ok(pantalla.opciones === 3 && pantalla.filas.join() !== cierre.join() && papel.filas.join() === cierre.join() && papel.opciones === 0
     && new RegExp(`^Con los ${VOTOS_DEL_EJEMPLO}\\s`).test(papel.frase),
     `dejado en «Al empezar», en papel el comicio de ejemplo sale al cierre, con su frase y sin las opciones: ${papel.filas.join(', ')} («${papel.frase}»)`);
  ok(pantalla.plegada && !pantalla.formula && papel.formula && papel.cuenta && !papel.boton,
     `y la fórmula, plegada en la pantalla, sale en papel desplegada, con su cuenta y sin su botón${papel.formula ? '' : ' — no sale'}${papel.boton ? ' — sale el botón' : ''}`);
  ok(JSON.stringify(vuelta) === JSON.stringify(pantalla), '  y al volver a la pantalla, las dos siguen como se dejaron');
  await page.close();
}

console.log('\n— En papel, lo que informa con su fondo sale con él: las barras que miden y la firma tapada —');
{
  // La hoja no pinta los fondos si no se le pide: una barra que mide con su
  // ancho saldría vacía, y la firma tapada, en blanco. Se buscan sin nombrarlas,
  // para que una barra nueva no se escape.
  const enPapel = async (page) => {
    await page.emulateMedia({ media: 'print' });
    const piezas = await page.evaluate(() => {
      const pinta = (e) => !!e && !/^(transparent|rgba\(.*, 0\))$/.test(getComputedStyle(e).backgroundColor);
      return [...document.querySelectorAll('main [style*="width"], main [style*="--"], main [data-tapada]')]
        .filter((e) => e.checkVisibility() && pinta(e))
        .map((e) => ({
          tapada: e.hasAttribute('data-tapada'),
          sale: [e, pinta(e.parentElement) ? e.parentElement : null]
            .every((x) => !x || getComputedStyle(x).printColorAdjust === 'exact')
        }));
    });
    await page.emulateMedia({ media: 'screen' });
    return piezas;
  };
  // Dónde, quién entra, y cuántas barras y firmas tapadas hay como poco: sin
  // ninguna, la comprobación no miraría nada.
  const lugares = [
    // Las dos del marcador del duelo y las diez del comicio de ejemplo, además
    // de los tramos del calendario; y las dos firmas, tapadas.
    ['En la portada', null, null, '/#/', { barras: 12, tapadas: 2 }],
    ['En la metodología', null, null, '/#/metodologia', { barras: 2 }],
    // La de los votos y los cuatro tramos del calendario.
    ['En el Inicio de la Votación', 'Participante', 'Votación', '/#/panel', { barras: 5, activar: true }],
    ['En la sala de votación', 'Participante', 'Votación', '/#/votar', { barras: 1, tapadas: 2, activar: true }]
  ];
  for (const [donde, rol, fase, ruta, { barras: minimo, tapadas: firmas = 0, activar }] of lugares) {
    const page = await nuevaSesion({ etiqueta: 'en papel' });
    if (rol) await entrar(page, rol, fase);
    if (activar) await activarCuenta(page);
    await page.goto(URL + ruta); await quieto(page);
    const piezas = await enPapel(page);
    const barras = piezas.filter((p) => !p.tapada), tapadas = piezas.filter((p) => p.tapada);
    const enBlanco = piezas.filter((p) => !p.sale).length;
    const cuantas = (k, una, varias) => `${k} ${k === 1 ? una : varias}`;
    ok(barras.length >= minimo && tapadas.length === firmas && enBlanco === 0,
       `${donde}, ${cuantas(barras.length, 'barra', 'barras')}${firmas ? ` y ${cuantas(tapadas.length, 'firma tapada', 'firmas tapadas')}` : ''}, `
       + `y en papel ${enBlanco ? `${cuantas(enBlanco, 'sale', 'salen')} en blanco` : piezas.length === 1 ? 'sale con su fondo' : 'salen todas con su fondo'}`);
    await page.close();
  }
}

console.log('\n— La portada lleva a la metodología en cualquier ancho, y dice dónde están las simulaciones —');
{
  // En el teléfono, la barra de la portada deja «Manifiesto» y esconde
  // «Metodología»: el argumento del algoritmo ha de llevar a ella por sí
  // mismo. Y «Las simulaciones» enlaza con el registro que las guarda: lo
  // que cualquiera puede rehacer ha de poder encontrarse. El enlace va en las
  // palabras que nombran el destino, y la frase dice que están publicadas.
  for (const ancho of [390, 1400]) {
    const page = await nuevaSesion({ viewport: { width: ancho, height: 900 }, etiqueta: `portada a ${ancho} px` });
    await page.goto(URL + '/#/'); await quieto(page);
    const d = await page.evaluate(() => {
      const argumento = document.querySelector('[aria-labelledby="quien-te-lee"]');
      return {
        metodologia: [...argumento.querySelectorAll('a[href$="/metodologia"]')].filter((a) => a.checkVisibility()).map((a) => a.textContent.trim().replace(/\s+/g, ' ')),
        simulaciones: [...argumento.querySelectorAll('a[href^="https://doi.org/"]')].filter((a) => a.checkVisibility())
          .map((a) => ({ frase: a.closest('p').textContent.replace(/\s+/g, ' '), enlace: a.textContent.replace(/\s+/g, ' ').trim(),
                         fuera: a.target === '_blank' && /\(se abre en otra pestaña\)/.test(a.textContent) }))
      };
    });
    ok(d.metodologia.length === 1,
       `a ${ancho} px, el argumento del algoritmo lleva a la metodología` + (d.metodologia.length ? ` («${d.metodologia[0]}»)` : ': no hay enlace a la vista'));
    ok(d.simulaciones.length === 1 && /^Las simulaciones\b/.test(d.simulaciones[0].enlace) && /están publicadas/.test(d.simulaciones[0].frase) && d.simulaciones[0].fuera,
       '  y «Las simulaciones» enlaza con el registro donde están publicadas, en otra pestaña y diciéndolo');
    if (ancho === 390 && d.metodologia.length) {
      await page.locator('[aria-labelledby="quien-te-lee"] a[href$="/metodologia"]').click(); await quieto(page);
      ok(page.url().endsWith('/metodologia') && await page.getByRole('heading', { level: 1, name: 'Metodología algorítmica' }).isVisible(),
         '  y el enlace abre la metodología');
    }
    await page.close();
  }
}

console.log('\n— En papel, cada tabla empieza en la hoja de su título, y nada se separa de lo que lo acompaña —');
{
  // Un elemento de componente va en línea si no dice otra cosa. Con bloques
  // dentro, al partir las hojas Chromium lo trata como un renglón y no corta
  // dentro: una tabla que no cabe entera salta a la hoja siguiente y deja la
  // primera a medias.
  //
  // Y lo que va junto no se corta (`JUNTOS`: qué es, dónde y qué corte evita).
  const JUNTOS = {
    'manual/participante': ['la raya que abre cada sección de un manual, con su título', '.manual hr', 'breakAfter'],
    'ayuda': ['cada pregunta de la ayuda, con su respuesta', ':has(> [data-respuesta])', 'breakInside'],
    'servicio': ['la fórmula del precio, con sus cifras', '[data-figura-del-precio]', 'breakInside'],
    'espacio': ['el rótulo de cada campo de la configuración, con su campo', '.rotulo-campo', 'breakAfter'],
    'permisos': ['la fila que nombra cada casa, con sus cuentas', 'tr[data-casa]', 'breakAfter']
  };
  const casos = [
    ['Participante', 'Clasificación', ['participantes', 'contribuciones', 'comparaciones', 'referentes', 'administracion'].map((d) => 'auditoria#' + d)],
    ['Participante', 'Registro', ['auditoria#participantes', 'auditoria#contribuciones', 'auditoria#comparaciones', 'auditoria#referentes', 'votar', 'publicar', 'ayuda', 'manual/participante']],
    ['Anfitrión', 'Registro', ['espacio']],
    ['Propietario', null, ['servicio', 'permisos']]
  ];
  // Los componentes que guardan algún bloque, una caja que no va en línea:
  // entre sus hijos o, si uno no genera caja (`contents`), entre los de este.
  const mirar = () => {
    const cajas = (e) => [...e.children].flatMap((k) => getComputedStyle(k).display === 'contents' ? cajas(k) : [k]);
    const bloque = (k) => !/^(inline|none|contents)/.test(getComputedStyle(k).display);
    return [...document.body.querySelectorAll('*')]
      .filter((e) => e.localName.includes('-') && e.checkVisibility() && cajas(e).some(bloque))
      .map((e) => ({ nombre: e.localName, enLinea: getComputedStyle(e).display === 'inline' }));
  };
  const enLinea = new Map(), conBloques = new Set();
  let cazados = [];
  for (const [rol, fase, rutas] of casos) {
    const page = await ir(rol, fase, null, { viewport: { width: 718, height: 1000 }, etiqueta: 'en línea' });
    // En el Registro, su alta es nueva: cuando se coteja, Transparencia le
    // enseña los ejemplos de lo que aún no se publica.
    if (rol === 'Participante' && fase === 'Registro') await cotejarLaSesion(page);
    await page.emulateMedia({ media: 'print' });
    for (const ruta of rutas) {
      await page.goto(URL + '/#/' + ruta); await quieto(page);
      for (const h of await page.evaluate(mirar)) {
        conBloques.add(h.nombre);
        if (h.enLinea && !enLinea.has(h.nombre)) enLinea.set(h.nombre, ruta);
      }
      if (!JUNTOS[ruta]) continue;
      const [que, sel, corte] = JUNTOS[ruta];
      await aPapel(page);
      const cortes = await page.evaluate(([sel, corte]) => [...document.querySelectorAll('main ' + sel)].map((e) => getComputedStyle(e)[corte]), [sel, corte]);
      ok(cortes.length > 0 && cortes.every((c) => c === 'avoid'), `${que}, no parte entre dos hojas (${cortes.length}, con el corte en ${[...new Set(cortes)].join(' y ') || 'ninguna'})`);
    }
    // Que el detector detecta: el que va en línea con un bloque dentro, también
    // tras uno que no genera caja; no el que va en bloque ni el que solo guarda
    // texto.
    if (rol === 'Propietario') {
      await page.evaluate(() => document.querySelector('main').insertAdjacentHTML('beforeend',
        '<x-en-linea><div>a</div></x-en-linea><x-tras-contents><x-sin-caja style="display: contents"><p>b</p></x-sin-caja></x-tras-contents>'
        + '<x-en-bloque style="display: block"><div>c</div></x-en-bloque><x-solo-texto>d</x-solo-texto>'));
      cazados = (await page.evaluate(mirar)).filter((h) => h.nombre.startsWith('x-') && h.enLinea).map((h) => h.nombre);
    }
    await page.close();
  }
  ok(enLinea.size === 0,
     `ninguno de los ${conBloques.size} componentes que guardan bloques va en línea`
     + (enLinea.size ? ': ' + [...enLinea].map(([n, r]) => `${n} (${r})`).join(', ') : ''));
  ok(cazados.join() === 'x-en-linea,x-tras-contents',
     `  y el detector caza el que va en línea, también tras uno que no hace caja, y deja el que va en bloque y el que solo guarda texto (${cazados.join(', ')})`);
}

console.log('\n— En papel, nada que se pulse: ninguna acción suelta, tampoco con forma de enlace —');
{
  // Una acción con forma de enlace tampoco sale en la hoja. Se reconoce por su
  // rótulo: un infinitivo con mayúscula, solo o seguido de minúscula; la que va
  // dentro de una frase se queda. Tampoco sale la barra que confirma un acto. Se
  // cuentan primero en pantalla: si no, la prueba no habría llegado a donde
  // salen.
  const ACCION = /^[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+(?:ar|er|ir)(?:lo|la|los|las|le|les|se)?(?=$|\s[a-záéíóúñ«])/;
  const DEBEN = ['Añadir a mi calendario', 'Cotejar', 'Corregir', 'Renovar', 'Quitar', 'Responder', '(la barra que confirma)',
    'Empezar a votar', 'Escribir a los Técnicos'];
  const casos = [
    ['Participante', 'Votación', ['panel', 'votar', 'publicar', 'mi-perfil', 'comunicacion', 'ayuda']],
    ['Participante', 'Clasificación', ['participantes', 'contribuciones', 'comparaciones', 'referentes', 'administracion'].map((d) => 'auditoria#' + d)],
    ['Gestor', 'Verificación', ['panel-gestor', 'verificacion', 'comunicacion']],
    ['Anfitrión', 'Verificación', ['panel-anfitrion', 'espacio', 'permisos']],
    ['Técnico', null, ['panel-tecnico', 'espacios']],
    ['Propietario', null, ['panel-propietario', 'servicio', 'permisos']],
    [null, null, ['login', 'manifiesto', 'metodologia']]
  ];
  // Lo que solo sale con algo dentro: un mensaje que responder y una excepción
  // al ámbito que quitar.
  const PREPARAR = {
    'Gestor comunicacion': async (page) => {
      await svc(page, (s) => {
        s.enCasa(s.casaActiva(), _c => ({ ..._c, correo: ((l) => [...l, { id: 'impresion', de: { miembro: 'Juan Pérez' }, para: { miembro: s.miNombre() }, grupo: 'gestores', cuerpo: 'Para la hoja', enviado: Date.now() }])(_c.correo) }));
        return null;
      });
      await asentado(page, 200);
    },
    'Anfitrión espacio': async (page) => {
      await elegirOpcion(page, 'Ámbito', 'Solo estos vínculos'); await asentado(page, 300);
      await page.getByRole('button', { name: /^Cuerda de sopranos$/ }).click(); await asentado(page, 300);
      await page.getByLabel('Persona a la que meter o sacar del ámbito').selectOption('Ismael Prat'); await asentado(page, 300);
      await page.getByRole('button', { name: 'Meter a Ismael Prat en el ámbito', exact: true }).click(); await asentado(page, 300);
    }
  };
  const acciones = (page, fuente) => page.evaluate((fuente) => {
    const accion = new RegExp(fuente);
    // Los botones y los enlaces internos, que también pueden ser actos.
    return [...document.querySelectorAll('button, a[href^="#"]')]
      .filter((e) => !e.closest('[data-ficha]') && e.checkVisibility())
      .map((e) => e.innerText.trim().replace(/\s+/g, ' ')).filter((t) => accion.test(t))
      .concat([...document.querySelectorAll('[data-confirmar]')].some((e) => e.checkVisibility()) ? ['(la barra que confirma)'] : []);
  }, fuente);
  const enPantalla = new Set(), enPapel = new Map();
  for (const [rol, fase, rutas] of casos) {
    const page = await nuevaSesion({ viewport: { width: 1280, height: 900 }, etiqueta: 'acciones en papel' });
    if (rol) await entrar(page, rol, fase);
    // Con la cuenta activada, para que la sala de votación tenga su duelo.
    if (rol === 'Participante' && fase === 'Votación') await activarCuenta(page);
    for (const ruta of rutas) {
      // Cada preparación espera lo suyo; sin ella, la quietud ya esperó la
      // pantalla.
      await page.goto(URL + '/#/' + ruta); await quieto(page);
      await PREPARAR[`${rol} ${ruta}`]?.(page);
      for (const t of await acciones(page, ACCION.source)) enPantalla.add(t);
      await aPapel(page);
      for (const t of await acciones(page, ACCION.source)) if (!enPapel.has(t)) enPapel.set(t, `${rol ?? 'sin sesión'}, ${ruta}`);
      await aPantalla(page);
    }
    await page.close();
  }
  const faltan = DEBEN.filter((t) => !enPantalla.has(t));
  ok(faltan.length === 0, `en pantalla están las ${enPantalla.size} acciones sueltas que se buscan` + (faltan.length ? `; faltan: ${faltan.join(', ')}` : ''));
  ok(enPapel.size === 0, 'y en papel no sale ninguna' + (enPapel.size ? ': ' + [...enPapel].map(([t, d]) => `«${t}» (${d})`).join(', ') : ''));
  // Que el rótulo distingue la acción del nombre, de la que va en una frase y
  // de lo que no es verbo.
  const si = ['Añadir a mi calendario', 'Cotejar', 'Descartarlo', 'Seguir una sesión guardada'];
  const no = ['Pilar Cordero', 'Óscar Peña', 'escribirlo en el campo', '¿Puedo empatar?', '1. Lo que se te pide', 'Participante', 'Censo 51'];
  ok(si.every((t) => ACCION.test(t)) && !no.some((t) => ACCION.test(t)),
     '  y el rótulo distingue la acción del nombre propio, de la que va dentro de una frase y de lo que no es verbo');
}

// Ni lo que solo sirve en la pantalla: las flechas de lo que lleva a otro
// sitio, los campos y los interruptores, los ajustes del perfil, las notas de
// la DEMO y los enlaces sueltos que solo llevan a otra pantalla. En los
// Inicios, el perfil, la portada y la ayuda; se cuentan primero en pantalla,
// para saber que la prueba llega a donde salen. Y en la lista de comicios de la
// Anfitriona, con sus tres estados, sin «Entrar»: cada fila dice qué relación
// tiene ella con ese comicio. (El cuarto, «No estás en su censo», es de quien
// no es su Anfitrión, que los ve en un selector que no sale en la hoja.)
console.log('\n— En papel, nada que solo sirva en pantalla: ni flechas, ni campos, ni ajustes, ni notas de la DEMO —');
{
  const casos = [
    [null, null, ['']],
    ['Participante', 'Registro', ['panel']],
    ['Participante', 'Votación', ['panel', 'mi-perfil', 'ayuda']],
    ['Participante', 'Clasificación', ['panel']],
    ['Gestor', 'Verificación', ['panel-gestor', 'mi-perfil']],
    ['Anfitrión', 'Votación', ['panel-anfitrion']],
    ['Técnico', null, ['panel-tecnico']],
    ['Propietario', null, ['panel-propietario']]
  ];
  // Los enlaces sueltos, en la pantalla de cada uno: en la ayuda, la
  // metodología va en la lista de lo que se lee, y sale.
  const SUELTOS = { '': /^Metodología algorítmica$/, 'panel-tecnico': /^Ver los \d+ y desplegar una casa nueva$/,
                    'panel-propietario': /^El desglose, comicio a comicio$/ };
  // La Anfitriona convoca una comisión más, sin ser de su censo: así su lista
  // lleva los tres estados.
  const PREPARAR = {
    'Anfitrión panel-anfitrion': async (page) => {
      await svc(page, (s) => {
        s.convocarComicio('Comisión de biblioteca', s.iniciosConvocables('UTC', 0, 1)[0]);
        s.declararAmbito(s.comiciosDeLaCasa().find(c => c.nombre === 'Comisión de biblioteca').id, { vinculos: ['Biblioteca'], incluidos: [], excluidos: [] });
        return null;
      });
      await asentado(page, 200);
    }
  };
  const mirar = (page, suelto) => page.evaluate((suelto) => {
    const texto = (e) => e.innerText.trim().replace(/\s+/g, ' ');
    const cuantos = (sel, si = () => true) => [...document.querySelectorAll(sel)].filter((e) => e.checkVisibility() && si(e)).length;
    return {
      'flechas': cuantos('main .flecha'),
      'campos e interruptores': cuantos('main :is(input, select, textarea, [role="switch"])'),
      'ajustes del perfil': cuantos('main :is(#en-este-dispositivo, #en-tu-cuenta)'),
      'notas de la DEMO': cuantos('.nota-demo'),
      'enlaces que solo llevan a otra pantalla': suelto ? cuantos('main a', (a) => new RegExp(suelto).test(texto(a))) : 0,
      '«Entrar» y «Leerlo»': cuantos('app-comicios-casa span', (e) => /^(Entrar|Leerlo)$/.test(texto(e))),
      // Lo que dice cada fila de la lista, la columna de la derecha.
      filas: [...document.querySelectorAll('app-comicios-casa [data-comicio]')].filter((b) => b.checkVisibility()).map((b) => texto(b.lastElementChild))
    };
  }, suelto?.source ?? null);
  const enPantalla = {}, enPapel = new Map(), lista = {};
  for (const [rol, fase, rutas] of casos) {
    const page = await nuevaSesion({ viewport: { width: 1280, height: 900 }, etiqueta: 'pantalla en papel' });
    if (rol) await entrar(page, rol, fase);
    for (const ruta of rutas) {
      await page.goto(URL + '/#/' + ruta); await quieto(page);
      await PREPARAR[`${rol} ${ruta}`]?.(page);
      const { filas, ...vistos } = await mirar(page, SUELTOS[ruta]);
      for (const [que, n] of Object.entries(vistos)) enPantalla[que] = (enPantalla[que] ?? 0) + n;
      if (filas.length) lista.pantalla = filas;
      await aPapel(page);
      const { filas: enHoja, ...impresos } = await mirar(page, SUELTOS[ruta]);
      for (const [que, n] of Object.entries(impresos)) if (n) enPapel.set(que, [...(enPapel.get(que) ?? []), `${rol ?? 'sin sesión'}, ${ruta || 'portada'}`]);
      if (enHoja.length) lista.papel = enHoja;
      await aPantalla(page);
    }
    await page.close();
  }
  const faltan = Object.entries(enPantalla).filter(([, n]) => !n).map(([que]) => que);
  ok(faltan.length === 0, `en pantalla están: ${Object.entries(enPantalla).map(([que, n]) => `${n} ${que}`).join(', ')}` + (faltan.length ? `; faltan: ${faltan.join(', ')}` : ''));
  ok(enPapel.size === 0, 'y en papel no sale nada de eso' + (enPapel.size ? ': ' + [...enPapel].map(([que, d]) => `${que} (${d.join('; ')})`).join(', ') : ''));
  const pantalla = (lista.pantalla ?? []).join(' | '), papel = [...(lista.papel ?? [])].sort().join(' | ');
  ok(/^(?=.*Eres su Anfitrión)(?=.*(^| )Entrar( |$))(?=.*Estás aquí)(?!.*Estás en su censo)(?!.*No estás en su censo)/.test(pantalla),
     `en pantalla, la lista de comicios de la Anfitriona lleva sus tres estados: ${pantalla}`);
  ok(papel === 'Eres su Anfitrión | Estás aquí | Estás en su censo',
     `  y en papel cada fila dice qué es ella de él, sin «Entrar»: ${papel}`);
}

// Y los formularios. Un campo sale con lo que lleva escrito, pero una casilla
// vacía sale vacía: su texto de ejemplo se leería en la hoja como escrito. No
// salen los mandos que solo actúan: el desplegable que añade una excepción,
// con «Ninguna.» bajo su rótulo si no hay, para que no quede solo, ni «Convocar
// otro comicio» sin convocatoria abierta, cuyo título quedaría sin nada; con
// ella abierta, su borrador sí. Lo que en pantalla estrecha se pliega, como las
// reglas de la sala de publicación, sale abierto. Y en Permisos, el rol de cada
// cuenta, en letra. A 718 px, el ancho de la hoja.
console.log('\n— En papel, los formularios: sin texto de ejemplo ni mandos que solo actúan, lo plegado abierto y el rol en letra —');
{
  const vistos = (page, sel) => page.evaluate((sel) => [...document.querySelectorAll(sel)].filter((e) => e.checkVisibility()).length, sel);
  const transparente = (c) => /^rgba\(\d+, \d+, \d+, 0\)$|^transparent$/.test(c);

  // Las casillas vacías, en la sala de publicación y en el despliegue.
  const ejemplos = (page) => page.evaluate(() => [...document.querySelectorAll('main :is(input, textarea)')]
    .filter((e) => e.placeholder && !e.value && e.checkVisibility())
    .map((e) => [e.placeholder, getComputedStyle(e, '::placeholder').color]));
  const casillas = [];
  for (const [rol, fase, ruta] of [['Participante', 'Publicación', 'publicar'], ['Técnico', null, 'espacios']]) {
    const page = await ir(rol, fase, null, { viewport: { width: 718, height: 1000 }, etiqueta: 'formularios en papel' });
    if (rol === 'Participante') await activarCuenta(page);
    await page.goto(URL + '/#/' + ruta); await quieto(page);
    const antes = await ejemplos(page);
    await aPapel(page);
    casillas.push({ antes, despues: await ejemplos(page) });
    if (ruta === 'publicar') {
      // Las reglas de la sala, plegadas a este ancho tras su botón.
      const reglas = () => page.evaluate(() => {
        const v = (e) => !!e?.checkVisibility();
        const t = document.querySelector('[data-reglas-titulo]');
        return { boton: v(t?.querySelector('button')), titulo: v(t?.querySelector('span')), lista: v(document.querySelector('[data-reglas]')),
                 reglas: document.querySelectorAll('[data-reglas] > li').length };
      });
      const enPapel = await reglas();
      await aPantalla(page);
      const enPantalla = await reglas();
      ok(enPantalla.boton && !enPantalla.lista && enPapel.lista && !enPapel.boton && enPapel.titulo && enPapel.reglas >= 4,
         `las reglas de la sala de publicación, plegadas a 718 px tras su botón, salen en papel abiertas, con sus ${enPapel.reglas} reglas y su título sin botón`);
    }
    await page.close();
  }
  const conEjemplo = casillas.flatMap((c) => c.antes);
  // Solo la caja de la contribución lo lleva: los demás campos dicen lo suyo
  // en su rótulo y su nota (`compila`), y aquí se miran por si vuelven.
  ok(conEjemplo.length === 1 && casillas[0].antes.length === 1 && conEjemplo.every(([, color]) => !transparente(color)),
     `en pantalla, de las casillas vacías de la sala de publicación y del despliegue, solo la de la contribución lleva su texto de ejemplo: ${conEjemplo.map(([t]) => `«${t}»`).join(', ')}`);
  ok(casillas.every((c) => c.despues.length === c.antes.length && c.despues.every(([, color]) => transparente(color))),
     '  y en papel salen vacías, sin él' + (casillas.some((c) => c.despues.some(([, color]) => !transparente(color))) ? ': ' + casillas.flatMap((c) => c.despues.filter(([, color]) => !transparente(color)).map(([t, color]) => `«${t}» (${color})`)).join(', ') : ''));

  // La configuración del comicio, en el Registro: el ámbito se declara.
  {
    const page = await ir('Anfitrión', 'Registro', '/#/espacio', { viewport: { width: 718, height: 1000 }, etiqueta: 'configuración en papel' });
    const mirar = async () => ({ excepcion: await vistos(page, '[data-excepcion]'), ninguna: await vistos(page, '[data-sin-excepciones]'),
                                 convocar: await vistos(page, '#convocar'), nombre: await vistos(page, '#nombre-del-nuevo-comicio') });
    const pantalla = await mirar();
    await aPapel(page);
    const papel = await mirar();
    await aPantalla(page);
    ok(pantalla.excepcion === 1 && pantalla.ninguna === 0 && pantalla.convocar === 1,
       'en la configuración, en pantalla, el desplegable que añade una excepción y «Convocar otro comicio», con su botón');
    ok(papel.excepcion === 0 && papel.ninguna === 1 && papel.convocar === 0,
       '  y en papel, sin ellos: bajo «Excepciones», «Ninguna.», y ningún título sin nada debajo');
    await page.getByRole('button', { name: 'Preparar una convocatoria' }).click(); await asentado(page, 300);
    await page.locator('#nombre-del-nuevo-comicio').fill('Comisión de la hoja'); await asentado(page, 200);
    await aPapel(page);
    const borrador = await mirar();
    const escrito = await page.locator('#nombre-del-nuevo-comicio').inputValue();
    await aPantalla(page);
    ok(borrador.convocar === 1 && borrador.nombre === 1 && escrito === 'Comisión de la hoja',
       `  con la convocatoria abierta, su borrador sí sale: «${escrito}»`);
    await page.close();
  }

  // En Permisos, cada cuenta con su desplegable o su candado; en papel, el
  // rol en letra, sin caja, flecha ni candado. Y lo que se despliega aparte
  // («¿Quién nombra a quién?»), plegado, no sale: su botón no llevaría a nada.
  for (const [rol, fase] of [['Anfitrión', 'Votación'], ['Propietario', null]]) {
    const page = await ir(rol, fase, '/#/permisos', { viewport: { width: 718, height: 1000 }, etiqueta: 'permisos en papel' });
    const celdas = () => page.evaluate(() => {
      return [...document.querySelectorAll('td[data-rol]')].filter((td) => td.checkVisibility()).map((td) => {
        const mando = td.querySelector('select, .pista'), cs = getComputedStyle(mando);
        return { desplegable: mando.tagName === 'SELECT',
                 texto: mando.tagName === 'SELECT' ? mando.selectedOptions[0]?.text : [...mando.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data).join('').trim(),
                 caja: cs.borderTopStyle !== 'none' && parseFloat(cs.borderTopWidth) > 0, fondo: cs.backgroundColor, letra: `${cs.fontSize}, ${cs.textAlign}`,
                 iconos: [...td.querySelectorAll('svg')].filter((e) => e.checkVisibility()).length };
      });
    });
    const plegado = page.locator('app-desplegable', { has: page.getByRole('button', { name: '¿Quién nombra a quién?' }) });
    const pantalla = await celdas(), enPantalla = await plegado.isVisible();
    await aPapel(page);
    const papel = await celdas(), enPapel = await page.locator('app-desplegable', { hasText: '¿Quién nombra a quién?' }).isVisible();
    await aPantalla(page);
    ok(enPantalla && !enPapel, `en Permisos (${rol}), «¿Quién nombra a quién?», plegado, no sale en papel`);
    const candados = pantalla.filter((c) => !c.desplegable).length;
    ok(pantalla.length > 0 && candados > 0 && pantalla.every((c) => c.caja && !transparente(c.fondo) && c.iconos === 1),
       `en Permisos (${rol}), en pantalla, cada una de sus ${pantalla.length} cuentas lleva su desplegable (${pantalla.length - candados}) o su candado (${candados})`);
    ok(papel.length === pantalla.length && papel.every((c, i) => !c.caja && transparente(c.fondo) && c.iconos === 0 && ROLES.includes(c.texto) && c.texto === pantalla[i].texto),
       `  y en papel, su rol en letra, sin caja, flecha ni candado: ${[...new Set(papel.map((c) => c.texto))].join(', ')}`);
    ok(new Set(papel.map((c) => c.letra)).size === 1, `  y todos con la misma letra y alineados igual: ${[...new Set(papel.map((c) => c.letra))].join(' | ')}`);
    await page.close();
  }
}

// La barra de la sala de publicación no va clavada, y tampoco sale en papel:
// ni la espera de los cinco minutos con la línea de la DEMO, ni la deslizante.
// Con la sala abierta, en la Publicación: en la Votación está cerrada y sin
// barra.
console.log('\n— En papel, la sala de publicación abierta no lleva su barra, ni abierta ni sin abrir —');
{
  const page = await ir('Participante', 'Publicación', null, { viewport: { width: 1280, height: 900 }, etiqueta: 'barra en papel' });
  await activarCuenta(page);
  await page.goto(URL + '/#/publicar'); await quieto(page);
  const barra = async () => {
    const vistas = () => page.evaluate(() => [...document.querySelectorAll('app-barra-confirmar, [role="slider"]')]
      .filter((e) => e.checkVisibility()).map((e) => e.innerText.replace(/\s+/g, ' ').trim().slice(0, 60)));
    const enPantalla = await vistas();
    await aPapel(page);
    const enPapel = await vistas();
    await aPantalla(page);
    return { enPantalla, enPapel };
  };
  const sinAbrir = await barra();
  ok(sinAbrir.enPantalla.length === 1 && sinAbrir.enPapel.length === 0,
     `sin abrir, en pantalla dice «${sinAbrir.enPantalla[0] ?? 'nada'}», y en papel no sale`);
  await page.locator('#contenido-contribucion').fill('Propongo ensayar a capela una vez al mes: afina el oído del grupo entero.');
  await page.getByRole('textbox', { name: 'Tu firma' }).fill(await svc(page, (s) => s.miNombre()));
  await atrasarFirma(page);
  await page.getByRole('button', { name: 'Firmar públicamente', exact: true }).click();
  await page.locator('app-deslizador').waitFor(); await asentado(page, 300);
  const abierta = await barra();
  ok(abierta.enPantalla.length === 2 && abierta.enPapel.length === 0,
     `abierta, con su deslizante en pantalla (${abierta.enPantalla.length} piezas a la vista), tampoco sale en papel`
     + (abierta.enPapel.length ? `: ${abierta.enPapel.join(' · ')}` : ''));
  await page.close();
}

// El ejemplo plegado de cada documento cuenta, ordena y numera como el
// documento. Lo esperado sale de los datos del ejemplo (`muestra.ts`) con las
// reglas del núcleo, aquí, en Node.
console.log('\n— El ejemplo plegado cuenta, ordena y numera como el documento —');
{
  const page = await nuevaSesion({ viewport: { width: 1280, height: 900 }, etiqueta: 'ejemplo' });
  // Con la cuenta ya cotejada: Transparencia es de quien es de la casa.
  await entrar(page, 'Participante', 'Registro');
  ok(await cotejarLaSesion(page), 'quien participa en el Registro, con su cuenta cotejada y activada, abre Transparencia');
  const nombres = [];
  const abrir = async (doc) => {
    await page.goto(URL + '/#/auditoria#' + doc); await quieto(page);
    await page.locator('app-muestra summary').click(); await asentado(page, 400);
    nombres.push(await page.getByRole('table').getAttribute('aria-label'));
  };
  // El censo: quien no publicó nada y aun así votó, las dos cosas.
  const firman = firmantesDeMuestra(), votos = votosDeMuestra();
  const sinPublicar = MUESTRA_PARTICIPANTES.filter((p) => !firman.has(p.id) && (votos.get(p.id) ?? 0) > 0).length;
  const sinFirmar = MUESTRA_PARTICIPANTES.filter((p) => !firman.has(p.id)).length;
  await abrir('participantes');
  const notaCenso = (await page.locator('app-muestra p', { hasText: 'no publicaron nada' }).innerText()).replace(/\s+/g, ' ');
  ok(sinPublicar !== sinFirmar && notaCenso.includes(`De los ${MUESTRA_PARTICIPANTES.length}, ${sinPublicar} no publicaron nada y aun así votaron`),
     `la nota del censo cuenta a quien no publicó y aun así votó: ${sinPublicar}, no los ${sinFirmar} que no publicaron`);
  // Las comparaciones: el libro.
  await abrir('comparaciones');
  const libro = (await page.locator('app-muestra app-tabla-comparaciones tbody tr td:first-child').allInnerTexts()).map((t) => t.trim());
  ok(libro.slice(0, 3).join() === '1,3,5', `cada fila del libro lleva el ID de su emparejamiento, como en un libro de verdad: ${libro.slice(0, 4).join(', ')}…`);
  // La tabla va sin caja, sobre lo que tenga debajo, y su cabecera, que ha de
  // ser opaca porque se clava, toma ese mismo tono (`--lienzo`, styles.css): la
  // del ejemplo va en una caja de la superficie. Sin eso, la cabecera pintaría
  // una banda del tono de la página dentro de la caja.
  const lienzos = await page.evaluate(() => [...document.querySelectorAll('app-muestra .marco-tabla')].filter((m) => m.getClientRects().length).map((m) => {
    const transparente = (c) => /^rgba\(\d+, \d+, \d+, 0\)$/.test(c);
    let debajo = m.parentElement;
    while (debajo && transparente(getComputedStyle(debajo).backgroundColor)) debajo = debajo.parentElement;
    return { tabla: 'el libro', sinFondo: transparente(getComputedStyle(m).backgroundColor),
             cabecera: getComputedStyle(m.querySelector('thead tr')).backgroundColor, debajo: debajo ? getComputedStyle(debajo).backgroundColor : '(nada)' };
  }));
  const otroTono = lienzos.filter((l) => !l.sinFondo || l.cabecera !== l.debajo);
  ok(lienzos.length === 1 && otroTono.length === 0,
     `la tabla del ejemplo va sin caja, y su cabecera toma el tono de lo que tiene debajo: ${lienzos.map((l) => `${l.tabla}, ${l.cabecera}`).join('; ')}`
     + (otroTono.length ? ` — no: ${otroTono.map((l) => `${l.tabla} (${l.cabecera} sobre ${l.debajo})`).join('; ')}` : ''));
  await aPapel(page); await asentado(page, 400);
  const enPapel = await page.locator('app-muestra app-tabla-comparaciones tbody tr').count();
  await aPantalla(page); await asentado(page, 300);
  const enPantalla = await page.locator('app-muestra app-tabla-comparaciones tbody tr').count();
  ok(enPapel === MUESTRA_COMPARACIONES.length && enPantalla < enPapel,
     `en papel, el libro del ejemplo sale entero: ${enPapel} de ${MUESTRA_COMPARACIONES.length} filas (en pantalla, ${enPantalla})`);
  // La clasificación: el empate en el corte se desempata por número, no por
  // cadena, y el número de cada contribución se nombra.
  const ordenar = (porCadena) => recuentoDeMuestra().sort((x, y) =>
    comparaPuntuacion(x.aFavor, x.enContra, y.aFavor, y.enContra) || (porCadena ? String(x.id).localeCompare(String(y.id)) : x.id - y.id))
    .slice(0, cuartoDeMayorConsenso(recuentoDeMuestra().length)).map((r) => String(r.id));
  const esperado = ordenar(false), comoCadenas = ordenar(true);
  await abrir('referentes');
  const celdas = (await page.locator('app-muestra app-tabla-referentes tbody td[data-principal] [zvficha="contribucion"]').allTextContents())
    .map((t) => t.replace(/\s+/g, ' ').trim());
  ok(esperado.join() !== comoCadenas.join() && celdas.map((t) => t.replace(/^Contribución /, '')).join() === esperado.join(),
     `la clasificación desempata por número: la última publicada es la ${esperado.at(-1)}, no la ${comoCadenas.at(-1)} (${celdas.length} filas)`);
  ok(celdas.length > 0 && celdas.every((t) => /^Contribución \d+$/.test(t)),
     `  y el número de cada una, sin enlace, se nombra para el lector: «${celdas[0]}»`);
  // Las contribuciones: quien firma no lleva al censo, que sería el de este
  // comicio, ni el número a sus duelos, que no están en ningún libro.
  await abrir('contribuciones');
  const contribuciones = await page.locator('app-muestra app-tabla-contribuciones tbody').evaluate((t) => ({
    filas: t.querySelectorAll('tr').length, enlaces: t.querySelectorAll('a').length,
    autores: t.querySelectorAll('[zvficha="persona"]').length, numeros: t.querySelectorAll('[zvficha="contribucion"]').length }));
  ok(contribuciones.filas === MUESTRA_CONTRIBUCIONES.length && contribuciones.autores === contribuciones.filas
       && contribuciones.numeros === contribuciones.filas && contribuciones.enlaces === 0,
     `en las ${contribuciones.filas} contribuciones del ejemplo, ni quien firma lleva al censo ni el número al libro: ${contribuciones.enlaces} enlaces`);
  // Al oído, la tabla dice que es un ejemplo, y no el documento.
  ok(nombres.join() === 'Participantes de ejemplo,Comparaciones de ejemplo,Referentes de ejemplo,Contribuciones de ejemplo',
     `y cada tabla se llama como lo que es: ${nombres.join(', ')}`);
  await page.close();
}

// Los documentos de Transparencia son las cuatro tablas del comicio y, tras un
// filete, el registro de la casa: el hueco que los separa no es el de entre
// dos pestañas, y el filete se ve en él.
console.log('\n— En la fila de Transparencia, el registro de la casa va tras un filete —');
{
  for (const ancho of [1400, 390]) {
    const page = await ir('Participante', 'Votación', '/#/auditoria#participantes', { viewport: { width: ancho, height: 900 }, etiqueta: 'fila de Transparencia' });
    const fila = await page.locator('app-transparencia app-pestanas nav').evaluate((nav) => [...nav.children].map((e) => {
      const r = e.getBoundingClientRect();
      return { enlace: e.tagName === 'A', texto: e.textContent.trim(), izquierda: r.left, derecha: r.right,
               ancho: r.width, alto: r.height, fondo: getComputedStyle(e).backgroundColor };
    }));
    const enlaces = fila.filter((h) => h.enlace), filete = fila.find((h) => !h.enlace);
    const huecos = enlaces.slice(1).map((e, i) => Math.round(e.izquierda - enlaces[i].derecha));
    ok(enlaces.length === 5 && enlaces[3].texto === 'Referentes' && enlaces[4].texto === 'Registro administrativo'
         && huecos.slice(0, 3).every((h) => h === huecos[0]) && huecos[3] >= huecos[0] + 16
         && filete && Math.round(filete.ancho) === 1 && Math.round(filete.alto) === 20
         && filete.izquierda > enlaces[3].derecha && filete.derecha < enlaces[4].izquierda && !/^rgba\(\d+, \d+, \d+, 0\)$/.test(filete.fondo),
       `a ${ancho} px, «Registro administrativo» va a ${huecos[3]} px de «Referentes», con un filete de ${filete ? `${Math.round(filete.ancho)} × ${Math.round(filete.alto)}` : 'ningún'} px en medio; las demás, a ${huecos.slice(0, 3).join(', ')} px entre sí`);
    await page.close();
  }
}

console.log('\n— En papel, sin columnas que solo guardan botones, y la última sin clavar —');
{
  // Quitados los botones, «Visita» y «Enviar mensaje» saldrían vacías bajo su
  // cabecera; y la celda clavada cortaría los filetes de las filas.
  for (const [rol, fase, ruta, cabecera] of [['Técnico', null, 'espacios', 'Visita'], ['Participante', 'Votación', 'comunicacion#gestores', 'Enviar mensaje']]) {
    const page = await ir(rol, fase, '/#/' + ruta, { viewport: { width: 1280, height: 900 } });
    const leer = () => page.evaluate((cab) => ({
      cabecera: [...document.querySelectorAll('main th')].some(th => th.checkVisibility() && th.textContent.trim() === cab),
      clavadas: [...document.querySelectorAll('.accion-fija :is(th, td)')]
        .filter(c => c.checkVisibility() && getComputedStyle(c).position === 'sticky').length
    }), cabecera);
    const pantalla = await leer();
    await page.emulateMedia({ media: 'print' });
    const papel = await leer();
    ok(pantalla.cabecera && pantalla.clavadas > 0 && !papel.cabecera && papel.clavadas === 0,
       `en ${ruta}, la columna «${cabecera}» y su celda clavada están en pantalla, y en papel no (${papel.clavadas} clavadas)`);
    await page.close();
  }
}

console.log('\n— El método de cada documento, al pie y bajo su título —');
{
  // Quien lee de arriba abajo llega a él tras las filas, y desde el título de la
  // pantalla es el título siguiente: un h2, «Cómo se hace», en todos los anchos.
  // En el teléfono va plegado, con el botón dentro del título; en papel, abierto
  // y sin el botón. El párrafo de entrada del registro va también en el suyo.
  const metodo = (page) => page.evaluate(() => {
    const seccion = document.querySelector('main section[data-metodo]');
    const tabla = document.querySelector('main table');
    const h2 = seccion?.querySelector('h2');
    const boton = h2?.querySelector('button');
    const panel = seccion?.querySelector('[data-metodo-panel]');
    const tras = (e) => !!tabla && !!e && !!(tabla.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING);
    const titulos = [...document.querySelectorAll('main h2')].map((e) => e.innerText.trim());
    const entrada = [...document.querySelectorAll('main p')].find((p) => p.textContent.includes('La transparencia alcanza también'));
    return { hay: !!seccion, titulo: h2 ? h2.innerText.trim() : '', titulos, despues: tras(seccion),
      letras: panel ? panel.textContent.trim().length : 0, vista: !!panel && panel.checkVisibility(),
      boton: !!boton && boton.checkVisibility(), expandido: boton?.getAttribute('aria-expanded') ?? null,
      entrada: entrada ? tras(entrada) && seccion.contains(entrada) : null };
  });
  for (const ancho of [1400, 390]) {
    const page = await ir('Anfitrión', 'Clasificación', null, { viewport: { width: ancho, height: 900 }, etiqueta: `método ${ancho}` });
    for (const pestana of ['participantes', 'contribuciones', 'comparaciones', 'referentes', 'administracion']) {
      await irA(page, pestana);
      const m = await metodo(page);
      ok(m.hay && m.titulo === 'Cómo se hace' && m.titulos.length === 1 && m.despues && m.letras > 0,
         `#${pestana} a ${ancho} px: el método va tras la tabla, bajo «Cómo se hace», su único h2`
           + (m.hay ? '' : ': no está') + (m.despues ? '' : ': va antes de la tabla'));
      if (ancho > 390) {
        ok(m.vista && !m.boton, '  abierto y sin botón' + (m.boton ? ': lleva su botón' : ''));
      } else {
        ok(!m.vista && m.boton && m.expandido === 'false', '  plegado, con el botón dentro del título');
        await page.locator('section[data-metodo] h2 button').click(); await asentado(page, 300);
        const abierto = await metodo(page);
        ok(abierto.vista && abierto.expandido === 'true', '  que lo despliega');
        await page.locator('section[data-metodo] h2 button').click(); await asentado(page, 300);
        await page.emulateMedia({ media: 'print' });
        const papel = await metodo(page);
        await page.emulateMedia({ media: 'screen' });
        ok(papel.vista && !papel.boton, '  y en papel sale abierto y sin el botón');
      }
      if (pestana === 'administracion') ok(m.entrada === true, '  el párrafo de entrada del registro va en él, tras las actas');
    }
    await page.close();
  }
}

// El censo, igual: su número sale de barajar la lista ordenada por el código de
// cada carácter del nombre, con la semilla de su huella. Se rehace desde el
// archivo publicado, sin las piezas del servicio ni las tablas del idioma.
console.log('\n— El censo dice cómo se numera, y lo que dice se rehace —');
{
  const page = await enPuenteVerde('participantes');
  const metodo = await page.evaluate(() =>
    document.querySelector('main section[data-metodo] [data-metodo-panel]')?.textContent.replace(/\s+/g, ' ').trim() ?? '');
  const [cabecera, ...filas] = leerCSV(await csvDe(page, 'participantes'));
  ok(cabecera.join() === 'ID,Nombre y apellidos,Vínculo', `el censo publicado lleva número, nombre y vínculo (${cabecera.join(', ')})`);
  // Por el código de cada carácter: los octetos UTF-8, el orden de `sorted()`
  // o de `LC_ALL=C sort`, y no el `<` de JavaScript, que pone un emoji antes
  // que una «ﬁ».
  const porCodigo = (a, z) => Buffer.compare(Buffer.from(a[1], 'utf8'), Buffer.from(z[1], 'utf8'));
  const alfabetica = [...filas].sort(porCodigo);
  const lista = ['"ID","Nombre y apellidos","Vínculo"', ...alfabetica.map((f, i) => `"${i + 1}","${f[1].replace(/"/g, '""')}","${f[2].replace(/"/g, '""')}"`)].join('\n');
  // El barajado, con la receta del README: Fisher-Yates hacia atrás con el
  // congruencial lineal que siembra la huella.
  let azar = parseInt(huellaHex(lista).slice(0, 8), 16);
  const orden = Array.from({ length: alfabetica.length }, (_, i) => i + 1);
  for (let i = orden.length - 1; i > 0; i--) {
    azar = (azar * 1664525 + 1013904223) % 4294967296;
    const j = Math.floor(azar / 4294967296 * (i + 1));
    [orden[i], orden[j]] = [orden[j], orden[i]];
  }
  const conTilde = filas.filter((f) => /^[^A-Za-z]/.test(f[1])).map((f) => f[1]);
  ok(filas.length >= 10 && orden.every((j, i) => alfabetica[j - 1][0] === String(i + 1)),
     `el número de cada persona es su puesto en el barajado de esa lista (${filas.length} personas${conTilde.length ? ', con ' + conTilde.join(', ') + ' tras la «z»' : ''})`);
  ok(/código de cada carácter/.test(metodo) && /fuera del navegador/.test(metodo),
     '  y el método lo cuenta así, y dice que se rehace fuera del navegador');
  await page.close();
}

console.log('\n— Contribuciones dice cómo se hace —');
{
  // La lista lleva dos huellas: arriba, la del archivo, con la firma de cada
  // contribución; al pie, la de la congelación, publicada al abrirse la
  // Votación. Su método dice de qué es la segunda y que, con la semilla del
  // sorteo que publica el libro, baraja el número de cada contribución: lo
  // rehace `rehacer`, desde los archivos.
  const page = await enPuenteVerde('contribuciones');
  const d = await page.evaluate(() => {
    const p = [...document.querySelectorAll('main p.sello')].find((e) => e.textContent.includes('Huella SHA-256 de la congelación'));
    return {
      metodo: document.querySelector('main section[data-metodo] [data-metodo-panel]')?.textContent.replace(/\s+/g, ' ').trim() ?? '',
      rotulo: p?.querySelector('span')?.textContent.trim() ?? '',
      huella: p?.querySelector('app-en-grupos')?.textContent.replace(/\s+/g, '') ?? ''
    };
  });
  ok(/^[0-9a-f]{64}$/.test(d.huella) && d.huella === await svc(page, (s) => s.listaHuellaPublicada()),
     `al pie va la huella de la congelación (${d.huella.slice(0, 8) || '—'}…)`);
  ok(/hojas/.test(d.metodo) && /sal/.test(d.metodo) && /semilla del sorteo/.test(d.metodo) && /cabecera del libro/.test(d.metodo)
     && /al abrirse la Votación/.test(d.metodo),
     `  el método lo cuenta: de qué es la huella, cuándo se publicó y cómo da los números${d.metodo ? '' : ' (no hay método)'}`);
  ok(d.rotulo === 'Huella SHA-256 de la congelación:', `  y la huella se rotula como en el cartel que la publicó («${d.rotulo}»)`);
  const reglas = await page.locator('[data-reglas-de-la-lista]').innerText();
  ok(/Cada texto, con su firma/.test(reglas) && /La lista da su huella/.test(reglas),
     `  y la sala lo comprueba con el archivo que ofrece: «${reglas.replace(/\s+/g, ' ').trim()}»`);

  // Con contribuciones que empiezan por «=» o por un apóstrofo, el archivo las
  // publica desarmadas, con un apóstrofo delante, y la hoja es la de esa celda.
  // Los textos y sus hojas se escriben fuera, con el SHA-256 de Node, y el
  // comicio se congela y se cierra otra vez, como si se hubieran firmado así.
  const nombreDe = new Map(leerCSV(await csvDe(page, 'participantes')).map(f => [f[0], f[1]]));
  const suyas = await svc(page, (s) => s.comicio(s.comicioActivo()).contribuciones.slice(0, 2).map(p => [p.sal, p.firmante]));
  const textos = ['=Subir la cuota un euro al mes', "'Antes que nada, la sala de ensayo"];
  const conFormulas = await svcCon(page, (s, nuevas) => {
    s.enComicio(s.comicioActivo(), _c => ({ ..._c, congelacion: null, cierre: null,
      contribuciones: _c.contribuciones.map((p, i) => i < nuevas.length ? { ...p, ...nuevas[i] } : p) }));
    s.alDia();
    return { csv: s.sellado('contribuciones').csv, huella: s.listaHuellaPublicada() };
  }, textos.map((texto, i) => ({ texto, hoja: hojaRehecha(...suyas[i], `'${texto}`) })));
  const filas2 = leerCSV(conFormulas.csv).slice(1);
  ok(filas2.some(f => f[1] === "'=Subir la cuota un euro al mes") && filas2.some(f => f[1] === "''Antes que nada, la sala de ensayo"),
     'el archivo publica desarmadas las que empiezan por «=» o por apóstrofo');
  ok(filas2.every(f => hojaRehecha(f[3], nombreDe.get(f[2]), f[1]) === f[4]), '  y la hoja de cada una sale de la celda como va en el documento, con su apóstrofo');
  const hojas2 = filas2.map(f => f[4]).sort();
  ok(huellaHex(['"ID","Hoja"', ...hojas2.map((h, i) => `"${i + 1}","${h}"`)].join('\n')) === conFormulas.huella,
     '  y sus hojas, de menor a mayor, dan la huella de la congelación');
  await page.close();

  // Antes de publicarse, el ejemplo plegado ya dice de dónde sale el número de
  // una contribución: del barajado de la lista, como el del censo, y no del
  // orden en que se escribieron.
  const antes = await ir('Anfitrión', 'Votación', '/#/auditoria#contribuciones', { etiqueta: 'ejemplo' });
  const e = await antes.evaluate(() => ({
    rotulo: [...document.querySelectorAll('main p.sello')].find((p) => p.textContent.includes('Huella SHA-256 de la congelación'))?.querySelector('span')?.textContent.trim() ?? '',
    nota: [...document.querySelectorAll('main details p')].map((p) => p.textContent.replace(/\s+/g, ' ')).find((t) => t.includes('número del censo')) ?? ''
  }));
  ok(e.rotulo === 'Huella SHA-256 de la congelación:', `en Votación, el cartel rotula igual su huella («${e.rotulo}»)`);
  ok(/Ese número sale de barajar el censo, y el de la contribución, de barajar la lista/.test(e.nota),
     `  y el ejemplo dice que los dos números salen de un barajado («${e.nota.match(/Ese número sale[^.]*\./)?.[0] ?? e.nota.slice(0, 60)}»)`);
  await antes.close();
}

console.log('\n— Y en papel, la nota de cada sección sale abierta y sin su «Por qué» —');
{
  // La hoja no se despliega: lo plegado sale abierto en papel, porque su texto
  // sigue en la página.
  for (const [rol, fase, ruta, cuantas] of [['Anfitrión', 'Registro', '/#/espacio', 6], ['Propietario', null, '/#/servicio', 4]]) {
    for (const ancho of [1400, 390]) {
      const page = await ir(rol, fase, ruta, { viewport: { width: ancho, height: 900 }, etiqueta: `notas ${ancho}` });
      const notas = () => page.evaluate(() => [...document.querySelectorAll('main [data-nota]')].map((n) => ({
        letras: n.querySelector(':scope > [data-desplegable]').textContent.trim().length,
        vista: n.querySelector(':scope > [data-desplegable]').checkVisibility(),
        boton: n.querySelector(':scope > button').checkVisibility()
      })));
      const pantalla = await notas();
      await page.emulateMedia({ media: 'print' });
      const papel = await notas();
      await page.emulateMedia({ media: 'screen' });
      const plegadas = pantalla.filter((n) => !n.vista).length;
      ok(pantalla.length === cuantas && pantalla.every((n) => n.letras > 0) && (ancho > 390 || plegadas === cuantas),
         `${ruta} a ${ancho} px: ${pantalla.length} notas, con su texto en la página aunque vayan plegadas (${plegadas} lo van)`);
      ok(papel.length === cuantas && papel.every((n) => n.vista && !n.boton),
         `  y en papel salen las ${cuantas}, abiertas y sin «Por qué»` + (papel.every((n) => n.vista && !n.boton) ? ''
           : `: ${papel.filter((n) => !n.vista).length} no salen y ${papel.filter((n) => n.boton).length} llevan su botón`));
      await page.close();
    }
  }
}

await fin();
