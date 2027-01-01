// El vínculo con la casa decide en qué comicios entra una persona.
//
// Nace declarado, lo coteja un Gestor o el Anfitrión junto con la identidad y
// cada cambio queda firmado. Sin cotejarlo no hay código, y la cuenta no entra
// en ningún censo.
import { URL, svc, entrar, abrirNavegador, quieto, asentado, volverAEntrar, leerElRegistro, sinGestoraEnElClubAlpino, descripcionDe } from './comun.mjs';

const { ok, ir, nuevaSesion, fin } = await abrirNavegador({ width: 1400, height: 1100 });

// El censo de la casa según el servicio, la consulta que aquí se repite.
const censo = (page) => svc(page, (s) => ({
  censo: s.censoDeLaCasa().map(u => ({ n: u.nombre, vinculo: u.vinculo, dec: u.vinculoDeclarado, e: u.cuenta.estado }))
}));

// Lo que dice el perfil de quién coteja el vínculo propio, y entrar otra vez
// con otro rol en la misma sesión.
const quienLoCoteja = async (page) => {
  await page.goto(URL + '/#/mi-perfil'); await quieto(page);
  return (await page.locator('main').innerText()).match(/no lo cambias tú: lo coteja [^,]+/)?.[0] ?? '';
};

// En el Club Alpino, con el censo abierto: quien se da de alta y, en su misma
// pestaña, la Gestora que lo coteja.
const page = await nuevaSesion();
await entrar(page, 'Participante', 'Registro', { departamento: 'Refugio y rutas' });

console.log('\n— El alta declara; no coteja —');
{
  const d = await censo(page);
  const yo = d.censo.find(u => u.n === 'Juan Bonito Bueno');
  ok(!!yo, 'la cuenta entra en el censo de la casa');
  ok(yo.vinculo === '', 'sin vínculo vigente');
  ok(yo.dec === 'Refugio y rutas', 'con el vínculo que declaró: ' + yo.dec);
  await page.goto(URL + '/#/mi-perfil'); await quieto(page);
  const perfilTxt = await page.locator('main').innerText();
  ok(/Vínculo declarado/.test(perfilTxt) && /a la espera de cotejo/.test(perfilTxt), 'su perfil lo dice así');
  ok(/no lo cambias tú/.test(perfilTxt), 'y dice que no lo cambia él');
  ok(/lo coteja un Gestor o el Anfitrión de tu casa/.test(perfilTxt), '  sino quien coteja en su casa: un Gestor o el Anfitrión');
  ok(await page.getByRole('textbox').count() === 0, 'y no ofrece ningún campo para cambiarlo');
  const r = await svc(page, (s) => ({ rol: s.miRol(), r: s.cotejarVinculo('Marcos Belda', 'Dirección') }));
  ok(r.r === 'sin-alcance', `un ${r.rol} no coteja vínculos, ni llamando al servicio directamente`);
}

