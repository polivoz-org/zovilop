// El techo de votos es común a todo el censo, y así publicar no cuesta votos.
//
// A quien firma no le sale su propia contribución, así que con un techo por
// votante votaría menos. El techo lo fija el reparto más pequeño, el de quien
// firma, y rige para todo el censo.
//
// Qué tope manda depende del tamaño de la lista: en el Ateneo la ratio, en la
// Coral (tres contribuciones) el reparto. Se comprueban los dos casos.
import { URL, svc, svcCon, abrirNavegador, quieto, asentado, dosFotogramas, activarCuenta, descripcionDe } from './comun.mjs';

const { ok, ir, fin } = await abrirNavegador({ width: 1400, height: 1200 });

const enLaSalaSinActivar = () => ir('Participante', 'Votación', '/#/votar');

// La asamblea del Ateneo, que vota, en una sola pestaña y preguntando al
// servicio: que la sala cuente sobre ese techo lo mira `panel`, y que vote
// quien no lo ha gastado, `cerrojos`.
const page = await ir('Participante', 'Votación', '/#/votar');

console.log('\n— El techo es el mismo para quien firma y para quien no —');
{
  const d = await svc(page, (s) => {
    const previo = s.miNombre();
    const vivas = s._contribucionesNumeradas().filter(p => !p.retirada);
    const C = (n) => n < 2 ? 0 : n * (n - 1) / 2;
    const mira = (quien) => { s._sesion.update(z => ({ ...z, nombre: quien })); return {
      quien, juzgables: s.contribucionesJuzgables(), capacidad: C(s.contribucionesJuzgables()), techo: s.limiteEfectivo() }; };
    const firmantes = vivas.map(p => mira(p.firmante));
    const noFirmante = mira('Juan Bonito Bueno');
    s._sesion.update(z => ({ ...z, nombre: previo }));
    return { N: vivas.length, ratio: s.comicio(s.comicioActivo()).config.votosPorParticipante, firmantes, noFirmante, C: C(vivas.length - 1) };
  });

  ok(d.firmantes.every(f => f.techo === d.noFirmante.techo),
     `${d.noFirmante.techo} votos para todos: los ${d.firmantes.length} firmantes y quien no firmó`);
  ok(d.noFirmante.capacidad > d.firmantes[0].capacidad,
     `y eso, aunque sus repartos siguen siendo distintos (${d.firmantes[0].capacidad} frente a ${d.noFirmante.capacidad})`);
  ok(d.noFirmante.techo === Math.min(d.ratio, d.C),
     `el techo es el menor entre la ratio (${d.ratio}) y el reparto de quien firma (${d.C})`);
  ok(d.noFirmante.techo === d.ratio && d.C > d.ratio,
     `y en esta casa manda la ratio: ${d.C} comparaciones posibles dan de sobra para ${d.ratio} votos`);
  // Y lo que costaría publicar con un techo por votante, en números.
  console.log(`     con un techo por votante: firmante ${Math.min(d.ratio, d.firmantes[0].capacidad)} · no firmante ${Math.min(d.ratio, d.noFirmante.capacidad)}`);
}

console.log('\n— El techo es el que fijó la congelación: la configuración de hoy no lo mueve —');
{
  // Al abrirse la Votación quedan fijadas la ratio y el umbral: subir la ratio
  // de la configuración mientras se atiende a alguien le daría votos de más, y
  // nada publicado lo diría.
  const d = await svc(page, (s) => {
    const id = s.comicioActivo(), antes = s.limiteEfectivo(), fijada = s.comicio(id).congelacion.ratio;
    const config = s.comicio(id).config;
    s.enComicio(id, _c => ({ ..._c, config: { ..._c.config, votosPorParticipante: fijada + 5 } }));
    const conOtra = s.limiteEfectivo();
    s.enComicio(id, _c => ({ ..._c, config }));
    return { antes, conOtra, fijada };
  });
  ok(d.antes === d.fijada && d.conOtra === d.antes,
     `con la ratio de la configuración en ${d.fijada + 5}, el techo sigue en ${d.conOtra}: el de la ratio fijada al abrirse la Votación`);
}

console.log('\n— El servicio rechaza el voto que excede el techo, no solo la pantalla —');
{
  // Un techo que solo está en el DOM no limita a quien llame al servicio. Se
  // vota un duelo servido antes de bajar el techo: un par que nadie sirvió lo
  // rechazaría otra guardia, y la del techo no se pondría a prueba.
  const d = await svc(page, (s, atrasar) => {
    const previo = s.miNombre();
    s._sesion.update(z => ({ ...z, nombre: 'Lucía Méndez' }));
    const gastados = s.actividadPropia().votosDados;
    const par = s.proponerComparacion();
    atrasar(s);
    // La ratio que fijó la congelación, a lo ya emitido: el techo se agota con
    // el duelo servido.
    s.enComicio(s.comicioActivo(), _c => ({ ..._c, congelacion: { ..._c.congelacion, ratio: gastados } }));
    const techo = s.limiteEfectivo();
    const libroAntes = s.comicio(s.comicioActivo()).libro.length;
    const admitido = par ? s.votar(par[0].id, par[1].id) === 'ok' : null;
    const r = { gastados, techo, servido: !!par, admitido, nuevas: s.comicio(s.comicioActivo()).libro.length - libroAntes, despues: s.actividadPropia().votosDados };
    s._sesion.update(z => ({ ...z, nombre: previo }));
    return r;
  });
  ok(d.servido && d.techo === d.gastados, `Lucía Méndez, con un duelo servido, se queda en ${d.gastados} de ${d.techo}: agotado`);
  ok(d.admitido === false, 'su voto se rechaza, aunque el duelo estuviera servido');
  ok(d.nuevas === 0 && d.despues === d.gastados, 'y no escribe ni una anotación ni cuenta un voto más');
}
await page.close();

