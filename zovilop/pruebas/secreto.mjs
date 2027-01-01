// El código personal es un secreto entre quien coteja en la casa y su titular.
// Quien leyera el de otra persona podría activar su cuenta y votar por ella.
//
// Aquí se miran tres de las puertas por las que sale del servicio
// (`estadoDeLaCuenta`, el censo de la casa y el del servicio), y ninguna lo
// sirve a quien no es su titular ni lo coteja en la casa. El titular ve el suyo
// (en la DEMO no hay entrega en mano), y quien coteja en la casa ve todos los
// de su cola, también los que emitió otro: es quien los entrega. La cuarta, el
// código que el Técnico entrega a quien funda una casa, la mira `apreton`.
import { URL, svc, svcCon, abrirNavegador, quieto, asentado, atrasarDuelo, activarCuenta, comp } from './comun.mjs';
import { INTENTOS_DEL_CODIGO } from '../src/services/alta.ts';

const { ok, ir, fin } = await abrirNavegador({ width: 1500, height: 1300 });

// Quien participa: lo ajeno, lo suyo y, en la sala, las firmas.
const page = await ir('Participante', 'Votación');

console.log('\n— Un Participante no lee el código de otro —');
{
  const d = await svc(page, (s) => {
    const yo = s.miNombre();
    const quien = s._censoNumerado().map(u => u.nombre).find(n => n !== yo);
    const previo = s.casa(s.casaActiva()).miembros;
    s.enMiembro(s.casaActiva(), quien, m => ({ ...m, alta: { ...m.alta, estado: 'CODIGO_EMITIDO', codigo: '424242' } }));
    const directo = s.estadoDeLaCuenta(quien);
    // Y por la otra puerta, el censo de la casa, que de los demás solo le sirve
    // las filas de quienes cotejan: el código se pone en la de una Gestora. En
    // la de otro Participante, que no le llega, no se pondría a prueba nada.
    const gestora = s.censoDeLaCasa().find(u => u.nombre !== yo && u.cuenta.rol === 'Gestor')?.nombre;
    s.enMiembro(s.casaActiva(), gestora, m => ({ ...m, alta: { ...m.alta, estado: 'CODIGO_EMITIDO', codigo: '424242' } }));
    const porElCenso = s.censoDeLaCasa().find(u => u.nombre === gestora)?.cuenta;
    s.enCasa(s.casaActiva(), _c => ({ ..._c, miembros: previo }));
    return { yo, rol: s.miRol(), quien, codigo: directo.codigo,
             estado: directo.estado, gestora, porElCenso };
  });
  ok(d.codigo === undefined, `${d.yo} (${d.rol}) no ve el código de ${d.quien}`);
  ok(d.porElCenso?.estado === 'CODIGO_EMITIDO' && d.porElCenso.codigo === undefined,
     `tampoco por el censo de la casa, que es la otra puerta: la fila de ${d.gestora} le llega sin el suyo`);
  ok(d.estado === 'CODIGO_EMITIDO', 'pero sí ve en qué estado va la cuenta, que no es secreto');
}

console.log('\n— Pero sí el suyo —');
{
  const d = await svc(page, (s) => {
    const yo = s.miNombre();
    const previo = s.casa(s.casaActiva()).miembros;
    s.enMiembro(s.casaActiva(), yo, m => ({ ...m, alta: { ...m.alta, estado: 'CODIGO_EMITIDO', codigo: '424242' } }));
    const st = s.estadoDeLaCuenta(yo);
    // Y con él activa: el apretón de manos termina en su mano.
    const activada = s.activarConCodigo('424242') === 'ok';
    const trasActivar = s.estadoDeLaCuenta(yo).estado;
    // Usado, ya no abre nada: ni se le sirve ni se guarda.
    const servido = s.estadoDeLaCuenta(yo).codigo ?? null;
    const guardado = s.cuentasDe(s.casaActiva())[yo]?.codigo ?? null;
    s.enCasa(s.casaActiva(), _c => ({ ..._c, miembros: previo }));
    return { yo, codigo: st.codigo, activada, trasActivar, servido, guardado };
  });
  ok(d.codigo === '424242', `${d.yo} lee el suyo (${d.codigo})`);
  ok(d.activada === true && d.trasActivar === 'VERIFICADA', 'y con él activa su cuenta');
  ok(d.servido === null && d.guardado === null,
     `y activada, el código ya no se sirve ni se guarda: usado no abre nada (servido ${d.servido}, guardado ${d.guardado})`);
}

