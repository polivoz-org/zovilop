// Los cinco roles comparten una sola correspondencia. Es también el canal de
// denuncia: si fallara, nadie podría quejarse de su Anfitrión al servicio.
//
// Una pantalla y una ruta: solo el guardián distingue a quien está en una casa
// del personal del servicio, que no pertenece a ninguna.
import { URL, svc, svcCon, comp, abrirNavegador, quieto, asentado, volverAEntrar, descripcionDe, desplegarCasa } from './comun.mjs';

const { ok, ir, nuevaSesion, fin } = await abrirNavegador({ width: 1400, height: 1100 });

// Escribe en el redactor abierto y envía. Devuelve lo que dice la página al
// cerrarse, con el aviso de lo enviado.
const enviar = async (page, texto) => {
  const redactor = page.locator('app-redaccion');
  await redactor.locator('textarea').fill(texto);
  await redactor.getByRole('button', { name: 'Enviar', exact: true }).click();
  await redactor.waitFor({ state: 'detached' });
  return page.locator('body').innerText();
};

// A quien tiene la sesión le escribe alguien de su casa: los mensajes se ponen
// por detrás, como si llegaran mientras mira otra pantalla.
const llegan = async (page, cuerpos) => {
  await svcCon(page, (s, cuerpos) => s.enCasa(s.casaActiva(), c => ({ ...c, correo: [...c.correo, ...cuerpos.map((cuerpo, i) => ({ id: `prueba-${c.correo.length + i}`,
    de: { miembro: 'Juan Pérez' }, para: { miembro: s.miNombre() }, grupo: 'gestores', cuerpo, enviado: Date.now() + i, escrita: Date.now() }))] })), cuerpos);
  await quieto(page);
};

// Sin grupo elegido, el directorio abre por la primera instancia de quien mira,
// la del canal de denuncia de la ayuda (lo compara `ayudarol`): Participante,
// los Gestores; Gestor, el Anfitrión que lo nombró; Anfitrión, los Técnicos;
// Técnico, la Dirección. En ese grupo tiene que haber a quien escribir.
console.log('\n— Los cinco roles llegan a la misma pantalla, y su directorio abre por quien le sirve a cada uno —');
for (const [rol, fase, esperada] of [['Participante', 'Votación', /Gestores/], ['Gestor', 'Verificación', /^Anfitrión$/],
                                     ['Anfitrión', 'Registro', /Técnicos/], ['Técnico', null, /Dirección/],
                                     ['Propietario', null, /Técnicos/]]) {
  const page = await ir(rol, fase, '/#/comunicacion');
  const url = page.url().split('#')[1];
  ok(url === '/comunicacion', `${rol}: entra en /comunicacion`);
  const t = await page.locator('main').innerText();
  ok(/Recibidos/i.test(t) && /Enviados/i.test(t), `${rol}: ve su buzón`);
  ok(await page.locator('main a[data-vista="buzon"]').getAttribute('aria-current') === 'page',
     `${rol}: y es por el buzón por donde entra`);
  await page.getByRole('link', { name: 'Directorio', exact: true }).click(); await quieto(page);
  const h2 = await page.locator('[data-directorio] h2').first().innerText();
  ok(esperada.test(h2), `${rol}: el directorio abre en «${h2}»`);
  // El foco va al título, y al oído dice qué se ha abierto.
  const foco = await page.evaluate(() => ({ en: document.activeElement?.tagName, dice: document.activeElement?.textContent.trim() }));
  ok(foco.en === 'H1' && foco.dice === `Comunicación: Directorio, ${h2}`, `${rol}: y el título, con el foco, lo dice al oído: «${foco.dice}»`);
  const sobres = await page.getByRole('button', { name: /^Escribir a / }).count();
  ok(sobres > 0, `${rol}: y ahí tiene a quién escribir (${sobres})`);
  await page.close();
}

// Una casa tiene un solo Anfitrión: su pestaña, su título y el canal por el que
// se le escribe lo nombran en singular, como «Escribir al Anfitrión». Solo el
// directorio del personal del servicio, que abarca todas las casas, tiene
// Anfitriones.
console.log('\n— Desde una casa se escribe al Anfitrión; la Dirección, a los Anfitriones —');
for (const [rol, fase, nombre] of [['Gestor', 'Verificación', 'Anfitrión'], ['Participante', 'Votación', 'Anfitrión'],
                                   ['Anfitrión', 'Registro', 'Anfitrión'], ['Propietario', null, 'Anfitriones']]) {
  const page = await ir(rol, fase, '/#/comunicacion#anfitrion');
  const pestana = (await page.locator('[data-directorio] [aria-current="page"]').innerText()).trim();
  const titulo = (await page.locator('[data-directorio] h2').innerText()).trim();
  ok(pestana === nombre && titulo === nombre, `${rol}: la pestaña y el título dicen «${nombre}»: «${pestana}», «${titulo}»`);
  if (rol === 'Anfitrión') {
    ok(/El Anfitrión de esta casa eres tú/.test(await page.locator('[data-directorio]').innerText()),
       'Anfitrión: y su pestaña le dice que es él');
    await page.close();
    continue;
  }
  await page.getByRole('button', { name: /^Escribir a / }).first().click();
  await page.locator('dialog[open]').waitFor();
  // El punto medio va pegado a lo anterior con un espacio que no parte renglón.
  const canal = (await page.locator('dialog[open] [data-canal]').textContent())?.replace(/\s+/g, ' ').trim();
  ok(canal === `${nombre} · Comicios de la casa y quejas sobre los Gestores`, `${rol}: y el redactor dice el canal igual: «${canal}»`);
  if (rol === 'Propietario') {
    await page.keyboard.press('Escape');
    await page.close();
    continue;
  }
  // Lo enviado lleva el nombre del canal, y se dice igual que la pestaña.
  const cuerpo = `Consulta sobre el calendario (${rol}).`;
  await enviar(page, cuerpo);
  await page.getByRole('link', { name: /^Buzón/ }).click(); await quieto(page);
  await page.getByRole('button', { name: /^Enviados/ }).click(); await asentado(page, 400);
  const fila = (await page.locator('[data-mensaje]').filter({ hasText: cuerpo }).innerText()).replace(/\s+/g, ' ');
  ok(/(^|\s)Anfitrión(\s|$)/i.test(fila) && !/Anfitriones/i.test(fila), `${rol}: y en «Enviados», el canal es «Anfitrión»: «${fila}»`);
  await page.close();
}

console.log('\n— Nadie se escribe a sí mismo, ni a quien ya no está —');
{
  const page = await ir('Propietario', null, '/#/comunicacion#propietario');
  const t = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
  ok(await page.getByRole('button', { name: /^Escribir a la Dirección/ }).count() === 0,
     'la Dirección no se ofrece a sí misma como destinataria');
  ok(/eres tú/.test(t) && /buzón de recibidos/.test(t),
     'y el grupo vacío dice por qué: esa instancia es ella, y lo suyo le llega al buzón');
  const r = await svc(page, (s) => {
    const antes = s.mensajesDelServicio().length;
    const admitido = s.enviar(s.miNombre(), 'Nota para mí.', 'propietario') === 'ok';
    return { admitido, motivo: s.motivoSinEnviar(s.miNombre(), 'Nota para mí.'), antes, despues: s.mensajesDelServicio().length };
  });
  ok(r.admitido === false && r.despues === r.antes && r.motivo === 'a-uno-mismo',
     `y el servicio no lo admite aunque se le pida por detrás, y dice por qué: «${r.motivo}»`);
  await page.close();
}
{
  const page = await ir('Participante', 'Votación');
  const r = await svc(page, (s) => {
    const antes = s.casa(s.casaActiva()).correo.length;
    const admitido = s.enviar(s.miNombre(), 'Recordatorio.', 'participantes') === 'ok';
    // Una identidad olvidada ya no tiene buzón: nadie lo leería.
    const olvidada = s.enviar('Identidad olvidada', 'Hola.', 'participantes') === 'ok';
    const motivo = s.motivoSinEnviar('Identidad olvidada', 'Hola.');
    // Ni a un nombre que no es de nadie, ni a alguien de otra casa: lo guardado
    // aquí solo lo leen esta casa y el personal del servicio.
    const aqui = new Set(s.censoDeLaCasaDe(s.casaActiva()).map(u => u.nombre));
    const deOtraCasa = Object.values(s._casas()).flatMap(d => d.miembros
      .filter(m => !m.olvidado && m.rol !== 'Técnico').map(m => m.nombre))
      .find(n => !aqui.has(n));
    const sinNadie = ['Destino de prueba', deOtraCasa].map(para => ({
      para, enviado: s.enviar(para, 'Hola.', 'participantes') === 'ok', motivo: s.motivoSinEnviar(para, 'Hola.') }));
    // Del censo de dentro: al Participante no se le sirve entero.
    const ajeno = s.enviar(s.censoDeLaCasaDe(s.casaActiva()).find(u => u.nombre !== s.miNombre()).nombre, 'Hola.', 'participantes') === 'ok';
    return { admitido, olvidada, motivo, sinNadie, ajeno, antes, despues: s.casa(s.casaActiva()).correo.length };
  });
  ok(r.admitido === false, 'un Participante tampoco se escribe a sí mismo');
  ok(r.olvidada === false && r.motivo === 'a-quien-ya-no-esta',
     `ni a una identidad olvidada, aunque se le pida por detrás: «${r.motivo}»`);
  ok(r.sinNadie.length === 2 && !!r.sinNadie[1].para
     && r.sinNadie.every(x => x.enviado === false && x.motivo === 'a-quien-no-lo-leeria'),
     `ni a quien no lo leería: ${r.sinNadie.map(x => `«${x.para}» (${x.motivo})`).join(' ni ')}`);
  ok(r.ajeno === true && r.despues === r.antes + 1,
     'y a cualquier otro de su casa sí, como siempre: la guarda no cierra nada más');
  await page.close();
}
{
  // Y la pantalla no la ofrece. En la Asamblea general, con su censo ya fijado,
  // quien se va deja su fila como «Identidad olvidada»; sin cuenta, el servicio
  // la serviría como la de cualquiera sin ficha, que es de Participante, y la
  // pestaña de Participantes la pondría entre los destinatarios.
  const page = await ir('Participante', 'Votación');
  const seVa = await svc(page, (s) => ({ quien: s.miNombre(), olvido: s.ejercerElOlvido() === 'ok' }));
  await volverAEntrar(page, 'Gestor', 'Votación');
  await page.goto(URL + '/#/comunicacion#participantes'); await quieto(page);
  const enElCenso = await svc(page, (s) => s.censoDelComicio(s.comicioActivo()).some(u => u.nombre === 'Identidad olvidada'));
  const destinos = await page.getByRole('button', { name: /^Escribir a / })
    .evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label')));
  ok(seVa.olvido && enElCenso, `${seVa.quien} se va, y su fila queda en el censo de la asamblea como «Identidad olvidada»`);
  ok(destinos.length > 0 && !destinos.includes('Escribir a Identidad olvidada'),
     `y la pestaña de Participantes no la ofrece entre sus ${destinos.length} destinatarios`);
  await page.close();
}

