// Se paga por comicio celebrado, no por mes, y con el techo de votos que la
// sala de votación impone.
//
// El porqué y el cierre de la cuenta el día en que el comicio concluye están
// en `Liquidacion`. Se comprueba que la fórmula enseña lo que se cobra, que la
// factura se fecha en el cierre, que ni la tarifa ni un olvido posterior mueven
// una ya emitida y que un comicio da lo que guarda, esté o no la sesión en él.
import { svc, entrar, abrirNavegador, quieto, asentado, volverAEntrar, comp, exacta, cuadraAMano, hastaQueLaSala } from './comun.mjs';
import { techoDeVotos } from '../src/services/reglas.ts';
import { fechaDelLimite } from '../src/services/calendario.ts';

const { ok, nuevaSesion, ir, fin } = await abrirNavegador({ width: 1400, height: 1000 });

const enElServicio = (viewport) => ir('Propietario', null, '/#/servicio', { viewport: viewport ?? { width: 1500, height: 1700 } });
const cmp = (page, fn) => comp(page, fn, 'app-servicio');

// La cuenta del ejemplo tal como se lee: «59 · 1,00 € · √(0,9322 · 0,3619) =
// 59 · 1,00 € · 0,5808 = 34,27 €». Se rehace a mano con las cifras pintadas, sin
// holgura: la raíz de los dos términos da la media, con sus decimales, y el
// producto da el precio, al céntimo.
//
// Cada cifra, en dígitos exactos y sus decimales (`exacta`), y la cuenta, con
// el oráculo de `cuadraAMano`. Una cuenta con «≈» no cuadra.
const cuentaPintada = async (page) => {
  const cuenta = page.locator('main p', { hasText: '√(' }).first();
  // El rótulo es el párrafo de encima de la cuenta.
  const rotulo = (await cuenta.locator('xpath=preceding-sibling::p[1]').textContent()).replace(/\s+/g, ' ').trim();
  const linea = (await cuenta.innerText()).replace(/\s+/g, ' ');
  const [raiz, producto, resultado] = linea.split(/[=≈]/);
  const [E, J] = raiz.match(/√\((.*)\)/)[1].split('·').map(t => exacta(t.trim()));
  const [U, T, M] = producto.match(/\d[\d.,]*/g).map(exacta);
  const P = exacta(resultado.match(/\d[\d.,]*/)[0]);
  const cifra = ({ n, e }) => Number(n) / 10 ** e;
  return { rotulo, linea, usuarios: cifra(U), tarifa: cifra(T), media: cifra(M), total: cifra(P),
           cuadra: !linea.includes('≈') && cuadraAMano({ E, J, M, U, T, P }) };
};

// La pantalla de Servicio, en una sola pestaña: primero lo que solo se lee;
// después, lo que mueve la tarifa tecleada, y al final, lo que cierra cuentas.
const page = await enElServicio();
const tarifaTecleada = page.getByLabel('Precio máximo por participante y comicio');

console.log('\n— El comicio concluido tiene su cuenta cerrada; los abiertos, estimación —');
{
  const d = await svc(page, (s) => {
    const e = s.estadoServicio();
    return {
      liquidados: e.detalle.filter(x => x.liquidado).map(x => ({ casa: x.nombre, comicio: x.comicio, precio: x.precio, fecha: x.fechaLiquidacion })),
      abiertos: e.detalle.filter(x => !x.liquidado).length,
      liquidado: e.liquidado, enCurso: e.enCurso,
      fases: e.detalle.map(x => ({ id: x.id, liquidado: x.liquidado, fase: s.faseDe(x.id) }))
    };
  });
  ok(d.liquidados.length > 0, `${d.liquidados.length} comicio(s) con la cuenta cerrada`);
  ok(d.fases.every(f => f.liquidado === (f.fase === 'Clasificación')),
     'y son exactamente los que están en Clasificación: ni antes ni después');
  for (const q of d.liquidados) console.log(`     ${q.casa} · ${q.comicio}: ${q.precio.toFixed(2)} € el ${q.fecha}`);
  ok(d.abiertos > 0, `${d.abiertos} siguen abiertos, con estimación`);
}

console.log('\n— La factura se fecha cuando el comicio concluyó, no cuando se miró —');
{
  const d = await svc(page, (s) => {
    // La cuenta no guarda su fecha: la línea de la factura la toma del calendario.
    const q = Object.values(s._comicios()).find(x => x.cierre);
    return { fecha: s.estadoServicio().detalle.find(l => l.id === q.id).fechaLiquidacion, sinFecha: !('fecha' in q.cierre.liquidacion),
      calendario: s.calendarioDe(q.id), hoy: s.hoy() };
  });
  d.finVotacion = fechaDelLimite(d.calendario, 'finVotacion');
  ok(d.fecha === d.finVotacion && d.sinFecha, `fechada el ${d.fecha}, que es el cierre de su votación, el de su calendario`);
  ok(d.fecha !== d.hoy, `y no hoy (${d.hoy}): un comicio de la semana pasada no se factura esta mañana`);
}

