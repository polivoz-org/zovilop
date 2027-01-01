// A quien concierne un acta del registro se le dice en su Inicio: quién la
// firmó y cuándo, qué hizo, qué le cambia y a quién escribir si algo no
// le cuadra. Hasta que la da por leída.
//
// Lo sembrado es la historia de la DEMO, y se da por leído: ningún Inicio
// sembrado avisa de nada. Lo que se firma después, sí, a quien concierne y a
// nadie más: su nombramiento o su relevo, la corrección de su vínculo y su
// exclusión por nombre de un comicio; por su cargo, la clave renovada (al
// Gestor, que la reparte) y el marco que deja fuera un comicio abierto (al
// Anfitrión); y el fin de una visita de soporte, a quien lee la casa. Todo en
// la Coral de Torrecierzo (la casa «2», con la junta, el comicio «6»).
import { URL, AXE, svc, svcCon, abrirNavegador, quieto, asentado, infraccionesDeAxe, transicionesAcabadas } from './comun.mjs';

const { ok, ir, nuevaSesion, fin } = await abrirNavegador({ width: 1280, height: 1000 });

const AVISO = '[data-acta-que-te-concierne]';

// Lo que dice el Inicio de quien mira: cada aviso con su tipo, su texto y sus
// enlaces.
const avisos = (page) => page.locator(AVISO).evaluateAll((lis) => lis.map((li) => ({
  tipo: li.dataset.tipo, texto: li.textContent.replace(/\s+/g, ' ').trim(),
  enlaces: [...li.querySelectorAll('a')].map((a) => ({ texto: a.textContent.replace(/\s+/g, ' ').trim(), href: a.getAttribute('href') }))
})));

// Encarna a alguien de la Coral, con su puesto, y va a su Inicio, el de la
// junta o el de otro comicio de la casa.
const INICIO = { Participante: '/panel', Gestor: '/panel-gestor', 'Anfitrión': '/panel-anfitrion' };
async function como(page, nombre, puesto, comicio = '6') {
  await svcCon(page, (s, [n, p, c]) => { s._sesion.update(z => ({ ...z, nombre: n, puesto: p, comicio: c, modoParticipacion: false })); }, [nombre, puesto, comicio]);
  await page.goto(URL + '/#' + INICIO[puesto]); await quieto(page);
  return avisos(page);
}

console.log('\n— Lo sembrado no avisa: es la historia de la DEMO —');
for (const [rol, fase] of [['Participante', 'Votación'], ['Gestor', 'Verificación'], ['Anfitrión', 'Registro']]) {
  const page = await ir(rol, fase);
  ok(await page.locator(AVISO).count() === 0, `${rol}: su Inicio no avisa de nada, aunque el registro lo nombre`);
  await page.close();
}

console.log('\n— A cada cual, lo que le concierne, y a nadie más —');
const page = await nuevaSesion();
await page.goto(URL + '/#/'); await quieto(page);
const hecho = await svc(page, (s) => {
  s.entrarConRol('Anfitrión', '6');
  return {
    yo: s.miNombre(),
    nombra: s.nombrar('2', 'Nuria Cano', 'Gestor'),
    corrige: s.cotejarVinculo('Ismael Prat', 'Cuerda de tenores'),
    clave: !!s.renovarClave(),
    excluye: s.declararAmbito('6', { vinculos: null, incluidos: [], excluidos: ['Ismael Prat'] })
  };
});
ok(hecho.yo === 'Rosa Iglesias' && hecho.nombra === 'ok' && hecho.corrige === 'ok' && hecho.clave && hecho.excluye === 'ok',
   `la Anfitriona de la Coral nombra Gestora, corrige un vínculo, renueva la clave y deja fuera a alguien de la junta: ${JSON.stringify(hecho)}`);

