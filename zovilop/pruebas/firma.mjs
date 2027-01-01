// La firma la pone el servicio, no quien la teclea.
//
// La autoría pública es la defensa central del diseño. Es el servicio, no la
// pantalla, quien niega publicar a nombre de otro, como Técnico de visita, sin
// la cuenta activada o con la lista congelada, y retirar la contribución ajena.
//
// Al final, las barras de firmar y retirar: cómo se abren y se cierran, y lo
// que la de firmar recuerda al abrirse. Y la letra en que se escribe la firma,
// con la chapa que dice si hay una contribución vigente; lo que dice el botón
// apagado, y el renglón en que se dice lo que le pasa a la contribución.
import { URL, svc, svcCon, conColores, atrasarFirma, activarCuenta, abrirNavegador, asentado, pausaEntreToques, hasta, quieto, alAncho, volverAEntrar, dosFotogramas, ventana, desplazamientoAcabado, letraDeLaCasa, comp, hastaQueLaSala, firmaHecha, llano, apagado, descripcionDe, seccion } from './comun.mjs';
import { DIAS_DE_OLVIDO, MINIMO_DE_UNA_CONTRIBUCION } from '../src/services/reglas.ts';
import { CERRO_SIN_CLASIFICACION, noLlegaAVotarse } from '../src/components/ui/avisos.ts';

const { ok, ir, fin } = await abrirNavegador({ width: 1400, height: 1200 });

await seccion('Nadie firma con el nombre de otro', ir('Participante', 'Publicación'), async (page) => {
  const d = await svc(page, (s) => {
    const yo = s.miNombre();
    const otro = s._censoNumerado().map(u => u.nombre).find(n => n !== yo);
    const antes = s._contribucionesNumeradas().length;
    const admitido = s.publicar('Esto no lo he escrito yo', otro) === 'ok';
    const suplantada = s._contribucionesNumeradas().some(p => p.firmante === otro && p.texto === 'Esto no lo he escrito yo');
    return { yo, otro, antes, admitido, suplantada, motivo: s.motivoSinFirmar(otro), despues: s._contribucionesNumeradas().length,
             sinActivar: s.motivoSinPublicar('Una contribución bien escrita y firmada.', yo) };
  });
  ok(d.admitido === false, `${d.yo} no puede publicar a nombre de ${d.otro}`);
  ok(d.motivo === 'ajeno', 'y el servicio dice por qué: «ajeno»');
  ok(!d.suplantada, 'no queda ninguna contribución suplantada');
  ok(d.despues === d.antes, `el recuento no se mueve (${d.antes})`);
  ok(d.sinActivar === 'sin-verificar', `y a nombre propio, quien aún no ha activado su cuenta, tampoco: «${d.sinActivar}»`);
});

await seccion('El Técnico no publica en la casa que visita', ir('Técnico', null), async (page) => {
  const d = await svc(page, (s) => {
    // De visita en un comicio con la sala de publicación abierta: ni ahí.
    const destino = Object.values(s._comicios()).find(c => s.faseDe(c.id) === 'Publicación').id;
    const entra = s.visitarComicio(destino, 'Revisión de soporte') === 'ok';
    const antes = s.comicio(destino).contribuciones.length;
    const admitido = s.publicar('Contribución del soporte técnico', s.miNombre()) === 'ok';
    const motivo = s.motivoSinFirmar(s.miNombre());
    return { rol: s.miRol(), entra, fase: s.fase(), antes, admitido, motivo,
             despues: s.comicio(destino).contribuciones.length };
  });
  ok(d.entra && d.fase === 'Publicación' && d.admitido === false, `un ${d.rol} no publica en el comicio que visita, ni en su ${d.fase}`);
  ok(d.motivo === 'sin-alcance', 'el motivo es «sin-alcance»');
  ok(d.despues === d.antes, `las contribuciones siguen siendo ${d.antes}, no ${d.antes + 1}`);
});

await seccion('Ni se firma con la lista ya congelada', ir('Anfitrión', 'Votación'), async (page) => {
  const d = await svc(page, (s) => {
    const antes = s._contribucionesNumeradas().length;
    const admitido = s.publicar('Una contribución a destiempo', s.miNombre()) === 'ok';
    // Y tampoco se borra la propia a estas alturas.
    const mia = s._contribucionesNumeradas().find(p => p.firmante === s.miNombre());
    const borrada = mia ? s.retirar() === 'ok' : null;
    return { fase: s.fase(), antes, admitido, motivo: s.motivoSinFirmar(s.miNombre()), borrada, despues: s._contribucionesNumeradas().length };
  });
  ok(d.admitido === false, `en ${d.fase} no se añade ninguna contribución`);
  ok(d.motivo === 'fuera-de-plazo', 'el motivo es «fuera-de-plazo»');
  ok(d.borrada === false, 'y tampoco se retira la propia: para eso está el derecho al olvido');
  ok(d.despues === d.antes, `la lista congelada sigue con ${d.antes}`);
});

await seccion('Ni se borra la contribución de otro', ir('Anfitrión', 'Publicación'), async (page) => {
  // Retirar no nombra ninguna: cada cual tiene una sola, y en la Publicación su
  // número es provisional y no se sirve. Con un número no se retira nada, ni la
  // ajena que nombraría ni la propia; sin él, la propia.
  const d = await svc(page, (s, atrasarDuelo, atrasarSala) => {
    const yo = s.miNombre();
    const vigentes = () => s.comicio(s.comicioActivo()).contribuciones.filter(p => p.estado === 'vigente');
    atrasarSala(s);
    const firmada = s.publicar('Propongo ensayar los martes también en verano.', yo) === 'ok';
    const ajena = vigentes().find(p => p.firmante !== yo);
    const numero = s._contribucionesNumeradas().find(p => p.estable === ajena?.id)?.id;
    const conNumero = numero ? s.retirar(numero) === 'ok' : null;
    const siguen = () => ({ ajena: vigentes().some(p => p.id === ajena?.id), propia: vigentes().some(p => p.firmante === yo) });
    const trasElNumero = siguen(), sinNumero = s.retirar() === 'ok', trasRetirar = siguen();
    return { yo, autor: ajena?.firmante, firmada, numero, conNumero, trasElNumero, sinNumero, trasRetirar };
  });
  ok(d.firmada && !!d.numero && d.conNumero === false && d.trasElNumero.ajena && d.trasElNumero.propia,
     `${d.yo} no puede retirar la contribución de ${d.autor} nombrándola, ni retira así la suya`);
  ok(d.sinNumero === true && d.trasRetirar.ajena && !d.trasRetirar.propia,
     'sin nombrar ninguna retira la propia, y la ajena sigue compitiendo');

  // En Publicación, una cuenta activada firma la suya, la edita y la retira.
  console.log('\n— Y el camino legítimo sigue abierto —');
  const legitimo = await svc(page, (s, atrasarDuelo, atrasarSala) => {
    const yo = s.miNombre();
    const puede = s.motivoSinFirmar(yo);
    // Cada firma pide cinco minutos de sala: se mueve la hora de apertura, no la
    // regla.
    atrasarSala(s);
    const uno = s.publicar('Propongo que las actas se publiquen en la semana siguiente.', yo) === 'ok';
    const mia = s._contribucionesNumeradas().find(p => p.firmante === yo);
    // Retirar y volver a firmar. La pantalla, al editar, no retira: firma
    // encima, en una sola operación.
    const dos = mia ? s.retirar() === 'ok' : false;
    const deCorrido = s.publicar('Propongo que las actas se publiquen en tres días.', yo) === 'ok';
    atrasarSala(s);
    const tres = s.publicar('Propongo que las actas se publiquen en tres días.', yo) === 'ok';
    const texto = s._contribucionesNumeradas().find(p => p.firmante === yo)?.texto ?? '';
    const cuantas = s._contribucionesNumeradas().filter(p => p.firmante === yo && !p.retirada).length;
    return { yo, puede, uno, dos, deCorrido, tres, texto, cuantas, fase: s.fase() };
  });
  ok(legitimo.puede === null, `en ${legitimo.fase}, ${legitimo.yo} sí puede firmar`);
  ok(legitimo.uno === true, 'firma su contribución');
  ok(legitimo.deCorrido === false, 'y volver a firmar de corrido, no: la edición espera lo que esperó la firma');
  ok(legitimo.dos === true && legitimo.tres === true, 'y la cambia: retira la suya y vuelve a firmar');
  ok(/tres días/.test(legitimo.texto), `queda el texto editado («…${legitimo.texto.slice(-24)}»)`);
  ok(legitimo.cuantas === 1, 'y sigue teniendo una sola, como manda el diseño');

  // `motivoSinPublicar` es lo que comprueba `publicar`, en su orden y sin
  // tocar nada: quién firma, el texto y la espera de la sala.
  console.log('\n— Y cuando no guarda, el servicio dice por qué —');
  const niega = await svc(page, (s, atrasarDuelo, atrasarSala) => {
    const yo = s.miNombre();
    const texto = 'Propongo que las actas se publiquen en la semana siguiente.';
    // Sin haber entrado en la sala, firmar la abre y esa firma espera.
    s.enComicio(s.comicioActivo(), _c => {
      const salasDeFirma = { ..._c.salasDeFirma };
      delete salasDeFirma[yo];
      return { ..._c, salasDeFirma };
    });
    const cerrada = s.salaDeFirmaAbiertaEn() === null;
    const sinSala = s.motivoSinPublicar(texto, yo);
    // Preguntar no toca nada: la sala sigue cerrada. Es la firma la que la abre.
    const sinTocar = s.salaDeFirmaAbiertaEn() === null;
    const deCorrido = s.publicar(texto, yo) === 'ok';
    const abierta = s.salaDeFirmaAbiertaEn() !== null;
    const trasIntentarlo = s.motivoSinPublicar(texto, yo);
    atrasarSala(s);
    return {
      fase: s.fase(), cerrada, sinSala, sinTocar, deCorrido, abierta, trasIntentarlo,
      ajeno: s.motivoSinPublicar(texto, 'Otra Persona'),
      vacia: s.motivoSinPublicar('   ', yo),
      corta: s.motivoSinPublicar('De acuerdo', yo),
      larga: s.motivoSinPublicar('x'.repeat(s.config().maxCaracteres + 1), yo),
      reservada: s.motivoSinPublicar('[Retirada por su autor]', yo),
      cabe: s.motivoSinPublicar(texto, yo),
      firma: s.publicar(texto, yo) === 'ok'
    };
  });
  ok(niega.cerrada && niega.sinSala === 'espera' && niega.deCorrido === false, `en ${niega.fase}, sin haber entrado en la sala, «espera», y la firma se niega`);
  ok(niega.sinTocar, 'y preguntarlo no abre la sala: `motivoSinPublicar` no toca nada');
  ok(niega.abierta && niega.trasIntentarlo === 'espera', 'pero la sala queda abierta, con su espera por delante');
  ok(niega.ajeno === 'ajeno', 'firmar como otra persona, «ajeno»: la persona va antes que el texto');
  ok(niega.vacia === 'vacia' && niega.corta === 'corta' && niega.larga === 'larga' && niega.reservada === 'reservada',
     'un texto vacío, más corto que el mínimo, más largo de lo que la casa admite o el de una retirada');
  ok(niega.cabe === null && niega.firma === true, 'y nada que decir cuando se guarda, y se guarda');

  console.log('\n— La firma guardada es la de la sesión, no la tecleada —');
  // Se firma sin declarar autor: el servicio pone el suyo.
  const sinAutor = await svc(page, (s, atrasarDuelo, atrasarSala) => {
    atrasarSala(s);
    const admitido = s.publicar('Una contribución sin firma declarada') === 'ok';
    return { admitido, yo: s.miNombre(), guardada: s._contribucionesNumeradas().find(p => p.texto === 'Una contribución sin firma declarada')?.firmante };
  });
  ok(sinAutor.admitido === true && sinAutor.guardada === sinAutor.yo,
     `se admite sin declarar autor, y queda firmada por la sesión: ${sinAutor.guardada}`);
});