console.log('\n— Lo cobrado y lo estimado no se suman en un solo número —');
{
  const d = await svc(page, (s) => ({ liq: s.estadoServicio().liquidado, curso: s.estadoServicio().enCurso }));
  const t = await page.locator('main').innerText();
  // Cada cifra, leída de su sitio en el resumen: si se buscara en toda la
  // pantalla, saldría también en las filas de cada comicio y en el ejemplo de
  // la fórmula, aunque el resumen la perdiera o enseñara solo la suma.
  const resumen = page.locator('[data-totales]');
  const facturado = (await resumen.locator('[data-cifra="facturado"]').innerText()).trim();
  const enCurso = (await resumen.locator('[data-cifra="en-curso"]').innerText()).trim();
  const cifra = (n) => new RegExp('^' + n.toFixed(2).replace('.', '[.,]') + '\\s*€$');
  ok(cifra(d.liq).test(facturado), `«${d.liq.toFixed(2)} €» facturados, en el resumen: «${facturado}»`);
  ok(cifra(d.curso).test(enCurso) && d.curso > 0 && d.liq > 0, `y «${d.curso.toFixed(2)} €» en curso, aparte: «${enCurso}»`);
  const rotulos = (await resumen.locator('[data-cifra] + span').allInnerTexts()).map((r) => r.trim());
  ok(rotulos.join() === 'facturados,en curso', `cada cifra con su rótulo: ${rotulos.join(' y ')}`);
  ok(/por comicio celebrado, no por mes/i.test(t), 'y se explica qué se cobra: por comicio celebrado, no por mes');
}

console.log('\n— El techo con el que se factura es el que la sala de votación impone —');
{
  // «juicio» son «votos sobre su techo», y el techo es el de la sala: el menor
  // de la ratio y el reparto de quien firma. Con tres contribuciones y ratio 20
  // se vota una vez; dividir entre veinte cobraría una capacidad que no existe.
  // En algún comicio el techo tiene que diferir de la ratio, o esto no afirma
  // nada. Las cuentas cerradas guardan su techo y no se recalculan.
  const abiertos = await svc(page, (s) => s.estadoServicio().detalle.filter(e => !e.liquidado).map(e => ({
    comicio: e.comicio, ratio: s.comicio(e.id).config.votosPorParticipante, publicaciones: e.publicaciones, limite: e.limite
  })));
  const descuadran = abiertos.filter(e => e.limite !== techoDeVotos(e.ratio, e.publicaciones));
  ok(descuadran.length === 0,
     `los ${abiertos.length} comicios con cuenta abierta facturan con el techo del reglamento`
     + (descuadran.length ? `: ${descuadran.map(e => `«${e.comicio}» ${e.limite}`).join(', ')}` : ''));
  const recortados = abiertos.filter(e => e.limite !== e.ratio);
  ok(recortados.length > 0,
     `y en ${recortados.length} de ellos el techo NO es la ratio tecleada: `
     + recortados.map(e => `«${e.comicio}» ${e.publicaciones} contribuciones, ratio ${e.ratio}, techo ${e.limite}`).join(' · '));
}

// Qué comicio ilustra la fórmula, con filas de cada clase: el abierto que más
// pesa (usuarios por actividad), aunque pese menos que uno concluido, porque
// sigue a la tarifa tecleada; y uno concluido solo si ningún abierto tiene
// actividad, que daría una cuenta a cero.
console.log('\n— El ejemplo es el abierto que más pesa; uno concluido, solo si ningún abierto se mueve —');
{
  const d = await cmp(page, (c) => {
    const modelo = c.filas()[0];
    const fila = (id, liquidado, usuarios, media) => ({ ...modelo, id, comicio: id, liquidado, usuarios, media, precio: usuarios * media });
    const elige = (filas) => { c.filas = () => filas; try { return c.ejemplo()?.id ?? null; } finally { delete c.filas; } };
    return {
      ligero: elige([fila('concluido', true, 60, 0.9), fila('ligero', false, 10, 0.1), fila('quieto', false, 50, 0)]),
      entreAbiertos: elige([fila('poco', false, 10, 0.2), fila('mas', false, 20, 0.15), fila('concluido', true, 99, 0.99)]),
      sinActividad: elige([fila('quieto', false, 80, 0), fila('concluido', true, 60, 0.5)])
    };
  });
  ok(d.ligero === 'ligero', `con actividad, el abierto, aunque pese menos que el concluido (${d.ligero})`);
  ok(d.entreAbiertos === 'mas', `entre abiertos, el de más usuarios por actividad (${d.entreAbiertos})`);
  ok(d.sinActividad === 'concluido', `sin ningún abierto con actividad, el concluido con su factura, no un abierto a cero (${d.sinActividad})`);
}

console.log('\n— Y el desglose cabe en su caja, en vez de irse de lado —');
{
  // Lo primero que se iría por la derecha es el precio, y un desplazamiento
  // lateral interno no se anuncia. En escritorio la tabla cabe entera; en un
  // teléfono cada comicio es una ficha.
  const mide = (page) => page.evaluate(() => {
    const t = document.querySelector('app-servicio table');
    const marco = t.parentElement;
    marco.scrollLeft = 200;
    return {
      columnas: t.querySelectorAll('thead th').length,
      necesita: t.scrollWidth, cabe: marco.clientWidth,
      seDesplaza: marco.scrollLeft > 0,
      // ¿Es la tabla la que empuja? Se esconde y se vuelve a medir: el ancho
      // del documento a secas la culparía de cualquier otra cosa.
      pagina: document.documentElement.scrollWidth,
      paginaSinTabla: (() => {
        marco.style.display = 'none';
        const w = document.documentElement.scrollWidth;
        marco.style.display = '';
        return w;
      })()
    };
  });

  const d = await mide(page);
  ok(d.columnas === 7, `el desglose tiene siete columnas (${d.columnas})`);
  ok(d.necesita <= d.cabe + 1,
     `y caben en la tarjeta: pide ${d.necesita} px y tiene ${d.cabe}`);
  ok(!d.seDesplaza, 'no hay nada que desplazar, así que no se desplaza');
  ok(d.pagina === d.paginaSinTabla,
     `ni empuja la página a lo ancho (${d.pagina} px, con tabla y sin ella)`);

  const movil = await enElServicio({ width: 390, height: 1400 });
  const m = await mide(movil);
  ok(m.necesita <= m.cabe + 1,
     `en 390 px, en fichas, también cabe: pide ${m.necesita} px y tiene ${m.cabe}`);
  ok(!m.seDesplaza, 'así que tampoco ahí hay nada que desplazar');
  ok(m.pagina === m.paginaSinTabla,
     `y no se lleva la página consigo: esconderla la deja igual de ancha (${m.pagina} px)`);
  await movil.close();
}