{
  const nuria = await como(page, 'Nuria Cano', 'Gestor');
  ok(nuria.map(a => a.tipo).join() === 'cargo,clave', `Nuria Cano, nombrada, sabe de su nombramiento y de la clave nueva: ${nuria.map(a => a.tipo)}`);
  const cargo = nuria.find(a => a.tipo === 'cargo');
  ok(/^Rosa Iglesias, el \d\d\/\d\d\/\d{4} a las \d\d:\d\d: Te asigna el rol Gestor\. Con tu cuenta activada, cotejas las altas/.test(cargo?.texto ?? ''),
     `dice quién, cuándo, qué hizo y qué cambia: «${cargo?.texto}»`);
  ok(cargo?.enlaces.length === 1 && cargo.enlaces[0].texto === 'escribe a Rosa Iglesias'
     && cargo.enlaces[0].href === '#/comunicacion?para=Rosa%20Iglesias#anfitrion',
     `y a quién escribir, con el redactor ya dirigido: ${JSON.stringify(cargo?.enlaces)}`);
  const titulo = (await page.locator('[data-actas-que-te-conciernen] p.font-semibold').first().innerText()).trim();
  ok(titulo === '2 actas del registro administrativo te conciernen', `bajo un título que las cuenta: «${titulo}»`);
}
{
  const tomas = await como(page, 'Tomás Vela', 'Gestor');
  ok(tomas.map(a => a.tipo).join() === 'clave' && /Renueva la clave de alta\. La anterior ya no da de alta a nadie\./.test(tomas[0].texto),
     `Tomás Vela, Gestor, sabe de la clave nueva, que reparte, y no del nombramiento de otra: «${tomas[0]?.texto}»`);
  // La Coral no tiene ningún Registro abierto: su Inicio no enseña la clave, y
  // el aviso no le pide que la entregue ya.
  ok(await page.locator('[data-clave-de-alta]').count() === 0
     && /La nueva sale en tu Inicio de Gestor mientras algún comicio de la casa está en Registro: entrégala entonces a quien se incorpore\./.test(tomas[0].texto),
     'sin ningún Registro abierto, no la ve, y el aviso dice cuándo saldrá');
}
{
  const ismael = await como(page, 'Ismael Prat', 'Participante');
  const texto = ismael.map(a => a.texto).join(' | ');
  ok(ismael.map(a => a.tipo).join() === 'cotejo,ambito'
     && /Corrige tu vínculo de «Cuerda de bajos» a «Cuerda de tenores»\./.test(texto)
     && /Declara el ámbito de «Junta de temporada» y te deja fuera por nombre\. En ese comicio, no firmas ni votas/.test(texto),
     `Ismael Prat sabe de la corrección de su vínculo y de que la junta lo deja fuera: «${texto}»`);
}
for (const [nombre, puesto] of [['Berta Nogal', 'Participante'], ['Rosa Iglesias', 'Anfitrión'], ['Juan Bonito Bueno', 'Participante']]) {
  const suyos = await como(page, nombre, puesto);
  ok(suyos.length === 0, `${nombre}: nada, ni lo que firmó ni lo de los demás`);
}