console.log('\n— En la casa de lista corta manda el reparto, y no la ratio —');
{
  // La Coral, en Publicación, con tres contribuciones. El techo se pregunta al
  // servicio, sin la sala de votación.
  const page = await ir('Anfitrión', 'Publicación');
  const d = await svc(page, (s) => ({
    casa: s.nombreDeLaCasa(),
    vivas: s.contribucionesVivas(),
    reparto: s.comparacionesPosibles(),
    ratio: s.comicio(s.comicioActivo()).config.votosPorParticipante,
    techo: s.limiteEfectivo()
  }));
  ok(d.vivas < 8, `en «${d.casa}» hay ${d.vivas} contribuciones`);
  ok(d.techo === Math.min(d.ratio, d.reparto) && d.techo < d.ratio,
     `así que el techo lo fija el reparto: ${d.techo}, no los ${d.ratio} configurados`);

  // Aquí mover la lista mueve el techo. En el Ateneo sobra holgura.
  console.log('\n— Se recalcula en cada ronda: si se retira una contribución, baja para todos —');
  const r = await svc(page, (s) => {
    const antes = s.limiteEfectivo();
    const vivas = s._contribucionesNumeradas().filter(p => !p.retirada);
    // Se retira una contribución del recuento, como haría su autor.
    const victima = vivas[vivas.length - 1];
    const base = s.comicio(s.comicioActivo()).contribuciones;
    // Y alguien del censo que no firmó: del que aún no se publica, porque el
    // que se sirve (`participantes`) va vacío hasta la Votación.
    const ajeno = s._censoNumerado().map(u => u.nombre).find(n => !base.some(p => p.firmante === n));
    s.enComicio(s.comicioActivo(), _c => ({ ..._c, contribuciones: base.map(p => p.id === victima.estable ? { id: p.id, firmada: p.firmada, estado: 'retirada' } : p) }));
    const despues = s.limiteEfectivo();
    const vivasDespues = s.contribucionesVivas();
    // Y para quien no firmó, también.
    const previo = s.miNombre();
    s._sesion.update(z => ({ ...z, nombre: ajeno }));
    const despuesNoFirmante = s.limiteEfectivo();
    s._sesion.update(z => ({ ...z, nombre: previo }));
    s.enComicio(s.comicioActivo(), _c => ({ ..._c, contribuciones: base }));   // se deshace
    return { antes, despues, vivasDespues, ajeno, despuesNoFirmante, restaurado: s.limiteEfectivo() };
  });
  ok(r.despues < r.antes, `al retirarse una contribución el techo baja de ${r.antes} a ${r.despues}`);
  ok(!!r.ajeno && r.despuesNoFirmante === r.despues, `y baja igual para ${r.ajeno}, que no firmó: sigue siendo común`);
  ok(r.restaurado === r.antes, `y vuelve a ${r.antes} cuando la contribución regresa`);
  await page.close();
}

console.log('\n— Con dos contribuciones no vota nadie, y la sala lo explica —');
{
  // Caso degenerado: con dos contribuciones hay un solo duelo y sus dos autores
  // están en él; repartirlo entre quienes no publicaron cobraría la publicación,
  // así que el techo es cero. Se mira desde quien no firma, sin que nadie haya
  // votado aún.
  const page = await enLaSalaSinActivar();
  await activarCuenta(page);
  const d = await svc(page, (s) => {
    const yo = s.miNombre();
    const base = s.comicio(s.comicioActivo()).contribuciones;
    const ajenas = base.filter(p => p.estado === 'vigente' && p.firmante !== yo);
    const siguen = new Set(ajenas.slice(0, 2).map(p => p.id));
    s.enComicio(s.comicioActivo(), _c => ({ ..._c, libro: _c.libro.filter(l => l.tipo !== 'voto'), contribuciones: base.map(p => siguen.has(p.id) ? p : { id: p.id, firmada: p.firmada, estado: 'retirada' }) }));
    return { yo, vivas: s.contribucionesVivas(), techo: s.limiteEfectivo(), votos: s.actividadPropia().votosDados,
             juzgables: s.contribucionesJuzgables(), verificada: s.miCuentaActivada() };
  });
  ok(d.verificada && d.votos === 0, `${d.yo} tiene la cuenta activada, no ha votado y ya no firma nada vigente`);
  ok(d.vivas === 2, 'quedan 2 contribuciones vigentes');
  ok(d.juzgables === 2, 'quien no firmó aún alcanza a juzgar el duelo que hay');
  ok(d.techo === 0, 'pero su techo es 0: el duelo no lo juzga nadie');

  await asentado(page, 700);
  const t = await page.locator('main').innerText();
  ok(/Este comicio no llega a votarse/i.test(t), 'la sala lo dice con todas las letras');
  ok(/penalizaría a quien sí lo hizo/i.test(t), 'y explica por qué no se reparte ese voto');
  ok(!/Gracias por participar|Ya has emitido/i.test(t), 'sin darle las gracias por una participación que no ha habido');
  // Sin techo no hay cuenta, como en el Inicio: «0/0» o «0 de 0» con la barra
  // vacía sugerirían una espera sin fin.
  ok(await page.locator('main [data-contador]').count() === 0 && !/\b0 ?\/ ?0\b|\bde 0 comparaciones\b/.test(t),
     'ni cuenta «0 de 0» en su cabecera: sin techo no hay cuenta, como en el Inicio');
  await page.close();
}

