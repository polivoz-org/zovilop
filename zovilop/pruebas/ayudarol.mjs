// La ayuda cambia con el rol, pero las reglas no.
//
// Cada rol lee las instrucciones de su puesto (a la Dirección, que no vota, no
// se le explica cómo comparar) y un canal de denuncia que no apunta a sí mismo.
// Las reglas del comicio son las mismas para los cinco y se escriben una vez.
// En papel salen todas las respuestas, enteras, abiertas o no en pantalla. Los
// pasos llevan el número de toda secuencia, con el acento en el que está en
// curso.
import { URL, abrirNavegador, quieto, asentado, svc, svcCon, activarCuenta, volverAEntrar, aPapel, aPantalla, agotarElTecho, comp, visitarConMotivo } from './comun.mjs';
import { ROLES } from '../src/services/tipos.ts';
import { EN_EL_REPOSITORIO, LO_QUE_LE_FALTA } from '../src/components/ui/en-el-repositorio.ts';

const { ok, ir, fin } = await abrirNavegador({ width: 1400, height: 1300 });

const ve = async (page, ruta) => { await page.goto(URL + ruta); await quieto(page); };
const grupoDe = (page) => comp(page, (c) => c.grupo(), 'app-comunicacion');
const sinCorreo = async (page) => {
  await svc(page, (s) => { for (const id of Object.keys(s._casas())) s.enCasa(id, _c => ({ ..._c, correo: [] })); });
  await quieto(page);
};
const respuestaA = async (page, pregunta) => {
  await page.getByRole('button', { name: pregunta }).click();
  return (await page.locator('main [data-respuesta]').innerText()).replace(/\s+/g, ' ');
};
// El canal que propone la ayuda, con sus enlaces.
const recurso = async (page) => {
  await ve(page, '/#/ayuda');
  return page.evaluate(() => {
    const r = document.querySelector('main [data-recurso]');
    return { texto: r.querySelector('p').innerText.replace(/\s+/g, ' '),
             enlaces: [...r.querySelectorAll('a')].map(a => ({ t: a.innerText.trim(), href: a.getAttribute('href') })) };
  });
};
// Lo que dice la pestaña de un grupo del directorio, y su enlace, si es uno.
const pestana = async (page, grupo) => {
  await ve(page, '/#/comunicacion#' + grupo);
  const enlace = page.locator('[data-directorio] tbody a');
  return { texto: (await page.locator('[data-directorio] tbody').innerText()).replace(/\s+/g, ' '),
           enlace: await enlace.count() === 1 ? { t: (await enlace.innerText()).trim(), href: await enlace.getAttribute('href') } : null };
};

// Lo que lee cada rol, de una vez, en la casa que está votando (los del
// servicio, sin casa): su ayuda, por dónde le abre la correspondencia, qué
// pestaña abre cada enlace y qué propone el buzón vacío. Las quince preguntas de
// cada guía las mide `guias`; aquí, la cabecera y el recurso.
const visto = {};
for (const rol of ROLES) {
  const page = await ir(rol, 'Votación', '/#/ayuda', { etiqueta: rol });
  const d = visto[rol] = await comp(page, (c) => {
    const main = document.querySelector('main');
    return {
      titulo: main.querySelector('[data-pasos] h2').innerText.trim(),
      pasos: [...main.querySelectorAll('[data-pasos] h3')].map(h => h.innerText.trim()),
      pasosTexto: main.querySelector('[data-pasos]').innerText.replace(/\s+/g, ' '),
      enlaces: [...main.querySelectorAll('a')].map(a => ({ t: a.innerText.trim(), href: a.getAttribute('href') ?? '' })),
      recurso: main.querySelector('[data-recurso] h2')?.innerText.trim(),
      faltas: [...main.querySelectorAll('[data-lo-que-le-falta] li')].filter((li) => li.checkVisibility()).map((li) => li.querySelector('button')?.innerText.trim()),
      alReadme: main.querySelector('[data-lo-que-le-falta] a')?.getAttribute('href') ?? ''
    };
  }, 'app-ayuda');
  if (rol === 'Gestor') d.declinada = await respuestaA(page, '¿Para qué sirve declinar un alta?');
  if (rol === 'Anfitrión') {
    d.fase = await respuestaA(page, '¿Quién decide en qué fase está hoy el comicio?');
    d.calendario = await svc(page, (s) => ({ yo: s.miNombre(), quien: s.actasDe(s.comicioActivo()).find((a) => a.accion.startsWith('Fija el calendario'))?.actor }));
  }
  // La Dirección no propone a quién escribir, sino leer lo que le escriben: su
  // enlace abre el buzón, y no su pestaña del directorio, que solo le diría que
  // lo suyo llega al buzón.
  if (rol === 'Propietario') {
    d.fundador = await respuestaA(page, '¿Puedo cotejar un alta si su casa se atasca?');
    await ve(page, '/#/espacios');
    d.espacios = page.url().split('#')[1];
    await ve(page, '/#/ayuda');
    await page.getByRole('link', { name: 'Leer la correspondencia recibida' }).click(); await quieto(page);
    d.abre = await page.evaluate(() => ({
      vista: document.querySelector('[data-vista][aria-current="page"]')?.getAttribute('data-vista'),
      elegidos: [...document.querySelectorAll('[aria-label="Qué mensajes ver"] button[aria-pressed="true"]')].map((e) => e.innerText.trim())
    }));
  } else {
    d.escribir = d.enlaces.filter(e => e.href.includes('comunicacion#')).map(e => ({ t: e.t, grupo: e.href.split('#').pop() }));
    await ve(page, '/#/comunicacion');
    d.grupo = await grupoDe(page);
    // Sin correo en ninguna casa: el buzón del personal es de todas, y el Ateneo
    // trae el sembrado. Antes de abrir ningún grupo, que el directorio recuerda.
    await sinCorreo(page);
    d.vacio = (await page.locator('[data-buzon-vacio] a').innerText()).trim();
    for (const e of d.escribir) { await ve(page, '/#/comunicacion#' + e.grupo); e.abre = await grupoDe(page); }
  }
  // En el modo participación, la ayuda es la de cualquiera.
  if (rol === 'Gestor' || rol === 'Anfitrión') {
    await svc(page, (s) => s.cambiarModoParticipacion(true));
    await ve(page, '/#/panel'); await ve(page, '/#/ayuda');
    d.participando = (await page.locator('main [data-pasos] h2').innerText()).trim();
  }
  await page.close();
}

