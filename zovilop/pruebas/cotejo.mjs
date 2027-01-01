// Nadie coteja su propia cuenta, ni siquiera un Gestor.
//
// Ninguno de los cuatro actos de cotejo (emitir el código, cotejar el vínculo,
// declinar el alta y deshacer la declinación) se admite sobre la cuenta propia:
// un Gestor se activaría solo, sin el cotejo que mantiene el censo sin bots, y
// deshacer su declinación borraría lo que otra persona decidió. Reemitir el
// código a una cuenta activada (`VERIFICADA`) la dejaría sin activar a mitad
// de comicio. Lo que se coteja con un censo ya fijado no lo mueve: cuenta para
// los siguientes. Y a quien figura en uno no se le declina el alta: si pierde
// su código, se le emite otro.
import { URL, svc, svcCon, comp, conColores, abrirNavegador, quieto, asentado, aLaVista, dobleClic, transicionesAcabadas, dosFotogramas, alAncho, ventana, hastaQueElServicio, llano, CLAVES, seccion } from './comun.mjs';
import { INTENTOS_DEL_CODIGO } from '../src/services/alta.ts';
import { DIAS_DE_OLVIDO } from '../src/services/reglas.ts';

const { ok, ir, fin } = await abrirNavegador({ width: 1500, height: 1200 });

const comoGestor = (fase) => ir('Gestor', fase);
const enLaCola = (fase, rol = 'Gestor') => ir(rol, fase, '/#/verificacion');

// La cola del Gestor del Registro, con un alta que se pueda declinar. En el Club
// Alpino todos tienen un cargo, y el alta de quien lo tiene no se declina: se da
// de alta la cuenta con que se entra como Participante y vuelve la Gestora.
const DE_VISITA = 'Juan Bonito Bueno';
const enLaColaConUnAlta = async () => {
  const page = await comoGestor('Registro');
  await svcCon(page, (s, clave) => {
    const casa = s.comicioActivo();
    s.cerrarSesion(); s.crearCuenta('Refugio y rutas', casa, clave);
    s.cerrarSesion(); s.entrarConRol('Gestor', casa);
  }, CLAVES.Registro);
  await page.goto(URL + '/#/verificacion'); await quieto(page);
  return page;
};

await seccion('Un Gestor no se coteja a sí mismo', comoGestor('Registro'), async (page) => {
  const d = await svc(page, (s) => {
    const yo = s.miNombre();
    const antes = s.estadoDeLaCuenta(yo).estado;
    const codigo = s.emitirCodigo(yo);
    return { yo, antes, codigo, motivo: s.motivoSinCodigo(yo), despues: s.estadoDeLaCuenta(yo).estado,
             vinculo: s.cotejarVinculo(yo, 'Prueba'), rechazo: s.rechazarAlta(yo, 'Prueba') };
  });
  ok(d.codigo === '', `${d.yo} no obtiene código para sí misma`);
  ok(d.motivo === 'propio', 'y el servicio dice por qué: «propio»');
  ok(d.despues === d.antes, `su estado no se mueve (${d.antes})`);
  ok(d.vinculo === 'propio' && d.rechazo === 'propio', 'como al cotejar su vínculo o declinar su alta');

  console.log('\n— Ni se devuelve a la cola su propia alta declinada —');
  const vuelta = await svc(page, (s) => {
    const yo = s.miNombre(), otra = s.censoDeLaCasa().find(u => u.nombre !== yo).nombre;
    const previo = s.casa(s.casaActiva()).miembros;
    // Dos altas declinadas: la suya y la de otra persona.
    for (const n of [yo, otra]) {
      s.enMiembro(s.casaActiva(), n, m => ({ ...m, alta: { estado: 'RECHAZADA', declinadaPor: 'Otro', declinada: Date.UTC(2026, 0, 1, 10), motivo: 'x' } }));
    }
    const propia = s.deshacerRechazo(yo) === 'ok';
    const suEstado = s.estadoDeLaCuenta(yo).estado;
    // Con su cuenta otra vez activada: una declinada no avala a nadie.
    s.enMiembro(s.casaActiva(), yo, () => previo.find(m => m.nombre === yo));
    const ajena = s.deshacerRechazo(otra) === 'ok';
    s.enCasa(s.casaActiva(), _c => ({ ..._c, miembros: previo }));
    return { yo, otra, propia, suEstado, ajena };
  });
  ok(vuelta.propia === false, `${vuelta.yo} no devuelve a la cola su propia alta`);
  ok(vuelta.suEstado === 'RECHAZADA', 'y la decisión que otra persona firmó sobre ella sigue en pie');
  ok(vuelta.ajena === true, `pero sí la de ${vuelta.otra}, que es su trabajo`);

  console.log('\n— Ni deja sin activar a quien ya activó su cuenta —');
  const activada = await svc(page, (s) => {
    const yo = s.miNombre();
    const otro = s._censoNumerado().map(u => u.nombre)
      .find(n => n !== yo && s.estadoDeLaCuenta(n).estado === 'VERIFICADA');
    const codigo = s.emitirCodigo(otro);
    return { otro, codigo, motivo: s.motivoSinCodigo(otro), despues: s.estadoDeLaCuenta(otro).estado };
  });
  ok(activada.codigo === '', `${activada.otro} está VERIFICADA y no se le emite otro código`);
  ok(activada.motivo === 'ya-verificada', 'el motivo es «ya-verificada»');
  ok(activada.despues === 'VERIFICADA', 'y sigue VERIFICADA: reemitir no devuelve a CODIGO_EMITIDO una cuenta activada');
});

// Cada comicio fija su censo al abrirse su Votación, y la casa sigue cotejando:
// con un censo único por casa, cerrado al votar el primero, las altas
// posteriores no podrían activarse.
await seccion('Con la Votación abierta se sigue cotejando, sin tocar su censo', comoGestor('Votación'), async (page) => {
  // el Ateneo: la asamblea vota
  const d = await svc(page, (s) => {
    const [quien, otra] = s.censoDeLaCasa().filter(u => u.cuenta.estado === 'PENDIENTE').map(u => u.nombre);
    const foto = () => ({ n: s._censoNumerado().length, huella: s.sellado('participantes').huella, publicada: s.sellado('participantes').publicada });
    const antes = foto();
    const codigo = s.emitirCodigo(quien), declina = s.rechazarAlta(otra, 'No consta en el libro de socios');
    return { quien, otra, fase: s.fase(), codigo, declina, estado: s.estadoDeLaCuenta(quien).estado, antes, despues: foto(),
      dentro: s._censoNumerado().some(u => [quien, otra].includes(u.nombre)), fijado: !!s.comicio(s.comicioActivo()).congelacion };
  });
  ok(d.fase === 'Votación' && d.fijado, 'la asamblea vota, con su censo congelado al abrirse la Votación');
  ok(d.codigo !== '' && d.estado === 'CODIGO_EMITIDO' && d.declina === 'ok', `y la Gestora emite el código de ${d.quien} y declina el alta de ${d.otra}, que seguían en la cola`);
  ok(!d.dentro && d.despues.n === d.antes.n && d.despues.huella === d.antes.huella && d.despues.publicada === d.antes.publicada,
     `sin que el censo de la asamblea se mueva: ${d.antes.n} personas y la misma huella`);
});

await seccion('Quien figura en un censo publicado y vuelve a la cola no se declina', ir('Participante', 'Votación'), async (page) => {
  // Con la cuenta de la DEMO, que está en el censo de la asamblea. Agotar los
  // intentos del código devuelve la cuenta a la cola, también la de quien ya
  // figura en el censo fijado. Lo que le toca es otro código: declinada,
  // seguiría en el censo publicado sin poder activarse nunca.
  const titular = await svcCon(page, (s, intentos) => {
    const yo = s.miNombre();
    for (let i = 0; i < intentos; i++) s.activarConCodigo('000000');
    const estado = s.estadoDeLaCuenta(yo).estado;
    s.cerrarSesion();
    return { yo, estado, entra: s.entrarConRol('Gestor', '1') };
  }, INTENTOS_DEL_CODIGO);
  const d = await svc(page, (s) => {
    const quien = 'Juan Bonito Bueno';
    const huella = () => s.sellado('participantes').huella;
    const antes = huella();
    return { fase: s.fase(), declina: s.rechazarAlta(quien, 'No consta en el libro'),
      estado: s.estadoDeLaCuenta(quien).estado, igual: huella() === antes };
  });
  ok(titular.yo === 'Juan Bonito Bueno' && titular.estado === 'PENDIENTE' && titular.entra,
     `${titular.yo}, en el censo de la asamblea, agota los intentos de su código y vuelve a la cola`);
  ok(d.fase === 'Votación' && d.declina === 'censo-publicado' && d.estado === 'PENDIENTE' && d.igual,
     `y la Gestora no declina su alta: «${d.declina}», sin tocar el censo`);
  await page.goto(URL + '/#/verificacion'); await quieto(page);
  const boton = (nombre) => page.getByRole('button', { name: nombre, exact: true });
  ok(await boton('Emitir código para Juan Bonito Bueno').count() === 1 && await boton('Declinar el alta de Juan Bonito Bueno').count() === 0,
     'la cola le ofrece emitirle otro código, y no declinarla');
  const codigo = await svc(page, (s) => s.emitirCodigo('Juan Bonito Bueno'));
  const vota = await svcCon(page, (s, codigo) => {
    s.cerrarSesion();
    return s.crearCuenta('', '1') === 'ok' && s.activarConCodigo(codigo) === 'ok' && s.proponerComparacion() !== null;
  }, codigo);
  ok(/^\d{6}$/.test(codigo) && vota, `y con el nuevo (${codigo}) puede activarse y votar`);
});

// Tampoco se cierra al concluir ni al caducar los documentos.
await seccion('Ni la Clasificación ni la caducidad cierran el cotejo', comoGestor('Votación'), async (page) => {
  const d = await svcCon(page, (s, olvido) => {
    const quien = s.censoDeLaCasa().find(u => u.cuenta.estado === 'PENDIENTE').nombre;
    const censo = () => s._censoNumerado().map(u => u.nombre).join('|');
    const antes = censo();
    s.viajarDias(s.diasDeFase());
    const concluido = { fase: s.fase(), motivo: s.motivoSinCodigo(quien) };
    s.viajarDias(olvido + 1);
    return { quien, concluido, caducado: s.documentosCaducados(), motivo: s.motivoSinCodigo(quien),
      codigo: s.emitirCodigo(quien), igual: censo() === antes };
  }, DIAS_DE_OLVIDO);
  ok(d.concluido.fase === 'Clasificación' && d.concluido.motivo === null,
     `concluida la asamblea, el código de ${d.quien} se puede emitir`);
  ok(d.caducado && d.motivo === null && d.codigo !== '', 'y también con sus documentos ya caducados');
  ok(d.igual, 'sin que el censo de la asamblea cambie en todo el camino');
});