console.log('\n— Y los dos Inicios dicen lo mismo que la sala —');
{
  // La comisión del Ateneo llega a la Votación con dos contribuciones: ni el
  // Inicio del Anfitrión, ni el de quien participa ni la sala invitan a votar o
  // cuentan «0 / 0». La invitación al Anfitrión es la descripción del botón que
  // cambia de modo, que solo se oye.
  const page = await ir('Anfitrión', 'Votación');
  const d = await svc(page, (s) => ({ entra: s.entrarEnComicio('5'), fase: s.fase(), vivas: s.contribucionesVivas() }));
  ok(d.entra && d.fase === 'Publicación' && d.vivas === 2,
     `la comisión del Ateneo está en ${d.fase} con ${d.vivas} contribuciones vigentes`);
  await page.getByRole('button', { name: /hasta que cambie la fase$/ }).click();
  await asentado(page, 800);
  const texto = async () => (await page.locator('main').innerText()).replace(/\s+/g, ' ');
  const alModo = page.getByRole('button', { name: /Cambiar al modo participación/ });
  const suyo = await texto(), invitacion = await descripcionDe(alModo);
  ok(await svc(page, (s) => s.fase() === 'Votación' && s.limiteEfectivo() === 0),
     'con «Siguiente fase» llega a la Votación con el techo a cero');
  ok(/no llega a votarse/i.test(suyo) && /no llega a votarse/i.test(invitacion) && !/también puedes votar/i.test(invitacion),
     `el Inicio del Anfitrión dice que no llega a votarse, y no le invita a votar: «${invitacion}»`);

  await alModo.click();
  await quieto(page);
  const panel = await texto();
  ok(/no llega a votarse/i.test(panel), 'el Inicio del modo participación dice que no llega a votarse');
  ok(!/\b0 ?\/ ?0\b/.test(panel), 'sin contar «0/0»');
  // Lo dice «Ahora», arriba; la tarjeta de los votos no lo repite palabra por
  // palabra, sino lo que pasa con ellos.
  const veces = panel.match(/no llega a votarse/gi).length;
  ok(veces === 1 && panel.includes('Tus votos No hay ninguno que emitir en este comicio.'),
     `y lo dice una vez (${veces}): la tarjeta de los votos, «No hay ninguno que emitir en este comicio.»`);

  await page.goto(URL + '/#/votar'); await quieto(page);
  const enLaSalaSinTecho = await texto();
  ok(/Este comicio no llega a votarse/i.test(enLaSalaSinTecho), 'y la sala lo dice igual');
  ok(await page.locator('main [data-contador]').count() === 0 && !/\b0 ?\/ ?0\b|\bde 0 comparaciones\b/.test(enLaSalaSinTecho),
     'sin contar «0 de 0» en su cabecera');

  // A quien firmó una no se le sirve la otra: con el techo a cero no la juzga
  // nadie.
  const firmante = await svc(page, (s) => {
    const autor = s._contribucionesNumeradas().find(p => !p.retirada).firmante;
    s.enMiembro(s.casaActiva(), autor, m => ({ ...m, alta: { ...m.alta, estado: 'VERIFICADA' } }));
    s._sesion.update(z => ({ ...z, nombre: autor }));
    return { autor, juzgables: s.contribucionesJuzgables(), techo: s.limiteEfectivo() };
  });
  await dosFotogramas(page);
  const sala = await texto();
  ok(firmante.juzgables === 1 && firmante.techo === 0 && /Este comicio no llega a votarse/i.test(sala)
     && await page.locator('main [data-duelo]').count() === 0,
     `y a quien firmó una de las dos (${firmante.autor}), sin servirle la otra`);

  // Ni su Inicio le promete unos votos que no habrá. Y al concluir, ni su sala
  // ni Referentes achacan a nadie que no se votara, ni su Inicio le anuncia las
  // de mayor consenso, que sin votos no hay.
  const en = async (ruta) => { await page.goto(URL + ruta); await quieto(page); return texto(); };
  const suInicio = await en('/#/panel');
  ok(/Su puesto se publicará con la clasificación, el [^.]+, sin votos\./.test(suInicio) && !/Sus votos y su puesto/.test(suInicio),
     `  su Inicio le anuncia el puesto de la suya, y no sus votos: «${suInicio.match(/Consulta tu contribución firmada\.[^.]*\./)?.[0] ?? '—'}»`);
  await svc(page, (s) => s.viajarDias(s.diasDeFase()));
  const suSala = await en('/#/publicar'), referentes = await en('/#/auditoria#referentes');
  ok(suSala.includes('Nadie votó sobre ella: este comicio no llegó a votarse.'),
     `  y concluido, su sala le dice por qué no tiene votos: «${suSala.match(/[^.]* sobre ella:[^.]*\./)?.[0].trim() ?? '—'}»`);
  ok(referentes.includes('Este comicio no llegó a votarse, porque tenía menos de tres contribuciones.') && referentes.includes('Sin votación, el umbral no dice nada.')
     && !/Nadie votó|no lo alcanza/.test(referentes),
     `  y Referentes, por qué no se votó, sin comparar la participación con el umbral: «${(referentes.match(/(?:Sin votación|La participación|Este comicio no llegó|Nadie votó)[^.]*\./g) ?? ['—']).join(' ')}»`);
  const alCierre = (await en('/#/panel')).match(/El comicio ha concluido[^.]*\./)?.[0] ?? '—';
  ok(/^El comicio ha concluido: su clasificación, /.test(alCierre) && !/consenso/.test(alCierre),
     `  y su Inicio le lleva a la clasificación, y no a las de mayor consenso: «${alCierre}»`);
  await page.close();
}

