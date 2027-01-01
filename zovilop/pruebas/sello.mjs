// La huella del libro de Comparaciones compromete su archivo, y el libro
// explica por qué deja de coincidir.
//
// El libro sale entero y de una vez al vencer la votación. La huella SHA-256
// del archivo acredita lo que se publicó al cierre: una fila alterada,
// suprimida o fuera de orden, o un final cortado, la cambian. La cadena de
// eslabones, con los acuses, acredita además lo que había cuando cada cual
// votó (lo comprueba `libro`).
//
// El derecho al olvido reescribe filas y la huella publicada deja de coincidir,
// como tras una manipulación. Por eso la huella del cierre se guarda y viaja
// en la cabecera del archivo, con las filas anuladas.
import { readFileSync } from 'node:fs';
import { URL, svc, svcCon, abrirNavegador, quieto, activarCuenta, hasta, leerCSV, huellaHex, hojaRehecha } from './comun.mjs';
import { limiteDe } from '../src/services/calendario.ts';
import { fechaDelDocumento } from '../src/services/nucleo.ts';

const { ok, ir, fin } = await abrirNavegador({ width: 1500, height: 1500 });

// El libro se publica en Clasificación, y solo se lee desde dentro de la casa.
const enElLibro = () => ir('Anfitrión', 'Clasificación', '/#/auditoria#comparaciones');
// Las líneas de la cabecera de un archivo, marcadas con #.
const cabeceraDe = (csv) => csv.split('\n').filter(l => l.startsWith('#'));

// Casi todo, en una sola pestaña: primero lo que solo se lee; después, lo que
// cambia un documento, que cada parte encuentra como se publicó.
const page = await enElLibro();
const publicado = await svc(page, (s) => {
  window.__publicado = [s._casas(), s._comicios()];
  return { ...s.sellado('comparaciones'), libro: s.libroComparaciones(), sello: s.selloComparaciones(), bloque: s.bloqueSorteo().m,
           casa: s.nombreDeLaCasa(), comicio: s.nombreDelComicio() };
});
const comoSePublico = async () => {
  await svc(page, (s) => { const [casas, comicios] = window.__publicado; s._casas.set(casas); s._comicios.set(comicios); });
  await quieto(page);
};

console.log('\n— La huella publicada es la del archivo que se descarga —');
{
  const { csv, huella, fichero, comicio, sello } = publicado;
  // Con la SHA-256 de Node, otra implementación: delata un fallo de la propia.
  ok(huella.length === 64 && huellaHex(csv) === huella,
     `la huella que publica la sala sale del archivo entero, recalculada aparte y comparada entera: ${huella.slice(0, 24)}…`);
  ok(sello === null, 'y no hay compromiso anterior guardado: nadie se ha borrado aún');

  // El nombre lleva el documento y su comicio: dos libros de una casa,
  // guardados en la misma carpeta, no se pisan.
  const enFichero = comicio.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  ok(fichero === `comparaciones-${enFichero}.csv`,
     `el libro de «${comicio}» se llama ${fichero}: el documento y su comicio`);
  const boton = page.getByRole('button', { name: `Descargar .csv: ${fichero}`, exact: true });
  const [descarga] = await Promise.all([page.waitForEvent('download'), boton.click()]);
  ok(descarga.suggestedFilename() === fichero, 'la descarga conserva el nombre del documento');
  ok(readFileSync(await descarga.path(), 'utf8') === csv,
     'los bytes descargados coinciden exactamente con el CSV sellado');

  // Si el navegador no deja descargarlo, se dice; y un segundo intento fallido
  // trae una alerta nueva: la misma, con el mismo texto, no se volvería a oír.
  await page.evaluate(() => { window.__crearUrl = URL.createObjectURL; URL.createObjectURL = () => { throw new Error('Sin blob'); }; });
  const fallida = page.locator('[data-descarga-fallida]');
  await boton.click(); await fallida.waitFor();
  const primera = await fallida.evaluateAll((es) => es.map((e) => { e.dataset.anterior = ''; return [e.getAttribute('role'), e.textContent.trim()]; }));
  await boton.click(); await hasta(page, () => !document.querySelector('[data-descarga-fallida][data-anterior]'));
  const segunda = await fallida.evaluateAll((es) => es.map((e) => 'anterior' in e.dataset));
  ok(primera.length === 1 && primera[0][0] === 'alert' && /No se ha podido iniciar la descarga/.test(primera[0][1])
     && segunda.length === 1 && !segunda[0],
     'sin descarga, lo dice una alerta, y un segundo intento fallido trae una nueva, que se vuelve a oír');
  await page.evaluate(() => { URL.createObjectURL = window.__crearUrl; });

  const t = (await page.locator('app-huella').first().innerText()).replace(/\s+/g, '');
  ok(t.includes(fichero) && t.includes(huella), 'el sello nombra el fichero y enseña su huella entera');
}

console.log('\n— El archivo se explica solo, sin salir del archivo —');
{
  const { csv, libro, bloque, casa, comicio } = publicado;
  const lineas = csv.split('\n');
  const cabecera = cabeceraDe(csv);
  const columnas = lineas.find(l => !l.startsWith('#'));
  const filas = lineas.filter(l => l && !l.startsWith('#')).length - 1;

  ok(cabecera.length >= 2, `el archivo abre con ${cabecera.length} líneas de cabecera marcadas con #`);
  ok(cabecera[0] === `#,"comparaciones · ${comicio} · ${casa}"`,
     `que dicen de qué archivo se trata y de dónde, aunque llegue con otro nombre: «${cabecera[0]}»`);
  ok(new RegExp(`${libro.filas} acciones ordenadas cronológicamente`).test(cabecera.join(' ')),
     `y cuántas filas trae: ${libro.filas}`);
  ok(new RegExp(`${libro.emparejamientos} emparejamientos propuestos y ${libro.votos} votos emitidos`).test(cabecera.join(' ')),
     `desglosadas en ${libro.emparejamientos} emparejamientos y ${libro.votos} votos`);
  // El desglose ha de sumar. Aquí hay dos sumandos porque nadie se ha ido; el
  // tercero lo comprueba `olvidocasa`. Cada sumando va con su sustantivo entero, o
  // contaría los «votos» de la línea de la cadencia.
  const sumandos = [...cabecera.join(' ').matchAll(/(\d+) (?:emparejamientos propuestos|votos emitidos|filas anuladas)/g)]
    .map(x => Number(x[1]));
  ok(sumandos.reduce((a, b) => a + b, 0) === libro.filas,
     `y los sumandos del desglose dan las ${libro.filas} acciones anunciadas: ${sumandos.join(' + ')}`);
  // Sin la cadencia de los pesos no se rehace el sorteo desde el archivo.
  ok(new RegExp(`pesos del sorteo se rehacen cada ${bloque} votos`).test(cabecera.join(' ')),
     `y la cadencia con la que se sortea: cada ${bloque} votos`);
  ok(/^"?ID"?,/.test(columnas) && /"Par","Sal","Hoja","Eslabón"$/.test(columnas.trim()),
     `y la primera línea de datos son los nombres de columna: ${columnas}`);
  // Y cómo se rehace la cadena, la que el acuse de cada votante compara.
  ok(/cada fila lleva una sal al azar, una hoja y un eslabón: /.test(cabecera.join(' ')),
     'y cómo se encadena cada fila con la anterior, con su sal y su hoja');
  ok(filas === libro.filas, `${filas} filas de datos, las mismas que cuenta el servicio`);
}

