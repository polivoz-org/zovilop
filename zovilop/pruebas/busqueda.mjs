// Una búsqueda sin nada que enseñar dice qué se buscó y dónde, igual en todas
// las listas, y si lo buscado sale en otra parte, lleva allí. Una lista vacía,
// sin más, deja la duda de si lo que se busca no existe o está en otro sitio.
//
// En cada lista busca dos palabras que no salen en ninguna parte, con espacios
// de más: la frase es la común (lo buscado entre comillas y «no sale en» con el
// sitio), y no se ofrece ir a ninguna parte. Después, lo que sí sale en otra
// parte (otro grupo del directorio, el otro buzón, la lista sin su filtro): el
// recuento dice cuántos saldrían, el botón lleva allí y el foco sigue en el
// campo, con lo buscado.
import { URL, svc, comp, abrirNavegador, quieto, asentado, activarCuenta } from './comun.mjs';

const { ok, ir, fin } = await abrirNavegador({ width: 390, height: 844 });

// Dos palabras que no salen en ninguna parte, con espacios de más: se citan
// sin ellos.
const NADA = '  xqzw   kjv ';
const CITA = 'xqzw kjv';

// Lo que dicen el campo, su recuento, los botones del buscador y la frase de
// la lista (la que dice «no sale»), si el recuento lleva detrás la región que
// lo anuncia y si el campo tiene el foco y se ve.
const leer = (page, id) => page.evaluate((id) => {
  const campo = document.getElementById(id);
  const r = campo.getBoundingClientRect();
  return {
    valor: campo.value,
    recuento: document.getElementById(id + '-resultado').innerText.trim(),
    seAnuncia: document.getElementById(id + '-resultado').nextElementSibling?.getAttribute('role') === 'status',
    otraParte: document.querySelector('[data-otra-parte]')?.innerText.trim() ?? null,
    sinPalabra: document.querySelector('[data-sin-palabra]')?.innerText.trim() ?? null,
    frases: [...document.querySelectorAll('main p')].map((p) => p.innerText.trim()).filter((t) => /^«.*» no sale /.test(t)),
    foco: document.activeElement === campo,
    aLaVista: r.top >= 0 && r.bottom <= innerHeight
  };
}, id);

// Después de teclear o pulsar, `asentado`, que espera a que la pantalla cambie
// respecto de antes: tras una quietud ya no cambiaría, y agotaría su techo.
const buscar = async (page, id, texto) => {
  await page.locator('#' + id).fill(texto);
  await asentado(page, 300);
  return leer(page, id);
};

// Pulsa el botón que lleva a la otra parte y lee cómo queda. Sin botón no hay
// adónde ir: devuelve null, y lo que sigue falla diciéndolo.
const irAOtraParte = async (page, id) => {
  const boton = page.locator('[data-otra-parte]');
  if (await boton.count() === 0) return null;
  await boton.click();
  await asentado(page, 300);
  return leer(page, id);
};

// Lo buscado se queda escrito, en el campo con el foco y a la vista, y el botón
// se va: allí sí sale.
const seQueda = (d, texto) => !!d && d.valor === texto && d.foco && d.aLaVista && d.otraParte === null;
const comoQueda = (d) => !d ? 'no había botón que pulsar'
  : `«${d.valor}», ${d.foco ? 'con el foco' : 'sin el foco'}, ${d.aLaVista ? 'a la vista' : 'fuera de la vista'}${d.otraParte ? `, y el botón «${d.otraParte}» sigue` : ''}`;

console.log('\n— Lo que no sale en ninguna parte lo dice igual en todas las listas —');
const participante = await ir('Participante', 'Clasificación');
await activarCuenta(participante);
const sinNada = async (page, ruta, id, donde, { antes } = {}) => {
  await page.goto(URL + '/#' + ruta); await quieto(page);
  if (antes) await antes(page);
  const d = await buscar(page, id, NADA);
  const esperada = `«${CITA}» no sale ${donde}.`;
  ok(d.frases.length === 1 && d.frases[0] === esperada && d.otraParte === null && d.sinPalabra === null && d.seAnuncia,
     `${ruta}: «${d.frases.join(' | ') || 'ninguna frase'}», con su recuento, que ${d.seAnuncia ? '' : 'no '}se anuncia, y sin ofrecer otra parte${d.otraParte ? ` (ofrece «${d.otraParte}»)` : ''}`
     + `${d.sinPalabra ? ` ni una palabra que quitar (ofrece «${d.sinPalabra}»)` : ''}`);
};
await sinNada(participante, '/auditoria#participantes', 'buscar-participantes', 'en el censo');
await sinNada(participante, '/auditoria#contribuciones', 'buscar-contribuciones', 'en las contribuciones');
// Quien firma cada contribución va por su número del censo: a quien busca su
// nombre, que no sale aunque firmara la primera, se le dice dónde sí.
{
  const firmante = await svc(participante, (s) => s.referentes()[0].firmante);
  const d = await buscar(participante, 'buscar-contribuciones', firmante);
  const enElCenso = ' Cada una va firmada con un número del censo: busca ese nombre en Participantes.';
  const nadie = await buscar(participante, 'buscar-contribuciones', NADA);
  ok(d.recuento.startsWith('Se ven 0 de ') && d.recuento.endsWith(enElCenso) && !nadie.recuento.includes(enElCenso),
     `/auditoria#contribuciones: buscando a ${firmante}, que firmó la primera, «${d.recuento}»; de quien no está en el censo, no`);
}
await sinNada(participante, '/auditoria#administracion', 'buscar-actas', 'en el registro');
await sinNada(participante, '/comunicacion#participantes', 'buscar-personas', 'en Participantes');

