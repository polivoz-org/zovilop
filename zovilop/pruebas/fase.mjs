// La fase de un comicio se dice igual en todas partes, y en el Inicio una sola
// vez. De ella depende qué se puede hacer: con dos distintas a la vista, nadie
// sabría si llega a tiempo de firmar o de votar.
//
// La fase se deriva del calendario en un solo sitio, `faseDe`. La
// configuración del comicio la dice en el sello de su sección y en el tramo en
// curso del calendario: se comparan con el servicio en las cinco fases, y el
// tramo cambia cuando la DEMO mueve el día, sin volver a montar la
// pantalla. En el Inicio, la cabecera no la repite: la dice el calendario, y
// «Ahora» da el plazo del acto. El calendario cuenta el paso de una fase a otra
// cuando sucede, y solo entonces.
import { URL, svc, svcCon, entrar, abrirNavegador, quieto, asentado, dobleClic, dosFotogramas, hasta, hastaQueElServicio, confirmarCalendario, sinCuota, conCuota, comp, apagado, seccion } from './comun.mjs';
import { FASES, conListaCongelada } from '../src/services/reglas.ts';
import { FASES_DEL_CALENDARIO, crearCalendario } from '../src/services/calendario.ts';
import { INTENTOS_DEL_CODIGO } from '../src/services/alta.ts';

const { b, fallos, ok, nuevaSesion, ir, fin } = await abrirNavegador({ width: 1500, height: 1300 });

// El sello de la cabecera y el tramo señalado, leídos de la pantalla.
const fasesEnPantalla = (page) => page.evaluate((fases) => {
  const sello = [...document.querySelectorAll('main [data-chapa]')].map(e => e.textContent.trim()).find(t => fases.includes(t));
  const tramo = document.querySelector('[aria-label="Calendario comprometido"] [aria-current=step] [data-hito]')?.textContent.trim();
  return { sello, tramo };
}, FASES);

// Qué botones de la banda del día avisan de que el paso concluye el comicio:
// en su globo y en lo que los describe.
const avisanDeQueConcluye = (page) => page.locator('app-dia-demo [data-mover]').evaluateAll((bs) => bs.filter((b) =>
  /el comicio concluye/.test(b.dataset.pista)
  && /ya no vuelve atrás/.test(document.getElementById(b.getAttribute('aria-describedby') ?? '')?.textContent ?? ''))
  .map((b) => b.dataset.mover).join());

// Lo que se pinta y lo que se pregunta leen la hora del latido: movido el reloj
// a mano, se da en vez de esperar al siguiente segundo.
const aLaHora = async (page, instante) => {
  await page.clock.setFixedTime(new Date(instante));
  await svc(page, (s) => { s.latir(); });
};

// Con el reloj movido sin pasar por la pantalla, el tramo en curso y el sello
// son los de la fase que toca.
const tramoEnCurso = (page, fase) => hasta(page, (f) =>
  document.querySelector('[aria-label="Calendario comprometido"] [aria-current=step] [data-hito]')?.textContent.trim() === f
  && [...document.querySelectorAll('main [data-chapa]')].some(e => e.textContent.trim() === f), fase);

// En el Inicio, la fase va solo en el tramo en curso del calendario; su
// cabecera no lleva ni chapa ni plazo que la repitan.
const laDiceUnaVez = async (page, rol, fase) => {
  const m = await page.evaluate((f) => {
    // Lo que dice la fase como estado: un elemento cuyo texto es la fase. La
    // lista de los comicios de la casa, que el Anfitrión tiene en su Inicio,
    // dice la de cada uno: es una tabla, no el estado de la pantalla.
    const visibles = [...document.querySelectorAll('main *')].filter((e) => e.checkVisibility() && !e.closest('.sr-only, app-comicios-casa'));
    const dicen = visibles.filter((e) => e.children.length === 0 && e.textContent.trim() === f);
    const cabecera = document.querySelector('app-cabecera-comicio');
    return {
      dicen: dicen.map((e) => e.closest('[aria-current=step]') ? 'tramo' : `<${e.tagName.toLowerCase()}${e.hasAttribute('data-chapa') ? ' data-chapa' : ''}>`),
      chapa: !!cabecera?.querySelector('[data-chapa]'),
      plazo: /\bdentro de\b|\bquedan?\b|a las 12:00/.test(cabecera?.innerText ?? '')
    };
  }, fase);
  ok(await svc(page, (s) => s.fase()) === fase && m.dicen.length === 1 && m.dicen[0] === 'tramo' && !m.chapa && !m.plazo,
     `${rol} en ${fase}: su Inicio lo dice una sola vez, en el tramo en curso (${m.dicen.join(', ') || 'ninguna'}), y la cabecera no lleva ni chapa ni plazo`);
};

console.log('\n— El Inicio dice la fase una vez, en el tramo en curso, y la configuración, la misma en su sello —');
for (const fase of FASES_DEL_CALENDARIO) {
  const page = await ir('Anfitrión', fase, '/#/panel-anfitrion');
  await laDiceUnaVez(page, 'Anfitrión', fase);
  await page.goto(URL + '/#/espacio'); await quieto(page);
  const { sello, tramo } = await fasesEnPantalla(page);
  ok(sello === fase && tramo === fase, `  y la configuración, en los dos sitios: sello «${sello}», tramo en curso «${tramo}»`);
  ok(await page.locator('main input[type=date]').count() === 0, '  sin campos de fecha: un calendario comprometido se enseña');
  await page.close();
}
for (const [rol, ruta] of [['Participante', '/#/panel'], ['Gestor', '/#/panel-gestor']]) {
  for (const fase of ['Registro', 'Votación']) {
    const page = await ir(rol, fase, ruta);
    await laDiceUnaVez(page, rol, fase);
    await page.close();
  }
}

await seccion('Y el tramo sigue al día, que se mueve sin recargar', ir('Anfitrión', 'Registro'), async (page) => {
  // El viaje de la DEMO no pasa por el enrutador, así que la pantalla no se
  // vuelve a montar.
  await page.goto(URL + '/#/espacio'); await quieto(page);
  const ratio = page.getByLabel('Ratio de votos por participante', { exact: true });
  const extension = page.getByLabel('Extensión de cada contribución, en caracteres', { exact: true });

  // Mientras una cifra se edita, dice debajo cuándo se fija, con el verbo y el
  // nombre de la fase de los demás ajustes; ya fijada, lo dice ella, y el
  // aviso de lo que vendrá sobra.
  const seFija = () => page.locator('#participacion [data-se-fija]').evaluateAll((es) =>
    es.filter((e) => e.checkVisibility()).map((e) => e.textContent.trim()).join(' | '));
  const LAS_TRES = 'Se fija al abrirse la Votación. | Se fija al abrirse la Publicación. | Se fija al abrirse la Votación.';
  const antes = await fasesEnPantalla(page);
  ok(antes.tramo === 'Registro' && !(await apagado(ratio)) && !(await apagado(extension)),
     'en Registro el tramo en curso es el Registro, y la ratio y la extensión se editan');
  const enRegistro = await seFija();
  ok(enRegistro === LAS_TRES, `  y cada una de las tres cifras dice debajo cuándo se fija: ${enRegistro}`);

  // Hasta la Votación y no más: lo que llega a Clasificación ya no se reabre
  // al volver (lo comprueba «Lo concluido no se reabre»).
  const salto = await svc(page, (s) => {
    const dias = Math.ceil((Date.parse(s.calendario().limites[3]) - s.ahora()) / 86400000);
    s.viajarDias(dias);
    return dias;
  });
  await tramoEnCurso(page, 'Votación');
  const despues = await fasesEnPantalla(page);
  ok(despues.sello === 'Votación' && despues.tramo === 'Votación',
     `tras saltar ${salto} días la pantalla dice Votación en los dos sitios (${JSON.stringify(despues)})`);
  ok(await apagado(ratio), 'y la ratio queda bajo candado, sin recargar');
  ok(await apagado(extension) && (await page.locator('#caracteres-comprometidos').innerText()).trim() === 'Fijada: la Publicación ya se abrió.',
     'como la extensión, fijada desde que se abrió la Publicación, y lo dice');
  const extensionRetenida = await svc(page, (s) => {
    const antes = s.config().maxCaracteres;
    s.configurarComicio({ maxCaracteres: antes === 400 ? 450 : 400 });
    return s.config().maxCaracteres === antes;
  });
  ok(extensionRetenida, 'y el servicio tampoco la deja cambiar: cada contribución se firmó con ella');
  const enVotacion = await seFija();
  ok(enVotacion === '', `  y ninguna de las tres cifras dice ya cuándo se fija: ${enVotacion || '(ninguna)'}`);
  // El umbral, con la ratio: mientras se vota, la sala dice cuántos votos lleva
  // el comicio, y moverlo con esa cifra a la vista pesaría en el veredicto.
  ok(await apagado(page.getByLabel('Umbral de participación, en porcentaje', { exact: true }))
     && (await page.locator('#umbral-comprometido').innerText()).trim() === 'Fijado: la Votación ya se abrió.',
     'el umbral también queda bajo candado al abrirse la Votación, y lo dice');
  const umbralRetenido = await svc(page, (s) => {
    const antes = s.config().umbralParticipacion;
    s.configurarComicio({ umbralParticipacion: antes === 60 ? 55 : 60 });
    return s.config().umbralParticipacion === antes;
  });
  ok(umbralRetenido, 'y el servicio no lo deja cambiar: ya se vota');

  await svc(page, (s) => s.volverAHoy());
  await tramoEnCurso(page, 'Registro');
  const vuelta = await fasesEnPantalla(page);
  ok(vuelta.tramo === 'Registro' && !(await apagado(ratio)) && !(await apagado(extension)) && await seFija() === LAS_TRES,
     `y al volver el reloj vuelve el Registro, con sus tres avisos (${JSON.stringify(vuelta)})`);
});

// El salto de la banda del día: las fronteras caen a las 12:00 de su zona y el
// viaje mueve jornadas enteras; tiene que dar los días justos para pasar la
// próxima, o un clic se saltaría una fase.
await seccion('«Siguiente fase» deja atrás la próxima frontera, y solo esa', ir('Anfitrión', 'Registro'), async (page) => {
  const salto = page.getByRole('button', { name: /hasta que cambie la fase$/ });
  const recorrido = [], topes = [];
  for (let i = 0; i < 6 && await salto.count(); i++) {
    const antes = await svc(page, (s) => {
      const ahora = s.ahora(), lim = s.calendario().limites.map(Date.parse);
      const i = lim.findIndex(l => l > ahora);
      // Lo que dura la fase, en jornadas: siete, u ocho si la cruza el cambio
      // de hora que le suma una.
      const tope = i > 0 ? Math.ceil((lim[i] - lim[i - 1]) / 86400000) : 7;
      return { fase: s.fase(), dias: s.diasDeFase(), tope };
    });
    await salto.click();
    await asentado(page, 300);
    recorrido.push(`${antes.fase} +${antes.dias}`);
    topes.push(antes.tope);
  }
  const final = await svc(page, (s) => s.fase());
  ok(recorrido.map(r => r.split(' ')[0]).join(' → ') === 'Registro → Verificación → Publicación → Votación'
     && final === 'Clasificación',
     `un clic por fase, sin saltarse ninguna: ${recorrido.join(', ')} → ${final}`);
  // El tope no es siempre una semana: una Votación que cruza el cambio de hora
  // de octubre dura siete días y una hora, y entrando en esa hora hacen falta
  // ocho días.
  ok(recorrido.every((r, i) => { const d = Number(r.split('+')[1]); return d >= 1 && d <= Math.max(7, topes[i]); }),
     `y cada salto son los días que faltan, nunca más de lo que dura la fase (topes: ${topes.join(', ')})`);
  ok(await salto.count() === 0, 'y en Clasificación ya no se ofrece: no queda frontera por delante');
});

// El paso de una fase a otra se ve: el tramo de la que acaba se llena hasta su
// final y toma el color de lo hecho. Solo al cambiar: al llegar a la pantalla,
// el calendario ya está donde está. Quien pide quietud lo ve ya lleno.
console.log('\n— Y el calendario cuenta el paso: el tramo de la fase que acaba se llena —');
for (const preferencia of ['no-preference', 'reduce']) {
  const quietud = preferencia === 'reduce';
  const page = await nuevaSesion();
  await page.emulateMedia({ reducedMotion: preferencia });
  await entrar(page, 'Anfitrión', 'Registro');
  // Los rellenos del calendario del Inicio: cuánto llenan su tramo, su color y
  // lo que se mueve en ellos, con su duración en milisegundos. El de lo hecho
  // se lee de una muestra con su clase.
  const rellenos = () => page.evaluate(() => {
    const muestra = document.createElement('span');
    muestra.className = 'bg-primario';
    document.body.append(muestra);
    const hecho = getComputedStyle(muestra).backgroundColor;
    muestra.remove();
    return {
      hecho,
      tramos: [...document.querySelectorAll('[aria-label="Calendario comprometido"] [data-tramo]')].map((t) => {
        const r = t.querySelector('[data-relleno]');
        return {
          estado: t.dataset.tramo,
          lleno: r ? Math.round(100 * r.getBoundingClientRect().width / t.getBoundingClientRect().width) : 0,
          color: r ? getComputedStyle(r).backgroundColor : null,
          mueve: r ? r.getAnimations().map((a) => a.effect.getComputedTiming().duration).filter((d) => d > 10) : []
        };
      })
    };
  });
  const alLlegar = await rellenos();
  const andado = alLlegar.tramos[0];
  ok(andado.estado === 'en-curso' && andado.lleno > 0 && andado.lleno < 100 && alLlegar.tramos.every((t) => !t.mueve.length),
     `${quietud ? 'con quietud pedida' : 'sin preferencia'}, al llegar al Inicio el calendario está quieto, con el Registro andado al ${andado.lleno} %`);

  await page.getByRole('button', { name: /hasta que cambie la fase$/ }).click();
  // Mientras se llena: lo que se mueve en el tramo del Registro, ya hecho.
  const enMarcha = await hasta(page, () => {
    const r = document.querySelector('[aria-label="Calendario comprometido"] [data-tramo="hecha"] [data-relleno]');
    return r && r.getAnimations().some((a) => a.playState === 'running' && a.effect.getComputedTiming().duration > 10);
  }, undefined, quietud ? 1500 : 10_000);
  await hasta(page, () => [...document.querySelectorAll('[aria-label="Calendario comprometido"] [data-relleno]')].every((r) => !r.getAnimations().length));
  const tras = await rellenos();
  const hecha = tras.tramos[0];
  ok(quietud ? !enMarcha : enMarcha,
     quietud ? '  y al pulsar «Siguiente fase» no se mueve nada' : '  al pulsar «Siguiente fase», el tramo del Registro se llena moviéndose');
  ok(hecha.estado === 'hecha' && hecha.lleno === 100 && hecha.color === tras.hecho && tras.tramos[1].estado === 'en-curso' && tras.tramos[1].color !== tras.hecho,
     `  y queda lleno y del color de lo hecho (${hecha.lleno} %, ${hecha.color}), con la Verificación en curso en su color (${tras.tramos[1].color})`);
  // Lo que se oye tras el nombre: sin un participio que concuerde con la fase,
  // que tras «Registro» sonaría a errata.
  const oido = await page.evaluate(() => [...document.querySelector('[aria-label="Calendario comprometido"] li').querySelectorAll('.sr-only')].pop()?.textContent.trim());
  ok(oido === ', ya se cerró', `  y el lector de pantalla oye que el Registro «ya se cerró»: «${oido}»`);
  await page.close();
}
// Cambiar de comicio no es un paso de fase: el calendario del otro, con sus
// fechas, llega como al llegar a la pantalla.
await seccion('Y al cambiar de comicio, el calendario llega quieto', ir('Anfitrión', 'Verificación'), async (page) => {
  await page.locator('[data-comicio]:not([aria-current])').first().click();
  const movido = await hasta(page, () => [...document.querySelectorAll('[aria-label="Calendario comprometido"] [data-relleno]')]
    .some((r) => r.getAnimations().some((a) => a.playState === 'running' && a.effect.getComputedTiming().duration > 10)), undefined, 1500);
  const fase = await svc(page, (s) => s.fase());
  // Que llegue quieto solo dice algo si llega: sin calendario, no se movería
  // nada. El del otro comicio, con su Publicación en curso.
  const tramos = await page.evaluate(() => [...document.querySelectorAll('[aria-label="Calendario comprometido"] [data-tramo]')]
    .map((t) => t.dataset.tramo));
  ok(fase === 'Publicación' && tramos.length === 5 && tramos[2] === 'en-curso' && !movido,
     `cambiar de comicio no mueve el calendario: el del otro, en ${fase} y con sus ${tramos.length} tramos (${tramos.join(', ')}), llega quieto`);
});