await seccion('Y la pantalla lo ofrece, también corregir un vínculo ya publicado', enLaCola('Votación'), async (page) => {
  // También corregir el vínculo de quien figura en el censo congelado: ese
  // censo guarda el que tenía (`censoCongelado`), y su documento no cambia.
  const boton = (nombre) => page.getByRole('button', { name: nombre, exact: true });
  ok(await boton('Emitir código para Sofía Navarro').count() === 1 && await boton('Declinar el alta de Sofía Navarro').count() === 1,
     'con la asamblea votando, la sala ofrece emitir el código de quien sigue en la cola, o declinar su alta');
  ok(await boton('Cotejar el vínculo de Sofía Navarro').count() === 1,
     'y cotejar el vínculo que declaró, que aún no figura en ningún censo publicado');
  ok(await boton('Corregir el vínculo de Elena Ríos').count() === 1,
     'y corregir el de quien ya figura en el de la asamblea');
  ok(/Corregir el vínculo de quien ya figura en un censo publicado no cambia ese censo/.test((await page.locator('main').innerText()).replace(/\s+/g, ' ')),
     'y explica que eso no toca el censo publicado');

  await page.goto(URL + '/#/panel-gestor'); await quieto(page);
  const panel = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
  // Con `/i`: `innerText` da lo pintado, y aquí no importan las mayúsculas.
  const pendientes = await svc(page, (s) => s.altasPorCotejar());
  ok(/Confirma que cada cuenta es de una persona real/.test(panel) && new RegExp(`${pendientes} por cotejar`, 'i').test(panel),
     `y el Inicio lo pide, con las ${pendientes} que quedan por cotejar`);
});

await seccion('Con la cola pendiente, el cotejo sigue funcionando', comoGestor('Registro'), async (page) => {
  // El trabajo normal sigue: en esta casa no queda nadie pendiente, así que se
  // pone a alguien en la cola y se le coteja.
  const d = await svc(page, (s) => {
    const yo = s.miNombre();
    const quien = s._censoNumerado().map(u => u.nombre).find(n => n !== yo);
    s.enMiembro(s.casaActiva(), quien, m => ({ ...m, alta: { estado: 'PENDIENTE' } }));
    // Las actas de emisión que ya traía, que la siembra escribe: se cuentan las
    // que se añaden, no las que hay.
    const emisiones = () => s.registro().filter(l => l.accion.includes(`Emite código personal para ${quien}`)).length;
    const antes = emisiones();
    const uno = s.emitirCodigo(quien);
    const trasUno = s.estadoDeLaCuenta(quien).estado;
    const dos = s.emitirCodigo(quien);
    return { quien, uno, dos, trasUno, firmas: emisiones() - antes };
  });
  ok(/^[0-9]{6}$/.test(d.uno ?? ''), `a ${d.quien}, en la cola, se le emite un código de seis cifras (${d.uno})`);
  ok(d.trasUno === 'CODIGO_EMITIDO', 'y queda a la espera de que lo active su titular');
  ok(/^[0-9]{6}$/.test(d.dos ?? '') && d.dos !== d.uno, `se le puede reemitir otro si lo pierde (${d.dos})`);
  ok(d.firmas === 2, `y cada emisión queda firmada en el registro: dos actas más (${d.firmas})`);
});

await seccion('Y en la cola, su fila va marcada: la que no lleva botones', enLaCola('Verificación'), async (page) => {   // la Coral, con cola pendiente
  // La fila de quien coteja no tiene «Cotejar» ni «Corregir»; sin marca, se
  // leería como un fallo.
  const yo = await svc(page, (s) => s.miNombre());
  const marcadas = await page.locator('tbody tr:has(app-marca-propia)').evaluateAll(trs => trs.map(tr => ({
    nombre: tr.querySelectorAll('td')[1]?.childNodes[0]?.textContent.trim(),
    botones: [...tr.querySelectorAll('button')].map(b => b.textContent.trim())
  })));
  ok(marcadas.length === 1 && marcadas[0].nombre === yo, `la cola marca una fila, la de ${yo}`);
  ok(marcadas.length === 1 && !marcadas[0].botones.some(b => /Cotejar|Corregir|Emitir|Declinar/.test(b)),
     'y es la que no ofrece ningún acto de cotejo');

  console.log('\n— Una cuenta activada no tiene acción, y su celda no finge una —');
  // La chapa ya dice que está hecha: la celda de la acción va vacía, sin un
  // visto que lo repita. Y en papel, la columna no sale, ni su cabecera, como
  // la del acceso en la lista de Espacios: solo guarda botones y lo que se
  // espera, que también dice la chapa.
  const accion = () => page.evaluate(() => {
    const cabeceras = [...document.querySelectorAll('thead th')], filas = [...document.querySelectorAll('tbody tr')];
    return {
      cabecera: cabeceras.at(-1).textContent.trim(),
      verificadas: filas.filter((tr) => tr.querySelector('[data-chapa="verificada"]'))
        .map((tr) => ({ texto: tr.lastElementChild.textContent.trim(), dibujos: tr.lastElementChild.querySelectorAll('svg, app-icono').length })),
      otras: filas.filter((tr) => !tr.querySelector('[data-chapa="verificada"]')).map((tr) => tr.lastElementChild.textContent.replace(/\s+/g, ' ').trim()),
      visibles: cabeceras.filter((th) => getComputedStyle(th).display !== 'none').map((th) => th.textContent.trim()),
      celdas: filas.map((tr) => getComputedStyle(tr.lastElementChild).display)
    };
  });
  const enPantalla = await accion();
  ok(enPantalla.cabecera === 'Acción' && enPantalla.verificadas.length >= 3 && enPantalla.verificadas.every((c) => c.texto === '' && c.dibujos === 0),
     `las ${enPantalla.verificadas.length} cuentas activadas no tienen acción, y su celda va vacía, sin un visto que repita la chapa`);
  ok(enPantalla.otras.length >= 3 && enPantalla.otras.every((t) => /Emitir código|Esperando/.test(t)),
     `  y las demás, lo que se hace o se espera: ${[...new Set(enPantalla.otras)].join(' · ')}`);
  await page.emulateMedia({ media: 'print' });
  const enPapel = await accion();
  ok(enPapel.visibles.join(' · ') === '# · Nombre y apellidos · Vínculo · Estado' && enPapel.celdas.every((d) => d === 'none'),
     `  y en papel, la columna de la acción no sale, ni su cabecera: ${enPapel.visibles.join(' · ')}`);
  await page.emulateMedia({ media: 'screen' });

  console.log('\n— Con la persona delante, se la encuentra por su nombre —');
  // La cola va por urgencia; a quien espera en la mesa se le busca por nombre.
  const recuentos = () => page.locator('main [data-chapa]').filter({ hasText: /por cotejar|a la espera de activación|Despejada/ }).allInnerTexts();
  const antes = { filas: await page.locator('tbody tr').count(), recuentos: await recuentos() };
  // Sin chapas, la comparación de abajo aprobaría con dos listas vacías.
  ok(antes.recuentos.length > 0, `la cola dice cuánto le queda antes de la tabla: ${antes.recuentos.join(' · ')}`);
  // Alguien del final de la cola, con tilde si lo hay, y que no sea quien
  // coteja (su fila lleva la marca pegada al nombre).
  const filasDeLaCola = await page.locator('tbody tr').evaluateAll(trs => trs.map(tr =>
    [...tr.querySelectorAll('td')].slice(0, 2).map(td => td.childNodes[0]?.textContent.trim() || td.innerText.trim())));
  const ajenas = filasDeLaCola.filter(([, x]) => x !== yo);
  const [n, nombre] = [...ajenas].reverse().find(([, x]) => /[^\x00-\x7f]/.test(x)) ?? ajenas.at(-1);
  // Sin tildes, en minúsculas y al revés.
  const tecleado = llano(nombre).split(/\s+/).reverse().join(' ');
  await page.getByRole('searchbox', { name: 'Buscar en la cola de cotejo' }).fill(tecleado); await asentado(page, 500);
  const filas = await page.locator('tbody tr').evaluateAll(trs => trs.map(tr => [...tr.querySelectorAll('td')].slice(0, 2).map(td => td.innerText.trim())));
  ok(filas.some(([m, x]) => x === nombre && m === n),
     `«${tecleado}» encuentra a ${nombre}, con su número de la cola entera (${n}), no el de la búsqueda`);
  const marcas = await page.locator('tbody mark').allInnerTexts();
  ok(marcas.length >= 2 && marcas.every(m => nombre.includes(m) || tecleado.includes(llano(m))),
     `y marca lo tecleado tal como está escrito: ${marcas.slice(0, 4).join(' · ')}`);
  ok(filas.length < antes.filas && new RegExp(`Se ven? ${filas.length} de ${antes.filas} cuentas`).test(await page.locator('main').innerText()),
     `y dice cuántas de cuántas: ${filas.length} de ${antes.filas}`);
  ok(JSON.stringify(await recuentos()) === JSON.stringify(antes.recuentos),
     `los recuentos de la cola no cambian al buscar: ${antes.recuentos.join(' · ')}`);
  await page.getByRole('searchbox', { name: 'Buscar en la cola de cotejo' }).fill('zzzz'); await asentado(page, 400);
  const nadie = (await page.locator('tbody').innerText()).trim();
  ok(nadie === '«zzzz» no sale en la cola.', `y si no hay nadie, lo dice en la propia tabla, con lo buscado y dónde: «${nadie}»`);
  await page.getByRole('button', { name: 'Limpiar búsqueda' }).click(); await asentado(page, 400);
  ok(await page.locator('tbody tr').count() === antes.filas, 'limpiar devuelve la cola entera');
});

await seccion('En una tableta, «Emitir código» no se va por el borde', enLaColaConUnAlta(), async (page) => {
  // A 768 px (una tableta de pie) la tabla cabe en su marco: el nombre y el
  // vínculo parten renglón, y los dos botones van uno sobre otro, antes que
  // desplazarla con la verificación escondida bajo la columna clavada de la
  // acción.
  await alAncho(page, 768, 900);
  const marco = page.locator('.marco-tabla');
  const d = await marco.evaluate((m) => ({ pide: m.scrollWidth, tiene: m.clientWidth }));
  ok(d.pide <= d.tiene, `a 768 px la tabla cabe en su marco (pide ${d.pide} y tiene ${d.tiene})`);
  const fila = page.locator('tbody tr').filter({ hasText: DE_VISITA });
  ok(await aLaVista(fila.getByRole('button', { name: /^Emitir código para /i })),
     `el «Emitir código» de ${DE_VISITA} se ve sin desplazar la tabla`);
  ok(await aLaVista(fila.getByRole('button', { name: /^Declinar el alta de /i })), 'y su «Declinar», también');
});

