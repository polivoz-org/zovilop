// La ratio de votos es un tope: el Anfitrión escribe 20 y, con siete
// contribuciones, su gente vota 15. Si la pantalla no se lo dijera, prometería
// a su casa unos votos que no tendrá.
//
// El techo lo fija el reparto de quien firma, C(n-1, 2): C(6, 2) = 15. El campo
// dice lo que puede votar cada cual, no el total, y cuántas contribuciones
// harían falta para el número tecleado.
import { svc, abrirNavegador, asentado, hasta } from './comun.mjs';
import { contribucionesParaRatio } from '../src/services/reglas.ts';

const { ok, ir, fin } = await abrirNavegador({ width: 1500, height: 1600 });

const enLaConfig = (fase = 'Votación') => ir('Anfitrión', fase, '/#/espacio');

console.log('\n— Con la lista larga el campo dice que la ratio se alcanza —');
{
  // En Votación sobran comparaciones y manda la ratio; la lista corta, más
  // abajo, enseña el otro tope. La aritmética, con cualquier ratio, en `reglas`.
  const page = await enLaConfig();
  const d = await svc(page, (s) => ({
    vivas: s.contribucionesVivas(), reparto: s.comparacionesPosibles(), techo20: s.techoConRatio(20),
    // Basura tecleada: el campo puede quedar vacío mientras se escribe.
    techoNulo: s.techoConRatio(null)
  }));
  ok(d.reparto > 20 && d.techo20 === 20,
     `con ${d.vivas} contribuciones el reparto son ${d.reparto} comparaciones: caben los 20 votos sin recorte`);
  ok(d.techoNulo === 0 && contribucionesParaRatio(null) === 2, 'un campo vacío no rompe la cuenta');
  const t = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
  ok(new RegExp(`Alcanzable: ${d.vivas} contribuciones bastan para 20 votos`).test(t),
     `«Alcanzable: ${d.vivas} contribuciones bastan para 20 votos»`);
  ok(!new RegExp(`, no 20`).test(t), 'y no advierte de un recorte que no existe');
  // El porqué va en la nota del margen: bajo el campo ocuparía siete líneas.
  const porque = page.locator('app-desplegable p', { hasText: /un tope, no una promesa/ });
  ok(await porque.count() === 1 && /publicar no cueste votos/.test(await porque.innerText()),
     'y el porqué está en la nota del margen, no apretado bajo el campo');
  await page.close();
}

console.log('\n— Y el aviso se mueve con lo que se teclea —');
{
  // En Publicación la ratio aún se teclea. Con ocho contribuciones vigentes el
  // reparto es C(7, 2) = 21: 10 y 20 votos se alcanzan y 30 no, así que el
  // campo pasa por los dos estados, y vuelve. Con las de la siembra (tres,
  // reparto de 1) las tres cifras caerían en el aviso y el paso no se vería.
  const page = await enLaConfig('Publicación');
  const campo = page.locator('input[type="number"]').first();
  const d = await svc(page, (s) => {
    const base = s.comicio(s.comicioActivo()).contribuciones;
    const firmada = base[0]?.firmada ?? Date.now();
    s.enComicio(s.comicioActivo(), _c => ({ ..._c, contribuciones: Array.from({ length: 8 }, (_, i) => ({
      id: 'x' + i, firmada, estado: 'vigente', firmante: 'Autor ' + i, texto: 'Contribución de prueba ' + i
    })) }));
    return { vivas: s.contribucionesVivas(), reparto: s.comparacionesPosibles() };
  });
  d.para = Object.fromEntries([10, 20, 30].map(r => [r, contribucionesParaRatio(r)]));
  ok(d.vivas === 8 && d.reparto === 21, `con ${d.vivas} contribuciones el reparto es ${d.reparto}: 10 y 20 caben y 30 no`);
  // El párrafo bajo el campo, que es uno u otro.
  const nota = page.locator('p').filter({ hasText: /Alcanzable:|Hoy cada cual podría votar/ });
  const estados = [];
  for (const ratio of [10, 30, 20]) {
    await campo.fill(String(ratio)); await campo.dispatchEvent('input');
    // El estado que toca se sabe: se espera a que el párrafo hable de esta cifra.
    await hasta(page, (r) => [...document.querySelectorAll('p')].some((p) =>
      new RegExp(`bastan para ${r} votos|, no ${r}:`).test(p.textContent.replace(/\s+/g, ' '))), ratio);
    const parrafos = await nota.count();
    const t = parrafos ? (await nota.first().innerText()).replace(/\s+/g, ' ') : '';
    const tono = parrafos ? await nota.first().getAttribute('data-tono') : undefined;
    if (ratio <= d.reparto) {
      estados.push('alcanzable');
      ok(parrafos === 1 && new RegExp(`^Alcanzable: ${d.vivas} contribuciones bastan para ${ratio} votos\\.$`).test(t.trim()),
         `${ratio} votos: alcanzable, sin aviso («${t.trim()}»)`);
      ok(parrafos === 1 && tono === null, `  y sin el tono de aviso (${tono})`);
    } else {
      estados.push('aviso');
      ok(parrafos === 1 && new RegExp(`Hoy cada cual podría votar ${d.reparto} veces, no ${ratio}`).test(t) &&
         new RegExp(`${ratio} votos exigen ${d.para[ratio]}`).test(t),
         `${ratio} votos: votarían ${d.reparto}, y harían falta ${d.para[ratio]} contribuciones`);
      // Sin este caso, la ausencia del tono en los otros dos aprobaría también
      // si ningún párrafo lo llevara.
      ok(parrafos === 1 && tono === 'aviso', `  y se dice con el tono de aviso (${tono})`);
    }
  }
  ok(estados.join() === 'alcanzable,aviso,alcanzable',
     `y el mismo campo pasa de un estado al otro, y vuelve: ${estados.join(' → ')}`);
  await page.close();
}