console.log('\n— El Gestor lo coteja, y queda firmado —');
{
  await volverAEntrar(page, 'Gestor', 'Registro');
  await page.goto(URL + '/#/verificacion'); await quieto(page);
  const tabla = await page.locator('table').innerText();
  ok(/VÍNCULO/i.test(tabla), 'la columna se llama Vínculo');
  ok(/declara: Refugio y rutas/.test(tabla), 'la pretensión se enseña como tal: ' + (tabla.match(/declara: [^\n]+/) || [''])[0]);
  ok(/Sin cotejar/i.test(tabla), 'y se dice que no está cotejada');

  await page.getByRole('button', { name: /^Cotejar el vínculo de / }).first().click();
  await asentado(page, 300);
  const campo = page.locator('#vinculo-a-cotejar');
  ok(await campo.count() === 1, 'se abre el campo para cotejarlo');
  ok(await campo.inputValue() === 'Refugio y rutas', 'precargado con lo declarado');
  // Lejos del tope no dice nada; cerca, cuánto queda, y su descripción es el
  // tope: la cuenta cambia con cada letra, y se oiría entera cada vez.
  const cuenta = page.locator('app-largo-restante [data-largo-restante]').first();
  const lejos = { texto: (await cuenta.textContent()).trim(), describe: await campo.getAttribute('aria-describedby') };
  const casi = [];
  for (const texto of ['Refugio, rutas y material de alta mon', 'Refugio, rutas y material de alta mont']) {
    await campo.fill(texto);
    await asentado(page, 200);
    casi.push([(await cuenta.innerText()).trim(), await descripcionDe(campo)].join(' / '));
  }
  ok(casi.join(' | ') === 'Quedan 3 de 40 caracteres. / Hasta 40 caracteres. | Quedan 2 de 40 caracteres. / Hasta 40 caracteres.',
     `cerca de él se ve cuánto queda, y al oído, solo lo que admite: «${casi.join('», «')}»`);
  await campo.fill('Refugio, rutas y material de alta montaña');
  await asentado(page, 200);
  const cerca = { texto: (await cuenta.innerText()).trim(), describe: await campo.getAttribute('aria-describedby'), valor: await campo.inputValue() };
  ok(lejos.texto === '' && lejos.describe === null && cerca.valor.length === 40 && /^Has llegado al límite de 40 caracteres/.test(cerca.texto)
     && cerca.describe === 'vinculo-a-cotejar-largo',
     `el vínculo calla su tope lejos de él, y al llegar lo dice, como su descripción: «${cerca.texto}»`);
  await campo.fill('Refugio');   // el Gestor corrige
  await page.getByRole('button', { name: /Cotejar vínculo/ }).click();
  await asentado(page, 700);
  const d = await censo(page);
  const yo = d.censo.find(u => u.n === 'Juan Bonito Bueno');
  ok(yo.vinculo === 'Refugio' && !yo.dec, 'queda cotejado con lo que firmó el Gestor: ' + yo.vinculo);

  const actas = await leerElRegistro(page);
  ok(/Coteja el vínculo de Juan Bonito Bueno: Refugio/.test(actas), 'y el acto queda firmado en el registro administrativo');
}

console.log('\n— Corregirlo sin cambiar nada no firma nada —');
{
  // «Corregir» abre el campo con el vínculo cotejado. Confirmarlo sin cambios no
  // firma una corrección «A → A» en el registro público ni avisa de que queda
  // cotejado. Es el de quien ya figura en el censo: a Juan, sin activar, ningún
  // censo le cambiaría.
  await page.goto(URL + '/#/verificacion'); await quieto(page);
  const nombre = 'Marcos Belda';
  const campo = page.locator('#vinculo-a-cotejar');
  const actas = () => svc(page, (s) => s.registro().map(a => a.accion));
  const confirmar = async (cambiar) => {
    const antes = (await actas()).length;
    await page.getByRole('button', { name: `Corregir el vínculo de ${nombre}`, exact: true }).click(); await asentado(page, 300);
    const vinculo = await campo.inputValue();
    await cambiar(vinculo);
    await page.getByRole('button', { name: 'Cotejar vínculo', exact: true }).click(); await asentado(page, 500);
    // Lo anunciado, en la región que habla: la tarjeta de activar la cuenta
    // tiene la suya, callada con la cuenta ya activada.
    const dice = (await page.locator('app-verificacion app-aviso [role="status"]').allTextContents()).map(t => t.trim()).filter(Boolean).join(' ');
    return { vinculo, nuevas: (await actas()).slice(antes), dice };
  };
  const igual = await confirmar(async () => {});
  ok(igual.nuevas.length === 0, `confirmar el vínculo de ${nombre} tal como estaba («${igual.vinculo}») no firma nada: ${JSON.stringify(igual.nuevas)}`);
  ok(igual.dice === `Nada que corregir: el vínculo de ${nombre} ya era «${igual.vinculo}», y no se firma ninguna acta.`,
     `y el aviso lo dice, sin darlo por cotejado: «${igual.dice}»`);
  ok(await campo.count() === 0, 'y el campo se cierra, como al cotejar');
  // Cambiándolo, sí: la corrección se firma con lo que había y lo que queda.
  const nuevo = igual.vinculo === 'Archivo' ? 'Biblioteca' : 'Archivo';
  const otro = await confirmar(() => campo.fill(nuevo));
  ok(JSON.stringify(otro.nuevas) === JSON.stringify([`Corrige el vínculo de ${nombre}: ${otro.vinculo} → ${nuevo}`]),
     `cambiándolo, la corrección se firma con lo que había y lo que queda: ${JSON.stringify(otro.nuevas)}`);
  ok(otro.dice === `Vínculo de ${nombre} cotejado: ${nuevo}. No cambia quién figura en el censo de ningún comicio.`,
     `y el aviso lo da por cotejado, y dice que nadie entra ni sale del censo del Registro, que es de toda la casa: «${otro.dice}»`);
  // El censo sí cambia: por fijar aún, se publicará con el vínculo nuevo.
  const suyo = (await svc(page, (s) => s.censoDelComicio(s.comicioActivo()).map(u => [u.nombre, u.vinculo]))).find(([n]) => n === nombre)?.[1];
  ok(suyo === nuevo, `y en él, ${nombre} figura ya con el nuevo: «${suyo}»`);
}
await page.close();