await seccion('Y si otra fila la ensancha, lo enfocado sale de debajo de la acción', enLaCola('Votación', 'Anfitrión'), async (page) => {
  // Con el motivo de declinar abierto en una fila, la columna clavada de la
  // acción se ensancha y la tabla se desplaza de lado. Al corregir el vínculo
  // de otra fila, sus botones, alcanzados con el tabulador, quedarían enteros
  // bajo esa columna (WCAG 2.4.11): el carril se corre lo justo.
  await alAncho(page, 768, 1024);
  await page.getByRole('button', { name: /^Declinar el alta de / }).first().click(); await quieto(page);
  const corregir = page.getByRole('button', { name: /^Corregir el vínculo de / }).first();
  await corregir.focus();
  await page.keyboard.press('Enter'); await quieto(page);
  const vistos = [];
  for (let i = 0; i < 2; i++) {
    await page.keyboard.press('Tab'); await dosFotogramas(page);
    vistos.push(await page.evaluate(() => {
      const e = document.activeElement, r = e.getBoundingClientRect();
      const c = e.closest('tr').lastElementChild.getBoundingClientRect();
      const m = e.closest('.marco-tabla');
      return { nombre: e.getAttribute('aria-label'), fuera: c.left - r.right, desplazada: m.scrollWidth > m.clientWidth };
    }));
  }
  ok(vistos.map((v) => v.nombre).join() === 'Cotejar vínculo,Cancelar' && vistos.every((v) => v.desplazada),
     `con la acción ensanchada la tabla se desplaza, y el tabulador va del vínculo a ${vistos.map((v) => `«${v.nombre}»`).join(' y ')}`);
  ok(vistos.every((v) => v.fuera >= 0),
     `y los dos quedan fuera de la columna clavada: ${vistos.map((v) => `«${v.nombre}», a ${Math.round(v.fuera)} px de ella`).join('; ')}`);
});

await seccion('Quién cotejó y cuándo: en un renglón si sobra sitio, partidos por la coma si no', enLaCola('Verificación'), async (page) => {
  // Cada pieza va entera; juntas, solo si la tabla tiene sitio de sobra y no le
  // quitan el ancho a los nombres.
  for (const [ancho, juntas] of [[1400, true], [1024, false]]) {
    await alAncho(page, ancho, 1000);
    const celdas = await page.evaluate(() => [...document.querySelectorAll('tbody td')].filter((td) => td.querySelector('.pieza')).map((td) => {
      const [a, b] = [...td.querySelectorAll('.pieza')].map((p) => {
        const r = p.getBoundingClientRect();
        return { texto: p.textContent.trim(), arriba: Math.round(r.top), renglones: Math.round(r.height / parseFloat(getComputedStyle(p).lineHeight)) };
      });
      return { a, b };
    }));
    const partidas = celdas.flatMap(({ a, b }) => [a, b]).filter((p) => p.renglones > 1).map((p) => `«${p.texto}»`);
    const mal = celdas.filter(({ a, b }) => juntas ? a.arriba !== b.arriba : b.arriba <= a.arriba).map(({ a }) => `«${a.texto}…»`);
    ok(celdas.length >= 3 && !partidas.length && !mal.length,
       `a ${ancho} px, las ${celdas.length} celdas con quién y cuándo los llevan ${juntas ? 'en un renglón' : 'en dos, partidos por la coma'}, sin partir ninguna pieza` +
       (partidas.length ? `; partidas: ${partidas.join(', ')}` : '') + (mal.length ? `; mal: ${mal.join(', ')}` : ''));
    const nombres = await page.evaluate(() => [...document.querySelectorAll('tbody tr td:nth-child(2) app-marcado')]
      .filter((m) => m.getClientRects().length > 1).map((m) => `«${m.textContent.trim()}»`));
    ok(!nombres.length, `y cada nombre, en su renglón${nombres.length ? `; parten: ${nombres.join(', ')}` : ''}`);
  }
  // Juntas no le quitan el sitio a nadie en ningún ancho: el apilado puede
  // aparecer en una franja estrecha, así que se recorre de 32 en 32 px.
  const apilan = [];
  for (let ancho = 1024; ancho <= 1408; ancho += 32) {
    await alAncho(page, ancho, 1000);
    const d = await page.evaluate(() => ({
      juntas: [...document.querySelectorAll('tbody .pieza')].some((p) => getComputedStyle(p).display === 'inline-block'),
      apiladas: [...document.querySelectorAll('tbody td:last-child')].filter((td) => {
        const [a, b] = [...td.querySelectorAll('button[data-paso]')].map((x) => x.getBoundingClientRect().top);
        return b !== undefined && Math.abs(a - b) > 2;
      }).length
    }));
    if (d.juntas && d.apiladas) apilan.push(`${ancho} px (${d.apiladas})`);
  }
  ok(!apilan.length, `de 1024 a 1408 px, con quién y cuándo en un renglón, ninguna fila apila sus dos acciones${apilan.length ? `; apilan: ${apilan.join(', ')}` : ''}`);

  // Quién cotejó se dice como quién emitió el código o declinó el alta: con
  // «por». «Cotejo de X» se leería también como el que se le hizo a X.
  const lineas = await page.evaluate(() => [...document.querySelectorAll('tbody td')]
    .filter((td) => td.querySelector('.pieza') && /Activada/.test(td.textContent))
    .map((td) => [...td.querySelectorAll('.pieza')].map((p) => p.textContent.trim()).join(' ')));
  const mal = lineas.filter((l) => !/^cotejada por \S.*, activada el \d{2}\/\d{2}\/\d{4}$/.test(l));
  ok(lineas.length >= 2 && !mal.length,
     `las ${lineas.length} cuentas activadas dicen «cotejada por …, activada el …»${mal.length ? `; no: ${mal.slice(0, 2).map((l) => `«${l}»`).join(', ')}` : ''}`);
});

await seccion('La pantalla dice cuál de los cuatro motivos fue, y la guía del Gestor lo cuenta', enLaCola('Registro'), async (page) => {
  const t = await comp(page, (c) => {
    const yo = c.servicio.miNombre();
    c.confirmando.set(yo);      // el segundo clic del acto en dos pasos
    c.emitir(yo);
    return c.aviso.texto();
  }, 'app-verificacion');
  ok(/nadie coteja su propia cuenta/i.test(t ?? '') && !/cotejar cuentas corresponde a un Gestor/i.test(t ?? ''),
     `el suyo, y no el de quien no puede cotejar ninguna: «${(t ?? '').slice(0, 90)}…»`);

  await page.goto(URL + '/#/ayuda'); await quieto(page);
  const n = await page.locator('main button svg').count();
  let guia = '';
  for (let i = 0; i < n; i++) { await page.locator('main button').nth(i).click(); await asentado(page, 80); guia += ' ' + await page.locator('main').innerText(); }
  guia = guia.replace(/\s+/g, ' ');
  ok(/emitirme a mí mismo el código/i.test(guia), 'la pregunta está en su guía');
  ok(/ha perdido su código\? Le emites otro, que anula el anterior/i.test(guia), 'y explica el caso práctico de perder el código');
  ok(/A una cuenta ya activada no se le emite otro/i.test(guia), 'y el límite que lo acompaña');
});

// Lo que se coteja cuenta para el comicio hasta que su Votación sella el censo,
// y no solo hasta que se cierra la Verificación. En el Club Alpino, con un solo
// comicio: con dos, la Votación del otro podría abrirse ese día y no se
// distinguiría el anuncio correcto.
await seccion('El Inicio no le adelanta al Gestor el cierre de su ventana', ir('Gestor', 'Registro', '/#/panel-gestor'), async (page) => {
  const fase = () => svc(page, (s) => s.fase());
  const hasta = async (objetivo) => {
    for (let i = 0; i < 20 && await fase() !== objetivo; i++) {
      await page.getByRole('button', { name: 'Avanzar un día' }).click(); await quieto(page);
    }
    return fase();
  };
  const casa = await svc(page, (s) => ({ org: s.nombreDeLaCasa(), comicios: s.comiciosDe(s.casaActiva()).length }));
  ok(casa.comicios === 1, `${casa.org} celebra un solo comicio (${casa.comicios})`);

  ok(await hasta('Verificación') === 'Verificación', 'se llega a la Verificación');
  // «Ahora» da el plazo del cotejo, con acto o sin él: el texto entero, también
  // lo que explica.
  const d = await svc(page, (s) => ({ votacion: s.momentoDelHito('finPublicacion'), publicacion: s.momentoDelHito('inicioPublicacion') }));
  const ahora = (await page.locator('[data-ahora]').textContent()).replace(/\s+/g, ' ');
  ok(!ahora.includes(d.publicacion), `y «Ahora» no le da por plazo el cierre de la Verificación, el ${d.publicacion}: «${ahora.trim()}»`);
  ok(ahora.includes(d.votacion), `sino la apertura de la Votación, el ${d.votacion}, que sella el censo`);

  ok(await hasta('Publicación') === 'Publicación', 'pasado ese día, la Publicación');
  const fijado = () => svc(page, (s) => !!s.comicio(s.comicioActivo()).congelacion);
  ok(!await fijado(), 'y su censo aún no se ha fijado');
  ok(await hasta('Votación') === 'Votación', 'hasta que se abre la Votación');
  ok(await fijado(), 'que lo fija');
});

await seccion('Cada paso de la fila deja el foco en el siguiente', enLaColaConUnAlta(), async (page) => {
  // Cada acto cambia los botones de la fila; el foco no debe volver al principio
  // de la página, o quien usa el teclado recorrería la cola entera.
  const uno = DE_VISITA;
  // Detrás, el Anfitrión, de vuelta en la cola como tras agotar sus intentos:
  // su código se emite, aunque su alta no se decline.
  const dos = await svc(page, (s) => {
    const yo = s.miNombre();
    const otro = s.censoDeLaCasa().map(u => u.nombre).find(n => n !== yo && s.cuentasDe(s.casaActiva())[n]?.rol === 'Anfitrión');
    s.enMiembro(s.casaActiva(), otro, m => ({ ...m, alta: { estado: 'PENDIENTE' } }));
    return otro;
  });
  await quieto(page);
  const fila = (n) => page.locator(`tr[data-fila="${n}"]`);
  // Al oído, lo que recibe el foco en una fila dice de quién es.
  const foco = () => page.evaluate(() => {
    const a = document.activeElement, fila = a.closest('tr')?.getAttribute('data-fila');
    return { en: `${fila ?? '—'} · ${a.getAttribute('data-paso') ?? a.tagName}`,
             anonimo: !!fila && !(a.getAttribute('aria-label') ?? a.textContent).includes(fila) };
  });
  const paso = async (accion, esperado, que) => {
    await accion(); await asentado(page, 200);
    const f = await foco();
    ok(f.en === esperado && !f.anonimo, `${que}: ${f.en}${f.anonimo ? ', que no dice de quién es' : ''}`);
  };
  await paso(() => fila(uno).getByRole('button', { name: 'Emitir código' }).click(), `${uno} · confirmar`, 'pedir el código lleva a confirmarlo');
  await paso(() => fila(uno).getByRole('button', { name: 'No, dejar el alta en la cola' }).click(), `${uno} · generar`, 'desistir vuelve a «Emitir código»');
  await paso(() => page.keyboard.press('Enter'), `${uno} · confirmar`, 'Intro vuelve a pedirlo');
  await paso(() => page.keyboard.press('Escape'), `${uno} · generar`, 'y Escape desiste igual');
  await paso(() => fila(uno).getByRole('button', { name: 'Declinar' }).click(), `${uno} · motivo`, 'declinar lleva al motivo');
  await paso(() => page.keyboard.press('Escape'), `${uno} · declinar`, 'Escape en el motivo vuelve a «Declinar»');
  await paso(async () => { await fila(uno).getByRole('button', { name: 'Declinar' }).click(); await asentado(page, 200);
    await page.keyboard.press('Tab'); await page.keyboard.press('Escape'); },
    `${uno} · declinar`, 'y también desde su botón, fuera del campo');
  await paso(async () => { await fila(uno).getByRole('button', { name: 'Declinar' }).click(); await asentado(page, 200);
    await page.keyboard.type('Prueba de foco'); await page.keyboard.press('Enter'); },
    `${uno} · devolver`, 'declinada, el foco queda en «Devolver a la cola»');
  await paso(() => page.keyboard.press('Enter'), `${uno} · generar`, 'y devuelta, otra vez en «Emitir código»');
  await paso(async () => { await page.keyboard.press('Enter'); await asentado(page, 150); await page.keyboard.press('Enter'); },
    `${dos} · generar`, 'emitido el código, el foco pasa al siguiente de la cola');
  await paso(async () => { await page.keyboard.press('Enter'); await asentado(page, 150); await page.keyboard.press('Enter'); },
    '— · INPUT', 'y emitido el último, al buscador: no queda nadie');
});

