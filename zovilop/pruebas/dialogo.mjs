// El redactor de mensajes es un modal también para quien no lo ve.
//
// Un `<div>` flotante parece un diálogo, pero no tiene su rol, no atrapa el
// foco, no atiende a Escape ni devuelve el foco al cerrarse. `<dialog>` con
// `showModal()` sí, y la diferencia no se ve: `open` a secas pinta lo mismo y
// no es modal.
//
// Con una ventana abierta, lo de detrás se queda quieto: la rueda del ratón,
// AvPág o Fin no lo bajan por debajo del velo, que lo apaga entero, también
// el hueco que se guarda para el carril.
import { URL, abrirNavegador, dobleClic, enLaCaptura, asentado, quieto, vigilar, hasta, chromiumDeLaMaquina, anillosRecortados, anilloSinContraste, transicionesAcabadas, letraDelNavegador, alAncho, ventana, dosFotogramas, desplazamientoAcabado, ESPACIADO, letraDeLaCasa, SIN_AVISO, svc, svcCon, comp, llano, COMO_SAFARI } from './comun.mjs';

const { fallos, ok, ir, nuevaSesion, enLaSala, fin } = await abrirNavegador({ width: 1400, height: 1000 });

const DIALOGO = 'app-redaccion';

// Se abre con el sobre de la primera fila de los Gestores, en Comunicación,
// como lo abre quien participa.
const reabrir = async (page) => {
  await page.getByRole('button', { name: /^Escribir a / }).first().click();
  await asentado(page, 900);
};
const abrir = async () => {
  const page = await ir('Participante', 'Votación', '/#/comunicacion#gestores');
  await reabrir(page);
  return page;
};

const abierto = (page) => page.locator(DIALOGO).count().then(n => n === 1);

const foco = (page) => page.evaluate((sel) => {
  const a = document.activeElement;
  if (!a) return null;
  return {
    etiqueta: a.tagName.toLowerCase(),
    nombre: a.getAttribute('aria-label') || (a.labels?.[0] ?? a).textContent.trim().slice(0, 30),
    dentro: !!a.closest(sel)
  };
}, DIALOGO);

// Que el foco haya vuelto al sobre que lo abrió; si no, dice dónde acaba.
const vuelveAlSobre = async (page, dicho) => {
  const f = await foco(page), vuelve = /^Escribir a /.test(f?.nombre ?? '');
  ok(vuelve, dicho + (vuelve ? '' : `; no: acaba en <${f?.etiqueta}> «${f?.nombre}»`));
};

console.log('\n— Se anuncia como diálogo, con nombre, y tapa lo de detrás —');
{
  const page = await abrir();
  ok(await abierto(page), 'el modal de redacción se abre');

  // Por CDP y no por el DOM: con `open` en vez de showModal() también tendría
  // su rol, pero lo de detrás seguiría en el árbol.
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Accessibility.enable');
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  await cdp.detach();

  const dialogos = nodes.filter(n => !n.ignored && n.role?.value === 'dialog');
  ok(dialogos.length === 1, `el árbol de accesibilidad tiene un nodo con rol «dialog» (${dialogos.length})`);

  const nombre = (dialogos[0]?.name?.value || '').trim();
  ok(/^Escribir a .+/.test(nombre),
     nombre ? `y dice a quién se escribe: «${nombre}»` : 'y NO se anuncia con ningún nombre');

  // Lo de debajo, fuera del árbol: si no, un lector de pantalla sale del
  // diálogo sin enterarse.
  const roles = new Set(nodes.filter(n => !n.ignored).map(n => n.role?.value));
  const detras = ['banner', 'contentinfo', 'main', 'navigation', 'table'].filter(r => roles.has(r));
  ok(detras.length === 0,
     detras.length ? `la página de detrás sigue en el árbol: ${detras.join(', ')}`
                   : 'y la página de detrás desaparece del árbol mientras dura');

  console.log('\n— El foco entra, se queda dentro y vuelve por donde vino —');
  const f = await foco(page);
  ok(f?.dentro === true && f?.etiqueta === 'textarea',
     f?.dentro ? `al abrirlo el foco entra en el área de texto («${f.nombre}»)`
               : `al abrirlo el foco se queda fuera, en <${f?.etiqueta}> «${f?.nombre}»`);

  // Doce tabuladores para cuatro enfocables: sin trampa, el foco saldría a la
  // página. El <body> no es fuga (por él da Chromium la vuelta en la capa
  // superior), así que se mira adónde se llega.
  const fugas = [];
  for (let i = 1; i <= 12; i++) {
    await page.keyboard.press('Tab');
    const d = await foco(page);
    if (!d?.dentro && d?.etiqueta !== 'body') fugas.push(`${i}: <${d?.etiqueta}> «${d?.nombre}»`);
  }
  ok(fugas.length === 0,
     fugas.length ? `el foco se escapa a la página de detrás: ${fugas.join(' · ')}`
                  : 'y en doce tabuladores no cae ni una vez en la página de detrás');

  // Ni a la fuerza: la capa superior deja inerte lo de debajo. Se comprueba sin
  // teclado, que una trampa de foco escrita a mano no cubriría.
  const aLaFuerza = await page.evaluate((sel) => {
    const b = [...document.querySelectorAll('button')].find(e => !e.closest(sel));
    if (!b) return null;
    b.focus();
    return document.activeElement === b;
  }, DIALOGO);
  ok(aLaFuerza === false, 'ni enfocando a la fuerza un botón de detrás se sale de él');

  await page.keyboard.press('Escape');
  await asentado(page, 700);
  ok(!(await abierto(page)), 'Escape lo cierra, como cierra todo lo demás en esta aplicación');
  await vuelveAlSobre(page, 'y el foco vuelve al botón desde el que se abrió');

  await page.close();
}

console.log('\n— Y el fondo difumina de verdad, no solo en la hoja de estilos —');
{
  // En píxeles: el filtro puede estar puesto y no difuminar nada. Una opacidad
  // animada con `forwards` en un padre lo vuelve raíz de fondo, sin nada detrás
  // que muestrear.
  const FRANJA = { x: 200, y: 10, width: 1000, height: 280 };   // cabecera, lejos de la tarjeta

  const bordes = (page) => enLaCaptura(page, FRANJA, (k, { data: px, width: w, height: h }) => {
    let e = 0;
    for (let y = 0; y < h; y++) for (let x = 1; x < w; x++) {
      const i = (y * w + x) * 4;
      e += Math.abs(px[i] - px[i - 4]);
    }
    return +(e / (w * h)).toFixed(3);
  });

  // Esperas fijas a propósito: se miden píxeles, y una espera sobre el DOM no
  // sabe si algo terminó de pintarse.
  const page = await ir('Participante', 'Votación', '/#/comunicacion#gestores');
  await page.waitForTimeout(1500);
  const nitido = await bordes(page);
  await page.getByRole('button', { name: /^Escribir a / }).first().click();
  await page.waitForTimeout(1000);   // y a que acabe el difuminado del diálogo
  const velado = await bordes(page);

  const queda = velado / nitido * 100;
  ok(nitido > 0.5, `la franja de la cabecera tiene bordes que perder: ${nitido}`);
  ok(queda < 10,
     `con el diálogo abierto conserva el ${queda.toFixed(1)} % de sus bordes` +
     (queda < 10 ? '' : ' — el fondo no está difuminado'));

  // El tinte del fondo, en ::backdrop: oscurecido al 60 %.
  const color = await page.evaluate((sel) =>
    getComputedStyle(document.querySelector(sel + ' dialog'), '::backdrop').backgroundColor, DIALOGO);
  ok(/[/,]\s*0\.6\)$/.test(color || ''), `y conserva el tinte al 60 %: ${color}`);

  await page.close();
}

{
  const page = await abrir();
  const texto = page.getByRole('textbox', { name: 'Texto del mensaje' });
  const fuera = async () => { await page.mouse.click(120, 830); await asentado(page, 700); };   // el hueco que rodea la tarjeta
  await texto.fill('Un borrador que aún estoy preparando.');
  await fuera();
  ok(await abierto(page), 'un clic accidental en el fondo conserva el redactor con texto');
  ok(await texto.inputValue() === 'Un borrador que aún estoy preparando.',
     'el borrador permanece intacto tras pulsar fuera');
  await texto.fill('');
  await fuera();
  ok(!(await abierto(page)), 'al vaciar el borrador vuelve a poder cerrarse desde el fondo');

  console.log('\n— Y sin borrador, se cierra con un clic fuera o con «Cancelar» —');
  await reabrir(page);
  await fuera();
  ok(!(await abierto(page)), 'un clic fuera de la tarjeta lo cierra');
  await reabrir(page);
  await page.locator(DIALOGO + ' h3').click();
  await ventana(page, 700, 'un clic dentro de la tarjeta no la cierra');
  ok(await abierto(page), 'y un clic dentro de la tarjeta no');
  // Ni un arrastre que empieza en la tarjeta y acaba en el hueco, como al
  // seleccionar su texto: el clic va al diálogo, el antepasado común de los
  // dos puntos, pero no se apretó fuera.
  const caja = await page.locator(DIALOGO + ' h3').boundingBox();
  await page.mouse.move(caja.x + 4, caja.y + caja.height / 2);
  await page.mouse.down();
  await page.mouse.move(120, 830, { steps: 6 });
  await page.mouse.up();
  await ventana(page, 700, 'un arrastre que empieza en la tarjeta y se suelta fuera no la cierra');
  ok(await abierto(page), 'ni un arrastre que empieza en la tarjeta y se suelta fuera');
  await page.getByRole('button', { name: 'Cancelar' }).click(); await asentado(page, 700);
  ok(!(await abierto(page)), 'y «Cancelar» también lo cierra');
  // Por el botón el foco vuelve igual que por Escape: si el botón avisara al
  // padre para quitar el componente, el diálogo desaparecería sin cerrarse y
  // el foco se perdería. Por «Enviar», lo mismo.
  await vuelveAlSobre(page, 'devolviendo el foco al botón de origen, como Escape');
  await reabrir(page);
  await texto.fill('Un mensaje cualquiera.');
  await page.getByRole('button', { name: 'Enviar', exact: true }).click(); await asentado(page, 800);
  ok(!(await abierto(page)), 'y «Enviar» lo cierra');
  await vuelveAlSobre(page, 'devolviendo el foco al botón de origen, como los otros tres');
  await page.close();
}