// El buzón, con un mensaje en cada lado: uno recibido y otro enviado.
await participante.goto(URL + '/#/comunicacion'); await quieto(participante);
await svc(participante, (s) => {
  const yo = s.miNombre();
  s.enCasa(s.casaActiva(), _c => ({ ..._c, correo: [
    { id: 'busqueda-1', de: { miembro: 'José García' }, para: { miembro: yo }, cuerpo: 'Horario del taller', grupo: 'participantes', enviado: Date.now() },
    { id: 'busqueda-2', de: { miembro: yo }, para: { miembro: 'José García' }, cuerpo: 'Te dejo el cuaderno de actas', grupo: 'gestores', enviado: Date.now() }
  ] }));
});
await quieto(participante);
await sinNada(participante, '/comunicacion', 'buscar-mensajes', 'en los mensajes recibidos');

// En el Centro de ayuda, la frase es el recuento, y sigue con adónde acudir.
await participante.goto(URL + '/#/ayuda'); await quieto(participante);
{
  const d = await buscar(participante, 'buscar-preguntas', NADA);
  ok(d.recuento.startsWith(`«${CITA}» no sale en las preguntas. Si tu duda no está aquí, tienes también «Lo que le falta para un comicio real», la documentación`) && d.otraParte === null,
     `/ayuda: «${d.recuento}»`);
}

for (const [rol, fase, ruta, id, donde] of [
  ['Anfitrión', 'Votación', '/permisos', 'buscar-permisos', 'en las cuentas de la casa'],
  ['Propietario', null, '/permisos', 'buscar-permisos', 'en las cuentas del servicio'],
  ['Gestor', 'Verificación', '/verificacion', 'buscar-cola', 'en la cola']
]) {
  const page = await ir(rol, fase);
  await sinNada(page, ruta, id, donde);
  await page.close();
}

console.log('\n— Lo largo se cita por su principio —');
{
  // Cuarenta letras y los puntos: «Asociación cultural y recreativa del bar…».
  const d = await (async () => {
    await participante.goto(URL + '/#/auditoria#participantes'); await quieto(participante);
    return buscar(participante, 'buscar-participantes', 'Asociación cultural y recreativa del barrio de las lomas');
  })();
  ok(d.frases.length === 1 && d.frases[0] === '«Asociación cultural y recreativa del bar…» no sale en el censo.',
     `«${d.frases[0]}»`);
}

console.log('\n— Lo que sale en otro grupo del directorio lleva allí —');
{
  const page = participante;
  await page.goto(URL + '/#/comunicacion#participantes'); await quieto(page);
  const anfitriona = await svc(page, (s) => s.censoDeLaCasa().find((u) => u.cuenta.rol === 'Anfitrión')?.nombre);
  const n = await comp(page, (c) => c.contactos().length, 'app-comunicacion');
  const d = await buscar(page, 'buscar-personas', anfitriona);
  ok(d.recuento === `Se ven 0 de ${n} personas en Participantes. En Anfitrión saldría 1.` && d.otraParte === 'Buscar en Anfitrión'
     && d.frases.length === 1 && d.frases[0] === `«${anfitriona}» no sale en Participantes.`,
     `buscando a la Anfitriona, ${anfitriona}, desde Participantes: «${d.recuento}», «${d.otraParte}» y «${d.frases[0]}»`);
  const tras = await irAOtraParte(page, 'buscar-personas');
  const grupo = await page.evaluate(() => ({ hash: location.hash, pestana: document.querySelector('[data-directorio] [aria-current="page"]')?.innerText.trim(),
    filas: [...document.querySelectorAll('[data-directorio] tbody tr')].map((f) => f.innerText.replace(/\s+/g, ' ').trim()) }));
  ok(grupo.hash === '#/comunicacion#anfitrion' && grupo.pestana === 'Anfitrión' && tras?.recuento === 'Se ve 1 de 1 persona en Anfitrión.'
     && grupo.filas.length === 1 && grupo.filas[0].includes(anfitriona),
     `y «${d.otraParte}» abre su grupo (${grupo.hash}, pestaña «${grupo.pestana}»): «${tras?.recuento}», ${grupo.filas.length} fila`);
  ok(seQueda(tras, anfitriona), `  con lo buscado en el campo: ${comoQueda(tras)}`);
}