await seccion('Intro mantenida no encadena actos', enLaColaConUnAlta(), async (page) => {
  // El navegador pulsa lo enfocado con cada repetición de la tecla, y cada paso
  // de la fila lleva el foco a otro botón que actúa: «Emitir código», a la
  // pregunta que lo emite; el motivo, a «Devolver a la cola». Mantenida, la
  // tecla cuenta una vez, y las repeticiones no pulsan nada.
  const fila = page.locator(`tr[data-fila="${DE_VISITA}"]`);
  const estado = () => svcCon(page, (s, quien) => ({ alta: s.cuentasDe(s.casaActiva())[quien].estado, actas: s.registro().length }), DE_VISITA);
  // La primera pulsación, y cuatro repeticiones con la pantalla ya repintada,
  // como un teclado que repite: cada una, dos fotogramas después de la anterior.
  const mantenerIntro = async () => {
    await page.keyboard.down('Enter'); await dosFotogramas(page);
    for (let i = 0; i < 4; i++) { await page.keyboard.down('Enter'); await dosFotogramas(page); }
    await page.keyboard.up('Enter'); await dosFotogramas(page);
  };
  const antes = await estado();
  await fila.getByRole('button', { name: 'Emitir código' }).focus();
  await mantenerIntro();
  const trasEmitir = await estado();
  ok(trasEmitir.alta === 'PENDIENTE' && trasEmitir.actas === antes.actas
     && await fila.locator('[data-paso="confirmar"]').count() === 1,
     `mantenida en «Emitir código», pregunta y no emite: la repetición no pulsa «Sí, emitir el código» (${trasEmitir.alta})`);
  await page.keyboard.press('Escape'); await asentado(page, 200);
  await fila.getByRole('button', { name: 'Declinar' }).click(); await asentado(page, 200);
  await page.keyboard.type('No consta');
  await mantenerIntro();
  const trasDeclinar = await estado();
  ok(trasDeclinar.alta === 'RECHAZADA' && trasDeclinar.actas === antes.actas + 1,
     `y en el motivo, declina una vez: ni devuelve el alta a la cola, ni la coteja, ni pasa a la siguiente (actas nuevas: ${trasDeclinar.actas - antes.actas})`);

  // Con un método de entrada (kana a kanji, dictado), Intro elige lo que se
  // forma y Escape lo descarta: ni cotejan ni cierran el campo. Con el alta
  // devuelta a la cola.
  console.log('\n— Mientras se compone texto, Intro y Escape son de la composición —');
  await page.keyboard.press('Enter'); await asentado(page, 200);
  const componer = (campo, key) => campo.dispatchEvent('keydown', { key, code: key, isComposing: true });

  await fila.getByRole('button', { name: new RegExp(`^(Cotejar|Corregir) el vínculo de ${DE_VISITA}$`) }).click(); await asentado(page, 200);
  const vinculo = fila.locator('[data-paso="vinculo"]');
  ok(await vinculo.getAttribute('enterkeyhint') === 'done', 'en el teléfono, la tecla Intro del campo del vínculo dice que acaba: coteja');
  await vinculo.fill('Secretaría');
  await componer(vinculo, 'Enter'); await ventana(page, 200, 'Intro a medio componer no coteja el vínculo');
  ok(await vinculo.count() === 1 && await vinculo.inputValue() === 'Secretaría', 'Intro a medio componer no coteja el vínculo');
  await componer(vinculo, 'Escape'); await ventana(page, 200, 'Escape a medio componer no cierra el campo');
  ok(await vinculo.count() === 1, 'ni Escape cierra el campo');
  await vinculo.press('Escape'); await asentado(page, 200);
  ok(await vinculo.count() === 0, 'y fuera de la composición, Escape desiste como siempre');
  await fila.getByRole('button', { name: new RegExp(`^(Cotejar|Corregir) el vínculo de ${DE_VISITA}$`) }).click(); await asentado(page, 200);
  await fila.getByRole('button', { name: 'Cotejar vínculo' }).focus(); await page.keyboard.press('Escape'); await asentado(page, 200);
  ok(await vinculo.count() === 0, 'también desde sus botones, fuera del campo');

  await fila.getByRole('button', { name: 'Declinar' }).click(); await asentado(page, 200);
  const motivo = fila.locator('[data-paso="motivo"]');
  ok(await motivo.getAttribute('enterkeyhint') === 'done', 'y la del motivo, también: declina');
  await motivo.fill('No consta');
  await componer(motivo, 'Enter'); await ventana(page, 200, 'Intro a medio componer no declina');
  ok(await motivo.count() === 1 && await svc(page, (s) => !Object.values(s.cuentasDe(s.casaActiva())).some(e => e.estado === 'RECHAZADA' && e.motivo === 'No consta')),
     'Intro a medio componer tampoco declina el alta');
  await motivo.press('Enter'); await asentado(page, 200);
  ok(await motivo.count() === 0 && await svc(page, (s) => Object.values(s.cuentasDe(s.casaActiva())).some(e => e.estado === 'RECHAZADA' && e.motivo === 'No consta')),
     'y fuera de ella, Intro la declina con su motivo');
});

await seccion('Cada recuento de la cola deja ver solo lo suyo', enLaCola('Verificación'), async (page) => {
  const total = await page.locator('tbody tr').count();
  const pendientes = page.locator('button[data-solo="PENDIENTE"]');
  const n = Number((await pendientes.innerText()).match(/\d+/)[0]);
  ok(await pendientes.getAttribute('aria-pressed') === 'false', `«${n} por cotejar» es un botón, sin pulsar`);
  await pendientes.click(); await quieto(page);
  const filas = await page.locator('tbody tr').count();
  // Cada fila, con la chapa de su estado: «Pendiente».
  const estados = await page.locator('tbody tr').evaluateAll((trs) => trs.map((tr) => [...tr.querySelectorAll('[data-chapa]')]
    .map((c) => c.dataset.chapa).find((c) => ['pendiente', 'codigo-emitido', 'verificada', 'declinada'].includes(c)) ?? ''));
  ok(filas === n && estados.every(e => e === 'pendiente'), `pulsado, la cola enseña solo las ${n} por cotejar (de ${total})`
     + (estados.every(e => e === 'pendiente') ? '' : `; con las chapas ${estados.join(', ')}`));
  ok(await pendientes.getAttribute('aria-pressed') === 'true', 'y se queda pulsado');
  ok(/solo las que están por cotejar\.$/.test(await page.locator('#buscar-cola-resultado').innerText()), 'y el recuento de la búsqueda lo dice');
  // La palabra que sobra se busca dentro de lo filtrado: si no, la sugerencia
  // prometería a alguien que el filtro esconde.
  const [escondida, pendiente] = await comp(page, (c) => [
    c.filas().find(r => r.cuenta.estado !== 'PENDIENTE')?.nombre, c.filas().find(r => r.cuenta.estado === 'PENDIENTE')?.nombre], 'app-verificacion');
  const buscar = page.locator('#buscar-cola');
  const resultado = page.locator('#buscar-cola-resultado');
  await buscar.fill(`${escondida} xqzw`); await asentado(page, 300);
  ok(/^Se ven 0 de/.test(await resultado.innerText()) && !/Sin «xqzw»/.test(await resultado.innerText()) && await page.locator('[data-sin-palabra]').count() === 0,
     `buscando a ${escondida}, que el filtro esconde, no se ofrece quitar «xqzw»: ${await resultado.innerText()}`);
  await buscar.fill(`${pendiente} xqzw`); await asentado(page, 300);
  ok(/Sin «xqzw» saldría 1\./.test(await resultado.innerText()), `buscando a ${pendiente}, que sí deja ver, se ofrece: ${await resultado.innerText()}`);
  await page.locator('[data-sin-palabra]').click(); await asentado(page, 300);
  ok(await page.locator('tbody tr[data-fila]').count() === 1, 'y al aceptarlo sale la fila prometida');
  await buscar.fill(''); await asentado(page, 300);
  const espera = page.locator('button[data-solo="CODIGO_EMITIDO"]');
  await espera.click(); await quieto(page);
  ok(await espera.getAttribute('aria-pressed') === 'true' && await pendientes.getAttribute('aria-pressed') === 'false',
     'pulsar el de las que esperan activación cambia de filtro: uno a la vez');
  await espera.click(); await quieto(page);
  ok(await page.locator('tbody tr').count() === total, 'y otra pulsación suelta el filtro: vuelve la cola entera');
  // Las despachadas también se cuentan y se filtran, sin recorrer las
  // pendientes.
  const verificadas = page.locator('button[data-solo="VERIFICADA"]');
  const v = Number((await verificadas.innerText()).match(/\d+/)[0]);
  await verificadas.click(); await quieto(page);
  const sus = await page.locator('tbody tr').allInnerTexts();
  ok(sus.length === v && sus.every(t => /Activada/i.test(t)) && /solo las activadas\.$/.test(await page.locator('#buscar-cola-resultado').innerText()),
     `«${v} activadas» deja ver solo esas, y el recuento de la búsqueda lo dice`);
  await verificadas.click(); await quieto(page);

  console.log('\n— La fila propia se tiñe entera, también su celda clavada —');
  // En pantalla ancha la columna de la acción se clava opaca, y no ha de tapar
  // el tinte de la fila propia.
  await alAncho(page, 1280, 900);
  const d = await page.evaluate(() => {
    const fondo = (tr) => getComputedStyle(tr.querySelector('td:last-child')).backgroundImage;
    const propia = document.querySelector('tbody tr[data-propia]');
    const otra = document.querySelector('tbody tr[data-fila]:not([data-propia])');
    return { propia: propia && fondo(propia), otra: otra && fondo(otra),
             clavada: propia && getComputedStyle(propia.querySelector('td:last-child')).position };
  });
  ok(d.clavada === 'sticky', 'la celda de la acción está clavada');
  ok(/gradient/.test(d.propia ?? '') && d.otra === 'none', 'y la de la fila propia lleva su tinte, que las demás no');
});