// Quien es el único de su grupo no sale en su pestaña, y la pestaña no le dice
// que no hay nadie, sino que es él. El buzón vacío, que propone a quién
// escribir, tampoco le propone su propio grupo.
console.log('\n— Quien es el único de su grupo lee que es él, no que no hay nadie —');
for (const [rol, fase, grupo, quien] of [
  ['Gestor', 'Votación', 'gestores', /El único Gestor de esta casa eres tú/],
  ['Anfitrión', 'Votación', 'anfitrion', /El Anfitrión de esta casa eres tú/],
  ['Técnico', null, 'tecnicos', /El único Técnico del servicio eres tú/],
  ['Propietario', null, 'propietario', /La Dirección del servicio eres tú/],
]) {
  const page = await ir(rol, fase, '/#/comunicacion#' + grupo);
  const t = (await page.locator('[data-directorio]').innerText()).replace(/\s+/g, ' ');
  ok(quien.test(t) && /buzón de recibidos/.test(t) && !/No hay personas|Visita una casa/.test(t),
     `${rol}, en su pestaña: «${t.match(/[^.]*eres tú[^.]*\./)?.[0] ?? t.slice(-100)}»`);
  await page.locator('[data-vista="buzon"]').click(); await quieto(page);
  // Sin correo en ninguna casa: el buzón del personal es de todas, y el Ateneo
  // trae el sembrado.
  await svc(page, (s) => { for (const id of Object.keys(s._casas())) s.enCasa(id, _c => ({ ..._c, correo: [] })); return null; });
  await quieto(page);
  const enlace = page.locator('[data-buzon-vacio] a');
  const destino = ((await enlace.getAttribute('href')) ?? '').split('#').pop();
  ok(destino && destino !== grupo,
     `  y, de vuelta al buzón vacío, se le propone «${(await enlace.innerText()).trim()}» (#${destino}), no su grupo`);
  await page.close();
}

console.log('\n— El alcance del directorio: la casa propia, o todas —');
{
  const page = await ir('Anfitrión', 'Votación', '/#/comunicacion#gestores');   // Ateneo
  const t = await page.locator('table').first().innerText();
  ok(/María González/.test(t), 'la Anfitriona ve a la Gestora de su casa');
  ok(!/Tomás Vela/.test(t) && !/Julián Bravo/.test(t), 'y no a los de las demás');
  await page.close();
}
// El Propietario dirige el servicio, y el Técnico sin visita en curso tampoco
// está en ninguna casa: escriben a los responsables de todas (a quien solo
// participa le contestan: lo comprueba el apartado del personal, más abajo).
for (const [rol, quien] of [['Propietario', 'el Propietario'], ['Técnico', 'el Técnico, sin visita,']]) {
  const page = await ir(rol, null, '/#/comunicacion#gestores');
  const t = await page.locator('table').first().innerText();
  ok(/María González/.test(t) && /Tomás Vela/.test(t) && /Julián Bravo/.test(t), `${quien} los ve a todos`);
  ok(/Ateneo de Valdebruma/i.test(t) && /Coral de Torrecierzo/i.test(t), 'y de qué casa es cada uno');
  await page.close();
}
// Una misma persona puede administrar dos casas: cada «Escribir» dice de cuál
// y, al cerrar el mensaje abierto desde Espacios, el foco vuelve al de esa
// casa.
{
  const page = await ir('Técnico', null, '/#/espacios');
  await desplegarCasa(page, 'Club de lectura', 'Marcos Belda');
  await page.locator('tr', { hasText: 'Club de lectura' }).locator('[data-escribirle]').click();
  await page.locator('app-redaccion').getByRole('button', { name: 'Cancelar' }).click();
  await page.locator('app-redaccion').waitFor({ state: 'detached' }); await quieto(page);
  const suyos = await page.getByRole('button', { name: /^Escribir a Marcos Belda/ }).evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label')));
  const foco = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'));
  ok(new Set(suyos).size === 2 && foco === 'Escribir a Marcos Belda, de Club de lectura',
     `Marcos Belda, con dos casas, tiene dos botones de nombre distinto (${suyos.join('; ')}), y el foco vuelve al de la suya: «${foco}»`);
  await page.close();
}

console.log('\n— Escribir sigue funcionando, y llega —');
{
  const page = await ir('Anfitrión', 'Votación', '/#/comunicacion#gestores');
  const fila = page.locator('tbody tr').filter({ hasText: 'María González' }).first();
  await fila.getByRole('button').first().click(); await asentado(page, 500);
  ok(await page.locator('app-redaccion textarea').count() === 1, 'se abre el redactor');
  ok(/Mensaje enviado a María González/.test(await enviar(page, 'Recuerda cotejar las dos altas que quedan pendientes.')), 'y se envía');
  await volverAEntrar(page, 'Gestor', 'Votación');
  await page.goto(URL + '/#/comunicacion'); await quieto(page);
  ok(/Recuerda cotejar las dos altas/.test(await page.locator('main').innerText()), 'y llega a su buzón');
  await page.close();
}

console.log('\n— Lo que no se ve no viaja en el mensaje, y sus renglones sí —');
{
  // Un espacio de anchura cero dentro de un nombre lo libraría del olvido, y un
  // control de dirección pintaría al revés el buzón ajeno: el servicio los
  // quita al guardar, aunque se le pida por detrás, y conserva los saltos.
  const page = await ir('Anfitrión', 'Votación');
  const r = await svc(page, (s) => {
    const previo = s.casa(s.casaActiva()).correo;
    const para = s.censoDeLaCasaDe(s.casaActiva()).find(u => u.nombre !== s.miNombre()).nombre;
    const enviado = s.enviar(para, '  Hola, Ma\u200Bría:\n\u202Ela sala abre a las diez.\u00AD  ', 'participantes') === 'ok';
    const guardado = s.correoDe(s.casaActiva())[0]?.cuerpo;
    const soloInvisible = s.motivoSinEnviar(para, '\u200B\n\u2060');
    s.enCasa(s.casaActiva(), _c => ({ ..._c, correo: previo }));
    return { enviado, guardado, soloInvisible };
  });
  ok(r.enviado === true && r.guardado === 'Hola, María:\nla sala abre a las diez.',
     `se guarda sin lo que no se ve y con su salto: «${JSON.stringify(r.guardado)}»`);
  ok(r.soloInvisible === 'vacio', `y uno que solo trae lo que no se ve está vacío: «${r.soloInvisible}»`);
  await page.close();
}

console.log('\n— Y a la Dirección, que sigue a un clic —');
{
  // El canal de quejas va a la Dirección, que no pertenece a ninguna casa: el
  // directorio la lista sin casa, y la guarda de pertenencia no ha de rechazar
  // por eso lo que se le escribe.
  const QUEJA = 'La cuota de este mes se ha cobrado dos veces.';
  const page = await ir('Participante', 'Votación', '/#/comunicacion#propietario');

  const d = await comp(page, (ng) => {
    const r = ng.contactos();
    return { partida: ng.grupo(), cuantos: r.length, nombre: r[0]?.nombre, casa: r[0]?.casa };
  }, 'app-comunicacion');
  ok(d.partida === 'propietario', `la pestaña de la Dirección se abre al pedirla (${d.partida})`);
  ok(d.cuantos === 1 && d.nombre === 'Dirección de Zovilop',
     `y ahí solo hay un nombre al que escribir: ${d.nombre}`);
  ok(d.casa === undefined, 'que llega sin casa, porque la Dirección no es de ninguna');

  await page.getByRole('button', { name: 'Escribir a la Dirección de Zovilop' }).click(); await quieto(page);
  ok(await page.getByRole('dialog', { name: 'Escribir a la Dirección de Zovilop' }).count() === 1, 'el redactor la nombra con su artículo');
  ok(/Mensaje enviado a la Dirección de Zovilop\./.test(await enviar(page, QUEJA)), 'se envía, y el aviso lo dice');

  // Queda en el buzón de la casa de quien escribe, de donde la Dirección lee lo
  // que cada organización le escribe.
  const guardado = await svc(page, (s) => {
    const m = s.correoDe(s.casaActiva()).find(x => x.para === 'Dirección de Zovilop');
    return m ? { de: m.de, canal: m.grupo, casa: s.comicioActivo() } : null;
  });
  ok(guardado?.canal === 'propietario',
     guardado ? `queda en el buzón de la casa ${guardado.casa}, firmado por ${guardado.de}`
              : 'no queda en ningún buzón');

  await page.getByRole('link', { name: /^Buzón/ }).click(); await quieto(page);
  await page.getByRole('button', { name: /^Enviados/ }).click();
  await asentado(page, 600);
  ok((await page.locator('main').innerText()).includes(QUEJA),
     'y quien la escribe la ve en «Enviados», no solo en un aviso que se va');

  await volverAEntrar(page, 'Propietario');
  await page.goto(URL + '/#/comunicacion'); await quieto(page);
  const t = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
  ok(t.includes(QUEJA), 'y la Dirección la lee en su buzón');

  // Quién firma y de dónde viene, dentro de la tarjeta, y la casa sin mirar
  // mayúsculas: `innerText` devuelve lo pintado, y podría ir en versales.
  const tarjeta = page.locator('[data-mensaje]').filter({ hasText: QUEJA });
  const c = (await tarjeta.innerText()).replace(/\s+/g, ' ');
  ok(/Juan Bonito Bueno/.test(c) && /Ateneo de Valdebruma/i.test(c),
     'sabiendo quién la firma y de qué casa viene, que es lo que la hace útil');
  await page.close();
}

console.log('\n— Ninguna casa cierra el canal de denuncia —');
{
  // El canal del Técnico es también el de denuncia: la mensajería no se
  // apaga, porque no es una casilla de la configuración (`configPropuesta` no
  // la deja entrar), y una sesión guardada con ella no carga (`sesionValida`).
  const page = await ir('Anfitrión', 'Registro');
  const casa = await svc(page, (s) => {
    const yo = s.miRol();
    const guardada = s.configurarComicio({ mensajeria: false }) === 'ok';
    return { id: s.comicioActivo(), rol: yo, guardada, abierta: !('mensajeria' in s.config()) };
  });
  ok(casa.guardada && casa.abierta === true,
     `un ${casa.rol} que la pide cerrada guarda su configuración, y la mensajería sigue abierta`);

  await volverAEntrar(page, 'Técnico');
  const enviado = await svcCon(page, (s, [id]) => {
    s.visitarComicio(id, 'Revisión de soporte');
    return s.enviar(s.censoDeLaCasa()[0]?.nombre ?? 'Ana Ruiz', 'Aviso de soporte.', 'tecnicos', id) === 'ok';
  }, [casa.id]);
  ok(enviado === true, 'y el Técnico, de visita, escribe a quien es de ella');
  await page.close();
}