console.log('\n— Cada rol recibe las instrucciones de su puesto —');
// Los cuatro cargos leen su oficio: Gestor y Anfitrión también participan, pero
// aquí entran desde su Inicio.
ok(visto['Participante'].titulo === 'Cómo participar', `Participante: «${visto['Participante'].titulo}»`);
ok(visto['Técnico'].titulo === 'Tu trabajo de campo' && visto['Propietario'].titulo === 'Tu papel en el servicio',
   'los dos roles del servicio tienen cada uno el suyo, distinto entre sí');
ok(new Set(ROLES.map(r => visto[r].titulo)).size === ROLES.length,
   `y cada cargo el suyo, no el de quien participa: ${['Gestor', 'Anfitrión'].map(r => `${r}, «${visto[r].titulo}»`).join('; ')}`);
ok(!/Firma tu contribución|Compara de dos en dos/.test(visto['Gestor'].pasos.slice(0, 3).join('|')),
   'al Gestor, en su puesto, no se le explica primero cómo se firma ni cómo se vota');
ok(/[Cc]otej/.test(visto['Gestor'].pasos.slice(0, 3).join('|')), 'sino cómo se coteja');
// Lo que le falta a la DEMO para un comicio real no depende del puesto: los
// cinco leen la misma lista, la del README, con el enlace a él.
ok(ROLES.every((r) => visto[r].faltas.join('|') === LO_QUE_LE_FALTA.map((f) => f.q).join('|') && visto[r].alReadme === EN_EL_REPOSITORIO.faltas),
   `los cinco roles leen lo que le falta a la DEMO para un comicio real, ${LO_QUE_LE_FALTA.length} preguntas, con el enlace al README`
   + (ROLES.some((r) => visto[r].faltas.length !== LO_QUE_LE_FALTA.length) ? `; no: ${ROLES.map((r) => `${r}, ${visto[r].faltas.length}`).join('; ')}` : ''));
// Un acto, un nombre: la sala dice «Editable hasta…» y «Puedes editarla», y la
// pregunta de la Ayuda, «Editar es volver a firmar».
ok(/Puedes editarla o retirarla mientras la sala siga abierta/.test(visto['Participante'].pasosTexto),
   'el paso de la firma dice «editarla», como las reglas y el acuse de la sala');

// Un alta declinada no la devuelve a la cola solo un Gestor: también el
// Anfitrión, que coteja como ellos. Así lo dice Mi perfil, y así ha de decirlo
// la ayuda del Gestor.
ok(visto['Gestor'].declinada.includes('cualquier Gestor o el Anfitrión de tu casa puede devolverla a la cola'),
   `y la del Gestor, que un alta declinada la devuelve un Gestor o el Anfitrión: «${visto['Gestor'].declinada}»`);