// Al pasar el ratón, la fila se realza, y su celda clavada, opaca, lo repite
// (styles.css): sin la regla, se quedaría en el tono de la página, de otro
// color que el resto de la fila. Con el ratón sobre una fila ajena, en los dos
// temas, en la cola y en Permisos.
console.log('\n— Y al pasar por una fila ajena, su celda clavada sigue el realce —');
{
  // El fondo que se ve: el suyo o el del primer antepasado opaco, con los
  // translúcidos fundidos.
  const FONDOS = conColores(({ fondoDe }, tr) => {
    const fondo = (el) => fondoDe(el).slice(0, 3).map(Math.round).join(',');
    const celdas = [...tr.querySelectorAll(':scope > td')];
    return { fila: fondo(celdas[0]), clavada: fondo(celdas.at(-1)), posicion: getComputedStyle(celdas.at(-1)).position };
  });
  for (const [quien, fase, ruta, fila] of [
    ['Gestor', 'Verificación', '/#/verificacion', 'tbody tr[data-fila]:not([data-propia])'],
    ['Anfitrión', 'Votación', '/#/permisos', '.accion-fija tbody tr:not([data-propia]):has(> td:last-child:not([colspan]))']]) {
    const page = await ir(quien, fase, ruta, { viewport: { width: 1280, height: 900 } });
    const tr = page.locator(fila).first();
    await tr.scrollIntoViewIfNeeded();
    for (const tema of ['claro', 'oscuro']) {
      await page.evaluate((t) => document.documentElement.classList.toggle('dark', t === 'oscuro'), tema);
      await page.mouse.move(1, 1); await transicionesAcabadas(page);
      const quieta = await tr.evaluate(FONDOS);
      await tr.locator('td').first().hover(); await transicionesAcabadas(page);
      const pasada = await tr.evaluate(FONDOS);
      ok(pasada.posicion === 'sticky' && pasada.fila !== quieta.fila && pasada.clavada === pasada.fila,
         `${ruta.slice(3)}, en tema ${tema}: con el ratón en una fila ajena, su celda clavada toma el realce de la fila (${pasada.clavada}, y la fila, ${pasada.fila}; sin pasar, ${quieta.fila})`);
    }
    await page.close();
  }
}

await seccion('La cola, por tramos: lo urgente arriba y el resto a un botón', enLaCola('Votación'), async (page) => {
  // La única casa con más de un tramo es la del comicio en Votación.
  const total = Number((await page.locator('#buscar-cola-resultado').innerText()).match(/de (\d+)/)[1]);
  const filas = () => page.locator('tbody tr[data-fila]').count();
  ok(total > 25 && await filas() === 25, `de ${total} cuentas, la cola enseña 25 de entrada`);
  const mas = page.locator('[data-ver-mas-cola]');
  ok((await mas.innerText()).toLowerCase().includes(`25 de ${total}`), 'y el botón dice cuántas van de cuántas');
  const ultima = (await page.locator('tbody tr[data-fila]').nth(24).getAttribute('data-fila'));
  await mas.press('Enter'); await quieto(page);
  ok(await filas() === Math.min(50, total), 'pulsarlo trae el tramo siguiente');
  ok(await page.evaluate(() => document.activeElement?.matches('tbody tr[data-fila]') && document.activeElement.previousElementSibling?.getAttribute('data-fila')) === ultima,
     'y el foco pasa a la primera fila nueva, justo debajo de la última que se veía');
  // Con tope: si el botón no se fuera, la vuelta no acabaría hasta el plazo
  // del ejecutor, sin decir por qué. Los tramos son de 25.
  for (let vueltas = Math.ceil(total / 25); vueltas > 0 && await mas.count(); vueltas--) { await mas.click(); await quieto(page); }
  ok(await filas() === total && await mas.count() === 0, 'hasta enseñarlas todas, y entonces el botón se va');
  // Recargar la deja como estaba (`Historial`); una visita nueva empieza por
  // el primer tramo.
  await page.reload(); await quieto(page);
  ok(await filas() === total, 'recargar la deja como estaba, con la cola entera');
  await page.goto(URL + '/#/panel'); await quieto(page);
  await page.goto(URL + '/#/verificacion'); await quieto(page);
  ok(await filas() === 25, 'y una visita nueva empieza otra vez por las 25 primeras');
  // El buscador encuentra también fuera del tramo.
  const lejos = await svc(page, (s) => s.censoDeLaCasa().map(u => u.nombre));
  const nombres = await page.locator('tbody tr[data-fila]').evaluateAll(t => t.map(e => e.getAttribute('data-fila')));
  const fuera = lejos.find(n => !nombres.includes(n));
  await page.locator('#buscar-cola').fill(fuera); await quieto(page);
  ok(await page.locator(`tbody tr[data-fila="${fuera}"]`).count() === 1, `el buscador encuentra a ${fuera}, que caía fuera del tramo`);

  // Buscar o filtrar es otra lista, y empieza por su primer tramo, como las
  // demás listas: con dos tramos a la vista, la búsqueda que responde de más,
  // vaciarla y pulsar un recuento enseñan otra vez 25.
  const responden = async () => Number((await page.locator('#buscar-cola-resultado').innerText()).match(/(?:Responden?|Se ven?) (\d+)/)[1]);
  await page.locator('#buscar-cola').fill(''); await quieto(page);
  await mas.click(); await quieto(page);
  ok(await filas() === Math.min(50, total), 'con el segundo tramo a la vista,');
  await page.locator('#buscar-cola').fill('a'); await quieto(page);
  const conA = await responden();
  ok(conA > 25 && await filas() === 25, `buscar vuelve al primer tramo: de ${conA} que responden, 25`);
  await mas.click(); await quieto(page);
  await page.locator('#buscar-cola').fill(''); await quieto(page);
  ok(await filas() === 25, 'y vaciar la búsqueda, también');
  await mas.click(); await quieto(page);
  const verificadas = page.locator('button[data-solo="VERIFICADA"]');
  await verificadas.click(); await quieto(page);
  const v = await responden();
  ok(await filas() === Math.min(25, v), `y pulsar un recuento, también: de ${v} activadas, ${Math.min(25, v)}`);
});

await seccion('El filtro de un recuento se va con su último caso, y no vuelve solo', comoGestor('Verificación'), async (page) => {
  // Al resolverse el último caso del estado filtrado, el recuento desaparece y
  // la cola vuelve entera. Si después otra cuenta llega a ese estado, el filtro
  // no se vuelve a poner: lo pone quien pulsa el recuento. En la Coral, que
  // tiene gente de sobra.
  // Una sola por cotejar: las que ya esperaban, cotejadas.
  const [uno, dos] = await svc(page, (s) => {
    const yo = s.miNombre();
    const otros = s.censoDeLaCasa().map(u => u.nombre).filter(n => n !== yo).slice(0, 2);
    s.enCasa(s.casaActiva(), _c => ({ ..._c, miembros: _c.miembros.map(m =>
      m.nombre === otros[0] ? { ...m, alta: { estado: 'PENDIENTE' } }
        : m.alta?.estado === 'PENDIENTE' ? { ...m, alta: { estado: 'VERIFICADA', cotejadaPor: yo, activada: Date.UTC(2026, 8, 1, 10) } } : m) }));
    return otros;
  });
  await page.goto(URL + '/#/verificacion'); await quieto(page);
  const total = await page.locator('tbody tr[data-fila]').count();
  const pendientes = page.locator('button[data-solo="PENDIENTE"]');
  ok(await pendientes.count() === 1 && /\b1\b/.test(await pendientes.innerText()), `con una sola cuenta por cotejar, la de ${uno}`);
  await pendientes.click(); await quieto(page);
  ok(await page.locator('tbody tr[data-fila]').count() === 1, 'su recuento deja ver solo esa');
  await svc(page, (s) => {
    const yo = s.miNombre();
    const n = Object.entries(s.cuentasDe(s.casaActiva())).find(([, e]) => e.estado === 'PENDIENTE')[0];
    s.enMiembro(s.casaActiva(), n, m => ({ ...m, alta: { estado: 'VERIFICADA', cotejadaPor: yo, activada: Date.UTC(2026, 8, 1, 10) } }));
  });
  await quieto(page);
  ok(await pendientes.count() === 0 && await page.locator('tbody tr[data-fila]').count() === total,
     'resuelta, el recuento se va y la cola vuelve entera');
  await svc(page, (s) => {
    const yo = s.miNombre();
    const n = s.censoDeLaCasa().map(u => u.nombre).filter(x => x !== yo)[1];
    s.enMiembro(s.casaActiva(), n, m => ({ ...m, alta: { estado: 'PENDIENTE' } }));
  });
  await quieto(page);
  ok(await pendientes.count() === 1 && await pendientes.getAttribute('aria-pressed') === 'false'
     && await page.locator('tbody tr[data-fila]').count() === total,
     `y cuando ${dos} vuelve a la cola, su recuento sale sin pulsar: la cola sigue entera`);
});

// El vínculo decide en qué comicios se entra, y el ámbito lo compara letra a
// letra: «cuerda de sopranos» dejaría a Berta fuera de un comicio de la «Cuerda
// de sopranos», y el ámbito ofrecería dos botones para lo mismo. El cotejo lo
// toma con la escritura de la casa, y el aviso lo dice.
await seccion('Un vínculo con otras mayúsculas o tildes es el que ya tiene la casa', comoGestor('Verificación'), async (page) => {
  // Tomás Vela, en la Coral
  const d = await svc(page, (s) => {
    const r = s.cotejarVinculo('Berta Nogal', '  cuerda de  SOPRANOS ');
    return { r, berta: s.censoDeLaCasa().find(u => u.nombre === 'Berta Nogal').vinculo,
             acta: s.registro().slice(-1)[0].accion,
             botones: s.vinculosDeLaCasa().filter(v => v.toLowerCase() === 'cuerda de sopranos') };
  });
  ok(d.r === 'ok' && d.berta === 'Cuerda de sopranos',
     `cotejar «cuerda de SOPRANOS» guarda el de la casa: «${d.berta}»`);
  ok(d.acta === 'Coteja el vínculo de Berta Nogal: Cuerda de sopranos' && d.botones.length === 1,
     'con esa escritura en el acta, y el ámbito sigue ofreciendo un solo botón para él');
  // Por la pantalla, el aviso dice con qué escritura quedó.
  await page.goto(URL + '/#/verificacion'); await quieto(page);
  const fila = page.locator('tbody tr[data-fila="Aurelio Fresneda"]');
  await fila.getByRole('button', { name: 'Cotejar el vínculo de Aurelio Fresneda' }).click(); await asentado(page, 300);
  await fila.locator('[data-paso="vinculo"]').fill('dirección  MUSICAL'); await fila.locator('[data-paso="vinculo"]').press('Enter');
  await asentado(page, 400);
  const avisos = await page.locator('app-verificacion [role="status"]').allInnerTexts();
  ok(avisos.some((t) => t.includes('Vínculo de Aurelio Fresneda cotejado como lo escribe la casa: Dirección musical.'))
     && await svc(page, (s) => s.censoDeLaCasa().find(u => u.nombre === 'Aurelio Fresneda').vinculo) === 'Dirección musical',
     'y por la pantalla, el aviso dice que quedó con la escritura de la casa');
});