console.log('\n— La fórmula enseña la cuenta que de verdad se cobra —');
{
  // La fórmula del Apéndice G lleva debajo los valores de hoy y la cuenta
  // resuelta sobre un comicio: lo que se enseña es lo que se cobra.
  const d = await cmp(page, (c) => {
    const e = c.ejemplo();
    return { ejemplo: e, terminos: c.terminos(), max: c.propuesta.precioMaxPorUsuario };
  });
  ok(!!d.ejemplo, 'la fórmula se ilustra con un comicio de verdad');

  // Se elige el abierto que más pesa: uno sin actividad escondería de dónde
  // sale la cifra, y uno ya facturado no seguiría a la tarifa tecleada.
  const abiertos = await cmp(page, (c) => c.filas().filter(f => !f.liquidado).map(f => f.precio));
  ok(!d.ejemplo.liquidado && d.ejemplo.precio === Math.max(...abiertos) && d.ejemplo.precio > 0,
     `y es el abierto de precio más alto, no uno con la actividad a cero (${d.ejemplo.precio.toFixed(2)})`);

  // Los cuatro términos son los de ese comicio.
  ok(d.terminos.length === 4, `la fórmula tiene cuatro términos (${d.terminos.length})`);
  ok(d.terminos[0].valor === String(d.ejemplo.usuarios),
     `«usuarios» dice los del comicio (${d.terminos[0].valor})`);
  ok(d.terminos[2].valor.replace(',', '.') === d.ejemplo.expresion.toFixed(2),
     `«expresión» dice la suya (${d.terminos[2].valor})`);
  ok(d.terminos[3].valor.replace(',', '.') === d.ejemplo.juicio.toFixed(2),
     `«juicio» dice el suyo (${d.terminos[3].valor})`);

  // La cuenta da el precio de la fila. Se lee de lo que pinta el ejemplo: el
  // nombre del comicio y su precio están también en el desglose.
  const leida = await cuentaPintada(page);
  ok(leida.usuarios === d.ejemplo.usuarios && Math.abs(leida.total - d.ejemplo.precio) <= 0.005,
     `la cuenta enseñada da el precio que se cobra: ${leida.total.toFixed(2)} frente a ${d.ejemplo.precio.toFixed(2)}`);
  ok(leida.cuadra && leida.tarifa === d.max, `y cuadra con la tarifa tecleada: «${leida.linea.trim()}»`);
  ok(leida.rotulo.startsWith(`Hoy, en «${d.ejemplo.comicio}»`), `y dice que es la de hoy, y de qué comicio: «${leida.rotulo}»`);

  // Sigue al precio máximo tecleado, como el desglose.
  await tarifaTecleada.fill('3');
  await asentado(page, 400);
  const despues = await cmp(page, (c) => ({ termino: c.terminos()[1].valor, precio: c.ejemplo().precio }));
  ok(/3/.test(despues.termino), `el término del precio máximo sigue a lo tecleado (${despues.termino})`);
  ok(Math.abs(despues.precio - d.ejemplo.precio * 3 / d.max) < 0.01,
     `y el resultado se triplica con él: ${d.ejemplo.precio.toFixed(2)} → ${despues.precio.toFixed(2)}`);

  // Con una tarifa baja, el ejemplo no salta a un comicio ya facturado y la
  // cuenta pintada sigue cuadrando.
  await tarifaTecleada.fill('0.5');
  await asentado(page, 400);
  const baja = await cmp(page, (c) => ({ comicio: c.ejemplo().comicio, liquidado: c.ejemplo().liquidado }));
  ok(baja.comicio === d.ejemplo.comicio && !baja.liquidado, `a 0,50 el ejemplo sigue en «${baja.comicio}»`);
  const leidaBaja = await cuentaPintada(page);
  ok(leidaBaja.cuadra && leidaBaja.tarifa === 0.5, `y su cuenta cuadra: «${leidaBaja.linea.trim()}»`);
}