console.log('\n— Quién lo leerá se dice con la conjunción que pide su nombre —');
{
  const page = await ir('Participante', 'Registro', '/#/comunicacion#gestores');
  await page.getByRole('button', { name: 'Escribir a Irene Sanz', exact: true }).click();
  const dice = (await page.locator(DIALOGO + ' [data-firma]').innerText()).replace(/\s+/g, ' ').trim();
  ok(dice.includes('Solo lo leeréis tú e Irene Sanz: no se publica.'), `a la Gestora del Club Alpino: «${dice}»`);
  await page.close();
}

console.log('\n— Un envío rechazado conserva el mensaje y permite reintentarlo —');
{
  const page = await ir('Anfitrión', 'Votación', '/#/comunicacion#tecnicos');
  await page.getByRole('button', { name: /^Escribir a / }).first().click();
  const texto = 'Este mensaje debe seguir disponible si el servicio lo rechaza mientras escribo.';
  await page.getByRole('textbox', { name: 'Texto del mensaje' }).fill(texto);
  // El canal interno no se apaga nunca, así que el rechazo se simula: mientras
  // se escribe, el servicio responde como si la casa de la conversación ya no
  // estuviera (su `motivoSinEnviar`, que es lo que consulta `enviar`).
  const rechazar = async (si) => svcCon(page, (s, si) => {
    if (si) s.motivoSinEnviar = () => 'casa-inexistente';
    else delete s.motivoSinEnviar;
    return { rechaza: s.motivoSinEnviar('', '') === 'casa-inexistente', mensajes: s.casa(s.casaActiva()).correo.length };
  }, si);
  const antes = await rechazar(true);
  ok(antes.rechaza, 'el servicio pasa a rechazar el envío después de abrir el redactor');
  await page.getByRole('button', { name: 'Enviar', exact: true }).click();
  await asentado(page, 700);
  const permanece = await abierto(page);
  ok(permanece, 'el redactor sigue abierto cuando el servicio rechaza el envío');
  const cantidad = await svc(page, (s) => s.casa(s.casaActiva()).correo.length);
  ok(cantidad === antes.mensajes, 'el rechazo no crea ningún mensaje');
  if (permanece) {
    ok(await page.getByRole('textbox', { name: 'Texto del mensaje' }).inputValue() === texto,
       'se conserva íntegro el texto que se estaba escribiendo');
    // Dice el motivo que da el servicio, no uno genérico para cualquier rechazo.
    const alerta = await page.getByRole('alert').innerText();
    ok(/^No se ha enviado: esa casa ya no está en el servicio\./.test(alerta),
       `el error está dentro del diálogo, se anuncia de forma accesible y dice el motivo del servicio: «${alerta}»`);
    ok((await foco(page))?.dentro === true, 'el foco sigue dentro del redactor');

    const descripcion = await page.getByRole('textbox', { name: 'Texto del mensaje' }).evaluate(el =>
      (el.getAttribute('aria-describedby') || '').split(/\s+/)
        .map(id => document.getElementById(id)?.textContent || '').join(' '));
    const yo = await svc(page, (s) => s.miNombre());
    // Y quién lo leerá: «firma» a secas se leería como «se publica».
    ok(/500.*caracteres/.test(descripcion) && descripcion.includes(`Irá firmado con tu nombre: ${yo}.`)
       && /Solo lo leeréis tú [ye] \S.*: no se publica\./.test(descripcion.replace(/\s+/g, ' ')),
       'el campo describe su límite, quién lo leerá y el nombre con el que sale firmado el mensaje — ' + descripcion.replace(/\s+/g, ' '));
    ok(/esa casa ya no está en el servicio/.test(descripcion),
       'al volver al campo se puede consultar también el error del envío');
    // Con el mismo motivo, el segundo intento rehace la alerta, para que
    // vuelva a oírse.
    const primera = await page.getByRole('alert').elementHandle();
    await page.getByRole('button', { name: 'Enviar', exact: true }).click();
    // La nueva dice lo que la de antes: la firma de la pantalla no cambia.
    await hasta(page, (vieja) => !vieja.isConnected && document.querySelectorAll('[role="alert"]').length === 1, primera);
    ok(await primera.evaluate((e) => !e.isConnected) && await page.getByRole('alert').count() === 1
       && /^No se ha enviado: esa casa ya no está en el servicio/.test(await page.getByRole('alert').innerText()),
       'reintentar con el mismo motivo rehace la alerta, que vuelve a anunciarse');

    await rechazar(false);
    await page.getByRole('button', { name: 'Enviar', exact: true }).click();
    await asentado(page, 700);
    ok(!(await abierto(page)), 'cuando el reintento se admite, se cierra el redactor');
    const guardados = await svcCon(page, (s, texto) => s.correoDe(s.casaActiva()).filter(m => m.cuerpo === texto).length, texto);
    ok(guardados === 1, 'el texto conservado se entrega exactamente una vez');
    await vuelveAlSobre(page, 'el foco vuelve al botón que abrió el diálogo');

    await page.getByRole('button', { name: /^Escribir a / }).first().click();
    ok(await page.getByRole('textbox', { name: 'Texto del mensaje' }).inputValue() === '', 'un nuevo mensaje empieza vacío');
    ok(await page.getByRole('alert').count() === 0, 'y no hereda el error del intento anterior');
    await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
  }
  await page.close();
}

console.log('\n— El redactor se puede usar aunque le quede poco alto —');
for (const viewport of [{ width: 390, height: 400 }, { width: 844, height: 320 }, { width: 320, height: 568 }]) {
  const page = await abrir();
  await page.getByRole('textbox', { name: 'Texto del mensaje' }).fill('Un mensaje que debe poder revisarse y enviarse en una ventana pequeña.');
  await comp(page, (c) => {
    c.errorAlEnviar.set('No se ha enviado: esa casa ya no está en el servicio. Tu texto se conserva: si cierras, lo encontrarás al volver a escribirle.');
  }, 'app-comunicacion');
  await page.getByRole('alert').waitFor();
  await page.setViewportSize(viewport);
  const d = await page.getByRole('dialog').evaluate(el => {
    el.scrollTop = 0;
    const heading = el.querySelector('h3');
    const titulo = heading.getBoundingClientRect();
    const cerrar = el.querySelector('[aria-label="Cerrar"]').getBoundingClientRect();
    return { arribaDelTitulo: titulo.top, arribaDeCerrar: cerrar.top, derechaDeCerrar: cerrar.right, tituloCabe: heading.scrollWidth <= heading.clientWidth + 1,
      ancho: el.scrollWidth, disponible: el.clientWidth, desborda: el.scrollHeight > el.clientHeight };
  });
  ok(d.arribaDelTitulo >= 0 && d.arribaDeCerrar >= 0 && d.derechaDeCerrar <= viewport.width,
     `${viewport.width}×${viewport.height}: el inicio del diálogo y su cierre son alcanzables`);
  ok(d.ancho <= d.disponible + 1, 'el redactor no exige desplazamiento horizontal');
  ok(d.tituloCabe, 'el nombre del destinatario se muestra completo');
  if (viewport.height <= 400) ok(d.desborda, 'la ventana reducida pone a prueba el desplazamiento vertical');
  const cancel = page.getByRole('button', { name: 'Cancelar', exact: true });
  await cancel.scrollIntoViewIfNeeded();
  const box = await cancel.boundingBox();
  ok(box.y >= 0 && box.y + box.height <= viewport.height + 1, 'las acciones se alcanzan desplazando el diálogo');
  ok(await page.getByRole('textbox', { name: 'Texto del mensaje' }).inputValue() !== '', 'el cambio de tamaño conserva el texto');
  await cancel.click();
  await page.locator('app-redaccion').waitFor({ state: 'detached' });
  ok(!(await abierto(page)), 'se puede cerrar con el botón, sin recurrir a Escape');
  await page.close();
}