// Con el día movido, el reloj de los comicios es el real más N días. Si a
// medianoche el día de la DEMO se quedara quieto, el desfase perdería un día y
// un comicio concluido volvería a la Votación con su cuenta cerrada. Se cruza
// con el reloj falso, sin recargar, en la zona de la siembra (ninguna frontera
// cae a medianoche).
await seccion('La medianoche real no le quita un día al viaje',
  ir('Anfitrión', 'Votación', null, { reloj: true, huso: 'Europe/Madrid' }), async (page) => {
  const aMedianoche = await page.evaluate(() => {
    const d = new Date(); d.setHours(24, 0, 0, 0); return d.getTime() - Date.now();
  });
  if (aMedianoche > 10 * 60000) await page.clock.fastForward(aMedianoche - 10 * 60000);
  await dosFotogramas(page);
  const fase = await svc(page, (s) => s.fase());
  await page.getByRole('button', { name: /hasta que cambie la fase$/ }).click();
  await asentado(page, 500);
  const antes = await svc(page, (s) => ({ fase: s.fase(), hoy: s.hoy(), ahora: s.ahora() }));
  ok(fase === 'Votación' && antes.fase === 'Clasificación',
     `a diez minutos de la medianoche, la barra lleva el comicio de la ${fase} a la ${antes.fase}`);

  await page.clock.fastForward(20 * 60000);
  await hastaQueElServicio(page, (s, hoy) => s.hoy() !== hoy, antes.hoy);
  const d = await svc(page, (s) => ({ fase: s.fase(), hoy: s.hoy(), ahora: s.ahora(), fijado: s.diaFijado() }));
  const manana = new Date(Date.parse(antes.hoy + 'T00:00:00Z') + 86400000).toISOString().slice(0, 10);
  ok(d.fase === 'Clasificación', `cruzada la medianoche real, el comicio sigue en ${d.fase}`);
  ok(d.fijado && d.hoy === manana, `y el día de la DEMO pasa al siguiente, con el viaje intacto (${antes.hoy} → ${d.hoy})`);
  const avance = Math.round((d.ahora - antes.ahora) / 60000);
  ok(avance >= 19 && avance <= 25, `el reloj de los comicios avanza esos minutos (${avance}), no retrocede un día`);

  const vuelta = await svc(page, (s) => {
    const dia = s.volverAHoy();
    const real = new Date();
    const local = `${real.getFullYear()}-${String(real.getMonth() + 1).padStart(2, '0')}-${String(real.getDate()).padStart(2, '0')}`;
    return { dia, local, fijado: s.diaFijado(), fase: s.fase(), desfase: Math.abs(s.ahora() - Date.now()) };
  });
  // Concluido, el comicio no vuelve atrás: su cuenta se cerró al llegar a la
  // Clasificación, y la Votación no se reabre.
  ok(vuelta.dia === vuelta.local && !vuelta.fijado && vuelta.desfase < 2000 && vuelta.fase === 'Clasificación',
     `y «Volver a hoy» devuelve la fecha real, con el comicio aún concluido (${JSON.stringify(vuelta)})`);
});

// Los actos se fechan con el día de la DEMO, el que decide la fase: un voto
// lleva la fecha del día movido, y el acta de una activación, el día que dice
// la ficha de la cuenta. La espera del duelo, en cambio, corre con el reloj
// real. Y el libro no retrocede.
await seccion('Con el día movido, los actos llevan la fecha del día de la DEMO', ir('Participante', 'Votación'), async (page) => {
  const d = await svc(page, (s, atrasar) => {
    // El día de un instante en la hora local, la de las pantallas, como lo
    // fecha el servicio: por UTC, un acta de cerca de medianoche caería en otro
    // día que su ficha.
    const diaLocal = (t) => { const f = new Date(t); return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`; };
    const yo = s.miNombre();
    const votacion = Date.parse(s.calendario().limites[3]);
    s.viajarDias(1);
    // Activa su cuenta ya en la Votación: el acta y la ficha, con el mismo día.
    const activa = s.activarConCodigo(s.estadoDeLaCuenta(yo).codigo) === 'ok';
    const hoyAlActivar = s.hoy();
    const acta = s.registro().filter(a => a.actor === yo && /^Activa su cuenta/.test(a.accion)).at(-1);
    const par = s.proponerComparacion();
    const sinEsperar = par ? s.votar(par[0].id, par[1].id) === 'ok' : null;
    atrasar(s);
    const voto = par ? s.votar(par[0].id, par[1].id) === 'ok' : null;
    const alVotar = s.ahora();
    const mias = () => s.comicio(s.comicioActivo()).libro.filter(l => l.votante === yo)
      .map(l => ({ t: l.fechada, dia: diaLocal(l.fechada), servido: l.escrita ?? null, tipo: l.tipo }));
    const tras = mias();
    // Un día atrás, aún en la Votación: el libro no retrocede.
    s.viajarDias(-1);
    const otro = s.proponerComparacion();
    atrasar(s);
    const otroVoto = otro ? s.votar(otro[0].id, otro[1].id) === 'ok' : null;
    // La ficha guarda la hora de su acta, la misma: el día lo pone quien lo pinta.
    const ficha = s.estadoDeLaCuenta(yo).activada;
    return { fase: s.fase(), activa, acta: acta && diaLocal(acta.fechada), mismaHora: !!acta && ficha === acta.fechada,
             ficha: diaLocal(ficha), hoyAlActivar, votacion, cierre: Date.parse(s.calendario().limites[4]),
             alVotar, real: Date.now(), diaReal: diaLocal(Date.now()), sinEsperar, voto, tras, otroVoto, todas: mias() };
  });
  ok(d.activa && d.mismaHora && d.acta === d.ficha && d.ficha === d.hoyAlActivar && d.ficha !== d.diaReal,
     `el acta de la activación y la ficha de la cuenta llevan la misma hora, del día de la DEMO (${d.acta}), y no del de hoy`);
  ok(d.sinEsperar === false && d.voto === true,
     'el duelo espera sus treinta segundos aunque el día se haya movido, y pasados se vota');
  const [servido, votado] = d.tras;
  ok(d.tras.length === 2 && d.tras.every(f => f.t >= d.votacion && f.t < d.cierre)
     && Math.abs(votado.t - d.alVotar) < 120_000 && votado.dia !== d.diaReal,
     `el emparejamiento y el voto llevan la hora de la DEMO, dentro de su Votación, y no la de hoy (${d.diaReal})`);
  ok(servido.servido !== null && Math.abs(servido.servido - d.real) < 120_000
     && votado.servido !== null && votado.servido - servido.servido >= 30_000,
     'y cada fila guarda cuándo se escribió con el reloj real, el de la espera, que no se publica: del emparejamiento a su voto, los treinta segundos');
  ok(d.fase === 'Votación' && d.otroVoto === true && d.todas.length === 4
     && d.todas.every((f, i, filas) => i === 0 || filas[i - 1].t < f.t),
     'un día atrás se sigue votando, y el libro no retrocede: cada fila, después de la anterior');
  ok(d.todas.length === 4 && d.todas[3].t - d.todas[2].t >= 30_000,
     `y entre el emparejamiento y su voto enseña la espera que hubo, no un instante (${Math.round((d.todas[3]?.t - d.todas[2]?.t) / 1000)} s)`);
});

// Con el día movido atrás, el correo y los comicios tampoco retroceden: lo que
// llega después de leer sigue siendo nuevo, y un comicio que nace es el más
// reciente de su casa, con la misma hora en todos sus registros.
await seccion('Con el día movido atrás, lo que llega y lo que nace no pasan por antiguos', ir('Anfitrión', 'Votación'), async (page) => {
  // Lucía Méndez, en el Ateneo
  const d = await svc(page, (s) => {
    const yo = s.miNombre();
    const gestora = Object.entries(s.cuentasDe(s.casaActiva())).find(([, e]) => e.rol === 'Gestor' && e.estado === 'VERIFICADA')?.[0];
    // La Gestora le escribe, y ella lo lee.
    const escribe = (texto) => {
      s._sesion.update(z => ({ ...z, nombre: gestora, puesto: 'Gestor' }));
      const hecho = s.enviar(yo, texto, 'anfitrion') === 'ok';
      s._sesion.update(z => ({ ...z, nombre: yo, puesto: 'Anfitrión' }));
      return hecho;
    };
    const primero = escribe('Antes del viaje.');
    s.marcarBuzonLeido();
    const leido = s.leidoHasta();
    s.viajarDias(-3);
    const segundo = escribe('Después del viaje atrás.');
    const llegado = s.buzonRecibido().find(m => m.cuerpo === 'Después del viaje atrás.');
    const nuevos = s.mensajesNuevos();
    // Y nace un comicio, tres días atrás.
    const antes = s.comiciosDe(s.casaActiva()).map(c => c.id);
    const convocado = s.convocarComicio('Comicio tras el viaje', s.iniciosConvocables('UTC', 0, 1)[0]) === 'ok';
    const comicios = s.comiciosDe(s.casaActiva());
    const nuevo = comicios[0];
    const convoca = (id) => s.actasDe(id)
      .filter(a => a.accion === 'Convoca el comicio «Comicio tras el viaje»').map(a => a.fechada);
    return { gestora, primero, segundo, leido, t: llegado?.enviado, nuevos, convocado, antes,
             nuevo: nuevo?.nombre, nacido: nuevo?.convocado, otros: comicios.slice(1).map(c => c.convocado),
             horas: [...new Set(comicios.flatMap(c => convoca(c.id)))] };
  });
  ok(d.gestora && d.primero && d.segundo && d.t > d.leido && d.nuevos >= 1,
     'lo que la Gestora escribe tras el viaje atrás llega después de lo leído, y se señala como nuevo');
  ok(d.convocado && d.nuevo === 'Comicio tras el viaje' && d.otros.every(t => t < d.nacido),
     'el comicio convocado tres días atrás es el más reciente de su casa, no el más antiguo');
  ok(d.horas.length === 1 && d.horas[0] === d.nacido,
     'y su convocatoria lleva la misma hora en todos los registros de la casa, la de su nacimiento');
});

// El olvido es de la casa, y el marco se firma casa por casa: si un registro
// llega más lejos que otro porque el día de la DEMO volvió atrás, la misma acta
// no ha de salir con dos días.
await seccion('Con el día movido atrás, el olvido y el marco firman a la misma hora en cada comicio',
  ir('Anfitrión', 'Verificación'), async (page) => {   // Rosa Iglesias, en la Coral
  const d = await svc(page, (s) => {
    const registro = (id) => s.actasDe(id);
    // La hora de la última acta que empieza así, en cada comicio, sin repetirse.
    const horas = (ids, texto) => [...new Set(ids.map(id => registro(id)
      .filter(a => a.accion.startsWith(texto)).at(-1)).map(a => a && a.fechada))];
    const coral = s.comiciosDe(s.casaActiva()).map(c => c.id);
    // La cuenta DEMO se da de alta, y la Junta se renombra tres días adelante.
    s.cerrarSesion();
    const alta = s.crearCuenta('Cuerda de bajos', '6', 'T9BXN2') === 'ok';
    s.cerrarSesion(); s.entrarConRol('Anfitrión', '6');
    s.viajarDias(3);
    const renombra = s.renombrarComicio('Junta de temporada de otoño') === 'ok';
    s.viajarDias(-3);
    s.cerrarSesion(); s.crearCuenta('', '6');
    const olvida = s.ejercerElOlvido() === 'ok';
    const olvido = horas(coral, 'Ejerce el derecho al olvido');
    s.entrarConRol('Propietario');
    const umbral = s.marco().umbralParticipacionMin;
    const marco = s.configurarServicio({ umbralParticipacionMin: umbral - 5 }) === 'ok';
    return { coral: coral.length, alta, renombra, olvida, olvido, marco,
             // Por casa: cada una tras su propio registro, para que lo que otra
             // firmó por delante no la adelante (marco.mjs).
             delMarco: [...new Set(Object.values(s._comicios()).map(c => c.casa))]
               .map(o => horas(Object.values(s._comicios()).filter(c => c.casa === o).map(c => c.id), 'Actualiza el marco del servicio')),
             coralTrasRenombrar: horas(coral, 'Actualiza el marco del servicio')[0] > Math.max(...coral.map(id => registro(id).filter(a => !a.accion.startsWith('Actualiza el marco')).at(-1).fechada)) };
  });
  ok(d.coral === 2 && d.alta && d.renombra === true && d.olvida && d.olvido.length === 1,
     `el olvido lleva la misma hora en los ${d.coral} comicios de la casa, aunque uno llegue tres días más lejos`);
  ok(d.marco && d.delMarco.every(h => h.length === 1),
     `y el marco, la misma en todos los comicios de cada una de las ${d.delMarco.length} casas`);
  ok(d.coralTrasRenombrar, 'en la Coral, tras lo que la Junta firmó tres días adelante: su registro no retrocede');
});

// Ni la ficha de una cuenta se aparta de su acta: con el día movido atrás, el
// acta va tras lo último del registro, y con el día de la DEMO la ficha diría
// otro, anterior. La ficha guarda la hora del acta, la misma, y el día lo pone
// quien la pinta.
await seccion('Con el día movido atrás, la ficha de cada cuenta dice la hora de su acta', ir('Gestor', 'Votación'), async (page) => {
  // María González, en el Ateneo
  const d = await svcCon(page, (s, intentos) => {
    const yo = s.miNombre();
    // El día que enseñan las pantallas, el local.
    const dia = (t) => {
      const f = new Date(t);
      return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`;
    };
    const acta = (re) => s.registro().filter(x => re.test(x.accion)).at(-1)?.fechada;
    const como = (nombre, rol) => { s._sesion.update(z => ({ ...z, nombre: nombre, puesto: rol })); };
    // Hoy, un código; una semana atrás, lo demás.
    s.emitirCodigo('Sofía Navarro');
    s.viajarDias(-7);
    const hoy = s.hoy();
    const codigo = s.emitirCodigo('Sofía Navarro');
    const emitido = s.estadoDeLaCuenta('Sofía Navarro').emitido;
    const declina = s.rechazarAlta('Andrés Ortega', 'No consta en el padrón');
    como('Sofía Navarro', 'Participante');
    const activa = s.activarConCodigo(codigo) === 'ok';
    como('Juan Bonito Bueno', 'Participante');
    for (let i = 0; i < intentos; i++) s.activarConCodigo('000000');
    como(yo, 'Gestor');
    const pares = [
      ['el código', emitido, acta(/^Emite código personal para Sofía Navarro$/)],
      ['el alta declinada', s.estadoDeLaCuenta('Andrés Ortega').declinada, acta(/^Declina el alta de Andrés Ortega:/)],
      ['la activación', s.estadoDeLaCuenta('Sofía Navarro').activada, acta(/^Activa su cuenta/)],
      ['el código agotado', s.estadoDeLaCuenta('Juan Bonito Bueno').codigoAnulado, acta(/^Agota los intentos/)]
    ];
    return { hoy, hechos: [!!codigo, declina === 'ok', activa], pares, dias: pares.map(([, ficha]) => dia(ficha)) };
  }, INTENTOS_DEL_CODIGO);
  ok(d.hechos.every(Boolean), 'una semana atrás, la Gestora emite otro código y declina un alta; una la activa, y otro agota su código');
  const distintos = d.pares.filter(([, ficha, del]) => !ficha || ficha !== del);
  ok(!distintos.length && d.dias.every(dia => dia !== d.hoy),
     `y la ficha de cada uno lleva la hora de su acta, tras lo ya registrado, y no la del día de la DEMO (${d.hoy})`
     + (distintos.length ? `: ${distintos.map(([que, ficha, del]) => `${que}, ${ficha} y ${del}`).join('; ')}` : ''));
});