// El calendario del primer comicio de una casa lo fija quien la despliega:
// la ayuda de su Anfitrión no se lo atribuye.
const { yo, quien } = visto['Anfitrión'].calendario;
ok(!!quien && quien !== yo && /^El calendario, que fija quien convoca: tú o, en el primer comicio de la casa, quien la despliega\./.test(visto['Anfitrión'].fase),
   `y la del Anfitrión no atribuye a ${yo} el calendario que firmó ${quien}: «${visto['Anfitrión'].fase}»`);

// El código de un fundador se reemite en Espacios, que no se abre a la
// Dirección: su ayuda dice quién lo emite y dónde.
ok(visto['Propietario'].espacios !== '/espacios' && /^No, .*uno de tus Técnicos le emite otro, en Espacios/.test(visto['Propietario'].fundador),
   `y la de la Dirección, a la que Espacios devuelve a ${visto['Propietario'].espacios}, que el código de un fundador lo reemite allí un Técnico: «${visto['Propietario'].fundador}»`);

console.log('\n— En el modo participación, el cargo lee la ayuda de quien participa —');
for (const rol of ['Gestor', 'Anfitrión']) {
  ok(visto[rol].participando === 'Cómo participar', `${rol} en modo participación: «${visto[rol].participando}»`);
}
// Se vigila el título del paso de la Votación que sí lee quien participa, con
// su control positivo: una frase que no está en ninguna guía no podría fallar.
const PASO_DE_VOTAR = /Compara de dos en dos/;
ok(PASO_DE_VOTAR.test(visto['Participante'].pasos.join('|')),
   'quien participa lee el paso de la Votación, «Compara de dos en dos»');
ok(!PASO_DE_VOTAR.test(visto['Propietario'].pasos.join('|')),
   'a la Dirección no se le dice que compare contribuciones');
ok(!PASO_DE_VOTAR.test(visto['Técnico'].pasos.join('|')),
   'ni al Técnico, que tampoco vota en la casa que visita');

console.log('\n— Nadie recibe un canal para denunciarse a sí mismo —');
{
  const propio = { Gestor: /a los Gestores/i, Propietario: /Escribir a la Dirección/i, 'Anfitrión': /Escribir al Anfitrión\b/i };
  for (const [rol, patron] of Object.entries(propio)) {
    const enlaces = visto[rol].enlaces.map(e => e.t).join(' | ');
    ok(!patron.test(enlaces), `${rol}: no se le ofrece escribirse a sí mismo (${enlaces.split(' | ').filter(x => /Escribir|Leer/.test(x)).join(', ') || '—'})`);
  }
  ok(visto['Propietario'].recurso === 'Lo que te escriben',
     'y a la Dirección se le llama a las cosas por su nombre: recibe, no denuncia');
  ok(visto['Técnico'].enlaces.filter(e => /Escribir/.test(e.t)).length === 1,
     'el Técnico tiene una sola instancia por encima: la Dirección');
}

// La correspondencia abre por quien la ayuda propone primero, y lo nombran
// igual: el Gestor escribe al Anfitrión en singular, que en cada casa hay uno.
// Se comparan como se ven, sin una lista escrita aquí. La Dirección queda
// fuera: su enlace no propone a quién escribir, sino leer lo que le escriben.
console.log('\n— La correspondencia abre por quien la ayuda propone primero, y el buzón vacío lo llama igual —');
for (const rol of ['Participante', 'Gestor', 'Anfitrión', 'Técnico']) {
  const { escribir, grupo, vacio } = visto[rol];
  ok(grupo === escribir[0]?.grupo, `${rol}: la ayuda le propone «${escribir[0]?.grupo}» y la correspondencia abre por «${grupo}»`);
  ok(vacio === escribir[0]?.t, `  la ayuda propone «${escribir[0]?.t}» y el buzón vacío, «${vacio}»`);
  ok(escribir.every(e => e.abre === e.grupo), `  y cada enlace abre su pestaña: ${escribir.map(e => `«${e.grupo}», la «${e.abre}»`).join('; ')}`);
}
ok(!/a los Anfitriones/.test(`${visto['Gestor'].escribir[0].t} ${visto['Gestor'].vacio}`), 'el Gestor escribe al Anfitrión de su casa, que es uno');
ok(visto['Propietario'].abre.vista === 'buzon' && visto['Propietario'].abre.elegidos.length === 1 && /^Recibidos/.test(visto['Propietario'].abre.elegidos[0]),
   `y el enlace de la Dirección abre el ${visto['Propietario'].abre.vista ?? '—'}, en «${visto['Propietario'].abre.elegidos.join('», «') || '—'}»`);