// Al llegar con el tabulador a un campo de varios renglones, el navegador solo
// trae a la vista el renglón del cursor: el resto del campo, con su anillo,
// quedaría cortado por el borde de la ventana en un teléfono tumbado con la
// letra muy grande. `campoEnteroAlTabular` lo trae entero, llegando desde
// arriba con el cursor al final y desde abajo con el cursor al principio. A
// 844 × 340, un teléfono tumbado con la barra del navegador a la vista, el
// campo, que crece hasta el 60 % de la pantalla, no cabe bajo la cabecera.
console.log('\n— Y al llegar con el tabulador al campo del mensaje, su anillo no se corta en el borde de la ventana —');
{
  const page = await ir('Participante', 'Votación', '/#/comunicacion#gestores');
  await page.setViewportSize({ width: 844, height: 340 });
  await letraDeLaCasa(page, 'muy-grande');
  // Con el redactor ya entrado: a mitad de su fundido aún baja unos píxeles, y
  // el anillo del campo asomaría uno por debajo de la ventana.
  await page.getByRole('button', { name: /^Escribir a / }).first().click(); await asentado(page, 900);
  await transicionesAcabadas(page);
  const campo = page.getByRole('textbox', { name: 'Texto del mensaje' });
  // Seis renglones: el campo crece hasta no caber debajo del cierre.
  await campo.fill('Un renglón\n'.repeat(6));
  const mirar = async () => ({ ...await page.evaluate(() => {
    const a = document.activeElement, d = a.closest('dialog');
    return { nombre: (a.getAttribute('aria-label') || (a.labels?.[0] ?? a).textContent).trim().slice(0, 30), desplaza: d.scrollHeight > d.clientHeight,
      bajado: Math.round(d.scrollTop) };
  }), recortes: await page.evaluate(anillosRecortados, { todo: false }) });
  // Del cierre, arriba, al campo, y de él a los botones de abajo («Enviar» está
  // siempre encendido).
  const vistos = [];
  await page.getByRole('button', { name: 'Cerrar', exact: true }).focus();
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('Tab'); await desplazamientoAcabado(page);
    vistos.push(await mirar());
  }
  // Y de vuelta desde el botón de debajo del campo, «Enviar», el acto, que va
  // primero, con el cursor al principio del campo.
  await campo.evaluate((t) => t.setSelectionRange(0, 0));
  await page.getByRole('button', { name: 'Enviar', exact: true }).focus(); await desplazamientoAcabado(page);
  await page.keyboard.press('Shift+Tab'); await desplazamientoAcabado(page);
  const vuelta = await mirar();
  ok(vistos[0].nombre === 'Texto del mensaje' && vistos[0].desplaza && vistos[0].bajado > 0 && vuelta.nombre === 'Texto del mensaje',
     `a 844 × 340 con la letra muy grande el redactor se desplaza, y del cierre se pasa al campo, que lo hace bajar ${vistos[0].bajado} px: ${vistos.map((v) => `«${v.nombre}»`).join(', ')}; de vuelta, «${vuelta.nombre}»`);
  for (const v of vistos) ok(v.recortes.length === 0, `con «${v.nombre}» enfocado, su anillo se ve entero${v.recortes.length ? `: ${v.recortes.join('; ')}` : ''}`);
  ok(vuelta.recortes.length === 0, `y de vuelta al campo con Mayús+Tab y el cursor al principio, también${vuelta.recortes.length ? `: ${vuelta.recortes.join('; ')}` : ''}`);
  await page.close();
}

// Y al abrirse, con el foco ya en el campo («autofocus»), lo mismo: el
// navegador trae solo el renglón del cursor. A 844 × 390, con la letra del
// navegador a 32 px y el espaciado de quien lee, el campo quedaría cortado por
// abajo, con su anillo. Se ve entero, y lo de arriba del redactor queda a un
// desplazamiento.
console.log('\n— Y al abrirse con el foco en el campo, el campo se ve entero, con su anillo —');
{
  const page = await ir('Propietario', null, '/#/comunicacion#tecnicos');
  await page.setViewportSize({ width: 844, height: 390 });
  await letraDelNavegador(page, 32); await page.reload(); await quieto(page);
  await page.addStyleTag({ content: ESPACIADO });
  await dosFotogramas(page);
  await page.getByRole('button', { name: /^Escribir a / }).first().focus();
  await page.keyboard.press('Space'); await asentado(page, 900);
  await transicionesAcabadas(page);
  const visto = await page.evaluate(() => {
    const a = document.activeElement, r = a.getBoundingClientRect(), d = a.closest('dialog');
    const rotulo = a.labels?.[0];
    return { nombre: rotulo?.textContent.trim(), rotulo: (rotulo?.getBoundingClientRect().height ?? 0) > 1, arriba: Math.round(r.top), abajo: Math.round(r.bottom), alto: innerHeight,
      desplaza: !!d && d.scrollHeight > d.clientHeight, bajado: d ? Math.round(d.scrollTop) : 0 };
  });
  const recortes = await page.evaluate(anillosRecortados, { todo: false });
  ok(visto.nombre === 'Texto del mensaje' && visto.rotulo && visto.desplaza && visto.arriba >= 0 && visto.abajo <= visto.alto && !recortes.length,
     `al abrirse en un teléfono tumbado con la letra del navegador a 32 px, el foco va al campo, que lleva su rótulo pintado, y se ve entero, de ${visto.arriba} a ${visto.abajo} px en una ventana de ${visto.alto}, con el redactor bajado ${visto.bajado} px`
     + (recortes.length ? `; anillo recortado: ${recortes.join('; ')}` : ''));
  await page.close();
}

{
  const page = await abrir();
  const d = await page.evaluate(() => {
    // A quien se le abrió el redactor: el servicio no admite un destinatario
    // que nadie leería.
    const c = window.ng.getComponent(document.querySelector('app-comunicacion'));
    const s = c.servicio, para = c.destinatario();
    const antes = s.casa(s.casaActiva()).correo.length;
    const exceso = s.enviar(para, 'x'.repeat(501), 'Mensaje') === 'ok';
    const vacio = s.enviar(para, '   ', 'Mensaje') === 'ok';
    // Ni un texto hecho solo de caracteres invisibles, que `trim()` no quita.
    const invisible = s.enviar(para, ' \u2060\u200B ', 'Mensaje') === 'ok';
    const motivos = [s.motivoSinEnviar(para, 'x'.repeat(501)), s.motivoSinEnviar(para, '   '), s.motivoSinEnviar(para, '\u200B')];
    const trasRechazos = s.casa(s.casaActiva()).correo.length;
    const limite = s.enviar(para, '  ' + 'x'.repeat(500) + '  ', 'Mensaje') === 'ok';
    return { antes, exceso, vacio, invisible, motivos, trasRechazos, limite, despues: s.casa(s.casaActiva()).correo.length,
      texto: s.correoDe(s.casaActiva())[0].cuerpo };
  });
  ok(!d.exceso && !d.vacio && !d.invisible && d.trasRechazos === d.antes,
     'el servicio rechaza mensajes vacíos, de solo lo que no se ve o de más de 500 caracteres sin guardarlos');
  ok(d.motivos.join() === 'largo,vacio,vacio', `y dice por qué: ${d.motivos.join(', ')}`);
  ok(d.limite && d.despues === d.antes + 1 && d.texto === 'x'.repeat(500),
     'acepta exactamente 500 caracteres después de recortar los espacios exteriores');
  await page.close();
}

{
  // Cerca del tope se cuenta lo que queda y, pasado, lo que sobra, en
  // caracteres: sin «maxlength», que cuenta un emoji por dos.
  const page = await abrir();
  const caja = page.getByRole('textbox', { name: 'Texto del mensaje' });
  const aviso = page.locator('#mensaje-largo [data-limite]');
  const delCampo = page.locator('#mensaje-largo [data-cuenta]');
  const cuenta = async () => (await delCampo.textContent()).replace(/\s+/g, ' ').trim();
  const enAviso = () => delCampo.evaluate((e) => e.classList.contains('text-aviso'));
  await caja.fill('x'.repeat(300)); await asentado(page, 150);
  ok(await aviso.count() === 0 && await cuenta() === 'Quedan 200 de 500 caracteres' && !await enAviso(),
     `a 300 de 500, la cuenta dice lo que queda, sin avisar de nada: «${await cuenta()}»`);
  await caja.fill('x'.repeat(488)); await asentado(page, 150);
  // Con las palabras de la sala de publicación, que cuenta igual.
  ok(await cuenta() === 'Quedan 12 de 500 caracteres' && await enAviso(), `cerca del tope, lo dice en el tono del aviso: «${await cuenta()}»`);
  await caja.fill('x'.repeat(500)); await asentado(page, 150);
  ok(await cuenta() === 'Quedan 0 de 500 caracteres' && await aviso.count() === 0, `y en el tope, que no queda nada: «${await cuenta()}»`);
  await caja.fill('x'.repeat(503)); await asentado(page, 150);
  const enviar = page.getByRole('button', { name: 'Enviar', exact: true });
  await enviar.click(); await asentado(page, 300);
  const sinEnviar = (await page.locator('#mensaje-error').innerText().catch(() => '')).trim();
  ok((await aviso.innerText()).trim() === 'Acórtalo: sobran 3 caracteres.' && sinEnviar === 'No se ha enviado: pasa de los 500 caracteres que admite un mensaje. Acórtalo y vuelve a enviarlo. Tu texto se conserva: si cierras, lo encontrarás al volver a escribirle.'
     && await abierto(page),
     `pasado el tope, dice cuánto sobra y, al pulsar, no envía: «${(await aviso.innerText()).trim()}», «${sinEnviar}»`);
  await caja.fill('🌻'.repeat(500)); await asentado(page, 150);
  ok(await page.locator('#mensaje-error').count() === 0, '  y al cambiar el texto se va ese motivo, que era del de antes;');
  const flores = await comp(page, (c) => c.servicio.motivoSinEnviar(c.destinatario(), '🌻'.repeat(500)), 'app-comunicacion');
  ok(await cuenta() === 'Quedan 0 de 500 caracteres' && await aviso.count() === 0 && flores !== 'largo',
     `500 emojis caben: «${await cuenta()}», y el servicio tampoco los da por largos (${flores ?? 'sale'})`);
  // Los blancos de los bordes no se envían, y el contador no los cuenta: el
  // servicio recorta antes de medir. Un salto de línea al final no pasa del tope.
  await caja.fill('x'.repeat(500) + '\n'); await dosFotogramas(page);
  const conSalto = await comp(page, (c) => c.servicio.motivoSinEnviar(c.destinatario(), 'x'.repeat(500) + '\n'), 'app-comunicacion');
  ok(await cuenta() === 'Quedan 0 de 500 caracteres' && await enviar.isEnabled() && conSalto !== 'largo'
     && await caja.getAttribute('aria-invalid') === null,
     `500 letras y un salto de línea al final caben, como para el servicio: «${await cuenta()}» (${conSalto ?? 'sale'})`);
  await page.close();
}