console.log('\n— El soporte se alcanza desde cualquier casa, y lo que se le escribe le llega —');
{
  // El Técnico atiende a todas las casas, no solo a la suya: su pestaña sale en
  // todas, porque es quien las despliega.
  const page = await ir('Participante', 'Publicación');   // Coral de Torrecierzo
  const fuera = await svc(page, (s) => ({
    casa: s.nombreDeLaCasa(),
    enElCenso: s._censoNumerado().filter((u) => s.estadoDeLaCuenta(u.nombre).rol === 'Técnico').length,
    enElServicio: s.censoDelServicio().filter((u) => u.cuenta.rol === 'Técnico').length,
  }));
  ok(fuera.enElCenso === 0, `el Técnico no está en el censo de ${fuera.casa}`);
  ok(fuera.enElServicio === 1, 'pero sí en el del servicio, que es de donde tiene que salir');

  await page.goto(URL + '/#/comunicacion#tecnicos'); await quieto(page);
  const listado = await page.locator('main').innerText();
  ok(/Miguel Serrano/.test(listado), 'y la casa lo lista aunque no sea suyo');
  ok(!/No hay personas con este rol/.test(listado), 'de modo que la pestaña no sale vacía');

  const enviado = await svc(page, (s) => s.enviar('Miguel Serrano', 'La sala no me carga desde ayer.', 'tecnicos') === 'ok');
  ok(enviado === true, 'el envío se admite desde una casa que no es la suya');

  await volverAEntrar(page, 'Técnico');
  const buzon = await svc(page, (s) => ({
    conectado: s.conectada(),
    mios: s.mensajesDelServicio().filter((m) => m.para === s.miNombre()).map((m) => m.organizacion + '|' + m.cuerpo),
    ajenos: s.mensajesDelServicio().filter((m) => m.para !== s.miNombre() && m.de !== s.miNombre()).length,
  }));
  ok(buzon.conectado === false, 'el Técnico entra sin ninguna casa conectada');
  ok(buzon.mios.some((m) => /no me carga/.test(m)), 'y aun así le ha llegado, sin visitar la casa');
  ok(buzon.mios.some((m) => /^Coral de Torrecierzo\|/.test(m)), 'con el nombre de la casa de la que viene');
  ok(buzon.ajenos === 0, 'y no ve correspondencia ajena, que es lo que su manual promete');

  // La Dirección tampoco: de cada casa, lo que envía o recibe (lo que
  // se le escribe lo lee, más arriba). Dirigir el servicio no abre el correo
  // de los demás.
  await volverAEntrar(page, 'Propietario');
  const direccion = await svc(page, (s) => ({
    ajenos: s.mensajesDelServicio().filter((m) => m.para !== 'Dirección de Zovilop' && m.de !== 'Dirección de Zovilop').length,
    alTecnico: s.mensajesDelServicio().some((m) => /no me carga/.test(m.cuerpo)),
  }));
  ok(!direccion.alTecnico, 'la Dirección no lee lo que una casa escribe a un Técnico');
  ok(direccion.ajenos === 0, 'ni ningún otro mensaje que no vaya ni venga de su buzón');
  await page.close();
}

console.log('\n— A quién acudir: a la Dirección, solo si el problema es un Técnico —');
{
  // El trabajo de campo es de los Técnicos (hay un solo Propietario): a la
  // Dirección se remite el Técnico y, para quejarse de un Técnico, la casa,
  // porque la Dirección es quien los nombra. Para lo demás no se propone: la
  // mala fe va a quien nombra o releva a quien la comete, y la de un Gestor, al
  // Anfitrión, que los nombra.
  const esperado = {
    Participante: { fase: 'Publicación', enlaces: [/a los Gestores$/, /al Anfitrión$/, /a los Técnicos$/, /a la Dirección$/] },
    'Gestor': { fase: 'Verificación', enlaces: [/al Anfitrión$/, /a los Técnicos$/, /a la Dirección$/] },
    'Anfitrión': { fase: 'Registro', enlaces: [/a los Técnicos$/, /a la Dirección$/] },
    'Técnico': { fase: null, enlaces: [/a la Dirección$/] },
  };
  for (const [rol, { fase, enlaces }] of Object.entries(esperado)) {
    const page = await ir(rol, fase, '/#/ayuda');
    // Los que proponen a quién escribir: «Escribir a…», «Escribir al…». No
    // «Escribir mi contribución», la despedida de la ayuda en la Publicación.
    const propuestos = await page.evaluate(() => [...document.querySelectorAll('a')]
      .filter((a) => /^Escribir al? /.test(a.textContent.trim()))
      .map((a) => a.textContent.trim()));
    ok(propuestos.length === enlaces.length,
       `al ${rol} se le proponen ${enlaces.length} destinatarios (${propuestos.length})`);
    for (const re of enlaces) {
      ok(propuestos.some((p) => re.test(p)), `  y uno de ellos cumple ${re}`);
    }
    // La prosa dice para qué es cada uno y, en su propio párrafo, que la queja
    // no la lee aquel de quien trata.
    const [prosa, quien] = (await page.locator('main [data-recurso] p').allInnerTexts()).map((p) => p.replace(/\s+/g, ' '));
    if (rol !== 'Técnico') {
      ok(/Si (?:es un Técnico|el problema es uno de ellos), (?:a )?la Dirección, que los nombra\./.test(prosa),
         `  y al ${rol} se le remite a la Dirección solo por un Técnico: «${prosa}»`);
      ok(propuestos.at(-1) === 'Escribir a la Dirección', `  y es su último recurso: ${propuestos.join(', ')}`);
    }
    ok(/solo lo leeréis tú y quien lo reciba, y no se publica\. En uso real, podría leerlo también el operador del servicio\.$/.test(quien), `  y dice quién leerá lo que escriba: «${quien}»`);
    await page.close();
  }
}

console.log('\n— La barra avisa de lo que ha llegado, y el buzón lo señala una sola vez —');
{
  const page = await ir('Gestor', 'Votación');
  // Uno solo en cada ancho: arriba en el escritorio y abajo en el teléfono.
  const sobre = page.locator('a[mensajeria]');
  const insignia = page.locator('[data-insignia-nuevos]');
  ok(await sobre.count() === 1 && await insignia.count() === 0, 'el Gestor tiene el buzón en la barra, sin nada nuevo');

  await llegan(page, ['Tengo una duda con mi código.']);
  ok(await insignia.innerText() === '1', 'la insignia cuenta uno');
  ok(await sobre.getAttribute('aria-label') === 'Comunicación: un mensaje nuevo', 'y el enlace lo dice con palabras');
  ok(await page.title() === '(1) Inicio del Gestor — Zovilop',
     `y el título de la pestaña también, para quien la tiene detrás de otra: «${await page.title()}»`);

  // Los enlaces «Escribir a…» de la ayuda y del Inicio abren el directorio: lo
  // que se lee es el buzón, y solo al enseñarse sus recibidos se da por leído.
  await page.goto(URL + '/#/comunicacion#anfitrion'); await quieto(page);
  ok(/1/.test(await page.locator('main a[data-vista="buzon"]').innerText()), 'en el directorio, la pestaña del buzón lo cuenta');
  await page.goto(URL + '/#/panel-gestor'); await quieto(page);
  ok(await insignia.count() === 1 && await insignia.innerText() === '1', 'y de vuelta en Inicio, sin haber abierto el buzón, la insignia sigue');

  await sobre.click(); await quieto(page);
  const nuevo = page.locator('[data-nuevo]');
  ok(await nuevo.count() === 1, 'en el buzón, el mensaje llega marcado como nuevo');
  ok(/uno nuevo/.test(await page.getByRole('button', { name: /^Recibidos/ }).textContent()), 'y la pestaña de recibidos lo cuenta');

  await page.goto(URL + '/#/panel-gestor'); await quieto(page);
  ok(await insignia.count() === 0, 'de vuelta en Inicio, la insignia se ha apagado');
  ok(!(await page.title()).startsWith('('), `y el título ya no cuenta nada: «${await page.title()}»`);
  await page.reload(); await quieto(page);
  ok(await insignia.count() === 0, 'y recargar no la enciende otra vez');
  await page.goto(URL + '/#/comunicacion'); await quieto(page);
  ok(await nuevo.count() === 0, 'ni el buzón vuelve a marcar como nuevo lo ya visto');

  await page.goto(URL + '/#/panel-gestor'); await quieto(page);
  await llegan(page, Array.from({ length: 10 }, (_, i) => `Duda número ${i + 1}.`));
  ok(await insignia.innerText() === '9+' && await page.title() === '(9+) Inicio del Gestor — Zovilop',
     `con diez sin leer, la insignia y el título dicen «9+»: «${await insignia.innerText()}», «${await page.title()}»`);
  await page.setViewportSize({ width: 390, height: 844 }); await asentado(page, 300);
  const abajo = page.locator('app-navegacion-inferior [data-insignia-nuevos]');
  ok(await abajo.count() === 1 && await abajo.innerText() === '9+' && await insignia.count() === 1,
     `  y en el teléfono, la de la navegación de abajo, la única: «${await abajo.count() ? await abajo.innerText() : 'sin insignia'}»`);
  await page.close();
}