console.log('\n— Una fila es un acto, con su hora, y el ID es su ordinal —');
{
  const d = await svc(page, (s) => {
    const log = s.comicio(s.comicioActivo()).libro;
    const votos = log.filter(l => l.tipo === 'voto')
      .map(v => ({ voto: v, par: log.find(e => e.duelo === v.duelo && e.tipo === 'emparejamiento') }));
    return {
      ids: log.map(l => l.n),
      horas: log.map(l => l.fechada),
      tipos: log.map(l => l.tipo),
      // Cada voto va después del emparejamiento que cierra.
      votoTrasSuPar: votos.every(({ voto, par }) => par && par.fechada <= voto.fechada),
      // Tardanzas todas iguales delatarían una hora fingida.
      tardanzas: new Set(votos.map(({ voto, par }) => par ? voto.fechada - par.fechada : -1)).size
    };
  });

  ok(d.ids.every((n, i) => i === 0 || n > d.ids[i - 1]), 'los ID crecen sin repetirse: son el ordinal del libro');
  ok(d.horas.every((h, i) => i === 0 || h >= d.horas[i - 1]), 'y las horas nunca van hacia atrás');
  ok(d.tipos.every(t => t === 'emparejamiento' || t === 'voto'), 'cada fila es o un emparejamiento o un voto, y nada más');
  ok(d.votoTrasSuPar, 'ningún voto está fechado antes del emparejamiento que cierra');
  ok(d.tardanzas > 1,
     `y no todos tardaron lo mismo en decidirse: ${d.tardanzas} tardanzas distintas, no una`);
}

console.log('\n— Y la semilla se publica al concluir, con la huella que la comprometía —');
{
  // La de cada comicio, sacada al azar al nacer: la cabecera del libro la da
  // al concluir, con el acta del registro que la comprometía al nacer, citada
  // y no recalculada, y con la huella de la lista congelada, que entra en cada
  // extracción.
  const d = await svc(page, (s) => ({ huella: s.huellaSemilla(), guardada: s.comicio(s.comicioActivo()).semilla,
    congelacion: s.listaHuellaPublicada(), registro: s.sellado('administracion').csv }));
  const cabecera = cabeceraDe(publicado.csv).join(' ');
  ok(/^[0-9a-f]{64}$/.test(d.guardada) && cabecera.includes(`semilla del sorteo: ${d.guardada}`),
     `el archivo lleva la semilla del comicio, publicada con los resultados: ${d.guardada.slice(0, 16)}…`);
  // El acta que cita, en el registro administrativo publicado: su ordinal, su
  // hora y la huella que dice, la de la semilla.
  const cita = cabecera.match(/su huella SHA-256, comprometida al convocarse el comicio en el acta (\d+) del registro administrativo \((\d{2}\/\d{2}\/\d{4}) (\d{2}:\d{2}:\d{2}) UTC\): ([0-9a-f]{64})/);
  const fila = cita && d.registro.split('\n').find(l => l.startsWith(`"${cita[1]}",`));
  ok(!!cita && cita[4] === d.huella && d.huella === huellaHex(d.guardada)
     && !!fila && fila.includes(`"${cita[2]}","${cita[3]}"`) && fila.includes(`Compromete la semilla del sorteo: su huella SHA-256 es ${d.huella}`),
     `con el acta que la comprometía al nacer: la ${cita?.[1]} del registro administrativo, que dice la huella de la semilla`);
  ok(cabecera.includes(`huella de la lista congelada, que entra en cada extracción: ${d.congelacion}`),
     'y con la de la lista congelada, que entra en cada extracción');

  const t = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
  const junto = t.replace(/\s/g, '');
  ok(/el sorteo se puede rehacer/i.test(t), 'y la sala lo dice con todas las letras');
  ok(junto.includes(d.guardada) && junto.includes(d.huella), 'con la semilla a la vista, y su huella');
  ok(/ningún votante conocía la semilla mientras se votaba/i.test(t) && /quedó escrita en el registro administrativo/.test(t)
     && /La semilla publicada la da: no se escogió después/.test(t),
     'y explica que se guardó en secreto mientras se votaba, que se comprometió en el registro antes de que hubiera lista y que la publicada la da');

  // Si el servicio cambiara la semilla después de comprometerla, el acta no
  // cambia: la cabecera cita la huella de antes, y la sala dice que la
  // semilla publicada no la da.
  await svc(page, (s) => { s.enComicio(s.comicioActivo(), c => ({ ...c, semilla: 'f'.repeat(64) })); });
  const avisa = await hasta(page, () => !!document.querySelector('[data-semilla-sin-compromiso]'));
  const cambiada = await svc(page, (s) => ({ csv: s.sellado('comparaciones').csv, huella: s.huellaSemilla() }));
  ok(cambiada.huella === d.huella && cambiada.csv.includes(`semilla del sorteo: ${'f'.repeat(64)}`)
     && cambiada.csv.includes(`UTC): ${d.huella}`) && huellaHex('f'.repeat(64)) !== d.huella && avisa,
     'una semilla cambiada después no cambia el acta: la cabecera cita la huella comprometida, que la nueva no da, y la sala lo dice');
}