console.log('\n— Lo que sale en el otro buzón lleva allí —');
{
  const page = participante;
  await page.goto(URL + '/#/comunicacion'); await quieto(page);
  const d = await buscar(page, 'buscar-mensajes', 'cuaderno');
  ok(d.recuento === 'Se ven 0 de 1 mensaje recibido. En los enviados saldría 1.' && d.otraParte === 'Buscar en los enviados'
     && d.frases.length === 1 && d.frases[0] === '«cuaderno» no sale en los mensajes recibidos.',
     `buscando lo que se envió entre lo recibido: «${d.recuento}», «${d.otraParte}» y «${d.frases[0]}»`);
  const tras = await irAOtraParte(page, 'buscar-mensajes');
  const enviados = await page.getByRole('button', { name: /^Enviados/ }).getAttribute('aria-pressed');
  ok(enviados === 'true' && tras?.recuento === 'Se ve 1 de 1 mensaje enviado.' && await page.getByText('Te dejo el cuaderno de actas').isVisible(),
     `y «${d.otraParte}» los abre: «${tras?.recuento}»`);
  ok(seQueda(tras, 'cuaderno'), `  con lo buscado en el campo: ${comoQueda(tras)}`);
}

console.log('\n— Lo que el filtro de rol esconde lo dice, y lo quita —');
{
  const page = await ir('Anfitrión', 'Votación', '/#/permisos');
  // Un participante al que el filtro de Gestores esconde: lo busca la propia
  // sala, con su manera de buscar, y deja la vista como estaba.
  const caso = await comp(page, (c) => {
    const total = c.filas().length;
    for (const u of c.filas().filter((x) => x.cuenta.rol === 'Participante')) {
      c.busqueda.set(u.nombre);
      c.rolVisible.set('Gestor');
      const conFiltro = c.encontradas();
      c.rolVisible.set(null);
      const k = c.encontradas();
      c.busqueda.set('');
      if (!conFiltro && k) return { total, nombre: u.nombre, k };
    }
    return { total, nombre: null, k: 0 };
  }, 'app-permisos');
  const { total, nombre, k } = caso;
  ok(!!nombre, `el filtro de Gestores esconde a ${nombre}, que sale en ${k} fila${k === 1 ? '' : 's'} sin él`);
  await page.locator('[data-filtros-rol] button', { hasText: /^\s*Gestores/ }).click(); await quieto(page);
  const d = await buscar(page, 'buscar-permisos', nombre);
  const saldrian = k === 1 ? 'saldría 1' : `saldrían ${k}`;
  ok(d.recuento === `Se ven 0 de ${total} cuentas de la casa: solo los Gestores. Sin el filtro ${saldrian}.` && d.otraParte === 'Buscar sin el filtro'
     && d.frases.length === 1 && d.frases[0] === `«${nombre}» no sale entre los Gestores.`,
     `buscando a ${nombre} con el filtro de Gestores: «${d.recuento}», «${d.otraParte}» y «${d.frases[0]}»`);
  const tras = await irAOtraParte(page, 'buscar-permisos');
  const quedan = await comp(page, (c) => ({ n: c.encontradas(), filtro: c.rolVisible(), suya: c.filtradas().some((u) => u.nombre === c.busqueda()) }), 'app-permisos');
  ok(quedan.filtro === null && quedan.n === k && quedan.suya && tras?.recuento === `${k === 1 ? 'Se ve' : 'Se ven'} ${k} de ${total} cuentas de la casa.`
     && await page.locator('[data-filtros-rol] button[aria-pressed="true"]').count() === 0,
     `y «${d.otraParte}» lo quita: «${tras?.recuento}», con su fila`);
  ok(seQueda(tras, nombre), `  con lo buscado en el campo: ${comoQueda(tras)}`);
  await page.close();
}