console.log('\n— Cambiar la tarifa no reescribe una factura ya cerrada —');
{
  const antes = await svc(page, (s) => {
    const q = Object.values(s._comicios()).find(x => x.cierre).cierre.liquidacion;
    return { precio: q.precio, tarifa: q.precioMaxPorUsuario };
  });
  // Los precios antes de teclear.
  const leer = () => cmp(page, (c) => ({
    tarifa: c.propuesta.precioMaxPorUsuario,
    liq: c.filas().filter(f => f.liquidado).map(f => f.precio),
    curso: c.filas().filter(f => !f.liquidado).map(f => f.precio)
  }));
  const dePartida = await leer();
  // Se teclea una tarifa nueva en su campo, por su nombre: la previsualización
  // solo alcanza a lo no facturado.
  const NUEVA = 10;
  await tarifaTecleada.fill(String(NUEVA));
  await hastaQueLaSala(page, (c, n) => c.propuesta.precioMaxPorUsuario === n, 'app-servicio', NUEVA);
  const d = await leer();
  ok(d.tarifa === NUEVA && dePartida.tarifa > 0 && dePartida.tarifa !== NUEVA,
     `la tarifa tecleada llega a la configuración: de ${dePartida.tarifa} € a ${d.tarifa} €`);
  ok(d.liq.length > 0 && d.liq.every(p => Math.abs(p - antes.precio) < 0.001),
     `la factura cerrada sigue en ${antes.precio.toFixed(2)} € con la tarifa que regía (${antes.tarifa} €)`);
  // Cada abierto se multiplica por la razón entre las dos tarifas: que alguno
  // sea mayor que cero ya se cumple con la de partida.
  const razon = NUEVA / dePartida.tarifa;
  const conActividad = dePartida.curso.filter(p => p > 0).length;
  ok(conActividad > 0 && d.curso.length === dePartida.curso.length
     && d.curso.every((p, i) => Math.abs(p - dePartida.curso[i] * razon) < 0.005),
     `y los ${d.curso.length} comicios abiertos previsualizan la tarifa nueva: se multiplican por ${razon} (${dePartida.curso.map(p => p.toFixed(2)).join(', ')} → ${d.curso.map(p => p.toFixed(2)).join(', ')})`);
}

// La tabla se presenta como el desglose de «una cuenta así por comicio»: cada
// fila cuadra a mano con sus cifras pintadas, con la tarifa vigente o, si su
// factura se emitió con otra, con la que dice la fila.
console.log('\n— Cada fila de «Comicio a comicio» cuadra a mano —');
{
  const filas = () => page.evaluate(() => [...document.querySelectorAll('.precios-en-fichas tbody tr')].map((tr) => {
    const celda = (rotulo) => tr.querySelector(`td[data-rotulo="${rotulo}"]`).textContent.trim();
    const precio = tr.lastElementChild;
    return { comicio: tr.firstElementChild.textContent.replace(/\s+/g, ' ').trim(), E: celda('Expresión'), J: celda('Juicio'), M: celda('Actividad'),
      U: celda('Usuarios'), P: precio.firstChild.textContent.trim(), tarifa: precio.querySelector('span')?.textContent.replace(/\s+/g, ' ').trim() ?? null };
  }));
  const cuadran = (lista, vigente) => lista.filter((f) => !cuadraAMano({ E: exacta(f.E), J: exacta(f.J), M: exacta(f.M), U: exacta(f.U),
    T: exacta(f.tarifa ?? vigente), P: exacta(f.P) })).map((f) => `${f.comicio}: ${f.U} · ${f.tarifa ?? vigente} · √(${f.E} · ${f.J}) = ${f.M}, y dice ${f.P}`);
  await tarifaTecleada.fill('1');
  await asentado(page, 400);
  const antes = await filas();
  ok(antes.length > 0 && !antes.some((f) => f.tarifa) && cuadran(antes, '1,00').length === 0,
     `con la tarifa de 1,00 €, las ${antes.length} filas cuadran a mano: ${cuadran(antes, '1,00').join('; ') || 'todas'}`);
  ok(new Set(antes.map((f) => f.M.split(',')[1]?.length)).size === 1, `y la columna Actividad lleva los mismos decimales en todas (${antes.map((f) => f.M).join(', ')})`);
  // Con 0,58 €, una fila que cuadra con tres decimales no cuadra con cuatro.
  await tarifaTecleada.fill('0.58');
  await asentado(page, 400);
  const despues = await filas();
  ok(despues.some((f) => f.tarifa === 'a 1,00 € por persona') && cuadran(despues, '0,58').length === 0,
     `con la tarifa en 0,58 €, la fila liquidada dice la suya, y todas cuadran: ${cuadran(despues, '0,58').join('; ') || 'todas'}`);
}

// El total suma las filas de «Comicio a comicio» como se ven, cada una en la
// unidad mínima de la moneda, y no las cifras sin redondear.
console.log('\n— «Facturado» es la suma de las filas que desglosa, tal como se ven —');
{
  const d = await svc(page, (s) => {
    s.configurarServicio({ precioMaxPorUsuario: 0.5 });
    s.viajarDias(3);
    const e = s.estadoServicio();
    return { liquidados: e.detalle.filter(x => x.liquidado).map(x => x.precio), liquidado: e.liquidado };
  });
  await asentado(page, 500);
  const filas = d.liquidados.map(p => Math.round(p * 100) / 100);
  const suma = filas.reduce((a, b) => a + b, 0);
  ok(d.liquidados.some(p => Math.abs(p * 100 - Math.round(p * 100)) > 1e-6),
     `con la tarifa en 0,50 € hay filas que el redondeo cambia: ${d.liquidados.map(p => p.toFixed(4)).join(', ')}`);
  ok(Math.abs(d.liquidado - suma) < 1e-9,
     `y «Facturado» (${d.liquidado.toFixed(2)}) es la suma de las ${filas.length} filas como se ven: ${filas.map(f => f.toFixed(2)).join(' + ')}`);
  ok(new RegExp(suma.toFixed(2).replace('.', '[.,]')).test(await page.locator('main').innerText()),
     'y la pantalla escribe ese total');
}