// Mientras se corrige el vínculo de una fila, su código no se emite: cotejaría
// el declarado, no el que se está escribiendo.
await seccion('Con el vínculo a medio corregir, la fila no emite código', enLaCola('Verificación'), async (page) => {   // Tomás Vela, en la Coral
  const fila = page.locator('tbody tr[data-fila="Berta Nogal"]');
  const emitir = fila.locator('[data-paso="generar"]');
  ok(await emitir.count() === 1, 'Berta Nogal, en la cola, puede recibir su código');
  await fila.getByRole('button', { name: 'Cotejar el vínculo de Berta Nogal' }).click(); await asentado(page, 300);
  ok(await emitir.count() === 0, 'pero con su vínculo abierto, «Emitir código» no está');
  await fila.getByRole('button', { name: 'Cancelar' }).first().click(); await asentado(page, 300);
  ok(await emitir.count() === 1, 'y vuelve al cerrarlo');
  // Desistir devuelve el foco al botón que abrió el campo, también «Cotejar»,
  // el de una fila sin vínculo cotejado, y no al principio de la página.
  const enCotejar = () => page.evaluate(() => document.activeElement?.getAttribute('aria-label'));
  ok(await enCotejar() === 'Cotejar el vínculo de Berta Nogal', `con el foco en «Cotejar», de vuelta (${await enCotejar()})`);
  await fila.getByRole('button', { name: 'Cotejar el vínculo de Berta Nogal' }).click(); await asentado(page, 300);
  await page.keyboard.press('Escape'); await asentado(page, 300);
  ok(await enCotejar() === 'Cotejar el vínculo de Berta Nogal', 'y con Escape, igual');

  // Declinar con el filtro «por cotejar» saca la fila de la vista: el foco va al
  // buscador, como en Permisos, y no al principio de la página.
  console.log('\n— Lo que un filtro saca de la vista no se lleva el foco —');
  const porCotejar = page.locator('[data-solo="PENDIENTE"]');
  await porCotejar.click(); await asentado(page, 300);
  const otra = page.locator('tbody tr[data-fila]').filter({ has: page.locator('[data-paso="declinar"]') }).first();
  const quien = await otra.getAttribute('data-fila');
  await otra.locator('[data-paso="declinar"]').click(); await asentado(page, 200);
  await page.keyboard.type('Prueba de foco'); await page.keyboard.press('Enter'); await asentado(page, 400);
  const foco = await page.evaluate(() => document.activeElement?.id || document.activeElement?.tagName);
  ok(await porCotejar.count() === 1 && await page.locator(`tbody tr[data-fila="${quien}"]`).count() === 0 && foco === 'buscar-cola',
     `declinada ${quien} con «por cotejar» puesto, su fila sale de la vista y el foco va al buscador (${foco})`);
});

// A quien pierde su código se le emite otro, que anula el anterior: la cola lo
// ofrece en la fila con el código emitido, con la misma confirmación que
// emitirlo. Dictar el mismo no serviría si lo vio otra persona.
await seccion('Reemitir un código, por la pantalla', comoGestor('Votación'), async (page) => {   // la Gestora del Ateneo
  const antes = await svc(page, (s) => s.estadoDeLaCuenta('Juan Bonito Bueno'));
  ok(antes.estado === 'CODIGO_EMITIDO' && antes.codigo === '123456', `Juan Bonito Bueno espera con el código ${antes.codigo}`);
  await page.goto(URL + '/#/verificacion'); await quieto(page);
  await page.locator('#buscar-cola').fill('Juan Bonito'); await asentado(page, 300);
  const fila = page.locator('tbody tr[data-fila="Juan Bonito Bueno"]');
  await fila.getByRole('button', { name: 'Reemitir código para Juan Bonito Bueno' }).click(); await asentado(page, 300);
  const confirmar = fila.getByRole('button', { name: 'Sí, reemitir el código para Juan Bonito Bueno', exact: true });
  ok(await confirmar.count() === 1 && await confirmar.evaluate((b) => b === document.activeElement),
     'reemitir pide confirmar el cotejo, con el foco en la pregunta, como emitir');
  await confirmar.click(); await asentado(page, 400);
  const despues = await svc(page, (s) => ({ cuenta: s.estadoDeLaCuenta('Juan Bonito Bueno'),
    acta: s.registro().slice(-1)[0]?.accion }));
  ok(despues.cuenta.estado === 'CODIGO_EMITIDO' && /^\d{6}$/.test(despues.cuenta.codigo) && despues.cuenta.codigo !== antes.codigo,
     `y emite otro (${despues.cuenta.codigo}), que anula el ${antes.codigo}`);
  ok(despues.acta === 'Emite código personal para Juan Bonito Bueno', 'con su acta, sin el código');
  const aviso = await page.locator('app-verificacion [role="status"]').allInnerTexts();
  ok(aviso.some((t) => t.includes(`Código ${despues.cuenta.codigo} reemitido para Juan Bonito Bueno: el anterior ya no sirve.`)),
     'el aviso dice que es una reemisión, y que el anterior ya no sirve');
  ok(await fila.getByRole('button', { name: 'Reemitir código para Juan Bonito Bueno' }).evaluate((b) => b === document.activeElement),
     'y el foco vuelve al botón de su fila, que sigue ahí');
});

// Quien coteja sin haber activado su cuenta no avala la de nadie: el servicio
// lo rechaza, y la cola no le ofrece lo que se le negaría, sino su tarjeta.
await seccion('Con la cuenta propia por activar, la cola no ofrece lo que se negaría', comoGestor('Registro'), async (page) => {
  // Pendiente de cotejo, la tarjeta dice a quién acudir, hasta cuándo cuenta
  // para este comicio y por qué sin código no se coteja. Nombra el código: tras
  // el plazo, «él» se leería como el comicio o el vínculo.
  await svc(page, (s) => {
    const yo = s.miNombre();
    s.enMiembro(s.casaActiva(), yo, m => ({ ...m, alta: { estado: 'PENDIENTE' } }));
  });
  await page.goto(URL + '/#/verificacion'); await quieto(page);
  const pendiente = (await page.locator('app-verificacion app-activar-cuenta').innerText()).replace(/\s+/g, ' ');
  const plazo = pendiente.slice(Math.max(0, pendiente.indexOf('La Votación se abrirá')));
  ok(/^La Votación se abrirá .* y el ámbito de este comicio te alcanza, entrarás en su censo\. Sin tu código no se coteja: /.test(plazo) && !/Sin él/.test(pendiente),
     `pendiente de cotejo, la tarjeta nombra el código tras el plazo: «${plazo.slice(0, 220)}…»`);
  // La Gestora, con su cuenta aún por activar, como quien acaba de recibir su
  // nombramiento.
  await svc(page, (s) => {
    const yo = s.miNombre();
    s.enMiembro(s.casaActiva(), yo, m => ({ ...m,
      alta: { estado: 'CODIGO_EMITIDO', codigo: '482913', emitidoPor: 'Lucía Méndez', emitido: Date.now() } }));
  });
  // Su Inicio, igual: lo que toca es activarla, y el «Ahora» de la cola espera.
  await page.goto(URL + '/#/panel-gestor'); await quieto(page);
  ok(await page.locator('app-inicio-gestor app-activar-cuenta [data-ahora]').count() === 1
     && await page.locator('app-inicio-gestor app-ahora').count() === 0,
     'su Inicio le pide activar la cuenta, sin el «Ahora» de la cola debajo');
  await page.goto(URL + '/#/verificacion'); await quieto(page);
  const cola = page.locator('app-verificacion table');
  const pasos = await cola.locator('[data-paso]').count();
  ok(pasos === 0, `la cola no ofrece ningún paso (${pasos}): ni emitir, ni declinar, ni devolver, ni cotejar`);
  const tarjeta = page.locator('app-verificacion app-activar-cuenta');
  ok(/Activa tu cuenta/.test(await tarjeta.innerText()) && /aquí mismo para poder cotejar las altas/.test(await tarjeta.innerText()),
     'sino la tarjeta para activar la suya, que dice para qué');
  await page.getByRole('textbox', { name: 'Código personal' }).fill('482913');
  await page.getByRole('button', { name: /Activar cuenta/ }).click(); await asentado(page, 1000);
  ok(await svc(page, (s) => s.estadoDeLaCuenta(s.miNombre()).estado) === 'VERIFICADA' && await cola.locator('[data-paso]').count() > 0,
     'y activada aquí mismo, la cola vuelve a ofrecer sus pasos');
});

await seccion('En la Clasificación, lo que el Gestor coteje cuenta para los comicios siguientes', comoGestor('Clasificación'), async (page) => {
  // Prioridades del barrio
  const quien = await svc(page, (s) => {
    const yo = s.miNombre();
    const n = s.censoDeLaCasa().map(u => u.nombre).find(x => x !== yo && s.estadoDeLaCuenta(x).estado === 'VERIFICADA' && s.estadoDeLaCuenta(x).rol === 'Participante');
    s.enMiembro(s.casaActiva(), n, m => ({ ...m, alta: { estado: 'PENDIENTE' } }));
    return n;
  });
  await page.goto(URL + '/#/panel-gestor'); await quieto(page);
  const ahora = (await page.locator('app-ahora [data-ahora]').first().textContent()).replace(/\s+/g, ' ').trim();
  ok(ahora.includes('El censo de este comicio ya se publicó: lo que cotejes ahora cuenta para los comicios de la casa que abran después su Votación.')
     && !/La Votación se abrirá|dentro de -|figuran? en él/.test(ahora),
     `con ${quien} en la cola, su «Ahora» no le da un plazo ya pasado: «${ahora.slice(0, 140)}…»`);
});

// Lo cotejado no cuenta solo para los comicios que la casa convoque: entra
// también en otro que ya esté en marcha, hasta que abra su Votación, y el
// «Ahora» del Gestor no le dice que ese cotejo pueda esperar.
await seccion('Con uno en la Votación, lo cotejado entra en el que sigue en la Publicación', comoGestor('Publicación'), async (page) => {
  // la Coral: pasada la fase, el Repertorio vota y la Junta publica
  await svc(page, (s) => s.viajarDias(s.diasDeFase()));
  await page.goto(URL + '/#/panel-gestor'); await quieto(page);
  const ahora = (await page.locator('app-ahora [data-ahora]').first().textContent()).replace(/\s+/g, ' ').trim();
  const d = await svc(page, (s) => {
    const este = s.comicioActivo(), otro = s.comiciosDeLaCasa().find(c => c.id !== este);
    const quien = s.censoDeLaCasa().find(u => u.cuenta.estado === 'PENDIENTE').nombre;
    const figura = (id) => s.censoDelComicio(id).some(u => u.nombre === quien);
    const antes = figura(este) || figura(otro.id), codigo = s.emitirCodigo(quien);
    return { quien, antes, codigo, fases: [s.fase(), otro.fase].join(), otro: otro.nombre, enEste: figura(este), enElOtro: figura(otro.id) };
  });
  ok(d.fases === 'Votación,Publicación' && d.codigo !== '' && !d.antes && !d.enEste && d.enElOtro,
     `con el censo de este ya fijado, la cuenta de ${d.quien}, al emitirle el código, entra en el de «${d.otro}», que sigue en la Publicación`);
  ok(ahora.includes('lo que cotejes ahora cuenta para los comicios de la casa que abran después su Votación.') && !/siguientes/.test(ahora),
     `y el «Ahora» lo decía antes de emitirlo: «${ahora.slice(ahora.indexOf('El censo de este')).slice(0, 150)}»`);
  // La sala en que se coteja, adonde lleva ese «Ahora», y la guía de la ayuda
  // dicen lo mismo.
  await page.goto(URL + '/#/verificacion'); await quieto(page);
  const enLaSala = await page.locator('app-como-se-hace').textContent();
  await page.goto(URL + '/#/ayuda'); await quieto(page);
  const enLaAyuda = await comp(page, (c) => c.guias.Gestor.map(f => f.a).join(' '), 'app-ayuda');
  const dichos = [enLaSala, enLaAyuda].map((t) => t.replace(/\s+/g, ' ').match(/Lo que cotej\S+ después cuenta para [^.]*\./)?.[0] ?? '—');
  ok(dichos.every((t) => t.endsWith('para los comicios de la casa que aún no hayan fijado el suyo.')),
     `y su sala y la ayuda, que cuenta en los que no han fijado su censo, y no en «los siguientes»: «${dichos.join('» y «')}»`);
});