// En una casa sin Gestor, quien participa acude al Anfitrión, que coteja. La
// ayuda, la correspondencia y el buzón vacío no han de mandar a la pestaña
// vacía de los Gestores.
console.log('\n— En una casa sin Gestor, la ayuda y la correspondencia proponen al Anfitrión —');
{
  const page = await ir('Participante', 'Votación', null, { etiqueta: 'sin Gestor' });
  const ateneo = await svc(page, (s) => s.comicioActivo());
  await volverAEntrar(page, 'Propietario');
  ok(await svcCon(page, (s, id) => s.nombrar(s.casaDelComicio(id), 'María González', 'Participante') === 'ok', ateneo), 'la Dirección deja al Ateneo sin Gestora');
  await volverAEntrar(page, 'Participante', 'Votación');
  const { texto, enlaces } = await recurso(page);
  ok(enlaces[0]?.t === 'Escribir al Anfitrión' && enlaces[0]?.href === '#/comunicacion#anfitrion'
     && !enlaces.some(e => /Gestores/.test(e.t)),
     `la ayuda propone primero escribir al Anfitrión: ${enlaces.map(e => `${e.t} → ${e.href}`).join(', ')}`);
  ok(texto.includes('Tu casa no tiene Gestor: acude al Anfitrión') && !/Acude a los Gestores/.test(texto),
     `y lo dice: «${texto}»`);
  // La respuesta sobre los tres pasos tampoco da por hecho que coteje un
  // Gestor.
  const respuesta = await respuestaA(page, '¿Basta con registrarme para estar en el censo?');
  ok(/Si quien coteja en tu casa declina tu alta, lo ves en tu Inicio y en tu perfil, con su motivo y su nombre\. Desde tu Inicio, puedes escribir para que la devuelvan a la cola\./.test(respuesta)
     && !/un Gestor/.test(respuesta), `y la respuesta sobre el alta declinada no da por hecho que coteje un Gestor: «${respuesta}»`);
  await ve(page, '/#/comunicacion');
  const partida = await grupoDe(page);
  ok(partida === 'anfitrion', `la correspondencia abre por la misma pestaña: «${partida}»`);
  await sinCorreo(page);
  const vacio = page.locator('[data-buzon-vacio] a');
  ok((await vacio.innerText()).trim() === 'Escribir al Anfitrión' && (await vacio.getAttribute('href')).endsWith('#anfitrion'),
     `y el buzón vacío propone lo mismo: «${(await vacio.innerText()).trim()}» → ${await vacio.getAttribute('href')}`);

  // La pestaña de los Gestores, vacía, dice quién coteja y lleva a él, o, a
  // quien coteja, a nombrar uno.
  const vista = await pestana(page, 'gestores');
  ok(vista.texto.includes('Esta casa no tiene Gestor: las altas las coteja su Anfitrión.') && !/No hay personas/.test(vista.texto)
     && vista.enlace?.t === 'Escribir al Anfitrión' && vista.enlace?.href === '#/comunicacion#anfitrion',
     `la pestaña vacía de los Gestores dice quién coteja y lleva a él: «${vista.texto}» ${JSON.stringify(vista.enlace)}`);
  await volverAEntrar(page, 'Anfitrión', 'Votación');
  const suya = await pestana(page, 'gestores');
  ok(suya.texto.includes('Esta casa no tiene Gestor: las altas las cotejas tú.')
     && suya.enlace?.t === 'Nombrar un Gestor' && suya.enlace?.href === '#/permisos',
     `y a su Anfitriona, que las coteja, le propone nombrar uno: «${suya.texto}» ${JSON.stringify(suya.enlace)}`);
  // Sin nadie cotejado a quien nombrar (las demás altas, declinadas), no la
  // manda a Permisos, donde no habría a quién; su Inicio tampoco.
  const nadie = await svc(page, (s) => {
    const yo = s.miNombre();
    s.enCasa(s.casaActiva(), _c => ({ ..._c, miembros: _c.miembros.map(m => m.nombre === yo || !m.alta ? m : { ...m, alta: { ...m.alta, estado: 'RECHAZADA' } }) }));
    return !s.hayAQuienNombrarGestor() && s.altasPorCotejar() === 0;
  });
  const sinNadie = await pestana(page, 'gestores');
  ok(nadie && sinNadie.texto.includes('Esta casa no tiene Gestor: las altas las cotejas tú.') && sinNadie.enlace === null,
     `y sin nadie cotejado a quien nombrar, no la manda a Permisos: «${sinNadie.texto}» ${JSON.stringify(sinNadie.enlace)}`);
  await ve(page, '/#/panel-anfitrion');
  const paso = (await page.locator('app-ahora').innerText()).replace(/\s+/g, ' ');
  ok(!/Gestor/.test(paso) && /Votación|votarse|votación/.test(paso),
     `ni su Inicio, que pasa a lo que toca en la fase: «${paso}»`);
  const permisos = (await page.locator('li[app-entrada]').filter({ hasText: 'Administra los permisos' }).locator('p').first().innerText()).trim();
  ok(permisos === 'Aún no hay a quién nombrar Gestor: ningún otro miembro de la casa tiene la cuenta cotejada.',
     `y la entrada de los permisos dice por qué no nombra a nadie: «${permisos}»`);
  await page.close();
}