console.log('\n— Un cambio que nada explica, el archivo y la sala lo dicen así —');
{
  // Sin un olvido ni un nombre cambiado, la huella que ya no coincide no se
  // atribuye a nada: el último voto, invertido tras el cierre (no pesa en
  // ningún sorteo), cambia el libro, y nada de lo que consta lo explica.
  await comoSePublico();
  const d = await svc(page, (s) => {
    const id = s.comicioActivo(), libro = s.comicio(id).libro;
    const ultimo = [...libro].reverse().find(l => l.tipo === 'voto');
    const par = libro.find(l => l.n === ultimo.duelo).contendientes;
    const otra = par.find(x => x !== ultimo.gana);
    s.enComicio(id, c => ({ ...c, libro: c.libro.map(l => l === ultimo ? { ...l, gana: otra } : l) }));
    return { csv: s.sellado('comparaciones').csv, sello: !!s.selloComparaciones() };
  });
  const cabecera = cabeceraDe(d.csv).join('\n');
  ok(d.sello && cabecera.includes('y nada de lo que consta lo explica: ni filas anuladas por un derecho al olvido ni un cambio de nombre')
     && !/lo que ha cambiado desde entonces/.test(cabecera),
     'el archivo dice que su huella ya no es la publicada y que nada de lo que consta lo explica');
  ok(await hasta(page, () => !!document.querySelector('[data-huella-cambiada][data-sin-explicacion]')),
     'y la sala, en el color de lo que está mal, que el libro cambió sin explicación');
}

// Cambia otro documento sellado con su pestaña delante, y dice si la sala lo da
// por cambiado sin explicación, con esas palabras.
const tocar = async (frag, cambio, dice) => {
  await page.goto(URL + '/#/auditoria#' + frag); await quieto(page);
  await svc(page, cambio);
  return hasta(page, (t) => document.querySelector('[data-huella-cambiada][data-sin-explicacion]')?.textContent.includes(t), dice);
};
const otroVinculo = (s) => { s.enComicio(s.comicioActivo(), c => ({ ...c, congelacion: { ...c.congelacion,
  censo: c.congelacion.censo.map((f, i) => i === 0 ? { ...f, vinculo: f.vinculo + ' (cambiado)' } : f) } })); };
const otraClasificacion = (s) => { s.enComicio(s.comicioActivo(), c => ({ ...c, cierre: { ...c.cierre,
  huellas: { ...c.cierre.huellas, referentes: 'f'.repeat(64) } } })); };
const reglasDeLaLista = () => page.locator('[data-reglas-de-la-lista]').innerText();
{
  // Sin un acta del olvido desde que se publicaron, su cambio no se da por un
  // olvido.
  await comoSePublico();
  const dice = 'no anota desde entonces ningún derecho al olvido';
  const censo = await tocar('participantes', otroVinculo, dice);
  const contribuciones = await tocar('contribuciones', (s) => { s.enComicio(s.comicioActivo(), c => ({ ...c,
    contribuciones: c.contribuciones.map((p, i) => i === 0 && p.estado === 'vigente' ? { ...p, texto: p.texto + ' Y otra cosa.' } : p) })); }, dice);
  // El texto cambiado ya no da su hoja; con la hoja rehecha también, la lista
  // de hojas ya no da la huella de la congelación. Ningún olvido lo explica.
  const hojaRota = /1 texto cambiado o con otra firma/.test(await reglasDeLaLista());
  const primera = await svc(page, (s) => { const p = s.comicio(s.comicioActivo()).contribuciones[0]; return [p.sal, p.firmante, p.texto]; });
  await svcCon(page, (s, hoja) => s.enComicio(s.comicioActivo(), c => ({ ...c,
    contribuciones: c.contribuciones.map((p, i) => i === 0 ? { ...p, hoja } : p) })), hojaRehecha(...primera));
  const lista = hojaRota && await hasta(page, () => !!document.querySelector('[data-lista-cambiada][data-sin-explicacion]'))
    && /La lista no da su huella/.test(await reglasDeLaLista());
  const referentes = await tocar('referentes', otraClasificacion, dice);
  ok(censo && contribuciones && lista && referentes,
     'el censo, Contribuciones, la lista congelada y Referentes, cambiados sin ningún olvido en el registro, lo dicen así, y no lo atribuyen a uno');
  const cabecera = await page.locator('[data-veredicto]').innerText();
  ok(['Participantes', 'Contribuciones', 'Referentes'].every(d => new RegExp(`${d}, [^.]*cambió sin explicación`).test(cabecera)),
     `y la cabecera de la sala, desde cualquiera de ellos: «${cabecera}»`);
}
{
  // Un acta del olvido no basta: el olvido ha de dejar su rastro en el
  // documento. El de quien no estaba en el censo, ni firmó, ni sale en ningún
  // texto, tras el cierre y sin número, no cambia ninguno: no explica un
  // vínculo cambiado, una contribución atribuida a otro número ni otra
  // clasificación.
  await comoSePublico();
  await svc(page, (s) => { s.actaEnLaCasa({ tipo: 'olvido', numeros: {}, filas: {} }, { firma: 'Identidad olvidada', casa: s.casaActiva() }); });
  const dice = 'lo explica. El registro administrativo anota desde entonces algún derecho al olvido, pero';
  const censo = await tocar('participantes', otroVinculo, dice);
  // La primera contribución, firmada por otra persona del censo: la lista de
  // hojas es la misma, pero la suya no sale de esa firma.
  const contribuciones = await tocar('contribuciones', (s) => { s.enComicio(s.comicioActivo(), c => {
    const firmantes = c.contribuciones.map(p => p.firmante);
    const otro = s.participantes().map(u => u.nombre).find(n => !firmantes.includes(n));
    return { ...c, contribuciones: c.contribuciones.map((p, i) => i === 0 ? { ...p, firmante: otro } : p) };
  }); }, dice);
  const reglas = await reglasDeLaLista();
  const referentes = await tocar('referentes', otraClasificacion, dice);
  ok(censo && contribuciones && referentes,
     'con un olvido en el registro que no deja rastro, el censo, Contribuciones y Referentes cambiados siguen sin explicación');
  ok(/1 texto cambiado o con otra firma/.test(reglas) && !/no da su huella/.test(reglas),
     `y la contribución atribuida a otra persona, con la misma lista de hojas, la delata la suya: «${reglas.replace(/\s+/g, ' ').trim()}»`);
}
{
  // Y en el censo, cada fila tachada con el acta del olvido de su número, y
  // cada acta con un número, con su fila tachada, cambie la huella o no.
  await comoSePublico();
  await page.goto(URL + '/#/auditoria#participantes'); await quieto(page);
  const reglas = async () => [await page.locator('[data-reglas-del-censo]').innerText(), await page.locator('[data-censo-sin-cuadrar]').count()];
  const [cumple, limpio] = await reglas();
  // Un acta del olvido del número 1, cuya fila conserva su nombre.
  await svc(page, (s) => { const c = s.comicioActivo(); s.actaEnLaCasa({ tipo: 'olvido', numeros: { [c]: 1 }, filas: { [c]: s.comicio(c).libro.length } }, { firma: 'Identidad olvidada', casa: s.casaActiva() }); });
  const sinTachar = await hasta(page, () => {
    const dice = document.querySelector('[data-censo-sin-cuadrar]')?.innerText.replace(/\s+/g, ' ').trim();
    return dice === 'El censo no cuadra con el registro administrativo: El registro anota el olvido del número 1, y la fila 1 conserva un nombre.';
  });
  ok(limpio === 0 && /El censo, el del registro/.test(cumple) && sinTachar && /Las filas tachadas no cuadran con el registro/.test((await reglas())[0]),
     'el censo que no tacha la fila de un olvido anotado no cuadra con el registro, y lo dicen su regla y la frase');
}