{
  // Control+Intro envía, como en cualquier correo; Intro a secas no.
  const page = await abrir();
  const caja = page.getByRole('textbox', { name: 'Texto del mensaje' });
  await caja.fill('Primera línea'); await caja.press('Enter'); await asentado(page, 150);
  ok(await abierto(page) && (await caja.inputValue()) === 'Primera línea\n', 'Intro a secas salta de línea y no envía');
  // Ni mientras un método de entrada compone: el mensaje saldría a medias.
  await caja.dispatchEvent('keydown', { key: 'Enter', code: 'Enter', ctrlKey: true, isComposing: true }); await ventana(page, 300, 'Control+Intro a medio componer no envía');
  ok(await abierto(page), 'Control+Intro a medio componer tampoco envía');
  await caja.press('Control+Enter'); await asentado(page, 800);
  ok(!(await abierto(page)), 'Control+Intro lo envía y cierra el redactor');
  const ultimo = await svc(page, (s) => s.correoDe(s.casaActiva())[0]?.cuerpo);
  ok(ultimo === 'Primera línea', `y lo enviado es lo escrito: «${ultimo}»`);

  // Lo que no se ve tampoco es un mensaje: con una unión de palabras y un
  // espacio de anchura cero, ni el botón ni el atajo envían, y se dice por
  // qué.
  await reabrir(page);
  const enviar = page.getByRole('button', { name: 'Enviar', exact: true });
  await caja.fill('x'); await asentado(page, 150);
  const conLetra = await enviar.isEnabled();
  await caja.fill(' \u2060\u200B '); await asentado(page, 150);
  await caja.press('Control+Enter'); await ventana(page, 300, 'con solo lo que no se ve, Control+Intro no envía');
  const vacio = (await page.locator('#mensaje-error').innerText().catch(() => '')).trim();
  ok(conLetra && await enviar.isEnabled() && await abierto(page) && vacio === 'No se ha enviado: el mensaje está vacío. Escríbelo y envíalo.',
     `con solo lo que no se ve, Control+Intro no envía nada, y lo dice: «${vacio}»`);
  await caja.fill(''); await caja.press('Control+Enter'); await ventana(page, 300, 'con el campo vacío, Control+Intro no envía');
  ok(await abierto(page), 'con el campo vacío, Control+Intro tampoco envía nada');
  const atajo = page.locator('[data-atajo]');
  ok(await atajo.isVisible() && (await atajo.innerText()).trim() === 'Control+Intro lo envía.',
     `y con un ratón a mano, el redactor dice el atajo: «${(await atajo.innerText()).trim()}»`);
  await page.close();
}

// Que el mensaje se vea entero mientras se escribe, con la caja que crece, lo
// mira `firma`, con la de la contribución, que crece igual.

console.log('\n— Sin nada entre lo que buscar, no se ofrece buscar —');
{
  // El directorio del Participante abre por los Gestores, que en la casa
  // sembrada son uno: nada entre lo que buscar. Y su buzón, sin el correo
  // sembrado, vacío.
  const page = await ir('Participante', 'Votación', '/#/comunicacion');
  await svc(page, (s) => s.enCasa(s.casaActiva(), _c => ({ ..._c, correo: [] })));
  await quieto(page);
  const d = await comp(page, (c) => ({ personas: c.contactos().length, mensajes: c.mensajesBuzon().length }), 'app-comunicacion');
  const directorio = page.getByRole('searchbox', { name: 'Buscar en el directorio' });
  const buzon = page.getByRole('searchbox', { name: 'Buscar en este buzón' });
  ok(d.mensajes === 0 && await buzon.count() === 0 && await page.getByText(/Se ven 0 de 0/).count() === 0,
     'con el buzón vacío, ni buscador de mensajes ni «Se ven 0 de 0»');
  await page.getByRole('link', { name: 'Directorio', exact: true }).click(); await quieto(page);
  ok(d.personas === 1 && await directorio.count() === 0,
     `y con ${d.personas} persona en el directorio, no hay buscador de personas`);
  const enlaces = page.getByRole('link', { name: 'Participantes', exact: true });
  await enlaces.first().click(); await quieto(page);
  ok(await directorio.count() === 1, 'en un canal con varias personas, el buscador vuelve');
  // La consulta pasa de un grupo a otro, y con ella el de una persona enseña
  // el buscador. Vaciarla con la cruz no lo quita hasta cambiar de grupo: se
  // llevaría el foco que la cruz devuelve al campo, y el foco caería al
  // cuerpo.
  const enfocado = () => page.evaluate(() => document.activeElement?.id || document.activeElement?.tagName.toLowerCase());
  const gestores = page.getByRole('link', { name: 'Gestores', exact: true });
  await directorio.fill('zz');
  await gestores.first().click(); await quieto(page);
  ok(await directorio.count() === 1 && await directorio.inputValue() === 'zz',
     'con una consulta traída de otro grupo, el de una persona enseña el buscador');
  await page.getByRole('button', { name: 'Limpiar búsqueda de personas', exact: true }).click(); await quieto(page);
  const trasLimpiar = await enfocado();
  ok(trasLimpiar === 'buscar-personas' && await directorio.inputValue() === '',
     `vaciarla con la cruz deja el campo, y el foco en él (está en ${trasLimpiar})`);
  await enlaces.first().click(); await quieto(page);
  await gestores.first().click(); await quieto(page);
  ok(await directorio.count() === 0, 'y al volver al grupo sin consulta, ya no lo enseña');
  // Lo mismo en el buzón, con la consulta de recibidos en enviados, vacío.
  await svc(page, (s) => {
    s.enCasa(s.casaActiva(), _c => ({ ..._c, correo: [{ id: 'vacio-1', de: { miembro: 'José García' }, para: { miembro: s.miNombre() }, cuerpo: 'Horario del taller', grupo: 'gestores', enviado: Date.now() }] }));
  });
  await page.locator('a[data-vista="buzon"]').click(); await quieto(page);
  await buzon.fill('taller');
  await page.getByRole('button', { name: /^Enviados/ }).click(); await quieto(page);
  ok(await buzon.count() === 1, 'en enviados, vacío, la consulta de recibidos sigue a la vista');
  await page.getByRole('button', { name: 'Limpiar búsqueda', exact: true }).click(); await quieto(page);
  const enElBuzon = await enfocado();
  ok(enElBuzon === 'buscar-mensajes' && await buzon.inputValue() === '',
     `y vaciarla deja el campo, con el foco (está en ${enElBuzon})`);
  await page.close();
}