// Por la puerta del Participante entra también quien es Gestor o Anfitrión de
// la casa: participa, pero sigue siendo quien es. Su ayuda y su correspondencia
// no lo mandan a escribirse a sí mismo, ni le dicen que no hay nadie con su
// rol. Quien entra por un puesto del servicio, en cambio, es su puesto.
console.log('\n— Quien entra como Participante siendo Gestor o Anfitrión no se busca a sí mismo —');
{
  const page = await ir('Participante', 'Votación', null, { etiqueta: 'su propio rol' });
  const nombrar = (cambios) => svcCon(page, (s, cambios) => cambios.every(([id, nombre, rol, motivo]) => s.nombrar(s.casaDelComicio(id), nombre, rol, motivo) === 'ok'), cambios);
  // Sin fragmento y sin un grupo elegido antes, que el directorio recuerda.
  const partida = async () => { await ve(page, '/#/ayuda'); await ve(page, '/#/comunicacion'); return grupoDe(page); };
  ok(await activarCuenta(page), 'la cuenta de la DEMO, activada');
  const { ateneo, yo } = await svc(page, (s) => ({ ateneo: s.comicioActivo(), yo: s.miNombre() }));

  await volverAEntrar(page, 'Propietario');
  ok(await nombrar([[ateneo, yo, 'Gestor'], [ateneo, 'María González', 'Participante']]),
     `la Dirección hace de ${yo} el único Gestor del Ateneo`);
  await volverAEntrar(page, 'Participante', 'Votación');
  ok(await svc(page, (s) => s.miRol() === 'Participante' && s.rolPropio() === 'Gestor'),
     'entra por la puerta del Participante, y en su casa sigue siendo su Gestor');
  const suya = await pestana(page, 'gestores');
  ok(suya.texto.includes('El único Gestor de esta casa eres tú') && !/No hay personas/.test(suya.texto),
     `la pestaña de los Gestores le dice que el único es él: «${suya.texto}»`);
  const porDonde = await partida();
  ok(porDonde === 'anfitrion', `la correspondencia abre, como al Gestor, por su Anfitriona, no por su propia pestaña: «${porDonde}»`);
  const comoGestor = await recurso(page);
  ok(comoGestor.texto.startsWith('Los Gestores sois el canal de vuestra casa') && !comoGestor.enlaces.some(e => e.href.endsWith('#gestores')),
     `y su ayuda le propone a quién acude un Gestor, no escribir a los Gestores: «${comoGestor.texto.slice(0, 60)}…» ${comoGestor.enlaces.map(e => e.href).join(', ')}`);

  await volverAEntrar(page, 'Propietario');
  ok(await nombrar([[ateneo, yo, 'Anfitrión', 'Lo pide la junta']]), 'la Dirección le da la anfitrionía: la casa se queda sin Gestor');
  await volverAEntrar(page, 'Participante', 'Votación');
  const anfitrion = await pestana(page, 'anfitrion');
  ok(anfitrion.texto.includes('El Anfitrión de esta casa eres tú') && !/No hay personas/.test(anfitrion.texto),
     `como Anfitrión, su pestaña le dice que es él: «${anfitrion.texto}»`);
  const sinGestor = await pestana(page, 'gestores');
  ok(sinGestor.texto.includes('Esta casa no tiene Gestor: las altas las cotejas tú.') && sinGestor.enlace === null,
     `la de los Gestores, que las altas las coteja él, sin mandarle a escribirse ni a nombrar a nadie, que como Participante no nombra: «${sinGestor.texto}» ${JSON.stringify(sinGestor.enlace)}`);
  ok(await partida() === 'tecnicos', 'la correspondencia abre por los Técnicos, como al Anfitrión');
  const comoAnfitrion = await recurso(page);
  // A sus Técnicos y, si el problema es uno de ellos, a la Dirección, que los
  // nombra; nunca a escribirse a sí mismo.
  ok(comoAnfitrion.texto.startsWith('¿Fallos técnicos, una casa que no puedes reparar')
     && comoAnfitrion.enlaces.map(e => e.href).join() === '#/comunicacion#tecnicos,#/comunicacion#propietario',
     `y su ayuda, a sus Técnicos y, por un Técnico, a la Dirección: «${comoAnfitrion.texto.slice(0, 60)}…» ${comoAnfitrion.enlaces.map(e => e.href).join(', ')}`);

  // Una sesión del servicio es su puesto: el Técnico de visita sigue siendo
  // Técnico aunque su nombre tenga en la casa cuenta de Anfitrión.
  await volverAEntrar(page, 'Técnico');
  await ve(page, '/#/espacios');
  await visitarConMotivo(page, page.locator(`[data-acceder="${ateneo}"]`)); await asentado(page, 700);
  const tecnico = await svc(page, (s) => {
    const yo = s.miNombre();
    s.enMiembro(s.casaActiva(), yo, m => ({ ...m, rol: 'Anfitrión', alta: { estado: 'VERIFICADA' } }));
    return { visita: !!s.conectada(), confianza: s.rolDeConfianza(), propio: s.rolPropio() };
  });
  ok(tecnico.visita && tecnico.confianza === 'Anfitrión' && tecnico.propio === 'Técnico',
     `de visita, con su nombre de Anfitrión en la casa, sigue siendo su Técnico: ${JSON.stringify(tecnico)}`);
  ok(await partida() === 'propietario', 'y su correspondencia abre por la Dirección, como a cualquier Técnico');
  const comoTecnico = await recurso(page);
  ok(comoTecnico.enlaces.length > 0 && comoTecnico.enlaces.every(e => e.href.endsWith('#propietario')),
     `y su ayuda, a la Dirección: «${comoTecnico.texto.slice(0, 60)}…» ${comoTecnico.enlaces.map(e => e.href).join(', ')}`);
  await page.close();
}