// Lo que el sello del registro administrativo recuenta de él, y cuánto, en rojo.
const reglasDelRegistro = (page) => page.locator('[data-reglas-del-registro]').innerText();
const enRojo = (page) => page.locator('[data-reglas-del-registro] .text-peligro').count();
const cuandoDiga = async (page, dice) => await hasta(page, (t) => document.querySelector('[data-reglas-del-registro]')?.textContent.includes(t), dice)
  ? reglasDelRegistro(page) : '';
console.log('\n— Un acta de antes cambiada, la delatan los sellos del registro, y el veredicto dice cuántas reglas fallan —');
{
  // El veredicto de la sala, bajo el título: las reglas que cada documento
  // recuenta en su sello, sumadas; y, si alguna falla, cuántas, en qué
  // documento, con su enlace, lo que dice su sello y ante quién se reclama.
  await comoSePublico();
  let suma = 0;
  for (const frag of ['participantes', 'contribuciones', 'comparaciones', 'referentes', 'administracion']) {
    await page.goto(URL + '/#/auditoria#' + frag); await quieto(page);
    suma += await page.locator('app-reglas > span').count();
  }
  const veredicto = async () => (await page.locator('[data-veredicto]').innerText()).replace(/\s+/g, ' ').trim();
  const cuadran = await veredicto();
  ok(suma > 10 && cuadran === `Los cinco documentos cuadran: cumplen las ${suma} reglas que se recuentan en sus sellos.`,
     `bajo el título, el veredicto suma las ${suma} reglas que recuenta cada sello: «${cuadran}»`);
  const limpio = await reglasDelRegistro(page);
  ok(/Ninguna acta cambió/.test(limpio) && /Cadena sin romper/.test(limpio) && /Igual desde la Votación/.test(limpio)
     && /Igual desde el cierre/.test(limpio) && await enRojo(page) === 0 && await page.locator('[data-sello-del-registro]').count() === 2,
     'el registro del comicio concluido sale entero: cada hoja de su acta, la cadena sin romper y los dos sellos en ella');

  // El registro se publica al día: quien cambie un acta de antes puede rehacer
  // su hoja y la cadena entera, pero los sellos de la congelación y del cierre
  // ya no son los de ese registro. Y si le deja la hoja, para que la cadena y
  // los sellos cuadren, nada explica el cambio: así solo la cambia un olvido,
  // que la cita.
  const primera = await svc(page, (s) => {
    const { casa } = s.comicio(s.comicioActivo());
    return { casa, n: s.casa(casa).registro[0].n, hoja: s.registro()[0].hoja };
  });
  await svcCon(page, (s, p) => { s.enCasa(p.casa, c => ({ ...c,
    registro: c.registro.map(a => a.n === p.n ? { ...a, firma: a.firma + ' (cambiada)' } : a) })); }, primera);
  const rehecho = await cuandoDiga(page, 'Cambió tras');
  ok(/Ninguna acta cambió/.test(rehecho) && /Cadena sin romper/.test(rehecho)
     && /Cambió tras abrirse la Votación/.test(rehecho) && /Cambió tras cerrarse la votación/.test(rehecho),
     'un acta de antes cambiada, con la hoja y la cadena rehechas desde ella: cada hoja y cada eslabón cuadran, pero ninguno de los dos sellos');
  const roto = await veredicto();
  const enlaces = await page.locator('[data-veredicto] a').evaluateAll(as => as.map(a => a.getAttribute('href')));
  ok(roto === `Fallan 3 de las ${suma} reglas recontadas: Comparaciones, el registro que cita no es el publicado. `
     + 'Registro administrativo, cambió tras abrirse la Votación y cambió tras cerrarse la votación. '
     + 'Puedes reclamarlo ante quien dice A quién acudir, en el Centro de ayuda.'
     && enlaces.join(' ') === '#/auditoria#comparaciones #/auditoria#administracion #/ayuda#recurso',
     `y el veredicto dice cuántas fallan y en qué documento, con su enlace, y ante quién se reclama: «${roto}»`);
  await svcCon(page, (s, p) => { s.enCasa(p.casa, c => ({ ...c,
    registro: c.registro.map(a => a.n === p.n ? { ...a, hoja: p.hoja } : a) })); }, primera);
  const tapado = await cuandoDiga(page, 'acta que cambió por dentro');
  ok(/1 acta que cambió por dentro/.test(tapado) && /Cadena sin romper/.test(tapado)
     && /Igual desde la Votación/.test(tapado) && /Igual desde el cierre/.test(tapado) && !/Cambió tras/.test(tapado),
     'y cambiada con la hoja de antes: la cadena y los sellos cuadran, pero ningún olvido explica que ya no salga de su acta');
}