// En la sala: el servicio se niega por algo imprevisible (la casa acorta el
// tope al firmar).
await seccion('Y la sala dice ese motivo, no uno genérico', ir('Anfitrión', 'Publicación', '/#/publicar'), async (page) => {
  await atrasarFirma(page);
  const yo = await svc(page, s => s.miNombre());
  await page.getByRole('textbox', { name: 'Tu contribución' }).fill('Propongo que las actas se publiquen en la semana siguiente.');
  await page.getByRole('textbox', { name: 'Tu firma' }).fill(yo);
  await svc(page, (s) => {
    const firmar = s.publicar.bind(s);
    s.publicar = (...args) => {
      s.enComicio(s.comicioActivo(), _c => ({ ..._c, config: { ..._c.config, maxCaracteres: 20 } }));
      return firmar(...args);
    };
  });
  await page.getByRole('button', { name: /^(Firmar públicamente los cambios|Firmar públicamente)$/ }).click();
  await page.getByRole('slider').press('End');
  await hastaQueLaSala(page, (c) => c.resultado?.tipo === 'error', 'app-publicacion');
  const aviso = await page.locator('[data-error-firma]').innerText();
  ok(/pasa de los 20 caracteres que admite este comicio/.test(aviso) && !/activada|abierta/.test(aviso) && /borrador se conserva/.test(aviso),
     `la sala dice el motivo del servicio, y ningún otro: «${aviso.trim()}»`);
});

await seccion('Editar no retira la firma anterior si el guardado se rechaza', ir('Anfitrión', 'Publicación'), async (page) => {
  await svc(page, (s, atrasarDuelo, atrasarSala) => { atrasarSala(s); return s.publicar('Esta es mi contribución original, que debe conservarse.') === 'ok'; });
  await page.goto(URL + '/#/publicar');
  await page.locator('app-publicacion textarea').waitFor();
  // Firmar rearma la espera y bloquea la barra: se atrasa otra vez, porque aquí
  // se mira un guardado rechazado.
  await atrasarFirma(page);
  const borrador = 'Este es el borrador de una edición que aún no se ha guardado.';
  await page.getByRole('textbox', { name: 'Tu contribución' }).fill(borrador);
  const antes = await svc(page, s => JSON.stringify(s.comicio(s.comicioActivo()).contribuciones));
  // Su identificador estable, que el servicio no sirve a la sala.
  const id = await svc(page, s => s._contribucionesNumeradas().find(p => p.propia && !p.retirada)?.estable ?? null);
  // Se finge el fallo donde la sala llama al servicio, que contesta que no pudo
  // guardar; lo demás del recorrido va por los botones y el deslizador de
  // verdad, también el aviso accesible.
  await svc(page, s => { s.publicar = () => 'sin-guardar'; });
  await page.getByRole('button', { name: 'Firmar públicamente los cambios', exact: true }).click();
  await page.getByRole('slider').press('End');
  const d = await comp(page, (c, [antes, id]) => {
    const s = c.servicio;
    return { intacta: antes === JSON.stringify(s.comicio(s.comicioActivo()).contribuciones), idIgual: id !== null && s._contribucionesNumeradas().find(p => p.propia && !p.retirada)?.estable === id,
      borrador: (s.borradorPropio()?.contenido ?? null) === c.texto, resultado: c.resultado?.tipo ?? null };
  }, 'app-publicacion', [antes, id]);
  ok(d.intacta && d.idIgual, 'la publicación anterior conserva todo su contenido y su identificador');
  ok(d.borrador, 'la edición rechazada permanece en el borrador');
  ok(d.resultado === 'error', 'se dice el fallo sin presentar un acuse de firma');
  ok(/borrador se conserva/.test(await page.locator('[data-error-firma]').innerText()), 'el aviso de error es visible');
  ok(await hasta(page, () => document.activeElement?.hasAttribute('data-error-firma')),
     'y recibe el foco, que se iba con la barra: es lo que quien firma lee antes de seguir');
  // Un enlace, no un botón: el destino «Inicio» de la barra, como en todas.
  await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Inicio', exact: true }).click();
  await page.goto(URL + '/#/publicar');
  ok(await page.getByRole('textbox', { name: 'Tu contribución' }).inputValue() === borrador,
     'al volver a la sala se recupera la edición rechazada');
});

await seccion('Una retirada rechazada tampoco borra el texto del editor', ir('Anfitrión', 'Publicación'), async (page) => {
  await svc(page, (s, atrasarDuelo, atrasarSala) => { atrasarSala(s); return s.publicar('Contribución que permanecerá si no se admite su retirada.') === 'ok'; });
  await page.goto(URL + '/#/publicar');
  await page.locator('app-publicacion textarea').waitFor();
  const antes = await comp(page, (c) => c.texto, 'app-publicacion');
  // El servicio la rechaza: el plazo venció entre la pregunta y la firma.
  await svc(page, s => { s.retirar = () => 'fuera-de-plazo'; });
  await page.getByRole('button', { name: 'Retirar', exact: true }).click();
  await page.getByRole('slider').press('End');
  const d = await comp(page, (c, antes) => ({ intacta: c.texto === antes && c.firmada, resultado: c.resultado?.tipo ?? null }), 'app-publicacion', antes);
  ok(d.intacta, 'el editor conserva el texto y la condición de firmada');
  ok(d.resultado === 'error', 'la retirada rechazada se comunica sin un acuse antiguo');
  ok(await hasta(page, () => document.activeElement?.hasAttribute('data-error-firma')),
     'y el foco pasa al aviso, como al rechazarse una edición');
});

await seccion('La firma y el texto del editor concuerdan con lo guardado', ir('Anfitrión', 'Publicación', '/#/publicar'), async (page) => {
  // Se atrasa la apertura de la sala para poder arrastrar la barra.
  await atrasarFirma(page);
  const area = page.getByRole('textbox', { name: 'Tu contribución' });
  await area.fill('   Una reflexión con espacios accidentales al copiar y pegar.   ');
  const yo = await svc(page, s => s.miNombre());
  const firma = page.getByRole('textbox', { name: 'Tu firma' });
  // Mientras se escribe el principio del nombre no hay nada que corregir.
  const error = page.locator('#firma-erronea');
  await firma.fill(yo.split(' ')[0] + ' ');
  ok(await error.count() === 0 && await firma.getAttribute('aria-invalid') === null,
     `escribir «${yo.split(' ')[0]} » no salta como error: es el principio de la firma`);
  // Solo mayúsculas o tildes: se dice que es eso.
  const deprisa = llano(yo);
  await firma.fill(deprisa);
  ok(deprisa !== yo && await error.innerText() === `Cambian las mayúsculas, las tildes o los espacios. Escríbela tal cual: ${yo}.` && await firma.getAttribute('aria-invalid') === 'true'
     && (await firma.getAttribute('aria-describedby')).startsWith('firma-erronea'),
     `«${deprisa}» se señala como casi: faltan sus mayúsculas o tildes, y el campo lo anuncia`);
  // El que se ha de teclear no lo cambia el navegador que traduce la página:
  // con otras letras no valdría, y el error pediría lo que ya se ha escrito.
  const sinTraducir = await page.locator(':is(#firma-erronea, #autoria-contribucion) [translate="no"]').allInnerTexts();
  ok(sinTraducir.join() === [yo, yo].join(), `  y el nombre no se traduce, ni en el error ni en la nota de debajo (${sinTraducir.join(', ') || 'sin marcar'})`);
  ok(await firma.getAttribute('autocapitalize') === 'words', '  y en el teléfono, el teclado pone la mayúscula de cada palabra, y no solo la primera');
  await firma.fill('Otra Persona');
  // El aviso ya está, con lo que decía de las mayúsculas: leído al momento,
  // podría ser ese, si Angular no ha vuelto a pintar. Se espera al nuevo.
  ok(await hasta(page, () => /coincidir exactamente/.test(document.getElementById('firma-erronea')?.textContent ?? '')),
     'y otro nombre, como lo que es: otra firma');
  await firma.fill('  ' + yo + '  ');
  await page.getByRole('button', { name: /^(Firmar públicamente los cambios|Firmar públicamente)$/ }).click();
  await page.getByRole('slider').press('End');
  await firmaHecha(page);
  const d = await comp(page, (c) => {
    const mia = c.servicio.miContribucion();
    // El número no: hasta que la lista se congele es provisional, y no se
    // sirve. La sala la reconoce por ser la propia.
    return { texto: c.texto === mia?.texto, firma: c.firma === mia?.firmante,
      id: c.firmada && mia?.id === '', cambios: c.hayCambios(), borrador: (c.servicio.borradorPropio()?.contenido ?? null) };
  }, 'app-publicacion');
  ok(d.texto && d.firma && d.id, 'texto y firma corresponden a la contribución guardada, que se sirve sin número');
  ok(!d.cambios && d.borrador === null, 'no se ofrecen cambios ficticios tras confirmar');

  console.log('\n— Un borrador demasiado largo no puede confirmar una edición —');
  const largo = await comp(page, (c) => {
    const lista = () => JSON.stringify(c.servicio.comicio(c.servicio.comicioActivo()).contribuciones), antes = lista();
    c.texto = 'x'.repeat(c.servicio.config().maxCaracteres + 1);
    c.firma = c.servicio.miNombre(); c.guardarBorrador();
    const valida = c.esValida(); c.firmar();
    // Escrito por detrás, se avisa a Angular como al teclear: sin zona no se
    // repinta, y la comprobación daría NG0100.
    window.ng.applyChanges(c);
    return { valida, intacta: lista() === antes, borrador: c.servicio.borradorPropio()?.contenido === c.texto };
  }, 'app-publicacion');
  ok(!largo.valida && largo.intacta, 'se respeta el límite también para un borrador restaurado o un cambio de configuración');
  ok(largo.borrador, 'el texto excesivo se conserva para poder corregirlo');
});

await seccion('La confirmación se deshace pulsando fuera de la barra, o con Escape', ir('Anfitrión', 'Publicación', '/#/publicar'), async (page) => {
  // «Firmar públicamente» abre una barra sin firmar, y se puede cerrar.
  await atrasarFirma(page);

  const texto = page.getByRole('textbox', { name: 'Tu contribución' });
  await texto.fill('Propongo que las actas se publiquen en la semana siguiente a cada sesión.');
  await asentado(page, 300);

  const abrirFirma = async () => {
    await page.getByRole('button', { name: 'Firmar públicamente los cambios', exact: true }).click();
    await asentado(page, 250);
  };
  const hayBarra = () => page.getByRole('slider').count();
  const guardada = () => svc(page, (s) => s._contribucionesNumeradas().find(p => p.propia)?.texto ?? '');
  const original = await guardada();

  await abrirFirma();
  ok(await hayBarra() === 1, 'pulsar el botón abre la barra');

  // Pulsar la barra no la cierra.
  await page.getByRole('slider').first().click({ position: { x: 20, y: 20 } });
  await asentado(page, 250);
  ok(await hayBarra() === 1, 'y pulsar sobre la barra no la cierra');

  // Dentro del recuadro sí: volver al texto es volver a editar.
  await texto.click();
  await asentado(page, 250);
  ok(await hayBarra() === 0, 'pulsar en el texto la cierra, sin firmar nada');
  ok(await guardada() === original, 'la contribución guardada sigue siendo la de antes');
  ok(await texto.inputValue() !== original, 'y el borrador escrito no se pierde al deshacer');

  // Fuera del recuadro, también.
  await abrirFirma();
  await page.mouse.click(8, 300);   // el margen de la página: fuera del recuadro
  await asentado(page, 250);
  ok(await hayBarra() === 0, 'y pulsar fuera del recuadro, igual');

  // Escape cierra y devuelve el foco al botón que la abrió, no al `body`. Se
  // espera a que vuelva.
  const cerradaConFocoEn = (acto) => hasta(page, (a) =>
    !document.querySelector('[role=slider]') && document.activeElement?.getAttribute('data-acto') === a, acto);
  await abrirFirma();
  await page.keyboard.press('Escape');
  await cerradaConFocoEn('firmar');
  ok(await hayBarra() === 0, 'Escape la cierra');
  ok(await page.evaluate(() => document.activeElement?.getAttribute('data-acto')) === 'firmar',
     'y el foco vuelve al botón de firmar, que es desde donde se rehace el gesto');

  // Salvo el Escape de un método de entrada en composición.
  await abrirFirma();
  await texto.dispatchEvent('keydown', { key: 'Escape', code: 'Escape', isComposing: true });
  await ventana(page, 250, 'el Escape de un texto a medio componer no cierra la barra');
  ok(await hayBarra() === 1, 'el Escape de un texto a medio componer no la cierra');
  await page.keyboard.press('Escape');
  await asentado(page, 350);
  ok(await hayBarra() === 0, 'y el siguiente, ya fuera de la composición, sí');

  // La barra de retirar, igual; su foco vuelve a su botón.
  await page.getByRole('button', { name: 'Retirar', exact: true }).click();
  await asentado(page, 250);
  ok(await hayBarra() === 1, 'la barra de retirar también se abre');
  await page.keyboard.press('Escape');
  await cerradaConFocoEn('retirar');
  ok(await hayBarra() === 0, 'y se cierra igual');
  ok(await page.evaluate(() => document.activeElement?.getAttribute('data-acto')) === 'retirar',
     'con el foco de vuelta en el botón de retirar, no en el de firmar');
  ok(await svc(page, (s) => s._contribucionesNumeradas().filter(p => p.propia).length) === 1,
     'y nada se ha retirado por el camino');

  // El cierre se mira en `pointerdown`, no en `click`: un arrastre que empieza
  // en la barra y se suelta fuera no la cierra.
  await abrirFirma();
  const pulgar = await page.getByRole('slider').first().boundingBox();
  await page.mouse.move(pulgar.x + 28, pulgar.y + 28);
  await page.mouse.down();
  await page.mouse.move(pulgar.x + pulgar.width + 300, pulgar.y + 28, { steps: 12 });
  await page.mouse.up();
  await firmaHecha(page);
  ok(/semana siguiente/.test(await guardada()), 'un arrastre que empieza en la barra y se suelta fuera CONFIRMA, no deshace');

  // Sin deslizar (WCAG 2.5.7) se firma con dos toques; el primero no firma.
  console.log('\n— Sin arrastrar: un toque arma la barra y otro firma —');
  await atrasarFirma(page);
  await texto.fill('Propongo que el orden del día se cierre tres días antes de cada sesión.');
  await asentado(page, 300);
  await abrirFirma();
  const barra = page.getByRole('slider').first();
  const caja = await barra.boundingBox();
  await page.mouse.click(caja.x + caja.width * 0.6, caja.y + caja.height / 2);
  await asentado(page, 150);
  ok(/Pulsa otra vez: Firmar públicamente los cambios/i.test(await barra.innerText()) && !/orden del día/.test(await guardada()),
     'el primer toque la arma, sin firmar');
  await pausaEntreToques(page);
  await page.mouse.click(caja.x + caja.width * 0.6, caja.y + caja.height / 2);
  await firmaHecha(page);
  ok(/orden del día/.test(await guardada()), 'y el segundo firma la contribución');
});