console.log('\n— Buscar mensajes conserva el buzón y permite volver a la lista completa —');
for (const width of [1400, 390]) {
  const page = await ir('Participante', 'Votación', '/#/comunicacion');
  await page.setViewportSize({ width, height: 900 });
  await svc(page, (s) => {
    const yo = s.miNombre();
    s.enCasa(s.casaActiva(), _c => ({ ..._c, correo: [
      { id: 'buscar-1', de: { miembro: 'José García' }, para: { miembro: yo }, cuerpo: 'Revisión de biblioteca', grupo: 'gestores', enviado: Date.now() },
      { id: 'buscar-2', de: { miembro: 'Luis' }, para: { miembro: yo }, cuerpo: 'Horario del taller', grupo: 'participantes', enviado: Date.now() },
      { id: 'buscar-3', de: { miembro: yo }, para: { miembro: 'José García' }, cuerpo: 'Gracias por la revisión', grupo: 'gestores', enviado: Date.now() }
    ] }));
  });
  const buscar = page.getByRole('searchbox', { name: 'Buscar en este buzón' });
  // El recuento a la vista: la región que lo anuncia, detrás, dice lo mismo un
  // momento después.
  const resumen = page.locator('#buscar-mensajes-resultado');
  await buscar.fill('jose revision');
  await resumen.filter({ hasText: 'Se ve 1 de 2 mensajes recibidos.' }).waitFor();
  ok(await page.getByText('Revisión de biblioteca', { exact: true }).isVisible(), `${width}px: encuentra texto y remitente sin tildes`);
  ok(!await page.getByText('Horario del taller', { exact: true }).isVisible(), `${width}px: oculta las otras coincidencias`);
  ok((await page.locator('app-comunicacion section mark').allInnerTexts()).join('|') === 'José|Revisión',
     `${width}px: marca lo buscado en el remitente y en el texto, con sus tildes`);
  await page.getByRole('button', { name: /^Enviados/ }).click();
  await resumen.filter({ hasText: 'Se ve 1 de 1 mensaje enviado.' }).waitFor();
  ok(await page.getByText('Gracias por la revisión', { exact: true }).isVisible(), `${width}px: mantiene la consulta al cambiar de buzón`);
  await buscar.fill('inexistente');
  await page.getByText('«inexistente» no sale en los mensajes enviados.', { exact: true }).waitFor();
  ok((await resumen.innerText()).includes('0 de 1'), `${width}px: distingue una búsqueda vacía de un buzón vacío`);
  await page.getByRole('button', { name: 'Limpiar búsqueda' }).click();
  await resumen.filter({ hasText: 'Se ve 1 de 1 mensaje enviado.' }).waitFor();
  ok(await buscar.inputValue() === '' && await buscar.evaluate(el => el === document.activeElement), `${width}px: limpiar devuelve el foco al campo`);
  ok(await page.getByText('Gracias por la revisión', { exact: true }).isVisible(), `${width}px: limpiar recupera el mensaje`);
  await buscar.fill('gracias'); await page.locator('app-comunicacion mark').first().waitFor();
  await buscar.dispatchEvent('keydown', { key: 'Escape', code: 'Escape', isComposing: true }); await ventana(page, 200, 'el Escape de una composición no vacía la búsqueda');
  ok(await buscar.inputValue() === 'gracias' && await page.locator('app-comunicacion mark').count() > 0,
     `${width}px: el Escape que descarta un texto a medio componer no vacía la búsqueda`);
  // Safari no marca `isComposing`: entrega la tecla final con el código 229.
  await buscar.dispatchEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 229 }); await ventana(page, 200, 'ni el Escape con el código 229, como en Safari');
  ok(await buscar.inputValue() === 'gracias' && await page.locator('app-comunicacion mark').count() > 0,
     `${width}px: ni el que llega con el código 229, como en Safari`);
  await buscar.press('Escape');
  await page.locator('app-comunicacion mark').first().waitFor({ state: 'detached' });
  ok(await buscar.inputValue() === '' && await buscar.evaluate(el => el === document.activeElement)
     && await page.locator('app-comunicacion mark').count() === 0,
     `${width}px: Escape vacía la búsqueda, quita las marcas y deja el foco en el campo`);
  await buscar.fill('Gracias revisiom');
  await page.locator('[data-sin-palabra]').waitFor();
  ok((await resumen.innerText()).includes('Sin «revisiom» saldría 1.'), `${width}px: una errata que vacía la lista se nombra, con lo que saldría sin ella`);
  await page.locator('[data-sin-palabra]').click();
  await page.locator('[data-sin-palabra]').waitFor({ state: 'detached' });
  ok(await buscar.inputValue() === 'Gracias' && await buscar.evaluate(el => el === document.activeElement)
     && await page.getByText('Gracias por la revisión', { exact: true }).isVisible(),
     `${width}px: «Buscar sin» quita solo esa palabra y devuelve el foco al campo`);
  // La palabra se nombra y se quita tal como se tecleó: con mayúscula y
  // delante, también.
  await page.getByRole('button', { name: /^Recibidos/ }).click();
  await buscar.fill('Revisiom biblioteca');
  await page.locator('[data-sin-palabra]').waitFor();
  const sinPalabra = (await page.locator('[data-sin-palabra]').innerText()).trim();
  ok((await resumen.innerText()).includes('Sin «Revisiom» saldría 1.') && sinPalabra === 'Buscar sin «Revisiom»',
     `${width}px: con «Revisiom biblioteca», la errata se nombra como se escribió: «${sinPalabra}»`);
  await page.locator('[data-sin-palabra]').click();
  await page.locator('[data-sin-palabra]').waitFor({ state: 'detached' });
  ok(await buscar.inputValue() === 'biblioteca' && await page.getByText('Revisión de biblioteca', { exact: true }).isVisible(),
     `${width}px: y quitarla deja «${await buscar.inputValue()}», con su mensaje`);
  await buscar.fill('');
  const box = await buscar.boundingBox();
  ok(box.width > 100 && box.x >= 0 && box.x + box.width <= width, `${width}px: el campo cabe en la pantalla`);
  await page.getByRole('link', { name: 'Directorio', exact: true }).click(); await quieto(page);
  const enlaces = page.getByRole('link', { name: 'Participantes', exact: true });
  await (width >= 768 ? enlaces.first() : enlaces.last()).click();
  const directorio = page.getByRole('searchbox', { name: 'Buscar en el directorio' });
  const personas = await comp(page, (c) => c.contactos(), 'app-comunicacion');
  const elegida = personas.at(-1);
  ok(personas.length > 1, `${width}px: hay varias personas entre las que buscar`);
  await directorio.fill(llano(elegida.nombre).toUpperCase());
  const deEllas = page.locator('#buscar-personas-resultado');
  await deEllas.filter({ hasText: `Se ve 1 de ${personas.length} personas en Participantes.` }).waitFor();
  const filas = page.locator('table tbody tr');
  ok(await filas.count() === 1, `${width}px: la búsqueda reduce el directorio a la persona elegida`);
  ok((await filas.first().locator('mark').first().innerText()) === elegida.nombre.split(' ')[0],
     `${width}px: el nombre lleva marcado lo buscado`);
  ok((await filas.first().locator('td').first().innerText()).trim() === String(personas.length), `${width}px: conserva su número original`);
  await filas.getByRole('button', { name: 'Escribir a ' + elegida.nombre, exact: true }).click();
  const escritura = page.getByRole('dialog', { name: 'Escribir a ' + elegida.nombre, exact: true });
  await escritura.waitFor();
  ok(await escritura.isVisible(), `${width}px: escribir desde la lista filtrada abre el destinatario correcto`);
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await directorio.fill('sin coincidencias imposibles');
  await page.getByText('«sin coincidencias imposibles» no sale en Participantes.', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Limpiar búsqueda de personas', exact: true }).click();
  await deEllas.filter({ hasText: `Se ven ${personas.length} de ${personas.length} personas en Participantes.` }).waitFor();
  ok(await filas.count() === personas.length, `${width}px: limpiar recupera el directorio completo`);
  ok(await page.locator('app-comunicacion mark').count() === 0, `${width}px: y sin búsqueda no queda nada marcado`);
  ok(await directorio.evaluate(el => el === document.activeElement), `${width}px: el foco vuelve al buscador del directorio`);
  await page.close();
}

console.log('\n— Cerrar sin enviar no tira lo escrito: vuelve al escribir a la misma persona —');
{
  // Desde los Participantes, que son muchos: la pestaña de los Gestores, en la
  // casa sembrada, tiene uno solo, y no llegaría a comprobarse que a otra
  // persona se le escribe desde cero.
  const page = await ir('Participante', 'Votación', '/#/comunicacion#participantes');
  const sobres = page.getByRole('button', { name: /^Escribir a / });
  const campo = page.getByRole('textbox', { name: 'Texto del mensaje' });
  const cerrado = () => hasta(page, (d) => !document.querySelector(d), DIALOGO);
  const deBorrador = () => page.getByText('Es el borrador que dejaste sin enviar.').count();
  const [primera, segunda] = (await sobres.evaluateAll((bs) => bs.slice(0, 2).map((b) => b.getAttribute('aria-label') || b.textContent.trim())))
    .map((n) => n.replace(/^Escribir a /, ''));
  ok(await sobres.count() >= 2, `hay a quién más escribir: ${await sobres.count()} sobres, entre ellos los de ${primera} y ${segunda}`);
  await sobres.first().click(); await asentado(page, 900);
  const texto = 'Quería preguntarte por el calendario de la votación.';
  await campo.fill(texto);
  await page.keyboard.press('Escape'); await cerrado();
  ok(!(await abierto(page)), 'Escape cierra el redactor con texto, como siempre');

  await sobres.first().click(); await asentado(page, 700);
  ok(await campo.inputValue() === texto, `y al volver a escribir a ${primera} el texto sigue ahí`);
  ok(await deBorrador() === 1, 'dicho como lo que es: un borrador sin enviar');

  await page.getByRole('button', { name: 'Cancelar', exact: true }).click(); await cerrado();
  await sobres.nth(1).click(); await asentado(page, 700);
  ok(await campo.inputValue() === '' && await deBorrador() === 0,
     `a otra persona, ${segunda}, se le escribe desde cero: el borrador no pasa de un destinatario a otro`);
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click(); await cerrado();
  await sobres.first().click(); await asentado(page, 700);
  ok(await campo.inputValue() === texto && await deBorrador() === 1,
     `y el de ${primera} sigue esperándole: abrir el de otra no lo pisa`);

  // Corregirlo es seguir con él. Si se vacía a mano, o se escribe otro encima,
  // lo que hay es de ahora: la nota se va, y con ella «Descartarlo», que se lo
  // llevaría como si fuera lo de antes.
  await campo.press('End'); await page.keyboard.type(' Gracias.'); await asentado(page, 200);
  const corregido = await deBorrador();
  await campo.selectText(); await page.keyboard.press('Delete'); await asentado(page, 200);
  await page.keyboard.type('Otra cosa: ¿quién coteja las altas?'); await asentado(page, 200);
  const vaciado = await deBorrador();
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click(); await cerrado();
  await sobres.first().click(); await asentado(page, 700);
  const nuevo = await deBorrador();
  await campo.selectText(); await page.keyboard.type('Retiro la pregunta.'); await asentado(page, 200);
  const encima = await deBorrador();
  ok(corregido === 1 && vaciado === 0 && nuevo === 1 && encima === 0,
     `corregido, sigue siendo el borrador; vaciado a mano o con otro texto escrito encima, no: la nota se va (${[corregido, vaciado, nuevo, encima].join(', ')})`);
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click(); await cerrado();

  await sobres.first().click(); await asentado(page, 700);
  await page.getByRole('button', { name: 'Descartarlo' }).click(); await asentado(page, 300);
  ok(await campo.inputValue() === '' && (await foco(page))?.etiqueta === 'textarea', '«Descartarlo» lo vacía y deja el foco en el campo');
  await campo.fill('Un mensaje que sí se envía.');
  await page.getByRole('button', { name: 'Enviar', exact: true }).click(); await asentado(page, 800);
  await sobres.first().click(); await asentado(page, 700);
  ok(await campo.inputValue() === '', 'y lo enviado no vuelve como borrador');
  await page.close();
}