// Con tres sí se vota, y puede que nadie lo haga: al concluir, a quien firmó
// una no se le dice que el sorteo la dejara fuera, sino lo que dice Referentes.
console.log('\n— Y si se pudo votar y nadie votó, no se achaca al sorteo —');
{
  const page = await ir('Anfitrión', 'Publicación');
  const d = await svc(page, (s) => {
    s.cambiarModoParticipacion(true);
    for (let i = 0; i < 2; i++) s.viajarDias(s.diasDeFase());
    return { fase: s.fase(), firmadas: s.actividadPropia().firmadas, vivas: s.contribucionesVivas(), techo: s.limiteEfectivo(), emitidos: s.bloqueSorteo().emitidos };
  });
  ok(d.fase === 'Clasificación' && d.firmadas === 1 && d.techo > 0 && d.emitidos === 0,
     `el repertorio de la Coral concluye con ${d.vivas} contribuciones, una de su Anfitriona, y ningún voto de un techo de ${d.techo}`);
  const leer = async (ruta, donde) => { await page.goto(URL + ruta); await quieto(page); return (await page.locator(donde).innerText()).replace(/\s+/g, ' ').trim(); };
  const suSala = await leer('/#/publicar', 'app-publicacion [data-sin-duelos]'), referentes = await leer('/#/auditoria#referentes', '[data-nadie-voto]');
  ok(suSala === 'Nadie votó en este comicio.' && referentes.startsWith('Nadie votó en este comicio: '),
     `su sala le dice por qué no tiene votos, como Referentes: «${suSala}» y «${referentes}»`);
  await page.close();
}
{
  // Ni si solo votó quien la firmó, a quien la suya no le sale: así acaba en la
  // DEMO quien firma y mueve el día, porque nadie más vota por el camino.
  const page = await ir('Anfitrión', 'Publicación');
  const emitidos = await svc(page, (s, atrasar) => {
    s.cambiarModoParticipacion(true); s.viajarDias(s.diasDeFase());
    const [una, otra] = s.proponerComparacion();
    atrasar(s); s.votar(una.id, otra.id); s.viajarDias(s.diasDeFase());
    return s.bloqueSorteo().emitidos;
  });
  await page.goto(URL + '/#/publicar'); await quieto(page);
  const suSala = (await page.locator('app-publicacion [data-sin-duelos]').innerText()).replace(/\s+/g, ' ').trim();
  ok(emitidos === 1 && suSala === 'Nadie votó sobre ella: solo votaste tú, y la tuya no entra en tu propio sorteo.',
     `  y con un solo voto, el de quien la firmó, tampoco: «${suSala}»`);
  await page.close();
}