console.log('\n— Entre Participantes, en plena Votación, el redactor dice lo que el correo no es —');
{
  const page = await ir('Participante', 'Votación', '/#/comunicacion#participantes');
  await page.getByRole('button', { name: /^Escribir a / }).first().click();
  await page.locator('dialog[open]').waitFor();
  const advertencia = page.locator('dialog[open] [data-advertencia]');
  ok(await advertencia.count() === 1 && /no cuentes qué contribución firmaste ni pidas el voto/.test(await advertencia.innerText()),
     `a otro Participante: «${await advertencia.count() ? await advertencia.innerText() : 'sin advertencia'}»`);
  await page.keyboard.press('Escape');
  await page.locator('dialog[open]').waitFor({ state: 'detached' });
  await page.goto(URL + '/#/comunicacion#gestores'); await quieto(page);
  await page.getByRole('button', { name: /^Escribir a / }).first().click();
  await page.locator('dialog[open]').waitFor();
  ok(await page.locator('dialog[open] [data-advertencia]').count() === 0, 'a quien coteja, no: se le escribe del alta o de una duda');
  await page.keyboard.press('Escape');
  // Al responder manda también quién lo recibe, y no el grupo por el que llegó
  // el mensaje.
  const alResponder = async (rol, deQuien, texto, grupo) => {
    await svcCon(page, (s, [para, texto, grupo]) => s.enviar(para, texto, grupo), [rol === 'Gestor' ? 'María González' : 'Juan Bonito Bueno', texto, grupo]);
    await volverAEntrar(page, rol, 'Votación');
    await page.goto(URL + '/#/comunicacion'); await quieto(page);
    await page.locator('[data-mensaje]', { hasText: texto }).getByRole('button', { name: `Responder a ${deQuien}` }).click();
    await page.locator('dialog[open]').waitFor();
    const cuantas = await advertencia.count();
    await page.keyboard.press('Escape');
    await page.locator('dialog[open]').waitFor({ state: 'detached' });
    return cuantas;
  };
  ok(await alResponder('Gestor', 'Juan Bonito Bueno', '¿Cuándo cierra la votación?', 'gestores') === 1,
     'la Gestora, al responder a un Participante que le escribió por «Gestores», sí');
  ok(await alResponder('Participante', 'María González', '¿Has activado tu cuenta?', 'participantes') === 0,
     'y él, al responder a la Gestora, que le escribió por «Participantes», no');
  await page.close();
}

console.log('\n— La hora de cada mensaje se dice como se dice —');
{
  const page = await ir('Gestor', 'Votación');
  await svc(page, (s) => {
    const dia = 86_400_000, ahora = Date.now();
    const de = (id, ts) => ({ id, de: { miembro: 'Juan Pérez' }, para: { miembro: s.miNombre() }, grupo: 'gestores', cuerpo: 'Hora ' + id, enviado: ts });
    // Sin el correo sembrado, que también lleva una respuesta con su cita.
    s.enCasa(s.casaActiva(), _c => ({ ..._c, correo: [de('h-hoy', ahora), de('h-ayer', ahora - dia), de('h-antes', ahora - 40 * dia), de('h-viejo', ahora - 400 * dia)] }));
    return null;
  });
  await page.goto(URL + '/#/comunicacion'); await quieto(page);
  const hora = async (id) => page.locator('[data-mensaje]', { hasText: 'Hora h-' + id }).locator('time[data-cuando]').evaluate(t =>
    ({ texto: t.textContent.trim(), titulo: t.title, iso: t.getAttribute('datetime') }));
  const hoy = await hora('hoy'), ayer = await hora('ayer'), antes = await hora('antes'), viejo = await hora('viejo');
  ok(/^hoy, \d\d:\d\d$/.test(hoy.texto), `lo de hoy dice «hoy» y la hora: «${hoy.texto}»`);
  ok(/^ayer, \d\d:\d\d$/.test(ayer.texto), `lo de ayer, «ayer»: «${ayer.texto}»`);
  // La fecha, como la escribe la aplicación: sin el mes abreviado.
  ok(/^\d\d\/\d\d\/\d{4}, \d\d:\d\d$/.test(antes.texto), `lo de hace semanas, la fecha entera: «${antes.texto}»`);
  ok(new RegExp(String(new Date(Date.now() - 400 * 86_400_000).getFullYear())).test(viejo.texto), `y lo de otro año, también el año: «${viejo.texto}»`);
  ok(/^\d\d\/\d\d\/\d{4} \d\d:\d\d:\d\d$/.test(hoy.titulo) && !isNaN(Date.parse(hoy.iso)) && /^\d{4}-\d\d-\d\dT/.test(hoy.iso),
     'la marca exacta sigue en el título y en el atributo datetime');
  ok(await page.getByRole('button', { name: 'Responder a Juan Pérez' }).count() >= 4,
     'cada «Responder» dice a quién, y no son cuatro botones con el mismo nombre');

  // Al responder, el redactor enseña lo que se contesta: el mensaje queda tapado
  // por el diálogo.
  await page.locator('[data-mensaje]', { hasText: 'Hora h-ayer' }).getByRole('button', { name: 'Responder a Juan Pérez' }).click();
  await page.locator('dialog[open]').waitFor();
  const cita = page.locator('dialog[open] [data-citado] blockquote');
  ok((await cita.textContent())?.trim() === 'Hora h-ayer', `el redactor cita el mensaje que se contesta: «${(await cita.textContent())?.trim()}»`);
  await page.keyboard.press('Escape'); await page.locator('dialog[open]').waitFor({ state: 'detached' });
  // La respuesta va por el canal del mensaje, no por el grupo elegido en el
  // directorio: la conversación no cambia de nombre.
  await page.goto(URL + '/#/comunicacion#participantes'); await quieto(page);
  await page.getByRole('link', { name: /^Buzón/ }).click(); await quieto(page);
  await page.locator('[data-mensaje]', { hasText: 'Hora h-ayer' }).getByRole('button', { name: 'Responder a Juan Pérez' }).click();
  await page.locator('dialog[open]').waitFor();
  const rotuloCanal = (await page.locator('dialog[open] [data-canal]').textContent())?.trim();
  ok(/^Gestores/.test(rotuloCanal), `con el directorio en Participantes, el redactor dice el canal del mensaje: «${rotuloCanal}»`);
  await enviar(page, 'Respuesta por su canal.');
  const respuesta = await svc(page, (s) => s.correoDe(s.casaActiva()).find(m => m.cuerpo === 'Respuesta por su canal.'));
  ok(respuesta?.grupo === 'gestores', `y sale por ese canal: ${respuesta?.grupo}`);
  // La respuesta lleva en el buzón la cita de lo que contesta, como en el
  // redactor: suelta, una respuesta breve no dice a qué responde.
  ok(respuesta?.respondeA === 'h-ayer', `y recuerda a qué mensaje contesta: ${respuesta?.respondeA}`);
  await page.getByRole('button', { name: /^Enviados/ }).click();
  const enviada = page.locator('[data-mensaje]', { hasText: 'Respuesta por su canal.' });
  const citaEnviada = (await enviada.locator('[data-en-respuesta] blockquote').textContent())?.trim();
  ok(citaEnviada === 'Hora h-ayer', `en Enviados, la respuesta cita lo que contesta: «${citaEnviada}»`);
  ok(await page.locator('[data-mensaje] [data-en-respuesta]').count() === 1, 'y solo la respuesta lleva cita');
  await svc(page, (s) => {
    const yo = s.miNombre();
    s.enCasa(s.casaActiva(), _c => ({ ..._c, correo: (l => [...l, { id: 'h-pregunta', de: { miembro: yo }, para: { miembro: 'Juan Pérez' }, grupo: 'gestores', cuerpo: '¿Se cierra el lunes?', enviado: Date.now() - 60_000 },
      { id: 'h-contesta', de: { miembro: 'Juan Pérez' }, para: { miembro: yo }, grupo: 'gestores', cuerpo: 'No, el martes.', enviado: Date.now() - 30_000, respondeA: 'h-pregunta' }])(_c.correo) }));
    return null;
  });
  await page.getByRole('button', { name: /^Recibidos/ }).click();
  const recibida = page.locator('[data-mensaje]', { hasText: 'No, el martes.' });
  const citaRecibida = (await recibida.locator('[data-en-respuesta] blockquote').textContent())?.trim();
  ok(citaRecibida === '¿Se cierra el lunes?', `en Recibidos, la respuesta cita la pregunta, que está en Enviados: «${citaRecibida}»`);
  const forzada = await svc(page, (s) => {
    const ok = s.enviar('Juan Pérez', 'Cita ajena.', 'gestores', undefined, 'h-pregunta') === 'ok';
    return { ok, cita: s.correoDe(s.casaActiva()).find(m => m.cuerpo === 'Cita ajena.')?.respondeA ?? null };
  });
  ok(forzada.ok && forzada.cita === null, 'citar un mensaje que no se recibió de esa persona no lo cita: sale sin cita');
  await page.getByRole('link', { name: 'Directorio', exact: true }).click(); await quieto(page);
  const grupo = await page.locator('[data-directorio] h2').innerText();
  ok(grupo === 'Participantes', `y el directorio vuelve al grupo que se dejó: «${grupo}»`);
  await page.getByRole('button', { name: /^Escribir a / }).first().click();
  await page.locator('dialog[open]').waitFor();
  ok(await page.locator('dialog[open] [data-citado]').count() === 0, 'y escribir desde el directorio no cita nada');
  await page.keyboard.press('Escape');
  await page.close();
}

// Un borrador para la Dirección es de la conversación, y la conversación, de la
// casa: sigue ahí se entre por el comicio que se entre, y no pasa a otra casa.
console.log('\n— Un borrador para la Dirección es de la casa, no del comicio en que se escribe —');
{
  const page = await ir('Anfitrión', 'Votación');   // el Ateneo: comicios 1 y 5
  const d = await svc(page, (s) => {
    const dir = 'Dirección de Zovilop';
    s.guardarBorradorDeMensaje(dir, 'Escrito desde la asamblea.');
    s.entrarEnComicio('5');
    const enLaComision = s.borradorDeMensaje(dir);
    const otraCasa = Object.values(s._casas()).find(c => c.id !== s.casaActiva()).id;
    const enOtraCasa = s.borradorDeMensaje(dir, otraCasa);
    s.entrarEnComicio('1');
    return { enLaComision, enOtraCasa, enLaAsamblea: s.borradorDeMensaje(dir) };
  });
  ok(d.enLaComision === 'Escrito desde la asamblea.' && d.enLaAsamblea === d.enLaComision,
     'el borrador para la Dirección escrito en la asamblea sigue en la comisión, y al volver a la asamblea');
  ok(d.enOtraCasa === '', 'y no aparece en la conversación de otra casa');
  await page.close();
}