// La cuenta se cierra al arrancar, al mover el día y con el latido. Si la
// tarifa cambia en ese segundo, el comicio se factura con la de su cierre.
console.log('\n— Lo que concluyó antes de cambiar la tarifa se factura con la de antes —');
{
  const d = await svc(page, (s) => {
    const concluido = Object.values(s._comicios()).find(c => s.faseDe(c.id) === 'Clasificación');
    const antes = s.marco().precioMaxPorUsuario;
    // En el instante del cierre, antes del latido: concluido y sin cerrar.
    s.enComicio(concluido.id, _c => ({ ..._c, cierre: null }));
    const cambia = s.configurarServicio({ precioMaxPorUsuario: antes + 1 }) === 'ok';
    return { antes, cambia, cobrada: s.comicio(concluido.id).cierre?.liquidacion.precioMaxPorUsuario ?? null };
  });
  ok(d.cambia, 'la Dirección sube la tarifa');
  ok(d.cobrada === d.antes, `y el comicio que acababa de concluir se liquida con la de antes (${d.antes}), no con la nueva`);
}
await page.close();

console.log('\n— Y el olvido posterior tampoco la mueve —');
{
  // Si se recalculara, quien se va después de que su comicio concluya
  // cambiaría una factura ya emitida. Se va de verdad: la cuenta de la DEMO
  // ejerce el olvido en Puente Verde, ya clasificado, entre las dos lecturas.
  const page = await ir('Participante', 'Clasificación');
  // La línea, de la cuenta por dentro: la que se sirve es de la Dirección, y a
  // un Participante le llega vacía (`cerrojos`).
  const d = await svc(page, (s) => {
    const elComicio = s.comicioActivo(), laCasa = s.casaActiva();
    // Su nombre se toma antes: tras el olvido no queda sesión a la que decírselo.
    const anfitrion = s.anfitrionDe(laCasa);
    const id = elComicio;
    const linea = () => {
      const l = s._cuentaDelServicio().detalle.find(x => x.id === id);
      return { precio: l.precio, usuarios: l.usuarios, liquidado: l.liquidado };
    };
    // Lo que contaría la cuenta de ahora: el censo congelado guarda el hueco de
    // quien se va, con la etiqueta de las bajas, y la cuenta no lo cuenta. El de
    // dentro: tras el olvido no queda sesión que lea el publicado.
    const vivos = () => s._censoNumerado().filter(u => u.nombre !== 'Identidad olvidada').length;
    const antes = linea();
    const vivosAntes = vivos();
    const olvido = s.ejercerElOlvido() === 'ok';
    // El olvido cierra la sesión: lo que queda se lee con la del Anfitrión.
    s._sesion.set({ nombre: anfitrion, puesto: 'Anfitrión', comicio: elComicio, modoParticipacion: false });
    // Lo que daría la cuenta de ahora, para ver que el olvido sí la mueve.
    const vivosDespues = vivos();
    return { antes, despues: linea(), olvido, vivosAntes, vivosDespues };
  });
  ok(d.antes.liquidado && d.olvido && d.vivosDespues === d.vivosAntes - 1,
     `la factura de Puente Verde está cerrada, y la cuenta de la DEMO se va: ${d.vivosAntes} en el censo vivo, ahora ${d.vivosDespues}`);
  ok(d.despues.precio === d.antes.precio && d.despues.usuarios === d.antes.usuarios,
     `el precio no depende ya del recuento vivo: sigue en ${d.antes.precio.toFixed(2)} € y ${d.antes.usuarios} usuarios`);
  await page.close();
}

console.log('\n— El Inicio de la Dirección dice lo facturado, no una cuota —');
{
  const page = await ir('Propietario', null, '/#/panel-propietario', { viewport: { width: 1400, height: 1200 } });
  // Lo que explica la cuenta va plegado tras «Por qué La cuenta», también en el
  // escritorio: se abre para leerlo.
  ok(!/por comicio celebrado/i.test(await page.locator('main').innerText()), 'lo que explica la cuenta va plegado');
  await page.getByRole('button', { name: 'Por qué La cuenta', exact: true }).click(); await asentado(page, 200);
  const t = await page.locator('main').innerText();
  const liq = await svc(page, (s) => s.estadoServicio().liquidado);
  ok(new RegExp(liq.toFixed(2).replace('.', '[.,]') + '\\s*€ facturados', 'i').test(t.replace(/\n/g, ' ')),
     `«${liq.toFixed(2)} € facturados»`);
  ok(/por comicio celebrado, no por mes/i.test(t), 'y lo explica: por comicio celebrado, no por mes');
  await page.close();
}