// Sin ninguna contribución vigente no hay votación ni clasificación: nadie las
// anuncia. Primero, a una cuenta del censo sin activar, a la que activarla no le
// abriría la sala; luego, cerrada la votación, a la misma activada y a su
// Anfitrión. La lista se congeló sin ninguna (`candidatos`): con tres o más, el
// comicio se pudo votar, aunque un olvido se las llevara después.
console.log('\n— Sin ninguna contribución, nadie anuncia una votación ni una clasificación —');
{
  const page = await ir('Participante', 'Votación');
  const texto = async () => (await page.locator('main').innerText()).replace(/\s+/g, ' ');
  const d = await svc(page, (s) => {
    s.enComicio(s.comicioActivo(), _c => ({ ..._c, congelacion: { ..._c.congelacion, candidatos: 0 }, libro: _c.libro.filter(l => l.tipo !== 'voto'), contribuciones: (base => base.map(p => ({ id: p.id, firmada: p.firmada, estado: 'retirada' })))(_c.contribuciones) }));
    return { vivas: s.contribucionesVivas(), sin: s.sinClasificacion(), verificada: s.miCuentaActivada() };
  });
  ok(d.vivas === 0 && d.sin && !d.verificada, 'la asamblea se queda sin contribuciones vigentes, ante una cuenta de su censo sin activar');
  await asentado(page, 500);
  const panel = await texto();
  ok(panel.includes('Tus votos Este comicio no llega a votarse: no tiene ninguna contribución vigente, y hacen falta tres, porque cada cual compara dos que no son la suya.')
     && !/La sala se abrirá en cuanto actives tu cuenta/.test(panel),
     'su tarjeta de los votos dice que no llega a votarse, y no que activar la cuenta le abra la sala');
  ok(panel.includes('Introdúcelo para activar tu cuenta, que vale para los comicios de la casa que te alcanzan.'),
     `  y la de activar la cuenta no le promete votar en este: «${panel.match(/Introdúcelo[^.]*\./)?.[0] ?? '—'}»`);
  ok(panel.includes('No tienes ninguna contribución firmada en este comicio, que no tiene ninguna vigente.') && !/La lista de las demás se publicará/.test(panel),
     'y la de su contribución no le remite a las de los demás');
  await page.goto(URL + '/#/votar'); await quieto(page);
  const sala = await texto();
  ok(/Este comicio no llega a votarse/.test(sala) && !/para poder votar|retirada/.test(sala) && await page.locator('main app-activar-cuenta').count() === 0,
     'la sala lo dice igual, sin pedirle su código para votar');
  await page.goto(URL + '/#/auditoria#referentes'); await quieto(page);
  const ref = await texto();
  ok(/Este comicio no tendrá clasificación/.test(ref) && !/La clasificación aún no se ha publicado|se publicará igual/.test(ref)
     && await page.locator('app-referentes app-muestra').count() === 0,
     'Referentes no anuncia una clasificación ni enseña el ejemplo de su tabla');

  // Cerrada la votación, activada la cuenta.
  await page.goto(URL + '/#/panel'); await quieto(page);
  ok(await activarCuenta(page), 'activa su cuenta');
  await svc(page, (s) => s.viajarDias(s.diasDeFase())); await asentado(page, 800);
  ok(await svc(page, (s) => s.fase() === 'Clasificación' && s.sinClasificacion()), 'y el comicio concluye sin clasificación');
  const cerrado = await texto();
  ok(cerrado.includes('El comicio concluyó sin clasificación: no tenía ninguna contribución vigente que ordenar.')
     && !/Ver los Referentes|ha concluido: su clasificación/.test(cerrado),
     '«Ahora» lo dice, sin llevar a los Referentes');
  ok(cerrado.includes('que concluyó sin ninguna vigente') && !/Puedes leer las de los demás/.test(cerrado),
     'y la tarjeta de su contribución no le remite a las de los demás');
  await page.goto(URL + '/#/votar'); await quieto(page);
  const salaCerrada = await texto();
  ok(/Se cerró sin clasificación el .+?: no tenía ninguna contribución vigente/.test(salaCerrada) && !/ya es pública y auditable/.test(salaCerrada)
     && await page.getByRole('link', { name: 'Volver a Inicio' }).count() === 1,
     'la sala dice que se cerró sin ella y lleva al Inicio');
  await page.goto(URL + '/#/mi-perfil'); await quieto(page);
  const etiqueta = (await page.locator('main [data-dato="comparaciones"] [data-etiqueta]').innerText()).trim();
  ok(etiqueta === 'Comparaciones: el comicio no llegó a votarse', `y el perfil lo cuenta en pasado: «${etiqueta}»`);
  await page.goto(URL + '/#/auditoria#referentes'); await quieto(page);
  const participacion = (await page.locator('app-referentes [data-participacion]').innerText()).replace(/\s+/g, ' ');
  ok(participacion.includes('Sin clasificación, el umbral no dice nada.') && !/lo alcanz/.test(participacion),
     `y la participación de Referentes no califica una clasificación que no hay: «${participacion}»`);
  await page.close();

  // El Inicio del Anfitrión, igual.
  const anfitrion = await ir('Anfitrión', 'Votación');
  await svc(anfitrion, (s) => { s.enComicio(s.comicioActivo(), _c => ({ ..._c, contribuciones: (base => base.map(p => ({ id: p.id, firmada: p.firmada, estado: 'retirada' })))(_c.contribuciones) })); s.viajarDias(s.diasDeFase()); });
  await anfitrion.goto(URL + '/#/panel-anfitrion'); await quieto(anfitrion);
  const suyo = (await anfitrion.locator('main').innerText()).replace(/\s+/g, ' ');
  ok(/Concluyó sin clasificación: no tenía ninguna contribución vigente que ordenar/.test(suyo) && !/Su clasificación es pública/.test(suyo),
     'el Inicio del Anfitrión dice que concluyó sin clasificación, no que la suya sea pública');
  await anfitrion.close();
}