console.log('\n— «Entendido» las da por leídas, y solo esas —');
{
  await como(page, 'Nuria Cano', 'Gestor');
  await transicionesAcabadas(page);
  await page.addScriptTag({ content: AXE });
  const infracciones = (await page.evaluate(infraccionesDeAxe)).map(v => `${v.id} (${v.impacto}, ${v.nodos.length}): ${v.nodos[0].donde}`);
  ok(infracciones.length === 0, `su Inicio con los avisos, sin infracciones de accesibilidad${infracciones.length ? ': ' + infracciones.join('; ') : ''}`);
  // El enlace abre el redactor ya dirigido a quien firmó, y leerlo no es darlo
  // por leído: a la vuelta, siguen.
  await page.locator('[data-acta-que-te-concierne][data-tipo="cargo"] a[data-escribir-por-el-acta]').click(); await asentado(page, 600);
  const redactor = (await page.locator('app-redaccion h3').innerText()).trim();
  ok(page.url().endsWith('/comunicacion#anfitrion') && redactor === 'Escribir a Rosa Iglesias',
     `«escribe a Rosa Iglesias» abre el redactor dirigido a ella: «${redactor}»`);
  await page.keyboard.press('Escape');
  await page.goto(URL + '/#/panel-gestor'); await quieto(page);
  ok(await page.locator(AVISO).count() === 2, '  y a la vuelta los avisos siguen ahí, hasta que se dan por leídos');
  await page.getByRole('button', { name: 'Entendido', exact: true }).click(); await asentado(page, 400);
  const tras = await page.evaluate((sel) => ({ quedan: document.querySelectorAll(sel).length, foco: document.activeElement?.tagName }), AVISO);
  ok(tras.quedan === 0 && tras.foco === 'H1', `se van, y el foco va al título de la pantalla: ${JSON.stringify(tras)}`);
  await page.reload(); await quieto(page);
  ok(await page.locator(AVISO).count() === 0, 'y no vuelven al recargar: lo leído se guarda con la cuenta');
  const marca = await svc(page, (s) => s.aparte.enterados().filter(m => m.de === 'Nuria Cano').map(m => ({ ...m })));
  ok(marca.length === 1 && marca[0].casa === '2' && marca[0].hasta > 0, `una marca por cuenta y casa: ${JSON.stringify(marca)}`);
  await svc(page, (s) => { s._sesion.update(z => ({ ...z, nombre: 'Rosa Iglesias', puesto: 'Anfitrión' })); s.renovarClave(); });
  const nuevos = await como(page, 'Nuria Cano', 'Gestor');
  ok(nuevos.map(a => a.tipo).join() === 'clave', `lo que se firma después sí avisa: ${nuevos.map(a => a.tipo)}`);
}

console.log('\n— El relevo lo firma el servicio: se escribe a la Dirección —');
{
  const r = await svc(page, (s) => {
    s.cerrarSesion();
    s.entrarConRol('Técnico');
    const visita = s.visitarComicio('6', 'Revisión de soporte');
    return { tecnico: s.miNombre(), visita, releva: s.nombrar('2', 'Tomás Vela', 'Anfitrión', 'La Anfitriona no contesta desde hace un mes') };
  });
  ok(r.visita === 'ok' && r.releva === 'ok', `el Técnico, de visita, nombra otro Anfitrión: ${JSON.stringify(r)}`);
  const rosa = await como(page, 'Rosa Iglesias', 'Participante');
  const relevo = rosa.find(a => a.tipo === 'relevo');
  ok(new RegExp(`^${r.tecnico}, el .*: Te releva de la anfitrionía por este motivo: «La Anfitriona no contesta desde hace un mes»\\. Vuelves a Participante`).test(relevo?.texto ?? ''),
     `Rosa Iglesias sabe quién la releva y por qué: «${relevo?.texto}»`);
  ok(relevo?.enlaces.length === 1 && relevo.enlaces[0].texto === 'escribe a la Dirección' && /#propietario$/.test(relevo.enlaces[0].href),
     `y que, si no le cuadra, escribe a la Dirección, que nombra a los Técnicos: ${JSON.stringify(relevo?.enlaces)}`);
  const tomas = await como(page, 'Tomás Vela', 'Anfitrión');
  ok(tomas.some(a => a.tipo === 'cargo' && /Te asigna el rol Anfitrión\. Desde ahora configuras los comicios de la casa/.test(a.texto)),
     `Tomás Vela sabe que ahora es el Anfitrión: ${tomas.map(a => a.tipo)}`);
  // Lo que Rosa Iglesias firmó antes ya no lo puede deshacer ella: a quien aún
  // no lo ha leído, el aviso lo lleva a quien es hoy el Anfitrión.
  const ismael = await como(page, 'Ismael Prat', 'Participante');
  ok(ismael.map(a => a.tipo).join() === 'cotejo,ambito' && ismael.every(a => a.texto.startsWith('Rosa Iglesias, el ') && a.enlaces.length === 1
     && a.enlaces[0].texto === 'escribe al Anfitrión' && a.enlaces[0].href === '#/comunicacion?para=Tom%C3%A1s%20Vela#anfitrion'),
     `Ismael Prat, por lo que firmó quien ya no tiene el cargo, escribe al Anfitrión de hoy: ${JSON.stringify(ismael.map(a => a.enlaces))}`);
}