console.log('\n— La firma difuminada no está en la página, ni siquiera escondida —');
{
  // La sala pinta una barra en vez del autor. Un `blur` de CSS sobre el nombre
  // real se vería igual, pero el nombre seguiría legible al seleccionarlo, en el
  // DOM o con un lector de pantalla. Con la cuenta activada: sin activar, la
  // sala no reparte pares.
  await page.goto(URL + '/#/panel'); await quieto(page);
  ok(await activarCuenta(page), 'le han entregado su código personal, y con él activa su cuenta para entrar a votar');
  await page.goto(URL + '/#/votar'); await quieto(page);

  // Las firmas, de la lista del servicio: el duelo llega sin ellas.
  const par = await comp(page, (c) => {
    const p = c.pareja();
    const firma = (x) => c.servicio._contribucionesNumeradas().find(y => y.id === x.id)?.firmante;
    return p ? { a: firma(p[0]), b: firma(p[1]) } : null;
  }, 'app-votacion');
  ok(par !== null, 'la sala le pone delante un par que juzgar');
  ok(!!par?.a && !!par?.b && par.a !== par.b,
     `firman dos personas distintas, que es lo que hace la comprobación posible (${par?.a} / ${par?.b})`);

  if (par?.a && par?.b) {
    const html = await page.locator('main').innerHTML();
    const texto = await page.locator('main').innerText();
    ok(!html.includes(par.a) && !html.includes(par.b),
       'ninguno de los dos nombres está en la página mientras eliges, tampoco oculto en el HTML');
    // En mayúsculas los dos lados: en el texto de la página, el nombre no ha de
    // salir escrito de ninguna manera.
    const enAlto = texto.toUpperCase();
    ok(!enAlto.includes(par.a.toUpperCase()) && !enAlto.includes(par.b.toUpperCase()),
       'ni lo alcanza quien lea el texto de la página en vez de mirarla');
    // Una barra sin texto, que no se lee ni se oye, y del mismo largo en las
    // dos tarjetas: el largo del nombre también lo delataría.
    const barras = await page.locator('main [data-tapada]').evaluateAll((bs) => bs.map((b) =>
      ({ ancho: b.getBoundingClientRect().width, texto: b.textContent.trim() })));
    ok(barras.length === 2 && barras.every((b) => !b.texto && b.ancho > 50) && Math.abs(barras[0].ancho - barras[1].ancho) < 1,
       `en su lugar hay una barra sin texto, y del mismo largo para las dos (${barras.map((b) => Math.round(b.ancho) + ' px' + (b.texto ? ` con «${b.texto}»` : '')).join(' y ')})`);

    // Al lado de cada barra, una frase que la explica. Se recorre el texto
    // saltando lo oculto, como se oye y a diferencia de `innerText`.
    const leido = await page.evaluate(() => {
      const visible = (nodo) => {
        for (let el = nodo.parentElement; el; el = el.parentElement) {
          if (el.getAttribute('aria-hidden') === 'true') return false;
        }
        return true;
      };
      const paseo = document.createTreeWalker(document.querySelector('app-votacion'), NodeFilter.SHOW_TEXT);
      const trozos = [];
      while (paseo.nextNode()) if (visible(paseo.currentNode)) {
        const t = paseo.currentNode.textContent.trim();
        if (t) trozos.push(t);
      }
      return trozos.join(' | ');
    });
    ok((leido.match(/oculta hasta que pase la espera/gi) || []).length === 2,
       'y quien lo oye oye la frase que la explica, una por tarjeta');

    // Elegir lado no destapa nada: si el clic destapara, quien no espera vería
    // la firma antes de leer el texto.
    await page.getByRole('button', { name: /Votar públicamente/i }).first().click();
    await asentado(page, 900);
    const alElegir = await page.locator('main').innerHTML();
    ok(!alElegir.includes(par.a) && !alElegir.includes(par.b),
       'elegir lado no destapa ninguna de las dos: el antifaz no lo levanta el clic');

    // Lo levanta el reloj, a las dos a la vez. Sin esto, un difuminado que no se
    // levantara nunca también aprobaría.
    await atrasarDuelo(page);
    await asentado(page, 600);
    const despues = await page.locator('main').innerHTML();
    ok(despues.includes(par.a) && despues.includes(par.b),
       `cumplida la espera salen las dos firmas a la vez (${par.a} / ${par.b})`);
    ok(await page.locator('main [data-tapada]').count() === 0,
       'y no queda barra en ninguna de las dos');
  }
}
await page.close();