console.log('\n— Una retirada ajena no devuelve votos ya consumidos —');
{
  const page = await enLaSalaSinActivar();
  await svc(page, s => {
    s.enMiembro(s.casaActiva(), s.miNombre(), m => ({ ...m, alta: { ...m.alta, estado: 'VERIFICADA' } }));
    s.enComicio(s.comicioActivo(), _c => ({ ..._c, config: { ..._c.config, votosPorParticipante: 2 }, congelacion: _c.congelacion && { ..._c.congelacion, ratio: 2 } }));
  });
  const r = await svc(page, (s, atrasar, atrasarSala, olvidarComo) => {
    const yo = s.miNombre();
    const primero = s.proponerComparacion();
    // El duelo llega sin firmas: el autor, de la lista entera.
    const autor = primero.map(p => s._contribucionesNumeradas().find(x => x.id === p.id).firmante)
      .find(a => s.cuentasDe(s.casaActiva())[a]?.rol === 'Participante');
    atrasar(s);
    const voto1 = s.votar(primero[0].id, primero[1].id) === 'ok';
    const segundo = s.proponerComparacion();
    atrasar(s);
    const voto2 = s.votar(segundo[0].id, segundo[1].id) === 'ok';
    const antes = s.actividadPropia().votosDados;
    if (!autor) throw Error('Falta un autor participante en el caso de prueba');
    const olvido = olvidarComo(s, autor);
    return { voto1, voto2, olvido, antes, despues: s.actividadPropia().votosDados,
      actas: s.comicio(s.comicioActivo()).libro.filter(l => l.tipo === 'voto' && l.votante === yo).length,
      techo: s.limiteEfectivo(), bloqueado: s.proponerComparacion() === null };
  });
  ok(r.voto1 && r.voto2 && r.olvido, 'dos votos válidos y la retirada real de otra persona');
  ok(r.antes === 2 && r.despues === 2 && r.actas === 2, 'los dos votos siguen consumidos y siguen en el acta');
  ok(r.techo === 2 && r.bloqueado, 'el tercer voto continúa bloqueado tras la retirada');
  await svc(page, s => s.enComicio(s.comicioActivo(), _c => ({ ..._c, config: { ..._c.config, votosPorParticipante: 1 }, congelacion: _c.congelacion && { ..._c.congelacion, ratio: 1 } })));
  await page.goto(URL + '/#/votar'); await quieto(page);
  const texto = await page.locator('main').innerText();
  ok(/Has emitido 2 votos, y ahora el techo es 1/.test(texto),
    'si el techo baja por debajo de lo ya emitido, la sala conserva las dos cifras sin devolver votos');
  // El Inicio lo explica igual, en vez de dar por juzgada «la única que cabe»
  // con la barra al doble de su largo.
  await page.goto(URL + '/#/panel'); await quieto(page);
  const inicio = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
  const barra = await page.locator('main [data-avance] > div').evaluate((d) => d.style.width).catch(() => '');
  ok(/Has emitido 2 votos, y ahora el techo es 1: bajó al retirarse otras contribuciones, pero tus votos siguen contando/.test(inicio)
     && !/el único duelo que cabe/.test(inicio) && barra === '100%',
     `y el Inicio lo explica como la sala, con la barra llena y no más: ${barra}`);
  await page.close();
}

// Si las retiradas lo dejan a cero después de votar, tampoco hay cuenta: «1/0»
// dice menos que nada. El Inicio no promete otro voto ni repite el aviso.
console.log('\n— Quien ya votó, si el techo cae a cero: ni «1/0» ni el aviso dos veces —');
{
  const page = await enLaSalaSinActivar();
  const r = await svc(page, (s, atrasar) => {
    s.enMiembro(s.casaActiva(), s.miNombre(), m => ({ ...m, alta: { ...m.alta, estado: 'VERIFICADA' } }));
    const par = s.proponerComparacion();
    atrasar(s);
    const voto = s.votar(par[0].id, par[1].id) === 'ok';
    let vivas = 0;
    s.enComicio(s.comicioActivo(), _c => ({ ..._c, contribuciones: (l => l.map(p => p.estado === 'vigente' && vivas++ < 2 ? p : { id: p.id, firmada: p.firmada, estado: 'retirada' }))(_c.contribuciones) }));
    return { voto, emitidos: s.actividadPropia().votosDados, vivas: s.contribucionesVivas(), techo: s.limiteEfectivo() };
  });
  ok(r.voto && r.emitidos === 1 && r.vivas === 2 && r.techo === 0,
     `un voto emitido, y luego quedan ${r.vivas} vigentes: el techo cae a ${r.techo}`);
  await page.goto(URL + '/#/votar'); await quieto(page);
  const sala = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
  // Para quien votó sí se votó: la sala no le dice que no llega a votarse.
  ok(/Ya has emitido tu voto/.test(sala) && /Has emitido un voto, y ahora el techo es 0: bajó al retirarse otras contribuciones, pero tu voto sigue contando/.test(sala)
     && !/no llega a votarse/.test(sala) && await page.locator('main [data-contador]').count() === 0 && !/\b1 ?\/ ?0\b|\bde 0 comparaciones\b/.test(sala),
     'la sala le da su voto por emitido y dice que el techo cayó, sin contar «0 de 0» ni decir que no llega a votarse');
  await page.goto(URL + '/#/panel'); await quieto(page);
  const panel = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
  ok(panel.match(/Ya no caben más votos en este comicio/g)?.length === 1 && !/no llega a votarse/.test(panel)
     && panel.includes('Tus votos No queda ninguno más por emitir. El que ya has emitido se publicará al cerrarse la votación.'),
     'el Inicio dice una vez que ya no caben más, y la tarjeta de los votos, cuándo se publica el emitido');
  await page.goto(URL + '/#/mi-perfil'); await quieto(page);
  const perfil = await page.evaluate(() => {
    const dato = document.querySelector('main [data-dato="comparaciones"]');
    return [dato?.querySelector('[data-cifra]')?.textContent.trim(), dato?.querySelector('[data-etiqueta]')?.textContent.trim()];
  });
  ok(perfil[0] === '1' && perfil[1] === 'Comparaciones: ya no caben más', `y el perfil tampoco cuenta «1/0»: «${perfil.join(' · ')}»`);
  // A quien firmó y no ha votado tampoco se le dice que no se vota: los votos
  // ya emitidos cuentan, y su contribución pudo recibirlos.
  const autor = await svc(page, (s) => {
    const { firmante } = s._contribucionesNumeradas().find(p => !p.retirada);
    s.enMiembro(s.casaActiva(), firmante, m => ({ ...m, alta: { ...m.alta, estado: 'VERIFICADA' } }));
    s.enComicio(s.comicioActivo(), _c => ({ ..._c, libro: _c.libro.filter(l => l.tipo !== 'voto' || l.votante !== firmante) }));
    s._sesion.update(z => ({ ...z, nombre: firmante }));
    return s.actividadPropia().votosDados === 0 && s.miContribucion() ? firmante : null;
  });
  const suyas = [];
  for (const ruta of ['/#/votar', '/#/publicar', '/#/panel']) {
    await page.goto(URL + ruta); await quieto(page);
    suyas.push((await page.locator('main').innerText()).replace(/\s+/g, ' '));
  }
  ok(!!autor && suyas.every((t) => /Ya no caben más votos en este comicio/.test(t) && !/no llega a votarse|sin votos/.test(t)),
     `a ${autor}, que firmó y no ha votado, ni las salas ni su Inicio le dicen que no se vota: ya no caben más votos`);
  await page.close();
}

