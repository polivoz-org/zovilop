// Declinar un alta ordena la cola, y el censo solo lleva cuentas cotejadas.
//
// Una cuenta que nadie coteja no entra en él. Declinar separa lo pendiente de
// lo ya mirado: va firmado, exige motivo y se deshace.
import { URL, svc, abrirNavegador, quieto, asentado, leerElRegistro } from './comun.mjs';

const { ok, ir, fin } = await abrirNavegador({ width: 1500, height: 1200 });

console.log('\n— La cola lleva también a quien el censo deja fuera: es el trabajo del Gestor —');
{
  const page = await ir('Gestor', 'Verificación');   // la Coral, con su cola sembrada
  const r = await svc(page, (s) => ({
    casa: s.censoDeLaCasa().length, comicio: s._censoNumerado().length, porCotejar: s.altasPorCotejar()
  }));
  ok(r.casa > r.comicio, `la cola abarca ${r.casa} cuentas; el censo del comicio, ${r.comicio}`);
  ok(r.porCotejar === 2, `y el contador dice lo que de verdad espera: ${r.porCotejar}`);
  ok(new RegExp(r.porCotejar + ' por cotejar', 'i').test(await page.locator('body').innerText()), 'su Inicio enseña ese número');

  console.log('\n— Declinar por pantalla: motivo, firma y vuelta atrás —');
  await page.goto(URL + '/#/verificacion'); await quieto(page);
  const fila = page.locator('tbody tr').filter({ has: page.locator('td:nth-child(2) app-marcado:text-is("Aurelio Fresneda")') });
  ok(await fila.count() === 1, 'la cola enseña el alta');
  ok(/declara: Dirección musical/.test(await fila.innerText()), 'con su vínculo declarado');

  // Los botones, dentro de su fila: la otra alta pendiente tiene los suyos.
  await fila.getByRole('button', { name: /^Declinar el alta de / }).click();
  await asentado(page, 300);
  const campo = fila.locator('#motivo-de-declinar');
  ok(await campo.count() === 1, 'y pide el motivo antes de nada');
  // Y dice quién lo leerá y hasta cuándo, como descripción del campo.
  const nota = await fila.locator('#motivo-de-declinar-nota').textContent();
  ok(nota?.trim() === 'Que se entienda solo, sin el contexto de hoy: queda firmado con tu nombre en el registro administrativo, que lee toda la casa y que no caduca.'
     && (await campo.getAttribute('aria-describedby')).split(' ').includes('motivo-de-declinar-nota'),
     '  y dice, como su descripción, cómo escribir el motivo, que lo lee toda la casa y que no caduca');
  await fila.getByRole('button', { name: /^Declinar el alta de / }).click();
  await asentado(page, 500);
  // Lo que falta, bajo el campo, que se marca y lo lleva como descripción hasta
  // que se corrige: el aviso flotante se va solo.
  const errorBajo = await fila.locator('#motivo-de-declinar-error').textContent();
  ok(errorBajo?.trim() === 'Escribe el motivo: un alta no se declina sin él.' && await campo.getAttribute('aria-invalid') === 'true'
     && (await campo.getAttribute('aria-describedby')).startsWith('motivo-de-declinar-error'),
     'sin motivo no la deja: lo dice bajo el campo, que se marca y lo lleva como descripción');

  // El campo dice su tope y, cerca de él, lo que queda: cortado sin aviso, el
  // motivo se firmaría a medias. Es su descripción.
  const cuenta = page.locator('#motivo-de-declinar-largo');
  const describe = (await campo.getAttribute('aria-describedby')).split(' ').includes('motivo-de-declinar-largo');
  const lejos = (await cuenta.innerText()).trim();
  await campo.fill('No consta en el libro de socios ni la conoce nadie de su cuerda, y no vino al ensayo');
  await asentado(page, 200);
  const escrito = await campo.inputValue(), alTope = (await cuenta.innerText()).trim();
  ok(describe && lejos === 'Hasta 60 caracteres.' && escrito.length === 60 && /^Has llegado al límite de 60 caracteres/.test(alTope),
     `el motivo dice su tope («${lejos}») y, al pegarle de más, que llegó al límite: «${alTope}»`);
  await campo.fill('No consta como socio de la Coral');
  await fila.getByRole('button', { name: /^Declinar el alta de / }).click();
  await asentado(page, 800);
  const t = await page.locator('body').innerText();
  ok(/Declinada/.test(t), 'declinada');
  ok(/No consta como socio de la Coral/.test(t), 'con su motivo a la vista');
  const tras = await svc(page, (s) => ({
    ...s.estadoDeLaCuenta('Aurelio Fresneda'), cola: s.altasPorCotejar(), censo: s.censoDelComicio('6').map(p => p.nombre)
  }));
  ok(tras.estado === 'RECHAZADA' && tras.declinadaPor === 'Tomás Vela', `firmada por ${tras.declinadaPor}`);
  ok(tras.cola === 1, `la cola baja de 2 a ${tras.cola}: eso es lo que aporta`);
  ok(!tras.censo.includes('Aurelio Fresneda'), 'y sigue fuera del censo, como ya lo estaba');

  ok(/Declina el alta de Aurelio Fresneda: No consta como socio de la Coral/.test(await leerElRegistro(page)),
    'y el acto queda firmado en el registro administrativo');

  // Deshacer.
  await page.goto(URL + '/#/verificacion'); await quieto(page);
  await page.getByRole('button', { name: /Devolver a la cola/ }).click();
  await asentado(page, 700);
  const vuelta = await svc(page, (s) => ({ estado: s.estadoDeLaCuenta('Aurelio Fresneda').estado, cola: s.altasPorCotejar() }));
  ok(vuelta.estado === 'PENDIENTE' && vuelta.cola === 2, `y se deshace: vuelve a la cola (${vuelta.cola})`);

  console.log('\n— Los límites, también por debajo de la pantalla —');
  const limites = await svc(page, (s) => ({
    vacio: s.rechazarAlta('Berta Nogal', '   '),
    yaCotejada: s.rechazarAlta('Nuria Cano', 'no me consta')
  }));
  ok(limites.vacio === 'vacio', 'sin motivo: rechazado');
  ok(limites.yaCotejada === 'no-pendiente', 'un alta ya cotejada no se declina: la firmó un colega');
  await page.close();
}
{
  const page = await ir('Participante', 'Verificación');
  const r = await svc(page, (s) => ({ rol: s.miRol(), r: s.rechazarAlta('Berta Nogal', 'no me cae bien') }));
  ok(r.r === 'sin-alcance', `un ${r.rol} no declina altas`);
  await page.close();
}

await fin();
