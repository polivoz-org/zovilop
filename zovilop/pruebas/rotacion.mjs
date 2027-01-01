// Renovar la clave de alta de la organización corta una filtración sin romper
// lo ya hecho.
//
// Del acto queda constancia; de la clave nueva, no: estaría al alcance de
// quien lea el registro.
import { URL, CLAVES, svc, svcCon, abrirNavegador, quieto, asentado, dobleClic, leerElRegistro } from './comun.mjs';

const { ok, ir, fin } = await abrirNavegador({ width: 1500, height: 1400 });

// La clave sembrada del Club Alpino, la casa del Registro.
const SEMBRADA = CLAVES.Registro;

console.log('\n— El Anfitrión la renueva, en dos pasos —');
{
  const page = await ir('Anfitrión', 'Registro', '/#/espacio');   // Club Alpino
  const antes = await svc(page, (s) => s.claveDeCasa(s.casaActiva()));
  ok(antes === SEMBRADA, 'la clave de partida: ' + antes);
  const loDemas = () => svc(page, (s) => ({ censo: s.censoDeLaCasa().map(u => u.nombre + ':' + u.cuenta.estado).join(', '),
    ajena: Object.values(s._casas()).find(o => o.id === '1').claveDeAlta }));
  const sinRenovar = await loDemas();

  // Un clic no basta: repartirla de nuevo cuesta trabajo a la casa.
  await page.getByRole('button', { name: 'Renovar la clave de alta', exact: true }).click(); await asentado(page, 300);
  const intermedia = await svc(page, (s) => s.claveDeCasa(s.casaActiva()));
  ok(intermedia === antes, 'el primer clic solo pregunta');
  ok(/La actual dejará de valer al instante, y tendrás que repartir la nueva\.$/.test((await page.locator('#pregunta-de-la-clave').innerText()).trim()), 'y lo pregunta con lo que cuesta');
  // Pedir, confirmar y desistir se sustituyen: el foco pasa al que aparece.
  const enFoco = () => page.evaluate(() => document.activeElement?.getAttribute('aria-label') || document.activeElement?.textContent?.trim());
  ok(await enFoco() === 'Sí, renovarla', `el foco pasa al botón que la confirma: «${await enFoco()}»`);
  await page.getByRole('button', { name: 'No, dejarla como está' }).click(); await asentado(page, 300);
  ok(await enFoco() === 'Renovar la clave de alta', `desistir lo devuelve a «Renovar»: «${await enFoco()}»`);
  await page.getByRole('button', { name: 'Renovar la clave de alta', exact: true }).click(); await asentado(page, 300);
  await page.keyboard.press('Escape'); await asentado(page, 300);
  ok(await enFoco() === 'Renovar la clave de alta' && await page.locator('[data-confirmar-renovacion]').count() === 0,
     `y Escape desiste igual: «${await enFoco()}»`);

  // Copiadas antes de renovarla, la clave y la convocatoria que la lleva.
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: URL });
  const copiadas = async () => (await page.locator('#organizacion [data-copiar] + [role=status]').allInnerTexts()).map(t => t.trim()).join('|');
  await page.locator('#organizacion [data-convocatoria] [data-copiar]').click(); await quieto(page);
  await page.locator('#organizacion [data-clave-de-alta] [data-copiar]').click(); await quieto(page);
  ok(await copiadas() === 'Clave copiada.|Convocatoria de «Programa de salidas» copiada.', `copiadas, se dice junto a cada botón: «${await copiadas()}»`);
  await page.getByRole('button', { name: 'Renovar la clave de alta', exact: true }).click(); await asentado(page, 300);

  await page.getByRole('button', { name: 'Sí, renovarla' }).click(); await asentado(page, 800);
  ok(await copiadas() === '|', `y, renovada, ya no se dice: lo copiado lleva la de antes: «${await copiadas()}»`);
  const d = await svc(page, (s) => ({
    clave: s.claveDeCasa(s.casaActiva()),
    otras: Object.values(s._casas()).map(o => o.claveDeAlta)
  }));
  ok(d.clave !== antes, `renovada: ${antes} → ${d.clave}`);
  ok(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/.test(d.clave), 'del mismo alfabeto sin ambigüedades');
  ok(new Set(d.otras).size === d.otras.length, 'y distinta de las de las demás casas');
  ok((await page.locator('main').innerText()).includes(d.clave), 'la pantalla enseña la nueva');
  ok(/Clave renovada/.test(await page.locator('[data-resultado="clave"][role="status"]').innerText()), 'y lo dice, en una región de estado, que lo anuncia');
  ok(await enFoco() === 'Renovar la clave de alta', `y renovada, también: «${await enFoco()}»`);

  console.log('\n— Ni las cuentas ya creadas ni la clave de otra casa se mueven —');
  const renovada = await loDemas();
  ok(renovada.censo === sinRenovar.censo, 'el censo queda igual: ' + renovada.censo);
  ok(renovada.ajena.length === 6 && renovada.ajena === sinRenovar.ajena, 'renovar la propia no toca la de otra casa');

  console.log('\n— Del acto queda constancia; de la clave, no —');
  const actas = await leerElRegistro(page);
  ok(/Renueva la clave de alta/.test(actas), 'el acto queda firmado');
  ok(!actas.includes(d.clave), 'y la clave nueva NO aparece en el acta: renovarla no habría servido de nada');
  ok(!actas.includes(SEMBRADA), 'ni la anterior');

  console.log('\n— La anterior deja de valer; la nueva vale —');
  const vale = (clave) => svcCon(page, (s, c) => s.claveCorrecta(s.casaDelComicio('3'), c), clave);
  ok(await vale(SEMBRADA) === false, 'la anterior ya no abre el alta');
  ok(await vale(d.clave) === true, 'la nueva sí');
  // Y por la puerta de verdad: la pantalla de alta dicta la nueva.
  await page.goto(URL + '/#/login'); await quieto(page);
  await page.getByRole('button', { name: /^Participante/ }).click(); await asentado(page, 250);
  await page.getByRole('button', { name: /^Registro$/ }).click(); await asentado(page, 500);
  ok((await page.locator('main').innerText()).includes(d.clave), 'la pantalla de alta dicta ya la nueva: ' + d.clave);
  await page.locator('#clave-de-alta').fill(SEMBRADA); await asentado(page, 400);
  ok(await page.getByRole('button', { name: /Crear cuenta/ }).count() === 0, 'y con la anterior no se crea nada');
  await page.locator('#clave-de-alta').fill(d.clave); await asentado(page, 400);
  ok(await page.getByRole('button', { name: /Crear cuenta/ }).count() === 1, 'con la nueva, sí');
  await page.close();
}