console.log('\n— El libro dice el techo que rigió, y en él nadie lo pasa —');
{
  // Ni el reparto rehecho ni las reglas del sorteo (que ningún emparejamiento
  // se repita y que nadie juzgue en causa propia) cuentan los votos de cada
  // cual: sin el techo escrito en un documento sellado, quien auditara no
  // sabría con qué compararlos.
  const page = await ir('Participante', 'Clasificación');
  const d = await svc(page, (s) => ({ csv: s.sellado('comparaciones').csv, ratio: s.comicio(s.comicioActivo()).congelacion.ratio,
    vigentes: s.comicio(s.comicioActivo()).congelacion.candidatos }));
  const cabecera = d.csv.split('\n').filter(l => l.startsWith('#')).join('\n');
  const dice = cabecera.match(/techo de votos por votante, común a todo el censo: (\d+), con la ratio de (\d+) fijada al abrirse la Votación y (\d+) contribuciones vigentes/);
  const techo = Number(dice?.[1]);
  const votos = new Map();
  for (const l of d.csv.split('\n').filter(l => !l.startsWith('#')).slice(1)) {
    const [, , , accion, votante] = l.split('","');
    if (accion?.startsWith('Gana ')) votos.set(votante, (votos.get(votante) ?? 0) + 1);
  }
  const mas = Math.max(...votos.values());
  ok(!!dice && Number(dice[2]) === d.ratio && Number(dice[3]) === d.vigentes && techo === Math.min(d.ratio, (d.vigentes - 1) * (d.vigentes - 2) / 2),
     `la cabecera del libro lo dice: «${dice?.[0] ?? 'nada'}»`);
  ok(votos.size > 1 && mas <= techo, `y ninguno de sus ${votos.size} votantes pasa de ${techo} votos: el que más, ${mas}`);
  ok(!/desde el acta \d+ del registro administrativo .*el techo baja/.test(cabecera), 'sin olvidos en la Votación, el techo no cambió, y no dice que bajara');
  await page.close();
}
{
  // Un olvido en plena Votación se lleva una contribución, y con tres el techo
  // lo da el reparto de quien firma: baja de 1 a 0. La cabecera lo dice, con
  // el acta que lo bajó.
  const page = await ir('Participante', 'Publicación');
  const d = await svc(page, (s, atrasarDuelo, atrasarSala, olvidarComo) => {
    s.viajarDias(s.diasDeFase());
    const antes = s.limiteEfectivo(), fase = s.fase();
    const hecho = olvidarComo(s, 'Nuria Cano');
    const tras = s.limiteEfectivo();
    s.viajarDias(s.diasDeFase());
    return { antes, fase, hecho, tras, final: s.fase(), csv: s.sellado('comparaciones').csv, registro: s.sellado('administracion').csv };
  });
  const cabecera = d.csv.split('\n').filter(l => l.startsWith('#')).join('\n');
  const baja = cabecera.match(/desde el acta (\d+) del registro administrativo \((\d{2}\/\d{2}\/\d{4}) (\d{2}:\d{2}:\d{2}) UTC\), con 2 contribuciones vigentes, el techo baja a 0/);
  const acta = baja && d.registro.split('\n').find(l => l.startsWith(`"${baja[1]}",`));
  ok(d.fase === 'Votación' && d.hecho && d.antes === 1 && d.tras === 0 && d.final === 'Clasificación',
     `en la Votación de la Coral, el olvido de una autora baja el techo de ${d.antes} a ${d.tras}, y el comicio concluye`);
  ok(/techo de votos por votante, común a todo el censo: 1, con la ratio de \d+ fijada al abrirse la Votación y 3 contribuciones vigentes/.test(cabecera)
     && !!acta && acta.includes(`"${baja[2]}","${baja[3]}"`) && /Ejerce el derecho al olvido/.test(acta),
     `y la cabecera del libro dice el techo de la apertura y desde qué acta bajó: «${baja?.[0] ?? 'nada'}»`);
  await page.close();
}