console.log('\n— «?» enseña los atajos de teclado, en un diálogo de verdad —');
{
  const page = await ir('Participante', 'Votación', '/#/ayuda');
  const lista = page.locator('dialog[data-atajos]');
  ok(!await lista.evaluate(d => d.open), 'cerrado de entrada');
  const campo = page.locator('#buscar-preguntas');
  await campo.focus();
  await page.keyboard.type('¿qué?');
  ok(await campo.inputValue() === '¿qué?' && !await lista.evaluate(d => d.open), 'en un campo, «?» se escribe y no abre nada');
  await page.locator('h1').click();
  await page.keyboard.press('?');
  await asentado(page, 200);
  const estado = await page.evaluate(() => {
    const d = document.querySelector('dialog[data-atajos]');
    return { abierto: d.open, modal: d.matches(':modal'), dentro: d.contains(document.activeElement) };
  });
  ok(estado.abierto && estado.modal && estado.dentro, 'fuera de un campo, «?» abre la lista como modal y con el foco dentro');
  ok(await page.getByRole('dialog', { name: 'Atajos de teclado' }).count() === 1, 'con su nombre');
  const texto = await lista.innerText();
  ok(['Ir al buscador', 'Vaciar un buscador', 'confirmar de una vez', 'volver a empezar'].every(t => texto.includes(t)), 'y los atajos que la aplicación tiene');
  // También el de enviar un mensaje, con la tecla que dice su redactor:
  // Control, o ⌘ en un Mac.
  const enviar = await lista.evaluate((d) => {
    const dd = [...d.querySelectorAll('dd')].find((x) => /enviarlo/.test(x.textContent));
    return dd ? [...dd.previousElementSibling.querySelectorAll('kbd')].map((k) => k.textContent.trim()) : [];
  });
  ok(JSON.stringify(enviar) === JSON.stringify(['Control', 'Intro']),
     `y el de enviar un mensaje, Control con Intro, como lo dice su redactor (${JSON.stringify(enviar)})`);
  // Las flechas de la barra de confirmar, dibujadas y a la medida de su tecla:
  // la letra de las teclas no las trae. Y entre las dos teclas, su hueco, que
  // Angular quita si es un espacio de la plantilla.
  const flechas = await lista.evaluate((d) => {
    // Las de la barra, por lo que hacen: hay más atajos de dos teclas.
    const par = [...d.querySelectorAll('dd')].find((dd) => /un décimo/.test(dd.textContent))?.previousElementSibling;
    return [...(par?.querySelectorAll('kbd') ?? [])].map((k) => {
      const svg = k.querySelector('svg'), r = k.getBoundingClientRect();
      return { ancho: svg ? Math.round(svg.getBoundingClientRect().width) : 0, letra: parseFloat(getComputedStyle(k).fontSize),
               oye: k.textContent.trim(), izquierda: r.left, derecha: r.right };
    });
  });
  const hueco = flechas.length === 2 ? Math.round(flechas[1].izquierda - flechas[0].derecha) : 0;
  ok(flechas.length === 2 && flechas.every((f) => f.ancho >= f.letra) && hueco >= 2
     && flechas[0].oye === 'Flecha derecha' && flechas[1].oye === 'Flecha izquierda',
     `las flechas van dibujadas en sus teclas (${flechas.map((f) => `${f.ancho} px con la letra a ${f.letra}`).join(' y ')}), con ${hueco} px entre las dos, y se oyen «${flechas.map((f) => f.oye).join('» y «')}»`);
  await page.keyboard.press('Escape'); await asentado(page, 200);
  ok(!await lista.evaluate(d => d.open), 'Escape la cierra');
  await page.close();
}

// Con otro diálogo abierto, «?» no abre encima la lista: serían dos ventanas
// modales, una sobre otra.
console.log('\n— Con el redactor abierto, «?» no abre encima la lista de atajos —');
{
  const page = await abrir();
  await page.locator(DIALOGO).getByRole('button', { name: 'Cerrar', exact: true }).focus();
  await page.keyboard.press('?'); await ventana(page, 200, 'con el redactor abierto, «?» no abre la lista de atajos');
  const abiertos = await page.evaluate(() =>
    [...document.querySelectorAll('dialog[open]')].map((d) => d.hasAttribute('data-atajos') ? 'la lista de atajos' : 'el redactor'));
  ok(abiertos.length === 1 && abiertos[0] === 'el redactor',
     `con el foco en el «Cerrar» del redactor, «?» no abre nada más: ${abiertos.join(' y ')}`);
  await page.close();
}

console.log('\n— Y el pie la ofrece a quien no sabe que «?» existe —');
{
  const page = await ir('Participante', 'Votación', '/#/metodologia');
  const boton = page.locator('footer [data-ver-atajos]');
  ok(await boton.isVisible(), 'el pie lleva el botón «Atajos de teclado»');
  ok(await boton.getAttribute('aria-keyshortcuts') === '?', 'y dice con qué tecla se abre sin él');
  await boton.click(); await asentado(page, 200);
  const lista = page.locator('dialog[data-atajos]');
  ok(await lista.evaluate(d => d.open && d.matches(':modal')), 'al pulsarlo abre la lista, como modal');
  await page.getByRole('button', { name: 'Cerrar' }).click(); await asentado(page, 200);
  ok(!await lista.evaluate(d => d.open), '«Cerrar» la cierra');
  ok(await boton.evaluate(e => e === document.activeElement), 'y el foco vuelve al botón del pie');
  await page.close();
  const tactil = await nuevaSesion({ viewport: { width: 390, height: 800 }, tactil: true, etiqueta: 'táctil' });
  await tactil.goto(URL + '/#/metodologia'); await quieto(tactil);
  ok(await tactil.locator('footer [data-ver-atajos]').count() === 1 && !await tactil.locator('footer [data-ver-atajos]').isVisible(), 'en un teléfono, sin teclado, el botón no sale');
  await tactil.close();
}

// Con la lista abierta se puede cambiar de pantalla debajo, con atrás o
// adelante, y lo que la abrió se va con la suya: el pie es de cada pantalla. Al
// cerrarla, el navegador no tiene adónde devolver el foco, y caería al
// principio de la página; va adonde va al navegar: al título de la pantalla
// nueva o, si vuelve a una altura que no lo deja ver, a lo primero que se ve.
console.log('\n— Si lo que abrió la lista se fue con la pantalla de debajo, el foco va al contenido —');
{
  const page = await ir('Participante', 'Votación', '/#/ayuda');
  await page.goto(URL + '/#/metodologia'); await quieto(page);
  const lista = page.locator('dialog[data-atajos]');
  const enfocado = () => page.evaluate(() => {
    const a = document.activeElement;
    const h1 = document.querySelector('main h1');
    const arriba = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    const t = h1.getBoundingClientRect(), r = a?.getBoundingClientRect();
    // El título se ve si asoma su mitad; lo enfocado, si asoma su principio.
    const tituloSeVe = t.top + t.height / 2 >= arriba && t.top + t.height / 2 < innerHeight;
    if (!a || a === document.body) return { donde: 'el cuerpo', bien: false, tituloSeVe };
    const aLaVista = !!a.closest('main') && r.top >= arriba - 1 && r.top < innerHeight;
    return { donde: `${a.tagName.toLowerCase()} «${(a.textContent || '').trim().slice(0, 40)}»`, tituloSeVe,
             bien: tituloSeVe ? a === h1 : a !== h1 && aLaVista };
  });
  // Con el botón del pie y «Cerrar», hacia atrás.
  await page.locator('footer [data-ver-atajos]').click(); await asentado(page, 200);
  await page.goBack(); await quieto(page);
  ok(await lista.evaluate(d => d.open) && page.url().endsWith('#/ayuda'),
     'con la lista abierta, «atrás» cambia la pantalla de debajo y la lista sigue');
  await page.getByRole('button', { name: 'Cerrar' }).click(); await asentado(page, 300);
  let foco = await enfocado();
  ok(!await lista.evaluate(d => d.open) && foco.bien && foco.tituloSeVe,
     `al cerrarla con «Cerrar», el foco va al título de la pantalla nueva, no al principio (${foco.donde})`);
  // Con «?» desde un enlace del contenido y Escape, hacia adelante.
  await page.locator('main a[href]').first().focus();
  await page.keyboard.press('?'); await asentado(page, 200);
  await page.goForward(); await quieto(page);
  ok(await lista.evaluate(d => d.open) && page.url().endsWith('#/metodologia'), 'y lo mismo hacia adelante, abierta con «?»');
  await page.keyboard.press('Escape'); await asentado(page, 300);
  // «Adelante» la devuelve abajo, donde se dejó al abrir la lista desde el pie.
  foco = await enfocado();
  ok(!await lista.evaluate(d => d.open) && foco.bien && !foco.tituloSeVe,
     `al cerrarla con Escape, al contenido: la pantalla vuelve abajo, y el foco, a lo primero que se ve (${foco.donde})`);
  // Sin cambiar de pantalla, el foco vuelve a donde estaba, que sigue ahí.
  const enlace = page.locator('main a[href]').first();
  await enlace.focus();
  await page.keyboard.press('?'); await asentado(page, 200);
  await page.keyboard.press('Escape'); await asentado(page, 300);
  ok(await enlace.evaluate(e => e === document.activeElement), 'sin cambiar de pantalla, vuelve a lo que la abrió');
  await page.close();
}