console.log('\n— Quien coteja tampoco coteja el suyo, y su perfil nombra a quien sí —');
{
  // Cotejan los Gestores y el Anfitrión, y nadie el suyo. La nota nombra a quien
  // hay: a un Gestor no le dice «lo coteja un Gestor», y a la única Gestora de
  // su casa, o a la que tiene otra sin activar, no le habla de «otro Gestor».
  const page = await ir('Gestor', 'Verificación');   // la Coral: Tomás Vela, su único Gestor
  let nota = await quienLoCoteja(page);
  ok(nota === 'no lo cambias tú: lo coteja el Anfitrión de tu casa', `Gestor único de su casa: «${nota || 'sin nota'}»`);
  await volverAEntrar(page, 'Anfitrión', 'Verificación');
  nota = await quienLoCoteja(page);
  ok(nota === 'no lo cambias tú: lo coteja un Gestor de tu casa', `Anfitrión: «${nota || 'sin nota'}»`);
  ok(await svc(page, (s) => s.nombrar(s.casaActiva(), 'Nuria Cano', 'Gestor') === 'ok'), 'la Anfitriona nombra Gestora a Nuria Cano');
  await volverAEntrar(page, 'Gestor', 'Verificación');
  nota = await quienLoCoteja(page);
  ok(nota === 'no lo cambias tú: lo coteja otro Gestor o el Anfitrión de tu casa', `con otra Gestora en la casa: «${nota || 'sin nota'}»`);
  // Mientras no active su cuenta, no coteja: queda el Anfitrión.
  await svc(page, (s) => s.enMiembro(s.casaActiva(), 'Nuria Cano', m => ({ ...m, alta: { ...m.alta, estado: 'CODIGO_EMITIDO' } })));
  nota = await quienLoCoteja(page);
  ok(nota === 'no lo cambias tú: lo coteja el Anfitrión de tu casa', `y con ella aún sin activar, el Anfitrión: «${nota || 'sin nota'}»`);
  await page.close();
}

console.log('\n— En una casa sin Gestor, el perfil nombra a quien queda —');
{
  // No dice «un Gestor o el Anfitrión» en una casa sin Gestor, ni «un Gestor de
  // tu casa» a un Anfitrión que no tiene ninguno.
  const page = await ir('Propietario');
  ok(await sinGestoraEnElClubAlpino(page), 'la Dirección deja al Club Alpino sin Gestora');
  await volverAEntrar(page, 'Participante', 'Registro', { departamento: 'Refugio y rutas' });
  let nota = await quienLoCoteja(page);
  ok(nota === 'no lo cambias tú: lo coteja el Anfitrión de tu casa', `quien participa: «${nota || 'sin nota'}»`);
  await volverAEntrar(page, 'Anfitrión', 'Registro');
  nota = await quienLoCoteja(page);
  ok(nota === 'no lo cambias tú: lo coteja el Gestor que nombres', `y su Anfitrión: «${nota || 'sin nota'}»`);
  await page.close();
}

console.log('\n— El código se emite con el vínculo cotejado —');
{
  // Emitir el código es cotejar la identidad y el vínculo. Sin cotejo, la cuenta
  // entraría en el censo de los comicios de toda la casa con el vínculo en
  // blanco y sin acta que lo cotejara. A quien no da vínculo, el servicio le
  // coteja el declarado: no depende de que la pantalla se lo pase.
  const page = await ir('Anfitrión', 'Votación');   // el Ateneo: Sofía Navarro declaró «Comunicación»
  const d = await svc(page, (s) => {
    const quien = 'Sofía Navarro';
    s.convocarComicio('Sondeo de la casa', s.iniciosConvocables('UTC', 0, 1)[0]);
    const nuevo = s.comiciosDeLaCasa().find(c => c.nombre === 'Sondeo de la casa').id;
    const declarado = s.censoDeLaCasa().find(u => u.nombre === quien).vinculoDeclarado;
    const codigo = s.emitirCodigo(quien);
    const actas = s.registro().map(a => a.accion);
    return { declarado, codigo, fila: s.censoDelComicio(nuevo).find(u => u.nombre === quien),
      coteja: actas.indexOf(`Coteja el vínculo de ${quien}: ${declarado}`), emite: actas.lastIndexOf(`Emite código personal para ${quien}`) };
  });
  ok(d.codigo !== '' && d.declarado === 'Comunicación', `la Anfitriona emite el código de Sofía Navarro sin dar vínculo (${d.codigo || 'ninguno'})`);
  ok(d.fila?.vinculo === d.declarado, `y entra en el censo de un comicio de toda la casa con el que declaró: «${d.fila?.vinculo}»`);
  ok(d.coteja >= 0 && d.coteja < d.emite, 'con el cotejo del vínculo firmado antes que la emisión del código');
  await page.close();
}