console.log('\n— Antes de que exista ninguna contribución, solo se dice el requisito —');
{
  // En Registro no hay contribuciones: «Hoy nadie podría votar» alarmaría sin
  // motivo.
  const page = await enLaConfig('Registro');
  const d = await svc(page, (s) => ({ vivas: s.contribucionesVivas(), ratio: s.comicio(s.comicioActivo()).config.votosPorParticipante }));
  d.para = contribucionesParaRatio(d.ratio);
  const t = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
  ok(d.vivas === 0, 'en Registro no hay ninguna contribución aún');
  ok(new RegExp(`Para ${d.ratio} votos harán falta ${d.para} contribuciones`).test(t),
     `«Para ${d.ratio} votos harán falta ${d.para} contribuciones»`);
  ok(!/podría votar/.test(t), 'y no se avisa de un recorte que aún no existe');
  const tono = await page.locator('p').filter({ hasText: /votos harán falta/ }).first().getAttribute('data-tono');
  ok(tono === null, 'sin tono de aviso: es un requisito, no un problema');
  await page.locator('#votos-por-participante').fill('0'); await asentado(page, 300);
  const conCero = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
  ok(/Admite de 10 a 30/.test(conCero) && !/harán falta|bastan para/.test(conCero), 'y con la ratio a cero no hace la cuenta: solo dice lo que admite');
  await page.close();
}

console.log('\n— Con la Votación cerrada, la ratio se cuenta en pasado —');
{
  // En la Clasificación, la nota cuenta el techo con que acabó el comicio y las
  // contribuciones de que salía (`techoAlCerrar`): tres, desde que se abrió la
  // Votación. Un olvido posterior retira otra, y la nota no cambia: no rehace
  // con las de hoy el techo que rigió.
  const page = await enLaConfig('Clasificación');
  const d = await svc(page, (s) => {
    const ratio = s.config().votosPorParticipante;
    const techo = s.techoConRatio.call({ contribucionesVivas: () => 3 }, ratio);
    s.enComicio(s.comicioActivo(), _c => ({ ..._c, congelacion: { ..._c.congelacion, candidatos: 3 },
      contribuciones: _c.contribuciones.map((p, i) => i < 2 ? p : { id: p.id, firmada: p.firmada, estado: 'retirada' }) }));
    return { ratio, n: s.contribucionesVivas(), techo, hoy: s.techoConRatio(ratio) };
  });
  d.nec = contribucionesParaRatio(d.ratio);
  await asentado(page, 400);
  const aviso = (await page.locator('p[data-tono="aviso"]').filter({ hasText: /^\s*El techo quedó/ }).first().innerText()).replace(/\s+/g, ' ').trim();
  const exigia = d.ratio === 1 ? 'un voto exigía' : `${d.ratio} votos exigían`;
  ok(d.n === 2 && d.techo > 0 && d.techo < d.ratio && d.hoy !== d.techo
     && aviso === `El techo quedó en ${d.techo} ${d.techo === 1 ? 'voto' : 'votos'} por persona, no en ${d.ratio}: con 3 contribuciones, ${exigia} ${d.nec}.`,
     `con 3 vigentes al cierre y ${d.n} hoy, tras un olvido, cuenta el techo que rigió: «${aviso}»`);
  await page.close();
}

console.log('\n— Y la ratio que se alcanzó, también en pasado —');
{
  const page = await enLaConfig('Clasificación');
  const dice = async () => (await page.locator('p').filter({ hasText: /^\s*Alcanza/ }).innerText()).replace(/\s+/g, ' ').trim();
  const d = await svc(page, (s) => ({ n: s.contribucionesVivas(), ratio: s.config().votosPorParticipante }));
  const antes = await dice();
  // Un olvido posterior retira una contribución, y no cambia lo que se pudo
  // votar.
  await svc(page, (s) => s.enComicio(s.comicioActivo(), (c) => ({ ...c, contribuciones: c.contribuciones.map((p, i) => i ? p : { id: p.id, firmada: p.firmada, estado: 'retirada' }) })));
  await asentado(page, 400);
  ok(antes === `Alcanzada: con ${d.n} contribuciones, cada cual pudo votar ${d.ratio} veces.` && await dice() === antes,
     `dice lo que se pudo votar, y un olvido posterior no lo cambia: «${antes}»`);
  await page.close();
}

await fin();