// El navegador devuelve el foco al cerrar un diálogo, pero no lo trae a la
// vista: si la página se mueve con la ventana abierta, el botón del pie se
// queda con él fuera, y quien navega con el teclado no ve dónde está.
console.log('\n— Y si la página se movió con la lista abierta, lo que la abrió vuelve a la vista con el foco —');
{
  const page = await ir('Participante', 'Votación', '/#/metodologia');
  const boton = page.locator('footer [data-ver-atajos]');
  await boton.focus();
  await page.keyboard.press('Enter'); await asentado(page, 200);
  await page.evaluate(() => window.scrollTo(0, 0)); await dosFotogramas(page);
  const movida = await page.evaluate(() => ({ y: scrollY, abierta: !!document.querySelector('dialog:modal') }));
  await page.keyboard.press('Escape'); await asentado(page, 300);
  const d = await boton.evaluate((e) => {
    const r = e.getBoundingClientRect();
    return { foco: e === document.activeElement, arriba: Math.round(r.top), abajo: Math.round(r.bottom), alto: innerHeight };
  });
  ok(movida.abierta && d.foco && d.arriba >= 0 && d.abajo <= d.alto,
     `con la página arriba (${movida.y} px), al cerrarla con Escape el botón del pie tiene el foco y se ve (a ${d.arriba} px de ${d.alto})`);

  // Pero si ya no se veía al abrirla, la página se queda donde se leía. Al
  // llegar, el foco está en el título, que queda arriba en cuanto se baja.
  await page.goto(URL + '/#/ayuda'); await quieto(page);
  const enElTitulo = await page.evaluate(() => document.activeElement?.matches('main h1') ?? false);
  await page.evaluate(() => window.scrollTo(0, 1200)); await dosFotogramas(page);
  const leyendo = await page.evaluate(() => Math.round(scrollY));
  await page.keyboard.press('?'); await asentado(page, 200);
  const abierta = await page.evaluate(() => !!document.querySelector('dialog:modal'));
  await page.keyboard.press('Escape'); await asentado(page, 300); await desplazamientoAcabado(page);
  const alCerrar = await page.evaluate(() => Math.round(scrollY));
  ok(enElTitulo && leyendo > 0 && abierta && alCerrar === leyendo,
     `leyendo a ${leyendo} px, con el foco en el título, abrirla con «?» y cerrarla deja la página ahí (a ${alCerrar} px)`);

  // Safari, en el Mac, sube la página al cerrar una ventana, y no da el foco al
  // botón que la abre. Se imitan las dos cosas, al cerrarla de las dos maneras.
  await page.evaluate(COMO_SAFARI);
  await page.evaluate(() => document.querySelector('dialog[data-atajos]').addEventListener('close', () => scrollTo(0, 0), true));
  const alturas = [];
  for (const cerrar of [() => page.keyboard.press('Escape'), () => page.getByRole('button', { name: 'Cerrar' }).click()]) {
    await boton.click(); await asentado(page, 200);
    const antes = await page.evaluate(() => Math.round(scrollY));
    await cerrar(); await asentado(page, 300);
    alturas.push([antes, await page.evaluate(() => Math.round(scrollY))]);
  }
  ok(alturas.every(([antes, tras]) => antes > 0 && tras === antes),
     `y como en Safari, que sube la página al cerrarla, se queda donde estaba: ${alturas.map(([antes, tras]) => `de ${antes} a ${tras} px`).join(' y ')}`);
  await page.close();
}

console.log('\n— Cerrar la lista con su botón no pliega lo desplegado debajo, y el foco vuelve a ello —');
{
  // En el teléfono, la hoja del día se pliega con un clic fuera de ella. El de
  // «Cerrar» es de la lista: si le llegara, se llevaría «−7», adonde ha de
  // volver el foco, que se quedaría en el cuerpo de la página.
  const page = await ir('Anfitrión', 'Verificación');
  await alAncho(page, 390, 844);
  const lista = page.locator('dialog[data-atajos]');
  const hoja = page.locator('#dia-demo');
  await page.locator('[data-desplegar-dia]').click(); await asentado(page, 300);
  const menos7 = hoja.locator('[data-mover="-7"]');
  await menos7.focus();
  await page.keyboard.press('?'); await asentado(page, 200);
  ok(await lista.evaluate(d => d.open) && await hoja.count() === 1, 'con la hoja del día abierta, «?» abre encima la lista');
  await lista.getByRole('button', { name: 'Cerrar' }).click(); await asentado(page, 400);
  const donde = () => page.evaluate(() => {
    const a = document.activeElement;
    return !a || a === document.body ? 'el cuerpo' : `${a.tagName.toLowerCase()} «${(a.getAttribute('aria-label') || a.textContent || '').trim()}»`;
  });
  ok(!await lista.evaluate(d => d.open) && await hoja.count() === 1 && await menos7.evaluate(b => b === document.activeElement),
     `al cerrarla con «Cerrar», la hoja sigue abierta y el foco vuelve a «−7» (está en ${await donde()})`);
  // «Más», abajo, se pliega cuando el foco sale de él; subir a la lista no es
  // salir: al cerrarla, el foco vuelve a su destino, y sigue abierto.
  await page.locator('[data-mover="-7"]').evaluate((b) => b.blur());
  const mas = page.locator('app-navegacion-inferior button[aria-expanded]');
  await mas.click(); await asentado(page, 300);
  const destino = page.locator('#destinos-mas a').first();
  await destino.focus();
  await page.keyboard.press('?'); await asentado(page, 200);
  ok(await lista.evaluate(d => d.open) && await mas.getAttribute('aria-expanded') === 'true',
     'con el foco en «Más», «?» abre la lista sin plegarlo');
  await lista.getByRole('button', { name: 'Cerrar' }).click(); await asentado(page, 400);
  ok(await mas.getAttribute('aria-expanded') === 'true' && await destino.evaluate(a => a === document.activeElement),
     `y al cerrarla, «Más» sigue abierto con el foco en su destino (está en ${await donde()})`);
  await page.keyboard.press('Escape'); await asentado(page, 200);
  await alAncho(page, 1400, 1000);
  const cuenta = page.locator('app-menu button[aria-expanded]').last();
  await cuenta.click(); await asentado(page, 300);
  const perfil = page.locator('app-menu [id^="menu-"] a').first();
  await perfil.focus();
  await page.keyboard.press('?'); await asentado(page, 200);
  await lista.getByRole('button', { name: 'Cerrar' }).click(); await asentado(page, 400);
  ok(await cuenta.getAttribute('aria-expanded') === 'true' && await perfil.evaluate(a => a === document.activeElement),
     'el menú de la cuenta tampoco se pliega por la lista: al cerrarla, el foco vuelve a lo que tenía dentro');
  await page.close();
}