// La casa ve la visita mientras dura; al terminar, quien lee la casa sabe por
// qué entró el Técnico y lo que firmó en ella. Quien aún no la lee (un alta
// sin cotejar), no.
console.log('\n— Al terminar la visita, la casa sabe por qué entró y qué firmó —');
{
  const r = await svc(page, (s) => {
    const tecnico = s.casa('2').visita?.tecnico;
    s._sesion.update(z => ({ ...z, nombre: tecnico, puesto: 'Técnico', comicio: '6' }));
    const fin = s.terminarVisita();
    const sinCotejar = Object.entries(s.cuentasDe('2')).find(([, c]) => c.rol === 'Participante' && !['CODIGO_EMITIDO', 'VERIFICADA'].includes(c.estado))?.[0];
    return { tecnico, fin, sinCotejar };
  });
  ok(r.fin === 'ok', `${r.tecnico} finaliza su visita a la Coral`);
  const juan = await como(page, 'Juan Bonito Bueno', 'Participante');
  const visita = juan.find(a => a.tipo === 'visita');
  const fecha = '\\d\\d/\\d\\d/\\d{4} a las \\d\\d:\\d\\d';
  ok(juan.map(a => a.tipo).join() === 'visita'
     && new RegExp(`^${r.tecnico}, el ${fecha}: Finaliza la visita de soporte que empezó el ${fecha} por este motivo: «Revisión de soporte»\\. `
       + 'Mientras duraba, firmó 2 actas: «Releva de la anfitrionía a Rosa Iglesias: La Anfitriona no contesta desde hace un mes» y «Asigna el rol Anfitrión a Tomás Vela»\\.').test(visita?.texto ?? ''),
     `Juan Bonito Bueno, que no la vio, sabe desde cuándo, por qué y qué firmó: «${visita?.texto}»`);
  ok(visita?.enlaces.length === 1 && visita.enlaces[0].texto === 'escribe a la Dirección',
     `y que, si no le cuadra, escribe a la Dirección, que nombra a los Técnicos: ${JSON.stringify(visita?.enlaces)}`);
  const rosa = await como(page, 'Rosa Iglesias', 'Participante');
  ok(rosa.map(a => a.tipo).join() === 'relevo,visita', `Rosa Iglesias, su relevo y la visita en que la relevaron: ${rosa.map(a => a.tipo)}`);
  if (r.sinCotejar) {
    const pendiente = await como(page, r.sinCotejar, 'Participante');
    ok(!pendiente.some(a => a.tipo === 'visita'), `${r.sinCotejar}, con el alta sin cotejar, no lee la casa: la visita no le llega`);
  } else ok(false, 'la Coral siembra alguna alta sin cotejar');
}