// Un comicio que concluyó no vuelve atrás con el día de la DEMO: su cuenta está
// cerrada y sus documentos, publicados.
await seccion('Lo concluido no se reabre al volver atrás', ir('Participante', 'Clasificación'), async (page) => {
  const d = await svc(page, (s) => {
    const antes = { fase: s.fase(), huella: s.sellado('comparaciones').huella, filas: s.comicio(s.comicioActivo()).libro.length };
    s.viajarDias(-14);
    const mia = s.comicio(s.comicioActivo()).contribuciones.find(p => p.estado === 'vigente' && p.firmante === s.miNombre());
    const atras = { fase: s.fase(), publicos: s.resultadosPublicos(), duelo: s.proponerComparacion(),
      retirada: mia ? s.retirar() === 'ok' : null, siguiente: s.diasDeFase() };
    s.volverAHoy();
    return { antes, atras, despues: { fase: s.fase(), huella: s.sellado('comparaciones').huella, filas: s.comicio(s.comicioActivo()).libro.length } };
  });
  ok(d.antes.fase === 'Clasificación' && d.atras.fase === 'Clasificación' && d.atras.publicos,
     `dos semanas atrás, «Prioridades del barrio» sigue en ${d.atras.fase}, con los resultados publicados`);
  ok(d.atras.duelo === null && d.atras.retirada === false && d.atras.siguiente === 0,
     'y ni sirve un duelo, ni deja retirar la contribución, ni ofrece otra fase');
  ok(d.despues.huella === d.antes.huella && d.despues.filas === d.antes.filas, 'de vuelta, el libro es el mismo, con su huella');
});
// Con el dedo, el globo de lo que se pulsa no sale: el aviso va a la vista en
// la hoja, bajo los botones, en cuanto alguno concluye un comicio. Con el ratón
// sigue en el globo, y a la vista no se pinta, salvo en la página que traduce
// el navegador, que deja el globo como está.
const aLaVistaEnLaHoja = (page) => page.evaluate(() => {
  const e = document.querySelector('[data-concluye-a-la-vista]'), r = e?.getBoundingClientRect();
  return e ? { texto: e.textContent.trim(), ancho: Math.round(r.width), alto: Math.round(r.height), letra: parseFloat(getComputedStyle(e).fontSize),
               dentro: r.left >= 0 && r.right <= document.documentElement.clientWidth } : null;
});
await seccion('Avanzar hasta el final concluye para siempre, y la barra lo avisa antes de pulsar', ir('Anfitrión', 'Publicación'), async (page) => {
  const aviso = await svc(page, (s) => { s.viajarDias(s.diasDeFase()); return s.fase(); });
  await asentado(page, 400);
  const pista = await page.locator('[data-siguiente-fase]').getAttribute('data-pista');
  const describe = await page.locator('[data-siguiente-fase]').evaluate((b) => document.getElementById(b.getAttribute('aria-describedby') ?? '')?.textContent ?? '');
  ok(aviso === 'Votación' && /el comicio concluye/.test(pista) && /ya no vuelve atrás/.test(describe),
     `en la Votación, «Siguiente fase» avisa de que la Clasificación concluye el comicio: «${describe}»`);
  ok((await aLaVistaEnLaHoja(page))?.ancho === 0, '  en su globo, y con el ratón no se pinta a la vista: la frase entera queda para el lector de pantalla');
  const traducida = (si) => page.evaluate((si) => document.documentElement.classList.toggle('translated-ltr', si), si);
  await traducida(true);
  const escrito = await aLaVistaEnLaHoja(page);
  await traducida(false);
  ok(escrito?.ancho > 100 && escrito.dentro, `  y en la página que traduce el navegador, que no traduce los globos, sí: «${escrito?.texto}»`);
  // +1 y +7 avisan igual si llegan a la Clasificación; los de atrás, nunca.
  const avisan = () => avisanDeQueConcluye(page);
  const quedan = await svc(page, (s) => s.diasDeFase());
  const antes = await avisan();
  await svc(page, (s) => s.viajarDias(s.diasDeFase() - 1));
  await dosFotogramas(page);
  const ultimo = await avisan();
  ok(antes === [quedan <= 1 && '1', quedan <= 7 && '7'].filter(Boolean).join() && ultimo === '1,7',
     `+1 y +7 avisan cuando llegan a la Clasificación: a ${quedan} días, ${antes ? 'avisa ' + antes : 'ninguno'}; a uno, los dos`);
  // Esas frases las oye quien enfoca su botón, no quien recorre la página:
  // ocultas del todo, la descripción las lee igual, y el texto de la página no
  // las repite (con «+7» y «Siguiente fase», la misma frase dos veces).
  const ocultas = await page.evaluate(() => {
    const frases = [...document.querySelectorAll('[id^="concluye-con-"]')];
    const texto = document.body.innerText;
    return { cuantas: frases.length, ocultas: frases.every((f) => f.hidden && !f.checkVisibility()),
      enLaPagina: frases.filter((f) => texto.includes(f.textContent.trim())).length,
      citadas: frases.every((f) => !!document.querySelector(`[aria-describedby="${f.id}"]`)) };
  });
  ok(ocultas.cuantas >= 2 && ocultas.ocultas && ocultas.enLaPagina === 0 && ocultas.citadas,
     `  y sus ${ocultas.cuantas} frases van ocultas del todo, citadas por su botón y fuera del texto de la página (${ocultas.enLaPagina} en él)`);
  // A un día del cambio, el salto lo dice en singular, a la vista y al oído.
  const salto = page.locator('[data-siguiente-fase]');
  const unDia = { pista: await salto.getAttribute('data-pista') ?? '', nombre: await salto.getAttribute('aria-label') ?? '' };
  ok(unDia.pista.startsWith('Avanzar 1 día, hasta que cambie la fase') && unDia.nombre.startsWith('Siguiente fase: avanzar 1 día, hasta que cambie la fase'),
     `y a un día, «Siguiente fase» lo dice en singular: «${unDia.nombre}»`);
  const final = await svc(page, (s) => { s.viajarDias(s.diasDeFase()); const f = s.fase(); s.volverAHoy(); return [f, s.fase()]; });
  ok(final[0] === 'Clasificación' && final[1] === 'Clasificación',
     `y la Coral, concluida, sigue en ${final[1]} de vuelta a hoy`);
  await asentado(page, 400);
  const otros = await page.locator('[id^="concluye-con-"]').allTextContents();
  ok(await avisan() === '' && otros.every((t) => /de la DEMO/.test(t)),
          `y ya en la Clasificación, ningún salto avisa de que concluya el suyo, que ya concluyó${otros.length ? `; los que avisan, de otros de la DEMO: «${otros[0]}»` : ''}`);
});

// El segundo clic de un doble clic lo manda la misma mano antes de que el botón
// avise: mueve el día como el primero, salvo si concluye un comicio.
await seccion('Un doble clic en «Siguiente fase» no se salta la Votación', ir('Participante', 'Publicación'), async (page) => {
  await dobleClic(page, page.locator('[data-siguiente-fase]')); await asentado(page, 400);
  const fase = await svc(page, (s) => s.fase()), vuelta = await svc(page, (s) => { s.volverAHoy(); return s.fase(); });
  ok(fase === 'Votación' && vuelta === 'Publicación', `desde la Publicación llega a la ${fase}, y de vuelta a hoy, a la ${vuelta}: no ha concluido`);
  await asentado(page, 400);
  const hoy = await svc(page, (s) => s.hoy());
  await dobleClic(page, page.locator('[data-mover="1"]')); await asentado(page, 400);
  const dias = Math.round((Date.parse(await svc(page, (s) => s.hoy())) - Date.parse(hoy)) / 86_400_000);
  ok(dias === 2 || (dias === 1 && await page.locator('#concluye-con-1').count() === 1),
     `y en «+1» lo mueve con los dos, mientras el segundo no concluya ninguno (${dias})`);
});

// Qué mueven los cuatro botones del día, que con el ratón dice su globo: con el
// dedo, a la vista, detrás del último, en su renglón y sin llegar a lo que le
// sigue (`despues`). Da si se cumple y cómo se dice.
const diceQueSonDias = async (page, despues) => {
  const fila = await page.evaluate((despues) => {
    const caja = (e) => { const r = e?.getBoundingClientRect(); return r?.width ? { izquierda: r.left, derecha: r.right, y: (r.top + r.bottom) / 2 } : null; };
    const [mas7, siguiente] = ['[data-mover="7"]', despues].map((s) => caja(document.querySelector('#dia-demo ' + s)));
    const unidad = [...document.querySelectorAll('#dia-demo span')].find((e) => !e.children.length && e.textContent.trim() === 'días');
    return { mas7, siguiente, unidad: caja(unidad) };
  }, despues);
  const { mas7, siguiente, unidad } = fila;
  return [!!unidad && Math.abs(unidad.y - mas7.y) < 1 && unidad.izquierda >= mas7.derecha && unidad.derecha <= siguiente.izquierda,
    `se dice a la vista que «−7», «−1», «+1» y «+7» son días, detrás del último y en su renglón (${unidad ? `a ${Math.round(unidad.izquierda - mas7.derecha)} px de él` : 'no lo dice'})`];
};

// La ventana de un teléfono, con el dedo, y su hoja del día abierta.
const TELEFONO = { viewport: { width: 390, height: 844 }, tactil: true };
const conLaHojaAbierta = async (page) => {
  await asentado(page, 400);
  const chapa = page.locator('[data-desplegar-dia]');
  if (await chapa.getAttribute('aria-expanded') !== 'true') { await chapa.click(); await asentado(page, 400); }
};
await seccion('Con el dedo, el aviso va a la vista en la hoja', ir('Anfitrión', 'Publicación', null, TELEFONO), async (dedo) => {
  await svc(dedo, (s) => s.viajarDias(s.diasDeFase()));
  await conLaHojaAbierta(dedo);
  const enLaHoja = await aLaVistaEnLaHoja(dedo);
  const mas = await svc(dedo, (s) => s.diasHastaQueConcluyan().filter((c) => c.id !== s.comicioActivo() && c.dias > 0 && c.dias <= Math.max(7, s.diasDeFase())).length);
  ok(enLaHoja?.texto === `La Clasificación concluye el comicio para siempre${mas ? `, y ${mas === 1 ? 'otro' : 'otros'} de la DEMO` : ''}.`
     && enLaHoja.ancho > 100 && enLaHoja.alto > 8 && enLaHoja.dentro && enLaHoja.letra >= 14,
     `en la Votación, la hoja enseña el aviso junto a los botones, entero, a la vista y con que no se deshace: «${enLaHoja?.texto}» (${enLaHoja?.ancho} × ${enLaHoja?.alto} px, con la letra a ${enLaHoja?.letra})`);
  ok(...await diceQueSonDias(dedo, '[aria-label="Cerrar el día de la DEMO"]'));
});
// Un teléfono no cuenta los toques: los dos de un doble toque llegan como
// primer clic. A Chromium, que en el ordenador los cuenta, se le quita aquí la
// cuenta.
await seccion('Y un doble toque en «Siguiente fase» tampoco se salta la Votación', ir('Participante', 'Publicación', null, TELEFONO), async (dedo) => {
  await conLaHojaAbierta(dedo);
  await dedo.evaluate(() => {
    const cuenta = Object.getOwnPropertyDescriptor(UIEvent.prototype, 'detail').get;
    Object.defineProperty(UIEvent.prototype, 'detail', { get() { return Math.min(1, cuenta.call(this)); } });
  });
  const r = await dedo.locator('[data-siguiente-fase]').boundingBox(), punto = [r.x + r.width / 2, r.y + r.height / 2];
  await dedo.touchscreen.tap(...punto); await dedo.touchscreen.tap(...punto); await asentado(dedo, 400);
  const fase = await svc(dedo, (s) => s.fase());
  ok(fase === 'Votación', `desde la Publicación llega a la ${fase}`);
});
await seccion('Y en la tableta, donde la banda nace abierta, también se dice qué mueven sus botones', ir('Participante', 'Votación', null, { viewport: { width: 820, height: 1106 }, tactil: true }), async (dedo) => {
  for (const [ancho, alto] of [[820, 1106], [768, 954], [1180, 746]]) {
    await dedo.setViewportSize({ width: ancho, height: alto }); await quieto(dedo);
    const [bien, dicho] = await diceQueSonDias(dedo, '[data-siguiente-fase]');
    ok(bien, `a ${ancho} × ${alto}, ${dicho}`);
  }
});

// La Dirección no mira ningún comicio, así que la banda no le pone fase ni le
// ofrece saltar a la siguiente. Pero mover el día concluye todos los del
// servicio que lleguen a su Clasificación (`alDia`), y no se deshace al volver:
// los saltos que concluyen alguno lo avisan, con cuántos, y sin llamarlo «el
// comicio».
const faseEnLaBanda = async (page) => (await page.locator('app-dia-demo').innerText()).match(new RegExp(`fase (${FASES.join('|')})`))?.[1] ?? '';
const saltos = (page) => page.getByRole('button', { name: /hasta que cambie la fase$/ }).count();
await seccion('A la Dirección la banda del día no le pone fase, pero le avisa de cuántos comicios concluye', ir('Propietario'), async (page) => {
  ok(await faseEnLaBanda(page) === '' && await saltos(page) === 0, 'no le enseña fase, ni el salto hasta la siguiente');
  const concluyen = await svc(page, (s) => [1, 7].map((d) => s.diasHastaQueConcluyan().filter((c) => c.dias > 0 && d >= c.dias).length));
  const botones = await page.locator('app-dia-demo [data-mover]').evaluateAll((bs) => bs.map((b) => ({ mover: b.dataset.mover, pista: b.dataset.pista,
    describe: document.getElementById(b.getAttribute('aria-describedby') ?? '')?.textContent ?? '' })));
  const avisa = (mover, n) => {
    const b = botones.find((x) => x.mover === mover);
    return !n ? !!b && !/concluye/.test(b.pista)
      : !!b && b.pista.includes(n === 1 ? 'concluye un comicio de la DEMO' : `concluye ${n} comicios de la DEMO`)
        && /ya no vuelve atrás/.test(b.describe) && !/el comicio concluye/.test(b.pista);
  };
  ok(botones.length === 4 && avisa('1', concluyen[0]) && avisa('7', concluyen[1])
     && botones.filter((b) => b.mover.startsWith('-')).every((b) => !/concluye/.test(b.pista)),
     `y le avisan los saltos que concluyen alguno del servicio, y cuántos: +1, ${concluyen[0]}; +7, ${concluyen[1]}`);
  ok(concluyen[1] > 0, `  con la DEMO sembrada, +7 concluye ${concluyen[1]}: el aviso no se mira en vacío`);
});

// Con el dedo, el aviso a la vista solo mira los saltos que se ofrecen. A la
// Dirección no se le ofrece «Siguiente fase»: una semana atrás, ni +1 ni +7
// concluyen nada, y la hoja no ha de avisar.
await seccion('Y con el dedo, solo si alguno de los que se le ofrecen concluye uno', ir('Propietario', null, null, TELEFONO), async (dedo) => {
  await conLaHojaAbierta(dedo);
  const enUnaSemana = await svc(dedo, (s) => s.diasHastaQueConcluyan().filter((c) => c.dias > 0 && c.dias <= 7).length);
  const breve = (await aLaVistaEnLaHoja(dedo))?.texto;
  ok(breve === `Avanzar concluye ${enUnaSemana === 1 ? 'un comicio' : `${enUnaSemana} comicios`} de la DEMO.`,
     `con la DEMO sembrada, la hoja dice cuántos, y no «otros», porque la Dirección no mira ninguno: «${breve}»`);
  const pre = await svc(dedo, (s) => {
    s.viajarDias(-7);
    const llegan = (d) => s.diasHastaQueConcluyan().filter((c) => c.dias > 0 && d >= c.dias).length;
    return { siete: llegan(7), lejos: llegan(Math.max(...s.diasHastaQueConcluyan().map((c) => c.dias))) };
  });
  await conLaHojaAbierta(dedo);
  const d = await dedo.evaluate(() => ({
    salto: !!document.querySelector('app-dia-demo [data-siguiente-fase]'),
    avisan: [...document.querySelectorAll('app-dia-demo [data-mover]')].filter((b) => b.hasAttribute('aria-describedby')).length,
    aLaVista: document.querySelector('[data-concluye-a-la-vista]')?.textContent.trim() ?? ''
  }));
  ok(pre.siete === 0 && pre.lejos > 0 && !d.salto && !d.avisan,
     `una semana atrás, a la Dirección ni +1 ni +7 le concluyen nada, aunque más adelante concluya ${pre.lejos}, y no se le ofrece «Siguiente fase»`);
  ok(d.aLaVista === '', `  y la hoja no avisa de nada${d.aLaVista ? `: «${d.aLaVista}»` : ''}`);
});

// Cada fase dura siete días naturales, y la del cambio de hora de primavera,
// 167 horas. El día de la DEMO se mueve en días naturales de la pestaña:
//   - con ella en UTC, siete son 168 horas. Si le toca a la Votación, +7 desde
//     la última hora de la Publicación la cruza entera y concluye el comicio:
//     avisa antes de pulsarlo, y +1 y «Siguiente fase», que se quedan en la
//     Votación, no;
//   - con la pestaña en la zona del comicio, esa semana tiene también 167
//     horas: al cierre le quedan 8 jornadas, +7 se queda a media hora de él
//     y nada avisa.
// Se fija el huso de la pestaña en los dos casos: con el de la máquina, el
// resultado dependería de dónde se ejecuta.
for (const [huso, jornadas, avisa] of [['UTC', 7, '7'], ['Europe/Madrid', 8, '']]) {
  const page = await ir('Anfitrión', 'Registro', null, { huso });
  // En el Registro ningún salto concluye el suyo; los que concluyen otros
  // comicios de la DEMO (el Ateneo vota estos días) lo dicen de ellos, y en la
  // página solo están las frases que cita algún botón.
  const enElRegistro = await page.locator('app-dia-demo :is([data-mover], [data-siguiente-fase])').evaluateAll((bs) => bs.map((b) => ({ pista: b.dataset.pista,
    describe: b.getAttribute('aria-describedby') })));
  const frases = await page.locator('[id^="concluye-con-"]').count();
  ok(enElRegistro.length === 5 && enElRegistro.every((b) => !/el comicio concluye/.test(b.pista))
     && frases === enElRegistro.filter((b) => b.describe).length,
     `con la pestaña en ${huso}, en el Registro ningún salto concluye el suyo, y cada frase del aviso es de un botón que la cita (${frases})`);
  const calendario = crearCalendario({ fecha: '2027-03-04', huso: 'Europe/Madrid', diaDeCierre: 4 });
  const votacion = Date.parse(calendario.limites[4]) - Date.parse(calendario.limites[3]);
  // El calendario, antes de mover el reloj: el latido, que cada segundo mira
  // si ha cambiado la fecha, ha de verlo ya puesto. Si viera antes la fecha
  // nueva, daría por concluido el comicio, cuya Votación sembrada ya habría
  // pasado, y no quedaría siguiente fase. Después, que el latido haya visto la
  // hora nueva.
  await svc(page, new Function('s', `
    s.enComicio(s.comicioActivo(), c => ({ ...c, calendario: ${JSON.stringify(calendario)} }));
  `));
  const instante = Date.parse(calendario.limites[3]) - 30 * 60_000;
  await page.clock.setFixedTime(new Date(instante));
  await hastaQueElServicio(page, (s, t) => s._latido() === t, instante);
  const d = await svc(page, (s) => ({ fase: s.fase(), dias: s.diasHastaQueConcluyan().find(c => c.id === s.comicioActivo())?.dias ?? 0 }));
  await dosFotogramas(page);
  const avisan = await avisanDeQueConcluye(page);
  const siguiente = await page.locator('[data-siguiente-fase]').getAttribute('data-pista');
  ok(votacion === 167 * 3_600_000 && d.fase === 'Publicación' && d.dias === jornadas,
     `  con la Votación en la semana del cambio de hora (${votacion / 3_600_000} h), a media hora de abrirla al cierre le quedan ${d.dias} jornadas (se esperan ${jornadas})`);
  ok(avisan === avisa && !/el comicio concluye/.test(siguiente ?? ''),
     avisa ? `  y +7, que la cruza entera, avisa de que concluye el comicio; +1 y «Siguiente fase», no (avisa: ${avisan || 'ninguno'})`
       : `  y +7, que se queda a media hora del cierre, no avisa, ni nada más (avisa: ${avisan || 'ninguno'})`);
  await page.close();
}