console.log('\n— El código tampoco lo ve el Técnico, que es externo a la casa —');
{
  // Sin visita no está en ninguna casa, y no lee a nadie de ninguna: de
  // cualquier nombre, la cuenta de quien no tiene ficha.
  const page = await ir('Técnico', null);
  const d = await svc(page, (s) => {
    const comicio = '1', casa = s.casaDelComicio(comicio);
    const cuentas = s.cuentasDe(casa);
    const quien = s.censoDeLaCasaDe(casa).map(u => u.nombre).find(n => n !== s.miNombre() && cuentas[n]?.estado === 'VERIFICADA');
    s.enMiembro(casa, quien, m => ({ ...m, alta: { ...m.alta, estado: 'CODIGO_EMITIDO', codigo: '424242' } }));
    const fuera = s.estadoDeLaCuenta(quien);
    const visita = s.visitarComicio(comicio, 'Revisión de soporte') === 'ok';
    const dentro = s.estadoDeLaCuenta(quien);
    return { rol: s.miRol(), quien, visita, codigos: [fuera.codigo, dentro.codigo], estados: [fuera.estado, dentro.estado] };
  });
  ok(d.codigos.every((c) => c === undefined), `un ${d.rol} no ve el código de ${d.quien}, tampoco de visita`);
  ok(d.visita && d.estados.join() === 'VERIFICADA,CODIGO_EMITIDO',
     `de visita sí el estado, que le sirve para diagnosticar la casa; sin visita, ni eso (${d.estados.join(' y ')})`);
  await page.close();
}

console.log('\n— Ni la Dirección del servicio —');
{
  // Como con el Gestor: el código se pone en una cuenta que le llega, y ha de
  // llegarle sin él. Sin ponerlo, la sección dependería de que la siembra
  // trajera alguno: sin él, aprobaría sin poner nada a prueba.
  const page = await ir('Propietario', null);
  const d = await svc(page, (s) => {
    const censo = s.censoDelServicio ? s.censoDelServicio() : [];
    // De una casa que no es la de la sesión, si está en alguna.
    const otra = censo.find(f => f.cuenta?.estado === 'VERIFICADA' && f.cuenta.rol === 'Participante' && f.casa !== s.casaActiva());
    if (!otra) return { rol: s.miRol(), filas: censo.length };
    const previo = s._casas();
    s.enMiembro(otra.casa, otra.nombre, m => ({ ...m, alta: { ...m.alta, estado: 'CODIGO_EMITIDO', codigo: '777777' } }));
    const puesto = s.cuentasDe(otra.casa)[otra.nombre]?.codigo;
    const tras = s.censoDelServicio();
    const fila = tras.find(f => f.nombre === otra.nombre && f.organizacion === otra.organizacion);
    const conCodigo = tras.filter(f => f.cuenta?.codigo !== undefined).length;
    s._casas.set(previo);
    return { rol: s.miRol(), filas: tras.length, quien: otra.nombre, casa: otra.organizacion, puesto, llega: !!fila,
             estado: fila?.cuenta.estado, codigo: fila?.cuenta.codigo, conCodigo };
  });
  ok(d.filas > 0 && !!d.quien && d.puesto === '777777' && d.llega,
     `el censo del servicio le enseña ${d.filas} cuentas, entre ellas la de ${d.quien ?? 'nadie'}${d.casa ? `, de ${d.casa},` : ''} con un código emitido puesto en su cuenta`);
  ok(d.llega && d.estado === 'CODIGO_EMITIDO' && d.codigo === undefined && d.conCodigo === 0,
     '  y le llega sin el código, como ninguna otra');
  await page.close();
}

// Quien coteja, en su casa y fuera de ella.
const gestora = await ir('Gestor', 'Registro');