// Las preguntas frecuentes, por su botón: las de lo que le falta a la DEMO,
// al lado, no se cuentan con ellas.
const PREGUNTAS_DE_LA_AYUDA = 'main section[aria-labelledby="preguntas-frecuentes"] button[aria-expanded]';

// Un desplegable dice si está abierto: se lee por nombre y papel, como quien
// no ve la flecha.
console.log('\n— Cada pregunta dice si su respuesta está abierta —');
{
  const page = await ir('Participante', 'Votación', '/#/ayuda');
  const preguntas = page.locator(PREGUNTAS_DE_LA_AYUDA);
  const cuantas = await preguntas.count();
  ok(cuantas === 15, `las ${cuantas} preguntas lo dicen, de quince`);
  const primera = preguntas.first();
  const estado = () => primera.getAttribute('aria-expanded');
  ok(await estado() === 'false', 'cerrada, dice que está cerrada');
  await primera.click();
  await asentado(page, 300);
  const abiertas = await page.locator(PREGUNTAS_DE_LA_AYUDA + '[aria-expanded="true"]').count();
  ok(await estado() === 'true' && abiertas === 1, `abierta, que está abierta, y solo ella (${abiertas})`);
  await primera.click();
  await asentado(page, 300);
  ok(await estado() === 'false', 'y cerrada otra vez, cerrada');

  // La hoja no se despliega: en papel salen las quince respuestas, enteras (sin
  // el fundido de entrada de la pantalla) y sin la flecha que las abre, y al
  // acabar, la pantalla vuelve a como estaba.
  console.log('\n— En papel, las quince respuestas, enteras y sin la flecha; al acabar, como estaban —');
  await primera.click(); await asentado(page, 300);
  const mirar = () => page.evaluate(() => {
    const vistas = [...document.querySelectorAll('main [data-respuesta]')].filter((e) => e.checkVisibility());
    return {
      respuestas: vistas.length,
      enteras: vistas.filter((e) => getComputedStyle(e).opacity === '1').length,
      flechas: [...document.querySelectorAll('main section[aria-labelledby="preguntas-frecuentes"] button[aria-expanded] svg')].filter((e) => e.checkVisibility()).length
    };
  });
  await aPapel(page);
  const papel = await mirar();
  ok(papel.respuestas === 15 && papel.enteras === 15 && papel.flechas === 0,
     `en papel salen las ${papel.respuestas} respuestas, de quince, ${papel.enteras} enteras, y ${papel.flechas} flechas`);
  // Y el enlace que sale de la aplicación, con su dirección detrás, como en los
  // manuales: en papel no se pulsa.
  const doi = await page.evaluate(() => {
    const a = document.querySelector('main a[href^="https://doi.org"]');
    return a ? getComputedStyle(a, '::after').content : null;
  });
  ok(doi?.includes('https://doi.org/10.5281/zenodo.18703650'), `y el diseño de origen lleva detrás su dirección: ${doi}`);
  // La nota de la DEMO que dice que los buzones del escenario no los lee nadie
  // es de la pantalla: en papel no sale. En la pantalla, con su marca y sin
  // enlaces: no remite a ningún sitio donde contar nada.
  const buzones = () => page.evaluate(() => {
    const p = document.querySelector('main [data-buzones-del-escenario]');
    return p && { ve: p.checkVisibility(), marca: p.querySelector('.recuadro-marca')?.textContent, enlaces: p.querySelectorAll('a').length,
      texto: p.innerText.replace(/\s+/g, ' ').trim() };
  });
  ok((await buzones())?.ve === false, 'y la nota de los buzones del escenario no sale en papel');
  await aPantalla(page); await asentado(page, 300);
  const nota = await buzones();
  ok(nota?.ve && nota.marca === 'DEMO' && nota.enlaces === 0 && /no los lee nadie: lo que escribas en ellos no sale de esta pestaña\.$/.test(nota.texto),
     `en la pantalla, la ayuda dice, con la marca de la DEMO, que los buzones del escenario no los lee nadie: ${JSON.stringify(nota)}`);
  const pantalla = await mirar();
  ok(pantalla.respuestas === 1 && pantalla.flechas === 15,
     `y al acabar, la pantalla vuelve a como estaba: ${pantalla.respuestas} abierta, con sus ${pantalla.flechas} flechas`);
  await page.close();
}