// El buzón de un miembro es el de su casa, que guarda cada conversación suya:
// lo que la Dirección le contesta le llega entre por el comicio que entre,
// también si otro de la casa no lo incluye en su censo. La Dirección no abre
// conversación con quien solo participa: le contesta (`sin-iniciar`).
console.log('\n— Lo que la Dirección contesta a un miembro le llega por cualquier comicio de su casa —');
{
  const page = await ir('Propietario');
  const TEXTO = 'Gracias por proponer el calendario de cesiones del local.';
  const envio = await svcCon(page, (s, texto) => {
    const fila = s.censoDelServicio().find(u => u.nombre === 'Juan Bonito Bueno' && u.organizacion.startsWith('Ateneo'));
    const antes = fila ? s.motivoSinEnviar(fila.nombre, texto, fila.casa) : 'sin-fila';
    // Juan escribió antes a la Dirección, desde su casa.
    s.enCasa('1', c => ({ ...c, correo: [...c.correo, { id: 'juan-a-la-direccion', de: { miembro: 'Juan Bonito Bueno' },
      para: { personal: 'Dirección de Zovilop' }, cuerpo: 'Propongo un calendario de cesiones del local.', grupo: 'propietario', enviado: s.ahora() - 60_000 }] }));
    return { donde: fila?.casa, antes, enviado: !!fila && s.enviar(fila.nombre, texto, 'participantes', fila.casa, 'juan-a-la-direccion') === 'ok' };
  }, TEXTO);
  ok(envio.antes === 'sin-iniciar', 'la Dirección no abre conversación con quien solo participa en una casa');
  ok(envio.enviado && envio.donde === '1', `pero contesta a Juan Bonito Bueno, que le escribió, y la respuesta se guarda en su casa (${envio.donde})`);
  await volverAEntrar(page, 'Participante', 'Votación');
  const d = await svc(page, (s) => ({ donde: s.comicioActivo(), yo: s.miNombre(), nuevos: s.mensajesNuevos(),
    enLaComision: s.comiciosDeLaCasa().find(c => c.id === '5')?.delCenso,
    recibido: s.buzonRecibido().some(m => m.de === 'Dirección de Zovilop') }));
  ok(d.yo === 'Juan Bonito Bueno' && d.donde === '1' && d.enLaComision === false,
     `entra por la asamblea (${d.donde}), y la comisión no lo incluye en su censo`);
  ok(d.recibido && d.nuevos >= 1, `y el mensaje está en su buzón, contado como nuevo (${d.nuevos})`);
  await page.goto(URL + '/#/comunicacion'); await quieto(page);
  ok((await page.locator('main').innerText()).includes(TEXTO), 'Comunicación lo enseña entre sus recibidos');
  await page.close();
}

// La marca de lo leído tiene el alcance del buzón, la casa: lo leído en la
// asamblea está leído en la comisión.
console.log('\n— Leer el buzón de la casa lo da por leído desde cualquiera de sus comicios —');
{
  const page = await ir('Propietario');
  ok(await svc(page, (s) => s.enviar('Lucía Méndez', 'Para la comisión, primero.', 'anfitrion', '1') === 'ok'
                         && s.enviar('Lucía Méndez', 'Para la asamblea, después.', 'anfitrion', '1') === 'ok'),
     'la Dirección escribe dos veces a la Anfitriona del Ateneo, en su casa');
  await volverAEntrar(page, 'Anfitrión', 'Votación');
  const d = await svc(page, (s) => {
    const antes = s.mensajesNuevos();
    s.marcarBuzonLeido();
    const leidos = s.mensajesNuevos();
    s.entrarEnComicio('5');
    return { antes, leidos, enLaComision: s.mensajesNuevos() };
  });
  ok(d.antes === 2 && d.leidos === 0, 'desde la asamblea ve los dos como nuevos, y los lee');
  ok(d.enLaComision === 0, 'y en la comisión no vuelven a salir como nuevos');
  await page.close();
}

// Salir de la ruta con el redactor abierto (Atrás) no emite `close`. Por eso
// el borrador se guarda mientras se escribe; enviar o descartar lo quitan.
console.log('\n— Salir con el redactor abierto no se lleva lo escrito —');
{
  const BORRADOR = 'Antes de la junta, repasemos juntas el orden del día.';
  const page = await ir('Anfitrión', 'Votación', '/#/comunicacion#gestores');
  const redactor = page.locator('app-redaccion');
  const abrir = async () => {
    await page.locator('tbody tr').filter({ hasText: 'María González' }).first().getByRole('button').first().click();
    await redactor.locator('textarea').waitFor();
    return redactor.locator('textarea');
  };
  const salirYVolver = async () => {
    await page.goBack(); await quieto(page);
    const fuera = !page.url().includes('/comunicacion') && await redactor.count() === 0;
    await page.goForward(); await quieto(page);
    return fuera;
  };
  await (await abrir()).fill(BORRADOR);
  ok(await salirYVolver(), 'Atrás sale de Comunicación con el redactor abierto');
  ok(await (await abrir()).inputValue() === BORRADOR,
     'y al volver a escribirle a la misma persona, lo escrito sigue ahí');
  await redactor.getByRole('button', { name: 'Descartarlo' }).click();
  await salirYVolver();
  ok(await (await abrir()).inputValue() === '', 'descartado y salido de nuevo, no vuelve');
  await enviar(page, 'Otro texto, que esta vez se envía.');
  await salirYVolver();
  ok(await (await abrir()).inputValue() === '', 'y enviado, tampoco');
  await page.close();
}

// El aviso flotante de lo enviado se va; la fila se lo queda: «Le escribiste…».
// Lo dejado a medias también se ve, en el directorio y bajo lo recibido, y lo
// contestado dice cuándo.
console.log('\n— Lo escrito, lo contestado y lo dejado a medias se quedan a la vista —');
{
  const page = await ir('Anfitrión', 'Votación', '/#/comunicacion#gestores');
  const redactor = page.locator('app-redaccion');
  const fila = () => page.locator('tbody tr').filter({ hasText: 'María González' }).first();
  const abrir = async () => { await fila().getByRole('button').first().click(); await redactor.locator('textarea').waitFor(); };
  ok(await fila().locator('[data-escrito], [data-borrador]').count() === 0,
     'sin nada escrito, la fila de María González no dice nada de más');
  await abrir();
  await redactor.locator('textarea').fill('Lo termino luego.');
  await redactor.getByRole('button', { name: 'Cancelar' }).click();
  await redactor.waitFor({ state: 'detached' }); await quieto(page);
  ok((await fila().locator('[data-borrador]').innerText()).trim() === 'Mensaje sin enviar',
        'lo dejado a medias se ve en su fila: «Mensaje sin enviar»');
  const seOye = await descripcionDe(fila().getByRole('button').first());
  ok(seOye === 'Mensaje sin enviar', `  y se oye en su botón, donde vuelve el foco: «${seOye}»`);
  await abrir();
  await redactor.getByRole('button', { name: 'Enviar', exact: true }).click();
  await redactor.waitFor({ state: 'detached' }); await quieto(page);
  const escrito = (await fila().locator('[data-escrito]').innerText()).trim();
  ok(/^Le escribiste hoy, \d\d:\d\d$/.test(escrito) && await fila().locator('[data-borrador]').count() === 0,
     `enviado, la fila dice cuándo le escribiste, y ya no lo que quedó a medias: «${escrito}»`);

  await volverAEntrar(page, 'Gestor', 'Votación');
  await page.goto(URL + '/#/comunicacion'); await quieto(page);
  const recibido = () => page.locator('[data-mensaje]', { hasText: 'Lo termino luego.' });
  ok(await recibido().locator('[data-respondido], [data-borrador]').count() === 0, 'en su buzón, el mensaje llega sin contestar');
  await recibido().getByRole('button', { name: /^Responder a/ }).click();
  await redactor.locator('textarea').waitFor();
  await redactor.locator('textarea').fill('Gracias, lo miro.');
  await redactor.getByRole('button', { name: 'Cancelar' }).click();
  await redactor.waitFor({ state: 'detached' }); await quieto(page);
  ok((await recibido().locator('[data-borrador]').innerText()).trim() === 'Respuesta sin enviar',
     'su respuesta a medias se ve bajo lo recibido: «Respuesta sin enviar»');
  // Lucía Méndez le escribió por «Gestores», y ella la tiene en «Anfitrión»: el
  // borrador es de las dos, y no del grupo.
  await page.goto(URL + '/#/comunicacion#anfitrion'); await quieto(page);
  const deLucia = page.locator('tbody tr').filter({ hasText: 'Lucía Méndez' }).first();
  const enSuFila = (await deLucia.locator('[data-borrador]').allInnerTexts()).join().trim();
  await deLucia.getByRole('button').first().click();
  await redactor.locator('textarea').waitFor();
  const recuperado = await redactor.locator('textarea').inputValue();
  ok(enSuFila === 'Mensaje sin enviar' && recuperado === 'Gracias, lo miro.',
     `  y su fila del directorio también lo dice, y lo trae: «${enSuFila}», «${recuperado}»`);
  await redactor.getByRole('button', { name: 'Cancelar' }).click();
  await redactor.waitFor({ state: 'detached' });
  await page.goto(URL + '/#/comunicacion'); await quieto(page);
  await recibido().getByRole('button', { name: /^Responder a/ }).click();
  await redactor.getByRole('button', { name: 'Enviar', exact: true }).click();
  await redactor.waitFor({ state: 'detached' }); await quieto(page);
  const respondido = (await recibido().locator('[data-respondido]').innerText()).trim();
  ok(/^Le respondiste hoy, \d\d:\d\d\.$/.test(respondido) && await recibido().locator('[data-borrador]').count() === 0,
     `y enviada, dice cuándo la contestó: «${respondido}»`);

  // Lo que la Dirección escribe a un Técnico no es de ninguna casa, y su fila
  // lo dice igual.
  await volverAEntrar(page, 'Propietario');
  await page.goto(URL + '/#/comunicacion#tecnicos'); await quieto(page);
  await page.getByRole('button', { name: 'Escribir a Miguel Serrano' }).click();
  await enviar(page, 'Pásame el parte de hoy.'); await quieto(page);
  const alTecnico = (await page.locator('tbody tr').filter({ hasText: 'Miguel Serrano' }).locator('[data-escrito]').allInnerTexts()).join().trim();
  ok(/^Le escribiste hoy, \d\d:\d\d$/.test(alTecnico), `la Dirección lee en la fila del Técnico cuándo le escribió: «${alTecnico}»`);
  await page.close();
}