console.log('\n— Viajar hacia delante factura, y volver atrás no lo deshace —');
{
  // La banda del día avisa de que avanzar no se deshace: un comicio que llega a
  // Clasificación cierra su cuenta. Se provoca una y se lee la pantalla: el
  // aviso sigue a la vista de vuelta en la fecha real.
  const page = await enElServicio();
  const antes = await svc(page, (s) => ({
    hoy: s.hoy(),
    efectos: s.viajeConEfectos(),
    liquidadas: Object.values(s._comicios()).filter(x => x.cierre).map(x => x.id),
    pendientes: Object.values(s._comicios()).filter(x => !x.cierre).map(x => x.id + '/' + s.faseDe(x.id))
  }));
  ok(antes.efectos === false, 'al llegar, ningún viaje ha dejado rastro aún');
  ok(antes.pendientes.length > 0,
     `y quedan ${antes.pendientes.length} comicios por facturar: ${antes.pendientes.join(', ')}`);
  // Control negativo: si la banda lo dijera siempre, lo de abajo pasaría igual.
  ok(!/dejó rastro/i.test(await page.locator('app-dia-demo').innerText()),
     'y la banda del día no anuncia ningún rastro, porque no lo hay');

  // Se adelanta un mes. Las cuentas se cierran al mover el día, ya escritas
  // cuando `viajarDias` vuelve; se espera a que la pantalla lo pinte.
  const alla = await svc(page, (s) => { s.viajarDias(30); return s.hoy(); });
  await asentado(page, 800);
  const fuera = await svc(page, (s) => ({
    efectos: s.viajeConEfectos(),
    liquidadas: Object.values(s._comicios()).filter(x => x.cierre).map(x => x.id),
    total: s.estadoServicio().liquidado
  }));
  const nuevas = fuera.liquidadas.filter(id => !antes.liquidadas.includes(id));
  ok(nuevas.length > 0, `al adelantar hasta ${alla} concluyen y se facturan ${nuevas.length} comicios más: ${nuevas.join(', ')}`);
  ok(fuera.efectos === true, 'y el servicio anota que este viaje ya ha tenido efectos');

  // De vuelta a la fecha real, como «Volver a hoy»: no se deshace.
  const vuelta = await svc(page, (s) => s.volverAHoy());
  await asentado(page, 800);
  const fin2 = await svc(page, (s) => ({
    hoy: s.hoy(),
    fijado: s.diaFijado(),
    efectos: s.viajeConEfectos(),
    liquidadas: Object.values(s._comicios()).filter(x => x.cierre).map(x => x.id),
    total: s.estadoServicio().liquidado,
    // Todas las fases, no solo `nuevas`: la función se evalúa en el navegador
    // y no alcanza a las variables de aquí.
    fases: Object.fromEntries(Object.values(s._comicios()).map(x => [x.id, s.faseDe(x.id)]))
  }));
  const vueltas = nuevas.map(id => id + '/' + fin2.fases[id]);
  ok(fin2.hoy === antes.hoy && fin2.fijado === false, `se vuelve al día de partida y el reloj deja de estar fijado (${vuelta})`);
  ok(nuevas.every(id => fin2.liquidadas.includes(id)),
     'y las facturas emitidas siguen emitidas: volver atrás no las anula');
  // Igualdad exacta: «no se recalcula» es el mismo número.
  ok(fin2.total === fuera.total,
     `ni las recalcula: lo facturado allí eran ${fuera.total.toFixed(2)} € y de vuelta marca ${fin2.total.toFixed(2)} €`);
  // Lo concluido no se reabre: la fecha vuelve, pero esos comicios siguen donde
  // los dejó el viaje, facturados y en Clasificación, y la banda lo explica.
  ok(vueltas.every(f => f.endsWith('Clasificación')),
     `y lo cobrado sigue concluido, sin fase de vuelta atrás (${vueltas.join(', ')})`);

  // La banda lo explica (se lee la banda, no el servicio): que hay rastro y,
  // a un clic en «Por qué», cuál y cómo se borra.
  const dia = page.locator('app-dia-demo');
  ok(fin2.efectos === true, 'el rastro sigue anotado con el día ya devuelto, que es justo cuando hace falta');
  ok(/dejó rastro/i.test(await dia.innerText()),
     'y la barra lo dice ahora que el día ya no está fijado, en vez de dejar comicios cobrados sin motivo a la vista');
  await dia.locator('[data-por-que]').click();
  await quieto(page);
  const barra = await dia.innerText();
  ok(/no se recalcula/i.test(barra), 'y con su porqué, que una factura emitida no se recalcula');
  ok(/Reinicia la DEMO/i.test(barra), 'diciendo además cómo se vuelve al escenario de partida');

  // Con todo cerrado, la fórmula se ilustra con una factura emitida y va con la
  // tarifa de su cierre, y lo dice; con la del formulario no daría el importe
  // congelado de al lado.
  console.log('\n— Una factura cerrada se explica con la tarifa de su cierre —');
  await page.getByLabel('Precio máximo por participante y comicio').fill('0.5');
  await asentado(page, 400);
  const d = await cmp(page, (c) => {
    const e = c.ejemplo();
    return { liquidado: e.liquidado, comicio: e.comicio, precio: e.precio, tarifa: e.precioMaxPorUsuario,
             termino: c.terminos()[1], abiertosConActividad: c.filas().filter(f => !f.liquidado && f.usuarios * f.media > 0).length };
  });
  ok(d.abiertosConActividad === 0 && d.liquidado, `sin abiertos que se muevan, el ejemplo es una factura cerrada («${d.comicio}», ${d.tarifa} €)`);
  const leida = await cuentaPintada(page);
  ok(leida.cuadra && leida.tarifa === d.tarifa && leida.tarifa !== 0.5,
     `y su cuenta va con la tarifa de su cierre, no con la tecleada, y cuadra: «${leida.linea.trim()}»`);
  ok(/^Facturado el \d\d\/\d\d\/\d{4}, en «/.test(leida.rotulo), `y dice que es una factura emitida, con su fecha: «${leida.rotulo}»`);
  ok(/de su cierre/.test(d.termino.glosa), `y el término del precio máximo, que es el de su cierre (${d.termino.valor})`);
  await page.close();
}