await seccion('Con el teclado, el foco sigue al acto, del botón a la barra y de la barra a lo que ha pasado',
  ir('Participante', 'Publicación', '/#/publicar'), async (page) => {
  // Abrir, confirmar y descartar retiran el botón con foco: el foco debe ir a
  // otro sitio y no caer al <body>.
  await activarCuenta(page);
  await atrasarFirma(page);
  const texto = page.getByRole('textbox', { name: 'Tu contribución' });
  await texto.fill('Propongo que las actas se lean en voz alta al empezar cada sesión.');
  await page.getByRole('textbox', { name: 'Tu firma' }).fill(await svc(page, (s) => s.miNombre()));
  await asentado(page, 300);
  const enFoco = () => page.evaluate(() => {
    const a = document.activeElement;
    return a?.getAttribute('role') === 'slider' ? 'la barra'
      : a?.hasAttribute('data-acuse') ? 'el acuse: «' + a.textContent.trim().replace(/\s+/g, ' ') + '»'
      : a?.tagName === 'BODY' ? 'el <body>' : a?.tagName + ' ' + (a?.getAttribute('data-acto') ?? a?.id ?? '');
  });
  const llega = (que) => hasta(page, (q) => {
    const a = document.activeElement;
    return q === 'barra' ? a?.getAttribute('role') === 'slider' : a?.hasAttribute('data-acuse');
  }, que);
  const pulsar = async (boton) => { await boton.focus(); await page.keyboard.press('Enter'); };

  await pulsar(page.getByRole('button', { name: 'Firmar públicamente', exact: true }));
  ok(await llega('barra'), `abrir la barra de firmar lleva el foco a la barra: ${await enFoco()}`);
  await page.keyboard.press('End');
  ok(await llega('acuse') && /queda firmada/.test(await enFoco()),
     `firmar se lleva la barra, y el foco pasa al acuse: ${await enFoco()}`);

  await texto.fill('Propongo que las actas se lean en voz alta al empezar cada sesión, enteras.');
  await asentado(page, 300);
  await pulsar(page.getByRole('button', { name: 'Descartar los cambios' }));
  ok(await llega('acuse') && /queda firmada/.test(await enFoco()),
     `descartar los cambios se lleva su botón, y el foco vuelve al acuse de la firma, que sigue en pie: ${await enFoco()}`);

  await texto.fill('Propongo que las actas se lean en voz alta al empezar cada sesión, enteras.');
  await atrasarFirma(page);
  await asentado(page, 300);
  await pulsar(page.getByRole('button', { name: 'Firmar públicamente los cambios', exact: true }));
  ok(await llega('barra'), 'firmar los cambios abre la barra con el foco en ella');
  await page.keyboard.press('End');
  ok(await llega('acuse') && await svc(page, (s) => /enteras/.test(s._contribucionesNumeradas().find(p => p.propia)?.texto ?? '')),
     `y confirmar la edición lo lleva al acuse: ${await enFoco()}`);

  await pulsar(page.getByRole('button', { name: 'Retirar', exact: true }));
  ok(await llega('barra'), 'retirar abre su barra con el foco en ella');
  await page.keyboard.press('End');
  ok(await llega('acuse') && /queda retirada/.test(await enFoco()),
     `y retirar lo lleva a un acuse que dice que se retiró, en vez de dejar la sala en blanco: ${await enFoco()}`);
  await texto.fill('O');
  await asentado(page, 300);
  ok(await page.locator('[data-acuse]').count() === 0, 'y que se calla en cuanto se vuelve a escribir');
});