// La Gestora del Ateneo, con la asamblea votando.
const ateneo = await ir('Gestor', 'Votación', '/#/verificacion');

console.log('\n— Corregirlo dice en qué censos por fijar entra y de cuáles sale —');
{
  // La corrección se firma al pulsar, sin pregunta, y puede sacar a alguien
  // del censo de un comicio que aún no lo ha fijado: el aviso nombra cada
  // comicio en cuyo censo entra o del que sale. En el Ateneo, la comisión, en
  // Publicación, alcanza a cuatro vínculos; la asamblea ya fijó el suyo.
  const { quien, vinculo } = await svc(ateneo, (s) => {
    const comision = s.comiciosDeLaCasa().find((c) => c.nombre === 'Comisión de local y servicios').id;
    const firmantes = new Set(s.comicio(comision).contribuciones.filter((p) => p.estado === 'vigente').map((p) => p.firmante));
    const p = s.censoDelComicio(comision).find((u) => u.nombre !== s.miNombre() && !firmantes.has(u.nombre));
    return { quien: p.nombre, vinculo: p.vinculo };
  });
  const corregir = async (a, persona = quien) => {
    await ateneo.locator('#buscar-cola').fill(persona); await asentado(ateneo, 400);
    await ateneo.getByRole('button', { name: `Corregir el vínculo de ${persona}`, exact: true }).click(); await asentado(ateneo, 300);
    await ateneo.locator('#vinculo-a-cotejar').fill(a);
    await ateneo.getByRole('button', { name: 'Cotejar vínculo', exact: true }).click(); await asentado(ateneo, 500);
    return (await ateneo.locator('app-verificacion app-aviso [role="status"]').allTextContents()).map((t) => t.trim()).filter(Boolean).join(' ');
  };
  const fuera = await corregir('Archivo');
  ok(fuera === `Vínculo de ${quien} cotejado: Archivo. Sale del censo de «Comisión de local y servicios».`,
     `corregido a un vínculo que la comisión no alcanza, el aviso dice de qué censo sale: «${fuera}»`);
  const dentro = await corregir(vinculo);
  ok(dentro === `Vínculo de ${quien} cotejado: ${vinculo}. Entra en el censo de «Comisión de local y servicios».`,
     `y devuelto al suyo, en cuál entra: «${dentro}»`);
  // El de quien ya firmó en la comisión no se cambia por uno que lo saque de
  // ella. El aviso lo dice en corto y se va solo: el motivo entero queda bajo
  // el campo, que sigue abierto y marcado.
  const negado = await corregir('Archivo', 'Elena Ríos');
  const campo = ateneo.locator('#vinculo-a-cotejar'), motivo = await descripcionDe(campo);
  ok(negado === 'No se ha cotejado el vínculo de Elena Ríos: con ese vínculo, saldría del ámbito de un comicio en el que ya firmó.'
     && await campo.inputValue() === 'Archivo' && await campo.getAttribute('aria-invalid') === 'true'
     && /^Con ese vínculo, saldría del ámbito .+ quien la firmó ha de retirarla antes\.$/.test(motivo),
     `a quien ya firmó en ella no se le saca: «${negado}», y bajo el campo queda el motivo: «${motivo}»`);
  await ateneo.getByRole('button', { name: 'Cancelar', exact: true }).click(); await asentado(ateneo, 300);
  await ateneo.locator('#buscar-cola').fill(''); await asentado(ateneo, 400);
}