// La DEMO trae correo del Ateneo: es su historia, y se da por leído. Un
// mensaje con otros de la misma persona ofrece leer la conversación seguida:
// lo recibido de ella y lo enviado a ella, de lo más antiguo a lo más
// reciente. Un mensaje solo, no.
console.log('\n— El correo sembrado se da por leído, y una conversación se lee seguida —');
{
  const page = await ir('Gestor', 'Votación');   // María González, en el Ateneo
  ok(await svc(page, (s) => s.buzonRecibido().length > 0 && s.mensajesNuevos() === 0),
     'la Gestora trae correo sembrado, y nada nuevo: es la historia de la casa');
  await page.goto(URL + '/#/comunicacion'); await quieto(page);
  const pregunta = page.locator('[data-mensaje]', { hasText: 'mi hija también es socia' });
  const respondida = await pregunta.locator('[data-respondido]').count() ? (await pregunta.locator('[data-respondido]').innerText()).trim() : '';
  ok(await pregunta.count() === 1 && await page.locator('[data-nuevo]').count() === 0 && /^Le respondiste el /.test(respondida),
     `en Recibidos, la pregunta de Juan Pérez, sin «Nuevo» y con el día en que le respondió: «${respondida}»`);
  await pregunta.getByRole('button', { name: 'Ver la conversación con Juan Pérez' }).click(); await quieto(page);
  const cabecera = (await page.locator('[data-conversacion] p').innerText()).replace(/\s+/g, ' ').trim();
  ok(cabecera === 'Tu conversación con Juan Pérez, en Ateneo de Valdebruma: lo que os habéis escrito, de lo más antiguo a lo más reciente.',
     `la conversación dice con quién es: «${cabecera}»`);
  const filas = (await page.locator('[data-mensaje]').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
  ok(filas.length === 2 && filas[0].startsWith('Juan Pérez') && /Mi hija/.test(filas[0])
     && filas[1].startsWith('Para Juan Pérez') && /En respuesta a/.test(filas[1]) && /Le vale la misma/.test(filas[1]),
     `y junta lo recibido y lo enviado, la pregunta antes que su respuesta: ${filas.map((f) => `«${f.slice(0, 44)}…»`).join(', ')}`);
  ok(await page.evaluate(() => !!document.activeElement?.closest('[data-conversacion]')), '  el foco va a la frase que dice con quién es');
  ok(await page.locator('[data-buzon] [aria-pressed="true"]').count() === 0
     && await page.getByRole('searchbox', { name: 'Buscar en este buzón' }).count() === 0
     && await page.locator('[data-ver-conversacion]').count() === 0
     && await page.getByRole('button', { name: 'Responder a Juan Pérez' }).count() === 1,
     '  ninguna lista queda pulsada, no hay buscador ni otra conversación que abrir, y lo recibido se sigue respondiendo');
  await page.getByRole('button', { name: 'Ver el buzón entero' }).click(); await quieto(page);
  const vuelta = await page.evaluate(() => ({
    foco: document.activeElement?.textContent?.trim().split(/\s/)[0] ?? '',
    pulsada: document.querySelector('[data-buzon] [aria-pressed="true"]')?.textContent?.trim().split(/\s/)[0] ?? '' }));
  ok(vuelta.pulsada === 'Recibidos' && vuelta.foco === 'Recibidos' && await page.locator('[data-conversacion]').count() === 0,
     `«Ver el buzón entero» vuelve a los recibidos, con el foco en su pestaña («${vuelta.foco}»)`);
  await page.getByRole('button', { name: /^Enviados/ }).click(); await quieto(page);
  const aJuan = page.locator('[data-mensaje]', { hasText: 'te acabo de dar en mano tu código personal' });
  ok(await aJuan.count() === 1 && await aJuan.locator('[data-ver-conversacion]').count() === 0,
     'en Enviados, lo que escribió a Juan Bonito Bueno al darle su código va solo: no hay conversación que abrir');

  // Él lo tiene en su buzón, también sin «Nuevo»: llegó antes de que entrara.
  await volverAEntrar(page, 'Participante', 'Votación');
  ok(await svc(page, (s) => s.mensajesNuevos()) === 0, 'Juan Bonito Bueno entra sin nada nuevo en su buzón');
  await page.goto(URL + '/#/comunicacion'); await quieto(page);
  const deMaria = page.locator('[data-mensaje]', { hasText: 'te acabo de dar en mano tu código personal' });
  ok(await deMaria.count() === 1 && await deMaria.locator('[data-nuevo]').count() === 0
     && await deMaria.getByRole('button', { name: 'Responder a María González' }).count() === 1,
     '  y en Recibidos, lo que la Gestora le escribió al darle su código, para responderle');

  await volverAEntrar(page, 'Técnico');
  await page.goto(URL + '/#/comunicacion'); await quieto(page);
  const deLucia = page.locator('[data-mensaje]', { hasText: 'queremos convocar una comisión' });
  ok(await deLucia.count() === 1 && /Ateneo de Valdebruma/.test(await deLucia.innerText()),
     'el Técnico tiene la pregunta de Lucía Méndez, con el nombre de su casa');
  await deLucia.getByRole('button', { name: 'Ver la conversación con Lucía Méndez' }).click(); await quieto(page);
  const conLucia = (await page.locator('[data-conversacion] p').innerText()).replace(/\s+/g, ' ').trim();
  ok(/^Tu conversación con Lucía Méndez, en Ateneo de Valdebruma:/.test(conLucia) && await page.locator('[data-mensaje]').count() === 2,
     `  y su conversación, la pregunta y su respuesta: «${conLucia.slice(0, 60)}…»`);
  await page.getByRole('link', { name: 'Directorio', exact: true }).click(); await quieto(page);
  await page.getByRole('link', { name: /^Buzón/ }).click(); await quieto(page);
  ok(await page.locator('[data-conversacion]').count() === 0 && await page.locator('[data-buzon] [aria-pressed="true"]').count() === 1,
     '  ir al directorio y volver la cierra: el buzón vuelve con su lista');
  await page.close();
}

// Gestores y Anfitrión son de la casa, no del censo del comicio activo: desde
// la comisión del Ateneo, que deja fuera a María González, ella sigue en el
// directorio. Lo escrito desde allí se guarda en la casa, y ella lo contesta
// desde la asamblea.
console.log('\n— Desde un comicio restringido, la Gestora de la casa sigue en el directorio —');
{
  const TEXTO = 'Desde la comisión: ¿quién coteja las altas de Mantenimiento?';
  const RESPUESTA = 'Las coteja María, desde la asamblea.';
  const page = await ir('Anfitrión', 'Votación');
  const d = await svc(page, (s) => ({ entra: s.entrarEnComicio('5'),
    fuera: !s.censoDelComicio('5').some(u => u.nombre === 'María González') }));
  ok(d.entra && d.fuera, 'la Anfitriona pasa a la comisión, cuyo censo no incluye a María González');
  await page.goto(URL + '/#/comunicacion#gestores'); await quieto(page);
  const fila = page.locator('tbody tr').filter({ hasText: 'María González' });
  ok(await fila.count() === 1, 'y la pestaña de Gestores la lista: es la Gestora de la casa, no de la comisión');
  await fila.first().getByRole('button').first().click(); await enviar(page, TEXTO);
  ok(await svc(page, (s) => s.comicioActivo() === '5'
       && s.correoDe(s.casaActiva()).some(m => m.para === 'María González' && m.cuerpo.startsWith('Desde la comisión'))),
     'lo que le escribe desde la comisión se guarda en la casa');

  await volverAEntrar(page, 'Gestor', 'Votación');
  ok(await svc(page, (s) => s.miNombre() === 'María González' && s.comicioActivo() === '1'
       && s.buzonRecibido().some(m => m.de === 'Lucía Méndez' && m.cuerpo.startsWith('Desde la comisión'))),
     'María González lo recibe en la asamblea, por la que entra');
  await page.goto(URL + '/#/comunicacion'); await quieto(page);
  const responder = page.getByRole('button', { name: 'Responder a Lucía Méndez' }).first();
  ok(await responder.count() === 1, 'y lo tiene entre sus recibidos, con su botón de responder');
  await responder.click(); await enviar(page, RESPUESTA);

  await volverAEntrar(page, 'Anfitrión', 'Votación');
  await svc(page, (s) => s.entrarEnComicio('5'));
  await page.goto(URL + '/#/comunicacion'); await quieto(page);
  ok((await page.locator('main').innerText()).includes(RESPUESTA),
     'y la respuesta vuelve a la Anfitriona, que la lee en la comisión');
  await page.close();
}

console.log('\n— Lo que el Técnico sin visita habla con la Dirección es del servicio, no de una casa —');
{
  // Sin visita, el Técnico no está en ninguna casa: lo que escribe a la
  // Dirección lo guarda el servicio, y su rótulo, en el buzón de la Dirección,
  // es el del servicio. Lo que escribe alguien de una casa lleva la suya.
  const DEL_SERVICIO = 'Parte del servicio: hoy no hay incidencias.';
  const DE_LA_CASA = 'Una sugerencia de la asamblea para la Dirección.';
  const page = await ir('Técnico');
  const escribe = (texto) => svcCon(page, (s, texto) => s.enviar('Dirección de Zovilop', texto, 'propietario') === 'ok', texto);
  ok(await escribe(DEL_SERVICIO), 'el Técnico, sin visita, escribe a la Dirección');
  await volverAEntrar(page, 'Participante', 'Votación');
  ok(await escribe(DE_LA_CASA), 'y alguien del Ateneo, también');
  await volverAEntrar(page, 'Propietario');
  const d = await svcCon(page, (s, [delServicio, deLaCasa]) => {
    const rotulo = (t) => s.mensajesDelServicio().find(m => m.cuerpo === t)?.organizacion;
    const laQueLoGuarda = (t) => Object.values(s._casas()).find(c => s.correoDe(c.id).some(m => m.cuerpo === t))?.nombre ?? null;
    return { servicio: rotulo(delServicio), casa: rotulo(deLaCasa), delServicio: s.correoEntreElPersonal().some(m => m.cuerpo === delServicio),
      enUnaCasa: laQueLoGuarda(delServicio), elDeLaCasa: laQueLoGuarda(deLaCasa) };
  }, [DEL_SERVICIO, DE_LA_CASA]);
  ok(d.servicio === 'Servicio Zovilop' && d.casa === 'Ateneo de Valdebruma' && d.delServicio && d.enUnaCasa === null && d.elDeLaCasa === 'Ateneo de Valdebruma',
     `la Dirección lo recibe rotulado «${d.servicio}», y lo guarda el servicio, no una casa (${d.enUnaCasa}); el de la casa, «${d.casa}», lo guarda ella`);
  await page.goto(URL + '/#/comunicacion'); await quieto(page);
  const fila = page.locator('li, tr').filter({ hasText: DEL_SERVICIO.slice(0, 20) }).first();
  ok(await fila.count() === 1 && /Servicio Zovilop/.test(await fila.innerText()) && !/Ateneo de Valdebruma/.test(await fila.innerText()),
     'y así lo dice su buzón');
  await page.close();
}

console.log('\n— Sin Técnicos en el servicio, Comunicación y la ayuda mandan a la Dirección —');
{
  // La Dirección puede devolver a Participante al último Técnico. Entonces la
  // pestaña de los Técnicos no dice «en la casa», y lo que se les escribiría va
  // a quien los nombra.
  const page = await ir('Propietario');
  const sinTecnicos = await svc(page, (s) => s.nombrar(s.casaDelComicio('1'), 'Miguel Serrano', 'Participante') === 'ok' && !s.hayRolDelServicio('Técnico'));
  ok(sinTecnicos, 'la Dirección devuelve a Participante al único Técnico del servicio');
  const pestana = async () => {
    await page.goto(URL + '/#/comunicacion#tecnicos'); await quieto(page);
    const vacia = page.locator('app-comunicacion tbody td[colspan]');
    return { texto: (await vacia.innerText()).replace(/\s+/g, ' ').trim(),
      enlace: (await vacia.locator('a').allInnerTexts()).map(t => t.trim()).join() };
  };
  const direccion = await pestana();
  const suyo = await comp(page, (c) => ({ partida: c.partida(), escribir: c.escribir() }), 'app-comunicacion');
  ok(/^El servicio no tiene ningún Técnico: los nombras tú\./.test(direccion.texto) && direccion.enlace === 'Nombrar un Técnico'
     && suyo.partida === 'anfitrion',
     `a la Dirección, su pestaña le dice que los nombra ella, y su buzón parte de los Anfitriones: «${direccion.texto}»`);

  await volverAEntrar(page, 'Anfitrión', 'Votación');
  const anfitrion = await pestana();
  const buzon = await comp(page, (c) => ({ partida: c.partida(), escribir: c.escribir() }), 'app-comunicacion');
  ok(/^El servicio no tiene ningún Técnico: los nombra la Dirección\./.test(anfitrion.texto)
     && anfitrion.enlace === 'Escribir a la Dirección' && buzon.partida === 'propietario' && !/en la casa/.test(anfitrion.texto),
     `al Anfitrión, que escriba a la Dirección, y su buzón parte de ella: «${anfitrion.texto}»`);
  await page.goto(URL + '/#/ayuda'); await quieto(page);
  const recurso = await page.locator('[data-recurso]').evaluate((r) => ({
    texto: r.querySelector('p').textContent.trim(), enlaces: [...r.querySelectorAll('a')].map(a => a.textContent.trim()) }));
  ok(recurso.enlaces.join() === 'Escribir a la Dirección' && /Hoy el servicio no tiene Técnicos/.test(recurso.texto),
     `y su ayuda propone la Dirección en vez de los Técnicos: ${recurso.enlaces.join(', ')}`);
  await page.close();
}

// Lo que escribió un Técnico sigue en los buzones cuando la Dirección lo
// releva, pero una respuesta ya no le llegaría: el mensaje lo dice, en vez de
// ofrecer un redactor que solo se negaría al enviar.
console.log('\n— A quien dejó de ser Técnico no se le responde —');
{
  const DESPEDIDA = 'El viernes dejo la guardia.';
  const page = await ir('Técnico');
  const escrito = await svcCon(page, (s, texto) => [s.enviar('Dirección de Zovilop', texto, 'propietario'),
    s.enviar('Rosa Iglesias', texto, 'anfitrion', s.casaDelComicio('6'))].join(), DESPEDIDA);
  // Lo que ofrece y lo que dice ese mensaje a quien lo recibió.
  const enSuBuzon = async () => {
    await page.goto(URL + '/#/comunicacion'); await quieto(page);
    const mensaje = page.locator('[data-mensaje]', { hasText: DESPEDIDA });
    return { hay: await mensaje.count(), responder: await mensaje.getByRole('button', { name: 'Responder a Miguel Serrano' }).count(),
      dice: (await mensaje.locator('[data-sin-destino]').allInnerTexts()).join() };
  };
  await volverAEntrar(page, 'Propietario');
  const antes = await enSuBuzon();
  ok(escrito === 'ok,ok' && antes.hay === 1 && antes.responder === 1 && antes.dice === '', 'mientras es Técnico, la Dirección puede responderle');
  // Rosa Iglesias y la Dirección le dejaron una respuesta a medias, que ya no
  // se puede abrir.
  const A_MEDIAS = 'Antes de que la dejes, quería preguntarte';
  await svcCon(page, (s, texto) => {
    s.entrarConRol('Anfitrión', '6'); s.guardarBorradorDeMensaje('Miguel Serrano', texto);
    s.entrarConRol('Propietario'); s.guardarBorradorDeMensaje('Miguel Serrano', texto);
  }, A_MEDIAS);
  await svc(page, (s) => s.nombrar(s.casaDelComicio('1'), 'Miguel Serrano', 'Participante'));
  const direccion = await enSuBuzon();
  await svc(page, (s) => { s.entrarConRol('Anfitrión', '6'); });
  const anfitriona = await enSuBuzon();
  for (const [quien, d] of [['la Dirección', direccion], ['Rosa Iglesias, de otra casa,', anfitriona]]) {
    ok(d.hay === 1 && d.responder === 0 && d.dice === 'Ya no es Técnico, así que no puedes responder a este mensaje.',
       `relevado, ${quien} conserva su mensaje, sin «Responder»: «${d.dice}»`);
  }
  // Cerrar la sesión avisa de que la descarta: la pantalla la enseña antes.
  const aMedias = page.locator('[data-mensaje-sin-destino]');
  const dicho = (await aMedias.allInnerTexts()).join().replace(/\s+/g, ' ');
  ok(dicho.includes('Tu mensaje a Miguel Serrano quedó sin enviar') && dicho.includes(A_MEDIAS) && await aMedias.getByRole('button', { name: 'Copiar el texto' }).count() === 1,
     `lo que le dejó a medias se enseña para copiarlo: «${dicho}»`);
  for (const descartarlo of await aMedias.getByRole('button', { name: 'Descartarlo' }).all()) await descartarlo.click();
  await quieto(page);
  ok(await aMedias.count() === 0 && await svc(page, (s) => s.borradoresQueSeDescartan().length) === 0,
     '  y descartarlo lo quita, también del aviso de cerrar la sesión');
  // Si hoy es Gestor, la Dirección le escribe desde el directorio: se habla del
  // mensaje, y no de que no pueda escribirle.
  await svc(page, (s) => { s.entrarConRol('Propietario'); s.nombrar(s.casaDelComicio('1'), 'Miguel Serrano', 'Gestor'); });
  await page.goto(URL + '/#/comunicacion#gestores'); await quieto(page);
  const deGestor = (await aMedias.allInnerTexts()).join().replace(/\s+/g, ' ');
  ok(deGestor.includes(A_MEDIAS) && !/no puedes escribir/.test(deGestor) && await page.getByRole('button', { name: 'Escribir a Miguel Serrano' }).count() === 1,
     `y a la Dirección, que ya le escribe como a Gestor, no le dice que no pueda: «${deGestor}»`);
  await page.close();
}

// La clave de alta no es secreta: una cuenta sin cotejar puede ser un alta
// inventada, y una declinada no cuadraba. Escribe a quien coteja en su casa y
// al servicio, y contesta a quien le escribió; al resto de la casa, no.
console.log('\n— Sin cotejo, se escribe a quien coteja y al servicio, y se contesta a quien escribe —');
{
  // En la Coral, Aurelio Fresneda se dio de alta sin que nadie lo tenga por
  // socio; Berta Nogal espera en la misma cola.
  const page = await nuevaSesion();
  const r = await svc(page, (s) => {
    s.entrarConRol('Gestor', '6');
    const como = (quien, rol = 'Participante') => { s._sesion.update(z => ({ ...z, nombre: quien, puesto: rol })); };
    const motivos = (...para) => para.map(p => s.motivoSinEnviar(p, 'Hola.'));
    como('Aurelio Fresneda');
    const pendiente = {
      ajenos: motivos('Nuria Cano', 'Berta Nogal'), cotejan: motivos('Tomás Vela', 'Rosa Iglesias'),
      personal: motivos('Dirección de Zovilop', 'Miguel Serrano'), sinFila: s.motivoSinEnviar('Nadie Conocido', 'Hola.'),
      colado: s.enviar('Nuria Cano', 'Hola, soy de la cuerda de tenores.', 'participantes') === 'ok',
      sinNadie: s.escribeSinCotejo()
    };
    como('Nuria Cano');
    const escribe = s.enviar('Aurelio Fresneda', '¿Desde cuándo cantas en la Coral?', 'participantes') === 'ok';
    como('Aurelio Fresneda');
    const contesta = s.motivoSinEnviar('Nuria Cano', 'Desde este otoño.');
    como('Tomás Vela', 'Gestor');
    const declinada = s.rechazarAlta('Aurelio Fresneda', 'Nadie lo conoce en la Coral');
    const codigo = s.emitirCodigo('Berta Nogal');
    como('Aurelio Fresneda');
    const trasDeclinar = motivos('Ismael Prat', 'Tomás Vela');
    como('Berta Nogal');
    return { pendiente, escribe, contesta, declinada, codigo: !!codigo, trasDeclinar,
      cotejada: s.motivoSinEnviar('Ismael Prat', 'Hola.'), cotejadaEscribe: s.escribeSinCotejo() };
  });
  const p = r.pendiente;
  ok(p.sinNadie && p.ajenos.every(m => m === 'sin-cotejar') && !p.colado,
     'una alta pendiente no escribe a quien no coteja, tampoco a otra alta de la cola');
  ok(p.cotejan.every(m => m === null) && p.personal.every(m => m === null),
     'sí a quien coteja en su casa, Gestor o Anfitrión, y al personal del servicio');
  ok(p.sinFila === 'a-quien-no-lo-leeria', 'y a un nombre que nadie leería se le dice eso, no que falta el cotejo');
  ok(r.escribe && r.contesta === null, 'a quien le escribió, le contesta');
  ok(r.declinada === 'ok' && r.trasDeclinar[0] === 'sin-cotejar' && r.trasDeclinar[1] === null,
     'declinada, lo mismo: escribe al Gestor que la declinó, y no al resto de la casa');
  ok(r.codigo && r.cotejada === null && !r.cotejadaEscribe, 'con el código emitido, la cuenta está cotejada y escribe a cualquiera de la casa');

  await svc(page, (s) => { s._sesion.update(z => ({ ...z, nombre: 'Aurelio Fresneda', puesto: 'Participante' })); });
  await page.goto(URL + '/#/comunicacion#participantes'); await quieto(page);
  const vacia = page.locator('app-comunicacion tbody td[colspan]');
  const texto = (await vacia.innerText()).replace(/\s+/g, ' ').trim();
  const sobres = await page.getByRole('button', { name: /^Escribir a / }).count();
  const enlace = vacia.getByRole('link');
  ok(sobres === 0 && /^Mientras tu cuenta no esté cotejada, en la casa escribes a quien coteja/.test(texto)
     && (await enlace.innerText()).trim() === 'Escribir a los Gestores',
     `su pestaña de Participantes no tiene sobres y lo dice: «${texto}»`);
  await enlace.click(); await quieto(page);
  ok(page.url().endsWith('#gestores') && await page.getByRole('button', { name: 'Escribir a Tomás Vela' }).count() === 1,
     'y lleva a los Gestores, donde está Tomás Vela');
  await page.goto(URL + '/#/comunicacion'); await quieto(page);
  await page.getByRole('button', { name: 'Responder a Nuria Cano' }).click();
  ok(/Mensaje enviado a Nuria Cano/.test(await enviar(page, 'Desde este otoño, en la cuerda de tenores.')), 'y desde su buzón contesta a Nuria Cano');
  await page.close();
}

// Quien coteja escribe a quien aún no ha activado su cuenta: el código se
// entrega en mano, y lo que falta o el motivo de declinar se cuenta. Su fila de
// la cola lo lleva al redactor, y su directorio le lista la casa entera, con
// las altas y su chapa. A los demás, la pestaña les da la gente de los comicios
// de su casa, no solo la del comicio por el que entran.
console.log('\n— Quien coteja escribe a las altas, y la pestaña de Participantes es de la casa —');
{
  const page = await nuevaSesion();
  const yo = await svc(page, (s) => { s.entrarConRol('Gestor', '6'); return s.miNombre(); });
  await page.goto(URL + '/#/verificacion'); await quieto(page);
  const filas = await page.locator('tr[data-fila]').evaluateAll((trs) => trs.map((tr) => ({
    nombre: tr.getAttribute('data-fila'), chapa: tr.querySelector('[data-chapa]')?.getAttribute('data-chapa'),
    enlace: tr.querySelector('a[data-escribirle]')?.getAttribute('href') ?? null })));
  const conEnlace = filas.filter(f => f.enlace).map(f => f.nombre).sort();
  ok(conEnlace.join() === 'Aurelio Fresneda,Berta Nogal,Juan Bonito Bueno'
     && filas.every(f => !f.enlace || /para=/.test(f.enlace) && f.enlace.endsWith('#participantes')),
     `${yo}, en la cola, escribe desde su fila a quien no ha activado su cuenta: ${conEnlace.join(', ')}`);
  ok(filas.filter(f => f.chapa === 'verificada').every(f => !f.enlace) && !filas.find(f => f.nombre === yo)?.enlace,
     '  a quien ya la activó, desde el directorio, y a sí mismo, de ninguna parte');
  const suEnlace = page.locator('tr[data-fila="Aurelio Fresneda"] a[data-escribirle]');
  const enLaCola = (await suEnlace.innerText()).trim();
  await suEnlace.click(); await asentado(page, 600);
  const enElDirectorio = (await page.locator('[data-directorio] tbody button').first().innerText()).trim();
  ok(enLaCola === 'Escribir' && enElDirectorio === enLaCola, `  y el acto se llama igual en la cola y en el directorio: «${enLaCola}» y «${enElDirectorio}»`);
  ok(page.url().endsWith('/comunicacion#participantes')
     && (await page.locator('app-redaccion h3').innerText()).trim() === 'Escribir a Aurelio Fresneda',
     `  «Escribir» abre el redactor en el directorio, sin dejar «para» en la dirección (${page.url().split('#/')[1]})`);
  ok(/Mensaje enviado a Aurelio Fresneda/.test(await enviar(page, 'Pásate el jueves por el ensayo y te entrego el código.')), '  y el mensaje sale');
  const altas = await page.locator('[data-directorio] tbody tr').evaluateAll((trs) => trs.flatMap((tr) => {
    const alta = tr.querySelector('[data-alta]');
    return alta ? [`${tr.querySelector('app-marcado').textContent.trim()}: ${alta.textContent.trim()}`] : [];
  }));
  const declara = await page.locator('[data-directorio] tbody tr').filter({ hasText: 'Aurelio Fresneda' }).innerText();
  ok(altas.join(' · ') === 'Juan Bonito Bueno: Cotejada · Berta Nogal: Pendiente · Aurelio Fresneda: Pendiente'
     && /declara: Dirección musical/.test(declara),
     `  su pestaña de Participantes lista las altas con su chapa y lo que declaran: ${altas.join(' · ')}`);

  // La junta, solo para la cuerda de sopranos: Ismael Prat, de los bajos, entra
  // en ella a leer, y su pestaña le da también a quien solo está en el
  // repertorio. Las altas sin cotejar, no: no lee la cola.
  const fuera = await svc(page, (s) => {
    s.entrarConRol('Anfitrión', '6');
    const declarado = s.declararAmbito('6', { vinculos: ['Cuerda de sopranos'], incluidos: [], excluidos: [] });
    s._sesion.update(z => ({ ...z, nombre: 'Ismael Prat', puesto: 'Participante', comicio: '6' }));
    return { declarado, junta: s.censoDelComicio('6').map(u => u.nombre), dir: s.participantesDeLaCasa().map(u => u.nombre) };
  });
  await page.goto(URL + '/#/comunicacion#participantes'); await quieto(page);
  const destinos = await page.getByRole('button', { name: /^Escribir a / })
    .evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label').replace('Escribir a ', '')));
  ok(fuera.declarado === 'ok' && !fuera.junta.includes('Juan Bonito Bueno')
     && destinos.join() === 'Nuria Cano,Juan Bonito Bueno' && await page.locator('[data-alta]').count() === 0,
     `Ismael Prat, desde la junta de sopranos, escribe a ${destinos.join(' y ')}, aunque el censo de la junta solo tenga a ${fuera.junta.join(', ')}`);
  await page.close();
}

// El personal del servicio se dirige a cada casa por sus responsables. El
// Técnico les escribe sin visitarla: una carta no necesita la visita, que se
// anuncia y se firma. A quien solo participa, el personal le contesta: quien
// gestiona el servicio no abre conversación con quien vota.
console.log('\n— El Técnico escribe a los responsables sin visitar la casa, y a los Participantes les contesta —');
{
  const page = await ir('Técnico', null, '/#/comunicacion#anfitrion');
  const titulo = (await page.locator('#titulo-grupo').innerText()).trim();
  const filas = await page.locator('[data-directorio] tbody tr').evaluateAll((trs) => trs.map((tr) => tr.innerText.replace(/\s+/g, ' ').trim()));
  ok(titulo === 'Anfitriones' && filas.length >= 3 && filas.some(t => /Rosa Iglesias/.test(t) && /Coral de Torrecierzo/.test(t)),
     `sin visita, su pestaña de Anfitriones lista los de todas las casas, cada uno con la suya (${filas.length})`);
  await page.getByRole('button', { name: 'Escribir a Rosa Iglesias' }).click();
  await enviar(page, 'El parte de guardia dice que la junta no tiene Gestor que coteje.');
  const carta = await svc(page, (s) => {
    const coral = Object.values(s._casas()).find(c => c.nombre === 'Coral de Torrecierzo').id;
    return { conectada: s.conectada(), coral,
      guardada: s.casa(coral).correo.some(m => m.para.miembro === 'Rosa Iglesias' && /parte de guardia/.test(m.cuerpo)),
      gestores: s.censoDelServicio().filter(u => u.cuenta.rol === 'Gestor').length,
      participantes: s.censoDelServicio().filter(u => u.cuenta.rol === 'Participante').length };
  });
  ok(!carta.conectada && carta.guardada, '  y le escribe sin visitarla: la carta se guarda en la Coral, que no anuncia ninguna visita');
  ok(carta.gestores > 0 && carta.participantes === 0,
     `  de cada casa lee a sus responsables (${carta.gestores} Gestores), y a quien solo participa, no`);

  await page.goto(URL + '/#/comunicacion#participantes'); await quieto(page);
  const vacia = page.locator('app-comunicacion tbody td[colspan]');
  const texto = (await vacia.innerText()).replace(/\s+/g, ' ').trim();
  ok(await page.getByRole('button', { name: /^Escribir a / }).count() === 0
     && /^El personal del servicio no abre conversación con los Participantes/.test(texto)
     && (await vacia.getByRole('link').innerText()).trim() === 'Escribir a los Anfitriones',
     `su pestaña de Participantes no tiene sobres, lo dice y lleva a los Anfitriones: «${texto}»`);
  const r = await svcCon(page, (s, [coral]) => {
    const antes = s.motivoSinEnviar('Nuria Cano', 'Hola.', coral);
    const aLaGestoria = s.motivoSinEnviar('Tomás Vela', 'Hola.', coral);
    s.enCasa(coral, c => ({ ...c, correo: [...c.correo, { id: 'nuria-al-tecnico', de: { miembro: 'Nuria Cano' },
      para: { personal: s.miNombre() }, cuerpo: 'La sala de publicación no me carga.', grupo: 'tecnicos', enviado: s.ahora() - 60_000 }] }));
    return { antes, aLaGestoria, despues: s.motivoSinEnviar('Nuria Cano', 'Hola.', coral) };
  }, [carta.coral]);
  ok(r.antes === 'sin-iniciar' && r.aLaGestoria === null,
     'el servicio tampoco le deja: a Nuria Cano, Participante, no; a Tomás Vela, su Gestor, sí');
  await page.goto(URL + '/#/comunicacion'); await quieto(page);
  await page.getByRole('button', { name: 'Responder a Nuria Cano' }).click();
  ok(r.despues === null && /Mensaje enviado a Nuria Cano/.test(await enviar(page, 'Lo miro ahora mismo.')),
     '  y cuando ella le escribe, le contesta desde el buzón');
  await page.close();
}

console.log('\n— Responder rotula el canal que guardará el servicio, tras un cambio de rol —');
{
  // Un Gestor escribe a quien participa, y después vuelve a Participante: la
  // respuesta ya no va al canal de los Gestores. El redactor lo rotula con el
  // canal que guardará el servicio, y así sale en Enviados. Mientras es Gestor,
  // la misma respuesta va al canal del mensaje que contesta.
  const page = await ir('Participante', 'Votación', '/#/comunicacion');
  const d = await comp(page, (c) => {
    const s = c.servicio;
    const casa = s.casaActiva();
    const gestor = Object.entries(s.cuentasDe(casa)).find(([, e]) => e.rol === 'Gestor' && e.estado === 'VERIFICADA')?.[0];
    const original = { id: 'lo-de-la-cola', cuerpo: 'Lo de la cola', grupo: 'gestores' };
    c.abrirRedaccion(gestor, casa, original);
    const antes = c.canalAbierto();
    c.cerrarRedaccion();
    s.enMiembro(casa, gestor, m => ({ ...m, rol: 'Participante' }));
    c.abrirRedaccion(gestor, casa, original);
    const canal = c.canalAbierto();
    const rotulo = c.etiquetaDelCanal(canal);
    const ok = s.enviar(gestor, 'Respuesta tras el relevo', canal, casa) === 'ok';
    const guardado = s.correoDe(casa).find(m => m.cuerpo === 'Respuesta tras el relevo')?.grupo;
    c.cerrarRedaccion();
    return { gestor, antes, canal, rotulo, ok, guardado };
  }, 'app-comunicacion');
  ok(!!d.gestor && d.antes === 'gestores' && d.ok && d.canal === d.guardado && d.guardado !== 'gestores',
     `al responder a ${d.gestor} en el canal de los Gestores, el redactor lo rotula así mientras lo es y, ya Participante, «${d.rotulo}», el canal que guarda el servicio (${d.guardado})`);
  await page.close();
}

await fin();