// Un comicio con contribuciones firmadas no baja de su Publicación: firmar
// comprometió el ámbito y la extensión, que en una fase anterior se
// reabrirían, y la contribución quedaría sin su fila en el censo o por encima
// del tope.
await seccion('Un comicio con contribuciones firmadas no vuelve antes de su Publicación', ir('Anfitrión', 'Publicación'), async (page) => {
  // la Coral, en el Repertorio de temporada
  const d = await svc(page, (s) => {
    const l = s.calendario().limites.map(Date.parse);
    const firmadas = s.comicio(s.comicioActivo()).contribuciones.length, maximo = s.config().maxCaracteres;
    const firmante = s.comicio(s.comicioActivo()).contribuciones[0]?.firmante;
    s.viajarDias(-7);
    const atras = { calendario: s.ahora() < l[2], fase: s.fase(),
      ambito: s.declararAmbito(s.comicioActivo(), { vinculos: null, incluidos: [], excluidos: [firmante] }),
      extension: (s.configurarComicio({ maxCaracteres: 200 }) === 'ok', s.config().maxCaracteres) };
    s.volverAHoy();
    return { firmadas, maximo, atras, hoy: s.fase() };
  });
  ok(d.firmadas > 0 && d.atras.calendario && d.atras.fase === 'Publicación',
     `una semana atrás, antes de su apertura, el Repertorio sigue en ${d.atras.fase}, con sus ${d.firmadas} contribuciones firmadas`);
  ok(d.atras.ambito !== 'ok' && d.atras.extension === d.maximo,
     `y no deja sacar del ámbito a quien firmó («${d.atras.ambito}») ni bajar su extensión de ${d.maximo} caracteres`);
  ok(d.hoy === 'Publicación', '  y de vuelta a hoy sigue en la Publicación');
});

// Un comicio con duelos en su libro no baja de su Votación, aunque nadie los
// votara: en la Publicación se descongelarían el censo y la lista, y una firma,
// una retirada o un cambio de la ratio moverían lo que esos duelos sortearon y
// esos votos juzgaron. La asamblea del Ateneo vota desde hace días: una semana
// atrás sigue en su Votación, entera por delante.
await seccion('Un comicio con duelos en su libro no vuelve a la Publicación', ir('Anfitrión', 'Votación'), async (page) => {
  // Lucía Méndez, en el Ateneo
  const d = await svc(page, (s) => {
    const l = s.calendario().limites.map(Date.parse);
    const ratio = s.config().votosPorParticipante;
    const huellas = () => [s.listaHuellaPublicada(), s.sellado('participantes').publicada];
    const antes = huellas();
    s.viajarDias(-7);
    const mia = s.comicio(s.comicioActivo()).contribuciones.find(p => p.estado === 'vigente' && p.firmante === s.miNombre());
    const atras = {
      calendario: s.ahora() < l[3], fase: s.fase(), congelada: s.listaCongelada(), censo: s.censoPublico(),
      retirada: mia ? s.retirar() === 'ok' : null, firmada: s.publicar('Una contribución de una semana atrás.') === 'ok',
      ratio: (s.configurarComicio({ votosPorParticipante: ratio + 5 }) === 'ok', s.config().votosPorParticipante),
      huellas: huellas(), plazo: s.plazoDelHito('finVotacion'), info: s.resumenDeLaFase(),
      semana: Math.round((l[4] - l[3]) / 86400000), salto: s.diasDeFase()
    };
    s.viajarDias(atras.salto);
    return { ratio, antes, atras, tras: s.fase() };
  });
  ok(d.atras.calendario && d.atras.fase === 'Votación' && d.atras.congelada && d.atras.censo,
     `una semana atrás, antes de su apertura, la asamblea sigue en ${d.atras.fase}, con la lista congelada y el censo publicado`);
  ok(d.atras.retirada !== true && d.atras.firmada === false && d.atras.ratio === d.ratio
     && d.atras.huellas.join() === d.antes.join(),
     'y no deja retirar ni firmar ni mover la ratio: las huellas de la lista y del censo son las de antes');
  // Su reloj no baja de la apertura, pero la Votación cierra a su hora: lo que
  // queda se cuenta desde el día de la DEMO, más que la semana entera.
  const quedan = Number(d.atras.plazo.match(/dentro de (\d+) días/)?.[1]);
  ok(quedan > d.atras.semana && d.atras.plazo.endsWith(d.atras.info.slice(d.atras.info.lastIndexOf('dentro de'))),
     `«Ahora» y la visita cuentan lo que queda hasta su cierre desde el día de la DEMO, más de una semana (${d.atras.plazo})`);
  ok(d.atras.salto >= quedan && d.atras.salto <= quedan + 1 && d.tras === 'Clasificación',
     `y «Siguiente fase» llega hasta él: ${d.atras.salto} días, y concluye`);
});

// Quien retrocede sin que la fase cambie ha de leer por qué en la banda, y no
// que avanzar deja rastro: solo vería otra fecha, que el calendario desmiente.
await seccion('La banda dice que el comicio se queda en su fase al retroceder', ir('Participante', 'Votación'), async (page) => {
  const banda = page.locator('app-dia-demo'), aviso = banda.locator('[data-aviso-del-viaje]'), dichas = [], remedios = [];
  const leer = async (e) => (await e.innerText()).replace(/\s+/g, ' ').trim();
  const porQue = async () => { await banda.locator('[data-por-que]').click(); await quieto(page); };
  // Su enlace devuelve el día a hoy: con «Volver a hoy» se irían el porqué y el
  // enlace, y con el día movido el acceso no ofrece las cinco fases.
  await banda.locator('[data-mover="-7"]').click(); await quieto(page); await porQue();
  await aviso.getByRole('link').click(); await quieto(page);
  await page.getByRole('button', { name: /^Participante/ }).click(); await quieto(page);
  const ofrece = await page.locator('main [data-hito]').allInnerTexts();
  ok(ofrece.join() === FASES_DEL_CALENDARIO.join(), `una semana atrás, el enlace del porqué lleva al acceso de vuelta a hoy, con sus cinco fases: ${ofrece.join(', ')}`);
  await page.goto(URL + '/#/panel'); await quieto(page);
  for (const boton of ['[data-mover="-7"]', '[data-siguiente-fase]', '[data-mover="-7"]']) {
    await banda.locator(boton).click(); await quieto(page);
    dichas.push(await leer(aviso));
    await porQue(); remedios.push(await leer(aviso.locator('p').last())); await porQue();
  }
  ok(dichas.join(' | ') === ['Sigue en Votación: lo hecho no se deshace. Por qué', 'Las fases cambian solas, y avanzar deja rastro. Por qué',
    'Sigue en Clasificación: lo hecho no se deshace. Por qué'].join(' | '),
     `una semana atrás, hasta el cierre y otra atrás, la banda dice: «${dichas.join('», «')}»`);
  // Reiniciar no devuelve a la Publicación el comicio que la DEMO siembra ya en
  // la Votación, y se llevaría lo hecho: solo se manda si el viaje dejó rastro.
  const BORRARLO = 'Para borrar el rastro, reinicia la DEMO desde la pantalla de acceso.';
  ok(remedios.join(' | ') === ['Para ver otra fase, vuelve a hoy y elígela en la pantalla de acceso.', BORRARLO, BORRARLO].join(' | '),
     `  y su porqué acaba, las tres veces: «${remedios.join('», «')}»`);
});

// En la Coral, que publica: el duelo se sorteó con la lista congelada, y de
// vuelta en la Publicación una firma o una retirada la cambiarían debajo de él.
await seccion('Ida y vuelta a la Votación, solo se queda en ella si se sirvió un duelo', ir('Participante', 'Publicación'), async (page) => {
  const d = await svc(page, (s) => {
    s.activarConCodigo(s.estadoDeLaCuenta(s.miNombre()).codigo);
    s.viajarDias(s.diasDeFase());
    const ida = s.fase();
    s.volverAHoy();
    const vistazo = { fase: s.fase(), congelada: s.listaCongelada() };
    s.viajarDias(s.diasDeFase());
    const servido = !!s.proponerComparacion();
    s.volverAHoy();
    const mia = s.comicio(s.comicioActivo()).contribuciones.find(p => p.estado === 'vigente' && p.firmante === s.miNombre());
    return { ida, vistazo, servido, votos: s.comicio(s.comicioActivo()).libro.filter(l => l.tipo === 'voto').length,
             fase: s.fase(), rastro: s.viajeConEfectos(),
             congelada: s.listaCongelada(), firmada: s.publicar('Reescrita tras el duelo del viaje.') === 'ok',
             retirada: mia ? s.retirar() === 'ok' : null };
  });
  ok(d.ida === 'Votación' && d.vistazo.fase === 'Publicación' && !d.vistazo.congelada,
     'a la Votación y de vuelta sin entrar en su sala, la Coral vuelve a la Publicación, con la lista descongelada');
  ok(d.servido && d.votos === 0 && d.fase === 'Votación' && d.rastro && d.congelada,
     `con un duelo servido en el viaje, aunque nadie lo vote, de vuelta a hoy sigue en ${d.fase}, con la lista congelada`);
  ok(d.firmada === false && d.retirada !== true, 'y ya no se firma ni se retira nada en ella');
  await asentado(page, 400);
  const dia = page.locator('app-dia-demo');
  await dia.locator('[data-por-que]').click();
  await quieto(page);
  ok(/Un comicio con contribuciones firmadas no vuelve antes de la Publicación\.\s+Uno con duelos servidos se queda en la Votación\./.test(await dia.innerText()),
     'la banda lo dice en su porqué: uno con firmas no vuelve antes de la Publicación, y uno con duelos se queda en la Votación');
});

// Si quien votó en el viaje se olvida, su voto se anula, pero sus filas siguen
// en el libro.
await seccion('Ni tras el olvido de quien votó vuelve a la Publicación', ir('Participante', 'Publicación'), async (page) => {
  const d = await svc(page, (s, atrasar) => {
    s.activarConCodigo(s.estadoDeLaCuenta(s.miNombre()).codigo);
    const coral = s.comicioActivo();
    const ratio = s.config().votosPorParticipante;
    s.viajarDias(s.diasDeFase());
    const par = s.proponerComparacion();
    atrasar(s);
    const voto = par ? s.votar(par[0].id, par[1].id) === 'ok' : null;
    s.volverAHoy();
    const olvido = s.ejercerElOlvido() === 'ok';
    const anfitrion = s.entrarConRol('Anfitrión', coral);
    return { voto, olvido, anfitrion, fase: s.faseDe(coral), congelada: s.listaCongelada(), censo: s.censoPublico(),
             ratio, tras: (s.configurarComicio({ votosPorParticipante: ratio + 5 }) === 'ok', s.config().votosPorParticipante) };
  });
  ok(d.voto === true && d.olvido === true && d.anfitrion, 'quien votó en el viaje se olvida de vuelta a hoy, y entra su Anfitrión');
  ok(d.fase === 'Votación' && d.congelada && d.censo,
     `con su voto anulado, la Coral sigue en ${d.fase}, y el censo sigue publicado`);
  ok(d.tras === d.ratio, 'y la ratio sigue fija');
});

// Con el día de hoy, el primer duelo y su voto llevarían una fecha anterior a
// la apertura de la Votación.
await seccion('Retenida en la Votación sin un voto en su libro, la Coral fecha en ella sus filas', ir('Participante', 'Publicación'), async (page) => {
  const d = await svc(page, (s, atrasar) => {
    s.activarConCodigo(s.estadoDeLaCuenta(s.miNombre()).codigo);
    const coral = s.comicioActivo();
    s.viajarDias(s.diasDeFase());
    const olvido = s.ejercerElOlvido() === 'ok';
    s.volverAHoy();
    const gestor = s.entrarConRol('Gestor', coral);
    const par = s.proponerComparacion();
    atrasar(s);
    const voto = par ? s.votar(par[0].id, par[1].id) === 'ok' : null;
    const apertura = Date.parse(s.calendario().limites[3]);
    return { olvido, gestor, fase: s.fase(), voto, filas: s.comicio(s.comicioActivo()).libro.length,
             antes: s.comicio(s.comicioActivo()).libro.filter(l => l.fechada < apertura).length };
  });
  ok(d.olvido && d.gestor && d.fase === 'Votación' && d.voto === true && d.filas === 2,
     'retenida en la Votación por el acta de un olvido, la Coral sirve un duelo a su Gestor, que lo vota');
  ok(d.antes === 0, 'y sus dos filas llevan fecha de la Votación, no de antes de su apertura');
});

// Un voto emitido con el día movido sigue en el libro al volver, y su comicio
// ya no baja de la Votación: la banda lo da por rastro del viaje.
await seccion('Un voto con el día movido es rastro del viaje', ir('Participante', 'Votación'), async (page) => {
  const d = await svc(page, (s, atrasar) => {
    s.activarConCodigo(s.estadoDeLaCuenta(s.miNombre()).codigo);
    // Ida y vuelta sin votar: nada.
    s.viajarDias(1);
    s.volverAHoy();
    const sinVotar = s.viajeConEfectos();
    s.viajarDias(1);
    const par = s.proponerComparacion();
    atrasar(s);
    const voto = par ? s.votar(par[0].id, par[1].id) === 'ok' : null;
    s.volverAHoy();
    return { sinVotar, voto, rastro: s.viajeConEfectos() };
  });
  ok(d.sinVotar === false, 'un día adelante y de vuelta, sin votar, no deja rastro');
  ok(d.voto === true && d.rastro === true, 'y con un voto emitido en el viaje, sí');
  await asentado(page, 400);
  const dia = page.locator('app-dia-demo');
  await dia.locator('[data-por-que]').click();
  await quieto(page);
  const banda = await dia.innerText();
  ok(/dejó rastro\. Lo hecho sigue hecho:/.test(banda) && /Uno con duelos servidos se queda en la Votación\./.test(banda),
     'y la banda lo dice de vuelta, con su porqué: su comicio se queda en la Votación');
  // Para borrar el rastro lleva a donde se reinicia, sin cerrar la sesión.
  await dia.getByRole('link', { name: 'pantalla de acceso', exact: true }).click({ timeout: 5000 }).catch(() => {}); await quieto(page);
  ok(page.url().endsWith('#/login') && await page.getByRole('button', { name: /^Reiniciar la DEMO/ }).count() === 1 && await svc(page, (s) => s.haySesion()),
     `  y su enlace lleva a la pantalla de acceso, donde se reinicia, con la sesión abierta (${page.url()})`);
});

// Lo anotado con el día adelantado lleva una hora por delante de la real. Al
// volver, el reloj de su comicio no baja de ahí: cada acto con plazo se decide
// con la hora con que se fechará.
//
// En el Ateneo, un duelo servido un día adelante deja su libro un día por
// delante de la hora real, y al volver su reloj sigue con ese adelanto: el
// tiempo real que lo lleva tras el cierre lo cierra.
const minutosQueQuedan = (plazo) => [[/(\d+) días?/, 1440], [/(\d+) horas?/, 60], [/(\d+) minutos?/, 1]]
  .reduce((total, [patron, peso]) => total + Number(plazo.match(patron)?.[1] ?? 0) * peso, 0);