// La pregunta sale en el sitio de «Renovar»: un doble clic a ritmo de persona
// la deja abierta, sin renovar.
console.log('\n— Un doble clic en «Renovar» solo pregunta —');
for (const ancho of [1500, 390]) {
  const page = await ir('Anfitrión', 'Registro', '/#/espacio', { viewport: { width: ancho, height: 900 } });
  const clave = () => svc(page, (s) => s.claveDeCasa(s.casaActiva()));
  const antes = await clave();
  await dobleClic(page, page.getByRole('button', { name: 'Renovar la clave de alta', exact: true })); await asentado(page, 400);
  ok(await clave() === antes && await page.locator('[data-confirmar-renovacion]').count() === 1,
     `a ${ancho} px, la clave sigue siendo ${await clave()} y la pregunta espera respuesta`);
  await page.close();
}

console.log('\n— Solo el Anfitrión —');
{
  const page = await ir('Gestor', 'Registro');
  const r = await svc(page, (s) => ({ rol: s.miRol(), antes: s.claveDeCasa('3'), r: s.renovarClave(), despues: s.claveDeCasa('3') }));
  ok(r.r === '', `un ${r.rol} no renueva la clave`);
  ok(r.antes === r.despues, 'y la clave no se mueve');
  await page.close();
}

await fin();