// ---------------------------------------------------------------------------
// La otra manera en que un comicio concluye: llega su cierre con la pestaña
// abierta, sin mover el día. La liquidación la provoca el latido del reloj, que
// pregunta cada segundo por los calendarios comprometidos.
console.log('\n— El cierre comprometido concluye el comicio a su hora, y cierra su cuenta —');
{
  const page = await ir('Anfitrión', 'Votación', null, { viewport: { width: 1500, height: 1300 }, reloj: true });
  const antes = await svc(page, (s) => {
    const id = s.comicioActivo();
    return { id, fase: s.faseDe(id), liquidada: !!s.comicio(id).cierre,
             falta: Date.parse(s.calendarioDe(id).limites[4]) - s.ahora(), calendario: s.calendario() };
  });
  antes.fin = fechaDelLimite(antes.calendario, 'finVotacion');
  ok(antes.fase === 'Votación' && !antes.liquidada, `el comicio está en ${antes.fase}, aún sin cuenta cerrada`);

  // Tres días después del cierre, sin recargar ni tocar el día de la DEMO: el
  // latido cierra la cuenta con la fecha del cierre, no con la de hoy.
  await page.clock.fastForward(Math.round(antes.falta + 3 * 86400000));
  await asentado(page, 1500);
  const d = await svc(page, new Function('s', `const id = ${JSON.stringify(antes.id)};
    return { hoy: s.hoy(), fase: s.faseDe(id), fijado: s.diaFijado(),
             liquidacion: s.comicio(id).cierre?.liquidacion ?? null, fecha: s._cuentaDelServicio().detalle.find(l => l.id === id).fechaLiquidacion };`));
  ok(d.fase === 'Clasificación' && !d.fijado, `el comicio pasa a ${d.fase} sin que nadie mueva el día`);
  ok(!!d.liquidacion, 'y su cuenta queda cerrada en ese latido, sin esperar a otra cosa');
  ok(d.fecha === antes.fin && antes.fin !== d.hoy,
     `fechada el día en que concluyó y no hoy: ${d.fecha}, no ${d.hoy}`);
  await page.close();
}

console.log('\n— El Técnico no ocupa asiento en la factura de una casa —');
{
  // Es personal del servicio: no cuenta en la participación de la casa, y
  // tampoco se le cobra como uno de sus usuarios.
  const page = await ir('Participante', 'Votación');
  const d = await svc(page, (s) => {
    const id = s.comicioActivo();
    const rol = (u) => s.cuentasDe(s.casaActiva())[u.nombre]?.rol;
    const censo = s._censoNumerado().filter(u => u.nombre !== 'Identidad olvidada');
    // Por dentro, como arriba: la cuenta que se sirve es de la Dirección.
    const linea = s._cuentaDelServicio().detalle.find(x => x.id === id);
    return { comicio: s.nombreDelComicio(), censo: censo.length, tecnicos: censo.filter(u => rol(u) === 'Técnico').length,
             usuarios: linea.usuarios, liquidado: linea.liquidado };
  });
  ok(d.tecnicos > 0 && !d.liquidado, `el censo de «${d.comicio}», en curso, lleva ${d.tecnicos} Técnico entre sus ${d.censo} filas`);
  ok(d.usuarios === d.censo - d.tecnicos, `y su línea cuenta ${d.usuarios} usuarios: el censo sin el Técnico`);

  console.log('\n— Un comicio se factura con las mismas cifras esté o no la sesión en él —');
  // La actividad de cada comicio se cuenta por su identificador, esté donde
  // esté la sesión. Se lee la línea de la Asamblea general con la sesión en
  // ella y, tras pasar a la comisión de la misma casa, desde fuera. Primero se
  // va alguien que votó en ella: así lleva lo que una cuenta mal hecha cobraría
  // de más, un Técnico en el censo y filas del libro que no son votos (las
  // anuladas de quien se fue, entre otras).
  const seVa = await svc(page, (s) => ({ quien: s.miNombre(), olvido: s.ejercerElOlvido() === 'ok' }));
  await volverAEntrar(page, 'Anfitrión', 'Votación');
  // De una vez, para que nada se cuele entre las dos lecturas.
  const r = await svc(page, (s) => {
    const cifras = (id) => {
      const l = s._cuentaDelServicio().detalle.find(x => x.id === id);
      return { usuarios: l.usuarios, publicaciones: l.publicaciones, votos: l.votos, limite: l.limite,
               precio: l.precio, liquidado: l.liquidado };
    };
    const id = s.comicioActivo();
    const estados = s.cuentasDe(s.casaActiva());
    const lleva = {
      comicio: s.nombreDelComicio(),
      tecnicos: s._censoNumerado().filter(u => estados[u.nombre]?.rol === 'Técnico').length,
      filas: s.comicio(s.comicioActivo()).libro.length
    };
    const enVivo = cifras(id);
    const otro = Object.values(s._comicios()).find(x => x.casa === s.casaActiva() && x.id !== id);
    const paso = s.entrarEnComicio(otro.id);
    return { ...lleva, id, enVivo, otro: otro.nombre, paso, activo: s.comicioActivo(), desdeFuera: cifras(id) };
  });
  ok(seVa.olvido && r.paso && r.activo !== r.id,
     `${seVa.quien} se va, y la Anfitriona pasa de «${r.comicio}» a «${r.otro}»: su sesión ya no está en la asamblea`);
  ok(!r.enVivo.liquidado && r.tecnicos > 0 && r.filas > r.enVivo.votos,
     `con su cuenta abierta, un Técnico en el censo y ${r.filas - r.enVivo.votos} filas del libro que no son votos`);
  const distintas = ['usuarios', 'publicaciones', 'votos', 'limite', 'precio'].filter(k => r.enVivo[k] !== r.desdeFuera[k]);
  ok(distintas.length === 0,
     `y su línea da lo mismo con la sesión dentro que fuera: ${r.enVivo.usuarios} asientos, ${r.enVivo.publicaciones} contribuciones, `
     + `${r.enVivo.votos} votos y ${r.enVivo.precio.toFixed(2)} €`
     + (distintas.length ? ` (desde fuera, ${distintas.map(k => `${k} ${r.desdeFuera[k]}`).join(', ')})` : ''));
  await page.close();
}