await seccion('Al volver, un comicio no baja de lo anotado con el día adelantado', ir('Participante', 'Votación'), async (page) => {
  const d = await svc(page, (s) => {
    s.activarConCodigo(s.estadoDeLaCuenta(s.miNombre()).codigo);
    const cierre = Date.parse(s.calendario().limites[4]);
    const plazo = [s.plazoDelHito('finVotacion')];
    s.viajarDias(1);
    const par = s.proponerComparacion();
    s.volverAHoy();
    plazo.push(s.plazoDelHito('finVotacion'));
    const hoy = s.fase();
    // Que pase el tiempo real hasta diez minutos después del cierre, como lo
    // hacen las comprobaciones: atrasando cuándo se sirvió (`escrita`).
    const libro = s.comicio(s.comicioActivo()).libro;
    const ultima = libro.at(-1);
    const pasa = cierre - ultima.fechada + 10 * 60000;
    s.enComicio(s.comicioActivo(), _c => ({ ..._c, libro: [...libro.slice(0, -1), { ...ultima, escrita: ultima.escrita - pasa }] }));
    return { servido: !!par, plazo, hoy, fase: s.fase(), voto: par ? s.votar(par[0].id, par[1].id) === 'ok' : null,
             otro: s.proponerComparacion(), filas: s.comicio(s.comicioActivo()).libro.length, antes: libro.length,
             tras: s.comicio(s.comicioActivo()).libro.filter(l => l.fechada >= cierre).length };
  });
  const menos = minutosQueQuedan(d.plazo[0]) - minutosQueQuedan(d.plazo[1]);
  ok(d.servido && d.hoy === 'Votación' && Math.abs(menos - 1440) <= 60,
     `con un duelo servido un día adelante, de vuelta el Ateneo vota con un día menos por delante («${d.plazo[1]}»)`);
  ok(d.fase === 'Clasificación' && d.voto === false && d.otro === null,
     `y cuando el tiempo real lo lleva tras el cierre, su reloj lo cierra (${d.fase}): ni se vota el duelo ni se sirve otro`);
  ok(d.filas === d.antes && d.tras === 0, '  ninguna fila de su libro queda fechada tras el cierre');
});
await seccion('Ni reabre el Registro la casa que firmó un acta tras su cierre', ir('Anfitrión', 'Registro'), async (page) => {
  const d = await svc(page, (s) => {
    const club = s.comicioActivo();
    s.viajarDias(s.diasDeFase());
    const ida = s.fase();
    const clave = s.renovarClave();
    s.volverAHoy();
    return { ida, clave: !!clave, fase: s.faseDe(club), puerta: s.accesoParticipante(s.casaDelComicio(club)),
             alta: s.crearCuenta('General', club, clave) === 'ok', rastro: s.viajeConEfectos() };
  });
  ok(d.ida === 'Verificación' && d.clave, 'el Anfitrión del Club Alpino renueva la clave de alta en la Verificación');
  ok(d.fase === 'Verificación' && d.puerta === 'cerrado' && d.alta === false && d.rastro,
     `de vuelta a hoy, el club sigue en ${d.fase}: el alta está cerrada y la clave nueva no abre ninguna cuenta, y queda rastro`);
});
await seccion('Y lo que convoca después empieza tras esa acta', ir('Anfitrión', 'Registro'), async (page) => {
  const d = await svc(page, (s) => {
    s.viajarDias(10);
    s.renovarClave();
    const acta = s.actasDe(s.comicioActivo()).at(-1).fechada;
    s.volverAHoy();
    const inicio = s.iniciosConvocables('UTC', 0, 1)[0];
    const convocado = s.convocarComicio('Travesía de primavera', inicio) === 'ok';
    const nuevo = Object.values(s._comicios()).find(c => c.nombre === 'Travesía de primavera');
    const convoca = nuevo && s.actasDe(nuevo.id).find(a => a.accion === 'Convoca el comicio «Travesía de primavera»');
    return { acta, inicio: Date.parse(inicio.limites[0]), convocado, fase: nuevo && s.faseDe(nuevo.id),
             convoca: convoca && convoca.fechada };
  });
  ok(d.inicio > d.acta, 'diez días adelante renueva la clave, y de vuelta el primer inicio que se le ofrece va tras esa acta');
  ok(d.convocado && d.convoca > d.acta && d.convoca < d.inicio && d.fase === 'Programado',
     'y el comicio convocado con él nace Programado, con su convocatoria fechada antes de abrirse su Registro');
});

await seccion('Al Técnico, la banda del día le pone fase solo durante una visita', ir('Técnico'), async (page) => {
  ok(await faseEnLaBanda(page) === '' && await saltos(page) === 0, 'sin visita no le enseña fase, ni el salto hasta la siguiente');
  await svc(page, (s) => { s.visitarComicio(s.comiciosDelServicio()[0].id, 'Revisión de soporte'); });
  await asentado(page, 600);
  const fase = await svc(page, (s) => s.fase());
  ok(fase !== null && await faseEnLaBanda(page) === fase && await saltos(page) === 1,
     `y de visita, sí: la de la casa que visita (${fase}), con su salto`);
});

// La hora de la banda es la de quien mira; las fases cambian a las 12:00 de la
// zona del comicio. Si son distintas, la banda lo dice a la vista, y si no, no
// añade nada.
console.log('\n— La hora de la banda dice de qué zona es cuando no es la del comicio —');
for (const [huso, dice] of [['America/New_York', true], ['Europe/Madrid', false]]) {
  const page = await ir('Participante', 'Publicación', null, { huso });   // la Coral, en Europe/Madrid
  const hora = (await page.locator('app-dia-demo [data-hora]').textContent()).replace(/\s+/g, ' ').trim();
  const zona = await svc(page, (s) => s.calendario().huso);
  ok(zona === 'Europe/Madrid' && (dice ? /^\d{2}:\d{2} en tu zona·$/ : /^\d{2}:\d{2}·$/).test(hora),
     dice ? `desde ${huso}, la hora de la banda dice que es la de quien mira: «${hora}»`
       : `y desde la zona del comicio, la hora va sola: «${hora}»`);
  await page.close();
}

// Ninguna sala anuncia en pasado un plazo que aún no ha llegado.
//
// El calendario tiene tres partes (antes, durante y después), y entre Registro
// y Publicación media la Verificación: partirlo en dos diría «el plazo venció»
// de una fecha por llegar. Toda frase en pasado sobre un plazo cita una fecha
// ya pasada.
await seccion('Ningún plazo vence en el futuro', ir('Participante', 'Verificación'), async (page) => {
  // Un día a media semana de cada fase, contado desde hoy en el calendario del
  // comicio: con días fijos, dos caerían en la Clasificación, y la Votación,
  // donde la frase de la lista congelada sí cita fecha, no se visitaría.
  const momentos = await svc(page, (s) => {
    const ahora = s.ahora();
    return s.calendario().limites.map((l) => Math.round((Date.parse(l) + 3.5 * 86400000 - ahora) / 86400000));
  });
  // Activada: sin activar, un aviso tapa las salas en las tres fases previas a
  // la votación, donde está el anacronismo. En el Registro, la primera: con su
  // acta en la Verificación, el comicio ya no volvería a él.
  await svcCon(page, (s, d) => { s.viajarDias(d); }, momentos[0]);
  ok(await svc(page, (s) => s.activarConCodigo(s.estadoDeLaCuenta(s.miNombre()).codigo) === 'ok' && s.miCuentaActivada()),
     'la cuenta de la sonda queda activada');

  const SALAS = ['/publicar', '/votar', '/auditoria#contribuciones',
                 '/auditoria#comparaciones', '/auditoria#participantes', '/auditoria#referentes'];
  // Verbos que sitúan el hecho antes de hoy. Sin `estaba` ni `estuviera`, que
  // salen en condicionales («si la lista ya estaba congelada»).
  const PASADO = /(venció|finalizó|concluyó|quedó|se cerró|cerró su)/i;
  const FECHA = /(\d{2})\/(\d{2})\/(\d{4})/;

  const visitadas = [], tocaron = [], conFrases = [];
  for (const dias of momentos) {
    const info = await svcCon(page, (s, d) => { s.volverAHoy(); s.viajarDias(d); return { hoy: s.hoy(), fase: s.fase() }; }, dias);
    visitadas.push(info.fase);
    let sospechosas = 0, anacronismos = [];
    for (const ruta of SALAS) {
      await page.goto(URL + '/#' + ruta); await quieto(page);
      const frases = (await page.locator('main').innerText())
        .split(/(?<=\.)\s+|\n/).map(t => t.trim()).filter(Boolean);
      for (const f of frases) {
        if (!PASADO.test(f)) continue;
        const m = f.match(FECHA);
        if (!m) continue;
        sospechosas++;
        const iso = `${m[3]}-${m[2]}-${m[1]}`;
        if (iso > info.hoy) anacronismos.push(`${ruta}: «${f.slice(0, 90)}…» (${iso} > ${info.hoy})`);
      }
    }
    if (sospechosas) conFrases.push(info.fase);
    ok(anacronismos.length === 0,
       `en ${info.fase} (${info.hoy}), ${sospechosas} ${sospechosas === 1 ? 'frase habla' : 'frases hablan'}`
       + ' en pasado de un plazo y ninguna lo sitúa en el futuro'
       + (anacronismos.length ? ':\n      ' + anacronismos.join('\n      ') : ''));

    // «La lista quedó congelada» no cita fecha: se contrasta con la fase.
    await page.goto(URL + '/#/auditoria#contribuciones'); await quieto(page);
    const contribuciones = await page.locator('main').innerText();
    const dice = /quedó congelada/.test(contribuciones);
    // La frase va en la tarjeta sellada, que se retira al publicar resultados:
    // toca con la lista congelada y la tarjeta en pantalla.
    const toca = conListaCongelada(info.fase) && await svc(page, s => !s.resultadosPublicos());
    if (toca) tocaron.push(info.fase);
    ok(dice === toca,
       `en ${info.fase}, Contribuciones ${dice ? 'da' : 'no da'} la lista por congelada, y ${toca ? 'toca decirlo' : 'no toca'}`);
  }
  ok(visitadas.join() === FASES_DEL_CALENDARIO.join(),
     `se visitan las cinco fases, una por momento (${visitadas.join(', ')})`);
  ok(tocaron.length > 0 && conFrases.includes('Votación'),
     `y alguna vez toca dar la lista por congelada (${tocaron.join(', ') || 'nunca'}), y en la Votación hay frases que mirar (las hay en ${conFrases.join(', ') || 'ninguna'})`);
});

// Lo que nace se fecha con el presente de la DEMO (`ahora`): con `Date.now()` y
// el día movido, lo convocado o desplegado nacería en el pasado.
const enLaPrimeraSemana = (hoy, inicio) => { const dias = (Date.parse(inicio) - Date.parse(hoy)) / 86400000; return dias >= 0 && dias <= 7; };
await seccion('Un comicio nace del día de la DEMO, no del reloj real', ir('Anfitrión', 'Registro'), async (page) => {
  const d = await svc(page, (s) => {
    const hoy = s.viajarDias(60);
    // Un domingo futuro para el reloj real y pasado para la DEMO, sesenta
    // jornadas por delante.
    const real = new Date();
    real.setUTCDate(real.getUTCDate() + 7 - real.getUTCDay());
    const pasado = s.convocarComicio('Inicio que la DEMO ya dejó atrás', { fecha: real.toISOString().slice(0, 10), huso: 'UTC', diaDeCierre: 0 });
    const n = 'Comicio convocado con el día movido';
    const convocado = s.convocarComicio(n, s.iniciosConvocables('UTC', 0, 1)[0]);
    const nuevo = s.comiciosDeLaCasa().find(x => x.nombre === n);
    return { hoy, pasado, convocado, ...(nuevo && { fase: s.faseDe(nuevo.id), inicio: s.calendarioDe(nuevo.id).fecha, cierre: s.calendarioDe(nuevo.id).limites[4] }) };
  });
  ok(d.pasado !== 'ok', 'un inicio que el reloj real da por futuro y la DEMO ya dejó atrás no se convoca');
  ok(d.convocado === 'ok' && d.fase === 'Programado',
     `con el día movido sesenta jornadas, el Anfitrión convoca el primer inicio que se le ofrece, y el comicio nace ${d.fase}`);
  ok(enLaPrimeraSemana(d.hoy, d.inicio), `su Registro empieza en la primera semana del día movido (${d.hoy} → ${d.inicio})`);
  // En UTC, la fecha del instante coincide con la local del cierre.
  ok(d.cierre?.slice(0, 10) > d.hoy, `y su votación aún no ha terminado el día en que nace (cierra el ${d.cierre})`);
});
await seccion('Y también el de la casa que despliega el Técnico', ir('Técnico'), async (page) => {
  const d = await svc(page, (s) => {
    const previos = Object.keys(s._comicios());
    const hoy = s.viajarDias(60);
    const creada = s.desplegar('Casa desplegada con el día movido', 'Ana Prueba', s.iniciosConvocables('UTC', 0, 1)[0]);
    const id = Object.keys(s._comicios()).find(x => !previos.includes(x));
    return { hoy, creada, ...(id && { fase: s.faseDe(id), inicio: s.calendarioDe(id).fecha }) };
  });
  ok(d.creada === 'ok' && d.fase === 'Programado',
     `un Técnico despliega una casa con el día movido sesenta jornadas, y su primer comicio nace ${d.fase}`);
  ok(enLaPrimeraSemana(d.hoy, d.inicio), `con su Registro en la primera semana del día movido (${d.hoy} → ${d.inicio})`);
});

await seccion('Los compromisos horarios gobiernan cada frontera exacta', ir('Anfitrión', 'Registro'), async (page) => {
  const calendario = crearCalendario({ fecha: '2026-03-22', huso: 'Europe/Madrid', diaDeCierre: 0 });
  const otro = crearCalendario({ fecha: '2026-05-03', huso: 'Europe/Madrid', diaDeCierre: 0 });
  await page.clock.setFixedTime(new Date(Date.parse(calendario.limites[0]) - 1));
  const otroId = await svc(page, new Function('s', `
    // Uno sin firmas, votos ni cuenta cerrada: esos no bajan de su
    // Publicación, su Votación ni su cierre (\`instanteDe\`), tenga el
    // calendario que tenga.
    const otroId = Object.values(s._comicios()).find(c => c.id !== s.comicioActivo() && !c.cierre
      && !(s.comicio(c.id)?.libro ?? []).length && !(s.comicio(c.id)?.contribuciones ?? []).length).id;
    // Los demás conservan el suyo: todo comicio tiene calendario, y el latido
    // pregunta por la fase de todos cada segundo.
    s.enComicio(s.comicioActivo(), c => ({ ...c, calendario: ${JSON.stringify(calendario)} }));
    s.enComicio(otroId, c => ({ ...c, calendario: ${JSON.stringify(otro)} }));
    // Y las actas de sus casas, de antes de esos calendarios: tampoco se baja
    // de una frontera que ellas dejen atrás.
    for (const id of [s.comicioActivo(), otroId]) {
      s.enCasa(s.casaDelComicio(id), c => ({ ...c, registro: c.registro.map(a => ({ ...a, fechada: 0 })) }));
    }
    return otroId;
  `));
  // El resumen de la fase, el de la visita del Técnico, usa la hora del latido,
  // no la del reloj, para no cambiar a mitad de un pintado (lo comprueba, más
  // abajo, la cuenta atrás de los Inicios). Con el reloj movido a mano, el
  // latido se da en vez de esperarlo.
  const resumen = () => svc(page, s => { s._latido.set(Date.now()); return s.resumenDeLaFase(); });
  // Antes de recorrerlo: concluido, el comicio ya no vuelve a su Programado
  // (`instanteDe`), y el latido lo concluye en cuanto llega la Clasificación.
  ok((await resumen()).includes('12:00, hora de Madrid'),
    'el plazo se anuncia con hora y zona explícitas, la zona con su nombre corriente');
  ok(!(await svc(page, s => s.cabeUnDuelo() || s.cabeUnaFirma())), 'Programado no abre ninguna sala');
  // Las esperas, también antes: al llegar a la Clasificación, el primer latido
  // cierra la cuenta, y desde entonces el instante del comicio no baja del
  // cierre, se pregunte por el que se pregunte.
  const espera = await svc(page, new Function('s', `
    const firma = ${Date.parse(calendario.limites[3])};
    const voto = ${Date.parse(calendario.limites[4])};
    const en = (instante, cabe) => { s._latido.set(instante); return cabe(); };
    const r = { firmaAntes: en(firma - 300001, s.cabeUnaFirma), firmaExacta: en(firma - 300000, s.cabeUnaFirma),
      votoAntes: en(voto - 30001, s.cabeUnDuelo), votoExacto: en(voto - 30000, s.cabeUnDuelo) };
    s._latido.set(Date.now());
    return r;
  `));
  ok(espera.firmaAntes && !espera.firmaExacta && espera.votoAntes && !espera.votoExacto,
    'las dos salas rechazan las esperas que acabarían exactamente en el cierre');
  for (let i = 0; i < calendario.limites.length; i++) {
    const limite = Date.parse(calendario.limites[i]);
    await aLaHora(page, limite - 1);
    ok(await svc(page, s => s.fase()) === FASES[i], `un milisegundo antes sigue ${FASES[i]}`);
    ok((await resumen()).endsWith(', en menos de un minuto'),
      'el resumen de la fase anuncia el último minuto, también antes de abrir el Registro');
    await aLaHora(page, limite);
    ok(await svc(page, s => s.fase()) === FASES[i + 1], `en el límite exacto comienza ${FASES[i + 1]}`);
    ok(!(await resumen()).includes('menos de un minuto'),
      'el resumen descarta la cuenta anterior al cambiar de fase');
    const { votos, caracteres, umbral } = await svc(page, s => s.cifrasComprometidas());
    ok(caracteres === i >= 2 && votos === i >= 3 && umbral === i >= 3, 'y las cifras que fija la fase se comprometen en ese mismo instante');
  }
  ok(await svc(page, new Function('s', `return s.faseDe(${JSON.stringify(otroId)});`)) === 'Programado',
    'el comicio inactivo consulta su propio calendario');
  const publicado = await svc(page, s => {
    s._latido.set(Date.now());
    return { momento: s.momentoDelHito('finVotacion'), dias: Math.floor((s.ahora() - Date.parse(s.calendario().limites[4])) / 86_400_000), visible: s.resultadosPublicos() };
  });
  ok(publicado.momento.startsWith('19/04/2026 a las 12:00') && publicado.dias === 0 && publicado.visible,
    `los documentos y el olvido parten del cierre comprometido: ${publicado.momento}`);
});