console.log('\n— Un Gestor no ve los de otra casa —');
{
  // El cotejo es de cada casa, no del rol: si bastara el rol, un Gestor vería
  // en el censo del servicio los códigos de otras casas. A una cuenta de casa,
  // ese censo solo le sirve los Técnicos, a quienes escribe cualquiera (que no
  // le llegue nadie más lo mira `cerrojos`): el código se pone en la fila de un
  // Técnico de otra casa, que sí le llega, y ha de llegarle sin él. En una fila
  // que no le llega, no se pondría a prueba que se quite.
  const d = await svc(gestora, (s) => {
    const casa = s.nombreDeLaCasa();
    // Su fila no dice de qué casa es: se mira en lo guardado.
    const tecnico = s.censoDelServicio().find(f => f.cuenta.rol === 'Técnico');
    const suya = Object.values(s._casas()).find(c => c.id !== s.casaActiva() && c.miembros.some(m => m.nombre === tecnico?.nombre && m.rol === 'Técnico'));
    if (!suya) return { rol: s.miRol(), casa };
    const previo = s._casas();
    s.enMiembro(suya.id, tecnico.nombre, m => ({ ...m, alta: { ...m.alta, estado: 'CODIGO_EMITIDO', codigo: '999999' } }));
    const puesto = s.cuentasDe(suya.id)[tecnico.nombre]?.codigo;
    const fila = s.censoDelServicio().find(f => f.nombre === tecnico.nombre);
    s._casas.set(previo);
    return { rol: s.miRol(), casa, tecnico: tecnico.nombre, casaAjena: suya.nombre, puesto, llega: !!fila,
             estado: fila?.cuenta.estado, codigo: fila?.cuenta.codigo, campos: fila ? Object.keys(fila.cuenta).sort().join(', ') : '' };
  });
  ok(!!d.tecnico && d.puesto === '999999' && d.llega,
     `al ${d.rol} de ${d.casa} le llega la fila de ${d.tecnico ?? 'ningún Técnico de otra casa'}${d.casaAjena ? `, de ${d.casaAjena},` : ''} con un código emitido puesto en su cuenta`);
  ok(d.llega && d.estado === 'CODIGO_EMITIDO' && d.codigo === undefined && d.campos === 'estado, rol',
     `  y le llega sin el código: el rol y el estado, y nada más («${d.campos}»)`);
}

console.log('\n— Y quien coteja ve los que emitió —');
{
  const d = await svc(gestora, (s) => {
    const yo = s.miNombre();
    const quien = s._censoNumerado().map(u => u.nombre).find(n => n !== yo);
    const previo = s.casa(s.casaActiva()).miembros;
    s.enMiembro(s.casaActiva(), quien, m => ({ ...m, alta: { estado: 'PENDIENTE' } }));
    const emitido = s.emitirCodigo(quien);
    const leido = s.estadoDeLaCuenta(quien).codigo;
    const porElCenso = s.censoDeLaCasa().find(u => u.nombre === quien)?.cuenta?.codigo;
    s.enCasa(s.casaActiva(), _c => ({ ..._c, miembros: previo }));
    return { rol: s.miRol(), quien, emitido, leido, porElCenso };
  });
  ok(/^[0-9]{6}$/.test(d.emitido ?? ''), `un ${d.rol} emite el código de ${d.quien} (${d.emitido})`);
  ok(d.leido === d.emitido, 'y lo lee para entregarlo');
  ok(d.porElCenso === d.emitido, 'también en su cola de cotejo, que es donde trabaja');
}

console.log('\n— Y la cola del Gestor sigue enseñándolos en pantalla —');
{
  await gestora.goto(URL + '/#/verificacion'); await quieto(gestora);
  const d = await comp(gestora, (c) => {
    const s = c.servicio;
    const yo = s.miNombre();
    const quien = s._censoNumerado().map(u => u.nombre).find(n => n !== yo);
    s.enMiembro(s.casaActiva(), quien, m => ({ ...m, alta: { ...m.alta, estado: 'CODIGO_EMITIDO', codigo: '424242', emitidoPor: yo } }));
    return { quien };
  }, 'app-verificacion');
  await asentado(gestora, 700);
  const t = (await gestora.locator('main').innerText()).replace(/\s+/g, ' ');
  ok(/código 424242/.test(t), `el código de ${d.quien} se lee en la cola: «código 424242»`);
}
await gestora.close();