console.log('\n— Tras un olvido, el archivo dice cuál era la huella y cuántas filas cambiaron —');
{
  await comoSePublico();
  const d = await svc(page, (s, atrasarDuelo, atrasarSala, olvidarComo) => {
    const log = s.comicio(s.comicioActivo()).libro;
    // Un votante con filas y sin rol de confianza: con uno, necesitaría un
    // relevo antes de irse.
    const quien = log.map(l => l.votante).find(v => v
      && s.cuentasDe(s.casaActiva())[v]?.rol === 'Participante');
    const suyas = log.filter(l => l.votante === quien).length;
    const antes = s.comicio(s.comicioActivo()).congelacion;
    // El olvido es solo de Participantes, y al libro se entra como Anfitrión.
    const ejercido = olvidarComo(s, quien);
    return { quien, suyas, ejercido, ...s.sellado('comparaciones'), sello: s.selloComparaciones(), libro: s.libroComparaciones(),
             bloque: s.bloqueSorteo().m, congelaciones: [antes, s.comicio(s.comicioActivo()).congelacion], calendario: s.calendario(), hoy: s.hoy() };
  });

  ok(d.suyas > 0, `${d.quien} tenía ${d.suyas} filas en el libro`);
  ok(d.ejercido === true, 'y ejerce su derecho al olvido');
  ok(d.sello?.huella === publicado.huella,
     `el servicio da la huella con que el libro se publicó, exactamente la de antes: ${publicado.huella.slice(0, 16)}…`);
  ok(d.huella !== publicado.huella, 'la de hoy ya es otra, porque el archivo ha cambiado');
  ok(d.libro.anonimizadas === d.suyas, `${d.libro.anonimizadas} filas anuladas, sus ${d.suyas}`);

  const cabecera = cabeceraDe(d.csv).join(' ');
  ok(cabecera.includes(d.sello.huella),
     'y el ARCHIVO lleva escrita la huella comprometida, no solo la pantalla');
  ok(new RegExp(`${d.libro.anonimizadas} filas se anularon por derecho al olvido`).test(cabecera),
     'y cuántas filas se anularon desde entonces');
  ok(d.sello.fecha === fechaDelDocumento(limiteDe(d.calendario, 'finVotacion')),
     `y la fecha que rotula «publicada al cierre» es la del cierre (${d.sello.fecha}), no la del día del olvido (${d.hoy})`);
  ok(/ni puede volver a coincidir, porque la lleva dentro/.test(cabecera) && /lo que ha cambiado desde entonces:/.test(cabecera),
     'y advierte de que aquella huella no volverá a salir, y antes de decir qué cambió');
  ok(!publicado.csv.includes('huella SHA-256 publicada al cierre'),
     'antes del olvido, en cambio, el archivo no hablaba de ningún compromiso anterior');

  // Y no cambia la cadencia, que sale de cuántas contribuciones y cuántos
  // encuentros había: un olvido los mueve. Si no estuviera escrita desde la
  // congelación, la cabecera daría como del sorteo una cadencia que nunca rigió,
  // y el sorteo cambiaría de paso a mitad del libro.
  const [antes, despues] = d.congelaciones;
  ok(antes.candidatos > 0 && antes.encuentros > 0 && despues.candidatos === antes.candidatos && despues.encuentros === antes.encuentros,
     'la congelación guarda las dos cifras de las que sale la cadencia, y el olvido no las mueve');
  const cadencia = (csv) => cabeceraDe(csv).find(l => /pesos del sorteo se rehacen/.test(l)) ?? '';
  ok(d.bloque === publicado.bloque && cadencia(d.csv) === cadencia(publicado.csv) && cadencia(d.csv).includes(String(d.bloque)),
     `y la cabecera sigue dando la que rigió: «${cadencia(d.csv).slice(2)}»`);
}

console.log('\n— Un olvido que no cambia el libro no escribe en él la huella publicada —');
{
  // La huella publicada solo va en el archivo que ya no la da: si quien se va
  // no tiene filas en el libro, ni su nombre en el de la casa o el del comicio,
  // el archivo ha de seguir siendo el publicado, con su huella.
  await comoSePublico();
  const d = await svc(page, (s, atrasarDuelo, atrasarSala, olvidarComo) => {
    // La DEMO no siembra en Clasificación a nadie sin votos: se da de alta en la
    // casa, ya cerrado el comicio, una cuenta copiada de la de un votante.
    const modelo = s.comicio(s.comicioActivo()).libro.map(l => l.votante).find(n => s.cuentasDe(s.casaActiva())[n]?.rol === 'Participante');
    const quien = 'Zoe Ibarra Sin Votos';
    s.enCasa(s.casaActiva(), c => ({ ...c, miembros: [...c.miembros,
      { ...c.miembros.find(m => m.nombre === modelo), id: Math.max(...c.miembros.map(m => m.id)) + 1, nombre: quien }] }));
    return { quien, ejercido: olvidarComo(s, quien), ...s.sellado('comparaciones'), sello: s.selloComparaciones() };
  });
  ok(d.ejercido === true, `${d.quien}, sin filas en el libro, ejerce su derecho al olvido`);
  ok(d.sello === null && d.huella === publicado.huella && d.csv === publicado.csv,
     'y el libro sigue siendo el publicado: sin sello y con la misma huella');
}

console.log('\n— Las filas que ya iban anuladas al cierre no son un cambio —');
{
  // Con un olvido durante la Votación, el libro sale al cierre con esas filas
  // ya anuladas, y el cierre las cuenta. Si después algo lo cambia (aquí,
  // renombrar la casa) y alguien más se va, la cabecera cuenta solo lo
  // posterior.
  await comoSePublico();
  const d = await svc(page, (s, atrasarDuelo, atrasarSala, olvidarComo) => {
    const [antes, despues] = [...new Set(s.comicio(s.comicioActivo()).libro.map(l => l.votante))]
      .filter(v => v && s.cuentasDe(s.casaActiva())[v]?.rol === 'Participante');
    // Como si hubiera concluido así: el cierre se reescribe con las anuladas.
    s.enComicio(s.comicioActivo(), _c => ({ ..._c, cierre: null, libro: _c.libro.map(l => l.votante === antes ? { n: l.n, duelo: l.duelo, fechada: l.fechada, tipo: 'anulado' } : l) }));
    s.alDia();
    const yaAnuladas = s.libroComparaciones().anonimizadas;
    s.renombrarCasa(s.nombreDeLaCasa() + ' y Azul');
    const trasRenombrar = s.sellado('comparaciones').csv;
    const suyas = s.comicio(s.comicioActivo()).libro.filter(l => l.votante === despues).length;
    const ejercido = olvidarComo(s, despues);
    return { yaAnuladas, sello: s.selloComparaciones(), trasRenombrar, suyas, ejercido, trasOlvidar: s.sellado('comparaciones').csv,
             total: s.libroComparaciones().anonimizadas };
  });
  const [trasRenombrar, trasOlvidar] = [d.trasRenombrar, d.trasOlvidar].map(csv => cabeceraDe(csv).join(' '));
  ok(d.yaAnuladas > 0 && d.sello?.anonimizadas === d.yaAnuladas,
     `el cierre guarda las ${d.yaAnuladas} filas que ya iban anuladas al concluir`);
  ok(/la casa se llamaba/.test(trasRenombrar) && !/se anularon/.test(trasRenombrar),
     'y la cabecera da el renombrado como cambio, no aquellas filas');
  ok(d.ejercido && d.total === d.yaAnuladas + d.suyas
     && new RegExp(`(^|[^0-9])${d.suyas} filas se anularon`).test(trasOlvidar),
     `un olvido posterior cuenta sus ${d.suyas} filas, no las ${d.total} anuladas hoy`);
}