// Concluido el comicio, lo votado se cuenta sobre el techo de la apertura, el
// que mide también la factura. Con el de hoy, tras un olvido que se lleva una
// contribución, quien votó tres de tres leería «3/1», como si hubiera pasado
// del techo; y si solo votó quien se fue, el perfil diría que el comicio no
// llegó a votarse. Que la Configuración cuente el que rigió lo mira `ratio`.
console.log('\n— Concluido, un olvido no mueve el techo sobre el que se cuenta lo votado —');
for (const [cuando, caso, esperado] of [
  ['en plena Votación', { cuarta: true, votan: 'Rosa Iglesias', enPlena: true }, '3 de 3'],
  ['tras el cierre', { cuarta: true, votan: 'Rosa Iglesias' }, '3 de 3'],
  ['tras el cierre, de la única que había votado', { votan: 'Nuria Cano' }, '0 de 1']
]) {
  // La Coral, con sus tres contribuciones o con una cuarta, que sube el techo
  // de uno a tres.
  const page = await ir('Anfitrión', 'Publicación');
  const d = await svcCon(page, (s, { cuarta, votan, enPlena }, atrasarDuelo, atrasarSala, olvidarComo) => {
    const suya = s._sesion();
    const como = (nombre, hacer) => { s._sesion.set({ ...suya, nombre, puesto: 'Participante' }); hacer(); s._sesion.set(suya); };
    if (cuarta) como('Ismael Prat', () => { s.abrirSalaDeFirma(); atrasarSala(s); s.publicar('Abramos un ensayo al mes a quien quiera escuchar.'); });
    s.viajarDias(s.diasDeFase());
    const techo = s.limiteEfectivo();
    como(votan, () => {
      for (let par = s.proponerComparacion(); par; par = s.proponerComparacion()) { atrasarDuelo(s); s.votar(par[0].id, par[1].id); }
    });
    if (enPlena) olvidarComo(s, 'Nuria Cano');
    s.viajarDias(s.diasDeFase());
    if (!enPlena) olvidarComo(s, 'Nuria Cano');
    return { techo, hoy: s.limiteEfectivo(), fase: s.fase(), emitidos: s.actividadPropia().votosDados };
  }, caso);
  await page.goto(URL + '/#/panel'); await quieto(page);
  const inicio = await page.locator('main [data-cuenta-oida]').innerText().catch(() => 'sin cuenta');
  await page.goto(URL + '/#/mi-perfil'); await quieto(page);
  const dato = page.locator('main [data-dato="comparaciones"]');
  const [cifra, rotulo] = [(await dato.locator('[data-cifra]').innerText()).trim(), (await dato.locator('[data-etiqueta]').innerText()).trim()];
  ok(d.fase === 'Clasificación' && d.hoy < d.techo && esperado === `${d.emitidos} de ${d.techo}` && inicio === esperado
     && cifra === esperado.replace(' de ', '/') && rotulo === 'Comparaciones',
     `con un olvido ${cuando}, el techo de hoy es ${d.hoy}, y se votó con ${d.techo}: el Inicio cuenta «${inicio}», y el perfil, «${cifra} · ${rotulo}»`);
  await page.close();
}

// Hasta que la lista se congela no hay techo (cambiaría con cada firma): antes
// de la Votación se da el máximo del comicio, dicho como máximo, y no «0/0».
console.log('\n— Antes de congelarse la lista, el perfil da el máximo y no un techo a medias —');
for (const [fase, fijado] of [['Registro', false], ['Publicación', false], ['Votación', true]]) {
  const page = await ir('Participante', fase, '/#/mi-perfil');
  const d = await page.evaluate(() => {
    const dato = document.querySelector('main [data-dato="comparaciones"]');
    return { rotulo: dato?.querySelector('[data-etiqueta]')?.textContent.trim() ?? '', cifra: dato?.querySelector('[data-cifra]')?.textContent.trim() ?? '' };
  });
  const s = await svc(page, (s) => ({ techo: s.limiteEfectivo(), maximo: s.config().votosPorParticipante, emitidos: s.actividadPropia().votosDados }));
  const esperada = `${s.emitidos}/${fijado ? s.techo : s.maximo}`;
  ok(d.cifra === esperada && /como mucho/.test(d.rotulo) === !fijado,
     `${fase}: «${d.cifra} · ${d.rotulo}»${fijado ? ', el techo común' : `, y no el techo de la lista a medio hacer (${s.techo})`}`);
  await page.close();
}

await fin();
