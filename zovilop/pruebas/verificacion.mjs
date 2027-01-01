// La Verificación deja a los Gestores terminar el cotejo antes de que se
// publique el censo. Así, quien se da de alta el último día puede llegar cotejado
// a la Publicación, con todo el plazo para firmar.
//
// El censo se publica una sola vez, congelado, al abrirse la Votación, y
// nunca con cuentas sin cotejar.
import { URL, svc, svcCon, comp, abrirNavegador, quieto, asentado } from './comun.mjs';
import { FASES as DEL_REGLAMENTO } from '../src/services/reglas.ts';

const { ok, ir, nuevaSesion, fin } = await abrirNavegador({ width: 1400, height: 1200 });

const FASES = ['Registro', 'Verificación', 'Publicación', 'Votación', 'Clasificación'];

// Programado no es una fase: es la espera de un comicio convocado cuyo Registro
// no ha empezado. El acceso lo ofrece si hay alguno; la siembra no trae ninguno.
console.log('\n— Cinco fases, cinco comicios que las enseñan —');
{
  const page = await nuevaSesion();
  const d = await svcCon(page, (s, fases) => ({
    comicios: Object.values(s._comicios()).map(c => ({ id: c.id, org: Object.values(s._casas()).find(o => o.id === c.casa)?.nombre, nombre: c.nombre, fase: s.faseDe(c.id) })),
    resuelve: fases.map(f => ({ f, id: s.comicioEnFase(f) }))
  }), DEL_REGLAMENTO);
  ok(JSON.stringify(DEL_REGLAMENTO) === JSON.stringify(['Programado', ...FASES]),
    'las cinco, en orden y tras la espera: ' + DEL_REGLAMENTO.join(' → '));
  for (const c of d.comicios) console.log(`     ${c.id}  ${c.fase.padEnd(13)} ${c.org} · ${c.nombre}`);
  const fases = d.resuelve.filter(r => FASES.includes(r.f));
  ok(fases.every(r => r.id !== null), 'cada fase cae en un comicio: ' + fases.map(r => r.f + '→' + r.id).join(', '));
  const enVerificacion = d.comicios.filter(c => c.fase === 'Verificación');
  ok(enVerificacion.length === 1, 'hay un comicio en Verificación: ' + enVerificacion.map(c => c.org + ' · ' + c.nombre));
  await page.close();
}

console.log('\n— En Verificación: ni altas nuevas, ni censo publicado —');
{
  const page = await ir('Gestor', 'Verificación');
  const r = await svc(page, (s) => ({ fase: s.fase(), fijado: !!s.comicio(s.comicioActivo()).congelacion }));
  ok(r.fase === 'Verificación', 'la sesión está en Verificación');
  ok(r.fijado === false, 'el censo no está fijado: el cotejo de esta semana aún entra en él, que es para lo que sirve');
  const cuerpo = await page.locator('body').innerText();
  ok(/Es tu turno/.test(cuerpo), 'su Inicio se lo dice');
  ok(!/CLAVE DE ALTA/i.test(cuerpo), 'y ya no anuncia la clave de alta: nadie más se incorpora');

  console.log('\n— El censo se publica al abrirse la Votación, una sola vez —');
  const publicos = await svcCon(page, (s, fases) => fases.map(f => s.entrarConRol('Gestor', s.comicioEnFase(f)) && s.fase() === f ? s.censoPublico() : null), FASES);
  for (const [i, fase] of FASES.entries()) ok(publicos[i] === (i >= 3), `${fase}: censo público = ${publicos[i]}`);
  await page.close();
}

// Cuatro semanas, una por fase. Ni el Anfitrión fija fechas ni la Dirección
// acota plazos: no hay campos para ello y el servicio no guarda lo que llegue.
console.log('\n— La Verificación dura una semana, como las demás —');
{
  const page = await ir('Anfitrión', 'Registro');
  await page.goto(URL + '/#/espacio'); await quieto(page);
  const tramo = await page.getByRole('list', { name: 'Calendario comprometido' }).getByRole('listitem')
    .filter({ hasText: 'Verificación' }).innerText();
  const [desde, hasta] = tramo.match(/\d{2}\/\d{2}\/\d{4}/g) || [];
  const dia = (dmy) => Date.parse(dmy.split('/').reverse().join('-'));
  ok(desde && hasta && (dia(hasta) - dia(desde)) / 86400000 === 7,
     `el calendario enseña su tramo, de una semana: del ${desde} al ${hasta}`);

  const r = await svc(page, (s) => {
    const antes = JSON.stringify({ cfg: s.config(), cal: s.calendario() });
    const aceptado = s.configurarComicio({ inicioPublicacion: '2099-01-01', finVotacion: '2099-02-01' }) === 'ok';
    return { aceptado, igual: JSON.stringify({ cfg: s.config(), cal: s.calendario() }) === antes,
      sinFechas: !('inicioPublicacion' in s.config()) };
  });
  ok(r.igual && r.sinFechas,
     `unas fechas mandadas al servicio no mueven el calendario ni se cuelan en la configuración (aceptado: ${r.aceptado})`);
  await page.reload(); await quieto(page);
  ok(!(await svc(page, (s) => s.sesionDescartada())), 'y la sesión sigue recargando entera');
  await page.close();
}