console.log('\n— Renombrar la casa también cambia el archivo, y el archivo también lo dice —');
{
  // La cabecera empieza por el nombre de la casa, que se puede renombrar en
  // cualquier fase: la huella se mueve sin tocar una fila, y el archivo ha de
  // decirlo en vez de achacarlo a cero filas anuladas.
  await comoSePublico();
  const d = await svc(page, (s) => {
    const casa = s.nombreDeLaCasa();
    const mira = () => ({ ...s.sellado('comparaciones'), casa: s.nombreDeLaCasa(), libro: s.libroComparaciones(), sello: s.selloComparaciones() });
    const renombrado = s.renombrarCasa(casa + ' y Azul') === 'ok';
    const tras = mira();
    // Deshacer el renombrado devuelve el archivo a su huella publicada: vuelve a
    // ser el que se publicó, y ya no la lleva dentro.
    s.renombrarCasa(casa);
    return { renombrado, tras, deshecho: mira(), rol: s.miRol(), fase: s.fase(), publicos: s.resultadosPublicos() };
  });

  ok(d.rol === 'Anfitrión' && d.fase === 'Clasificación' && d.publicos && d.renombrado === true,
     'un Anfitrión de verdad, con los resultados ya públicos, renombra su casa: la puerta es la legítima');
  ok(d.tras.libro.filas === publicado.libro.filas && publicado.libro.anonimizadas === 0 && d.tras.libro.anonimizadas === 0,
     `ni una fila cambia: ${d.tras.libro.filas} antes y después, y ninguna anulada`);
  ok(d.tras.huella !== publicado.huella,
     `y aun así la huella se mueve: ${publicado.huella.slice(0, 12)}… → ${d.tras.huella.slice(0, 12)}…`);

  const cabecera = cabeceraDe(d.tras.csv);
  ok(cabecera.join(' ').includes(publicado.huella),
     'guarda la huella que el libro tenía justo antes del renombrado, que es la que circuló');
  ok(d.tras.sello?.huella === publicado.huella && d.tras.sello.casa === publicado.casa,
     'y el sello recuerda con qué nombre se publicó, que es lo que permite derivar la causa');
  // Lo que cambió, entero: ni cero filas anuladas, que no lo explicarían, ni que
  // el archivo lleve dentro la huella anterior, que es consecuencia de cualquier
  // cambio y explicaría también una manipulación.
  const cambios = cabecera.slice(cabecera.findIndex(l => l.includes('lo que ha cambiado desde entonces:')) + 1);
  ok(cambios.join('\n') === `#,"– la casa se llamaba «${publicado.casa}» y hoy se llama «${d.tras.casa}»"`,
     `y el archivo nombra la causa real, y ninguna otra: ${cambios.join(' ')}`);
  ok(d.deshecho.huella === publicado.huella && d.deshecho.sello === null,
     'y volver al nombre de antes devuelve el archivo a su huella publicada: es el que se publicó, y ya no la lleva dentro');
}

console.log('\n— Renombrar el comicio también: el archivo lo dice, y se descarga con el nombre nuevo —');
{
  // El libro empieza por el nombre del comicio, que su Anfitrión puede cambiar
  // en cualquier fase, como el de la casa.
  await comoSePublico();
  await page.goto(URL + '/#/auditoria#comparaciones'); await quieto(page);
  const d = await svc(page, (s) => {
    const renombrado = s.renombrarComicio(s.nombreDelComicio() + ' de otoño') === 'ok';
    return { renombrado, sello: s.selloComparaciones(), ...s.sellado('comparaciones'), comicio: s.nombreDelComicio(), casa: s.nombreDeLaCasa(),
             otros: ['participantes', 'contribuciones', 'referentes', 'administracion'].map(x => s.sellado(x).fichero) };
  });
  const cabecera = cabeceraDe(d.csv);
  ok(d.renombrado === true && d.sello?.huella === publicado.huella && d.sello?.comicio === publicado.comicio,
     `«${publicado.comicio}» pasa a llamarse «${d.comicio}», y el sello guarda la huella de antes y el nombre con que se publicó`);
  ok(cabecera[0] === `#,"comparaciones · ${d.comicio} · ${d.casa}"`
     && cabecera.join(' ').includes(`el comicio se llamaba «${publicado.comicio}» y hoy se llama «${d.comicio}»`),
     'y el archivo, que ya empieza por el nombre nuevo, da los dos');
  ok(d.fichero !== publicado.fichero && [d.fichero, ...d.otros].every(f => f.endsWith('-de-otono.csv')),
     `los cinco documentos se descargan con el nombre nuevo: ${d.fichero}`);
  // La sala, abierta en el libro, se rehace sola con el nombre nuevo.
  ok(await hasta(page, (f) => document.querySelector('app-huella [data-datos] .sello')?.textContent.trim() === f, d.fichero), 'y su sello lo nombra');
  // El sello no da la de hoy con la fecha del cierre: da las dos, con su rótulo.
  const sello = await page.evaluate(() => ['[data-sello-publicada]', '[data-sello-huella]']
    .map((s) => document.querySelector('app-huella ' + s)?.textContent.replace(/\s+/g, '')));
  ok(sello[0] === 'SHA-256publicada:' + publicado.huella && sello[1] === 'SHA-256deestearchivo:' + d.huella,
     `y el sello da las dos huellas, cada una con su rótulo: la publicada (${publicado.huella.slice(0, 8)}…) y la de este archivo (${d.huella.slice(0, 8)}…), que es la que da la orden`);
}