console.log('\n— Lo que el filtro de estado esconde lo dice, y lo quita —');
{
  const page = await ir('Gestor', 'Verificación', '/#/verificacion');
  const total = await comp(page, (c) => c.filas().length, 'app-verificacion');
  // La primera de la cola, que espera: no está entre las activadas.
  const nombre = await page.locator('main tbody tr[data-fila]').first().getAttribute('data-fila');
  await page.locator('main [data-solo="VERIFICADA"]').click(); await quieto(page);
  const d = await buscar(page, 'buscar-cola', nombre);
  ok(d.recuento === `Se ven 0 de ${total} cuentas de la casa: solo las activadas. Sin el filtro saldría 1.` && d.otraParte === 'Buscar sin el filtro'
     && d.frases.length === 1 && d.frases[0] === `«${nombre}» no sale entre las activadas.`,
     `buscando a ${nombre}, que espera, entre las activadas: «${d.recuento}», «${d.otraParte}» y «${d.frases[0]}»`);
  const tras = await irAOtraParte(page, 'buscar-cola');
  const filas = await page.locator('main tbody tr[data-fila]').evaluateAll((fs) => fs.map((f) => f.dataset.fila));
  ok(await comp(page, (c) => c.filtro(), 'app-verificacion') === null && tras?.recuento === `Se ve 1 de ${total} cuentas de la casa.`
     && filas.length === 1 && filas[0] === nombre,
     `y «${d.otraParte}» lo quita: «${tras?.recuento}», con su fila`);
  ok(seQueda(tras, nombre), `  con lo buscado en el campo: ${comoQueda(tras)}`);
  await page.close();
}

console.log('\n— En el registro, la materia y el actor —');
{
  const page = participante;
  await page.goto(URL + '/#/auditoria#administracion'); await quieto(page);
  // Quien firma la primera acta, y una materia en la que buscarle no da
  // ninguna: lo prueba la propia sala, con su manera de buscar, y deja la
  // vista como estaba.
  const caso = await comp(page, (c) => {
    const actor = c.registro()[0].actor;
    c.buscaActa.set(actor);
    const k = c.actasFiltradas().length;
    const materia = c.tiposDeActa().map((t) => t.tipo).find((t) => {
      c.tipoActivo.set(t);
      const n = c.actasFiltradas().length;
      c.tipoActivo.set(null);
      return n === 0;
    });
    c.buscaActa.set('');
    return { actor, materia, k, total: c.registro().length };
  }, 'app-administracion');
  ok(!!caso.materia && caso.k > 0, `buscar a ${caso.actor} da ${caso.k} actas, y ninguna de ${caso.materia}`);
  const materia = page.locator('main button.filtro', { hasText: new RegExp('^\\s*' + caso.materia) });
  const saldrian = caso.k === 1 ? 'saldría 1' : `saldrían ${caso.k}`;

  // Los dos filtros, sin búsqueda.
  await page.locator(`main tbody button[aria-label="${caso.actor}: ver sus actos"]`).first().click(); await quieto(page);
  await materia.click(); await asentado(page, 300);
  const sinBuscar = (await page.locator('main tbody').innerText()).trim();
  ok(sinBuscar === `${caso.actor} no tiene actos en ${caso.materia}.`, `con sus actos y la materia, sin buscar: «${sinBuscar}»`);

  // Los dos, buscándole.
  const d = await buscar(page, 'buscar-actas', caso.actor);
  // El recuento lleva detrás lo que separa sus horas, en UTC, de la del comicio
  // (lo comprueba `documentos`).
  const deCuantas = d.recuento.split(' Sin los filtros ')[0];
  ok(deCuantas.startsWith(`Responden 0 de ${caso.total} actas. Horas en UTC: `) && deCuantas.endsWith('.')
     && d.recuento === `${deCuantas} Sin los filtros ${saldrian}.` && d.otraParte === 'Buscar sin los filtros'
     && d.frases.length === 1 && d.frases[0] === `«${caso.actor}» no sale entre las actas filtradas.`,
     `  y buscándole: «${d.recuento}», «${d.otraParte}» y «${d.frases[0]}»`);
  const tras = await irAOtraParte(page, 'buscar-actas');
  const quedan = await comp(page, (c) => ({ n: c.actasFiltradas().length, actor: c.filtroActas(), tipo: c.tipoActivo() }), 'app-administracion');
  ok(quedan.actor === null && quedan.tipo === null && quedan.n === caso.k, `  y «${d.otraParte}» los quita: responden ${quedan.n}`);
  ok(seQueda(tras, caso.actor), `  con lo buscado en el campo: ${comoQueda(tras)}`);

  // Solo la materia.
  await materia.click(); await asentado(page, 300);
  const e = await leer(page, 'buscar-actas');
  ok(e.recuento === `${deCuantas} Sin el filtro ${saldrian}.` && e.otraParte === 'Buscar sin el filtro'
     && e.frases.length === 1 && e.frases[0] === `«${caso.actor}» no sale entre las actas filtradas.`,
     `con la materia sola: «${e.recuento}» y «${e.otraParte}»`);
  const otra = await irAOtraParte(page, 'buscar-actas');
  ok(await comp(page, (c) => c.tipoActivo() === null && c.actasFiltradas().length, 'app-administracion') === caso.k && seQueda(otra, caso.actor),
     `  y «${e.otraParte}» la quita: ${comoQueda(otra)}`);
}
await participante.close();