console.log('\n— Con la ventana abierta, lo de detrás se queda quieto —');
{
  // La rueda sobre el velo o la tarjeta, y AvPág o Fin con el foco dentro, no
  // bajan la página de debajo. Las dos ventanas, sobre páginas largas: los
  // atajos en el manual y el redactor en el directorio.
  const CASOS = [
    ['la lista de atajos', '/#/manual/participante', async (page) => {
      await page.evaluate(() => { window.scrollTo(0, 1500); document.activeElement?.blur(); });
      await page.keyboard.press('?');
    }],
    ['el redactor', '/#/comunicacion#participantes', (page) => page.getByRole('button', { name: /^Escribir a / }).first().click()]
  ];
  for (const [cual, ruta, abrirla] of CASOS) {
    const page = await ir('Participante', 'Votación', ruta);
    await alAncho(page, 1400, 500);
    await abrirla(page); await hasta(page, () => !!document.querySelector('dialog:modal'));
    const antes = await page.evaluate(() => ({
      y: scrollY, queda: document.documentElement.scrollHeight - innerHeight - scrollY, abierta: !!document.querySelector('dialog:modal')
    }));
    ok(antes.abierta && antes.y > 0 && antes.queda > 1000,
       `${cual} se abre a ${Math.round(antes.y)} px de arriba, con ${Math.round(antes.queda)} por bajar`);
    const movida = [];
    for (const [x, donde] of [[8, 'la rueda sobre el velo'], [700, 'la rueda sobre la tarjeta']]) {
      await page.mouse.move(x, 250); await page.mouse.wheel(0, 800);
      await ventana(page, 300, `que ${donde}, con la ventana abierta, no mueva la página de detrás`);
      const y = await page.evaluate(() => scrollY);
      if (y !== antes.y) movida.push(`${donde}, a ${Math.round(y)}`);
    }
    for (const tecla of ['PageDown', 'End']) {
      await page.keyboard.press(tecla);
      await ventana(page, 300, `que ${tecla}, con la ventana abierta, no mueva la página de detrás`);
      const y = await page.evaluate(() => scrollY);
      if (y !== antes.y) movida.push(`${tecla}, a ${Math.round(y)}`);
    }
    ok(movida.length === 0 && await page.evaluate(() => !!document.querySelector('dialog:modal')),
       `${cual}: ni la rueda sobre el velo o la tarjeta ni AvPág o Fin mueven la página`
       + (movida.length ? `; la movieron ${movida.join('; ')}` : ''));
    await page.keyboard.press('Escape'); await hasta(page, () => !document.querySelector('dialog:modal'));
    const cerrada = await page.evaluate(() => ({ y: scrollY, abierta: !!document.querySelector('dialog:modal') }));
    await page.mouse.move(700, 250); await page.mouse.wheel(0, 300);
    await hasta(page, (y) => scrollY > y, cerrada.y);
    const luego = await page.evaluate(() => scrollY);
    ok(!cerrada.abierta && cerrada.y === antes.y && luego > cerrada.y,
       `y al cerrar se sigue donde se estaba (${Math.round(cerrada.y)} px), y la rueda vuelve a mover la página (a ${Math.round(luego)})`);
    await page.close();
  }

  // Al abrirla nada se corre de lado. Con barra de desplazamiento visible (la
  // de las comprobaciones va oculta), una página que deja de desplazarse la
  // pierde y lo centrado se corre; el hueco se guarda.
  const { chromium } = await import('playwright');
  const conBarra = await chromium.launch({ executablePath: chromiumDeLaMaquina(chromium), ignoreDefaultArgs: ['--hide-scrollbars'] });
  const page = await conBarra.newPage({ viewport: { width: 1400, height: 800 } });
  await vigilar(page, fallos, 'con la barra a la vista');
  await page.addInitScript(SIN_AVISO);
  await page.goto(URL + '/#/metodologia'); await quieto(page);
  const sitio = () => page.evaluate(() => ({
    barra: innerWidth - document.documentElement.clientWidth,
    titulo: document.querySelector('main h1').getBoundingClientRect().left,
    abierta: !!document.querySelector('dialog:modal')
  }));
  const a = await sitio();
  await page.locator('main h1').click(); await page.keyboard.press('?'); await asentado(page, 300);
  const z = await sitio();
  ok(a.barra > 0 && z.abierta && Math.abs(z.titulo - a.titulo) < 0.5,
     `con la barra a la vista (${a.barra} px), abrir la lista no corre el título: de ${a.titulo} a ${z.titulo} px`);

  // Y el hueco guardado no queda claro junto a la página velada: el velo
  // cubre la ventana, sin el hueco, que es del lienzo.
  const BANDA = { x: 1400 - a.barra - 8, y: 380, width: a.barra + 8, height: 40 };
  const tonos = await enLaCaptura(page, BANDA, (k, { data: px, width: w, height: h }, barra) => {
    const media = (x0, x1) => [0, 1, 2].map((c) => {
      let suma = 0;
      for (let y = 0; y < h; y++) for (let x = x0; x < x1; x++) suma += px[(y * w + x) * 4 + c];
      return Math.round(suma / (h * (x1 - x0)));
    });
    return { pagina: media(0, w - barra), hueco: media(w - barra, w) };
  }, a.barra);
  const salto = Math.max(...tonos.hueco.map((v, i) => Math.abs(v - tonos.pagina[i])));
  ok(salto < 12, `y el hueco del carril va velado como la página: rgb(${tonos.hueco}) junto a rgb(${tonos.pagina})`);
  await conBarra.close();
}

// Sobre la sala de votación, Escape y los clics fuera deshacen la elección. Lo
// que se hace dentro de una capa (la lista de atajos) o para callar un globo no
// llega a la sala: es de la capa, o del globo.
console.log('\n— Cerrar una capa o callar un globo sobre la sala no deshace la elección —');
{
  const page = await enLaSala();
  const elegido = () => comp(page, (c) => c.elegida(), 'app-votacion');
  await page.locator('[data-duelo]').nth(0).locator('[data-texto-del-voto]').click(); await asentado(page, 300);
  ok(await elegido() === 'A' && await page.getByRole('slider').count() === 1, 'con la primera elegida y su barra abierta');
  const lista = page.locator('dialog[data-atajos]');
  await page.keyboard.press('?'); await asentado(page, 200);
  ok(await lista.evaluate(d => d.open), '«?» abre encima la lista de atajos');
  await page.keyboard.press('Escape'); await asentado(page, 300);
  ok(!await lista.evaluate(d => d.open) && await elegido() === 'A' && await page.getByRole('slider').count() === 1,
     'Escape la cierra, y la elección sigue con su barra');
  await page.keyboard.press('?'); await asentado(page, 200);
  await lista.getByRole('button', { name: 'Cerrar' }).click(); await asentado(page, 300);
  ok(!await lista.evaluate(d => d.open) && await elegido() === 'A', 'cerrarla con su botón, tampoco la deshace');
  ok(await page.evaluate(() => document.activeElement !== document.body),
     'y el foco vuelve a donde estaba, no al cuerpo de la página');
  // El globo de «−7», en la banda del día: Escape lo calla y nada más.
  const menos7 = page.locator('[data-mover="-7"]');
  const caja = await menos7.boundingBox();
  await page.mouse.move(caja.x + caja.width / 2, caja.y + caja.height / 2, { steps: 2 });
  await hasta(page, (sel) => getComputedStyle(document.querySelector(sel), '::after').opacity === '1', '[data-mover="-7"]');
  await page.keyboard.press('Escape'); await hasta(page, (sel) => document.querySelector(sel).hasAttribute('data-pista-callada'), '[data-mover="-7"]');
  ok(await menos7.evaluate((b) => b.hasAttribute('data-pista-callada')) && await elegido() === 'A',
     'Escape sobre un globo lo calla, y la elección sigue');
  // Con el ratón aún encima, el globo ya está callado: el segundo Escape no
  // calla nada, y es de la sala.
  await page.keyboard.press('Escape'); await asentado(page, 300);
  ok(await elegido() === null && await menos7.evaluate((b) => b.matches(':hover')),
     'con el ratón aún sobre «−7», el segundo Escape no calla nada: un globo ya callado no cuenta, y deshace la elección');
  await page.locator('[data-duelo]').nth(0).locator('[data-texto-del-voto]').click(); await asentado(page, 300);
  await page.mouse.move(2, 600);
  await page.keyboard.press('Escape'); await asentado(page, 300);
  ok(await elegido() === null, 'sin globo ni capa, Escape sí la deshace, como siempre');
  await page.close();
}

// La lista de atajos que no cabe en la ventana se desplaza, y Chrome la pone en
// el tabulador para moverla con las flechas, aunque lleve botones. Su anillo,
// por fuera de una caja que ocupa la ventana, caería fuera de la vista salvo en
// el hueco del carril, sobre el velo, a 1,5:1 en el claro. Va por dentro, y se
// lee sobre el velo en los dos temas.
console.log('\n— La ventana que no cabe, enfocada con el tabulador, lleva su anillo a la vista, a 3:1 del velo —');
for (const oscuro of [false, true]) {
  const page = await ir('Técnico', null, null, { viewport: { width: 1280, height: 420 } });
  if (oscuro) { await page.emulateMedia({ colorScheme: 'dark' }); await dosFotogramas(page); await transicionesAcabadas(page); }
  await page.keyboard.press('?'); await asentado(page, 300);
  // Desde lo primero de dentro, el aspa, Mayúsculas+Tab: la ventana va antes
  // que lo de dentro.
  await page.locator('dialog[open] .aspa').focus();
  await page.keyboard.press('Shift+Tab'); await dosFotogramas(page);
  const estado = await page.evaluate(() => {
    const d = document.querySelector('dialog[open]');
    return { enfocada: document.activeElement === d, desborda: d.scrollHeight > d.clientHeight, oscuro: document.documentElement.classList.contains('dark') };
  });
  const recortes = await page.evaluate(anillosRecortados, { todo: false });
  const apagado = await page.evaluate(anilloSinContraste);
  // Y sobre el velo solo: la tarjeta, que no cabe, cruza un lado del anillo, y
  // ese trozo bastaría para aprobar, pero el resto va sobre el velo.
  await page.addStyleTag({ content: 'dialog[open] > * { visibility: hidden !important; }' });
  const enElVelo = await page.evaluate(anilloSinContraste);
  ok(estado.desborda && estado.enfocada && estado.oscuro === oscuro && !recortes.length && !apagado && !enElVelo,
     `${oscuro ? 'en el oscuro' : 'en el claro'}, la lista que no cabe a 420 px se enfoca con Mayúsculas+Tab desde su aspa, lo primero de dentro, y su anillo se ve entero y se distingue del velo`
     + (estado.enfocada ? '' : ': el foco no llegó a ella') + (recortes.length ? ': ' + recortes.join('; ') : '') + (apagado ? ': ' + apagado.join(', ') : '')
     + (enElVelo ? `; sin la tarjeta, ${enElVelo[1]}` : ''));
  await page.close();
}

// El segundo clic del doble clic que abre una ventana cae en ella: en la
// tarjeta o, según la fila, en el hueco que la rodea, y no la cierra.
console.log('\n— La ventana que abre un doble clic se queda abierta —');
{
  const page = await ir('Gestor', 'Votación', '/#/comunicacion#participantes');
  const abiertas = () => page.locator('dialog[open]').count(), cerradas = [];
  const escribir = page.locator('main').getByRole('button', { name: /^Escribir a/ });
  for (let i = 0; i < 6; i++) {
    await dobleClic(page, escribir.nth(i)); await asentado(page, 400);
    if (!await abiertas()) cerradas.push(i + 1);
    await page.keyboard.press('Escape'); await asentado(page, 400);
  }
  ok(!cerradas.length, `el redactor, desde las seis primeras filas del directorio${cerradas.length ? ` (se cierra desde la ${cerradas.join(', la ')})` : ''}`);
  await dobleClic(page, page.locator('[data-ver-atajos]')); await asentado(page, 400);
  ok(await abiertas() === 1, 'y la lista de atajos, desde el pie');
  await page.close();
}

await fin();