console.log('\n— Y ningún nombre elegido se ejecuta en la cabecera al abrir el archivo —');
{
  // La cabecera cita los nombres de la casa y del comicio y, tras un cambio,
  // los de antes. Los elige quien gobierna la casa, no quien abre el archivo:
  // con la frase suelta tras «# », una coma la partiría, y lo que la sigue
  // llegaría a la hoja de cálculo sin comillas, como fórmula. Leído como lo lee
  // una hoja de cálculo, que no salta nada, ninguna celda empieza por lo que se
  // ejecuta, y la frase va entera en la suya.
  await comoSePublico();
  const d = await svc(page, (s) => {
    const renombres = [s.renombrarCasa('Ateneo,=HYPERLINK("https://example.org")') === 'ok', s.renombrarComicio('Presupuestos,-1+1') === 'ok'];
    return { renombres, csv: s.sellado('comparaciones').csv, casa: s.nombreDeLaCasa(), comicio: s.nombreDelComicio() };
  });
  const celdas = leerCSV(d.csv, { comentarios: true });
  const cabecera = celdas.filter((f) => f[0] === '#');
  const ejecutan = celdas.flat().filter((c) => /^[=+\-@\t\r]/.test(c));
  ok(d.renombres.every(Boolean) && cabecera.length >= 6 && cabecera.every((f) => f.length === 2),
     `con la casa «${d.casa}» y el comicio «${d.comicio}», cada línea de la cabecera son dos celdas, la almohadilla y su frase (${cabecera.length} líneas)`);
  ok(cabecera[0]?.[1] === `comparaciones · ${d.comicio} · ${d.casa}`
     && cabecera.some((f) => f[1].includes(`hoy se llama «${d.casa}»`)),
     '  y la frase va entera en la suya, también la que cuenta el cambio de nombre');
  ok(!ejecutan.length, `y ninguna celda del archivo empieza por lo que una hoja de cálculo ejecuta${ejecutan.length ? `: ${ejecutan.slice(0, 3).join(' | ')}` : ''}`);
  ok(cabeceraDe(d.csv).length === cabecera.length,
     '  y cada una sigue empezando por «#», que es como la salta quien lee el CSV');
}

console.log('\n— Cada comicio que nace saca su semilla —');
{
  // Dos comicios del mismo día no comparten flujo: ninguna semilla se repite.
  await comoSePublico();
  const d = await svc(page, (s) => {
    const antes = new Set(Object.keys(s._comicios()));
    const inicio = s.iniciosConvocables('UTC', 0, 1)[0];
    const convocados = ['Sondeo de horarios', 'Sondeo de locales']
      .map(nombre => s.convocarComicio(nombre, inicio) === 'ok');
    const todos = Object.values(s._comicios());
    return { convocados, semillas: todos.filter(c => !antes.has(c.id)).map(c => c.semilla), todas: todos.map(c => c.semilla) };
  });
  ok(d.convocados.every(Boolean) && d.semillas.length === 2 && d.semillas.every(x => /^[0-9a-f]{64}$/.test(x))
     && new Set(d.todas).size === d.todas.length,
     `cada comicio que nace saca su semilla al azar: ${d.semillas.map(x => x.slice(0, 8) + '…').join(' y ')}, distinta de las de los demás`);
}
await page.close();

console.log('\n— Quien firma un acta se lleva el testigo del registro, y su dispositivo delata el que se rehaga entero —');
{
  // Por dónde pasa el registro: cuántas actas y el eslabón de la última. Si el
  // servicio cambia después un acta de antes y rehace la cadena y también sus
  // dos sellos, todo cuadra salvo el testigo; y lo que se firme después no lo
  // sustituye.
  const page = await enElLibro();
  // Esta visita lee el mismo libro que la otra: un documento sembrado que
  // cambiara al abrirlo no acreditaría nada.
  ok(await svc(page, (s) => s.sellado('comparaciones').huella) === publicado.huella,
     `otra visita, independiente, lee el mismo libro sembrado: ${publicado.huella.slice(0, 16)}…`);
  await page.goto(URL + '/#/auditoria#administracion'); await quieto(page);
  const suyo = page.locator('[data-mi-testigo-del-registro]');
  const sinTestigo = await suyo.count() === 0 && !/lo anotó tu dispositivo/.test(await reglasDelRegistro(page));
  const d = await svc(page, (s) => {
    const renombrado = s.renombrarComicio(s.nombreDelComicio() + ' (renombrado)') === 'ok';
    const registro = s.registro();
    return { renombrado, testigo: s.miTestigoDelRegistro(), actas: registro.length, eslabon: registro.at(-1).eslabon,
      guardados: JSON.parse(sessionStorage.getItem('zovilop.testigosDelRegistro') ?? '[]').length };
  });
  ok(sinTestigo && d.renombrado && d.testigo?.actas === d.actas && d.testigo?.eslabon === d.eslabon && d.guardados === 1,
     `sin firmar nada no hay testigo; al renombrar el comicio, su dispositivo anota el registro hasta esa acta: ${d.actas} actas`);
  const visto = await hasta(page, () => /El registro publicado sigue igual que lo anotó tu dispositivo/.test(document.querySelector('[data-mi-testigo-del-registro]')?.textContent ?? ''));
  ok(visto && /Igual que lo anotó tu dispositivo/.test(await reglasDelRegistro(page)) && await enRojo(page) === 0
     && (await suyo.innerText()).trim().replace(/^Tu testigo del registro: ([\d.]+) actas,.*$/s, (_, n) => n.replaceAll('.', '')) === String(d.actas),
     'y Administración lo dice, al lado de los sellos: el registro publicado sigue igual que lo anotó');

  // La primera acta, con otra firma, y la cadena y los dos sellos rehechos
  // desde ella.
  await svc(page, (s) => {
    const id = s.comicioActivo(), casa = s.casaActiva();
    s.enCasa(casa, (c) => ({ ...c, registro: c.registro.map((a, i) => i === 0 ? { ...a, firma: a.firma + ' (cambiada)' } : a) }));
    const rehecho = s.registro(), sello = (x) => ({ actas: x.actas, eslabon: rehecho[x.actas - 1].eslabon });
    s.enComicio(id, (c) => ({ ...c,
      congelacion: { ...c.congelacion, huellas: { ...c.congelacion.huellas, registro: sello(c.congelacion.huellas.registro) } },
      cierre: { ...c.cierre, huellas: { ...c.cierre.huellas, registro: sello(c.cierre.huellas.registro) } } }));
  });
  const rehecho = await cuandoDiga(page, 'No sigue como lo anotó tu dispositivo');
  ok(/Ninguna acta cambió/.test(rehecho) && /Cadena sin romper/.test(rehecho) && /Igual desde la Votación/.test(rehecho)
     && /Igual desde el cierre/.test(rehecho) && !/Cambió tras/.test(rehecho) && await enRojo(page) === 1,
     'un acta de antes cambiada, con la cadena y los dos sellos rehechos: cada hoja, la cadena y los sellos cuadran; el testigo, no');
  ok(/ya no sigue como lo anotó tu dispositivo: se cambió algo de antes\. Tus comprobantes lo prueban: descárgalos en Comparaciones y reclámalo ante quien dice A quién acudir, en el Centro de ayuda\.$/.test((await suyo.innerText()).trim())
     && await suyo.evaluate((e) => e.classList.contains('text-peligro')) && await suyo.locator('a').getAttribute('href') === '#/ayuda#recurso',
     'y la frase del testigo lo dice, en rojo, con qué hacer y el enlace a quien acudir');
  // Otra acta suya, ya con el registro cambiado: el testigo de antes se queda.
  const despues = await svc(page, (s) => {
    const antes = s.miTestigoDelRegistro();
    s.renombrarComicio(s.nombreDelComicio() + ' otra vez');
    return { antes, ahora: s.miTestigoDelRegistro(), actas: s.registro().length };
  });
  ok(despues.ahora?.actas === despues.antes?.actas && despues.ahora?.eslabon === despues.antes?.eslabon && despues.actas === despues.antes.actas + 1,
     'y lo que firma después no lo sustituye: el registro ya no sigue como lo anotó, y es la prueba');
  await page.close();
}