console.log('\n— El marco que deja fuera un comicio abierto, a su Anfitrión —');
{
  const r = await svc(page, (s) => {
    const votos = s.comicio('6').config.votosPorParticipante;
    s.cerrarSesion();
    s.entrarConRol('Propietario');
    const marco = s.configurarServicio({ votosMax: votos - 1 });
    return { votos, marco };
  });
  ok(r.marco === 'ok', `la Dirección estrecha el marco por debajo de los ${r.votos} votos de la junta: ${r.marco}`);
  const tomas = await como(page, 'Tomás Vela', 'Anfitrión');
  const marco = tomas.find(a => a.tipo === 'marco');
  ok(/Actualiza el marco del servicio: votos por participante, del margen de \d+ a \d+ al de \d+ a \d+.*«Junta de temporada» queda fuera: .*votos por participante, fuera de/.test(marco?.texto ?? '')
     && marco?.enlaces[0]?.texto === 'escribe a la Dirección',
     `su Anfitrión sabe qué comicio queda fuera y en qué: «${marco?.texto}»`);
  const nuria = await como(page, 'Nuria Cano', 'Gestor');
  ok(!nuria.some(a => a.tipo === 'marco'), 'a una Gestora, el marco no le concierne');
  // Lo que la Dirección cambie después sin tocar ese margen no lo dejó fuera.
  await svc(page, (s) => { s.cerrarSesion(); s.entrarConRol('Propietario'); s.configurarServicio({ moneda: 'USD' }); });
  const trasLaMoneda = (await como(page, 'Tomás Vela', 'Anfitrión')).find(a => a.tipo === 'marco');
  ok(!!marco && trasLaMoneda?.texto === marco.texto, `y si después cambia la moneda, el aviso sigue siendo el del margen: «${trasLaMoneda?.texto}»`);
  // Y si después estrecha otro margen, son dos actas, y cada una dice lo suyo.
  await svc(page, (s) => { s.cerrarSesion(); s.entrarConRol('Propietario'); s.configurarServicio({ caracteresMax: s.comicio('6').config.maxCaracteres - 1 }); });
  const [elDeLosVotos, elDeLosCaracteres, ...otros] = (await como(page, 'Tomás Vela', 'Anfitrión')).filter(a => a.tipo === 'marco').map(a => a.texto);
  ok(!!marco && elDeLosVotos === marco.texto && otros.length === 0
     && /Actualiza el marco del servicio: máximo de caracteres por contribución, .*«Junta de temporada» queda fuera: \d+ caracteres, fuera de/.test(elDeLosCaracteres ?? '')
     && !/votos por participante/.test(elDeLosCaracteres ?? ''),
     `y si después estrecha el de los caracteres, hay dos avisos, y ninguno cuenta la causa del otro: «${elDeLosCaracteres}»`);
}

await page.close();

// El registro se lee de un comicio, y el de otro de la casa no lleva el acta de
// su ámbito. Desde ese otro, el aviso dice en cuál está y no ofrece el enlace,
// que abriría un registro sin ella.
console.log('\n— El acta de un ámbito, leída desde otro comicio de la casa —');
{
  const otra = await nuevaSesion();
  await otra.goto(URL + '/#/'); await quieto(otra);
  const declara = await svc(otra, (s) => {
    s.entrarConRol('Anfitrión', '6');
    return s.declararAmbito('6', { vinculos: null, incluidos: [], excluidos: ['Juan Bonito Bueno'] });
  });
  const alRegistro = otra.locator('[data-actas-que-te-conciernen]').getByRole('link', { name: 'Registro administrativo', exact: true });
  const [desdeElRepertorio] = await como(otra, 'Juan Bonito Bueno', 'Participante', '2');
  ok(declara === 'ok' && desdeElRepertorio?.tipo === 'ambito' && /En ese comicio, no firmas ni votas, y su registro administrativo guarda esta acta\./.test(desdeElRepertorio.texto)
     && await alRegistro.count() === 0,
     `en el Repertorio, Juan Bonito Bueno lee en qué registro está, sin un enlace al que no la tiene: «${desdeElRepertorio?.texto}»`);
  await como(otra, 'Juan Bonito Bueno', 'Participante');
  await alRegistro.click(); await asentado(otra, 600);
  ok(otra.url().endsWith('/auditoria#administracion') && await otra.locator('tbody tr', { hasText: 'fuera pese al ámbito: Juan Bonito Bueno' }).count() === 1,
     'y en la junta, el enlace abre el registro que la lleva');
  await otra.close();
}

await fin();