// Quien entró cotejada en el censo fijado y agota los intentos de su código
// vuelve a la cola, pero sigue en ese censo: cotejada otra vez, vota en este
// comicio. El «Ahora» del Gestor no lo da por cosa de los siguientes.
await seccion('En la Votación, quien vuelve a la cola figurando en el censo fijado aún vota en este comicio',
  comoGestor('Votación'), async (page) => {   // la Gestora del Ateneo
  // Como al quinto fallo (`trasUnFallo`): a la cola, sin código.
  const anular = (n) => svcCon(page, (s, n) => { s.enMiembro(s.casaActiva(), n, m => ({ ...m, alta: { estado: 'PENDIENTE', codigoAnulado: Date.UTC(2026, 0, 1, 10) } })); }, n);
  const leer = async () => {
    await page.goto(URL + '/#/panel-gestor'); await quieto(page);
    return (await page.locator('app-ahora [data-ahora]').first().textContent()).replace(/\s+/g, ' ').trim();
  };
  const [uno, otro] = await svc(page, (s) => {
    const yo = s.miNombre(), fijado = s.comicio(s.comicioActivo()).congelacion.censo.map(f => f.fila);
    return s.censoDeLaCasaDe(s.casaActiva()).filter(u => u.nombre !== yo && fijado.includes(u.id) && s.estadoDeLaCuenta(u.nombre).rol === 'Participante'
      && ['VERIFICADA', 'CODIGO_EMITIDO'].includes(s.estadoDeLaCuenta(u.nombre).estado)).slice(0, 2).map(u => u.nombre);
  });
  const antes = await leer();
  ok(!/figuran? en él/.test(antes), `con la cola sin nadie del censo, no se dice: «${antes.slice(0, 120)}…»`);
  await anular(uno);
  const una = await leer();
  ok(una.includes(`El censo de este comicio ya se publicó: lo que cotejes ahora cuenta para los comicios de la casa que abran después su Votación. ${uno} ya figura en él: con un código nuevo, también vota en este. La votación se cerrará el `)
     && /dentro de \d/.test(una),
     `con ${uno} de vuelta en la cola, dice que aún vota en este comicio y hasta cuándo: «${una.slice(una.indexOf(uno), una.indexOf(uno) + 160)}…»`);
  await anular(otro);
  const dos = await leer();
  ok(dos.includes('Ya figuran en él 2 personas de la cola: con un código nuevo, también votan en este. La votación se cerrará el '),
     'y con dos, las cuenta');
});

await seccion('El código se anula al quinto intento fallido', ir('Participante', 'Votación'), async (page) => {
  // Juan Bonito Bueno, con la cuenta por activar
  const campo = page.getByLabel('Código personal').first();
  const errores = [];
  for (let i = 1; i <= 4; i++) {
    // Cada fallo deja el aviso con la misma forma, con otra cifra: se espera a
    // la cuenta del servicio, y a que se pinte.
    await campo.fill('999999'); await campo.press('Enter');
    await hastaQueElServicio(page, (s, quedan) => s.intentosDelCodigo() === quedan, 5 - i); await dosFotogramas(page);
    errores.push(await page.locator('[role="alert"]').first().innerText());
  }
  ok(/Te quedan 4 intentos: al agotarlos/.test(errores[0]) && /Te queda un intento: si fallas, el código se anula/.test(errores[3])
     && !/agotarlos/.test(errores[3]),
     `cada fallo dice cuántos intentos quedan, y con uno, que el siguiente fallo anula: «${errores[3]}»`);
  ok(await svc(page, (s) => s.estadoDeLaCuenta(s.miNombre()).estado) === 'CODIGO_EMITIDO', 'y cuatro no anulan nada');
  await campo.fill('999999'); await campo.press('Enter'); await asentado(page, 500);
  // El acta, en el registro como lo guarda el servicio: con el alta de vuelta en
  // la cola, su titular ya no lee la casa.
  const d = await svc(page, (s) => ({
    cuenta: s.estadoDeLaCuenta(s.miNombre()),
    acta: s.actasDe(s.comicioActivo()).slice(-1)[0],
    leeElRegistro: s.registro().length > 0,
    conElViejo: s.activarConCodigo('123456') === 'ok'
  }));
  ok(d.cuenta.estado === 'PENDIENTE' && !d.cuenta.codigo && !!d.cuenta.codigoAnulado,
     'el quinto anula el código: el alta vuelve a la cola, sin código');
  ok(d.acta?.actor === 'Juan Bonito Bueno' && /^Agota los intentos de su código personal/.test(d.acta.accion),
     `con su acta en el registro: «${d.acta?.accion}»`);
  ok(!d.leeElRegistro, '  y, sin cotejo, ya no lee el registro de la casa, como cualquier alta en la cola');
  ok(d.conElViejo === false, 'y el código anulado ya no activa la cuenta');
  const texto = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
  ok(/Tu código anterior quedó anulado tras cinco intentos fallidos/.test(texto),
     'la tarjeta lo explica y dice a quién acudir por otro');
  ok(await page.evaluate(() => document.activeElement !== document.body),
     'y el foco no se pierde con el campo que se fue');
});

// Quien entró cotejada en el censo fijado sigue en él aunque se anule su
// código: la sala de votación no le dice que el comicio no la incluye, ni
// retira la tarjeta con el foco dentro.
await seccion('Anulado el código en la sala de votación, con el censo ya fijado, sigue en él',
  ir('Participante', 'Votación', '/#/votar'), async (page) => {   // Juan Bonito Bueno, con la cuenta por activar
  const campo = page.getByLabel('Código personal').first();
  // Cada fallo deja la tarjeta con la misma forma, con otra cifra: se espera a
  // la cuenta del servicio, y a que se pinte.
  for (let i = 1; i <= 5; i++) {
    await campo.fill('999999'); await campo.press('Enter');
    await hastaQueElServicio(page, (s, quedan) => s.intentosDelCodigo() === quedan, 5 - i); await dosFotogramas(page);
  }
  const d = await svc(page, (s) => ({
    estado: s.estadoDeLaCuenta(s.miNombre()).estado,
    fijado: s.censoYaFijado(),
    dentro: s.censoDe(s.comicioActivo()).some(p => p.nombre === s.miNombre()),
    fuera: s.censoFijadoSinCotejo()
  }));
  ok(d.estado === 'PENDIENTE' && d.fijado && d.dentro && !d.fuera,
     'con el código anulado y el censo ya fijado, su fila sigue en él y no se le dice que quedó fuera');
  const sala = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
  const foco = await page.evaluate(() => {
    const a = document.activeElement;
    return a?.closest('app-activar-cuenta section') ? a.textContent.trim() : `fuera de la tarjeta, en ${a?.tagName ?? 'nada'}`;
  });
  ok(await page.locator('app-activar-cuenta section').count() === 1 && /Tu código anterior quedó anulado tras cinco intentos fallidos, y tu alta volvió a la cola/.test(sala)
     && !/Este comicio no te incluye/.test(sala),
     'la sala mantiene la tarjeta, que dice a quién acudir por otro código');
  ok(/^Escribir a/.test(foco), `y el foco pasa a su botón: «${foco}»`);
  await page.goto(URL + '/#/panel'); await quieto(page);
  const inicio = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
  ok(/La sala se abrirá cuando/.test(inicio) && !/fijó su censo al abrirse la Votación, sin tu cuenta/.test(inicio),
     'el Inicio le promete la sala en cuanto la coteje');
});

// Emitir y reemitir preguntan antes si se ha cotejado la identidad. Un doble
// clic a ritmo de persona deja la pregunta sin contestar: su segundo clic no
// emite, caiga donde caiga.
console.log('\n— Un doble clic en «Emitir código» o en «Reemitir código» solo pregunta —');
for (const [ancho, alto] of [[1400, 900], [390, 844]]) {
  const page = await ir('Gestor', 'Votación', null, { viewport: { width: ancho, height: alto } });   // la Gestora del Ateneo
  // Un alta en la cola: una cuenta cotejada que vuelve a estar pendiente.
  const nombre = await svc(page, (s) => {
    const yo = s.miNombre();
    const n = s.censoDeLaCasa().map(u => u.nombre).find(x => x !== yo && s.estadoDeLaCuenta(x).estado === 'VERIFICADA' && s.estadoDeLaCuenta(x).rol === 'Participante');
    s.enMiembro(s.casaActiva(), n, m => ({ ...m, alta: { estado: 'PENDIENTE' } }));
    return n;
  });
  await page.goto(URL + '/#/verificacion'); await quieto(page);
  await page.locator('#buscar-cola').fill(nombre); await asentado(page, 300);
  const emitir = page.getByRole('button', { name: `Emitir código para ${nombre}`, exact: true });
  const actas = () => svcCon(page, (s, n) => s.registro().filter(a => a.accion === `Emite código personal para ${n}`).length, nombre);
  const estado = () => svcCon(page, (s, n) => s.estadoDeLaCuenta(n).estado, nombre);
  const pregunta = page.locator('button[data-paso="confirmar"]');
  const antes = await actas();
  await dobleClic(page, emitir); await asentado(page, 400);
  ok(await estado() === 'PENDIENTE' && await actas() === antes && await pregunta.count() === 1,
     `a ${ancho} px, un doble clic en «Emitir código» para ${nombre} deja la pregunta, sin emitir (${await estado()})`);
  await pregunta.click(); await asentado(page, 400);
  ok(await estado() === 'CODIGO_EMITIDO' && await actas() === antes + 1, '  y contestada con un clic, emite');
  const reemitir = page.locator(`button[data-paso="reemitir"][aria-label="Reemitir código para ${nombre}"]`);
  await dobleClic(page, reemitir); await asentado(page, 400);
  ok(await actas() === antes + 1 && await pregunta.count() === 1,
     `  y uno en «Reemitir código» tampoco reemite: ${await actas() - antes} acta de código, y la pregunta a la espera`);
  await page.close();
}

// Ni devuelve dos altas: la fila se va, y la declinada siguiente sube a su
// sitio con su botón bajo el puntero. Cada devolución es un acta.
await seccion('Un doble clic en «Devolver a la cola» devuelve una', enLaCola('Votación'), async (page) => {
  await svc(page, (s) => s.censoDeLaCasa().filter((u) => u.cuenta.rol === 'Participante').slice(0, 2).forEach((u) =>
    s.enMiembro(s.casaActiva(), u.nombre, (m) => ({ ...m, alta: { estado: 'RECHAZADA', declinadaPor: 'Otro', declinada: Date.UTC(2026, 0, 1, 10), motivo: 'x' } }))));
  await page.locator('button[data-solo="RECHAZADA"]').click(); await asentado(page, 300);
  const devolver = page.locator('button[data-paso="devolver"]');
  const antes = await devolver.count();
  await dobleClic(page, devolver.first()); await asentado(page, 400);
  const actas = await svc(page, (s) => s.registro().filter((a) => a.accion.startsWith('Devuelve a la cola')).length);
  ok(antes === 2 && await devolver.count() === 1 && actas === 1, `de ${antes} declinadas queda ${await devolver.count()}, con ${actas} acta`);
});