// Con «atrás» y al recargar, el Centro de ayuda, el registro administrativo y
// el buzón vuelven como se dejaron, igual que los demás buscadores: lo buscado,
// las preguntas abiertas, la materia, quién firma y la lista de mensajes.
console.log('\n— El Centro de ayuda, el registro administrativo y el buzón vuelven como se dejaron —');
{
  const page = await ir('Participante', 'Votación');
  await page.goto(URL + '/#/ayuda'); await quieto(page);
  await page.locator('#buscar-preguntas').fill('voto'); await quieto(page);
  const ayuda = () => comp(page, (c) => ({ consulta: c.consulta(), abiertas: [...c.abiertas()].sort() }), 'app-ayuda');
  // Una abierta a mano, además de las que abra la búsqueda.
  const pregunta = await comp(page, (c) => { const q = c.gruposVisibles()[0].faqs.at(-1).q; c.alternar(q); return q; }, 'app-ayuda');
  const dejada = await ayuda();
  await page.goto(URL + '/#/metodologia'); await quieto(page);
  await page.goBack(); await quieto(page);
  const vuelta = await ayuda();
  ok(dejada.consulta === 'voto' && dejada.abiertas.includes(pregunta) && JSON.stringify(vuelta) === JSON.stringify(dejada),
     `la ayuda vuelve con «atrás» como se dejó: «${vuelta.consulta}», con ${vuelta.abiertas.length === 1 ? 'una pregunta abierta' : `${vuelta.abiertas.length} preguntas abiertas`}`);
  await page.reload(); await quieto(page);
  ok(JSON.stringify(await ayuda()) === JSON.stringify(dejada), '  y al recargar, igual');

  await page.goto(URL + '/#/auditoria#administracion'); await quieto(page);
  const registro = () => comp(page, (c) => ({ busqueda: c.buscaActa(), actor: c.filtroActas(), materia: c.tipoActivo(), tramo: c.limiteActas() }), 'app-administracion');
  await comp(page, (c) => { c.buscaActa.set('código'); c.tipoActivo.set('Censo'); c.filtroActas.set(c.registro()[0].actor); c.limiteActas.set(120); }, 'app-administracion');
  await quieto(page);
  const puesto = await registro();
  await page.goto(URL + '/#/metodologia'); await quieto(page);
  await page.goBack(); await quieto(page);
  const deVuelta = await registro();
  ok(JSON.stringify(deVuelta) === JSON.stringify(puesto),
     `el registro administrativo, también: «${deVuelta.busqueda}», ${deVuelta.materia}, de ${deVuelta.actor}, con el tramo en ${deVuelta.tramo}`);
  await page.reload(); await quieto(page);
  ok(JSON.stringify(await registro()) === JSON.stringify(puesto), '  y al recargar, igual');

  await svc(page, (s) => s.enviar('María González', 'Te dejo el cuaderno de actas en el local.', 'gestores'));
  await page.goto(URL + '/#/comunicacion'); await quieto(page);
  const buzon = () => comp(page, (c) => ({ lista: c.buzon(), busqueda: c.consultaBuzon(), vistos: c.mensajesVisibles().length }), 'app-comunicacion');
  await page.getByRole('button', { name: /^Enviados/ }).click();
  await page.locator('#buscar-mensajes').fill('cuaderno'); await quieto(page);
  const enviados = await buzon();
  await page.goto(URL + '/#/metodologia'); await quieto(page);
  await page.goBack(); await quieto(page);
  const devuelto = await buzon();
  ok(enviados.lista === 'enviados' && enviados.vistos === 1 && JSON.stringify(devuelto) === JSON.stringify(enviados),
     `el buzón, también: «${devuelto.busqueda}», en los ${devuelto.lista}, con ${devuelto.vistos} a la vista`);
  await page.reload(); await quieto(page);
  ok(JSON.stringify(await buzon()) === JSON.stringify(enviados), '  y al recargar, igual');
  await page.close();
}

await fin();