console.log('\n— Y la Dirección no la acota —');
{
  const page = await ir('Propietario');
  await page.goto(URL + '/#/servicio'); await quieto(page);
  const t = await page.locator('main').innerText();
  const deDias = await page.locator('main').getByRole('spinbutton', { name: /días/i }).count();
  ok(deDias === 0 && !/días\)/i.test(t), `el marco no tiene campos de duración (${deDias})`);
  const r = await svc(page, (s) => {
    const guardado = s.configurarServicio({ verificacionMinDias: 5, verificacionMaxDias: 12, votosMax: 29 }) === 'ok';
    const marco = s.marco();
    return { guardado, votosMax: marco.votosMax, colado: 'verificacionMinDias' in marco || 'verificacionMaxDias' in marco };
  });
  ok(r.guardado && r.votosMax === 29 && !r.colado,
     'y si llegan por la consola, se guarda lo que el marco tiene y lo demás no entra');
  await page.reload(); await quieto(page);
  ok(!(await svc(page, (s) => s.sesionDescartada())) && await svc(page, (s) => s.marco().votosMax) === 29,
     'así que la sesión recarga entera, con el cambio que sí era del marco');
  await page.close();
}

console.log('\n— El calendario sigue derivando la fase al avanzar el día —');
{
  const page = await ir('Gestor', 'Registro', null, { viewport: { width: 1400, height: 1000 }, reloj: true });   // Club Alpino: su Registro cierra a las 12:00 de dentro de cuatro días
  const antes = await svc(page, (s) => s.fase());
  // Hasta una hora después del cierre comprometido, sin recargar.
  const falta = await svc(page, (s) => Date.parse(s.calendarioDe(s.comicioActivo()).limites[1]) - s.ahora());
  await page.clock.fastForward(Math.round(falta + 3600000));
  // Como en `panel`, el salto del reloj rehace la pantalla, y se espera a que
  // se asiente.
  await asentado(page, 1600);
  const despues = await svc(page, (s) => s.fase());
  ok(antes === 'Registro' && despues === 'Verificación', `al cerrarse el Registro entra sola en Verificación: ${antes} → ${despues}`);
  await page.close();
}

console.log('\n— Sin Gestor, el Anfitrión coteja con el plazo y el porqué del Gestor —');
{
  // El Anfitrión hace el mismo cotejo, y lo que coteje cuenta para este comicio
  // o para los siguientes según la fase: el «Ahora» se lo dice como al Gestor.
  const ahoraEn = async (page, comicio) => {
    await svc(page, new Function('s', `return s.entrarEnComicio(${JSON.stringify(comicio)});`));
    await page.goto(URL + '/#/panel-anfitrion'); await quieto(page);
    return comp(page, (c) => ({ ...c.ahora(), fase: c.servicio.fase(), porCotejar: c.porCotejar() }), 'app-inicio-anfitrion');
  };
  const sinSuGestor = (page) => svc(page, (s) => s.censoDeLaCasa().filter(u => u.cuenta.rol === 'Gestor')
    .every(u => s.nombrar(s.casaActiva(), u.nombre, 'Participante') === 'ok'));
  const PORQUE = 'Lo que cotejes antes de que se abra la Votación entra en el censo de este comicio. El cotejo asegura que cada voto tiene detrás a una persona real de la casa.';

  const coral = await ir('Anfitrión', 'Verificación');   // la Junta de temporada
  ok(await sinSuGestor(coral), 'la Anfitriona de la Coral devuelve a su Gestor a Participante');
  for (const [comicio, fase] of [['6', 'Verificación'], ['2', 'Publicación']]) {
    const a = await ahoraEn(coral, comicio);
    ok(a.fase === fase && a.porCotejar > 0 && a.titulo === 'Tu casa no tiene Gestor'
       && /^Mientras no nombres a uno, las altas las cotejas tú: .* La Votación se abrirá el .+\.$/.test(a.texto) && a.explica === PORQUE,
       `en ${fase}, con el plazo del Gestor y su porqué: «${a.texto}»`);
  }
  await coral.close();

  const ateneo = await ir('Anfitrión', 'Votación');   // la Asamblea general, con el censo fijado
  ok(await sinSuGestor(ateneo), 'y la del Ateneo, a su Gestora');
  const a = await ahoraEn(ateneo, '1');
  ok(a.fase === 'Votación' && a.porCotejar > 0
     && a.texto.endsWith('El censo de este comicio ya se publicó: lo que cotejes ahora cuenta para los comicios de la casa que abran después su Votación.')
     && a.explica === 'El cotejo asegura que cada voto tiene detrás a una persona real de la casa.',
     `con el censo fijado, que lo cotejado cuenta para los siguientes: «${a.texto}»`);
  await ateneo.close();
}

await fin();