// Los campos con que nace un comicio, que comparten el formulario de convocar y
// el de desplegar una casa.
const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const camposDelCalendario = (page) => ({
  zona: page.getByLabel('Zona horaria', { exact: true }),
  dia: page.getByLabel('Día de inicio y cierre', { exact: true }),
  inicio: page.getByLabel('Inicio del Registro', { exact: true }),
  casilla: page.getByRole('checkbox', { name: /Confirmo estas fechas/ })
});
const notaDelCalendario = async (page) => (await page.locator('app-calendario-convocatoria').innerText()).replace(/\s+/g, ' ');
const elegido = (campo) => campo.evaluate(e => e.selectedOptions[0].textContent.trim());
const ofrecidos = (campo) => campo.evaluate(e => [...e.options].map(o => o.value));
// Abre el formulario de convocar, desde la configuración, con el nombre escrito.
const prepararConvocatoria = async (page, nombre) => {
  await page.getByRole('button', { name: /^Preparar una convocatoria$/ }).click(); await quieto(page);
  const campo = page.getByLabel('Nombre del nuevo comicio');
  await campo.fill(nombre);
  return { nombre: campo, convocar: page.getByRole('button', { name: 'Convocar', exact: true }), ...camposDelCalendario(page) };
};

await seccion('La convocatoria confirma zona y fija cuatro semanas', ir('Anfitrión', 'Registro'), async (page) => {
  // Un jueves: el domingo siguiente deja más de dos días de antelación, y es el
  // que se propone (`inicioPropuesto`).
  await aLaHora(page, '2030-02-28T12:00:00Z');
  await page.goto(URL + '/#/espacio'); await quieto(page);
  const { nombre, zona, dia, inicio, casilla, convocar } = await prepararConvocatoria(page, 'Cuatro semanas confirmadas');
  // El formulario propone la zona y el día del calendario sembrado; aquí se pide
  // el domingo, el de fábrica.
  const propio = await svc(page, (s) => s.preferenciasDeCalendario());
  ok(propio?.huso === 'Europe/Madrid' && await zona.inputValue() === propio.huso && await elegido(dia) === DIAS[propio.diaDeCierre],
    `el formulario propone la zona y el día del calendario de la casa: ${propio?.huso}, ${DIAS[propio?.diaDeCierre]}`);
  await dia.selectOption({ label: 'Domingo' });
  await zona.fill('Europe/Madrid'); await quieto(page);
  const ofrecidas = await ofrecidos(inicio);
  ok(ofrecidas.length === 12 && ofrecidas[0] === '2030-03-03'
    && ofrecidas.every(f => new Date(f + 'T12:00:00Z').getUTCDay() === 0),
    'el inicio se elige entre doce domingos, desde el primero que cabe: ' + ofrecidas.slice(0, 3).join(', '));
  ok(await inicio.inputValue() === '2030-03-03', 'y la propuesta empieza por el primero');
  ok(await elegido(inicio) === 'domingo, 03/03/2030',
     'con el día de la semana entero y la fecha como la escribe la aplicación, sin abreviar el mes');
  ok(await apagado(convocar), 'la zona propuesta necesita confirmación explícita');
  ok((await page.getByRole('list', { name: 'Calendario previsto' }).innerText()).includes('31/03/2030'),
    'la revisión muestra las cuatro semanas completas');
  // Lo que se confirma se ve como se verá: la revisión es la lista del
  // calendario de la Configuración, más arriba, con las cinco fases por venir.
  const dibujo = await page.evaluate(() => {
    const prevista = document.querySelector('ol[aria-label="Calendario previsto"]');
    const comprometido = document.querySelector('ol[aria-label="Calendario comprometido"]');
    const fases = [...(prevista?.children ?? [])];
    // La forma, no el estado: el peso del nombre y la marca dicen si la fase
    // está hecha, corre o está por venir.
    const forma = (ol) => {
      const hito = ol.querySelector('[data-hito]');
      return [ol.className, getComputedStyle(ol).gridTemplateColumns.split(' ').length,
        ...[hito, hito?.nextElementSibling].map((e) => e && `${getComputedStyle(e).fontFamily} ${getComputedStyle(e).fontSize}`)];
    };
    return { fases: fases.length, porVenir: fases.filter((li) => li.querySelector('.sr-only')?.textContent.trim() === ', por venir').length,
      textos: fases.map((li) => [li.querySelector('[data-hito]'), li.querySelector('[data-hito] + span')]
        .map((e) => e?.textContent.trim().replace(/\s+/g, ' ')).join(' ')),
      formas: prevista && comprometido ? [forma(prevista), forma(comprometido)].map((f) => JSON.stringify(f)) : [] };
  });
  ok(dibujo.fases === 5 && dibujo.porVenir === 5 && dibujo.formas.length === 2 && dibujo.formas[0] === dibujo.formas[1]
    && dibujo.textos[0] === 'Registro del 03/03/2030 al 10/03/2030' && dibujo.textos[4] === 'Clasificación desde el 31/03/2030',
    `y la dibuja como el calendario de la Configuración, con las cinco fases por venir (${dibujo.porVenir}): ${dibujo.textos.join(' · ')}` +
    (dibujo.formas[0] === dibujo.formas[1] ? '' : `; la forma: ${dibujo.formas.join(', y la de la Configuración: ')}`));
  ok(/semana de Votación: esa semana dura 167 horas/.test(await page.locator('app-calendario-convocatoria').innerText()),
    'y dice qué semana acorta el cambio de hora');
  // La hora de las fronteras se dice una vez, en la casilla que la confirma, y
  // no se repite debajo de la lista.
  const veces = ((await page.locator('app-calendario-convocatoria').innerText()).match(/12:00, hora de Madrid/g) ?? []).length;
  ok(veces === 1, `y la hora de las fronteras se dice una vez, en la casilla que la confirma${veces === 1 ? '' : ` (${veces} veces)`}`);
  // Confirmar y editar en el mismo turno del navegador, sin depender de llegar
  // antes del siguiente pintado.
  await page.evaluate(() => {
    document.querySelector('app-calendario-convocatoria input[type=checkbox]').click();
    const zona = document.querySelector('#convocatoria-huso');
    zona.value = 'UTC';
    zona.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await quieto(page);
  const confirmacion = await comp(page, (c) => {
    return { confirmado: c.confirmado(),
      marcada: document.querySelector('app-calendario-convocatoria input[type=checkbox]').checked };
  }, 'app-calendario-convocatoria');
  ok(confirmacion.confirmado === null && !confirmacion.marcada,
    'cambiar la zona en el mismo turno retira modelo y casilla: ' + JSON.stringify(confirmacion));
  await confirmarCalendario(page, { huso: 'Europe/Madrid' });
  await convocar.click(); await quieto(page);
  const creado = await svc(page, s => {
    const c = Object.values(s._comicios()).find(c => c.nombre === 'Cuatro semanas confirmadas');
    return c ? { id: c.id, fase: s.faseDe(c.id), calendario: s.calendarioDe(c.id), config: c.config,
      actas: s.actasDe(c.id).map(a => [a.accion, a.materia]) } : null;
  });
  ok(creado?.fase === 'Programado' && creado.calendario.huso === 'Europe/Madrid',
    'se crea un comicio programado con la zona confirmada');
  ok(creado?.calendario.limites[4] === '2030-03-31T10:00:00.000Z',
    'la última frontera conserva el mediodía tras el cambio de hora');
  ok(creado && !['finRegistro', 'inicioPublicacion', 'finPublicacion', 'finVotacion'].some(h => h in creado.config),
    'y la configuración con que nace no copia ninguna fecha: son del calendario');
  const acta = creado?.actas.find(([a]) => a.startsWith('Fija el calendario'));
  ok(acta && acta[0].includes('Europe/Madrid') && acta[0].includes('en UTC 2030-03-31T10:00:00.000Z') && acta[1] === 'Comicio',
    'y su acta dice zona e instante de cierre, con la materia del comicio: ' + (acta ? acta.join(' → ') : 'ninguna'));
  ok(/Has convocado «[^»]+»\. Su Registro se abrirá el 03\/03\/2030 a las 12:00, hora de Madrid/.test(await page.locator('main').innerText()),
    'la pantalla anuncia cuándo se abre su Registro, con su hora y su zona, por su nombre corriente');
  ok(await nombre.count() === 0, 'y el formulario se pliega: la siguiente convocatoria empieza de nuevo');
  // Lo siguiente del convocado es declarar su ámbito, y el aviso lleva a él:
  // convocar no cambia de comicio; pulsarlo, sí, y la misma pantalla enseña
  // su configuración, rehecha, con el foco en su ámbito.
  const deAntes = await svc(page, s => ({ activo: s.comicioActivo(), nombre: s.nombreDelComicio() }));
  const entrar = page.locator('[data-entrar-en-el-convocado]');
  ok(!!creado && deAntes.activo !== creado.id && await entrar.isVisible()
    && (await entrar.textContent()).trim() === 'Entrar en él y declarar su ámbito',
    `convocar no cambia de comicio (sigue en «${deAntes.nombre}»), y el aviso ofrece entrar en el nuevo para declarar su ámbito`);
  await entrar.click(); await quieto(page);
  const dentro = await svc(page, s => ({ activo: s.comicioActivo(), fase: s.fase() }));
  const foco = await page.evaluate(() => document.activeElement?.closest('#ambito') ? document.activeElement.textContent.trim() : document.activeElement?.tagName);
  ok(dentro.activo === creado?.id && dentro.fase === 'Programado'
    && await page.getByLabel('Nombre del comicio', { exact: true }).inputValue() === 'Cuatro semanas confirmadas'
    && foco === 'Ámbito' && await page.getByText('Cambios sin guardar.').count() === 0
    && await entrar.count() === 0,
    `y al pulsarlo la sesión entra en él, la pantalla enseña su configuración, sin cambios a medias, y el foco va a su ámbito («${foco}»)`);
  const banda = (await page.locator('app-dia-demo').innerText()).replace(/\s+/g, ' ');
  ok(await faseEnLaBanda(page) === '' && /comicio Programado/.test(banda),
    `  y la banda del día dice «comicio Programado», que no es una fase: «${banda}»`);
  await page.getByRole('button', { name: /^Preparar una convocatoria$/ }).click(); await quieto(page);
  ok(await nombre.inputValue() === '' && !(await casilla.isChecked()), 'sin nombre y sin nada confirmado');
  const rechazados = await svc(page, s => {
    const antes = JSON.stringify(s.estadoEntero());
    const resultados = [
      s.convocarComicio('Fecha pasada', { fecha: '2020-03-01', huso: 'UTC', diaDeCierre: 0 }) === 'ok',
      s.convocarComicio('Zona inválida', { fecha: '2030-03-03', huso: 'Zona/Inventada', diaDeCierre: 0 }) === 'ok',
      s.convocarComicio('Día incorrecto', { fecha: '2030-03-03', huso: 'UTC', diaDeCierre: 1 }) === 'ok',
      s.convocarComicio('Sin calendario') === 'ok'
    ];
    return resultados.every(r => !r) && JSON.stringify(s.estadoEntero()) === antes;
  });
  ok(rechazados, 'el servicio rechaza convocatorias inválidas o sin calendario antes de tocar el estado');
  const motivos = await svc(page, s => {
    const inicio = { fecha: '2030-03-03', huso: 'UTC', diaDeCierre: 0 };
    return [
      s.motivosSinConvocar('Fecha pasada', { ...inicio, fecha: '2020-03-01' })[0],
      s.motivosSinConvocar('Sin calendario', null)[0],
      s.motivosSinConvocar('cuatro semanas CONFIRMADAS', inicio)[0],
      s.motivosSinConvocar('Uno nuevo', inicio)[0]
    ];
  });
  ok(motivos.join() === 'sin-calendario,sin-calendario,nombre-repetido,',
    `y dice por qué, con la misma regla y sin tocar nada: ${motivos.map(m => m ?? 'ninguno').join(', ')}`);
  await page.reload(); await quieto(page);
  ok(JSON.stringify(await svcCon(page, (s, id) => s.comicio(id)?.calendario, creado?.id)) === JSON.stringify(creado?.calendario ?? 'ninguno'),
    'el calendario convocado sobrevive exactamente a la recarga');
  await sinCuota(page);
  const sinGuardar = await svc(page, s => {
    const antes = JSON.stringify(s.estadoEntero());
    const exito = s.convocarComicio('No guardado', { fecha: '2030-03-03', huso: 'Europe/Madrid', diaDeCierre: 0 }) === 'ok';
    return !exito && JSON.stringify(s.estadoEntero()) === antes;
  });
  ok(sinGuardar, 'si no se guarda, se deshacen comicio, calendario y actas');
  // La pantalla no lo atribuye a las fechas: sin motivo del servicio, falló
  // guardar.
  await prepararConvocatoria(page, 'No guardado en pantalla');
  await casilla.check(); await quieto(page);
  await convocar.click(); await quieto(page);
  ok(/No se ha podido convocar el comicio: este navegador no deja guardar/.test(await page.locator('main').innerText())
    && await nombre.inputValue() === 'No guardado en pantalla',
    'y la pantalla dice que lo que falló fue guardar, sin borrar lo escrito');
  await conCuota(page);
  await svc(page, s => s.guardarYa());
});

await seccion('El despliegue confirma el primer calendario y guarda la casa entera', ir('Técnico', null), async (page) => {
  // Un jueves, como arriba: el domingo y el lunes siguientes dejan antelación.
  await aLaHora(page, '2030-02-28T12:00:00Z');
  await page.goto(URL + '/#/espacios'); await quieto(page);
  await page.locator('#nombre-de-la-organizacion').fill('Casa con calendario confirmado');
  await page.locator('#anfitrion-de-la-casa').fill('Ana Calendario');
  const { zona, dia, inicio, casilla } = camposDelCalendario(page);
  await zona.fill('Europe/Madrid'); await quieto(page);
  const crear = page.getByRole('button', { name: 'Desplegar la casa', exact: true });
  ok(await apagado(crear), 'el despliegue no acepta una zona sin confirmar');
  ok((await page.getByRole('list', { name: 'Calendario previsto' }).innerText()).includes('31/03/2030'),
    'el Técnico revisa también el cierre de la cuarta semana');
  await casilla.check();
  await dia.selectOption({ label: 'Lunes' }); await quieto(page);
  ok(await apagado(crear) && !(await casilla.isChecked()) && await inicio.inputValue() === '2030-03-04',
    'otro día propone su primer inicio (el lunes 4) y retira la confirmación');
  await dia.selectOption({ label: 'Domingo' }); await quieto(page);
  ok(!(await casilla.isChecked()) && await inicio.inputValue() === '2030-03-03',
    'volver al día original vuelve a su propuesta y exige confirmar de nuevo');
  await casilla.check();
  await crear.click(); await quieto(page);
  const creada = await svc(page, s => {
    const org = Object.values(s._casas()).find(o => o.nombre === 'Casa con calendario confirmado');
    const comicio = org && s.comiciosDelServicio().find(c => c.casa === org.id);
    return comicio ? { id: comicio.id, casa: org.id, clave: org.claveDeAlta, fase: s.faseDe(comicio.id),
      calendario: s.calendarioDe(comicio.id), config: s.comicio(comicio.id).config,
      cuenta: s.cuentasDe(org.id)['Ana Calendario'],
      actas: s.actasDe(comicio.id).map(a => a.accion) } : null;
  });
  ok(creada?.fase === 'Programado' && creada.calendario.huso === 'Europe/Madrid',
    'la organización nace con su primer comicio programado');
  ok(creada?.calendario.limites[4] === '2030-03-31T10:00:00.000Z'
    && !['finRegistro', 'inicioPublicacion', 'finPublicacion', 'finVotacion'].some(h => h in creada.config),
    'su calendario mantiene las 12:00 al cambiar la hora, y su configuración no copia las fechas');
  ok(creada?.cuenta.estado === 'CODIGO_EMITIDO' && creada.actas.some(a => a.startsWith('Fija el calendario') && a.includes('Europe/Madrid')),
    'conserva la activación del Anfitrión y deja constancia del compromiso');
  const invalidos = await svc(page, s => {
    const antes = JSON.stringify(s.estadoEntero());
    const inicio = { fecha: '2030-03-03', huso: 'Europe/Madrid', diaDeCierre: 0 };
    const resultados = [
      s.desplegar('Pasado', 'Ana', { ...inicio, fecha: '2020-03-01' }) === 'ok',
      s.desplegar('Zona inválida', 'Ana', { ...inicio, huso: 'Zona/Inventada' }) === 'ok',
      s.desplegar('Día incorrecto', 'Ana', { ...inicio, diaDeCierre: 1 }) === 'ok',
      s.desplegar('Sin calendario', 'Ana') === 'ok',
      s.desplegar('Casa con calendario confirmado', 'Otra persona', inicio) === 'ok'
    ];
    return resultados.every(r => !r) && JSON.stringify(s.estadoEntero()) === antes;
  });
  ok(invalidos, 'no crea casas parciales ante calendario inválido o ausente, ni con nombre repetido');
  const porQue = await svc(page, s => {
    const inicio = { fecha: '2030-03-03', huso: 'Europe/Madrid', diaDeCierre: 0 };
    return [
      s.motivosSinDesplegar('Pasado', 'Ana', { ...inicio, fecha: '2020-03-01' })[0],
      s.motivosSinDesplegar('casa con calendario CONFIRMADO', 'Otra persona', inicio)[0],
      s.motivosSinDesplegar('Casa nueva', 'Ana', inicio)[0]
    ];
  });
  ok(porQue.join() === 'sin-calendario,nombre-repetido,',
    `y dice por qué, sin tocar nada: ${porQue.map(m => m ?? 'ninguno').join(', ')}`);
  await page.reload(); await quieto(page);
  ok(!!creada && await svcCon(page, (s, { id, casa, clave, calendario }) => {
    const tras = s.calendarioDe(id);
    return JSON.stringify(tras) === JSON.stringify(calendario) && Object.isFrozen(tras) && Object.isFrozen(tras.limites)
      && Object.values(s._casas()).find(o => o.id === casa)?.claveDeAlta === clave;
  }, creada), 'la casa y el calendario inmutable sobreviven a la recarga');
  await sinCuota(page);
  const fallo = await svc(page, s => {
    const antes = JSON.stringify(s.estadoEntero());
    const exito = s.desplegar('Casa sin guardar', 'Ana',
      { fecha: '2030-03-03', huso: 'Europe/Madrid', diaDeCierre: 0 }) === 'ok';
    return !exito && JSON.stringify(s.estadoEntero()) === antes;
  });
  ok(fallo, 'si falla el guardado, revierte organización, clave, cuenta, comicio, calendario y actas');
  await page.locator('#nombre-de-la-organizacion').fill('Casa que no se guarda');
  await page.locator('#anfitrion-de-la-casa').fill('Ana Calendario');
  await quieto(page);
  await casilla.check(); await quieto(page);
  await crear.click(); await quieto(page);
  ok(/No se ha podido desplegar la casa: este navegador no deja guardar/.test(await page.locator('main').innerText())
    && await page.locator('#nombre-de-la-organizacion').inputValue() === 'Casa que no se guarda',
    'y la pantalla dice que lo que falló fue guardar, sin borrar lo escrito');
  // El foco sigue en «Desplegar la casa»: el rechazo se anuncia, también si
  // se repite con el mismo motivo.
  const alerta = page.locator('[data-error-despliegue]');
  ok(await alerta.getAttribute('role') === 'alert', 'el rechazo se anuncia: el aviso es una alerta');
  const primera = await alerta.elementHandle();
  await crear.click(); await quieto(page);
  ok(await primera.evaluate((e) => !e.isConnected) && await alerta.count() === 1,
    'y otro rechazo con el mismo motivo rehace la alerta, para que vuelva a oírse');
  await conCuota(page);
  await svc(page, s => s.guardarYa());
});

await seccion('Fijar fechas no adelanta el cierre de la ratio de votos', ir('Anfitrión', 'Registro'), async (page) => {
  await page.clock.setFixedTime(new Date('2030-03-01T12:00:00Z'));
  const calendario = await svc(page, s => {
    if (s.convocarComicio('Ratio antes de votar', { fecha: '2030-03-03', huso: 'Europe/Madrid', diaDeCierre: 0 }) !== 'ok') return null;
    const c = s.comiciosDeLaCasa().find(c => c.nombre === 'Ratio antes de votar');
    if (!c || !s.entrarEnComicio(c.id)) return null;
    return s.calendarioDe(c.id);
  });
  ok(!!calendario, 'se prepara un comicio real con calendario confirmado');
  if (calendario) {
    const antesDeVotar = [Date.parse(calendario.limites[0]) - 1,
      ...calendario.limites.slice(0, 3).map(Date.parse), Date.parse(calendario.limites[3]) - 1];
    let ultimaRatio;
    for (const [i, instante] of antesDeVotar.entries()) {
      await page.clock.setFixedTime(new Date(instante));
      await page.goto(URL + '/#/espacio'); await page.reload(); await quieto(page);
      const fase = await svc(page, s => s.fase());
      const ratio = page.getByLabel('Ratio de votos por participante', { exact: true });
      ok(!(await apagado(ratio)), `${fase}: la ratio sigue editable antes del cierre de publicación`);
      const campos = await page.locator('main input[type=date]').count();
      const tramos = page.getByRole('list', { name: 'Calendario comprometido' });
      const enCurso = await tramos.locator('[aria-current=step]').allInnerTexts();
      ok(campos === 0 && await tramos.isVisible()
        && (fase === 'Programado' ? enCurso.length === 0
          : enCurso.length === 1 && enCurso[0].toLowerCase().includes(fase.toLowerCase())),
        `${fase}: las fechas se enseñan como tramos, sin campos que editar, y se señala el que corre (${enCurso.join(' | ') || 'ninguno'})`);
      ultimaRatio = 21 + i;
      await ratio.fill(String(ultimaRatio));
      await page.getByRole('button', { name: 'Guardar este comicio', exact: true }).click();
      await quieto(page);
      ok(await svc(page, s => s.config().votosPorParticipante) === ultimaRatio,
        `  y guardar conserva la elegida (${ultimaRatio})`);
    }
    for (const instante of calendario.limites.slice(3).map(Date.parse)) {
      await page.clock.setFixedTime(new Date(instante));
      await page.reload(); await quieto(page);
      ok(await apagado(page.getByLabel('Ratio de votos por participante', { exact: true })),
        'desde el instante de votación, la pantalla bloquea la ratio');
      const retenida = await svc(page, s => {
        const antes = s.config().votosPorParticipante;
        s.configurarComicio({ votosPorParticipante: antes + 1 });
        return s.config().votosPorParticipante;
      });
      ok(retenida === ultimaRatio, 'el servicio tampoco deja cambiar la ratio comprometida');
    }
  }
});

await seccion('La siguiente convocatoria recuerda solo las preferencias de su casa', ir('Anfitrión', 'Registro'), async (page) => {
  await page.clock.setFixedTime(new Date('2030-03-01T12:00:00Z'));
  const preparado = await svc(page, s => {
    // La casa sembrada ya confirmó un calendario: el de su comicio en Registro.
    const sembrado = s.calendarioDe(s.comicioActivo());
    const propia = s.preferenciasDeCalendario();
    const sinHistoria = propia?.huso === sembrado.huso && propia?.diaDeCierre === sembrado.diaDeCierre;
    const primera = s.convocarComicio('Domingos confirmados', { fecha: '2030-03-03', huso: 'Europe/Madrid', diaDeCierre: 0 }) === 'ok';
    const segunda = s.convocarComicio('Lunes confirmados', { fecha: '2030-03-04', huso: 'Pacific/Auckland', diaDeCierre: 1 }) === 'ok';
    const preferencia = s.preferenciasDeCalendario();
    const otraCasa = Object.values(s._casas()).find(o => o.id !== s.casaActiva()).id;
    const deLaOtra = s.comiciosDe(otraCasa).map(c => s.calendarioDe(c.id)).find(Boolean);
    const suya = s.preferenciasDeCalendario(otraCasa);
    const otraSinHistoria = suya?.huso === deLaOtra.huso && suya?.diaDeCierre === deLaOtra.diaDeCierre;
    const copia = s.preferenciasDeCalendario();
    copia.huso = 'UTC'; copia.diaDeCierre = 6;
    const noMutada = s.preferenciasDeCalendario();
    const sinCalendario = s.convocarComicio('Convocatoria sin calendario') === 'ok';
    return { sinHistoria, primera, segunda, preferencia, otraSinHistoria, noMutada, sinCalendario,
      trasAntiguo: s.preferenciasDeCalendario(), calendarios: JSON.stringify(Object.values(s._comicios()).map(c => [c.id, c.calendario])) };
  });
  ok(preparado.sinHistoria, 'antes de convocar, la casa propone el calendario que ya confirmó, el de su comicio sembrado');
  ok(preparado.primera && preparado.segunda && preparado.preferencia.huso === 'Pacific/Auckland'
    && preparado.preferencia.diaDeCierre === 1, 'gana la última convocatoria, incluso si las dos nacieron en el mismo instante');
  ok(preparado.otraSinHistoria, 'otra organización no hereda la zona de esta casa: sigue proponiendo la suya');
  ok(preparado.noMutada.huso === 'Pacific/Auckland' && preparado.noMutada.diaDeCierre === 1,
    'modificar la propuesta devuelta no toca ningún calendario');
  ok(preparado.sinCalendario === false && JSON.stringify(preparado.trasAntiguo) === JSON.stringify(preparado.preferencia),
    'una convocatoria sin calendario no se admite, y tampoco borra la última preferencia confirmada');
  await page.goto(URL + '/#/espacio'); await page.reload(); await quieto(page);
  const { zona, dia, inicio, casilla, convocar } = await prepararConvocatoria(page, 'Preferencia revisada');
  ok(await zona.inputValue() === 'Pacific/Auckland' && await elegido(dia) === 'Lunes',
    'el formulario propone la zona de la casa y su día semanal también tras recargar');
  ok((await ofrecidos(inicio)).slice(0, 2).join(' ') === '2030-03-04 2030-03-11', 'y le ofrece los lunes que caben en Auckland');
  await inicio.selectOption('2030-03-11'); await quieto(page);
  ok(await apagado(convocar) && !(await casilla.isChecked()),
    'recordar las preferencias no confirma automáticamente la convocatoria siguiente');
  ok(await svc(page, (s) => JSON.stringify(Object.values(s._comicios()).map(c => [c.id, c.calendario]))) === preparado.calendarios,
    'proponer el calendario siguiente conserva todos los compromisos anteriores');
});

console.log('\n— Una propuesta vencida no se puede confirmar ni enviar —');
for (const despliegue of [false, true]) {
  const page = await ir(despliegue ? 'Técnico' : 'Anfitrión', despliegue ? null : 'Registro');
  await page.clock.setFixedTime(new Date('2030-03-03T10:59:00Z'));
  await page.goto(URL + (despliegue ? '/#/espacios' : '/#/espacio')); await quieto(page);
  // Lo que se pinta va con el latido, que alcanza al reloj movido en su
  // siguiente segundo: hasta entonces, el inicio de 2030 caería más allá de los
  // que se convocan desde hoy.
  await hastaQueElServicio(page, (s, t) => s._latido() >= t, Date.parse('2030-03-03T10:59:00Z'));
  const { zona, dia, inicio: fecha, casilla } = camposDelCalendario(page);
  if (despliegue) {
    await page.locator('#nombre-de-la-organizacion').fill('Casa con inicio futuro');
    await page.locator('#anfitrion-de-la-casa').fill('Ana Futuro');
  } else {
    await prepararConvocatoria(page, 'Convocatoria con inicio futuro');
    // La casa propone el día del calendario sembrado; aquí se pide el domingo.
    await dia.selectOption({ label: 'Domingo' });
  }
  const boton = page.getByRole('button', { name: despliegue ? 'Desplegar la casa' : 'Convocar', exact: true });
  await zona.fill('Europe/Madrid'); await quieto(page);
  const ofrecidas = await ofrecidos(fecha);
  ok(ofrecidas[0] === '2030-03-03' && ofrecidas.every(f => f >= '2030-03-03'),
    'no se ofrece ningún inicio pasado, y hoy aún cabe cuando faltan sesenta segundos para las 12:00 de la zona elegida');
  // Pero no se propone: el Registro se abriría en un minuto, y no se prorroga.
  const nota = page.locator('app-calendario-convocatoria [data-poca-antelacion]');
  ok(await fecha.inputValue() === '2030-03-10' && await nota.count() === 0,
    'y se propone el domingo siguiente, el primero con dos días de antelación, sin nota que lo matice');
  await fecha.selectOption('2030-03-03');
  await casilla.check();
  await quieto(page);
  ok(!(await apagado(boton)), 'confirmado, se puede enviar');
  const enlazada = await fecha.evaluate((s) => (s.getAttribute('aria-describedby') ?? '').split(' ')
    .some(id => document.getElementById(id)?.hasAttribute('data-poca-antelacion')));
  ok(/en menos de 48 horas/.test(await nota.innerText()) && enlazada,
    'elegido el de hoy, la nota bajo el campo dice que el Registro se abrirá en menos de 48 horas, y es su descripción');
  const region = page.locator('app-calendario-convocatoria [data-inicio-vencido]');
  ok(await region.count() === 1 && await region.getAttribute('role') === 'status' && (await region.textContent()).trim() === '',
    'la región que dirá el vencimiento ya está puesta, vacía: una que nace con su texto no suele anunciarse');
  await page.clock.setFixedTime(new Date('2030-03-03T11:00:00Z'));
  await page.waitForFunction(() =>
    [...document.querySelectorAll('app-calendario-convocatoria [role=status]')].some(p => p.textContent.includes('ya han llegado')),
    null, { timeout: 5000 });
  await quieto(page);
  ok(await apagado(boton) && !(await casilla.isChecked()),
    'la propuesta confirmada vence en el instante exacto sin editar ni recargar');
  ok(await fecha.inputValue() === '2030-03-10', 'y se propone el domingo siguiente');
  // Su descripción, en el orden en que se lee: la nota de la propuesta y el
  // vencimiento.
  const descripcion = ((await fecha.getAttribute('aria-describedby')) ?? '').split(' ');
  const vencimiento = descripcion.length === 2 && descripcion[0].endsWith('-ayuda') ? await page.locator('#' + descripcion[1]).innerText() : '';
  ok(vencimiento.includes('ya han llegado') && vencimiento.includes('hora de Madrid'),
    'el campo explica el vencimiento en la zona del comicio, tras la nota de la propuesta');
  const antes = await svc(page, s => JSON.stringify(s.estadoEntero()));
  await page.evaluate(despliegue => {
    const c = window.ng.getComponent(document.querySelector(despliegue ? 'app-espacios' : 'app-configuracion'));
    if (despliegue) c.crear(); else c.convocar();
  }, despliegue);
  ok(await svc(page, s => JSON.stringify(s.estadoEntero())) === antes,
    'invocar directamente el envío vencido tampoco cambia la sesión');
  await casilla.check();
  await quieto(page);
  ok(!(await apagado(boton)), 'la propuesta siguiente vuelve a poder enviarse tras confirmarla');
  await page.close();
}

// La cuenta atrás no cambia a mitad de un pintado: Angular pinta dos veces en
// desarrollo y, si difieren, falla con NG0100. Se provoca: el reloj salta una
// hora sin latido y la cuenta no cambia hasta que late.
await seccion('La cuenta atrás de los Inicios se escribe una vez por latido', ir('Anfitrión', 'Votación'), async (page) => {
  // La de la visita del Técnico (`resumenDeLaFase`) y el plazo de «Ahora»
  // (`plazoDelHito`), que leen el mismo latido.
  const d = await svc(page, (s) => {
    const real = Date.now;
    const leer = () => ({ info: s.resumenDeLaFase(), plazo: s.plazoDelHito('finVotacion') });
    const antes = leer();
    Date.now = () => real() + 3_600_000;
    try {
      const mismoLatido = leer();
      s._latido.set(Date.now());
      return { antes, mismoLatido, siguiente: leer() };
    } finally {
      Date.now = real;
      s._latido.set(Date.now());
    }
  });
  ok(/, (?:dentro de|en menos de) [^,]+$/.test(d.antes.info) && /, (?:dentro de|en menos de) [^,]+$/.test(d.antes.plazo),
     `el Inicio cuenta lo que falta, tras el cierre («${d.antes.info}»; «${d.antes.plazo}»)`);
  ok(d.mismoLatido.info === d.antes.info && d.mismoLatido.plazo === d.antes.plazo,
     `con el reloj una hora por delante y sin latido, dice lo mismo («${d.mismoLatido.plazo}»)`);
  ok(d.siguiente.info !== d.antes.info && d.siguiente.plazo !== d.antes.plazo,
     `y con el latido siguiente, lo nuevo («${d.siguiente.plazo}»): no está congelada, está al compás`);
});

await seccion('Comprometida la ratio y sin contribuciones, la pista no promete votos', ir('Anfitrión', 'Registro'), async (page) => {
  // «Para 20 votos harán falta 8 contribuciones» es una pista para antes de la
  // Votación. Con la ratio comprometida y el techo en cero, la sala dice que
  // no se vota; y concluido, que no se votó.
  const d = await svc(page, (s) => {
    const convocado = s.convocarComicio('Sondeo sin contribuciones', s.iniciosConvocables('UTC', 0, 1)[0]) === 'ok';
    const id = s.comiciosDe(s.casaActiva()).find(c => c.nombre === 'Sondeo sin contribuciones')?.id;
    const entra = !!id && s.entrarEnComicio(id);
    for (let i = 0; i < 6 && s.fase() !== 'Votación'; i++) s.viajarDias(Math.max(1, s.diasDeFase()));
    return { convocado, entra, fase: s.fase(), vivas: s.contribucionesVivas() };
  });
  const pista = async () => {
    await page.goto(URL + '/#/espacio'); await quieto(page);
    const p = page.locator('[data-sin-votacion]');
    return { dice: await p.count() ? (await p.innerText()).trim() : '', main: await page.locator('main').innerText() };
  };
  const enVotacion = await pista();
  ok(d.convocado && d.entra && d.fase === 'Votación' && d.vivas === 0
     && enVotacion.dice === 'Este comicio no llega a votarse: no tiene ninguna contribución vigente, y hacen falta tres, porque cada cual compara dos que no son la suya.'
     && !/harán falta \d+ contribuciones/.test(enVotacion.main),
     `en la Votación, sin contribuciones, dice que no se vota, como el Inicio: «${enVotacion.dice}»`);
  await svc(page, (s) => s.viajarDias(s.diasDeFase()));
  const concluido = await pista();
  ok(concluido.dice === 'Este comicio no llegó a votarse: sin ninguna contribución vigente, el techo de votos quedó en cero.'
     && !/harán falta \d+ contribuciones/.test(concluido.main),
     `y concluido, en pasado: «${concluido.dice}»`);
});

await seccion('La fecha de inicio cabe en su desplegable a 320 px',
  ir('Técnico', null, '/#/espacios', { viewport: { width: 320, height: 800 } }), async (page) => {
  // Entera, la fecha se cortaría en el año: «domingo, 4 de octubre de 202».
  const medida = await page.getByLabel('Inicio del Registro', { exact: true }).evaluate(s => {
    const c = document.createElement('canvas').getContext('2d');
    const st = getComputedStyle(s);
    c.font = st.font;
    // El texto más largo de la lista, no solo el elegido. La flecha va en el
    // relleno de la derecha (`lista`, en la hoja).
    const ancho = Math.max(...[...s.options].map(o => c.measureText(o.text).width));
    return { cabe: ancho + parseFloat(st.paddingLeft) + parseFloat(st.paddingRight) <= s.clientWidth, ancho: Math.ceil(ancho), campo: s.clientWidth };
  });
  ok(medida.cabe, `la fecha más larga (${medida.ancho} px) cabe en el campo (${medida.campo} px)`);
});

// La convocatoria propone la zona y el día de la última de la casa, y no los
// vuelve a proponer porque se guarde otra cosa de la pantalla: lo que se
// escogió se queda.
await seccion('Guardar el comicio no deshace la convocatoria a medias', ir('Anfitrión', 'Registro', '/#/espacio'), async (page) => {
  // el Club Alpino
  const { nombre, zona, dia } = await prepararConvocatoria(page, 'Salidas de primavera');
  // Un día que no es el que propone la casa, que cambia con el día en que se
  // abre la DEMO (`calendarioSembrado`): con el miércoles a secas, uno de cada
  // siete días la prueba no probaría nada y fallaría.
  const propio = await svc(page, (s) => s.preferenciasDeCalendario());
  const otroDia = DIAS[((propio?.diaDeCierre ?? 0) + 3) % 7];
  await dia.selectOption({ label: otroDia });
  await zona.fill('Atlantic/Canary'); await quieto(page);
  await page.locator('#nombre-del-comicio').fill('Programa de salidas y travesías');
  await page.getByRole('button', { name: 'Guardar este comicio' }).click(); await asentado(page, 800);
  const guardado = await svc(page, (s) => s.nombreDelComicio());
  const queda = { zona: await zona.inputValue(), dia: await elegido(dia), nombre: await nombre.inputValue() };
  ok(guardado === 'Programa de salidas y travesías' && !!propio && propio.huso !== 'Atlantic/Canary'
     && queda.zona === 'Atlantic/Canary' && queda.dia === otroDia && queda.nombre === 'Salidas de primavera',
     `guardado el comicio con otro nombre, la convocatoria sigue con lo escogido: ${queda.dia}, ${queda.zona} (la casa propone ${DIAS[propio?.diaDeCierre]}, ${propio?.huso})`);
});

// Mientras se escribe, la zona aún no está mal: falta. Vacía, también falta; y
// solo una que no existe va en rojo, con su campo no válido.
await seccion('La zona a medio escribir solo falta; borrada, falta; inexistente, está mal',
  ir('Anfitrión', 'Registro', '/#/espacio'), async (page) => {
  const { zona } = await prepararConvocatoria(page, 'Zona letra a letra');
  const linea = page.locator('#por-convocar');
  const error = page.locator('#convocatoria-zona-desconocida');
  const lee = async () => ({
    frase: (await linea.count()) ? (await linea.innerText()).replace(/\s+/g, ' ').trim() : '',
    grave: (await linea.count()) ? await linea.getAttribute('data-grave') !== null : null,
    error: (await error.count()) ? (await error.innerText()).replace(/\s+/g, ' ').trim() : null,
    invalida: await zona.getAttribute('aria-invalid')
  });
  await zona.fill(''); await quieto(page);
  const vacia = await lee();
  ok(vacia.frase === 'Para convocar, falta la zona horaria.' && vacia.grave === false && vacia.invalida === null
     && vacia.error === 'Escribe o elige la zona horaria del comicio, como Europe/Madrid.',
     `borrada, la zona falta, sin rojo: «${vacia.frase}» · «${vacia.error}»`);
  const escrita = 'Europe/Madrid';
  const malas = [];
  for (let i = 1; i < escrita.length; i++) {
    await zona.pressSequentially(escrita[i - 1]); await quieto(page);
    const m = await lee();
    if (m.frase !== 'Para convocar, falta la zona horaria.' || m.grave !== false || m.error !== null || m.invalida !== null) {
      malas.push(`«${escrita.slice(0, i)}»: ${m.frase} ${m.error ?? ''}`.trim());
    }
  }
  ok(malas.length === 0, 'escrita letra a letra, ningún prefijo de una zona conocida es un error aún'
     + (malas.length ? `: ${malas.join(' · ')}` : ''));
  await zona.pressSequentially(escrita.at(-1)); await quieto(page);
  ok((await lee()).frase === 'Para convocar, falta la confirmación del calendario.',
     `completa, lo que falta es confirmar: «${(await lee()).frase}»`);
  await zona.fill('Marte/Olimpo'); await quieto(page);
  const mala = await lee();
  ok(mala.frase === 'Para convocar, revisa la zona horaria.' && mala.grave === true && mala.invalida === 'true'
     && mala.error?.startsWith('Esa zona horaria no está en la lista.'),
     `una que no existe, sí: en rojo y con el campo no válido: «${mala.frase}» · «${mala.error}»`);
  await zona.pressSequentially('s'); await quieto(page);
  ok(JSON.stringify(await lee()) === JSON.stringify(mala),
     '  y otra letra no cambia el error, que describe el campo: el lector de pantalla lo diría entero con cada una');
});

// Confirmar elige el inicio propuesto aunque el desplegable no se toque: si su
// mediodía llega con el formulario abierto, se dice, como cuando se elige.
await seccion('Confirmar el inicio propuesto lo elige: si vence, se dice', ir('Anfitrión', 'Registro'), async (page) => {
  // Un jueves, a tres días y un minuto del domingo: es el que se propone, el
  // primero con dos días de antelación.
  await aLaHora(page, '2030-02-28T10:59:00Z');
  await page.goto(URL + '/#/espacio'); await quieto(page);
  const { zona, dia, inicio: fecha, casilla } = await prepararConvocatoria(page, 'Inicio propuesto y confirmado');
  await dia.selectOption({ label: 'Domingo' });
  await zona.fill('Europe/Madrid'); await quieto(page);
  ok(await fecha.inputValue() === '2030-03-03', 'se propone el domingo que deja dos días de antelación, y el desplegable no se toca');
  await casilla.check(); await quieto(page);
  // Un día y una hora después, ya no le quedan dos: sin elegir, se propondría
  // el siguiente. Confirmado, sigue siendo el suyo, y la nota lo matiza.
  await page.clock.setFixedTime(new Date('2030-03-01T12:00:00Z'));
  await page.waitForFunction(() => !!document.querySelector('app-calendario-convocatoria [data-poca-antelacion]'),
    null, { timeout: 5000 }).catch(() => {});
  await quieto(page);
  ok(await fecha.inputValue() === '2030-03-03' && await casilla.isChecked()
     && await page.locator('app-calendario-convocatoria [data-poca-antelacion]').count() === 1,
     'confirmarlo lo eligió: con menos antelación sigue siendo el suyo, confirmado, y la nota lo dice');
  await page.clock.setFixedTime(new Date('2030-03-03T11:00:00Z'));
  await page.waitForFunction(() => document.querySelector('#convocatoria-vencida')?.textContent.includes('ya han llegado'),
    null, { timeout: 5000 }).catch(() => {});
  await quieto(page);
  const region = ((await page.locator('#convocatoria-vencida').textContent()) ?? '').replace(/\s+/g, ' ').trim();
  ok(region.startsWith('Las 12:00 del domingo, 03/03/2030, hora de Madrid, ya han llegado')
     && await fecha.getAttribute('aria-describedby') === 'convocatoria-ayuda convocatoria-vencida',
     `al llegar su mediodía, el aviso lo dice, y es la descripción del campo, tras la nota de la propuesta: «${region}»`);
  ok(await fecha.inputValue() === '2030-03-10' && !(await casilla.isChecked()),
     'y se propone el domingo siguiente, sin confirmar');
});

// Bajo el calendario, lo que lo complica: un cambio de hora, con coma decimal
// si es de media hora, y la hora del navegador si está en otra zona.
//
// El reloj se instala antes de cargar, en el mismo instante que fija después:
// los inicios que se ofrecen salen de la hora de la casa, su última acta, y la
// siembra la ancla al reloj con que arranca. Con el de verdad, desde el
// 10/03/2027 ya no se ofrecería el 07/03 y el bloque se interrumpiría.
await seccion('La semana de media hora lleva coma, y el navegador en otra zona, su hora',
  ir('Anfitrión', 'Registro', null, { huso: 'America/New_York', reloj: Date.parse('2027-03-01T12:00:00Z') }), async (page) => {
  await aLaHora(page, '2027-03-01T12:00:00Z');
  await page.goto(URL + '/#/espacio'); await quieto(page);
  const { zona, dia, inicio } = await prepararConvocatoria(page, 'Media hora en la isla');
  await dia.selectOption({ label: 'Domingo' });
  const nota = () => notaDelCalendario(page);
  // En Lord Howe la hora retrocede media hora el 04/04/2027: la semana de la
  // Publicación de un comicio que empieza el 14/03 dura 168 horas y media.
  await zona.fill('Australia/Lord_Howe'); await quieto(page);
  await inicio.selectOption('2027-03-14'); await quieto(page);
  const isla = await nota();
  ok(/La hora cambia durante la semana de Publicación: esa semana dura 168,5 horas/.test(isla) && !/168\.5/.test(isla),
     `la semana de media hora se dice con coma decimal: «${isla.match(/La hora cambia[^.]*\./)?.[0]}»`);
  // En Madrid, el primer domingo que se ofrece: ese día, Nueva York aún no ha
  // cambiado la hora.
  await zona.fill('Europe/Madrid'); await quieto(page);
  await inicio.selectOption('2027-03-07'); await quieto(page);
  const madrid = await nota();
  ok(madrid.includes('Tu navegador usa la hora de Nueva York: con ella, el Registro se abrirá el 07/03/2027 a las 06:00.'),
     `desde un navegador en otra zona, la nota dice su hora, con la zona por su nombre corriente: «${madrid.match(/Tu navegador[^.]*\./)?.[0] ?? 'sin nota'}»`);
  await zona.fill('America/New_York'); await quieto(page);
  ok(!(await nota()).includes('Tu navegador usa'), 'y en la zona del navegador, no hay nada que añadir');
});

// Un navegador que no sabe su zona no la propone. Con la del sistema sin poner,
// V8 dice «Etc/Unknown», que después no admite, y con una que no existe, nada:
// la pantalla caería, o propondría una zona que no se puede confirmar.
console.log('\n— Si el navegador no sabe su zona, la convocatoria no se la inventa —');
for (const dice of [undefined, 'Etc/Unknown']) {
  const contexto = await b.newContext({ viewport: { width: 1500, height: 1300 } });
  // Solo el formato sin zona, el que se la pide al sistema, dice no saberla.
  await contexto.addInitScript((dice) => {
    const Original = Intl.DateTimeFormat, opciones = Original.prototype.resolvedOptions;
    const Fingido = function (idiomas, pedidas) {
      const formato = new Original(idiomas, pedidas);
      if (pedidas?.timeZone === undefined) formato.resolvedOptions = function () { return { ...opciones.call(this), timeZone: dice }; };
      return formato;
    };
    Fingido.prototype = Original.prototype;
    Fingido.supportedLocalesOf = Original.supportedLocalesOf.bind(Original);
    Intl.DateTimeFormat = Fingido;
  }, dice);
  const etiqueta = `zona ${dice}`;
  const page = await nuevaSesion({ contexto, etiqueta });
  // Lo que el vigía apunta de esta página, no los fallos de las afirmaciones.
  const caidas = () => fallos.filter((f) => f.includes(`(${etiqueta})`));
  ok(await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone) === dice,
     `el navegador dice de su zona «${dice}»`);
  await entrar(page, 'Técnico');
  await page.goto(URL + '/#/espacios'); await quieto(page);
  const { zona, inicio } = camposDelCalendario(page);
  const error = async () => ((await page.locator('[id$="zona-desconocida"]').allInnerTexts()).join(' ')).replace(/\s+/g, ' ').trim();
  // Si la pantalla cae, no hay campo que leer.
  const hay = await zona.count() === 1;
  const sinZona = hay ? await notaDelCalendario(page) : '';
  ok(hay && await zona.inputValue() === '' && await zona.getAttribute('aria-invalid') === null && sinZona.includes('Tu navegador no dice en qué zona horaria está: elige la del comicio, como Europe/Madrid.')
     && !sinZona.includes('La zona propuesta es la de tu navegador')
     && await error() === 'Escribe o elige la zona horaria del comicio, como Europe/Madrid.',
     hay ? `sin zona que proponer, el campo llega vacío y la nota pide la del comicio: «${sinZona.match(/Tu navegador[^.]*\./)?.[0] ?? 'sin nota'}»`
         : 'sin zona que proponer, el formulario no llega a pintarse');
  if (hay) {
    await zona.fill('Europe/Madrid'); await quieto(page);
    const suHora = (await notaDelCalendario(page)).match(/Tu navegador usa[^.]*\./)?.[0];
    ok(await error() === '' && !!await inicio.inputValue() && !suHora,
       `escrita la del comicio, propone su inicio y no dice la hora de una zona que no sabe${suHora ? `: «${suHora}»` : ''}`);
  }
  ok(caidas().length === 0, 'y la pantalla no cae' + (caidas().length ? `: ${caidas()[0].slice(0, 160)}` : ''));
  await contexto.close();
}

// Antes del Registro, el teléfono no tiene fase en curso que decir: dice cuándo
// empieza.
await seccion('En el teléfono, antes del Registro, la frase dice cuándo empieza',
  ir('Participante', 'Registro', '/#/panel', { viewport: { width: 390, height: 844 } }), async (page) => {
  const antes = await svc(page, (s) => {
    for (let i = 0; i < 10 && s.fase() === 'Registro'; i++) s.viajarDias(-1);
    return { fase: s.fase(), inicio: s.momentoDelHito('inicio', true) };
  });
  await asentado(page, 600);
  const m = await page.evaluate(() => {
    const lista = document.querySelector('app-calendario-del-comicio ol[aria-label="Calendario comprometido"]');
    const frase = [...document.querySelectorAll('app-calendario-del-comicio app-fases > p')].find((p) => p.getClientRects().length);
    return { tramos: lista?.querySelectorAll(':scope > li').length ?? 0,
             enCurso: lista?.querySelectorAll(':scope > li[aria-current="step"]').length ?? -1,
             frase: frase?.textContent.trim() ?? null };
  });
  ok(antes.fase !== 'Registro' && m.tramos === 5 && m.enCurso === 0
     && new RegExp(`^Empezará el \\S+ ${antes.inicio.slice(0, 5).replace('/', '\\/')}, con el Registro\\.$`).test(m.frase ?? ''),
     `en la víspera (${antes.fase}), cinco tramos por venir y la frase de cuándo empieza: «${m.frase}»`);
});

await fin();