// Lo que se teclea en «Tu firma» es una firma, y se ve en su letra: la cursiva
// con remate en que saldrá en el duelo (`firma`, styles.css), y no la de la
// interfaz. El aviso de autoría enseña en esa letra el nombre que se escribe, y
// así ya está descargada cuando se empieza a teclear. El campo vacío no lleva
// pista, que se iría con la primera letra.
//
// Y la sección dice si hay una contribución vigente con la chapa del Inicio,
// «Firmada»: desde que se firma y hasta que se retira. El acuse de debajo
// también lo dice, recién firmada y al volver a la sala, pero se calla en
// cuanto se edita; la chapa no, porque la firmada sigue vigente.
await seccion('La firma se escribe en su letra, y la sección dice si hay una vigente',
  ir('Participante', 'Publicación', '/#/publicar'), async (page) => {
  await activarCuenta(page);
  const yo = await svc(page, (s) => s.miNombre());
  const letra = () => page.evaluate(() => {
    const campo = document.querySelector('#firma-contribucion'), modelo = document.querySelector('#autoria-contribucion .firma');
    const de = (e, pseudo) => {
      const s = getComputedStyle(e, pseudo);
      return { familia: s.fontFamily.split(',')[0].replace(/["']/g, '').trim(), estilo: s.fontStyle, peso: s.fontWeight, cuerpo: parseFloat(s.fontSize) };
    };
    return { campo: de(campo), pista: campo.getAttribute('placeholder'), interfaz: de(document.querySelector('label[for="firma-contribucion"]')),
             modelo: modelo && { ...de(modelo), dice: modelo.textContent.trim() },
             // No con `document.fonts.check`, que contesta `true` para cualquier
             // familia sin declarar: se mira la fuente, y que esté descargada.
             cargada: [...document.fonts].some((f) => f.family.replace(/["']/g, '') === de(campo).familia && f.style === 'italic' && f.status === 'loaded') };
  });
  ok(await hasta(page, () => [...document.fonts].some((f) => f.style === 'italic' && f.status === 'loaded')),
     'antes de teclear nada, la cursiva de la firma ya está descargada');
  const vacia = await letra();
  ok(vacia.modelo?.dice === yo && vacia.modelo.estilo === 'italic' && vacia.modelo.familia === vacia.campo.familia && vacia.modelo.familia !== vacia.interfaz.familia && vacia.cargada,
     `  porque el aviso de autoría enseña en ella el nombre que quien firma ha de escribir: «${vacia.modelo?.dice}», en ${vacia.modelo?.familia}, ${vacia.modelo?.estilo}`);
  const autoria = (await page.locator('#autoria-contribucion').innerText()).replace(/\s+/g, ' ').trim();
  ok(autoria.endsWith(`Tu contribución se publicará con tu nombre durante ${DIAS_DE_OLVIDO} días, desde el cierre de la votación.`),
     `  y dice cuánto se publica con él, y desde cuándo: «${autoria}»`);
  ok(vacia.pista === null,
     '  y el campo vacío no lleva texto de muestra, que se iría al escribir: el nombre lo enseña ese aviso, que se queda');
  const firma = page.getByRole('textbox', { name: 'Tu firma' });
  await firma.fill(yo); await asentado(page, 200);
  const escrita = await letra();
  ok(escrita.campo.estilo === 'italic' && escrita.campo.peso === '400' && escrita.campo.familia === escrita.modelo?.familia
     && escrita.campo.familia !== escrita.interfaz.familia && escrita.campo.cuerpo >= 16,
     `  y lo que se teclea, en la de la firma, la cursiva con remate: ${escrita.campo.familia}, ${escrita.campo.estilo}, de peso ${escrita.campo.peso}, a ${escrita.campo.cuerpo} px`);

  const chapa = () => page.evaluate(() => {
    const c = document.querySelector('main section[aria-labelledby="tu-contribucion"] [data-firmada]');
    return c ? { dice: c.textContent.trim(), estado: c.getAttribute('data-chapa') } : null;
  });
  const acuses = () => page.locator('[data-acuse]').count();
  const texto = page.getByRole('textbox', { name: 'Tu contribución' });
  await texto.fill('Propongo que el orden del día se cierre una semana antes de cada asamblea.');
  await atrasarFirma(page); await asentado(page, 300);
  const sinFirmar = await chapa();
  await page.getByRole('button', { name: 'Firmar públicamente', exact: true }).click();
  await page.getByRole('slider').focus(); await page.keyboard.press('End');
  await hasta(page, () => !!document.querySelector('[data-acuse]'));
  const firmada = await chapa();
  ok(sinFirmar === null && firmada?.dice === 'Firmada' && await acuses() === 1,
     `sin firmar, la sección no lleva chapa; al firmar, dice «${firmada?.dice ?? ''}», junto a su acuse`);
  // La del Inicio, con su mismo estado; y de vuelta en la sala, la chapa lo
  // sigue diciendo, con el acuse, que la sala repone al entrar.
  await page.goto(URL + '/#/panel'); await quieto(page);
  const enElInicio = await page.locator('li[app-entrada]', { has: page.locator('h3', { hasText: /^Tu contribución/ }) }).locator('[cifra]')
    .evaluateAll((cs) => cs.map((c) => ({ dice: c.textContent.trim(), estado: c.getAttribute('data-chapa') }))[0] ?? null);
  await page.goto(URL + '/#/publicar'); await quieto(page);
  await page.locator('app-publicacion textarea').waitFor();
  const alVolver = await chapa();
  ok(!!enElInicio && JSON.stringify(enElInicio) === JSON.stringify(firmada) && JSON.stringify(alVolver) === JSON.stringify(firmada) && await acuses() === 1,
     `  es la chapa de su fila en el Inicio («${enElInicio?.dice ?? ''}», ${enElInicio?.estado ?? '—'}), y al volver a la sala la sección lo sigue diciendo, sobre su acuse`);
  // Editar calla el acuse, que hablaba de lo firmado; la chapa no se calla.
  await texto.fill('Propongo que el orden del día se cierre dos semanas antes de cada asamblea.'); await asentado(page, 300);
  const conCambios = await chapa();
  ok(conCambios?.dice === 'Firmada' && await acuses() === 0 && await page.getByText('Tienes cambios sin firmar').count() === 1,
     '  con cambios sin firmar el acuse se calla y la chapa no, porque la firmada sigue vigente; debajo se avisa de los cambios');
  await page.getByRole('button', { name: 'Descartar los cambios' }).click(); await asentado(page, 300);
  await page.getByRole('button', { name: 'Retirar', exact: true }).click();
  await page.getByRole('slider').focus(); await page.keyboard.press('End');
  await hasta(page, () => /queda retirada/.test(document.querySelector('[data-acuse]')?.textContent ?? ''));
  ok(await chapa() === null, '  y retirada, la chapa se va con ella');
});

// Un botón apagado dice por qué (`app-por-revisar`), justo debajo: lo que falta
// o está mal, en el orden de la pantalla, y cada cosa lleva a su campo. Lo que
// solo falta no va en rojo. La espera se dice aparte y no basta como causa:
// sin firma, cumplidos los cinco minutos, el botón sigue apagado.
//
// Y lo que le pasa a la contribución (firmada, con cambios sin firmar,
// retirada o rechazada) va encima de sus actos, en un renglón y no en una caja:
// su icono, lo que pasa en su tono, y lo demás en el texto suave. Firmada y
// editada ocupan el mismo renglón. Ninguno es una región viva: el foco va al
// acuse y al rechazo, y se oirían dos veces; y los cambios, mientras se escribe.
await seccion('El botón apagado dice qué le falta, y lo que pasa va en un renglón encima de los actos',
  ir('Participante', 'Publicación', '/#/publicar'), async (page) => {
  await activarCuenta(page);
  const yo = await svc(page, (s) => s.miNombre());
  const max = await svc(page, (s) => s.config().maxCaracteres);
  const texto = page.getByRole('textbox', { name: 'Tu contribución' }), firma = page.getByRole('textbox', { name: 'Tu firma' });
  const pie = () => page.evaluate(() => {
    const b = document.querySelector('button[data-acto="firmar"]'), m = document.querySelector('#por-firmar');
    return { apagado: b.disabled || b.getAttribute('aria-disabled') === 'true', motivo: m?.textContent.trim().replace(/\s+/g, ' ') ?? null, grave: m ? m.hasAttribute('data-grave') : null,
             describe: (b.getAttribute('aria-describedby') ?? '').split(' ').filter(Boolean),
             espera: document.querySelector('#espera-firma')?.textContent.trim() ?? '',
             debajo: !!m && b.getBoundingClientRect().bottom <= m.getBoundingClientRect().top };
  });
  const vacia = await pie();
  ok(vacia.apagado && vacia.motivo === 'Para firmar, faltan tu contribución y tu firma.' && vacia.grave === false && vacia.debajo
     && vacia.describe.join() === 'anuncio-de-la-espera,por-firmar' && /^Espera \d/.test(vacia.espera),
     `en blanco, el botón apagado dice debajo qué le falta, sin rojo: «${vacia.motivo}»; y aparte, la espera: «${vacia.espera}»`);
  // Para qué es la espera y que salir de la sala la reinicia, junto a la cuenta
  // mientras corre: la regla, que dice cuándo empieza, va plegada por debajo de
  // 1024 px, y la ayuda, que la explica, está fuera de la sala.
  const reinicio = await page.evaluate(() => ({
    junto: document.querySelector('[data-sale-y-empieza]')?.textContent.trim().replace(/\s+/g, ' ') ?? '',
    regla: document.querySelector('#reglas-de-la-sala')?.textContent.replace(/\s+/g, ' ') ?? '' }));
  ok(reinicio.junto === 'Es para que no firmes de corrido. Si sales de la sala, vuelve a empezar.' && /Vuelve a empezar al firmar, al retirar y al irte a otra pantalla/.test(reinicio.regla),
     `  y para qué es, y que salir la reinicia, junto a la cuenta («${reinicio.junto}») y en la regla de la sala`);
  await page.locator('#por-firmar button', { hasText: 'tu firma' }).click();
  ok(await page.evaluate(() => document.activeElement?.id) === 'firma-contribucion', '  y «tu firma» lleva a su campo, con el foco');
  await texto.fill('Hola'); await firma.fill(yo); await asentado(page, 200);
  const corta = await pie();
  ok(corta.motivo === 'Para firmar, falta tu contribución.' && corta.grave === false
     && await page.locator('#limite-contribucion .text-texto-suave', { hasText: 'hacen falta al menos' }).count() === 1,
     `  por debajo de ${MINIMO_DE_UNA_CONTRIBUCION} caracteres, la contribución aún falta, y bajo la caja se dice cuánto, sin tono de aviso: «${corta.motivo}»`);
  await texto.fill('x'.repeat(max + 3)); await asentado(page, 200);
  const larga = await pie();
  ok(larga.motivo === 'Para firmar, revisa tu contribución.' && larga.grave === true,
     `  con más de ${max}, está mal, y va en rojo: «${larga.motivo}»`);
  await texto.fill('Propongo que las actas se lean en voz alta al empezar cada sesión.');
  await firma.fill(yo.slice(0, 4)); await asentado(page, 200);
  const aMedias = await pie();
  await firma.fill('Nadie Que Firme Así'); await asentado(page, 200);
  const ajena = await pie();
  ok(aMedias.motivo === 'Para firmar, falta tu firma.' && aMedias.grave === false && ajena.motivo === 'Para firmar, revisa tu firma.' && ajena.grave === true,
     `  la firma a medias falta («${aMedias.motivo}»), y la que no puede ser la suya, en rojo: «${ajena.motivo}»`);
  await firma.fill(yo); await asentado(page, 200);
  const lista = await pie();
  ok(!lista.apagado && lista.motivo === null && !lista.describe.includes('por-firmar') && lista.describe.includes('anuncio-de-la-espera'),
     `  con todo escrito, se enciende, sin motivo, y lo describe el anuncio de la espera (${lista.describe.join(' ')})`);

  // Lo que pasa, encima de los actos, sin caja y en su tono.
  const renglon = () => page.evaluate(conColores(({ rgb, token }) => {
    const linea = document.querySelector('[data-acuse], [data-error-firma], [data-cambios] p');
    const fila = document.querySelector('button[data-acto="firmar"]');
    const cabeza = linea?.querySelector('strong');
    const VIVA = '[role=alert], [role=status], [aria-live]';
    const caja = (e) => { const s = getComputedStyle(e); return parseFloat(s.borderTopWidth) === 0 && /rgba\(0, 0, 0, 0\)|transparent/.test(s.backgroundColor); };
    return { dice: linea?.textContent.trim().replace(/\s+/g, ' ') ?? '', cabeza: cabeza?.textContent.trim() ?? '', peso: cabeza ? getComputedStyle(cabeza).fontWeight : '',
             tono: cabeza ? rgb(getComputedStyle(cabeza).color) : '', resto: linea ? rgb(getComputedStyle(linea).color) : '',
             tonos: Object.fromEntries(['exito', 'aviso', 'info', 'peligro', 'texto-suave'].map((t) => [t, token('--color-' + t)])),
             sinCaja: !!linea && caja(linea) && !document.querySelector('main form app-recuadro'), callada: !!linea && !linea.closest(VIVA) && !linea.querySelector(VIVA),
             arriba: Math.round((linea?.getBoundingClientRect().top ?? 0) + scrollY), encima: !!linea && !!fila && linea.getBoundingClientRect().bottom <= fila.getBoundingClientRect().top,
             motivo: document.querySelector('#por-firmar')?.textContent.trim().replace(/\s+/g, ' ') ?? null, apagado: !!fila && (fila.disabled || fila.getAttribute('aria-disabled') === 'true'),
             rotulo: fila?.textContent.trim() ?? '' };
  }));
  const enSuTono = (r, tono) => r.tono === r.tonos[tono] && r.resto === r.tonos['texto-suave'] && Number(r.peso) >= 600 && r.sinCaja && r.encima && r.callada;
  await atrasarFirma(page); await asentado(page, 200);
  await page.locator('button[data-acto="firmar"]').click();
  await page.getByRole('slider').focus(); await page.keyboard.press('End');
  await hasta(page, () => !!document.querySelector('[data-acuse]'));
  const firmada = await renglon();
  ok(firmada.cabeza === 'Tu contribución queda firmada.' && enSuTono(firmada, 'exito'),
     `firmada, el acuse va encima de los actos, en un renglón sin caja ni región viva, porque ya lo dice el foco: «${firmada.cabeza}», en seminegra y en el verde del éxito, y lo demás en el texto suave`);
  // El acuse dice «Puedes editarla»: el botón apagado debajo no puede llamarse
  // editar. Se llama por lo que hace, y apagado se explica solo: no hay cambios.
  ok(firmada.apagado && firmada.rotulo === 'Firmar públicamente los cambios' && firmada.motivo === null
     && /Puedes editarla o retirarla/.test(firmada.dice),
     `  y el botón, apagado porque no hay cambios que firmar, lo dice con su nombre, «${firmada.rotulo}», sin contradecir al acuse, que dice «Puedes editarla»`);

  await texto.fill('Propongo que las actas se lean en voz alta al empezar cada sesión, enteras.'); await asentado(page, 300);
  const editada = await renglon();
  ok(editada.cabeza === 'Tienes cambios sin firmar.' && enSuTono(editada, 'aviso') && editada.arriba === firmada.arriba,
     `con cambios, el renglón dice «${editada.cabeza}», en el tono del aviso, en el sitio del acuse (a ${editada.arriba} px de arriba, como él)`);
  ok(editada.dice === 'Tienes cambios sin firmar. Tu contribución anterior sigue vigente hasta que los firmes.'
     && !editada.apagado && editada.rotulo === 'Firmar públicamente los cambios',
     `  y el botón, encendido, firma lo que el renglón dice que falta: «${editada.dice}»`);
  await page.getByRole('button', { name: 'Descartar los cambios' }).click(); await asentado(page, 300);

  await page.getByRole('button', { name: 'Retirar', exact: true }).click();
  await page.getByRole('slider').focus(); await page.keyboard.press('End');
  await hasta(page, () => /queda retirada/.test(document.querySelector('[data-acuse]')?.textContent ?? ''));
  const retirada = await renglon();
  ok(retirada.cabeza === 'Tu contribución queda retirada y no entrará en la votación.' && enSuTono(retirada, 'info')
     && retirada.motivo === 'Para firmar, faltan tu contribución y tu firma.',
     `retirada, igual, en el azul de lo que informa: «${retirada.cabeza}»; y el botón, otra vez apagado, dice qué le falta`);

  // Y el rechazo: con el servicio sin poder guardar, el error va en el mismo
  // renglón.
  await texto.fill('Propongo que las actas se lean en voz alta al empezar cada sesión.'); await firma.fill(yo);
  await svc(page, (s) => { s.publicar = () => 'sin-guardar'; });
  await atrasarFirma(page); await asentado(page, 200);
  await page.locator('button[data-acto="firmar"]').click();
  await page.getByRole('slider').focus(); await page.keyboard.press('End');
  await hasta(page, () => !!document.querySelector('[data-error-firma]'));
  const rechazada = await renglon();
  ok(rechazada.cabeza === 'No se ha podido firmar la contribución: este navegador no deja guardar, y lo que firmas no constaría al recargar.' && rechazada.dice.endsWith('Tu borrador se conserva. Repítelo cuando se pueda guardar.') && enSuTono(rechazada, 'peligro')
     && await page.evaluate(() => document.activeElement?.hasAttribute('data-error-firma')),
     `rechazada, el error también: «${rechazada.cabeza}», en rojo y con el foco, que lo dice, y lo demás en el texto suave`);
});

await seccion('Pulsar el aviso del guardado fallido no se lleva nada por delante', ir('Anfitrión', 'Publicación', '/#/publicar'), async (page) => {
  // El aviso de reintento está fuera de la barra: pulsar «Reintentar guardado»
  // no debe cerrarla (como en la sala de votación). Y como dura hasta que se
  // guarda y puede venir de otra pantalla, los gestos que la cierran siguen
  // valiendo con él puesto.
  await atrasarFirma(page);
  await page.getByRole('textbox', { name: 'Tu contribución' })
    .fill('Propongo repartir el orden del día con una semana de antelación.');
  await asentado(page, 300);
  await page.getByRole('button', { name: 'Firmar públicamente los cambios', exact: true }).click();
  await asentado(page, 250);

  await svc(page, (s) => s._guardadoFallido.set(true));
  await asentado(page, 250);
  await page.locator('[data-guardado-fallido] p').first().click();
  await ventana(page, 250, 'pulsar el aviso del guardado fallido no cierra la barra');
  ok(await page.getByRole('slider').count() === 1, 'pulsar el aviso del guardado fallido no cierra la barra');
  await page.keyboard.press('Escape');
  await asentado(page, 250);
  ok(await page.getByRole('slider').count() === 0, 'con él puesto, Escape la cierra');
  await page.keyboard.press('Enter');   // el foco ha vuelto al botón que la abre
  await asentado(page, 250);
  const reabierta = await page.getByRole('slider').count();
  await page.mouse.click(8, 300);   // el margen de la página: fuera del recuadro
  await asentado(page, 250);
  ok(reabierta === 1 && await page.getByRole('slider').count() === 0, 'y pulsar fuera, también');
  await svc(page, (s) => s._guardadoFallido.set(false));
  await asentado(page, 250);

  // El Apéndice F.3 pide un mensaje inicial y uno final inspirados en los tres
  // filtros de Sócrates; el final, al firmar.
  console.log('\n— Firmar recuerda los tres filtros; retirar, lo que se pierde —');
  ok(await page.locator('#filtro-final').count() === 0,
     'con la barra cerrada no está: arriba ya se leen los filtros al empezar');
  // Un acto, un nombre: las reglas, como el acuse, dicen «editar» y «retirar».
  const reglas = (await page.locator('[data-reglas]').innerText()).replace(/\s+/g, ' ');
  ok(/Editable hasta el .*Hasta entonces también puedes retirarla/.test(reglas) && !/cambiarla/.test(reglas),
     'las reglas de la sala dicen «Editable» y «retirarla», como su acuse, «Puedes editarla o retirarla»');
  await page.getByRole('textbox', { name: 'Tu contribución' })
    .fill('Propongo que cada sesión termine con diez minutos de ruegos y preguntas.');
  await asentado(page, 300);
  await page.getByRole('button', { name: 'Firmar públicamente los cambios', exact: true }).click();
  await asentado(page, 250);
  const d = await page.evaluate(() => {
    const p = document.getElementById('filtro-final');
    const barra = document.querySelector('app-publicacion [role="slider"]');
    return {
      texto: (p?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      encima: !!p && !!barra && p.getBoundingClientRect().bottom <= barra.getBoundingClientRect().top
    };
  });
  ok(/verdadero/.test(d.texto) && /bueno/.test(d.texto) && /útil/.test(d.texto),
     `al abrir la barra de firmar sale el mensaje final: «${d.texto}»`);
  ok(d.encima, 'encima de la barra, que es donde se decide');
  const barra = page.locator('app-publicacion [role="slider"]');
  ok((await descripcionDe(barra)).endsWith(d.texto),
     'y la barra lo lleva como descripción, tras cómo confirmar, para quien llega a ella tabulando');

  await page.keyboard.press('Escape');
  await asentado(page, 350);
  await page.getByRole('button', { name: 'Retirar', exact: true }).click();
  await asentado(page, 250);
  const alRetirar = await descripcionDe(barra);
  ok(await page.locator('#filtro-final').count() === 0
     && /pulsa y vuelve a pulsar\. ¿Retirar tu contribución\? Su texto se borrará, y los cambios que no has firmado, también: si quieres conservarlos, cópialos antes\. Podrás firmar otra hasta el \d{2}\/\d{2}\/\d{4} a las 12:00, hora de Madrid\.$/.test(alRetirar),
     `la barra de retirar no lo lleva: dice, tras cómo confirmar, que se borran el texto y lo editado sin firmar, y hasta cuándo cabe otro («${alRetirar}»)`);
  // Sin cambios, solo hay un texto que perder.
  await page.keyboard.press('Escape');
  await asentado(page, 350);
  await page.getByRole('button', { name: 'Descartar los cambios', exact: true }).click();
  await asentado(page, 250);
  await page.getByRole('button', { name: 'Retirar', exact: true }).click();
  await asentado(page, 250);
  ok(/ Su texto se borrará: si quieres conservarlo, cópialo antes\. Podrás/.test(await descripcionDe(barra)),
     'y sin cambios, solo habla de su texto');
});

await seccion('El atajo de la DEMO adelanta el reloj de la sala, y nada más', ir('Participante', 'Publicación', '/#/publicar'), async (page) => {
  await activarCuenta(page);
  await page.locator('app-publicacion textarea').waitFor(); await quieto(page);
  const enlace = page.locator('[data-saltar-espera]');
  ok(await page.locator('app-publicacion textarea').count() === 1, 'la sala está abierta para escribir');
  ok(await enlace.count() === 1, 'con la espera corriendo, la sala ofrece el atajo, rotulado como de la DEMO');
  ok(/DEMO\s+Puedes adelantar el reloj de la sala/.test(await enlace.locator('xpath=../..').innerText()), 'y lo dice, con la marca de la DEMO');
  const antes = await svc(page, (s) => s.esperaDeFirmaRestanteMs());
  await enlace.click(); await asentado(page, 400);
  const despues = await svc(page, (s) => s.esperaDeFirmaRestanteMs());
  ok(antes > 0 && despues === 0, `pulsarlo cumple la espera (${Math.round(antes / 1000)} s → 0)`);
  ok(await enlace.count() === 0, 'y el atajo se retira con ella');
  ok(await page.evaluate(() => document.activeElement?.tagName) === 'TEXTAREA',
     'y el foco pasa al texto, que es lo que falta con la contribución aún en blanco');
  ok(await svc(page, (s) => s.saltarEsperaDeFirmaEnLaDemo() === 'ok') === false, 'sin espera que adelantar, no mueve nada');
  const ajeno = await svc(page, (s) => { s._sesion.update(z => ({ ...z, nombre: 'Nadie que exista' })); return s.saltarEsperaDeFirmaEnLaDemo() === 'ok'; });
  ok(ajeno === false, 'ni adelanta el reloj de quien no tiene la sala abierta');
});

await seccion('Con la barra abierta, la espera queda a la vista, y el atajo deja el foco en la barra',
  ir('Participante', 'Publicación', '/#/publicar', { viewport: { width: 390, height: 844 }, tactil: true }), async (page) => {
  // En un teléfono, el foco dejaría la deslizante al borde de la vista, y la
  // cuenta y el atajo, que van debajo, fuera de ella: se traen con la barra.
  // Para verlo, el botón se pulsa al pie de la ventana: más arriba, cabrían
  // sin traer nada. Cumplida la espera con el atajo, el foco vuelve a la
  // deslizante, que ya confirma: con la barra abierta, el botón de firmar no
  // existe.
  await activarCuenta(page);
  await page.locator('app-publicacion textarea').fill('Propongo ensayar los martes en el local nuevo, para que pueda venir más gente del barrio.');
  await page.locator('#firma-contribucion').fill(await svc(page, (s) => s.miNombre()));
  await asentado(page, 300);
  const firmar = page.locator('[data-acto="firmar"]');
  await firmar.evaluate((b) => b.scrollIntoView({ block: 'end' })); await desplazamientoAcabado(page);
  await firmar.tap();
  await page.getByRole('slider').waitFor(); await asentado(page, 400);
  // A la vista: dentro de la ventana y sin nada encima en su centro.
  const vista = await page.evaluate(() => Object.fromEntries([['barra', 'app-publicacion [role=slider]'], ['cuenta', '#espera-firma'], ['atajo', '[data-saltar-espera]']]
    .map(([k, sel]) => {
      const e = document.querySelector(sel), r = e?.getBoundingClientRect();
      const encima = r && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return [k, !!r && r.top >= 0 && r.bottom <= innerHeight && !!encima && (e === encima || e.contains(encima))];
    })));
  ok(vista.barra && vista.cuenta && vista.atajo,
     `a 390 × 844, abierta la barra con la espera en marcha, se ven la deslizante, la cuenta y el atajo (${JSON.stringify(vista)})`);
  // Con la pausa de quien lo lee: el atajo queda bajo el dedo que pulsó
  // «Firmar públicamente», y enseguida sería el segundo de un doble toque.
  await pausaEntreToques(page);
  await page.locator('[data-saltar-espera]').tap(); await asentado(page, 500);
  const tras = await page.evaluate(() => ({ foco: document.activeElement?.getAttribute('role') ?? document.activeElement?.tagName,
    bloqueada: document.querySelector('app-publicacion [role=slider]')?.getAttribute('aria-disabled') ?? null }));
  ok(tras.foco === 'slider' && tras.bloqueada === null,
     `y con el atajo, el foco queda en la deslizante, ya sin bloquear (${JSON.stringify(tras)})`);
});

await seccion('Retirar no espera: con su barra abierta, ni la cuenta ni el atajo',
  ir('Anfitrión', 'Publicación', '/#/publicar', { viewport: { width: 390, height: 844 }, tactil: true }), async (page) => {
  // Con cambios sin firmar, la cuenta dice cuánto falta para firmarlos, y el
  // atajo lo adelanta. Abierta la barra de retirar, que no espera, ninguno de
  // los dos va con ella. Callan sin irse: guardan su renglón.
  await page.getByRole('textbox', { name: 'Tu contribución' })
    .fill('Deberíamos ensayar los martes y los jueves: el sábado agota a quienes trabajan.');
  await asentado(page, 300);
  const medir = () => page.evaluate(() => {
    const atajo = document.querySelector('[data-saltar-espera]');
    const cuenta = document.querySelector('#espera-firma');
    return { cuenta: cuenta?.textContent.trim() ?? '', atajo: !!atajo?.checkVisibility({ visibilityProperty: true }),
             lineas: cuenta ? Math.round(cuenta.getBoundingClientRect().height / parseFloat(getComputedStyle(cuenta).lineHeight)) : 0,
             renglon: Math.round(atajo?.closest('p')?.getBoundingClientRect().height ?? 0),
             deslizante: document.querySelector('app-publicacion [role=slider]')?.getAttribute('aria-label') ?? null };
  });
  const antes = await medir();
  await page.getByRole('button', { name: 'Retirar', exact: true }).tap();
  await page.getByRole('slider').waitFor(); await asentado(page, 400);
  const abierta = await medir();
  // Con el verbo de su botón, la cuenta cabe en un renglón a 390 px: con «para
  // firmar los cambios» se partiría en dos, y saltaría al cambiar la cifra.
  ok(/^Espera \d+ minutos? (y \d+ segundos? )?para firmar$/.test(antes.cuenta) && antes.atajo && antes.lineas === 1,
     `con cambios, la cuenta y el atajo esperan para firmarlos, y la cuenta va en un renglón: «${antes.cuenta}» (${antes.lineas})`);
  ok(abierta.deslizante && abierta.cuenta === '' && !abierta.atajo && abierta.renglon === antes.renglon && antes.renglon > 0,
     `abierta la de retirar, callan los dos, y el atajo guarda su renglón (${JSON.stringify(abierta)})`);
  await page.keyboard.press('Escape'); await asentado(page, 300);
  const cerrada = await medir();
  ok(cerrada.deslizante === null && /^Espera \d+ minutos? (y \d+ segundos? )?para firmar$/.test(cerrada.cuenta) && cerrada.atajo, 'y cerrada, vuelven');

  // Si la espera se cumple con la barra abierta, nada cambia hasta cerrarla: el
  // atajo guarda su renglón, y el anuncio, lo que decía al abrirla. Con la
  // página al final, como queda en el teléfono, un renglón menos bajaría la
  // deslizante bajo el dedo.
  const anuncio = () => page.evaluate(() => document.querySelector('app-publicacion [aria-live]')?.textContent.trim() ?? '');
  const arriba = () => page.evaluate(() => Math.round(document.querySelector('app-publicacion [role=slider]').getBoundingClientRect().top));
  await page.getByRole('button', { name: 'Retirar', exact: true }).tap();
  await page.getByRole('slider').waitFor(); await asentado(page, 400);
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await dosFotogramas(page);
  const dicho = await anuncio(), sitio = await arriba();
  // La sala lo sabe al momento, porque mide la espera con la señal que se
  // atrasa; lo que no debe cambiar se pintaría en los fotogramas siguientes.
  await atrasarFirma(page);
  await hastaQueLaSala(page, (c) => c.restanteMs() === 0, 'app-publicacion');
  await ventana(page, 300, 'cumplida la espera con la barra abierta, nada se mueve');
  const cumplida = await medir();
  ok(cumplida.deslizante && cumplida.renglon === antes.renglon && await arriba() === sitio && await anuncio() === dicho && /aún no puedes firmar los cambios\.$/.test(dicho),
     `cumplida la espera con la barra abierta, el renglón sigue, la deslizante no se mueve y el anuncio no cambia: «${dicho}»`);
  await page.keyboard.press('Escape'); await asentado(page, 300);
  const fuera = await medir(), ya = await anuncio();
  ok(fuera.deslizante === null && fuera.cuenta === '' && !fuera.atajo && ya === 'Ya puedes firmar los cambios.',
     `y al cerrarla, sin espera, no hay cuenta ni atajo, y se anuncia: «${ya}»`);
});

await seccion('El borrador sobrevive a una recarga, y solo lo ve quien lo escribió', ir('Anfitrión', 'Publicación', '/#/publicar'), async (page) => {
  // Con la suya firmada y sin cambios, la sala calla la espera: no hay nada
  // que editar. El atajo de la DEMO vuelve en cuanto lo hay.
  const callada = await page.evaluate(() => ({
    publicada: window.ng.getComponent(document.querySelector('app-publicacion')).firmada,
    atajo: !!document.querySelector('[data-saltar-espera]'),
    renglon: document.querySelector('#espera-firma')?.textContent.trim()
  }));
  ok(callada.publicada && !callada.atajo && callada.renglon === '',
     `con la suya firmada y nada que editar, ni renglón de la espera ni atajo (${JSON.stringify(callada)})`);
  const texto = page.getByRole('textbox', { name: 'Tu contribución' });
  const BORRADOR = 'Propongo abrir la sala de ensayo también los domingos.';
  await texto.fill(BORRADOR);
  await asentado(page, 300);
  ok(await page.locator('[data-saltar-espera]').count() === 1, '  y en cuanto cambia el texto, el atajo vuelve');
  await page.reload();
  await texto.waitFor(); await asentado(page, 300);
  ok(await texto.inputValue() === BORRADOR, 'recargar la página no se lleva el texto');
  const autor = await svc(page, (s) => ({ quien: s.miNombre(), comicio: s.comicioActivo() }));

  // Otra cuenta, en el mismo comicio y en la misma pestaña, no lo hereda: entra
  // quien participa, activa su cuenta y abre la sala. Retocar lo guardado para
  // fingir otro autor no valdría: lo guardado es una lista, y esparcida en un
  // objeto quedaría mal formada y se descartaría, fuera de quien fuera.
  await volverAEntrar(page, 'Participante', 'Publicación');
  await page.goto(URL + '/#/publicar'); await quieto(page);
  await activarCuenta(page);
  await texto.waitFor(); await quieto(page);
  const otra = await svc(page, (s) => ({ quien: s.miNombre(), comicio: s.comicioActivo() }));
  const ajeno = await texto.inputValue();
  ok(otra.quien !== autor.quien && otra.comicio === autor.comicio && !ajeno.includes('domingos'),
     `en la cuenta de ${otra.quien}, en el mismo comicio, el editor no trae el borrador de ${autor.quien}: «${ajeno.slice(0, 40)}»`);
  const guardados = await page.evaluate(() => JSON.parse(sessionStorage.getItem('zovilop.borrador') ?? '[]'));
  ok(Array.isArray(guardados) && guardados.some((g) => g.de === autor.quien && g.comicio === autor.comicio && g.contenido === BORRADOR),
     `  y el de ${autor.quien} sigue guardado en la pestaña, a su nombre`);
  // Y vuelve a quien lo escribió, aunque la otra cuenta cierre su sesión.
  await svc(page, (s) => s.cerrarSesion());
  await volverAEntrar(page, 'Anfitrión', 'Publicación');
  await page.goto(URL + '/#/publicar'); await quieto(page);
  await texto.waitFor();
  ok(await texto.inputValue() === BORRADOR, `  y le vuelve a ${autor.quien} al entrar otra vez`);

  await texto.fill('Un borrador que se va con la sesión.');
  ok(await hasta(page, () => !!sessionStorage.getItem('zovilop.borrador')?.includes('Un borrador que se va')),
     '  el borrador nuevo se guarda en la pestaña mientras dura la sesión');
  await svc(page, (s) => s.cerrarSesion());
  await asentado(page, 300);
  ok(await page.evaluate(() => sessionStorage.getItem('zovilop.borrador')) === null, 'y cerrar la sesión lo borra de la pestaña');
});

// Cerrar la sesión se lleva lo que quedó a medias, pero antes lo dice: el
// primer clic de «Cerrar sesión» lo enumera, sin cerrar, y el botón pasa a
// «Cerrar sesión igualmente». En el menú de la cuenta, ese primer clic no lo
// pliega. Sin nada a medias cierra al primero, como lo recorren las demás.
await seccion('Cerrar la sesión con algo a medias dice antes qué se descarta', ir('Anfitrión', 'Publicación', '/#/publicar'), async (page) => {
  const texto = page.getByRole('textbox', { name: 'Tu contribución' });
  await texto.waitFor();
  await texto.fill('Una propuesta que aún no firmo.');
  await hasta(page, () => !!sessionStorage.getItem('zovilop.borrador')?.includes('aún no firmo'));
  // La Anfitriona de la Coral ya tiene una firmada: lo suyo son cambios.
  const FRASE = /^Cerrar la sesión descarta los cambios sin firmar de tu contribución en «[^»]+»\.$/;

  await page.goto(URL + '/#/mi-perfil'); await quieto(page);
  const enElPerfil = page.locator('main').getByRole('button', { name: /^Cerrar sesión/ });
  await enElPerfil.click(); await quieto(page);
  const dichoEnElPerfil = (await page.locator('main [data-descartes]').innerText()).trim();
  ok(FRASE.test(dichoEnElPerfil) && (await enElPerfil.innerText()).trim() === 'Cerrar sesión igualmente' && await svc(page, (s) => s.haySesion()),
     `en Mi perfil, el primer clic dice qué se descarta, y no cierra: «${dichoEnElPerfil}»`);

  await page.getByRole('button', { name: /: tu cuenta$/ }).click();
  const enElMenu = page.locator('app-barra-aplicacion').getByRole('button', { name: /^Cerrar sesión/ });
  await enElMenu.click(); await quieto(page);
  const dichoEnElMenu = (await page.locator('app-barra-aplicacion [data-descartes]').innerText()).trim();
  ok(FRASE.test(dichoEnElMenu) && await enElMenu.isVisible() && (await enElMenu.innerText()).trim() === 'Cerrar sesión igualmente',
     `en el menú de la cuenta, lo mismo, y el menú sigue abierto: «${dichoEnElMenu}»`);
  // Plegarlo es desistir: al abrirlo otra vez no pregunta sin que se lo pidan,
  // y el primer clic vuelve a avisar, que lo que quede a medias puede ser otra
  // cosa.
  await page.keyboard.press('Escape'); await quieto(page);
  await page.getByRole('button', { name: /: tu cuenta$/ }).click(); await quieto(page);
  const alReabrirlo = [(await page.locator('app-barra-aplicacion [data-descartes]').innerText()).trim(), (await enElMenu.innerText()).trim()];
  await enElMenu.click(); await quieto(page);
  const sigue = await svc(page, (s) => s.haySesion());
  ok(alReabrirlo.join('') === 'Cerrar sesión' && sigue && FRASE.test((await page.locator('app-barra-aplicacion [data-descartes]').innerText()).trim()),
     `plegado sin cerrar y abierto otra vez, dice «${alReabrirlo.join('')}», y el primer clic vuelve a avisar sin cerrar`);
  if (sigue) { await enElMenu.click(); await quieto(page); }
  ok(!(await svc(page, (s) => s.haySesion())) && await page.evaluate(() => sessionStorage.getItem('zovilop.borrador')) === null,
     'y el segundo clic cierra la sesión y se lleva el borrador');
});

// Con un borrador a medias, el Inicio ofrece seguir con él y dice que solo la
// sesión lo guarda; la fila de la contribución lo recuerda. También con los
// cambios sin firmar de una ya firmada.
await seccion('Con un borrador a medias, el Inicio ofrece seguir con él', ir('Participante', 'Publicación', '/#/panel'), async (page) => {
  ok(await activarCuenta(page), 'quien participa activa su cuenta');
  const paso = () => page.locator('[data-ahora] [data-siguiente-paso]');
  ok((await paso().innerText()).trim() === 'Escribir mi contribución', 'sin borrador, «Ahora» ofrece escribirla');
  await page.goto(URL + '/#/publicar'); await quieto(page);
  const texto = page.getByRole('textbox', { name: 'Tu contribución' });
  await texto.waitFor();
  await texto.fill('Que la biblioteca abra los sábados por la tarde.');
  await hasta(page, () => !!sessionStorage.getItem('zovilop.borrador')?.includes('sábados'));
  await page.goto(URL + '/#/panel'); await quieto(page);
  const ahora = (await page.locator('[data-ahora]').first().innerText()).replace(/\s+/g, ' ');
  ok((await paso().innerText()).trim() === 'Seguir con mi borrador' && ahora.includes('Tu borrador sigue sin firmar, y se guarda solo mientras dure la sesión.'),
     `con él, «Ahora» ofrece seguir y dice que solo la sesión lo guarda: «${ahora.slice(0, 140)}…»`);
  ok((await page.locator('main').innerText()).replace(/\s+/g, ' ').includes('No tienes ninguna firmada. Tu borrador te espera en la sala.'),
     '  y la fila de la contribución lo recuerda');

  // Firmada y cambiada después, lo mismo: sin volver a firmar, los cambios no
  // entran en la votación, y fuera de la sala no se sabría.
  const firmada = await svc(page, (s) => { s.saltarEsperaDeFirmaEnLaDemo(); return s.publicar(s.borradorPropio().contenido); });
  await quieto(page);
  const sinCambios = (await page.locator('[data-ahora]').first().innerText()).replace(/\s+/g, ' ');
  ok(firmada === 'ok' && await paso().count() === 0 && sinCambios.includes('Tu contribución está firmada.'),
     `firmada (${firmada}), «Ahora» no pide nada: «${sinCambios.slice(0, 90)}…»`);
  await page.goto(URL + '/#/publicar'); await quieto(page);
  await texto.waitFor();
  await texto.fill('Que la biblioteca abra los sábados por la tarde y los domingos.');
  await hasta(page, () => !!sessionStorage.getItem('zovilop.borrador')?.includes('domingos'));
  await page.goto(URL + '/#/panel'); await quieto(page);
  const conCambios = (await page.locator('[data-ahora]').first().innerText()).replace(/\s+/g, ' ');
  ok((await paso().innerText()).trim() === 'Seguir con mi borrador' && conCambios.includes('Tienes cambios sin firmar')
     && conCambios.includes('Tu contribución anterior sigue vigente hasta que los firmes'),
     `y cambiada sin volver a firmar, ofrece seguir y dice que la anterior sigue vigente: «${conCambios.slice(0, 140)}…»`);
  await page.goto(URL + '/#/ayuda'); await quieto(page);
  ok(await page.locator('main').getByRole('link', { name: 'Seguir con mi borrador' }).count() === 1, '  y la ayuda, lo mismo');
});

await seccion('El límite se cuenta en caracteres, se avisa al acercarse y lo que sobra se dice',
  ir('Anfitrión', 'Publicación', '/#/publicar'), async (page) => {
  // Sin «maxlength», que cuenta unidades de UTF-16: la sala cuenta como el
  // servicio, avisa antes del tope y, pasado, dice cuánto sobra y no firma.
  const texto = page.getByRole('textbox', { name: 'Tu contribución' });
  await texto.waitFor();
  const max = await svc(page, (s) => s.config().maxCaracteres);
  // Con su firma puesta: sin ella, el botón estaría apagado por otra razón.
  await page.locator('#firma-contribucion').fill(await svc(page, (s) => s.miNombre()));
  const aviso = page.locator('#limite-contribucion [data-limite]');
  // La cuenta dice lo que queda, como pide el diseño (Apéndice F.3), y en su
  // último décimo va en el tono del aviso.
  const delCampo = page.locator('#limite-contribucion [data-cuenta]');
  const cuenta = async () => (await delCampo.textContent()).replace(/\s+/g, ' ').trim();
  const enAviso = () => delCampo.evaluate((e) => e.classList.contains('text-aviso'));
  await texto.fill('a '.repeat(Math.floor(max * 0.4))); await asentado(page, 200);
  ok(await aviso.count() === 0 && await cuenta() === `Quedan ${max - Math.floor(max * 0.4) * 2 + 1} de ${max} caracteres` && !await enAviso()
     && await delCampo.locator('.sr-only').count() === 0,
     `lejos del límite, la cuenta dice a la vista lo que queda, sin avisar de nada: «${await cuenta()}»`);
  await texto.fill('x'.repeat(max - 7)); await asentado(page, 200);
  ok(await cuenta() === `Quedan 7 de ${max} caracteres` && await enAviso() && await aviso.count() === 0,
     `cerca, la cuenta lo dice en el tono del aviso: «${await cuenta()}»`);
  await texto.fill('x'.repeat(max)); await asentado(page, 200);
  ok(await cuenta() === `Quedan 0 de ${max} caracteres`, `y en el tope, que no queda nada: «${await cuenta()}»`);
  await page.keyboard.press('End'); await page.keyboard.type('yy'); await asentado(page, 200);
  // «Firmar públicamente» o «Firmar públicamente los cambios», según tenga ya
  // la suya.
  const firmar = page.locator('button[data-acto="firmar"]');
  ok((await texto.inputValue()).length === max + 2 && await aviso.innerText() === 'Acorta tu contribución: sobran 2 caracteres.'
     && await texto.getAttribute('aria-invalid') === 'true',
     `lo tecleado de más entra, y la sala dice cuánto sobra: «${await aviso.innerText()}»`);
  ok(await apagado(firmar), '  y no deja firmar hasta recortarlo');
  const enciende = async (n) => { await texto.fill('x'.repeat(n)); await asentado(page, 200); return !(await apagado(firmar)); };
  const bordes = { tope: await enciende(max), menos: await enciende(MINIMO_DE_UNA_CONTRIBUCION - 1), minimo: await enciende(MINIMO_DE_UNA_CONTRIBUCION) };
  ok(bordes.tope && !bordes.menos && bordes.minimo,
     `firmar se enciende con el tope justo y con el mínimo, ${MINIMO_DE_UNA_CONTRIBUCION}, no con uno menos (${JSON.stringify(bordes)})`);

  // Un emoji es un carácter: la sala no lo cuenta por dos, ni el servicio.
  await texto.fill('😀'.repeat(max)); await asentado(page, 200);
  const emojis = await svc(page, (s) => s.motivoSinPublicar('😀'.repeat(s.config().maxCaracteres)));
  ok(await cuenta() === `Quedan 0 de ${max} caracteres` && await aviso.count() === 0
     && emojis !== 'larga',
     `${max} emojis llenan la sala, no ${max / 2}: «${await cuenta()}», y el servicio tampoco los da por largos`);
  // Ni una tilde suelta, pegada de otro sitio: «canción» son siete.
  await texto.fill('x'.repeat(max - 7) + 'cancio\u0301n'); await dosFotogramas(page);
  ok(await cuenta() === `Quedan 0 de ${max} caracteres` && await aviso.count() === 0,
     `«canción» con la tilde suelta cuenta siete, como se ve: «${await cuenta()}»`);

  console.log('\n— La caja no admite saltos de línea: lo que se ve es lo que se firma —');
  // La contribución se firma en un solo párrafo (`textoAlFirmar`): un salto
  // que se perdiera al firmar haría creer que el texto lleva dos. Intro, con o
  // sin mayúsculas, no parte el renglón, y un salto que llega de otro modo se
  // vuelve un espacio al momento, con el cursor donde estaba.
  const caja = page.getByRole('textbox', { name: 'Tu contribución' });
  await caja.fill('Primera idea.');
  await caja.press('End'); await caja.press('Enter'); await caja.press('Shift+Enter');
  await page.keyboard.type(' Segunda.'); await asentado(page, 200);
  ok(await caja.inputValue() === 'Primera idea. Segunda.', `Intro y Mayúsculas+Intro no parten el renglón: «${await caja.inputValue()}»`);
  // Un texto con saltos que llega de una vez, como uno pegado, a media frase.
  await caja.evaluate((c) => c.setSelectionRange(7, 7));
  await page.keyboard.insertText('\nde verdad\n'); await asentado(page, 200);
  const tras = await caja.evaluate((c) => ({ valor: c.value, cursor: c.selectionStart }));
  ok(tras.valor === 'Primera de verdad  idea. Segunda.' && tras.cursor === 18,
     `y uno que llega de otro modo se vuelve un espacio al momento, con el cursor tras lo escrito: «${tras.valor}», en ${tras.cursor}`);
});

console.log('\n— Lo que se escribe se ve entero mientras se escribe —');
{
  // Dos de las tres cajas que crecen con lo escrito (`renglones-N`,
  // styles.css): la de la contribución, desde seis renglones, y la del mensaje,
  // desde cinco, hasta el 60 % de la pantalla; de ahí se recorren por dentro.
  const CONTRIBUCION = 'Propongo que las asambleas de barrio se celebren por la tarde, cuando la gente sale de trabajar, '
    + 'y que se avisen con una semana de antelación en los tablones del portal y en el boletín. Así podrán venir '
    + 'quienes cuidan de alguien por la mañana, y las decisiones dejarán de tomarlas siempre los mismos. También '
    + 'pido que cada acta recoja quién propuso qué, para seguir el hilo de una reunión a la siguiente sin depender '
    + 'de la memoria de nadie, que se lea en voz alta al empezar y que se cuelgue después junto a la puerta.';
  const MENSAJE = 'Buenas tardes. Le escribo porque en la última votación no encontré la propuesta sobre el horario '
    + 'de la biblioteca, aunque la presenté a tiempo y me llegó el aviso de que estaba recibida. Querría saber si se '
    + 'descartó y por qué motivo, para corregirla antes del próximo comicio. Si fue un error al publicarla, le '
    + 'agradecería que me dijera cómo recuperarla, porque varias personas del barrio la esperaban y me preguntan '
    + 'por ella. Quedo a su disposición para cualquier aclaración, y gracias de antemano por su tiempo.';
  const medir = (caja) => caja.evaluate((c) => {
    const s = getComputedStyle(c);
    return { caja: c.offsetHeight, visible: c.clientHeight, contenido: c.scrollHeight,
      renglones: (c.clientHeight - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom)) / parseFloat(s.lineHeight) };
  });
  const CAJAS = [
    { que: 'la contribución', nombre: 'Tu contribución', texto: CONTRIBUCION, renglones: 6, crece: 8,
      tamanos: [[390, 844], [768, 1024], [1400, 900], [844, 390]],
      abrir: () => ir('Anfitrión', 'Publicación', '/#/publicar'), tope: (page) => svc(page, (s) => s.config().maxCaracteres) },
    // El redactor, abierto con el sobre de la primera fila de los Gestores,
    // como lo abre quien participa.
    { que: 'el mensaje', nombre: 'Texto del mensaje', texto: MENSAJE, renglones: 5, crece: 6,
      tamanos: [[390, 844], [1400, 1000], [390, 560]],
      abrir: async () => {
        const page = await ir('Participante', 'Votación', '/#/comunicacion#gestores');
        await page.getByRole('button', { name: /^Escribir a / }).first().click(); await asentado(page, 900);
        return page;
      },
      tope: async () => 500 }
  ];
  for (const c of CAJAS) {
    const page = await c.abrir();
    const caja = page.getByRole('textbox', { name: c.nombre }), max = await c.tope(page);
    for (const [ancho, alto] of c.tamanos) {
      await alAncho(page, ancho, alto);
      await caja.fill(''); await asentado(page, 150);
      const vacia = await medir(caja);
      await caja.fill(c.texto.slice(0, 120)); await asentado(page, 150);
      const corta = await medir(caja);
      await caja.fill(c.texto.slice(0, max)); await asentado(page, 150);
      const llena = await medir(caja);
      ok(Math.abs(vacia.renglones - c.renglones) < 0.1 && corta.caja === vacia.caja,
         `${c.que}, a ${ancho}×${alto}: vacía, o con un par de renglones, la caja mide sus ${c.renglones} (${vacia.renglones.toFixed(1)})`);
      if (alto * 0.6 >= llena.contenido + 2) {
        ok(llena.contenido <= llena.visible + 1 && llena.renglones > c.crece,
           `  y con los ${max} caracteres crece a ${llena.renglones.toFixed(1)} renglones y se ve entera: ${llena.visible} px de ${llena.contenido}`);
      } else {
        ok(llena.caja <= alto * 0.6 + 1 && llena.caja > vacia.caja && llena.contenido > llena.visible,
           `  y en una pantalla baja crece hasta el 60 % de su alto, ${llena.caja} px de ${alto}, y lo demás se recorre por dentro`);
      }
    }
    await page.close();
  }
}

// El navegador, al llegar con el tabulador a una caja de varios renglones,
// solo trae a la vista el del cursor: en un teléfono tumbado con la letra muy
// grande, la caja quedaría cortada por arriba o por abajo, con su anillo
// (`campoEnteroAlTabular`).
await seccion('Y al llegar a la caja con el tabulador, asoma entera con su anillo', ir('Anfitrión', 'Publicación', '/#/publicar'), async (page) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await letraDeLaCasa(page, 'muy-grande');
  const caja = page.getByRole('textbox', { name: 'Tu contribución' });
  // Sin saltos de línea, que la caja no admite: con la letra muy grande, el
  // texto ocupa renglones de sobra.
  await caja.fill('Un renglón que ocupa su ancho entero. '.repeat(8));
  // Lo que se sale de la ventana, con el anillo, descontado lo clavado arriba
  // y abajo (`scroll-padding`).
  const asoma = () => caja.evaluate((c) => {
    const r = c.getBoundingClientRect(), s = getComputedStyle(c), h = getComputedStyle(document.documentElement);
    const anillo = parseFloat(s.outlineWidth) + parseFloat(s.outlineOffset);
    const arriba = parseFloat(h.scrollPaddingTop) || 0, abajo = innerHeight - (parseFloat(h.scrollPaddingBottom) || 0);
    return { enfocada: document.activeElement === c, sale: Math.round(Math.max(arriba - (r.top - anillo), r.bottom + anillo - abajo, 0)) };
  });
  // Desde lo anterior, con la página arriba y el cursor al final.
  await caja.focus(); await page.keyboard.press('Shift+Tab');
  await caja.evaluate((c) => c.setSelectionRange(c.value.length, c.value.length));
  await page.evaluate(() => scrollTo(0, 0)); await dosFotogramas(page);
  await page.keyboard.press('Tab'); await asentado(page, 300);
  const bajando = await asoma();
  // Y desde lo siguiente, con la página abajo y el cursor al principio.
  await caja.evaluate((c) => c.setSelectionRange(0, 0));
  await page.keyboard.press('Tab');
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await dosFotogramas(page);
  await page.keyboard.press('Shift+Tab'); await desplazamientoAcabado(page);
  const subiendo = await asoma();
  ok(bajando.enfocada && bajando.sale === 0 && subiendo.enfocada && subiendo.sale === 0,
     `a 844 × 390 con la letra muy grande, la caja asoma entera con su anillo con Tab desde arriba (sale ${bajando.sale} px) y con Mayús+Tab desde abajo (${subiendo.sale} px)`);
});

// El nombre con que se firma va debajo de «Tu firma», y el error, si no
// coincide, también. En un portátil, el tabulador dejaría el campo a ras del
// borde de la ventana, y los dos, fuera: se escribiría a ciegas.
await seccion('Y al llegar a «Tu firma», se ve con qué nombre se firma', ir('Anfitrión', 'Publicación', '/#/publicar', { viewport: { width: 1366, height: 657 } }), async (page) => {
  const caja = page.getByRole('textbox', { name: 'Tu contribución' }), firma = page.getByRole('textbox', { name: 'Tu firma' });
  await firma.fill(''); await caja.fill('Que cada concierto abra con una pieza escrita por alguien del coro.');
  await page.evaluate(() => scrollTo(0, 0)); await dosFotogramas(page);
  await page.keyboard.press('Tab'); await desplazamientoAcabado(page);
  const seVe = (id) => page.evaluate((id) => { const r = document.getElementById(id)?.getBoundingClientRect(); return !!r && r.height > 0 && r.top >= 0 && r.bottom <= innerHeight; }, id);
  const enElCampo = await firma.evaluate((e) => e === document.activeElement), nota = await seVe('autoria-contribucion');
  await page.keyboard.type('Otra'); await asentado(page, 300);
  ok(enElCampo && nota && await seVe('firma-erronea'),
     `a 1366 × 657, con el tabulador, ${nota ? 'se ve' : 'NO se ve'} el nombre con que se firma y, con otro, el error`);
});

// Un borrador por persona y comicio, como promete el manual: con uno solo,
// escribir en un comicio borraría el del otro.
await seccion('Cada comicio guarda su propio borrador', ir('Anfitrión', 'Publicación'), async (page) => {   // la Coral: comicios 2 y 6
  const d = await svc(page, (s) => {
    s.guardarBorradorPropio('Borrador del repertorio, en el comicio 2.', s.miNombre());
    s.entrarEnComicio('6');
    s.guardarBorradorPropio('Borrador de la junta, en el comicio 6.', s.borradorPropio()?.firma ?? null);
    const enSeis = (s.borradorPropio()?.contenido ?? null);
    s.entrarEnComicio('2');
    return { enDos: (s.borradorPropio()?.contenido ?? null), firma: (s.borradorPropio()?.firma ?? null), enSeis };
  });
  ok(d.enDos === 'Borrador del repertorio, en el comicio 2.' && d.enSeis === 'Borrador de la junta, en el comicio 6.',
     'escribir en el comicio 6 no se lleva el borrador del 2');
  await page.reload(); await asentado(page, 300);
  const tras = await svc(page, (s) => {
    const enDos = (s.borradorPropio()?.contenido ?? null);
    s.descartarBorradorPropio();   // descartar el del 2
    s.entrarEnComicio('6');
    return { enDos, enSeis: (s.borradorPropio()?.contenido ?? null) };
  });
  ok(tras.enDos === 'Borrador del repertorio, en el comicio 2.' && tras.enSeis === 'Borrador de la junta, en el comicio 6.',
     'los dos sobreviven a una recarga, y descartar uno no toca el otro');
  await svc(page, (s) => s.cerrarSesion()); await asentado(page, 300);
  ok(await page.evaluate(() => sessionStorage.getItem('zovilop.borrador')) === null, 'y cerrar la sesión se los lleva todos');
});

// Al cerrarse la Publicación, lo escrito y no firmado no entra en la lista. La
// sala cerrada lo dice y lo enseña para copiarlo, en vez de callarlo: sin
// contribución, el borrador; con ella, lo editado sin volver a firmar.
await seccion('Lo escrito sin firmar no se pierde en silencio al cerrarse la Publicación', ir('Anfitrión', 'Publicación'), async (page) => {
  // Quien puede escribir en la sala, sin contribución firmada.
  await svc(page, (s) => { s.retirar(); });
  await page.goto(URL + '/#/publicar'); await quieto(page);
  const borrador = 'Una reflexión a medio escribir que no llegó a firmarse antes del cierre.';
  await page.locator('#contenido-contribucion').fill(borrador); await asentado(page, 300);
  const firmada = await svc(page, (s) => s.contribuciones().some(p => p.propia && !p.retirada));
  // La fase avanza con la sala abierta.
  await svc(page, (s) => s.viajarDias(s.diasDeFase())); await asentado(page, 500);
  const aparte = page.locator('[data-sin-firmar]');
  const dice = async () => (await aparte.count()) ? (await aparte.innerText()).replace(/\s+/g, ' ') : '';
  ok(!firmada && (await dice()).includes(borrador) && /quedó sin firmar/.test(await dice()) && /No se publicará/.test(await dice()),
     `sin firmar, la sala cerrada lo dice y enseña el texto: «${(await dice()).slice(0, 90)}…»`);
  ok(await aparte.getByRole('button', { name: 'Copiar el texto' }).count() === 1, '  con su botón para copiarlo');
  // Se estaba escribiendo: la caja se va con el foco dentro.
  ok(await page.evaluate(() => document.activeElement?.id) === 'sin-firmar', '  y el foco, que estaba en la caja, pasa a su título');
  await page.reload(); await quieto(page);
  ok((await dice()).includes(borrador), '  también al volver a ella');
  await aparte.locator('[data-descartar-borrador]').click(); await asentado(page, 300);
  const foco = await page.evaluate(() => document.activeElement?.tagName + ' ' + document.activeElement?.textContent.trim());
  ok(await aparte.count() === 0 && await svc(page, (s) => (s.borradorPropio()?.contenido ?? null)) === null && /^H2 La publicación se cerró/.test(foco),
     `  y descartarlo lo quita, con el foco en el cartel de la sala (${foco})`);
  // También de la caja, si el día vuelve a la Publicación.
  await svc(page, (s) => s.volverAHoy()); await asentado(page, 500);
  const enLaCaja = await page.locator('#contenido-contribucion').inputValue();
  ok(enLaCaja === '', `  y, de vuelta en la Publicación, la caja está vacía («${enLaCaja}»)`);
});
await seccion('Ni lo editado y no vuelto a firmar: va aparte de la firmada', ir('Anfitrión', 'Publicación'), async (page) => {
  await atrasarFirma(page);
  const firmado = 'Propongo que las actas de cada asamblea se publiquen la semana siguiente.';
  const editado = firmado + ' Y que se lean en voz alta al empezar la siguiente.';
  ok(await svcCon(page, (s, [firmado, editado]) => {
    const hecho = s.publicar(firmado, s.miNombre()) === 'ok';
    s.guardarBorradorPropio(editado, s.miNombre());
    s.viajarDias(s.diasDeFase());
    return hecho;
  }, [firmado, editado]), 'firma una contribución, y la edita sin volver a firmarla');
  await page.goto(URL + '/#/publicar'); await quieto(page);
  const aparte = page.locator('[data-sin-firmar]');
  const texto = (await aparte.innerText()).replace(/\s+/g, ' ');
  ok(/Lo que editaste no entró/.test(texto) && texto.includes(editado) && (await page.locator('blockquote').first().innerText()).includes(firmado),
     'cerrada la Publicación, la sala enseña la firmada y, aparte, lo editado que no entró');
  // Si lo guardado es lo firmado, no hay nada que enseñar.
  await svcCon(page, (s, firmado) => { s.guardarBorradorPropio(firmado, s.borradorPropio()?.firma ?? null); }, firmado);
  await page.reload(); await quieto(page);
  ok(await aparte.count() === 0, 'y si el borrador es lo firmado, no hay nada aparte');
});

await seccion('Ni al quedarse fuera del censo con el borrador a medias', ir('Participante', 'Publicación'), async (page) => {
  // Corregirle el vínculo saca de un comicio restringido a quien escribía en
  // él, y la caja se cierra con lo escrito dentro. Aquí lo deja fuera el
  // ámbito.
  await activarCuenta(page);
  const borrador = 'Una reflexión a medio escribir cuando el comicio aún me incluía.';
  await svcCon(page, (s, borrador) => {
    s.guardarBorradorPropio(borrador, '');
    s.enComicio(s.comicioActivo(), c => ({ ...c, ambito: { ...c.ambito, excluidos: [s.miNombre()] } }));
  }, borrador);
  await page.goto(URL + '/#/publicar'); await quieto(page);
  const dice = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
  ok(/Este comicio no te incluye/.test(dice) && dice.includes(borrador) && /ya no puedes firmarlo aquí\. Aquí lo tienes para copiarlo\. No se publicará\./.test(dice),
     'la sala que ya no le incluye le enseña lo escrito, para copiarlo');
  await page.locator('[data-descartar-borrador]').click(); await asentado(page, 300);
  const foco = await page.evaluate(() => document.activeElement?.tagName + ' ' + document.activeElement?.textContent.trim());
  ok(await page.locator('[data-sin-firmar]').count() === 0 && foco === 'H2 Este comicio no te incluye',
     `  y descartarlo lo quita, con el foco en el cartel de la sala (${foco})`);
});

await seccion('Con los resultados publicados, la tarjeta de la propia da su puesto',
  ir('Participante', 'Clasificación', '/#/publicar'), async (page) => {
  // El puesto cuenta desde uno, como la tabla de Referentes.
  const esperado = await svc(page, (s) => {
    const orden = s.clasificacion();
    return { puesto: orden.findIndex(p => p.firmante === s.miNombre()) + 1, de: orden.length };
  });
  await page.locator('app-publicacion blockquote').first().waitFor();
  // Con su palabra, como el Inicio y Referentes, y no con un ordinal en cifra.
  const dice = ((await page.locator('app-publicacion').innerText()).replace(/\s+/g, ' ').match(/puesto (\d+) de (\d+)/) ?? []).slice(1).map(Number);
  ok(esperado.puesto >= 1 && dice[0] === esperado.puesto && dice[1] === esperado.de,
     `la suya quedó en el puesto ${esperado.puesto} de ${esperado.de}, y la tarjeta dice «${dice.length ? `puesto ${dice[0]} de ${dice[1]}` : 'nada'}»`);
});

await seccion('La sala cerrada dice, como la de votación, que no se vota o que no hubo clasificación',
  ir('Participante', 'Votación'), async (page) => {
  // Con la propia como única vigente, en la Votación y sin que nadie votara: no
  // compite con nadie.
  const d = await svc(page, (s) => {
    const id = s.comicioActivo(), vigentes = () => s.comicio(id).contribuciones.filter(p => p.estado === 'vigente');
    // La cuenta de la DEMO no firmó en esa casa: se le da la primera vigente.
    const suya = vigentes()[0].id;
    s.enComicio(id, _c => ({ ..._c, libro: _c.libro.filter(l => l.tipo !== 'voto'), contribuciones: _c.contribuciones.map(p =>
      p.id === suya ? { ...p, firmante: s.miNombre() } : { id: p.id, firmada: p.firmada, estado: 'retirada' }) }));
    return { propia: vigentes().length === 1, sinVotacion: s.sinVotacion(), vigentes: s.contribucionesVivas() };
  });
  // La frase de los Inicios, con las vigentes del servicio.
  const razon = d.sinVotacion ? noLlegaAVotarse(d.vigentes) : null;
  await page.goto(URL + '/#/publicar'); await quieto(page);
  const t = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
  ok(d.propia && !!razon && t.includes(razon) && !/\bVigente\b/.test(t) && !/La votación sigue abierta/.test(t)
     && !/ningún resultado parcial condiciona el voto/.test(t),
     `sola en la lista, su sala dice «${razon ?? 'nada'}», sin «Vigente» ni una votación abierta`);
  // Aún sin clasificación, no manda a Referentes, que solo diría que falta.
  ok(await page.getByRole('link', { name: 'Transparencia del comicio', exact: true }).getAttribute('href') === '#/auditoria',
     '  y «Transparencia del comicio» no pide ningún documento: abre por el último publicado');
});
await seccion('Ni hubo clasificación sin ninguna vigente', ir('Participante', 'Clasificación'), async (page) => {
  const d = await svc(page, (s) => {
    // Como si hubiera concluido así: el cierre se escribe otra vez, sin ninguna
    // vigente que ordenar.
    s.enComicio(s.comicioActivo(), _c => ({ ..._c, cierre: null, contribuciones: _c.contribuciones.map(p => ({ id: p.id, firmada: p.firmada, estado: 'retirada' })) }));
    s.alDia();
    return { sin: s.fase() === 'Clasificación' && s.sinClasificacion() };
  });
  const razon = d.sin ? CERRO_SIN_CLASIFICACION : null;
  await page.goto(URL + '/#/publicar'); await quieto(page);
  const t = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
  ok(!!razon && t.includes(razon) && !/Puedes consultarla en Contribuciones/.test(t)
     && await page.locator('main').getByRole('link', { name: 'Volver a Inicio' }).count() === 1,
     `sin ninguna vigente, la sala dice «${razon ?? 'nada'}» y ofrece volver a Inicio, no los Referentes`);
});

await fin();