console.log('\n— El sorteo se rehace: misma semilla, mismo reparto —');
{
  // El azar del reparto es un flujo que avanza en cada extracción; una función
  // del estado repetiría pareja. Se comprueba que avanza y que dos sesiones con
  // la misma semilla sacan lo mismo; y una tercera que, tras el segundo duelo,
  // pasa al otro comicio de la casa y vuelve (`vuelta`), también: cada comicio
  // guarda cuántas extracciones ha gastado cada votante, y de esa cuenta sale
  // la siguiente.
  const reparto = async (vuelta = false) => {
    const page = await ir('Participante', 'Votación');
    await activarCuenta(page);
    const d = await svcCon(page, (s, vuelta, atrasar) => {
      const origen = s.comicioActivo();
      const otro = Object.values(s._comicios()).find(x => x.casa === s.casaActiva() && x.id !== origen)?.id;
      // Lo gastado del flujo de quien vota, el de su número del censo.
      const consumidas = () => s.comicio(s.comicioActivo()).extracciones[s.numeroEnElCenso({ nombre: s.miNombre() })] ?? 0;
      const antes = consumidas();
      const pares = [];
      let fuera = null;
      for (let k = 0; k < 8; k++) {
        if (vuelta && k === 2) fuera = { ida: s.entrarEnComicio(otro), en: s.comicioActivo(), vuelta: s.entrarEnComicio(origen) };
        const par = s.proponerComparacion();
        if (!par) break;
        // El lado también cuenta: sale del mismo flujo.
        pares.push(par.map(p => p.id).join('/'));
        atrasar(s);
        s.votar(par[0].id, par[1].id);
      }
      return { pares, antes, consumidos: consumidas(), fuera, otro };
    }, vuelta);
    await page.close();
    return d;
  };

  const a = await reparto();
  const c = await reparto();
  const v = await reparto(true);

  ok(a.pares.length >= 5, `una sesión pide ${a.pares.length} duelos seguidos`);
  ok(new Set(a.pares).size === a.pares.length,
     'y no le sale dos veces el mismo: el flujo avanza en cada extracción, no se reinicia');
  ok(a.consumidos > a.antes,
     `el contador de extracciones de su flujo sube de ${a.antes} a ${a.consumidos}: cada sorteo consume flujo`);
  ok(a.pares.join(' ') === c.pares.join(' '),
     `y otra sesión independiente saca EXACTAMENTE el mismo reparto: ${a.pares.slice(0, 4).join('  ')}…`);
  ok(a.consumidos === c.consumidos,
     `gastando las mismas ${a.consumidos - a.antes} extracciones`);
  ok(v.fuera?.ida && v.fuera.en === v.otro && v.fuera.vuelta,
     `otra sesión pasa a mitad al otro comicio de la casa y vuelve (${JSON.stringify(v.fuera)})`);
  ok(v.pares.join(' ') === a.pares.join(' ') && v.consumidos === a.consumidos,
     `y sigue con el mismo reparto, como si no se hubiera ido: ${v.pares.slice(0, 4).join('  ')}…`);
}

console.log('\n— Mientras se vota, la semilla no se sirve; su huella, sí —');
{
  // Si se conociera, cualquiera sabría qué extracción le toca al pedir un duelo
  // y esperaría a que le saliera la pareja que quisiera. Su huella la
  // compromete desde que el comicio nace: no lleva nada de nadie.
  for (const [rol, fase] of [['Participante', 'Votación'], ['Anfitrión', 'Registro'], ['Anfitrión', 'Publicación']]) {
    const page = await ir(rol, fase, '/#/auditoria#comparaciones');
    const d = await svc(page, (s) => ({ fase: s.fase(), huella: s.huellaSemilla(),
      guardada: s.comicio(s.comicioActivo()).semilla, csv: s.sellado('comparaciones').csv,
      texto: document.querySelector('main').innerText.replace(/\s/g, '') }));
    ok(d.fase === fase && d.csv === '' && !d.texto.includes(d.guardada),
       `en ${fase}, la semilla no se sirve, ni en el libro ni en la sala`);
    ok(d.huella === huellaHex(d.guardada) && d.texto.includes(d.huella),
       `  y su huella sí, y la sala la enseña: ${d.huella.slice(0, 16)}…`);
    await page.close();
  }
}

await fin();