console.log('\n— Pero no quien coteja con su cuenta aún por activar —');
{
  // Hasta que activa la suya, el servicio no le deja emitir códigos
  // (`motivoSinAlcance`), y tampoco se los enseña: el código ata la cuenta a
  // quien lo recibió en mano.
  const page = await ir('Anfitrión', 'Votación');
  const prep = await svc(page, (s) => {
    const codigo = s.emitirCodigo('Sofía Navarro');
    const relevadas = s.censoDeLaCasa().filter(u => u.cuenta.rol === 'Gestor').map(u => u.nombre);
    const nombra = s.nombrar(s.casaActiva(), 'Juan Bonito Bueno', 'Gestor') === 'ok';
    for (const n of relevadas) s.nombrar(s.casaActiva(), n, 'Participante');
    s.cerrarSesion();
    const entra = s.entrarConRol('Gestor', '1');
    return { codigo, nombra, entra, yo: s.miNombre(), estado: s.estadoDeLaCuenta(s.miNombre()).estado };
  });
  ok(/^\d{6}$/.test(prep.codigo) && prep.nombra && prep.entra && prep.yo === 'Juan Bonito Bueno' && prep.estado === 'CODIGO_EMITIDO',
     `${prep.yo} entra de Gestor con su código aún por activar`);
  const antes = await svc(page, (s) => ({
    directo: s.estadoDeLaCuenta('Sofía Navarro').codigo ?? null,
    enLaCola: s.censoDeLaCasa().filter(u => u.cuenta.codigo && u.nombre !== s.miNombre()).length,
    emite: s.emitirCodigo('Andrés Ortega')
  }));
  ok(antes.emite === '', 'el servicio no le deja emitir un código');
  ok(antes.directo === null && antes.enLaCola === 0, 'ni le da el de Sofía Navarro, ni ninguno por la cola');
  await page.goto(URL + '/#/verificacion'); await quieto(page);
  const fila = page.locator('tr[data-fila="Sofía Navarro"]');
  const enFila = (await fila.innerText()).replace(/\s+/g, ' ');
  ok(/Cotejada/.test(enFila) && /por Lucía Méndez/.test(enFila) && !enFila.includes(prep.codigo) && !/código/.test(enFila),
     `y su fila en la cola dice quién lo emitió, sin el código: «${enFila.slice(enFila.indexOf('Cotejada'))}»`);
  // Las dos aguardan una activación, y cada una dice de quién: la de Sofía, la
  // suya; la propia, la de quien mira.
  const espera = async (f) => {
    const p = f.locator('[data-pista^="Esperando"]');
    return { pista: await p.getAttribute('data-pista'), dice: (await p.textContent()).replace(/\s+/g, ' ').trim() };
  };
  const ajena = await espera(fila), propia = await espera(page.locator('tr[data-propia]'));
  ok(ajena.pista === 'Esperando a que active su cuenta' && ajena.dice === ajena.pista
     && propia.pista === 'Esperando a que actives tu cuenta' && propia.dice === propia.pista,
     `la de Sofía Navarro espera «a que active su cuenta», y la propia, «a que actives tu cuenta»`);
  // Activada la suya, ya coteja: ve el código y lo puede entregar.
  ok(await activarCuenta(page), 'activa su cuenta con su código');
  const despues = await svc(page, (s) => s.estadoDeLaCuenta('Sofía Navarro').codigo ?? null);
  ok(despues === prep.codigo && (await fila.innerText()).includes(prep.codigo),
     `y desde entonces lo ve, en el servicio y en su fila (${despues})`);
  await page.close();
}

console.log('\n— Y si agota los intentos, su fila se lo dice a quien la lee —');
{
  // Agotar los intentos anula el código, y la cuenta vuelve a la cola con la
  // hora del acta que lo anuló. Quien coteja lee la suya en segunda persona; la
  // de Sofía Navarro, anulada a la vez, en tercera.
  const page = await ir('Anfitrión', 'Votación');
  const prep = await svcCon(page, (s, intentos) => {
    const relevadas = s.censoDeLaCasa().filter(u => u.cuenta.rol === 'Gestor').map(u => u.nombre);
    s.nombrar(s.casaActiva(), 'Juan Bonito Bueno', 'Gestor');
    for (const n of relevadas) s.nombrar(s.casaActiva(), n, 'Participante');
    s.cerrarSesion();
    s.entrarConRol('Gestor', '1');
    for (let i = 0; i < intentos; i++) s.activarConCodigo('000000');
    const { estado, codigoAnulado } = s.estadoDeLaCuenta(s.miNombre());
    s.enMiembro(s.casaActiva(), 'Sofía Navarro', m => ({ ...m, alta: { ...m.alta, codigoAnulado } }));
    const acta = s.registro().filter(a => /^Agota los intentos/.test(a.accion)).at(-1)?.fechada;
    return { yo: s.miNombre(), estado, codigoAnulado, acta };
  }, INTENTOS_DEL_CODIGO);
  ok(prep.yo === 'Juan Bonito Bueno' && prep.estado === 'PENDIENTE' && Number.isFinite(prep.codigoAnulado) && prep.codigoAnulado === prep.acta,
     `${prep.yo}, de Gestor, agota los intentos: su código se anula, con la hora de su acta, y su cuenta vuelve a la cola`);
  await page.goto(URL + '/#/verificacion'); await quieto(page);
  const dice = async (fila) => (await fila.innerText()).replace(/\s+/g, ' ').match(/\S+ código se anuló por intentos fallidos/)?.[0] ?? '';
  const propia = await dice(page.locator('tr[data-propia]')), ajena = await dice(page.locator('tr[data-fila="Sofía Navarro"]'));
  ok(propia === 'tu código se anuló por intentos fallidos' && ajena === 'su código se anuló por intentos fallidos',
     `la fila propia dice «${propia}», y la de Sofía Navarro, «${ajena}»`);
  await page.close();
}

await fin();