// La cola más larga, la del Ateneo, con sus dos altas por cotejar: Andrés
// Ortega y Sofía Navarro, que declaró «Comunicación». Cada regla la explica un
// comentario de `verificacion.component.ts`; aquí se prueba.
await seccion('La cola va por urgencia y, dentro de cada estado resuelto, por orden de lectura; ningún recuento sale a cero',
  enLaCola('Votación'), async (page) => {   // la Gestora del Ateneo
  // Las altas por cotejar, primero las que entrarían en un censo que se fija
  // antes y, a igual plazo, las que llevan más tiempo esperando (`urgencia`).
  // Lo demás, por `ordenLegible`, el del censo publicado: un nombre con tilde
  // inicial va con su letra, y no detrás de la zeta, como lo pondría el código
  // de carácter.
  const filas = await comp(page, (c) => c.filas().map(r => ({ nombre: r.nombre, estado: r.cuenta.estado })), 'app-verificacion');
  const urgencia = new Map(await comp(page, (c) => [...c.urgencia()], 'app-verificacion'));
  const plazo = (n) => urgencia.get(n)?.censoSeFija ?? Infinity, espera = (n) => urgencia.get(n)?.espera ?? Infinity;
  const fuera = filas.slice(1).filter((f, i) => {
    const a = filas[i];
    if (f.estado !== a.estado) return false;
    if (f.estado === 'PENDIENTE' && (plazo(a.nombre) !== plazo(f.nombre) || espera(a.nombre) !== espera(f.nombre))) {
      return plazo(a.nombre) > plazo(f.nombre) || (plazo(a.nombre) === plazo(f.nombre) && espera(a.nombre) > espera(f.nombre));
    }
    return a.nombre.localeCompare(f.nombre, 'es') > 0;
  });
  const conTilde = filas.filter(f => /^[ÁÉÍÓÚ]/.test(f.nombre)).map(f => f.nombre);
  ok(filas.length > 60 && conTilde.length >= 3 && fuera.length === 0,
     `las ${filas.length} van por urgencia y, dentro de cada estado resuelto, por orden de lectura, con ${conTilde.join(', ')} en su letra`
     + (fuera.length ? `; fuera de sitio: ${fuera.map(f => f.nombre).join(', ')}` : ''));
  // Ninguna de las dos entraría en la Comisión de local, la que aún fija su
  // censo, así que va delante la que lleva más tiempo esperando: Sofía
  // Navarro se dio de alta un día antes que Andrés Ortega.
  const pendientes = filas.filter(f => f.estado === 'PENDIENTE').map(f => f.nombre);
  ok(pendientes.join() === 'Sofía Navarro,Andrés Ortega' && plazo('Sofía Navarro') === Infinity && plazo('Andrés Ortega') === Infinity,
     `  sin un censo por fijar que las alcance, por lo que llevan esperando: ${pendientes.join(', ')}`);
  const vistas = await page.locator('tbody tr[data-fila]').evaluateAll(t => t.map(e => e.getAttribute('data-fila')));
  ok(vistas.length === 25 && vistas.join() === filas.slice(0, 25).map(f => f.nombre).join(), 'y la tabla las pinta en ese orden');
  // Un recuento por estado con alguien: «0 declinadas» sería un botón que
  // vacía la cola.
  const recuentos = () => page.locator('button[data-solo]').evaluateAll(bs => bs.map(b => `${b.dataset.solo}: ${b.innerText.trim()}`));
  const hay = await recuentos();
  const presentes = new Set(filas.map(f => f.estado));
  ok(hay.length === presentes.size && hay.every(r => presentes.has(r.split(':')[0]) && !/:\s*0\b/.test(r)) && !presentes.has('RECHAZADA'),
     `un recuento por estado que tiene a alguien, sin «0 declinadas»: ${hay.join(' · ')}`);

  console.log('\n— Abrir el vínculo cierra la pregunta del código, y emitirlo coteja lo declarado —');
  const fila = (n) => page.locator(`tbody tr[data-fila="${n}"]`);
  const andres = fila('Andrés Ortega');
  await andres.locator('[data-paso="generar"]').click(); await asentado(page, 200);
  ok(await andres.locator('[data-paso="confirmar"]').count() === 1, 'con la pregunta por el código de Andrés Ortega abierta,');
  await andres.locator('[data-paso="cotejar"]').click(); await asentado(page, 200);
  ok(await andres.locator('[data-paso="vinculo"]').count() === 1 && await andres.locator('[data-paso="confirmar"]').count() === 0,
     'abrir su vínculo cierra la pregunta: se responde con el vínculo ya cotejado');
  await page.keyboard.press('Escape'); await asentado(page, 200);
  const sofia = fila('Sofía Navarro');
  ok(/declara: Comunicación/.test(await sofia.innerText()) && /Sin cotejar/.test(await sofia.innerText()),
     'Sofía Navarro declara «Comunicación», sin cotejar;');
  await sofia.locator('[data-paso="generar"]').click(); await asentado(page, 200);
  const pregunta = await sofia.locator('#pregunta-del-codigo').innerText();
  ok(pregunta.startsWith('¿Has cotejado la identidad de Sofía Navarro y su vínculo, «Comunicación»?'), `la pregunta nombra también el vínculo: «${pregunta}»`);
  await sofia.locator('[data-paso="confirmar"]').click(); await asentado(page, 400);
  const tras = await svc(page, (s) => ({
    vinculo: s.censoDeLaCasa().find(u => u.nombre === 'Sofía Navarro').vinculo,
    estado: s.estadoDeLaCuenta('Sofía Navarro').estado
  }));
  const suya = await sofia.innerText();
  ok(tras.estado === 'CODIGO_EMITIDO' && tras.vinculo === 'Comunicación' && !/declara:|Sin cotejar/.test(suya),
     `emitido su código por la cola, su vínculo queda cotejado en el mismo acto: «${tras.vinculo}»`);
  await comp(page, (c) => c.aviso.texto.set('Lo que se dijo del código anterior.'), 'app-verificacion'); await quieto(page);
  await andres.locator('[data-paso="generar"]').click(); await asentado(page, 200);
  ok(await comp(page, (c) => c.aviso.texto(), 'app-verificacion') === '',
     'preguntar por el código siguiente retira el aviso del anterior, que taparía los botones');
  await page.keyboard.press('Escape'); await asentado(page, 200);
  // Y abrir el motivo o el vínculo, que quedarían debajo. El que dice que falta
  // algo en el campo se va al escribirlo: seguiría encima, y ya no faltaría.
  const dicho = () => comp(page, (c) => c.aviso.texto(), 'app-verificacion');
  for (const [paso, campo, falta] of [['declinar', '#motivo-de-declinar', 'falta el motivo'], ['cotejar', '#vinculo-a-cotejar', 'falta el vínculo']]) {
    await comp(page, (c) => c.aviso.texto.set('Lo que se dijo de otra alta.'), 'app-verificacion'); await quieto(page);
    await andres.locator(`[data-paso="${paso}"]`).click(); await asentado(page, 200);
    const alAbrir = await dicho();
    await page.locator(campo).fill(''); await page.keyboard.press('Enter'); await asentado(page, 200);
    const vacio = await dicho();
    await page.keyboard.type('S'); await asentado(page, 200);
    ok(alAbrir === '' && vacio.includes(falta) && await dicho() === '',
       `«${paso}» también lo retira, y el de «${falta}» se va al escribirlo: «${alAbrir}», «${vacio}», «${await dicho()}»`);
    await page.keyboard.press('Escape'); await asentado(page, 200);
  }

  console.log('\n— Declinada sin filtro, la fila va delante de las activadas y sigue a la vista, con su foco —');
  // Con más códigos sin usar que filas lleva el tramo, la declinada cae fuera.
  await svc(page, (s) => s.censoDeLaCasa().filter((u) => u.cuenta.estado === 'VERIFICADA' && u.cuenta.rol === 'Participante').slice(0, 25).forEach((u) =>
    s.enMiembro(s.casaActiva(), u.nombre, (m) => ({ ...m, alta: { estado: 'CODIGO_EMITIDO', codigo: '482913', emitidoPor: s.miNombre(), emitido: Date.UTC(2026, 0, 1, 10) } }))));
  await quieto(page);
  await andres.locator('[data-paso="declinar"]').click(); await asentado(page, 200);
  await page.keyboard.type('Prueba de la fila retenida'); await page.keyboard.press('Enter'); await asentado(page, 400);
  const d = await page.evaluate(() => {
    const trs = [...document.querySelectorAll('tbody tr[data-fila]')];
    const a = document.activeElement;
    return { n: trs.length, ultima: trs.at(-1)?.getAttribute('data-fila'),
             foco: `${a.closest('tr')?.getAttribute('data-fila') ?? '—'} · ${a.getAttribute('data-paso') ?? a.tagName}` };
  });
  ok(d.n === 26 && d.ultima === 'Andrés Ortega' && d.foco === 'Andrés Ortega · devolver',
     `declinada su alta, Andrés Ortega sale del tramo, y su fila se ve con el foco en «Devolver a la cola» (${d.n} filas; ${d.foco})`);
  const orden = await comp(page, (c) => [...new Set(c.filas().map((r) => r.cuenta.estado))].join(), 'app-verificacion'), conLaSuya = await recuentos();
  ok(orden === 'CODIGO_EMITIDO,RECHAZADA,VERIFICADA' && conLaSuya.map((r) => r.split(':')[0]).join() === orden && conLaSuya.includes('RECHAZADA: 1 declinada'),
     `  tras los códigos sin usar y delante de las activadas, por si era buena; y su recuento, también: ${conLaSuya.join(' · ')}`);
  await page.keyboard.press('Enter'); await asentado(page, 400);
  ok(!(await recuentos()).some(r => r.startsWith('RECHAZADA')), 'devuelta a la cola, ese recuento se va: no se queda a cero');

  console.log('\n— Emitido con «por cotejar» puesto el último código, el filtro se va con su recuento —');
  const porCotejar = page.locator('button[data-solo="PENDIENTE"]');
  ok((await porCotejar.innerText()).trim() === '1 por cotejar', 'queda uno por cotejar, Andrés Ortega;');
  await porCotejar.click(); await asentado(page, 300);
  ok(await page.locator('tbody tr[data-fila]').count() === 1, 'su recuento deja ver solo su fila');
  await andres.locator('[data-paso="generar"]').click(); await asentado(page, 200);
  await andres.locator('[data-paso="confirmar"]').click(); await asentado(page, 400);
  const resultado = await page.locator('#buscar-cola-resultado').innerText();
  ok(await porCotejar.count() === 0 && await page.locator('tbody tr[data-fila]').count() === 25
     && !/solo las/.test(resultado) && !/Aún no hay cuentas/.test(await page.locator('tbody').innerText()),
     `emitido su código, el recuento se va y el filtro con él, sin dejar una cola vacía: ${resultado}`);
});

await fin();