console.log('\n— Y la cuenta que se cerró sin nadie dentro es la de su censo, su lista y su libro —');
{
  // Prioridades del barrio concluyó antes de abrirse la pestaña: su cuenta se
  // cierra al arrancar, sin sesión en él, y ya no se recalcula. Se
  // compara con lo que guarda su comicio, entrando en él; los votos, contados
  // aquí con el reglamento sobre las filas de su libro.
  const page = await nuevaSesion();
  const alArrancar = await svc(page, (s) => {
    const c = Object.values(s._comicios()).find(x => x.nombre === 'Prioridades del barrio');
    return { id: c.id, activo: s.comicioActivo(), q: c.cierre?.liquidacion ?? null };
  });
  await entrar(page, 'Participante', 'Clasificación');
  const d = await svc(page, (s) => {
    const estados = s.cuentasDe(s.casaActiva());
    return {
      activo: s.comicioActivo(),
      asientos: s._censoNumerado()
        .filter(u => u.nombre !== 'Identidad olvidada' && !['Técnico', 'Propietario'].includes(estados[u.nombre]?.rol)).length,
      contribuciones: s.contribucionesVivas(),
      libro: s.comicio(s.comicioActivo()).libro.map(l => l.tipo)
    };
  });
  const { q } = alArrancar;
  const votos = d.libro.filter(tipo => tipo === 'voto').length;
  ok(q && alArrancar.activo !== alArrancar.id && d.activo === alArrancar.id,
     `la cuenta de «Prioridades del barrio» se cerró al arrancar, sin sesión en él`);
  ok(d.libro.length > votos, `y su libro lleva ${d.libro.length - votos} filas que no son votos entre sus ${d.libro.length}`);
  ok(q?.usuarios === d.asientos && q?.publicaciones === d.contribuciones && q?.votos === votos,
     `y cobra lo que guarda su comicio: ${q?.usuarios} asientos, ${q?.publicaciones} contribuciones y ${q?.votos} votos`
     + ` (su censo da ${d.asientos}, su lista ${d.contribuciones} y su libro ${votos})`);
  await page.close();
}

console.log('\n— Un olvido en plena Votación no rebaja el techo que se factura —');
{
  // En la Coral manda el reparto: tres contribuciones dan un voto por persona.
  // Se lleva su comicio a la Votación, vota quien puede y una autora se va:
  // quedan dos contribuciones, y la sala ya no deja votar más (techo cero). Los
  // votos dados se emitieron con el techo de antes, y la factura los mide sobre
  // él; dividirlos entre cero la cerraría en 0,00 € con votos válidos.
  const page = await ir('Anfitrión', 'Publicación');
  const d = await svc(page, (s, atrasar) => {
    const id = s.comicioActivo();
    const linea = () => {
      const l = s._cuentaDelServicio().detalle.find(x => x.id === id);
      return { limite: l.limite, votos: l.votos, juicio: l.juicio, precio: l.precio, liquidado: l.liquidado };
    };
    s.viajarDias(s.diasDeFase());
    const fase = s.fase();
    const vigentesAntes = s.contribucionesVivas();
    // Cada cuenta con voto juzga su duelo, como desde la sala.
    const propia = s._sesion();
    for (const nombre of Object.keys(s.cuentasDe(s.casaActiva()))) {
      s._sesion.set({ ...propia, nombre, puesto: 'Participante' });
      const par = s.proponerComparacion();
      if (!par) continue;
      atrasar(s);
      s.votar(par[0].id, par[1].id);
    }
    const antes = { ...linea(), techo: s.limiteEfectivo() };
    const autora = s._contribucionesNumeradas().find(p => !p.retirada && s.cuentasDe(s.casaActiva())[p.firmante]?.rol === 'Participante');
    s._sesion.set({ ...propia, nombre: autora.firmante, puesto: 'Participante' });
    const olvido = s.ejercerElOlvido() === 'ok';
    // El olvido cierra la sesión de quien se va: lo que queda lo lee la Anfitriona.
    s._sesion.set(propia);
    const despues = { ...linea(), techo: s.limiteEfectivo(), vigentes: s.contribucionesVivas() };
    // Y al concluir, la cuenta que se cierra.
    s.viajarDias(s.diasDeFase());
    const q = s.comicio(id).cierre?.liquidacion ?? null;
    return { comicio: s.comicio(id).nombre, fase, vigentesAntes, antes, olvido, despues,
             cerrada: q && { limite: q.limite, votos: q.votos, juicio: q.juicio, precio: q.precio } };
  });
  ok(d.fase === 'Votación' && d.vigentesAntes === 3 && d.antes.techo === 1 && d.antes.votos > 0,
     `«${d.comicio}» vota con ${d.vigentesAntes} contribuciones y un voto por persona: ${d.antes.votos} votos emitidos`);
  ok(d.olvido && d.despues.vigentes === 2 && d.despues.techo === 0,
     `una autora se va: quedan ${d.despues.vigentes} contribuciones y la sala ya no deja votar (techo ${d.despues.techo})`);
  ok(d.despues.limite === d.antes.limite && d.despues.votos > 0 && d.despues.juicio > 0,
     `la línea sigue midiendo sus ${d.despues.votos} votos sobre el techo que rigió, ${d.despues.limite}: juicio ${d.despues.juicio.toFixed(4)}`);
  ok(d.cerrada && d.cerrada.limite === d.antes.limite && d.cerrada.precio > 0 && d.cerrada.votos === d.despues.votos,
     `y la cuenta se cierra con ese techo y ${d.cerrada?.votos} votos: ${d.cerrada?.precio.toFixed(2)} €, no 0,00 €`);
  await page.close();
}

await fin();