// El censo publicado guarda el vínculo de cada fila al fijarse: corregir el de
// quien ya figura en uno no toca su documento ni su huella, y el nuevo cuenta en
// los comicios cuyo censo aún no se ha fijado.
console.log('\n— Con el censo publicado, el vínculo se corrige sin tocar el documento —');
{
  const r = await svc(ateneo, (s) => {
    const fila = () => s.sellado('participantes').csv.split('\n').find(l => l.includes('Elena Ríos')) ?? '';
    const antes = { huella: s.sellado('participantes').huella, fila: fila() };
    const r = s.cotejarVinculo('Elena Ríos', 'Mantenimiento');
    return {
      r, antes,
      despues: { huella: s.sellado('participantes').huella, fila: fila() },
      vinculo: s.censoDeLaCasa().find(u => u.nombre === 'Elena Ríos').vinculo,
      enLaComision: s.censoDelComicio('5').find(u => u.nombre === 'Elena Ríos')?.vinculo ?? null,
      acta: s.registro().at(-1)?.accion,
      enNinguno: s.motivoSinDeclinar('Andrés Ortega') === null,
      otro: s.cotejarVinculo('Andrés Ortega', 'Biblioteca')
    };
  });
  ok(r.antes.fila.includes('Biblioteca'), `Elena Ríos figura en el censo publicado de la asamblea: ${r.antes.fila}`);
  ok(r.r === 'ok' && r.vinculo === 'Mantenimiento' && r.acta === 'Corrige el vínculo de Elena Ríos: Biblioteca → Mantenimiento',
     `y su vínculo se corrige, con su acta: «${r.acta}»`);
  ok(r.despues.fila === r.antes.fila && r.despues.huella === r.antes.huella,
     `sin tocar el documento publicado, que conserva el que tenía, ni su huella: ${r.despues.fila}`);
  ok(r.enLaComision === 'Mantenimiento', 'y el nuevo cuenta en la comisión, cuyo censo aún no se ha fijado');
  ok(r.enNinguno && r.otro === 'ok', 'el de Andrés Ortega, que no figura en ninguno, se coteja igual');
  // Tras una recarga, el documento sigue saliendo del vínculo fijado.
  await ateneo.reload(); await quieto(ateneo);
  const tras = await svc(ateneo, (s) => ({ huella: s.sellado('participantes').huella,
    fila: s.sellado('participantes').csv.split('\n').find(l => l.includes('Elena Ríos')) ?? '' }));
  ok(tras.huella === r.antes.huella && tras.fila === r.antes.fila, 'y así sigue tras una recarga: el vínculo fijado se guarda con el censo');
}

await ateneo.close();

// «—» es un vínculo tan admisible como otro: ni está vacío, ni pasa del tope,
// ni se lee en el acta de un ámbito como otra cosa. La fila de una identidad
// olvidada se sirve con esa raya, pero no lleva vínculo ninguno: descartar el
// valor dejaría a quien de verdad lo lleva fuera de los vínculos entre los que
// se escoge el ámbito.
console.log('\n— Un vínculo «—» se ofrece como cualquier otro, y la fila olvidada no —');
{
  const page = await ir('Anfitrión', 'Registro');
  const r = await svc(page, (s) => {
    const antes = s.casa(s.casaActiva()).miembros;
    const alguien = antes.find(m => m.nombre && m.nombre !== s.miNombre() && m.vinculo);
    const olvidada = { id: Math.max(...antes.map(m => m.id)) + 1, olvidado: true };
    const con = (miembros) => { s.enCasa(s.casaActiva(), _c => ({ ..._c, miembros })); return s.vinculosDeLaCasa(); };
    const soloLaOlvidada = con([...antes, olvidada]);
    const servida = s.censoDeLaCasaDe(s.casaActiva()).find(u => u.id === olvidada.id)?.vinculo;
    const vinculos = con([...antes.map(m => m === alguien ? { ...m, vinculo: '—' } : m), olvidada]);
    s.enCasa(s.casaActiva(), _c => ({ ..._c, miembros: antes }));
    return { alguien: alguien?.nombre, raya: vinculos.includes('—'), olvidada: soloLaOlvidada.includes('—'),
             servida, vuelto: s.vinculosDeLaCasa().includes('—') };
  });
  ok(!!r.alguien && r.raya, `con ${r.alguien} cotejado en «—», la casa ofrece ese vínculo para el ámbito`);
  ok(!r.olvidada && !r.vuelto && r.servida === '—', '  y no por una fila olvidada, que se sirve con esa raya sin llevar vínculo ninguno');
  await page.close();
}

await fin();