// Los pasos de la ayuda son las fases, con la actual marcada; el botón final
// lleva a la sala que la fase tiene abierta para quien lee, o a su Inicio. Las
// barras de la metodología y del manifiesto siguen la misma regla.
console.log('\n— La despedida lleva a lo que la fase tiene abierto —');
{
  const leer = (page) => page.evaluate(() => {
    const main = document.querySelector('main');
    const despedida = main.querySelector('[data-despedida]');
    return {
      boton: despedida.innerText.trim(),
      destino: despedida.getAttribute('href'),
      enCurso: [...main.querySelectorAll('[aria-current="step"] h3')].map(h => h.innerText.trim()),
      caben: /En este comicio caben?\b/.test(main.querySelector('[data-pasos]').innerText),
      fases: [...main.querySelectorAll('[data-pasos] h3')].map(h => h.previousElementSibling?.textContent.trim()),
      // El número de cada paso, frente a la chapa de toda secuencia en su
      // estado: la del acento para el paso en curso; la de contorno, los demás.
      numeros: (() => {
        const mira = (e) => { const s = getComputedStyle(e); return [s.width, s.height, s.fontFamily, s.fontSize, s.fontWeight, s.backgroundColor, s.borderTopColor, s.color].join(' '); };
        const patron = (clase) => {
          const e = Object.assign(document.createElement('span'), { className: 'numero-de-paso ' + clase, textContent: '1' });
          main.append(e); const m = mira(e); e.remove(); return m;
        };
        const acento = patron('chapa-acento'), contorno = patron('chapa-contorno');
        return [...main.querySelectorAll('[data-pasos] li')].map((li) => {
          const n = li.querySelector('[data-chapa="paso"]');
          return !!n && mira(n) === (li.getAttribute('aria-current') === 'step' ? acento : contorno);
        });
      })()
    };
  });
  const activar = (s) => s.activarConCodigo(s.estadoDeLaCuenta(s.miNombre()).codigo ?? '') === 'ok';
  // La cuenta aún sin cotejar: nadie le ha emitido código.
  const pendiente = (s) => s.enMiembro(s.casaActiva(), s.miNombre(), m => ({ ...m, alta: { estado: 'PENDIENTE' } }));

  // Cada fase, en una pestaña: sus casos se preparan uno sobre otro.
  const casos = [
    { fase: 'Registro', boton: 'Ir a Inicio', destino: '/panel', enCurso: ['Entra en el censo'],
      por: 'antes de la Publicación no hay sala abierta: a Inicio, que dice cuándo abre' },
    { fase: 'Publicación', boton: 'Escribir mi contribución', destino: '/publicar', enCurso: ['Firma tu contribución'],
      por: 'con el código en la mano, a la sala, que lo activa en su puerta' },
    { fase: 'Publicación', preparar: activar, boton: 'Escribir mi contribución', destino: '/publicar',
      enCurso: ['Firma tu contribución'], por: 'con la cuenta activada, a la sala de publicación' },
    { fase: 'Publicación', preparar: pendiente, boton: 'Ir a Inicio', destino: '/panel', enCurso: ['Firma tu contribución'],
      por: 'sin código aún no hay nada que activar: a Inicio, que dice a quién acudir' },
    { fase: 'Votación', preparar: activar, boton: 'Empezar a votar', destino: '/votar',
      enCurso: ['Compara de dos en dos'], por: 'en la Votación, a votar, con el nombre del acto de «Ahora»' },
    { fase: 'Votación', preparar: (s, atrasar) => { const par = s.proponerComparacion(); atrasar(s); s.votar(par[0].id, par[1].id); }, boton: 'Seguir votando', destino: '/votar', enCurso: ['Compara de dos en dos'],
      por: 'desde el primer voto, «Seguir votando», como lo llama «Ahora»' },
    { fase: 'Votación', agotar: true, boton: 'Ir a Inicio', destino: '/panel', enCurso: ['Compara de dos en dos'],
      por: 'con las comparaciones agotadas no queda nada que votar: a Inicio' },
    { fase: 'Clasificación', boton: 'Ver los Referentes', destino: '/auditoria#referentes',
      enCurso: ['Descubre el consenso'], por: 'concluido el comicio, a los Referentes, que no piden la cuenta activada' },
    { fase: 'Clasificación', preparar: pendiente, boton: 'Ir a Inicio', destino: '/panel', enCurso: ['Descubre el consenso'],
      por: 'pero sí cotejada: Transparencia no se abre al alta sin cotejar, y a Inicio, que dice por qué' }
  ];
  let page, fase;
  for (const c of casos) {
    if (c.fase !== fase) { await page?.close(); fase = c.fase; page = await ir('Participante', fase, null, { etiqueta: fase }); }
    if (c.preparar) await svc(page, c.preparar);
    // Si el botón lleva a Inicio, no es por otra cosa: las comparaciones se
    // agotaron, y había alguna que agotar.
    if (c.agotar) {
      const { emitidos, techo } = await agotarElTecho(page);
      ok(techo > 0 && emitidos === techo, `se emiten las ${techo} comparaciones del techo (${emitidos})`);
    }
    await ve(page, '/#/ayuda');
    const d = await leer(page);
    ok(d.boton === c.boton && d.destino === '#' + c.destino,
       `${c.fase}: «${d.boton}» → ${d.destino}; ${c.por}`);
    ok(JSON.stringify(d.enCurso) === JSON.stringify(c.enCurso),
       `y marca en curso ${c.enCurso.length ? '«' + c.enCurso[0] + '»' : 'ningún paso'} (${d.enCurso.join(', ') || 'ninguno'})`);
    ok(d.numeros.length === 4 && d.numeros.every(Boolean),
       `con el número de toda secuencia, en el acento el del paso en curso (${d.numeros.map((x) => x ? 'sí' : 'no').join(', ')})`);
    // Antes de la Votación, el techo diría cuántas se han firmado, y después ya
    // no se vota.
    ok(d.caben === (c.fase === 'Votación'),
       `y ${d.caben ? 'dice' : 'calla'} cuántos duelos caben en el comicio, que solo se dice mientras se vota`);
    if (c.fase === 'Registro') {
      // La del paso en curso lo dice tras su fase («Registro · en curso»).
      ok(d.fases.map((f) => f.split(/\s*·\s*/)[0]).join('|') === 'Registro|Publicación|Votación|Clasificación',
         `los cuatro pasos dicen su fase, y el primero es entrar en el censo: ${d.fases.join(', ')}`);
    }
    if (c.boton === 'Escribir mi contribución' || c.fase === 'Registro') {
      // La barra de la metodología: la misma regla en corto. Sin sala abierta,
      // también «Ir»: su flecha va hacia delante, como la del pie de la ayuda.
      await ve(page, '/#/metodologia');
      const barra = await page.evaluate(() => {
        const a = document.querySelector('app-barra-publica [data-salida]');
        return { texto: a.innerText.trim(), destino: a.getAttribute('href') };
      });
      const [texto, destino] = c.fase === 'Registro' ? ['Ir a Inicio', '#/panel'] : ['Ir a publicar', '#/publicar'];
      ok(barra.texto === texto && barra.destino === destino,
         `y la barra de la metodología, lo mismo en corto: «${barra.texto}» → ${barra.destino}`);
    }
  }
  await page.close();
}

await fin();
