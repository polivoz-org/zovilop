// El servicio se niega por sí mismo a lo que la pantalla no ofrece.
//
// De cada método que cambia el estado se prueba lo que la pantalla ya impide.
// Sin cerrojos, `votar()` llamado a mano escribiría el mismo duelo cuarenta
// veces, «6 vs. 6» o «999 vs. 6». Y se prueban la fase y la cuenta al votar, el
// rol y el acta al renombrar la casa y el buzón de otra casa en el correo.
//
// Se comprueba que el servicio se niega y que lo legítimo sigue pasando.
//
// Tarda unos minutos, repartidos entre sus secciones, ninguna de más de unos
// veinte segundos, porque cada cerrojo se prueba en el estado que lo pone a
// prueba.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { URL, svc, svcCon, entrar, abrirNavegador, quieto, asentado, activarCuenta, confirmarCalendario, volverAEntrar, comp, sinGestoraEnElClubAlpino, apagado, seccion } from './comun.mjs';
import { LARGO_DE_UN_NOMBRE, LARGO_DE_UN_NOMBRE_COMPLETO, LARGO_DE_UN_VINCULO } from '../src/services/comicios.ts';
import { LARGO_DE_UN_MOTIVO, contarVotos } from '../src/services/reglas.ts';
import { alguienQueCoteja } from '../src/components/ui/rotulos.ts';

const { fallos, ok, nuevaSesion, ir, enLaSala, fin } = await abrirNavegador({ width: 1400, height: 1300 });

// El servicio, leído una vez, y sus campos `private`: los barridos de las
// lecturas públicas los saltan.
const fuente = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/services/polivoz.service.ts'), 'utf8');
const privadas = [...fuente.matchAll(/^\s+private (?:readonly )?(\w+)\s*=/gm)].map(m => m[1]);

// Las lecturas públicas del servicio, que barren los que buscan fugas: las
// señales que no declara `private` ni empiezan por «_» (los métodos quedan
// fuera: algunos escriben), cada una con su nombre y su valor. Las que fallan
// al leerse se saltan, o van a `alFallar`. `conLasLecturas` ejecuta `fn` en la
// página con el servicio, la función que las lee cuando se la llama (después
// de lo que `fn` haya puesto) y `dato`; y detrás, los ayudantes de `svc`.
const LECTURAS = function* (s, privadas, alFallar = () => {}) {
  const esSenal = (v) => typeof v === 'function' && Object.getOwnPropertySymbols(v).some(x => x.description === 'SIGNAL');
  for (const nombre of Object.getOwnPropertyNames(s)) {
    if (nombre.startsWith('_') || privadas.includes(nombre) || !esSenal(s[nombre])) continue;
    let valor;
    try { valor = s[nombre](); } catch (e) { alFallar(nombre, e); continue; }
    yield [nombre, valor];
  }
};
const conLasLecturas = (page, fn, dato) => svcCon(page, new Function(
  `return (s, [privadas, dato], ...ayudantes) => (${fn})(s, (alFallar) => (${LECTURAS})(s, privadas, alFallar), dato, ...ayudantes);`)(), [privadas, dato]);

// De unas lecturas, las que llevan por dentro un texto en que `buscar` reconoce
// a alguien, con quién, sin entrar en lo que `salta`. Se ejecuta en la página,
// y se pasa en el `dato` de `conLasLecturas`, como texto.
const LAS_QUE_NOMBRAN = function (lecturas, buscar, salta = () => false) {
  const fugas = [];
  for (const [nombre, valor] of lecturas()) {
    const vistos = new Set(); let quien = null;
    const mira = (x) => {
      if (quien) return;
      if (typeof x === 'string') { quien = buscar(x) ?? null; return; }
      if (x === null || typeof x !== 'object' || vistos.has(x) || salta(x)) return;
      vistos.add(x);
      for (const h of (x instanceof Map || x instanceof Set ? [...x.values()] : Object.values(x))) mira(h);
    };
    mira(valor);
    if (quien) fugas.push(`${nombre} (${quien})`);
  }
  return fugas;
}.toString();

// Lo que `lee` da en cada una de estas sesiones, por su nombre: se abren una
// tras otra por el servicio, con la pestaña sin nadie dentro, y se cierran.
const SESIONES = {
  'sin sesión': [], 'Dirección': ['Propietario'], 'Técnico sin visita': ['Técnico'], 'Técnico de visita': ['Técnico', '1'],
  'Participante': ['Participante', '1'], 'Gestora': ['Gestor', '1'], 'Anfitriona': ['Anfitrión', '1'],
  'Gestor de otra casa': ['Gestor', '6'], 'Anfitriona de Puente Verde': ['Anfitrión', '4']
};
const enCadaSesion = (page, nombres, lee, dato) => svcCon(page, new Function(`return (s, [sesiones, dato]) => Object.fromEntries(sesiones.map(([nombre, rol, comicio]) => {
  if (rol === 'Participante') s.crearCuenta('', comicio);
  else if (rol) s.entrarConRol(rol, comicio);
  if (rol === 'Técnico' && comicio) s.visitarComicio(comicio, 'Revisión de soporte');
  const leido = (${lee})(s, dato);
  s.cerrarSesion();
  return [nombre, leido];
}));`)(), [nombres.map((n) => [n, ...SESIONES[n]]), dato]);

// En la Votación con la cuenta activa, sin abrir la sala (`enLaSala` la abre
// con su duelo servido): sin activar, la sala enseña otra pantalla y no hay
// voto que emitir.
const enVotacion = async () => {
  const page = await ir('Participante', 'Votación');
  await activarCuenta(page);
  return page;
};

// La sala de publicación, que también escribe en un documento sellado. Entra la
// Anfitriona, con su cuenta ya activada: la del Participante de la DEMO está
// aún por activar.
const enLaSalaDeFirma = () => ir('Anfitrión', 'Publicación', '/#/publicar');

await seccion('El mismo duelo, una sola vez, se pida como se pida', enVotacion(), async (page) => {
  const d = await svc(page, (s, atrasar) => {
    // Por el camino real: el duelo se propone (ya es una fila del libro, con su
    // hora) y después se vota. Con el duelo atrasado (ver `comun.mjs`), lo que
    // se repite cae por repetido, no por la hora.
    const libro = () => s.comicio(s.comicioActivo()).libro;
    const filas = [libro().length];
    const [{ id: a }, { id: z }] = s.proponerComparacion();
    const ganadas = () => libro().filter(l => l.tipo === 'voto' && l.gana === s.idEstableDe(a)).length;
    const antes = ganadas();
    filas.push(libro().length);
    atrasar(s);
    const primero = s.votar(a, z) === 'ok';
    filas.push(libro().length);
    let repetidos = 0;
    for (let k = 0; k < 100; k++) if (s.votar(a, z) === 'ok') repetidos++;
    const alReves = s.votar(z, a) === 'ok';
    return { a, primero, repetidos, alReves, filas: [...filas, libro().length], ganadas: [antes, ganadas()],
      votosDados: s.actividadPropia().votosDados, techo: s.limiteEfectivo() };
  });
  const [partida, propuesto, votado, alFinal] = d.filas;
  ok(propuesto === partida + 1, 'proponer el duelo deja YA su fila en el libro, antes de votarlo');
  ok(d.primero, 'el primer voto sobre una pareja se admite');
  ok(votado === partida + 2, 'y entre propuesta y voto quedan dos filas');
  ok(d.repetidos === 0, `el mismo duelo otras cien veces, ninguna (se admiten ${d.repetidos})`);
  ok(!d.alReves, 'ni dándole la vuelta al par: el orden no lo convierte en otro duelo');
  ok(alFinal === votado, 'y ninguno de los rechazos escribe una línea');
  // Si repetir no subiera `votosDados`, el techo no saltaría jamás.
  ok(d.votosDados === 1, `por ahí no se rodea el techo: el votante lleva ${d.votosDados} voto, con el techo en ${d.techo}`);
  ok(d.ganadas[1] === d.ganadas[0] + 1,
     `y la empujada (${d.a}) suma UNA victoria en el libro, de ${d.ganadas[0]} a ${d.ganadas[1]}, no cien`);

  console.log('\n— Un par que no es un par tampoco entra —');
  const r = await svc(page, (s) => {
    const libro = () => s.comicio(s.comicioActivo()).libro, antes = libro().length;
    const a = s._contribucionesNumeradas().find(x => !x.retirada).id;
    const admite = (...pares) => pares.some(([gana, pierde]) => s.votar(gana, pierde) === 'ok');
    return { contraSiMisma: admite([a, a]), inexistente: admite(['999', a], [a, '999']), vacio: admite(['', a], [a, '']),
      rastro: libro().slice(antes).map(l => l.tipo) };
  });
  ok(!r.contraSiMisma, 'una contribución no compite contra sí misma');
  ok(!r.inexistente, 'un identificador que no existe no es una contribución, esté en el lado que esté');
  ok(!r.vacio, 'ni un identificador vacío');
  ok(r.rastro.length === 0, `y el libro no recoge ninguna: ${JSON.stringify(r.rastro)}`);
});

await seccion('El tope de caracteres es del servicio, no del contador de la pantalla', enLaSalaDeFirma(), async (page) => {
  // La sala limita el `textarea`; el servicio mira `maxCaracteres` para que una
  // llamada a mano no selle una contribución vacía o de cuatro veces el tope.
  const d = await svc(page, (s, atrasarDuelo, atrasarSala) => {
    const tope = s.config().maxCaracteres;
    const intento = (texto) => { atrasarSala(s); return s.publicar(texto) === 'ok'; };
    const r = {
      tope,
      unaMas: intento('x'.repeat(tope + 1)),
      cuatroVeces: intento('x'.repeat(tope * 4)),
      vacia: intento(''),
      soloEspacios: intento('     '),
      justa: intento('x'.repeat(tope)),
    };
    r.largoGuardado = s._contribucionesNumeradas().find(p => p.propia)?.texto.length;
    r.enElDocumento = s.documentoDeContribuciones().includes('x'.repeat(tope + 1));
    return r;
  });
  ok(d.unaMas === false && d.cuatroVeces === false,
     `con el tope en ${d.tope}, ni uno más ni cuatro veces entran por el servicio`);
  ok(d.vacia === false && d.soloEspacios === false,
     'ni la contribución vacía, que ocuparía número público y entraría en el bombo');
  ok(d.justa === true && d.largoGuardado === d.tope,
     `y la que mide justo el tope sí entra: se guardan ${d.largoGuardado} caracteres`);
  ok(!d.enElDocumento, 'y el documento que se sella no recoge ningún texto de más');

  // Si se guardaran los saltos, el documento tendría más líneas que filas. La
  // caja no admite saltos (lo vigila `firma`): se le pasan al servicio, como
  // podrían llegarle de otra vía (la regla la comprueba `reglas`).
  console.log('\n— Y una contribución se publica en una sola línea, aunque lleve saltos —');
  const r = await svc(page, (s, atrasarDuelo, atrasarSala) => {
    atrasarSala(s);
    const texto = 'Un renglón que acaba en dos saltos.\n\nY un segundo.';
    const aceptada = s.publicar(texto) === 'ok';
    const guardada = s._contribucionesNumeradas().find(p => p.propia)?.texto ?? '';
    return {
      aceptada, guardada,
      colapsada: guardada === texto.replace(/\s+/g, ' ').trim(),
      filas: s._contribucionesNumeradas().length,
      lineas: s.documentoDeContribuciones().trim().split('\n').length - 1,
      congelada: s.comicio(s.comicioActivo()).contribuciones.length
    };
  });
  ok(r.aceptada, 'la contribución con saltos se firma: la sala no la rechaza, y no tiene por qué');
  ok(r.colapsada && !/\n|\s\s/.test(r.guardada),
     `y se guarda en una línea, exactamente como la pinta una pantalla: «${r.guardada}»`);
  ok(r.filas === r.lineas,
     `el documento descargable tiene una línea por fila: ${r.filas} contribuciones, ${r.lineas} líneas`);
  ok(r.filas === r.congelada,
     `y la lista congelada, la que se sella, también: ${r.congelada} líneas`);
});

await seccion('Nadie arbitra en causa propia, tampoco llamando al servicio', enLaSala(), async (page) => {
  const d = await svc(page, (s) => {
    // Como autor: la sala no le enseña la suya, y el servicio también se niega.
    const suya = s._contribucionesNumeradas().find(p => !p.retirada && p.firmante && p.firmante !== s.miNombre());
    s._sesion.update(z => ({ ...z, nombre: suya.firmante }));
    const otra = s._contribucionesNumeradas().find(p => !p.retirada && p.id !== suya.id);
    const antes = s.comicio(s.comicioActivo()).libro.length;
    return {
      autor: suya.firmante, suya: suya.id, otra: otra.id,
      juzgandoLaPropia: s.votar(suya.id, otra.id) === 'ok',
      juzgandoLaPropiaAlReves: s.votar(otra.id, suya.id) === 'ok',
      anotacionesNuevas: s.comicio(s.comicioActivo()).libro.length - antes,
      juzgables: s.contribucionesJuzgables(),
      vivas: s.contribucionesVivas(),
    };
  });
  ok(d.juzgandoLaPropia === false && d.juzgandoLaPropiaAlReves === false,
     `${d.autor} no puede votar sobre la suya (${d.suya}), gane o pierda`);
  ok(d.anotacionesNuevas === 0, 'y no queda constancia de un duelo que no llegó a existir');
  ok(d.juzgables === d.vivas - 1, `a quien firma le quedan ${d.juzgables} de ${d.vivas} juzgables`);
});

await seccion('Vota quien ha activado su cuenta, no quien solo la tiene cotejada', ir('Participante', 'Votación'), async (page) => {
  // El voto pide la cadena entera: cotejo, código y activación. Sin activar la
  // cuenta, a propósito, y con un duelo suyo ya abierto, escrito a mano y con
  // la espera cumplida: sin él, el voto se negaría por no haberlo pedido.
  const d = await svc(page, (s, atrasar) => {
    const propuesta = s.proponerComparacion();
    const [a, z] = s._contribucionesNumeradas().filter(x => !x.retirada);
    s.anotarFila(s.comicioActivo(), s.miNombre(), { tipo: 'emparejamiento', contendientes: [a.estable, z.estable] });
    atrasar(s);
    const antes = s.comicio(s.comicioActivo()).libro.length;
    return {
      yo: s.miNombre(), estado: s.miCuenta().estado, propuesta,
      enElCenso: s.censoDelComicio(s.comicioActivo()).some(u => u.nombre === s.miNombre()),
      voto: s.votar(a.id, z.id),
      anotaciones: s.comicio(s.comicioActivo()).libro.length - antes,
      techo: s.limiteEfectivo(),
    };
  });
  ok(d.estado === 'CODIGO_EMITIDO', `${d.yo} tiene la cuenta cotejada, y aún no la ha activado`);
  ok(d.enElCenso === true, 'está en el censo, que lleva las cuentas cotejadas, y aun así no basta');
  ok(d.propuesta === null && d.voto === 'sin-participar',
     `el servicio ni le propone un duelo ni le admite el voto en uno abierto, con techo de ${d.techo} (${d.voto})`);
  ok(d.anotaciones === 0, 'y el libro no recoge nada');
});

await seccion('Ni los roles del servicio, que no son de ninguna casa', ir('Técnico'), async (page) => {
  const d = await svc(page, (s) => {
    // De todas las casas y todos sus comicios: sin visita no está en ninguna.
    const nombres = () => JSON.stringify([Object.values(s._casas()).map(c => c.nombre), Object.values(s._comicios()).map(c => c.nombre)]);
    const actas = () => Object.keys(s._comicios()).reduce((n, id) => n + s.actasDe(id).length, 0);
    const nombresAntes = nombres(), actasAntes = actas();
    const renombrada = s.renombrarCasa('Casa Tomada') === 'ok';
    // Contraste: renombrar el comicio también tiene guarda.
    const renombraComicio = s.renombrarComicio('Comicio Tomado') === 'ok';
    return {
      yo: s.miNombre(), rol: s.miRol(), puedeParticipar: s.puedeParticipar(),
      renombrada, renombraComicio, mismosNombres: nombres() === nombresAntes, actasNuevas: actas() - actasAntes
    };
  });
  ok(d.puedeParticipar === false, `${d.rol} no participa en el censo de una casa cliente`);
  ok(d.renombrada === false, 'y no puede renombrar la organización desde el servicio');
  ok(d.renombraComicio === false, 'ni un comicio: las dos puertas cierran igual');
  ok(d.mismosNombres, 'ninguna casa ni ningún comicio cambia de nombre');
  ok(d.actasNuevas === 0, 'y sin acta en ninguno, porque no ha ocurrido nada que registrar');
});

await seccion('Y renombrar la casa deja acta, como cualquier acto de gobierno', ir('Anfitrión', 'Votación'), async (page) => {
  const d = await svc(page, (s) => {
    const casaAntes = s.nombreDeLaCasa();
    const antes = s.registro().length;
    const hecho = s.renombrarCasa('Ateneo Nuevo') === 'ok';
    const acta = s.registro().slice(-1)[0];
    return {
      rol: s.miRol(), casaAntes, hecho, casaDespues: s.nombreDeLaCasa(),
      actasNuevas: s.registro().length - antes,
      acta: acta?.accion, actor: acta?.actor,
      // El mismo nombre otra vez no deja un acta vacía.
      repetido: s.renombrarCasa('Ateneo Nuevo') === 'ok',
      actasTrasRepetir: s.registro().length - antes,
    };
  });
  ok(d.hecho === true, `el Anfitrión sí renombra la casa: «${d.casaAntes}» → «${d.casaDespues}»`);
  ok(d.actasNuevas === 1, 'y queda un acta');
  ok(/Renombra la organización/.test(d.acta || ''), `que lo dice con todas las letras: «${d.acta}»`);
  ok(!!d.actor, `firmada por ${d.actor}`);
  ok(d.repetido === true && d.actasTrasRepetir === 1,
     'poner el mismo nombre otra vez no escribe un acta de nada');

  // No se renombra con el nombre de otra casa, como tampoco se despliega; ni con
  // uno del propio servicio: lo que la casa escribiera a la Dirección saldría en
  // su buzón rotulado como el correo de su personal; ni con uno que no cabe: el
  // campo no lo deja escribir (`zvLargo`) y el servicio aplica el mismo tope.
  const tope = LARGO_DE_UN_NOMBRE;
  const r = await svcCon(page, (s, largo) => {
    const ajena = Object.values(s._casas()).find(o => o.id !== s.casaActiva()).nombre;
    const antes = s.registro().length;
    const niega = (nombre) => s.renombrarCasa(nombre) !== 'ok' && s.nombreDeLaCasa() === 'Ateneo Nuevo' && s.registro().length === antes;
    return { ajena, deOtra: niega(ajena.toUpperCase()),
      delServicio: niega('Servicio Zovilop') && s.motivoSinRenombrarCasa('servicio zovilop') === 'nombre-reservado',
      larga: s.renombrarComicio(largo) !== 'ok' && niega(largo) && s.motivoSinRenombrarCasa(largo) === 'nombre-largo' };
  }, 'x'.repeat(tope + 1));
  ok(r.deOtra, `renombrarla «${r.ajena.toUpperCase()}» se niega: ya es el nombre de otra casa`);
  ok(r.delServicio, 'ni «Servicio Zovilop», el rótulo del correo del servicio: lo que la casa escribiera pasaría por interno');
  ok(r.larga, `ni la casa ni el comicio se renombran con ${tope + 1} caracteres: el servicio lo niega sin pasar por el campo`);
  await page.goto(URL + '/#/espacio'); await quieto(page);
  const campo = page.getByRole('textbox', { name: 'Nombre de la organización' });
  ok(await campo.getAttribute('data-largo') === String(tope)
     && await page.locator('#nombre-del-comicio').getAttribute('data-largo') === String(tope),
     'y los campos anuncian el mismo tope que exige el servicio');
  // Lo que queda en el campo tras escribirlo de una vez y teclear otra letra.
  const conOtraLetra = async (texto) => {
    await campo.fill(texto); await campo.press('End'); await page.keyboard.type('y');
    return campo.inputValue();
  };
  // Y lo cuentan en caracteres, como él: un emoji al final (dos unidades de
  // UTF-16) llega justo al tope; de lo pegado entra lo que cabe.
  const conEmoji = 'x'.repeat(tope - 1) + '🎉', trasOtra = await conOtraLetra(conEmoji);
  await campo.fill(''); await page.keyboard.insertText('z'.repeat(tope + 10));
  const pegado = await campo.inputValue();
  ok(trasOtra === conEmoji && pegado === 'z'.repeat(tope),
     `y lo cuentan en caracteres: con un emoji de último caben los ${tope} (${conEmoji.length} unidades de UTF-16), otra letra no entra y de lo pegado entran ${[...pegado].length}`);
  // Lo pegado con saltos de línea, como lo deja el navegador: cada salto, un
  // espacio, y los del final, nada.
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new globalThis.URL(URL).origin });
  const pegar = async (texto) => {
    await campo.fill('');
    await page.evaluate((t) => navigator.clipboard.writeText(t), texto);
    await campo.focus();
    await page.keyboard.press('ControlOrMeta+V');
    await quieto(page);
    return campo.inputValue();
  };
  const justo = await pegar('x'.repeat(tope - 2) + '\nab\n');
  const cortado = await pegar('x'.repeat(tope - 5) + '\nabcdef');
  ok(justo === 'x'.repeat(tope - 2) + ' a' && cortado === 'x'.repeat(tope - 5) + ' abcd',
     `de lo pegado con saltos, cada uno cuenta como el espacio que deja el navegador: entran «…${justo.slice(-3)}» y «…${cortado.slice(-6)}», ${[...justo].length} y ${[...cortado].length} caracteres`);
  // Lo que se ve como un signo y son dos caracteres, una bandera, entra entero
  // o no entra: con sitio para uno, ni su primera mitad, que se vería como una
  // letra recuadrada.
  const sinSitio = await pegar('x'.repeat(tope - 1) + '🇪🇸');
  const conSitio = await pegar('x'.repeat(tope - 2) + '🇪🇸');
  ok(sinSitio === 'x'.repeat(tope - 1) && conSitio === 'x'.repeat(tope - 2) + '🇪🇸',
     `de lo pegado, una bandera entra entera o no entra: con sitio para un carácter queda «…${sinSitio.slice(-4)}», y para dos, «…${conSitio.slice(-4)}»`);
  // Y lo que compone un método de entrada, como escribe el teclado del
  // teléfono: se recorta al terminar, y el formulario lee lo recortado.
  await campo.fill('x'.repeat(tope - 2));
  await campo.press('End');
  const ime = await page.context().newCDPSession(page);
  await ime.send('Input.imeSetComposition', { text: 'abcd', selectionStart: 4, selectionEnd: 4 });
  await ime.send('Input.insertText', { text: 'abcd' });
  await quieto(page);
  const compuesto = await campo.inputValue();
  const enElFormulario = await comp(page, (c) => c.nombre, 'app-configuracion');
  ok(compuesto === 'x'.repeat(tope - 2) + 'ab' && enElFormulario === compuesto,
     `lo compuesto con un método de entrada se recorta al terminar: entran ${[...compuesto].length} caracteres, y el formulario lee esos`);
  // Y en medio del campo: lo que se pasa sale de lo compuesto, justo antes del
  // cursor, no de lo que ya estaba escrito detrás.
  const detras = ' ' + 'x'.repeat(tope - 9);
  await campo.fill('Ateneo' + detras);
  await campo.evaluate((c) => c.setSelectionRange(6, 6));
  await ime.send('Input.imeSetComposition', { text: 'abcd', selectionStart: 4, selectionEnd: 4 });
  await ime.send('Input.insertText', { text: 'abcd' });
  await quieto(page);
  const enMedio = await campo.inputValue();
  ok(enMedio === 'Ateneoab' + detras,
     `compuesto «abcd» tras «Ateneo», con sitio para dos, entra «ab» y lo de detrás se queda: «${enMedio.slice(0, 12)}…» (${[...enMedio].length})`);
  // El tope se cuenta en una línea, como el servicio: un doble espacio o uno
  // delante no gastan sitio, y la letra que el servicio admite entra.
  const conDoble = 'x'.repeat(tope - 4) + '  ab', trasDoble = await conOtraLetra(conDoble);
  const delante = ' ' + 'x'.repeat(tope - 1), trasBlanco = await conOtraLetra(delante);
  const admite = await svc(page, new Function('s', `return s.motivoSinRenombrarCasa(${JSON.stringify(conDoble + 'y')});`));
  ok(trasDoble === conDoble + 'y' && trasBlanco === delante + 'y' && admite !== 'nombre-largo',
     `con ${tope} caracteres y un doble espacio, o uno delante, entra otra letra, que el servicio admite (${[...trasDoble].length} y ${[...trasBlanco].length} tecleados)`);
  await campo.fill(r.ajena);
  ok(/Ya hay otra casa con ese nombre/.test(await page.locator('#nombre-de-otra').innerText())
     && await apagado(page.getByRole('button', { name: 'Renombrar la organización', exact: true })),
     'y la sala lo dice al escribirlo, con el botón apagado');
  await campo.fill('Servicio Zovilop');
  ok(/lo usa el propio servicio/.test(await page.locator('#nombre-del-servicio').innerText())
     && await campo.getAttribute('aria-invalid') === 'true'
     && await apagado(page.getByRole('button', { name: 'Renombrar la organización', exact: true })),
     'igual con el del servicio');
  await campo.fill('ateneo nuevo');
  ok(await page.locator('#nombre-de-otra').count() === 0, 'su propio nombre, con otras mayúsculas, no cuenta como de otra');
  ok(await svc(page, (s) => s.casaConEseNombre('cóRAL DE TÓRRECIERZO')) === 'Coral de Torrecierzo',
     'y las tildes tampoco distinguen dos casas: «cóRAL DE TÓRRECIERZO» es la Coral');

  // Igual con los comicios de la casa: se avisa al escribir.
  const comicios = await svc(page, (s) => ({ propio: s.nombreDelComicio(),
    otro: s.comiciosDe(s.casaActiva()).find(c => c.id !== s.comicioActivo())?.nombre ?? null }));
  ok(!!comicios.otro, `la casa tiene otro comicio, «${comicios.otro}», con el que tropezar`);
  const delComicio = page.locator('#nombre-del-comicio');
  await delComicio.fill(comicios.otro.toLowerCase());
  ok(/ya se llama/.test(await page.locator('#comicio-de-otro').innerText()) && await delComicio.getAttribute('aria-invalid') === 'true',
     'el nombre de este comicio avisa al escribir el de otro de la casa');
  const otroEnFichero = comicios.otro.replace(/ /g, '-') + '.';
  await delComicio.fill(otroEnFichero);
  const aviso = await page.locator('#comicio-de-otro').innerText();
  ok(aviso.includes(`se llamarían igual que los de «${comicios.otro}»`) && await delComicio.getAttribute('aria-invalid') === 'true',
     `y también el de uno que descargaría archivos con los mismos nombres: «${otroEnFichero}»`);
  await delComicio.fill(comicios.propio);
  ok(await page.locator('#comicio-de-otro').count() === 0, 'y el suyo propio no cuenta');
  await page.getByRole('button', { name: /Preparar una convocatoria/i }).click();
  const nuevo = page.getByRole('textbox', { name: 'Nombre del nuevo comicio' });
  await nuevo.fill(comicios.propio.toUpperCase());
  ok(/ya tiene un comicio llamado/.test(await page.locator('#convocado-ya').innerText()),
     `y convocar uno llamado «${comicios.propio.toUpperCase()}» también, antes de llegar al calendario`);
  await nuevo.fill(`¡${comicios.propio}!`);
  ok((await page.locator('#convocado-ya').innerText()).includes(`se llamarían igual que los de «${comicios.propio}»`),
     `y uno llamado «¡${comicios.propio}!», cuyos archivos se llamarían como los de «${comicios.propio}»`);
});

// Lo pegado de otro sitio puede traer la tilde suelta, y se lee igual: se
// guarda compuesto (`enUnaLinea`), y renombrar así no es un acto. En un comicio
// concluido, tampoco cambia su libro, que dejaría de dar la huella publicada.
await seccion('Ni el mismo nombre pegado con la tilde suelta es un renombre', ir('Anfitrión', 'Clasificación'), async (page) => {
  // Elsa Carrión, en Puente Verde
  const d = await svc(page, (s) => {
    s.renombrarComicio('Prioridades de la Asociación');
    const casa = s.nombreDeLaCasa(), comicio = s.nombreDelComicio();
    const antes = s.registro().length, sello = JSON.stringify(s.selloComparaciones());
    return { casa, comicio, sueltas: casa.normalize('NFD') !== casa && comicio.normalize('NFD') !== comicio,
      hecho: s.renombrarCasa(casa.normalize('NFD')) === 'ok' && s.renombrarComicio(comicio.normalize('NFD')) === 'ok',
      quedan: s.nombreDeLaCasa() === casa && s.nombreDelComicio() === comicio,
      actas: s.registro().length - antes, sello: JSON.stringify(s.selloComparaciones()) === sello };
  });
  ok(d.sueltas && d.hecho && d.quedan && d.actas === 0 && d.sello,
     `«${d.casa}» y «${d.comicio}», pegados con la tilde suelta, son los mismos nombres: ni acta ni sello del libro`);
  await page.goto(URL + '/#/espacio'); await quieto(page);
  await page.getByRole('textbox', { name: 'Nombre de la organización' }).fill(d.casa.normalize('NFD'));
  await page.locator('#nombre-del-comicio').fill(d.comicio.normalize('NFD'));
  const actas = () => svc(page, (s) => s.registro().length), partida = await actas();
  await page.locator('form:has(#nombre-de-la-casa) button[type="submit"]').click(); await asentado(page, 300);
  const responde = (await page.locator('[data-resultado="casa"]').innerText()).trim();
  ok(/^Nada que renombrar:/.test(responde) && await actas() === partida, `y la pantalla no renombra la casa ni firma nada: «${responde}»`);
  await page.getByRole('button', { name: 'Guardar este comicio', exact: true }).click();
  await page.locator('[data-resultado="comicio"] p').waitFor();
  const dice = (await page.locator('[data-resultado="comicio"]').innerText()).trim();
  ok(dice === 'Nada que guardar: el comicio ya estaba así, y no se firma ninguna acta.',
     `ni da por cambiado el comicio: «${dice}»`);
});

await seccion('Fuera del plazo no se vota, aunque quede techo', enVotacion(), async (page) => {
  // La sala solo se alcanza en Votación, pero el servicio mira la fase: si no,
  // admitiría votos con los resultados publicados. El duelo se sirve en la
  // Votación y se vota ya en la Clasificación: un par que nadie sirvió lo
  // rechazaría otra guardia, y la de la fase no se pondría a prueba.
  const d = await svc(page, (s, atrasar) => {
    const par = s.proponerComparacion();
    atrasar(s);
    s.viajarDias(s.diasDeFase());
    const antes = s.comicio(s.comicioActivo()).libro.length, votos = s.actividadPropia().votosDados;
    const admitido = par ? s.votar(par[0].id, par[1].id) === 'ok' : null;
    return {
      servido: !!par, fase: s.fase(), admitido, techo: s.limiteEfectivo(), publicos: s.resultadosPublicos(),
      anotacionesNuevas: s.comicio(s.comicioActivo()).libro.length - antes, votosNuevos: s.actividadPropia().votosDados - votos
    };
  });
  ok(d.servido && d.fase === 'Clasificación' && d.publicos,
     `un duelo servido en la Votación sigue pendiente al pasar a la ${d.fase}, con los resultados ya publicados`);
  ok(d.admitido === false, `y en ${d.fase} el servicio no lo admite, con techo de ${d.techo}`);
  ok(d.anotacionesNuevas === 0 && d.votosNuevos === 0, 'ni escribe nada en el libro ni cuenta un voto');
  // Antes de la Votación no hay duelo que servir: queda el par suelto.
  const antes = await ir('Participante', 'Publicación');
  await activarCuenta(antes);
  const p = await svc(antes, (s) => {
    const v = s._contribucionesNumeradas().filter(x => !x.retirada);
    const n = s.comicio(s.comicioActivo()).libro.length;
    return { fase: s.fase(), admitido: v.length >= 2 ? s.votar(v[0].id, v[1].id) === 'ok' : null, nuevas: s.comicio(s.comicioActivo()).libro.length - n };
  });
  ok(p.admitido === false && p.nuevas === 0, `y en ${p.fase} tampoco, sin escribir nada`);
  await antes.close();
});

await seccion('Y lo legítimo sigue pasando', enLaSala(), async (page) => {
  // Se agotan los pares disponibles y salen exactamente los que tocan.
  const d = await svc(page, (s, atrasar) => {
    const v = s._contribucionesNumeradas().filter(x => !x.retirada);
    // Por el camino real: pedir duelo, votarlo, repetir.
    let admitidos = 0, propuestos = 0;
    for (let k = 0; k < 200; k++) {
      const par = s.proponerComparacion();
      if (!par) break;
      propuestos++;
      atrasar(s);
      if (s.votar(par[0].id, par[1].id) === 'ok') admitidos++;
    }
    return {
      admitidos, propuestos, posibles: (v.length * (v.length - 1)) / 2,
      techo: s.limiteEfectivo(), votosDados: s.actividadPropia().votosDados,
      // El libro de dentro: el que se sirve espera a los resultados.
      cuadraElLibro: s.comicio(s.comicioActivo()).libro.every(l => ['emparejamiento', 'voto'].includes(l.tipo)),
      unoMasDelTecho: s.votar(v[0].id, v[v.length - 1].id) === 'ok',
      niSeProponeOtro: s.proponerComparacion() === null,
    };
  });
  ok(d.admitidos === Math.min(d.posibles, d.techo),
     `se admiten ${d.admitidos} duelos distintos: el menor entre los ${d.posibles} posibles y el techo de ${d.techo}`);
  ok(d.votosDados === d.admitidos, 'y el contador los cuenta todos');
  ok(d.propuestos === d.admitidos,
     `los ${d.propuestos} emparejamientos que pidió esta tanda recibieron su voto: ninguno quedó a medias`);
  ok(d.cuadraElLibro === true, 'y el libro cuadra: cada fila es un emparejamiento o un voto');
  // La guardia del techo con un duelo servido la prueba `techo`; aquí, un par
  // que nadie sirvió, que no entra por ninguna de las dos.
  ok(d.unoMasDelTecho === false, 'con el techo agotado, un par que nadie sirvió tampoco entra');
  ok(d.niSeProponeOtro === true, 'ni el sorteo le propone ya nada, que es donde se nota antes');
});

await seccion('No se escribe en el buzón de otra casa, ni se lee su censo desde fuera', enLaSala(), async (page) => {
  // La casa de la conversación la acota el servicio, no solo la pantalla; y la
  // frontera que `puertas` vigila al entrar vale también para leer.
  const d = await svc(page, (s) => {
    const ajeno = Object.values(s._comicios()).find(x => x.casa !== s.casaActiva());
    const buzones = () => [ajeno.casa, s.casaActiva()].map(casa => s.casa(casa).correo.length);
    const antes = buzones();
    const admitido = s.enviar('Elsa Carrión', 'Mensaje colado desde otra casa', 'Participante', ajeno.casa) === 'ok';
    const motivo = s.motivoSinEnviar('Elsa Carrión', 'Mensaje colado desde otra casa', ajeno.casa);
    const propio = s.enviar('Ana Martínez', 'Mensaje de la casa', 'Participante') === 'ok';
    return {
      miCasa: s.nombreDeLaCasa(), casaAjena: s.casa(ajeno.casa).nombre, admitido, motivo, propio, antes, despues: buzones(),
      censoAjeno: s.censoDelComicio(ajeno.id).length, censoPropio: s.censoDelComicio(s.comicioActivo()).length,
      comiciosVisibles: s.comiciosDeLaCasa().length
    };
  });
  ok(d.admitido === false && d.motivo === 'otra-casa', `desde ${d.miCasa} no se escribe en ${d.casaAjena}, y el motivo es «${d.motivo}»`);
  ok(d.despues[0] === d.antes[0], `su buzón sigue con ${d.antes[0]} mensajes`);
  ok(d.propio === true && d.despues[1] === d.antes[1] + 1, 'y dentro de la propia casa el correo funciona igual');
  ok(d.censoAjeno === 0, `desde ${d.miCasa} el censo de ${d.casaAjena} sale vacío`);
  ok(d.censoPropio > 0, `y el de la propia casa sigue leyéndose: ${d.censoPropio} cuentas`);
  ok(d.comiciosVisibles > 0, 'sin romper lo que el servicio sí tiene que responder de su casa');
});

await seccion('Ni el Técnico sin visita, ni de visita el de otra casa', ir('Técnico'), async (page) => {
  // El personal del servicio cruza la frontera con la visita, que queda
  // firmada. Sin ella no está en ninguna casa, y no lee el censo de ninguna;
  // con ella, el de la casa visitada y ningún otro.
  //
  // `barrido` busca las lecturas públicas que llevan a alguien de las casas (de
  // visita, de la visitada). No cuentan quien mira, sus compañeros del servicio
  // ni los responsables de cada casa, a quienes escribe sin visitarla: su
  // Anfitrión, que su lista de casas nombra, y sus Gestores.
  const barrido = (s, lecturas, nombran) => {
    const yo = s.miNombre();
    const todas = Object.values(s._casas());
    const dichos = new Set([yo, 'Identidad olvidada', ...s.comiciosDelServicio().map(x => x.anfitrion),
      ...todas.flatMap(c => c.miembros.filter(m => ['Técnico', 'Anfitrión', 'Gestor'].includes(m.rol)).map(m => m.nombre))]);
    const casas = s.casaActiva() ? [s.casa(s.casaActiva())] : todas;
    const nombres = [...new Set(casas.flatMap(c => s.censoDeLaCasaDe(c.id).map(u => u.nombre)))].filter(n => !dichos.has(n));
    // Sin entrar en su propia cuenta, con quien la cotejó.
    const fugas = eval('(' + nombran + ')')(lecturas, (t) => nombres.find(n => t.includes(n)), (x) => x.nombre === yo);
    return { nombres: nombres.length, fugas };
  };
  const leer = (s) => {
    const otro = Object.values(s._comicios()).find(x => x.casa !== s.casaDelComicio('1')).id;
    return { otro, casa: s.casaActiva(), comicio: s.comicioActivo(), casas: ['1', otro].map(id => s.nombreDeCasa(s.casaDelComicio(id))),
      lee: { uno: s.censoDelComicio('1').length, otro: s.censoDelComicio(otro).length, casa: s.censoDeLaCasa().length,
        publicado: s.participantes().length + s.sellado('participantes').csv.length,
        vinculos: s.vinculosDeLaCasa().length + s.vinculosConocidos().length + s.vinculosEnLaCola().length, registro: s.registro().length } };
  };
  const d = await svc(page, leer);
  const fuera = await conLasLecturas(page, barrido, LAS_QUE_NOMBRAN);
  const entra = await svcCon(page, (s, otro) => s.visitarComicio(otro, 'Revisión de soporte') === 'ok', d.otro);
  const dentro = await svc(page, leer);
  const deVisita = await conLasLecturas(page, barrido, LAS_QUE_NOMBRAN);
  ok(d.casa === '' && d.comicio === '' && d.lee.uno === 0 && d.lee.otro === 0,
     `sin visita, el Técnico no está en ninguna casa, y no lee el censo de ${d.casas.join(' ni el de ')}`);
  ok(Object.values(d.lee).every(n => n === 0),
     `  ni el de la casa, ni el publicado ni su documento, ni sus vínculos, ni su registro (${JSON.stringify(d.lee)})`);
  ok(fuera.nombres > 0 && fuera.fugas.length === 0,
     `  y ninguna lectura pública lleva a nadie de las ${fuera.nombres} cuentas de las casas${fuera.fugas.length ? ': ' + fuera.fugas.join(', ') : ''}`);
  ok(entra && dentro.lee.otro > 0 && dentro.lee.uno === 0,
     `de visita en ${d.casas[1]} lee el suyo (${dentro.lee.otro} cuentas), y no el de ${d.casas[0]}`);
  ok(dentro.lee.casa > 0 && dentro.lee.registro > 0 && dentro.comicio === d.otro && deVisita.fugas.length > 0,
     `  con la casa y su registro, que el barrido reconoce (${deVisita.fugas.slice(0, 3).join(', ')}…)`);
});

console.log('\n— Ni al Participante la cola de altas, ni la cuenta de los demás —');
{
  // Del censo de la casa le llega lo que le enseñan sus pantallas: su fila, en
  // el perfil, y quiénes cotejan, en el directorio. La cola de altas, las
  // declinadas y cómo va la cuenta de cada cual son del cotejo, que no hace.
  //
  // Las lecturas públicas que nombran a alguien de la cola más allá de su alta:
  // esa acta la firma al darse de alta, en el registro de la casa, que es
  // público. Fuera de ella, nada dice quién espera su código.
  const barrido = (s, lecturas, nombran) => {
    const enLaCola = s.censoDeLaCasaDe(s.casaActiva()).map(u => u.nombre)
      .filter(n => n !== s.miNombre() && s.cuentasDe(s.casaActiva())[n]?.estado === 'PENDIENTE');
    const ALTA = 'Crea su cuenta de Participante';
    const esSuAlta = (x) => x.accion === ALTA && enLaCola.includes(x.actor);
    // En el registro descargable, su fila: «"Nombre","Crea su cuenta…"».
    const sinSuAlta = (texto) => enLaCola.reduce((t, n) => t.replaceAll(`"${n}","${ALTA}"`, ''), texto);
    const fugas = eval('(' + nombran + ')')(lecturas, (t) => { const resto = sinSuAlta(t); return enLaCola.find(n => resto.includes(n)); }, esSuAlta);
    // Y el registro los nombra por esa acta y nada más.
    const suyas = s.registro().filter(a => enLaCola.some(n => a.actor === n || a.accion.includes(n)));
    const soloSuAlta = suyas.length === enLaCola.length && suyas.every(esSuAlta);
    return { enLaCola, fugas, soloSuAlta, actas: suyas.map(a => `${a.actor} :: ${a.accion}`) };
  };
  const leer = (s) => {
    const yo = s.miNombre();
    const ajenas = s.censoDeLaCasa().filter(u => u.nombre !== yo);
    return {
      propia: s.censoDeLaCasa().some(u => u.nombre === yo),
      ajenas: ajenas.length,
      roles: [...new Set(ajenas.map(u => u.cuenta.rol))].sort().join(', '),
      campos: [...new Set(ajenas.flatMap(u => [...Object.keys(u).filter(k => u[k] !== undefined && k !== 'cuenta'),
        ...Object.keys(u.cuenta).map(k => 'cuenta.' + k)]))].sort().join(', '),
      reparte: s.reparteDeLaCasa(), cola: s.vinculosEnLaCola().length, porCotejar: s.altasPorCotejar()
    };
  };
  const page = await ir('Participante', 'Votación');
  const p = await svc(page, leer);
  const fuera = await conLasLecturas(page, barrido, LAS_QUE_NOMBRAN);
  const gestora = await ir('Gestor', 'Votación');
  const g = await svc(gestora, leer);
  const dentro = await conLasLecturas(gestora, barrido, LAS_QUE_NOMBRAN);
  ok(p.propia && p.ajenas > 0 && p.roles === 'Anfitrión, Gestor' && p.campos === 'cuenta.estado, cuenta.rol, nombre, vinculo',
     `el Participante lee su fila y la de quienes cotejan, sin su cuenta (${p.ajenas}: ${p.roles}; ${p.campos})`);
  ok(p.cola === 0 && p.porCotejar === 0 && p.reparte.gestores > 0 && JSON.stringify(p.reparte) === JSON.stringify(g.reparte),
     `  ni la cola ni lo que declara, y cuenta la casa entera, como la Gestora (${JSON.stringify(p.reparte)})`);
  ok(fuera.enLaCola.length > 0 && fuera.fugas.length === 0,
     `  y ninguna lectura pública nombra a nadie de la cola (${fuera.enLaCola.join(', ')})${fuera.fugas.length ? ': ' + fuera.fugas.join(', ') : ''}`);
  ok(fuera.soloSuAlta,
     `  salvo el registro, por el alta que firmó cada cual y nada más: «${fuera.actas.join('», «')}»`);
  ok(g.ajenas > p.ajenas && g.cola > 0 && g.porCotejar > 0 && dentro.fugas.length > 0,
     `la Gestora, que coteja, la lee entera (${g.ajenas} cuentas, ${g.porCotejar} por cotejar), y el barrido la reconoce (${dentro.fugas.slice(0, 2).join(', ')})`);
  // El Técnico de visita nombra otro Anfitrión en Permisos, y no coteja: cada
  // fila con el rol y el estado, sin lo que declara la cola.
  const tecnico = await ir('Técnico');
  const visita = await svc(tecnico, (s) => s.visitarComicio('1', 'Revisión de soporte') === 'ok');
  const t = await svc(tecnico, leer);
  ok(visita && t.ajenas + t.propia === g.ajenas + g.propia && t.campos === 'cuenta.estado, cuenta.rol, nombre, vinculo' && t.cola === 0,
     `al Técnico de visita, la casa entera con el rol y el estado de cada cual, sin lo que declara la cola (${t.ajenas}: ${t.campos})`);
  await page.close(); await gestora.close(); await tecnico.close();
}

await seccion('Ni por el censo del servicio, que es de la Dirección', enLaSala(), async (page) => {
  // `censoDelServicio` recorre todas las casas para que el Propietario nombre
  // roles. A una cuenta de casa solo le da los Técnicos, a quienes escribe.
  const d = await svc(page, (s) => {
    const resumen = (filas) => ({ filas: filas.length, roles: [...new Set(filas.map(f => f.cuenta.rol))],
                                  casas: new Set(filas.map(f => f.organizacion)).size, sinCasa: filas.every(f => !f.casa && !f.organizacion),
                                  cuenta: [...new Set(filas.flatMap(f => Object.keys(f.cuenta)))].sort().join(', ') });
    const deCasa = resumen(s.censoDelServicio());
    const [rol, yo] = [s.miRol(), s.miNombre()];
    s._sesion.update(z => ({ ...z, puesto: 'Propietario' }));
    const entero = resumen(s.censoDelServicio());
    s._sesion.update(z => ({ ...z, puesto: rol, nombre: yo }));
    return { deCasa, entero };
  });
  ok(d.deCasa.filas > 0 && d.deCasa.roles.join() === 'Técnico' && d.deCasa.sinCasa,
     `a una cuenta de casa le llegan solo los Técnicos, sin decir en qué casa tienen su cuenta: ${d.deCasa.filas}`);
  // Como los enseñan el directorio y Permisos: sin quién los cotejó, cuándo, ni
  // sus intentos con el código. Tampoco a la Dirección, que nombra con el rol y
  // el estado; la cuenta entera la lee quien la coteja, en su casa.
  ok(d.deCasa.cuenta === 'estado, rol' && d.entero.cuenta === 'estado, rol',
     `  y de su cuenta, solo el rol y el estado, también a la Dirección («${d.deCasa.cuenta}»; «${d.entero.cuenta}»)`);
  ok(d.entero.casas > 1 && d.entero.filas > d.deCasa.filas,
     `y a la Dirección, el censo entero: ${d.entero.filas} cuentas de ${d.entero.casas} casas`);
});

// Sin entrar no se está en ninguna casa, y la Dirección, que gobierna el
// servicio y no una casa, y el Técnico sin visita, tampoco. A ninguno se le
// sirve un censo, unos vínculos, un registro o unos comicios, tampoco pidiendo
// un comicio por su identificador; ni, concluido, su lista y su libro, que
// llevan el nombre de quien firma y de quien vota, ni sus documentos, que llevan
// su número en el censo: son de la casa.
await seccion('Ni sin sesión, ni a la Dirección, ni al Técnico sin visita, casa alguna ni los resultados con nombre', nuevaSesion(), async (page) => {
  const FUERA = ['sin sesión', 'Dirección', 'Técnico sin visita'], DENTRO = ['Gestora', 'Técnico de visita'];
  const lee = (s) => ({ casa: s.nombreDeLaCasa(), comicio: s.nombreDelComicio(), publicados: s.resultadosPublicos(),
    deLaCasa: { censo: s.censoDeLaCasa().length + s.censoDelComicio('1').length,
      publicado: s.participantes().length + s.sellado('participantes').csv.length,
      vinculos: s.vinculosDeLaCasa().length + s.vinculosConocidos().length + s.vinculosEnLaCola().length,
      registro: s.registro().length, comicios: s.comiciosDeLaCasa().length },
    resultados: { lista: s.contribuciones().length, libro: s.libroComparaciones().filas,
      clasificacion: s.clasificacion().length + s.referentes().length,
      documentos: s.sellado('contribuciones').csv.length + s.sellado('comparaciones').csv.length } });
  const votando = await enCadaSesion(page, [...FUERA, ...DENTRO], lee);
  await svc(page, (s) => { s.viajarDias(3); });
  const concluida = await enCadaSesion(page, [...FUERA, ...DENTRO], lee);
  const nada = (cifras) => Object.values(cifras).every((n) => n === 0), todo = (cifras) => Object.values(cifras).every((n) => n > 0);
  const cuales = (campo) => (q) => `${q} ${JSON.stringify(concluida[q][campo])}`;
  const deFuera = [votando, concluida].flatMap((m) => FUERA.map((q) => m[q]));
  ok(deFuera.every((f) => f.casa === '' && nada(f.deLaCasa)),
     `sin sesión, desde la Dirección y al Técnico sin visita, de ninguna casa: ni el censo, ni el publicado ni su documento, ni los vínculos, ni el registro, ni los comicios (${FUERA.map(cuales('deLaCasa')).join('; ')})`);
  ok(deFuera.every((f) => f.comicio === '' && !f.publicados && nada(f.resultados)),
     `ni, concluida la asamblea, la lista, el libro, la clasificación ni sus documentos: no están en ningún comicio (${FUERA.map(cuales('resultados')).join('; ')})`);
  ok(votando.Gestora.casa !== '' && todo(votando.Gestora.deLaCasa),
     `y a la Gestora, de ${votando.Gestora.casa}, todo (${JSON.stringify(votando.Gestora.deLaCasa)})`);
  ok(DENTRO.every((q) => concluida[q].comicio === 'Asamblea general' && concluida[q].publicados),
     `con los resultados de la Asamblea general publicados (${DENTRO.map((q) => `${q}: ${concluida[q].publicados}`).join(', ')})`);
  ok(DENTRO.every((q) => todo(concluida[q].resultados)),
     `la casa los lee, y el Técnico que la visita (${DENTRO.map(cuales('resultados')).join('; ')})`);
});

// La clave de alta no es secreta: basta para abrir una cuenta a nombre de
// cualquiera, y la casa no cuenta como suya la que nadie ha cotejado
// (`esMiembro`). Esa cuenta, pendiente o declinada, no lee los nombres de la
// casa: ni el censo, ni el registro, ni sus vínculos y comicios, ni los
// resultados con el voto de cada cual, ni la cuenta de nadie. Se le sirve lo
// suyo para completar el alta: su fila, a quién acudir y el calendario. Y,
// como a todos, el aviso de una visita de soporte mientras dura, con el Técnico
// y su motivo. Transparencia ni se le ofrece ni se le abre. La misma persona,
// cotejada, lo lee todo.
await seccion('Ni a la cuenta sin cotejar, que abre cualquiera con la clave, los nombres de la casa', nuevaSesion(), async (page) => {
  const filas = await svc(page, (s) => {
    const yo = 'Juan Bonito Bueno';
    // Alguien sin cargo y con el alta aún en la cola: quien lee la casa ve su
    // estado; quien no, la cuenta de quien no tiene ficha, igual para todos. A
    // la Gestora, que coteja, se le sirven su rol y su estado también al alta
    // sin cotejar, que acude a ella (`estadoDeLaCuenta`).
    const casa = s.casaDelComicio('1');
    const cuentas = Object.entries(s.cuentasDe(casa));
    const gestora = cuentas.find(([n, e]) => n !== yo && e.rol === 'Gestor')?.[0];
    const ajena = cuentas.find(([n, e]) => n !== yo && e.rol === 'Participante' && e.estado !== 'VERIFICADA')?.[0];
    const lee = (sesion) => ({
      sesion, entra: s.miNombre() === yo && s.haySesion(),
      nombres: {
        censo: s.participantes().length + s.sellado('participantes').csv.length + s.censoDelComicio(s.comicioActivo()).length,
        directorio: s.participantesDeLaCasa().length,
        registro: s.registro().length,
        vinculos: s.vinculosDeLaCasa().length,
        comicios: s.comiciosDeLaCasa().length + s.comicioConEseNombre('Asamblea general').length,
        resultados: s.contribuciones().length + s.libroComparaciones().filas + s.clasificacion().length
          + s.sellado('contribuciones').csv.length + s.sellado('comparaciones').csv.length,
        cuentas: s.estadoDeLaCuenta(ajena).estado !== 'VERIFICADA' ? 1 : 0
      },
      suyo: { fila: s.censoDeLaCasa().some(u => u.nombre === yo), acude: s.quienMeCoteja(),
              coteja: s.estadoDeLaCuenta(gestora).rol, calendario: s.calendario().limites.length, lee: s.leeLaCasa(), visita: s.soporteEnCurso() }
    });
    // Con los resultados de la Asamblea general publicados.
    s.viajarDias(3);
    const como = (sesion, estado) => {
      s.cerrarSesion();
      s.enMiembro(casa, yo, m => ({ ...m, rol: 'Participante', alta: estado }));
      // Con un Técnico de visita en la casa: cerrar la sesión termina la de
      // antes.
      s.enCasa(casa, c => ({ ...c, visita: { tecnico: 'Miguel Serrano', desde: Date.now(), motivo: 'Relevar a Marcos Belda, que no contesta' } }));
      return s.crearCuenta('', '1') === 'ok' ? lee(sesion) : { sesion, entra: false };
    };
    const filas = [
      como('cotejada', { estado: 'VERIFICADA', cotejadaPor: gestora, activada: Date.UTC(2026, 0, 1, 10) }),
      como('pendiente', { estado: 'PENDIENTE' }),
      como('declinada', { estado: 'RECHAZADA', declinadaPor: gestora, declinada: Date.UTC(2026, 0, 1, 10), motivo: 'No consta en el padrón' })
    ];
    return filas;
  });
  const [cotejada, ...sinCotejar] = filas;
  ok(filas.every((f) => f.entra) && Object.values(cotejada.nombres).every((n) => n > 0) && cotejada.suyo.lee,
     `cotejada, la cuenta de la casa lo lee todo: ${JSON.stringify(cotejada.nombres)}`);
  ok(sinCotejar.every((f) => Object.values(f.nombres).every((n) => n === 0) && !f.suyo.lee),
     `y pendiente o declinada, ni el censo, ni el registro, ni vínculos, comicios, resultados ni la cuenta de nadie: `
     + sinCotejar.map((f) => `${f.sesion} ${JSON.stringify(f.nombres)}`).join('; '));
  ok(sinCotejar.every((f) => f.suyo.fila && /^(un Gestor|el Anfitrión)$/.test(alguienQueCoteja(f.suyo.acude)) && f.suyo.coteja === 'Gestor'
       && f.suyo.calendario === 5),
     `pero sí lo suyo para completar el alta: su fila, a quién acudir (${sinCotejar.map((f) => alguienQueCoteja(f.suyo.acude)).join(', ')}),`
     + ` el rol de quien coteja (${sinCotejar.map((f) => f.suyo.coteja).join(', ')}) y el calendario`);
  const visita = (f) => `${f.suyo.visita?.tecnico}: «${f.suyo.visita?.motivo}»`;
  ok(sinCotejar.every((f) => f.suyo.visita && visita(f) === visita(cotejada)),
     `y, como a la cotejada, el aviso de la visita de soporte en curso, con el Técnico y su motivo (${sinCotejar.map(visita).join('; ')})`);

  // Y en pantalla: el menú no le ofrece Transparencia, y la dirección lo lleva
  // a su Inicio con el motivo.
  await page.goto(URL + '/#/auditoria'); await quieto(page);
  const pantalla = await page.evaluate(() => ({
    ruta: location.hash,
    menu: [...document.querySelectorAll('nav a, nav button')].some((e) => /Transparencia/.test(e.textContent ?? '')),
    aviso: document.body.innerText.replace(/\s+/g, ' ')
  }));
  ok(!/auditoria/.test(pantalla.ruta) && !pantalla.menu && /Transparencia es de quienes son de la casa/.test(pantalla.aviso),
     `y la declinada no ve Transparencia en el menú, y al pedirla vuelve a su Inicio con el motivo (${pantalla.ruta})`);

  // Ni se la ofrecen las pantallas, declinada ni pendiente: ningún enlace lleva
  // a Transparencia, ni los documentos públicos y «Tus votos» del Inicio, ni
  // el derecho al olvido del perfil, ni la salida de las salas cerradas, de la
  // ayuda o de la metodología. Si alguno llevara, la devolvería a su Inicio con
  // ese aviso. Los documentos se pintan sin enlace, con el porqué debajo, y
  // «Tus votos» lleva a su sala.
  for (const sesion of ['declinada', 'pendiente']) {
    const estado = await svcCon(page, (s, pendiente) => {
      if (pendiente) {
        const yo = s.miNombre(), casa = s.casaActiva();
        s.cerrarSesion();
        s.enMiembro(casa, yo, m => ({ ...m, rol: 'Participante', alta: { estado: 'PENDIENTE' } }));
        s.crearCuenta('', '1');
      }
      return { fase: s.fase(), publicados: s.resultadosPublicos(), lee: s.leeLaCasa(), sala: s.salaDeLaFase() };
    }, sesion === 'pendiente');
    ok(estado.fase === 'Clasificación' && estado.publicados && !estado.lee && estado.sala === null,
       `${sesion}, con los resultados publicados, no lee la casa, y ninguna sala de la fase la lleva a los Referentes (${JSON.stringify(estado)})`);
    const enlaces = {}, textos = {};
    for (const ruta of ['/#/panel', '/#/mi-perfil', '/#/votar', '/#/publicar', '/#/ayuda', '/#/metodologia']) {
      await page.goto(URL + ruta); await quieto(page);
      textos[ruta] = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
      const lista = await page.locator('a[href*="auditoria"]').evaluateAll((as) => as.map((a) => a.textContent.replace(/\s+/g, ' ').trim()));
      if (lista.length) enlaces[ruta] = lista;
    }
    ok(!Object.keys(enlaces).length, `  y ninguna pantalla le enlaza Transparencia${Object.keys(enlaces).length ? `: ${JSON.stringify(enlaces)}` : ''}`);
    const porQue = ['/#/votar', '/#/publicar'].map((r) => textos[r].match(/Transparencia es de[^.]*\./)?.[0] ?? '—');
    ok(!/Puedes leer las de los demás/.test(textos['/#/panel']) && porQue.every((p) => /se te abre cuando cotejen tu identidad/.test(p)),
       `  ni su Inicio la manda a leer las contribuciones, y las dos salas dicen por qué no se le abre: «${porQue.join('», «')}»`);
    await page.goto(URL + '/#/panel'); await quieto(page);
    const inicio = await page.evaluate(() => ({
      filas: document.querySelectorAll('[data-documentos] .fila-documento').length,
      porque: document.querySelector('[data-sin-transparencia]')?.textContent.trim() ?? '',
      votos: [...document.querySelectorAll('a')].find((a) => a.textContent.trim() === 'Tus votos')?.getAttribute('href') ?? null
    }));
    ok(inicio.filas === 5 && /se te abre cuando cotejen tu identidad/.test(inicio.porque) && /#\/votar$/.test(inicio.votos ?? ''),
       `  en su Inicio, los cinco documentos sin enlace, con el porqué («${inicio.porque}»), y «Tus votos», a su sala (${inicio.votos})`);
  }
});

await seccion('Ni a quién se acude para el cotejo, que dice quién activó su cuenta', nuevaSesion(), async (page) => {
  // A quien lee la casa se le dice a quién acude él, y a quién la casa: a un
  // Gestor que ya coteje (`quienMeCoteja`, `quienCoteja`). A los demás, que no
  // están en ella y preguntan por su identificador (`quienCotejaEn`), lo que se
  // dice de la casa, que tiene Gestores, aunque ninguno haya activado aún su
  // cuenta: el estado de una cuenta es de la casa.
  await svc(page, (s) => s.enCasa('1', _c => ({ ..._c, miembros: _c.miembros
    .map(m => m.rol === 'Gestor' ? { ...m, alta: { ...m.alta, estado: 'CODIGO_EMITIDO' } } : m) })));
  const leidas = await enCadaSesion(page, ['Gestora', 'sin sesión', 'Dirección'],
    (s) => ({ acude: s.quienMeCoteja(), casa: s.quienCoteja(), enElAteneo: s.quienCotejaEn('1') }));
  // Como lo dicen las pantallas (`alguienQueCoteja`).
  const dicho = Object.entries(leidas).map(([sesion, quien]) =>
    [sesion, Object.fromEntries(Object.entries(quien).map(([k, q]) => [k, alguienQueCoteja(q)]))]);
  const { Gestora: gestora, ...fuera } = Object.fromEntries(dicho);
  ok(gestora.acude === 'el Anfitrión' && gestora.casa === 'el Anfitrión',
     `la Gestora, sin otro Gestor con la cuenta activada, acude al Anfitrión, que es quien coteja en la casa (${JSON.stringify(gestora)})`);
  ok(dicho.every(([, f]) => f.enElAteneo === 'un Gestor'),
     `y sin sesión y desde la Dirección, que no leen la casa, de ella se dice lo que a cualquiera: un Gestor (${JSON.stringify(fuera)})`);
});

await seccion('Y los comicios de todas las casas y su parte de guardia, al personal del servicio, sin quién nombra su ámbito ni lo que se factura',
  nuevaSesion(), async (page) => {
  // Los comicios de todas las casas los enseñan Espacios y los Inicios del
  // servicio. Una cuenta de casa lista los de la suya (`comiciosDeLaCasa`), y sin
  // sesión, ninguno. Tampoco el parte de guardia, que da la misma lista con su
  // fase y sus incidencias: si el Anfitrión o los Gestores de cada casa han
  // activado la cuenta. Al personal del servicio no le van las excepciones del
  // ámbito, que nombran a personas, ni la liquidación, que es de la Dirección.
  const t = await svc(page, (s) => {
    // Un comicio con excepciones en el ámbito, que declara la Anfitriona.
    s.entrarConRol('Anfitrión', '1');
    s.convocarComicio('Sondeo de horarios', s.iniciosConvocables('Europe/Madrid', 3)[0]);
    const todos = () => Object.values(s._comicios()), comicio = todos().find(x => x.nombre === 'Sondeo de horarios').id;
    const declara = s.declararAmbito(comicio, { vinculos: ['Biblioteca'], incluidos: ['Pedro Gómez'], excluidos: ['Elena Ríos'] });
    const casa = s.censoDeLaCasaDe('1').map(u => u.nombre).filter(n => n !== 'Identidad olvidada');
    const gestores = casa.filter(n => s.cuentasDe('1')[n]?.rol === 'Gestor');
    s.cerrarSesion();
    return { declara, comicio, casa, gestores, comicios: todos().length, liquidados: todos().filter(x => x.cierre).length,
      excepciones: todos().filter(x => (x.ambito?.incluidos.length ?? 0) + (x.ambito?.excluidos.length ?? 0) > 0).length };
  });
  const CASA = ['Anfitriona', 'sin sesión', 'Participante', 'Gestor de otra casa', 'Anfitriona de Puente Verde'], PERSONAL = ['Técnico sin visita', 'Dirección'];
  const de = await enCadaSesion(page, [...CASA, ...PERSONAL], (s) => {
    const lista = s.comiciosDelServicio();
    // Un marco que deja fuera a todo comicio abierto: ratio y extensión de uno.
    const estrecho = { ...s._marco(), votosMin: 1, votosMax: 1, caracteresMin: 1, caracteresMax: 1 };
    // La lista va sin el ámbito de cada comicio, que el servicio sí guarda.
    return { comicios: lista.length, excepciones: lista.filter(x => x.ambito?.incluidos.length || x.ambito?.excluidos.length).length,
      liquidados: lista.filter(x => 'cierre' in x || 'liquidacion' in x).length, parte: s.diagnosticoDeLosComicios().length,
      reparte: Object.values(s.reparteDelServicio()).reduce((a, n) => a + n, 0), servicio: s.censoDelServicio().length,
      fueraDelMarco: s.comiciosFueraDelMarco(estrecho).length, fase: s.faseDe('4'), barrio: s.participacionDelComicio('4') !== null };
  });
  const soloLaDireccion = (que) => de['Dirección'][que] > 0 && Object.entries(de).every(([q, f]) => q === 'Dirección' || f[que] === 0);
  ok(t.declara === 'ok' && t.liquidados > 0 && t.excepciones > 0,
     `el servicio tiene ${t.comicios} comicios: ${t.liquidados} ya liquidado, y uno con excepciones en su ámbito`);
  ok(CASA.every(q => de[q].comicios === 0 && de[q].parte === 0),
     `a una cuenta de casa y sin sesión, ninguno, ni en el parte de guardia (${CASA.join(', ')})`);
  ok(PERSONAL.every(q => de[q].comicios === t.comicios && de[q].excepciones === 0 && de[q].liquidados === 0),
     `al personal del servicio, todos, sin las excepciones de su ámbito ni su liquidación (${PERSONAL.join(', ')})`);
  ok(PERSONAL.every(q => de[q].parte === t.comicios), '  y el parte de guardia, comicio a comicio');
  ok(soloLaDireccion('reparte'), `el reparto de roles del servicio, solo a la Dirección: ${de['Dirección'].reparte} cuentas`);
  ok(de['sin sesión'].servicio === 0 && de.Participante.servicio > 0,
     'y sin sesión, el censo del servicio no da ni los Técnicos, a quienes escribe una cuenta');

  // Otras dos lecturas dicen cómo van los comicios del servicio: la primera,
  // los abiertos de todas las casas, con su nombre y sus cifras; la segunda, la
  // participación de uno concluido. La primera es de la Dirección, que ajusta
  // el marco; la segunda, de quien lee esa casa o recibe el parte.
  console.log('\n— Ni los comicios que un marco dejaría fuera, ni la participación de una casa ajena —');
  ok(soloLaDireccion('fueraDelMarco'),
     `los comicios que un marco dejaría fuera, solo a la Dirección: ${de['Dirección'].fueraDelMarco}; a los demás, ninguno`);
  const laLeen = [...PERSONAL, 'Anfitriona de Puente Verde'];
  ok(de['Dirección'].fase === 'Clasificación' && Object.keys(de).every(q => laLeen.includes(q) || !de[q].barrio),
     'la participación de «Prioridades del barrio», concluido, no se sirve sin sesión ni a otra casa');
  ok(laLeen.every(q => de[q].barrio), 'y sí a quien recibe el parte de guardia, que la cuenta, y a quien es de la casa');

  // Las lecturas que responden por un nombre o un comicio no listan a nadie, y
  // el barrido de las señales no las ve:
  //   - la cuenta de alguien (`estadoDeLaCuenta`);
  //   - su número (`numeroEnElCenso`);
  //   - el ámbito de un comicio, que puede nombrar a alguien (`ambitoDe`);
  //   - a cuántos concierne uno (`censoConAmbito`);
  //   - quién es el Anfitrión de la casa, y si alguien es su único Gestor;
  //   - si alguien es el único Técnico, o del personal del servicio.
  // Se preguntan por cada persona de una casa, sesión por sesión: lo que se
  // responda de más es un oráculo.
  console.log('\n— Ni por nombre: lo que se pregunta de alguien, a quien se lo enseña una pantalla —');
  const responde = await enCadaSesion(page, ['Anfitriona', 'sin sesión', 'Gestora', 'Participante', 'Técnico sin visita', 'Técnico de visita', 'Dirección'],
    (s, { casa, gestores, comicio }) => {
    const otros = casa.filter(n => n !== s.miNombre());
    const cuentas = otros.map(n => s.estadoDeLaCuenta(n));
    const ambito = s.ambitoDe(comicio);
    return {
      campos: Math.max(...cuentas.map(c => Object.values(c).filter(v => v !== undefined).length)),
      distingue: new Set(cuentas.map(c => JSON.stringify(c))).size > 1,
      numeros: otros.filter(n => s.numeroEnElCenso({ nombre: n }) > 0).length,
      excepciones: ambito.incluidos.length + ambito.excluidos.length,
      cuantos: otros.filter(n => s.censoConAmbito({ vinculos: [], incluidos: [n], excluidos: [] }) > 0).length,
      anfitrion: s.anfitrionDe(s.casaDelComicio(comicio)),
      unicoGestor: s.dejaLaColaSinGestor(s.casaDelComicio(comicio), gestores[0]),
      unicoTecnico: s.esElUnicoTecnico(s.casaDelComicio(comicio), 'Miguel Serrano'),
      delPersonal: s.fundaElPersonal('Miguel Serrano'),
    };
  }, t);
  ok(t.casa.length > 0 && t.gestores.length === 1,
     `se pregunta por las ${t.casa.length} personas de la casa, con su Gestor, en ${Object.keys(responde).length} sesiones`);
  const fuera = ['sin sesión', 'Técnico sin visita', 'Dirección'];
  ok(fuera.every(q => responde[q].campos === 2 && !responde[q].distingue && responde[q].numeros === 0
       && responde[q].excepciones === 0 && responde[q].cuantos === 0),
     `a quien no lee la casa (${fuera.join(', ')}), de nadie: la cuenta es la de cualquier nombre, y ni su número, ni el ámbito que lo nombra, ni a cuántos concierne`);
  const aQuien = (que) => Object.keys(responde).filter(q => responde[q][que]).join(', ');
  ok(aQuien('unicoGestor') === 'Anfitriona, Gestora, Participante, Técnico de visita, Dirección' && aQuien('unicoTecnico') === aQuien('unicoGestor'),
     `  ni si alguien es su único Gestor, o el único Técnico, que diría en qué casa tiene su cuenta: solo a quien la lee y a la Dirección, que nombra en todas (${aQuien('unicoGestor')}; ${aQuien('unicoTecnico')})`);
  ok(aQuien('delPersonal') === 'Técnico sin visita, Técnico de visita, Dirección',
     `  ni si alguien es del personal del servicio: solo al personal (${aQuien('delPersonal')})`);
  const { anfitrion } = responde['Dirección'];
  ok(responde['sin sesión'].anfitrion === null && responde['Técnico sin visita'].anfitrion === anfitrion && anfitrion,
     `  y quién es su Anfitrión, sin sesión, a nadie; al personal del servicio, cuya lista de casas lo nombra, sí (${anfitrion})`);
  const leen = ['Participante', 'Técnico de visita'];
  ok(leen.every(q => responde[q].campos === 2 && responde[q].distingue && responde[q].numeros > 0 && responde[q].excepciones === 2
       && responde[q].anfitrion),
     `a quien la lee sin cotejar en ella (${leen.join(', ')}), de cada cual el rol y el estado, su número del censo publicado y el ámbito, que su registro firma`);
  const { Gestora: gestora, Anfitriona: anfitriona } = responde;
  ok(gestora.campos > 2, `a la Gestora, que coteja, las cuentas enteras, de hasta ${gestora.campos} datos`);
  ok([...leen, 'Gestora'].every(q => responde[q].cuantos === 0), '  y a ninguno de los tres, a cuántos concierne un ámbito');
  ok(anfitriona.cuantos > 0 && anfitriona.campos > 2 && anfitriona.excepciones === 2,
     `solo a la Anfitriona, que lo declara: ${anfitriona.cuantos} cuentas, una a una`);
});

await seccion('Ni la correspondencia, que incluye el canal de denuncia', enLaSala(), async (page) => {
  // `mensajesDelServicio()` da a la Dirección lo que envía o recibe, de
  // todas las casas: es el canal para denunciar sin depender de los cargos de
  // la casa. Lo que se dicen dentro de una casa no es suyo.
  const d = await svc(page, (s) => {
    const ajeno = Object.values(s._comicios()).find(x => x.casa !== s.casaActiva());
    s.enCasa(ajeno.casa, _c => ({ ..._c, correo: [
      { id: 'x1', de: { miembro: 'Nuria Cano' }, para: { personal: 'Dirección de Zovilop' }, grupo: 'propietario',
        cuerpo: 'Denuncia interna sobre un cargo de mi casa', enviado: 1 },
      { id: 'x2', de: { miembro: 'Nuria Cano' }, para: { miembro: 'Rosa Iglesias' }, grupo: 'participantes',
        cuerpo: 'Lo que hablamos ayer, en confianza', enviado: 2 },
    ] }));
    const comoParticipante = s.mensajesDelServicio().length, suya = s._sesion();
    s._sesion.set({ nombre: 'Dirección de Zovilop', puesto: 'Propietario', comicio: null });
    const comoDireccion = s.mensajesDelServicio();
    s._sesion.set(suya);
    return {
      casaAjena: s.casa(ajeno.casa).nombre, comoParticipante,
      denuncia: comoDireccion.find(m => /Denuncia interna/.test(m.cuerpo))?.organizacion,
      privado: comoDireccion.some(m => /en confianza/.test(m.cuerpo)),
    };
  });
  ok(d.comoParticipante === 0, `un Participante no ve un solo mensaje de ${d.casaAjena}`);
  ok(d.denuncia === d.casaAjena, `y la Dirección recibe la denuncia, con su casa: ${d.denuncia}`);
  ok(!d.privado, 'pero no lo que se escriben dos personas de esa casa');
});

console.log('\n— Ninguna lectura pública del servicio da códigos, votos o lista sin publicar, ni correo ajeno, ni otras casas —');
{
  // Barrido de las lecturas públicas del servicio, rol por rol y en plena
  // Votación: lo que ninguna pantalla enseña tampoco se sirve a la consola.
  // Quien coteja ve los códigos de su casa: con ellos los entrega en mano. Y
  // de las demás casas, nada: ni su clave de alta ni, a quien no es del
  // personal del servicio, su nombre.
  for (const [rol, fase, codigos] of [
    ['Participante', 'Votación', true], ['Gestor', 'Votación', false], ['Anfitrión', 'Votación', false],
    ['Técnico', null, true], ['Propietario', null, true],
  ]) {
    const page = await ir(rol, fase);
    const d = await conLasLecturas(page, (s, lecturas, conCodigos) => {
      const yo = s.miNombre();
      const buzon = s.miRol() === 'Propietario' ? 'Dirección de Zovilop' : yo;
      // El comicio que vota: el de la sesión o, para el personal del servicio,
      // que no está en ninguno, la asamblea del Ateneo.
      const comicio = s.comicioActivo() || '1', casa = s.casaDelComicio(comicio);
      // Un código emitido a otra persona de esa casa, por si la siembra solo
      // tuviera el de quien mira. Del censo de dentro, que el servicio no sirve
      // entero a todos.
      const otras = s.censoDeLaCasaDe(casa).map(u => u.nombre).filter(n => n !== yo);
      s.enMiembro(casa, otras.find(n => s.cuentasDe(casa)[n]?.estado === 'PENDIENTE') ?? otras[0],
        m => ({ ...m, alta: { estado: 'CODIGO_EMITIDO', codigo: '707070', emitidoPor: 'Prueba', emitido: Date.UTC(2026, 0, 1, 10) } }));
      // Los códigos en bruto de todas las casas, salvo el de quien mira.
      const codigos = new Set(Object.values(s._casas()).flatMap(o => Object.entries(s.cuentasDe(o.id)))
        .filter(([quien, e]) => quien !== yo && e.codigo).map(([, e]) => e.codigo));
      // Las demás casas: su clave, a nadie; su nombre, solo al personal del
      // servicio, que las despliega, las visita y las factura.
      const delServicio = ['Técnico', 'Propietario'].includes(s.miRol());
      const ajenas = Object.values(s._casas()).filter(o => o.id !== s.casaActiva());
      const clavesAjenas = ajenas.map(o => o.claveDeAlta);
      const nombresAjenos = delServicio ? [] : ajenas.map(o => o.nombre);
      // La semilla del sorteo del comicio que vota: con ella, cada extracción
      // se sabría de antemano.
      const semilla = s.comicio(comicio).semilla;
      const fugas = [];
      const vistos = new Set();
      const mira = (v, donde) => {
        if (typeof v === 'string') {
          if (conCodigos && codigos.has(v)) fugas.push(`${donde}: un código personal`);
          if (clavesAjenas.some(c => v.includes(c))) fugas.push(`${donde}: la clave de alta de otra casa`);
          const casa = nombresAjenos.find(n => v.includes(n));
          if (casa) fugas.push(`${donde}: el nombre de otra casa («${casa}»)`);
          if (/(^|\n)[^#\n]*,"Gana \d/.test(v)) fugas.push(`${donde}: un documento con votos`);
          if (/^"ID","Contribución","Firma"/.test(v)) fugas.push(`${donde}: el documento de Contribuciones`);
          if (v.includes(semilla)) fugas.push(`${donde}: la semilla del sorteo`);
          return;
        }
        if (v === null || typeof v !== 'object' || vistos.has(v)) return;
        vistos.add(v);
        if (typeof v.votante === 'string' && v.tipo === 'voto' && v.votante !== yo) fugas.push(`${donde}: un voto ajeno`);
        if (typeof v.de === 'string' && typeof v.para === 'string' && 'cuerpo' in v
          && ![v.de, v.para].some(x => x === yo || x === buzon)) fugas.push(`${donde}: correo de ${v.de} a ${v.para}`);
        for (const k of ['aFavor', 'enContra', 'vistas']) {
          if (typeof v[k] === 'number' && v[k] > 0) fugas.push(`${donde}.${k}: el recuento sin publicar`);
        }
        if (typeof v.texto === 'string' && 'aFavor' in v && !v.propia) fugas.push(`${donde}: una contribución ajena de la lista sin publicar`);
        if (typeof v.nombre === 'string' && ('votosDados' in v || 'firmo' in v)) fugas.push(`${donde}: la actividad del censo`);
        const hijos = v instanceof Map || v instanceof Set ? [...v.entries()] : Object.entries(v);
        for (const [k, h] of hijos) mira(h, `${donde}.${k}`);
      };
      // Control positivo: lo que el detector busca, puesto a mano, lo encuentra.
      mira({ codigo: [...codigos][0], fila: { votante: 'Otra persona', tipo: 'voto', gana: '3' },
             carta: { de: 'Una', para: 'Otra', cuerpo: '…' }, recuento: { aFavor: 2 }, csv: '"7","01/01/2026","12:00:00","Gana 3","4"',
             ajena: { texto: 'x', aFavor: 0, propia: false }, censada: { nombre: 'Otra', votosDados: 0 },
             contribuciones: '"ID","Contribución","Firma"\n"1","x","2"', sorteo: `semilla del sorteo: ${semilla}`,
             clave: `Clave: ${clavesAjenas[0]}`, ...(nombresAjenos.length ? { casa: `Saludos de «${nombresAjenos[0]}»` } : {}) }, 'control');
      const control = fugas.splice(0).length;
      const esperadas = (conCodigos ? 9 : 8) + 1 + (nombresAjenos.length ? 1 : 0);
      // Y lo que se pide por su identificador: la clave de una casa ajena que no
      // admite altas, y, a quien no es del personal, su nombre, cuánta gente
      // hay en sus censos y el puesto de cada cual. Si un nombre ya es de otra
      // casa, solo se le dice al Anfitrión, que renombra la suya.
      const sinAltas = ajenas.filter(o => !Object.values(s._comicios()).some(c => c.casa === o.id && s.faseDe(c.id) === 'Registro'));
      const porSuId = [
        ...sinAltas.filter(o => s.claveDeCasa(o.id) !== '').map(o => `claveDeCasa('${o.id}')`),
        ...(delServicio ? [] : [
          ...ajenas.filter(o => s.nombreDeCasa(o.id) !== '').map(o => `nombreDeCasa('${o.id}')`),
          ...Object.values(s._comicios()).filter(c => c.casa !== s.casaActiva() && s.filasDelCenso(c.id)).map(c => `filasDelCenso('${c.id}')`),
          ...ajenas.filter(o => new Set(Object.keys(s.cuentasDe(o.id)).map(n => s.canalAlEnviar(n, '', o.id))).size > 1).map(o => `canalAlEnviar(…, '${o.id}')`),
          ...ajenas.filter(o => s.miRol() !== 'Anfitrión' && s.casaConEseNombre(o.nombre)).map(o => `casaConEseNombre('${o.nombre}')`)
        ])
      ];
      let leidas = 0;
      for (const [nombre, valor] of lecturas((nombre, e) => fugas.push(`${nombre} falla: ${e.message}`))) {
        leidas++;
        mira(valor, nombre);
      }
      return { leidas, control, esperadas, codigos: codigos.size, votos: s.comicio(comicio).libro.filter(l => l.tipo === 'voto').length,
        fase: s.faseDe(comicio), fugas: [...new Set(fugas)], ajenas: ajenas.length, sinAltas: sinAltas.length, porSuId };
    }, codigos);
    ok(d.leidas > 50 && d.votos > 0 && d.fase === 'Votación' && (!codigos || d.codigos > 0),
       `${rol}: ${d.leidas} lecturas públicas, con ${d.votos} votos en el libro y códigos ajenos por callar: ${d.codigos}`);
    ok(d.control === d.esperadas,
       `  el detector encuentra las ${d.control} fugas puestas a mano: ${codigos ? 'código, ' : ''}voto, carta, recuento, libro, contribución ajena, actividad del censo, documento de Contribuciones, semilla del sorteo y clave de otra casa${d.esperadas > (codigos ? 10 : 9) ? ', y su nombre' : ''}`);
    ok(d.fugas.length === 0, d.fugas.length ? `  y se escapan:\n     · ${d.fugas.slice(0, 12).join('\n     · ')}`
      : '  y ninguna da un código, un voto ajeno, un recuento, la lista o la actividad del censo, la semilla del sorteo, un mensaje que no sea suyo ni lo de otra casa');
    ok(d.ajenas >= 3 && d.sinAltas >= 1 && d.porSuId.length === 0,
       `  y pedida por su identificador, la clave de las ${d.sinAltas} casas ajenas que no admiten altas sale vacía${rol === 'Técnico' || rol === 'Propietario' ? '' : ', y no se dan el nombre de las ' + d.ajenas + ', la gente de sus censos ni el puesto de nadie'}`
       + (d.porSuId.length ? `; no: ${d.porSuId.join(', ')}` : ''));
    // Ni la cuenta del servicio, que lleva, comicio a comicio y de todas las
    // casas, las contribuciones de los que están en Publicación y los votos de
    // los que están en Votación: recuentos que el barrido no reconoce, porque no
    // son de un duelo. La Dirección la lee entera, para facturar.
    const cuenta = await svc(page, (s) => {
      const e = s.estadoServicio();
      return { lineas: e.detalle.length, cifras: e.comicios + e.publicaciones + e.votos + e.personas + e.liquidado + e.enCurso,
        enCurso: e.detalle.filter(l => !l.liquidado && l.publicaciones > 0).length };
    });
    if (rol === 'Propietario') ok(cuenta.lineas > 0 && cuenta.enCurso > 0,
       `  y la cuenta del servicio, entera: ${cuenta.lineas} comicios, ${cuenta.enCurso} en curso con contribuciones`);
    else ok(cuenta.lineas === 0 && cuenta.cifras === 0, '  y la cuenta del servicio, que es de la Dirección, vacía, sin línea ni cifra');
    await page.close();
  }
}

console.log('\n— Y lo sellado no mueve ninguna lectura pública —');
{
  // El barrido de arriba busca formas (un voto, un recuento, un documento), y
  // una cifra o una huella derivadas de lo sellado no tienen ninguna: el par de
  // cada duelo, la cuenta de extracciones o los duelos sin votar pasarían. Este
  // no busca nada: lee todas las señales públicas y los métodos que leen lo de
  // un comicio, con los argumentos que admiten, deja que otra persona actúe en
  // lo sellado y exige que no cambie ninguna, salvo lo que se publica a
  // propósito:
  //
  //   · en la Votación, que otra persona pida un duelo no mueve nada; que lo
  //     vote, solo el total de votos que enseña la sala (`bloqueSorteo`, y el
  //     bloque del último sorteo, que sin resultados es ese) y, a la Dirección,
  //     la cuenta que factura (`estadoServicio`);
  //   · en la Publicación, que otra persona edite la suya no mueve nada; que la
  //     retire, solo lo que cuenta el Anfitrión, que ajusta con ello la ratio.
  //
  // Las dos lecturas y el acto van en una sola llamada, con el reloj quieto en
  // la hora del último latido: el acto late a esa misma hora, entre ellas no
  // late nada, y lo que cambia lo ha cambiado el acto. Un acto que no hace nada
  // no cambia ninguna: es el control de que el reloj no se cuela.
  //
  // Los argumentos de los métodos que leen se fijan antes del acto, que podría
  // cambiarlos: los números públicos de la lista (y un par más, los que el
  // acto estrena), los nombres de los censos y los comicios del servicio.
  const ARGUMENTOS = function (s) {
    const numeradas = s._contribucionesNumeradas();
    return {
      comicios: Object.keys(s._comicios()),
      numeros: Array.from({ length: numeradas.length + 2 }, (_, k) => String(k + 1)),
      nombres: [...new Set(Object.values(s._casas()).flatMap(c => s.censoDeLaCasaDe(c.id).map(u => u.nombre)))]
    };
  };
  const BARRIDO = function (s, lecturas, { comicios, numeros, nombres }) {
    const enTexto = (v) => JSON.stringify(v, (k, x) => x instanceof Map ? { Map: [...x] } : x instanceof Set ? { Set: [...x] } : x);
    const lee = (leer) => { try { return enTexto(leer()); } catch (e) { return 'lanza: ' + e.message; } };
    const valores = {};
    for (const [nombre, valor] of lecturas((nombre, e) => { valores[nombre] = 'lanza: ' + e.message; })) valores[nombre] = lee(() => valor);
    const metodos = {
      propuestoEl: () => numeros.flatMap(a => numeros.map(b => s.propuestoEl(a, b))),
      firmasDelDuelo: () => numeros.flatMap(a => numeros.map(b => s.firmasDelDuelo(a, b))),
      numeroEnElCenso: () => nombres.map(n => s.numeroEnElCenso({ nombre: n })),
      estadoDeLaCuenta: () => nombres.map(n => s.estadoDeLaCuenta(n)),
      censoDelComicio: () => comicios.map(c => s.censoDelComicio(c)),
      filasDelCenso: () => comicios.map(c => s.filasDelCenso(c)),
      ambitoDe: () => comicios.map(c => s.ambitoDe(c)),
      faseDe: () => comicios.map(c => s.faseDe(c)),
      participacionDelComicio: () => comicios.map(c => s.participacionDelComicio(c)),
      sellado: () => ['participantes', 'contribuciones', 'comparaciones', 'referentes', 'administracion'].map(d => s.sellado(d))
    };
    for (const [nombre, leer] of Object.entries(metodos)) valores[nombre + '()'] = lee(leer);
    return valores;
  };
  // Lee, deja que `quien` haga `acto` y vuelve a leer, con la sesión de quien
  // mira restituida; da lo que cambió. El voto llega con su duelo servido y
  // atrasado: saltarse la espera adelanta el reloj del comicio (`ATRASAR_DUELO`,
  // en `comun.mjs`), y entre las dos lecturas movería lo que queda de la fase.
  const PREPARAR = { voto: (s, atrasar) => { s.proponerComparacion(); atrasar(s); } };
  const ACTOS = {
    nada: () => true,
    duelo: (s) => !!s.proponerComparacion(),
    voto: (s) => { const par = s.proponerComparacion(); return !!par && s.votar(par[0].id, par[1].id) === 'ok'; },
    edicion: (s, atrasar, atrasarSala) => { atrasarSala(s); return s.publicar('Lo reescribo: ensayemos también los jueves.', s.miNombre()) === 'ok'; },
    retirada: (s) => s.retirar() === 'ok'
  };
  const tras = (page, quien, comicio, acto) => conLasLecturas(page, `(s, lecturas, [quien, comicio], atrasar, atrasarSala) => {
    const argumentos = (${ARGUMENTOS})(s), barrer = () => (${BARRIDO})(s, lecturas, argumentos);
    const como = (hacer) => {
      const previa = s._sesion();
      if (quien) s._sesion.set({ nombre: quien, puesto: 'Participante', comicio, modoParticipacion: false });
      try { return hacer(s, atrasar, atrasarSala); } finally { s._sesion.set(previa); }
    };
    const real = Date.now, t = s._latido();
    Date.now = () => t;
    try {
      como(${PREPARAR[acto] ?? '() => {}'});
      const antes = barrer();
      const hecho = como(${ACTOS[acto]});
      const despues = barrer();
      return { hecho, leidas: Object.keys(antes).length, cambian: Object.keys(antes).filter(k => antes[k] !== despues[k]) };
    } finally { Date.now = real; }
  }`, [quien, comicio]);

  // Quien actúa: en la asamblea del Ateneo, un Participante cotejado al que le
  // quedan votos; en el Repertorio de la Coral, otra persona que firmó una
  // contribución.
  //
  // Un Participante, para que la sesión fingida sea la suya: con otro puesto,
  // el servicio le negaría el acto por otra razón.
  const otraPersona = (page, comicio) => svcCon(page, (s, comicio) => {
    const yo = s.miNombre(), casa = s.casaDelComicio(comicio), cuentas = s.cuentasDe(casa);
    const libro = s.comicio(comicio).libro;
    const votos = (n) => libro.filter(l => l.tipo === 'voto' && l.votante === n).length;
    const firmantes = s.comicio(comicio).contribuciones.filter(p => p.estado === 'vigente').map(p => p.firmante);
    const posibles = s.censoDeLaCasaDe(casa).map(u => u.nombre).sort()
      .filter(n => n !== yo && cuentas[n]?.estado === 'VERIFICADA' && cuentas[n]?.rol === 'Participante')
      .filter(n => s.faseDe(comicio) === 'Votación' || firmantes.includes(n));
    // En la Votación, la que menos ha votado: le sobra techo para un duelo más.
    return posibles.sort((a, b) => votos(a) - votos(b))[0] ?? null;
  }, comicio);

  // Quien mira: en la Votación, cada rol de la casa, el Técnico de visita, la
  // Dirección y una cuenta sin cotejar; en la Publicación, los de la casa.
  const VOTANDO = [
    ['Participante', enVotacion],
    ['Gestor', () => ir('Gestor', 'Votación')],
    ['Anfitrión', () => ir('Anfitrión', 'Votación')],
    ['Técnico de visita', async () => {
      const page = await ir('Técnico');
      await svc(page, (s) => s.visitarComicio('1', 'Revisión de soporte') === 'ok');
      return page;
    }],
    ['Dirección', () => ir('Propietario')],
    ['cuenta sin cotejar', async () => {
      const page = await nuevaSesion();
      await svc(page, (s) => {
        s.enMiembro(s.casaDelComicio('1'), 'Juan Bonito Bueno', m => ({ ...m, rol: 'Participante', alta: { estado: 'PENDIENTE' } }));
        return s.crearCuenta('', '1') === 'ok';
      });
      return page;
    }]
  ];
  for (const [quienMira, abrir] of VOTANDO) {
    const page = await abrir();
    const quien = await otraPersona(page, '1');
    const control = await tras(page, quien, '1', 'nada');
    const duelo = await tras(page, quien, '1', 'duelo');
    const voto = await tras(page, quien, '1', 'voto');
    const publicadas = quienMira === 'Dirección' ? ['bloqueSorteo', 'estadoServicio'] : ['bloqueSorteo'];
    const deMas = voto.cambian.filter(k => !publicadas.includes(k));
    ok(!!quien && control.leidas > 60 && control.cambian.length === 0,
       `${quienMira}, en la Votación: ${control.leidas} lecturas, y sin que nadie haga nada no cambia ninguna`);
    ok(duelo.hecho && duelo.cambian.length === 0,
       `  que ${quien} pida un duelo no mueve ninguna${duelo.cambian.length ? `; mueve ${duelo.cambian.join(', ')}` : ''}`);
    ok(voto.hecho && deMas.length === 0 && (quienMira !== 'Participante' || voto.cambian.includes('bloqueSorteo')),
       `  y que lo vote, solo ${voto.cambian.join(' y ') || 'ninguna'}`
       + (deMas.length ? `; de más: ${deMas.join(', ')}` : quienMira === 'Dirección' ? ', la cuenta que factura' : ', lo que la sala enseña'));
    // Control positivo: lo que guardan los comicios, sin condición y puesto a
    // mano como una lectura pública más, se nota en cuanto otra persona pide un
    // duelo.
    if (quienMira === 'Participante') {
      await svc(page, (s) => { s.fugaDePrueba = s._comicios; });
      const fuga = await tras(page, quien, '1', 'duelo');
      await svc(page, (s) => { delete s.fugaDePrueba; });
      ok(fuga.hecho && fuga.cambian.join() === 'fugaDePrueba',
         `  y una lectura sin sello, puesta a mano, se nota: ${fuga.cambian.join(', ') || 'ninguna'}`);
    }
    await page.close();
  }

  for (const rol of ['Participante', 'Gestor', 'Anfitrión']) {
    const page = await ir(rol, 'Publicación');
    const comicio = await svc(page, (s) => s.comicioActivo());
    const quien = await otraPersona(page, comicio);
    const control = await tras(page, quien, comicio, 'nada');
    const edicion = await tras(page, quien, comicio, 'edicion');
    ok(!!quien && control.leidas > 60 && control.cambian.length === 0,
       `${rol}, en la Publicación: ${control.leidas} lecturas, ninguna cambia sola`);
    ok(edicion.hecho && edicion.cambian.length === 0,
       `  y que ${quien} edite la suya no mueve ninguna${edicion.cambian.length ? `; mueve ${edicion.cambian.join(', ')}` : ''}`);
    const retirada = await tras(page, quien, comicio, 'retirada');
    ok(retirada.hecho && (rol === 'Anfitrión' ? retirada.cambian.includes('contribucionesVivas') : retirada.cambian.length === 0),
       `  ni que la retire${rol === 'Anfitrión' ? ', salvo el recuento con que ajusta la ratio' : ''}: ${retirada.cambian.join(', ') || 'ninguna'}`);
    await page.close();
  }
}

// Hasta el desempate, tres sesiones para todo, una por fase: la sala de
// publicación, la de votación y, concluido el comicio, la casa de su Anfitrión.
const publicando = await enLaSalaDeFirma(), votando = await enLaSala(), concluido = await ir('Anfitrión', 'Clasificación');

console.log('\n— Ni por dónde va el sorteo, ni lo que hay tras un número que no es público —');
{
  // La cuenta de extracciones, que no sale nunca, diría por cuál va el flujo de
  // cada votante, que con la semilla da su duelo siguiente.
  const sinSorteo = fuente.replace(/^\s*\/\/.*$/gm, '').replace(/^ {2}#siguienteAzar\([^]*?^ {2}\}$/m, '');
  ok(/^ {2}#siguienteAzar\([^]*?\.extracciones\b/m.test(fuente) && !/\.extracciones\b/.test(sinSorteo),
     'la cuenta de extracciones del sorteo no se sirve: solo la lee el sorteo');
  // Lo que no es un número público no nombra ninguna contribución: devuelto
  // tal cual, el número estable de la otra del duelo abriría su espera, y la
  // respuesta diría en qué orden se firmó.
  const t = await svc(votando, (s) => {
    const par = s.proponerComparacion();
    const n = s._contribucionesNumeradas().length;
    const ajenos = ['0', String(n + 1), '901', 'x', ''];
    return { par: !!par, traducidos: ajenos.map(x => s.idEstableDe(x)).filter(Boolean),
      espera: ajenos.filter(x => s.propuestoEl(x, par[1].id) !== null || s.propuestoEl(par[0].id, x) !== null),
      propia: s.propuestoEl(par[0].id, par[1].id) !== null };
  });
  ok(t.par && t.traducidos.length === 0 && t.espera.length === 0 && t.propia,
     `un número que no es público no se traduce a ninguna, ni abre la espera del duelo, que sí abren los dos servidos${t.espera.length ? ': ' + t.espera.join(', ') : ''}`);
}

console.log('\n— El sorteo no se sirve, y el duelo llega sin firmas —');
{
  // `sacarPar` sortea sin fase, techo ni fila: público, daría a cualquiera la
  // lista sellada y los pesos sin publicar. El duelo lo sirve
  // `proponerComparacion`, sin las firmas (el antifaz es regla de la DEMO), el
  // número estable ni la hora, que dicen en qué orden llegó cada una.
  ok(/^\s+private sacarPar\(/m.test(fuente), 'el sorteo que no escribe es privado del servicio');
  ok(/^\s+private idEstableDe\(/m.test(fuente),
     'y la traducción del número público al estable, que dice en qué orden llegó cada contribución, también');
  const d = await svc(votando, (s, atrasar) => {
    const par = s.proponerComparacion();
    if (!par) return null;
    const firma = (p) => s._contribucionesNumeradas().find(x => x.id === p.id).firmante;
    const antes = s.firmasDelDuelo(par[0].id, par[1].id);
    atrasar(s);
    const despues = s.firmasDelDuelo(par[0].id, par[1].id);
    const voto = s.votar(par[0].id, par[1].id) === 'ok';
    return { servidas: par.map(p => Object.keys(p).sort().join()), reales: par.map(firma), antes, despues, voto,
             tras: s.firmasDelDuelo(par[0].id, par[1].id) };
  });
  ok(d !== null && d.servidas.every(x => x === 'id,texto'),
     `el duelo llega con el número y el texto de cada contribución, y nada más: ni las firmas, ni el número estable, ni la hora (${d?.servidas.join(' · ')})`);
  ok(d?.antes === null, 'y mientras corre la espera, el servicio no las da');
  ok(d?.despues?.join() === d?.reales.join() && d.reales.every(Boolean),
     `cumplida, da las dos a la vez: ${d?.despues?.join(' y ')}`);
  ok(d?.voto === true && d.tras === null, 'y votado, ya no hay duelo abierto del que darlas');
}

console.log('\n— Los números se sirven con lo que numeran —');
{
  // Antes de la Votación los números del censo aún cambian; el número público de
  // una contribución, sin los resultados, no tiene documento que lo cite, y
  // traducido desde el estable diría en qué orden llegó. Cumplido el olvido
  // programado, lo comprueba `caducidad`.
  //
  // Tampoco el de la propia antes de la congelación: es provisional, cambia con
  // cada firma ajena, y quien firmara al final del plazo retocaría su texto
  // hasta que le tocara el que quisiera. Ni su número estable, que dice en qué
  // orden se firmó.
  const p = await svc(publicando, (s, atrasarDuelo, atrasarSala) => {
    atrasarSala(s);
    const firmada = s.publicar('Propongo cerrar la temporada con un concierto abierto al barrio.', s.miNombre()) === 'ok';
    const mia = s.contribuciones().find(x => x.propia);
    return { censo: s.censoPublico(), firmada, propia: mia ? [mia.id, 'estable' in mia] : null,
      dentro: s._contribucionesNumeradas().find(x => x.propia)?.id,
      numero: s.numeroEnElCenso({ nombre: s.miNombre() }), enElCenso: s._censoNumerado().find(f => f.nombre === s.miNombre())?.id ?? 0 };
  });
  ok(!p.censo && p.numero === 0 && p.enElCenso > 0,
     `en la Publicación nadie tiene número del censo servido (${p.numero}), aunque dentro ya lo tenga (${p.enElCenso})`);
  ok(p.firmada && p.propia?.[0] === '' && p.propia[1] === false && Number(p.dentro) > 0,
     `ni la propia, recién firmada, lleva su número (dentro, el ${p.dentro}), ni el estable`);
  // En la Votación mira quien firmó una: la cuenta de la DEMO no firmó ninguna,
  // y de la propia no se vería nada.
  const v = await svc(votando, (s) => {
    const previa = s._sesion();
    s._sesion.set({ ...previa, nombre: s._contribucionesNumeradas().find(x => !x.retirada).firmante });
    const mia = s.contribuciones().find(x => x.propia);
    const d = { numero: s.numeroEnElCenso({ nombre: s.miNombre() }), ajenas: s.contribuciones().filter(x => !x.propia).map(x => x.id),
      propia: mia ? [mia.id, 'estable' in mia] : null };
    s._sesion.set(previa);
    return d;
  });
  ok(v.numero > 0, `en la Votación, con el censo publicado, sí (${v.numero})`);
  ok(v.ajenas.length === 0, `pero no el número público de ninguna ajena, hasta los resultados (${v.ajenas.join(', ') || 'ninguno'})`);
  ok(Number(v.propia?.[0]) > 0 && v.propia[1] === false, `salvo el de la propia, ya congelado (${v.propia?.[0]}), sin el estable`);
}

console.log('\n— Ni la lista, ni su documento, ni la actividad del censo antes de los resultados —');
{
  // Contribuciones la da por no publicada, y en la Votación cada votante lee
  // solo sus pares: el servicio sirve la propia y nada más. Del censo, que se
  // publica al abrir la Votación, las filas sin la actividad, que diría quién
  // falta por votar; antes, ni las filas ni su documento, que aún cambian. Con
  // los resultados, todo.
  //
  // Tampoco la huella del documento de Contribuciones: lleva el número del
  // censo de quien firma, y con el censo numerado y los textos de sus duelos,
  // quien vota probaría firmas hasta dar con ella. De la lista, solo la huella
  // de la congelación, desde que se congela.
  const lee = (page) => svc(page, (s) => ({
    fase: s.fase(),
    lista: s.contribuciones().map(p => !!p.propia),
    entera: s._contribucionesNumeradas().length,
    recuento: s._contribucionesNumeradas().reduce((n, p) => n + p.aFavor + p.enContra, 0),
    documento: s.sellado('contribuciones').csv.length,
    huella: [s.sellado('contribuciones').publicada, s.sellado('contribuciones').huella].filter(h => /^[0-9a-f]{64}$/.test(h)).length,
    // El documento de dentro, del que saldrían: lo que callan existe igual.
    huellaDeDentro: s.documentoDeContribuciones().startsWith('"ID","Contribución","Firma"'),
    congelacion: /^[0-9a-f]{64}$/.test(s.listaHuellaPublicada()),
    conActividad: s.participantes().filter(u => 'votosDados' in u || 'firmo' in u).length,
    censo: s.participantes().length,
    documentoDelCenso: s.sellado('participantes').csv.length,
    huellaDelCenso: /^[0-9a-f]{64}$/.test(s.sellado('participantes').huella),
    numerado: s._censoNumerado().length,
    votaron: s._censoNumerado().filter(u => u.votosDados > 0).length
  }));
  const f = await lee(publicando);
  ok(f.fase === 'Publicación' && f.numerado > 0 && f.censo === 0 && f.documentoDelCenso === 0 && f.huellaDelCenso,
     `en la Publicación, de las ${f.numerado} filas del censo no se sirve ninguna, ni su documento, aunque su huella se calcule`);
  ok(f.huella === 0 && !f.congelacion && f.huellaDeDentro,
     '  ni huella de la lista ni del documento de Contribuciones: las que saldrían ahora cambian con cada firma ajena');

  const d = await lee(votando);
  ok(d.fase === 'Votación' && d.entera > 1 && d.lista.every(Boolean),
     `en la Votación, de ${d.entera} contribuciones el servicio sirve ${d.lista.length}: ${d.lista.length ? 'la propia' : 'ninguna, que no firmó'}`);
  ok(d.recuento === 0, '  ni las de dentro traen recuento: el sello está donde se producen las cifras');
  ok(d.documento === 0 && d.huella === 0 && d.huellaDeDentro,
     'ni el documento de Contribuciones ni su huella, que con el censo numerado diría quién firmó cada texto');
  ok(d.congelacion, '  de la lista, la huella de la congelación');
  ok(d.censo > 0 && d.documentoDelCenso > 0 && d.conActividad === 0 && d.votaron > 0,
     `y las ${d.censo} filas del censo y su documento, sin la actividad de las ${d.votaron} que ya votaron`);

  const e = await lee(concluido);
  ok(e.fase === 'Clasificación' && e.lista.length === e.entera && e.recuento > 0 && e.documento > 0 && e.conActividad === e.censo,
     `con los resultados, la lista entera (${e.entera}) con su recuento, su documento y la actividad de cada fila del censo`);
  ok(e.huella === 2 && e.congelacion, '  y las huellas del documento, la publicada y la de hoy, y la de la congelación');
}

console.log('\n— Y al cerrar, desempata declarándolo, no por accidente —');
{
  // Empate exacto fabricado en Clasificación: decide el identificador, no el
  // azar de `sort`.
  const d = await svc(concluido, (s) => {
    const [v1, v2, sparring] = s._contribucionesNumeradas().filter(x => !x.retirada);
    const [t1, t2] = [v1, v2].sort((a, b) => Number(a.id) - Number(b.id));
    const F = Math.max(t1.aFavor, t2.aFavor) + 2;
    const C = Math.max(t1.enContra, t2.enContra) + 2;

    // Anotaciones sintéticas: el recuento las lee del libro.
    const linea = (gana, pierde, veces) => {
      for (let k = 0; k < veces; k++) {
        const n = s.comicio(s.comicioActivo()).libro.length + 1, deEse = { duelo: n, fechada: Date.now(), votante: 'sintético' };
        s.enComicio(s.comicioActivo(), _c => ({ ..._c, libro: [..._c.libro,
          { n, ...deEse, tipo: 'emparejamiento', contendientes: [gana, pierde], sal: '0'.repeat(32) },
          { n: n + 1, ...deEse, tipo: 'voto', gana, sal: '1'.repeat(32) }] }));
      }
    };
    for (const t of [t1, t2]) {
      linea(t.estable, sparring.estable, F - t.aFavor);
      linea(sparring.estable, t.estable, C - t.enContra);
    }

    const tras = s._contribucionesNumeradas();
    const a = tras.find(x => x.id === t1.id), z = tras.find(x => x.id === t2.id);
    const orden = s.clasificacion().map(x => x.id);
    return {
      t1: t1.id, t2: t2.id,
      cuentas: [[a.aFavor, a.enContra], [z.aFavor, z.enContra]],
      posiciones: [orden.indexOf(t1.id), orden.indexOf(t2.id)],
      // En toda la lista, ninguna peor por delante de una mejor.
      monotona: s.clasificacion().every((p, i, arr) => i === 0 || (
        (arr[i - 1].aFavor + 1) * (p.enContra + 1) >= (p.aFavor + 1) * (arr[i - 1].enContra + 1))),
    };
  });
  ok(d.cuentas[0][0] === d.cuentas[1][0] && d.cuentas[0][1] === d.cuentas[1][1],
     `${d.t1} y ${d.t2} quedan con cuentas idénticas: ${JSON.stringify(d.cuentas[0])}`);
  ok(d.posiciones[0] === d.posiciones[1] - 1,
     `y salen contiguas, la de identificador menor primero (${d.t1} en el puesto ${d.posiciones[0] + 1})`);
  ok(d.monotona, 'y en toda la lista ninguna peor queda por delante de una mejor, comparadas con enteros');
  for (const page of [publicando, votando, concluido]) await page.close();
}

await seccion('Y un voto sobre un duelo que no es el último también se cuenta', enLaSala(), async (page) => {
  // Con dos emparejamientos abiertos, casar por votante recordaría solo el
  // último, y un voto sobre el anterior se caería de la clasificación. Se casa
  // por el `duelo`, que el voto hereda de su emparejamiento. El servicio no
  // escribe dos duelos abiertos de una misma persona: el libro se fabrica así a
  // propósito, para ver que el recuento casa cada voto con su duelo.
  const d = await svc(page, (s, atrasar) => {
    const libro = () => s.comicio(s.comicioActivo()).libro;
    const primero = s.proponerComparacion();
    // Un segundo duelo abierto de la misma persona, anotado a mano.
    const segundo = s.sacarPar(() => 0.37);
    s.anotarFila(s.comicioActivo(), s.miNombre(), { tipo: 'emparejamiento', contendientes: [segundo[0].estable, segundo[1].estable] });
    const antes = libro();
    // Se atrasan los dos duelos abiertos: se vota el primero.
    atrasar(s);
    return {
      admitido: s.votar(primero[0].id, primero[1].id) === 'ok',
      distintos: primero[0].id !== segundo[0].id || primero[1].id !== segundo[1].id,
      antes, despues: libro()
    };
  });
  // El recuento, directo del libro y en Node: la clasificación está sellada,
  // pero se cuenta igual.
  const votos = [d.antes, d.despues].map((libro) => libro.filter(l => l.tipo === 'voto').length);
  const recuento = [d.antes, d.despues].map((libro) => [...contarVotos(libro).values()].reduce((n, v) => n + v.aFavor, 0));
  ok(d.distintos, 'el libro fabricado contiene dos duelos distintos y abiertos');
  ok(d.admitido, 'y el primero sigue abierto, así que se puede votar');
  ok(votos[1] === votos[0] + 1, `el libro lo anota: ${votos.join(' -> ')} votos`);
  ok(recuento[1] === recuento[0] + 1, `y el recuento lo cuenta, que es lo que tiene que cuadrar con el libro: ${recuento.join(' -> ')}`);
});

await seccion('Salir o recargar conserva el duelo pendiente', enLaSala(), async (page) => {
  const foto = () => svc(page, s => ({
    par: s.proponerComparacion()?.map(p => s.idEstableDe(p.id)),
    filas: s.comicio(s.comicioActivo()).libro.length, azar: s.comicio(s.comicioActivo()).extracciones, votos: s.actividadPropia().votosDados
  }));
  const antes = await foto();
  ok(antes.par?.length === 2, 'hay una propuesta pendiente que recuperar');
  const igual = async () => JSON.stringify(await foto()) === JSON.stringify(antes);
  await page.goto(URL + '/#/mi-perfil'); await quieto(page);
  await page.goto(URL + '/#/votar'); await quieto(page);
  ok(await igual(), 'volver conserva pareja y lados sin consumir azar, filas ni votos');
  await page.reload(); await quieto(page);
  ok(await igual(), 'una recarga conserva la misma propuesta y sus contadores');
  const votado = await svc(page, (s, atrasar) => {
    const par = s.proponerComparacion();
    atrasar(s);
    const admitido = s.votar(par[0].id, par[1].id) === 'ok';
    const siguiente = s.proponerComparacion();
    return { admitido, distinto: siguiente && !siguiente.every(p => par.some(q => q.id === p.id)),
      votos: s.actividadPropia().votosDados, filas: s.comicio(s.comicioActivo()).libro.length };
  });
  ok(votado.admitido && votado.distinto && votado.votos === antes.votos + 1 && votado.filas === antes.filas + 2,
    'votar cierra la pendiente y permite una sola propuesta nueva');
  const retirada = await svc(page, (s, atrasar) => {
    const par = s.proponerComparacion(), id = s.idEstableDe(par[0].id);
    // Como la deja un olvido: sin mover el número de ninguna, que está escrito
    // desde la congelación.
    s.enComicio(s.comicioActivo(), _c => ({ ..._c, contribuciones: _c.contribuciones.map(p => p.id === id ? { id: p.id, firmada: p.firmada, estado: 'retirada' } : p) }));
    const siguiente = s.proponerComparacion();
    atrasar(s);
    return siguiente && siguiente.every(p => s.idEstableDe(p.id) !== id) && s.votar(siguiente[0].id, siguiente[1].id) === 'ok';
  });
  ok(retirada, 'una retirada invalida la pendiente y permite un duelo que aún se puede votar');
});

// Último minuto de la votación: un duelo sin tiempo para la espera de treinta
// segundos no se puede votar, y su fila quedaría abierta para siempre. El
// servicio lee el reloj él mismo, al empezar cada acto, así que se falsea
// `Date.now` dentro de una sola llamada síncrona. Las preguntas (`cabeUnDuelo`)
// leen la hora del latido, que guarda esa lectura: se ponen en hora con él.
await seccion('En el último minuto ya no se sirven duelos', enLaSala(), async (page) => {
  const r = await svc(page, (s, atrasar) => {
    const calendario = s.calendarioDe(s.comicioActivo());
    const cierre = Date.parse(calendario.limites[4]);
    const real = Date.now;
    const proponerA = (instante) => {
      Date.now = () => instante;
      try { return s.proponerComparacion(); } finally { Date.now = real; }
    };

    const filas = () => s.comicio(s.comicioActivo()).libro.length;

    // Entrar ya sirvió un duelo pendiente: se vota para pedir uno nuevo. Su
    // espera se cumple atrasando cuándo se sirvió, y el libro queda ese tiempo
    // por delante del reloj real, y el reloj del comicio con él: lo que queda
    // se cuenta en el del comicio.
    atrasar(s);
    const t = real();
    s._latido.set(t);
    const adelanto = s.instanteDe(s.comicioActivo()) - t;
    const sobra = cierre - 31000 - adelanto;   // quedan 31 s
    const justo = cierre - 30000 - adelanto;   // quedan 30 s exactos: no cabe
    const falta = cierre - 29000 - adelanto;   // quedan 29 s
    const abierta = proponerA(sobra);
    s.votar(abierta[0].id, abierta[1].id);

    const antes = filas();
    const negado = proponerA(falta);
    const sinEscribir = filas() === antes;

    // Ni con un instante dado como argumento, que el servicio no lee: el
    // reloj sigue diciendo que quedan 29 s.
    Date.now = () => falta;
    let conArgumento;
    try { conArgumento = s.proponerComparacion(falta - 60000); } finally { Date.now = real; }
    const sinEscribirTampoco = filas() === antes;

    // Una pendiente ya escrita se sigue devolviendo aunque no quepa otra.
    const servido = proponerA(sobra);
    const trasServir = filas();
    const pendiente = proponerA(falta);
    const conserva = !!pendiente && !!servido && pendiente.every(p => servido.some(q => q.id === p.id));
    const sinFilaNueva = filas() === trasServir;

    const cabeA = (instante) => { s._latido.set(instante); return s.cabeUnDuelo(); };
    const cabe = [cabeA(sobra), cabeA(justo), cabeA(falta)];
    s._latido.set(real());
    return { negado, sinEscribir, conArgumento, sinEscribirTampoco, servido: !!servido, conserva, sinFilaNueva, cabe,
             huso: calendario.huso, cierre: calendario.limites[4] };
  });
  ok(/T\d\d:00:00\.000Z$/.test(r.cierre), `el cierre es el del calendario comprometido: ${r.cierre}, las 12:00 en ${r.huso}`);
  ok(r.negado === null, 'a falta de 29 s el servicio no propone ningún duelo');
  ok(r.sinEscribir, 'y no escribe ninguna fila: el libro no se queda con un duelo invotable');
  ok(r.conArgumento === null && r.sinEscribirTampoco,
    'ni aunque quien llame le pase un instante de un minuto antes: la hora la pone el servicio');
  ok(r.servido, 'a falta de 31 s sí propone, que es la otra mitad de la regla');
  ok(r.conserva && r.sinFilaNueva,
    'y una pendiente se sigue devolviendo en el último minuto, sin escribir otra fila');
  ok(JSON.stringify(r.cabe) === JSON.stringify([true, false, false]),
    'cabeUnDuelo dice lo mismo que hace la sala: 31 s sí; 30 s exactos no, porque la espera vencería al cerrar');
});

// Un acto lee el reloj una vez, y decide y fecha con esa lectura. Si leyera la
// hora para la fase y otra vez para la fila, una frontera del calendario podría
// caer entre las dos: el voto admitido en la Votación quedaría fechado tras su
// cierre, y la firma, tras el de la Publicación. Se finge un reloj que salta
// el cierre después de la primera lectura.
await seccion('Un acto se decide y se fecha con la misma lectura del reloj', enLaSala(), async (page) => {
  const r = await svc(page, (s, atrasar) => {
    const id = s.comicioActivo();
    const cierre = Date.parse(s.calendarioDe(id).limites[4]);
    const real = Date.now;
    const par = s.proponerComparacion();
    atrasar(s);
    // A un milisegundo del cierre en el reloj del comicio, que va por delante
    // del real lo que se atrasó el duelo; y, tras la primera lectura, pasado.
    const t = real();
    s._latido.set(t);
    const adelanto = s.instanteDe(id) - t;
    const antes = cierre - 1 - adelanto, despues = cierre + 60_000 - adelanto;
    let lecturas = 0;
    Date.now = () => (lecturas++ === 0 ? antes : despues);
    let admitido;
    try { admitido = s.votar(par[0].id, par[1].id) === 'ok'; } finally { Date.now = real; }
    const fila = s.comicio(id).libro.at(-1);
    return { admitido, tipo: fila.tipo, fechada: fila.fechada, escrita: fila.escrita, antes, cierre };
  });
  ok(r.admitido && r.tipo === 'voto', 'un milisegundo antes del cierre, el voto se admite');
  ok(r.fechada < r.cierre && r.escrita === r.antes,
     `y se fecha con la hora con que se decidió, antes del cierre (${new Date(r.fechada).toISOString()}, cierre ${new Date(r.cierre).toISOString()}), aunque el reloj siga corriendo`);
});

// La misma regla en la sala de publicación: tres minutos antes del cierre
// arrancaría una espera de cinco. Está en el arranque del reloj, no en
// `motivoSinFirmar`, para que quien abrió la sala a tiempo conserve su firma.
await seccion('En los últimos cinco minutos ya no arranca el reloj de la firma', enLaSalaDeFirma(), async (page) => {
  const r = await svc(page, (s) => {
    const cierre = Date.parse(s.calendarioDe(s.comicioActivo()).limites[3]);   // fin de Publicación
    const sobra = cierre - 6 * 60000;          // quedan 6 min
    const falta = cierre - 3 * 60000;          // quedan 3 min

    // Sala cerrada: `cerrarSalaDeFirma` hace de la siguiente visita una
    // entrada, y se borra el reloj de la entrada real.
    const limpiar = () => {
      s.cerrarSalaDeFirma();
      s.enComicio(s.comicioActivo(), _c => ({ ..._c, salasDeFirma: {} }));
    };
    // El servicio lee el reloj él mismo: se falsea `Date.now` en la llamada.
    const real = Date.now;
    const a = (instante, acto) => {
      Date.now = () => instante;
      try { return acto(); } finally { Date.now = real; }
    };

    limpiar();
    const negado = a(falta, () => s.abrirSalaDeFirma());
    const sinReloj = s.salaDeFirmaAbiertaEn();

    // Un instante dado como argumento no se lee: no adelanta la espera, ni
    // deja firmar a tres minutos del cierre.
    limpiar();
    const yo = s.miNombre();
    const trampa = a(falta, () => ({
      abre: s.abrirSalaDeFirma(falta - 301000),
      firma: s.publicar('Firmada a tres minutos del cierre con el reloj de quien llama.', yo) === 'ok'
    }));
    const sinRelojTampoco = s.salaDeFirmaAbiertaEn();

    limpiar();
    const abierto = a(sobra, () => s.abrirSalaDeFirma());
    const conReloj = s.salaDeFirmaAbiertaEn();

    // Un reloj ya corriendo se conserva aunque no quepa una espera nueva.
    const conservado = a(falta, () => s.abrirSalaDeFirma());

    const cabeA = (instante) => { s._latido.set(instante); return s.cabeUnaFirma(); };
    const cabe = [cabeA(sobra), cabeA(falta)];
    s._latido.set(real());
    return { negado, sinReloj, trampa, sinRelojTampoco, abierto: abierto === sobra, conReloj: conReloj === sobra,
             conservado: conservado === sobra, cabe, fase: s.fase() };
  });
  ok(r.fase === 'Publicación', `la sala de publicación está en Publicación (${r.fase})`);
  ok(r.negado === null, 'a falta de tres minutos la sala no abre');
  ok(r.sinReloj === null, 'y no deja reloj empezado: no hay cuenta que prometa una firma imposible');
  ok(r.trampa.abre === null && r.trampa.firma === false && r.sinRelojTampoco === null,
    'ni con una hora de apertura pasada por argumento: la sala no abre y la firma no entra');
  ok(r.abierto && r.conReloj, 'a falta de seis minutos sí abre, y deja su reloj en hora');
  ok(r.conservado, 'y un reloj ya en marcha se conserva aunque ya no quepa una espera nueva');
  ok(JSON.stringify(r.cabe) === JSON.stringify([true, false]),
    'cabeUnaFirma dice lo mismo que hace la sala: seis minutos sí, tres no');

  // El reloj cumplido se gasta aunque no quepa otro: si no, quien firma, retira o
  // vuelve a entrar en los últimos cinco minutos firmaría otra vez al instante.
  console.log('\n— Firmar, retirar o volver a entrar cerca del cierre gasta la espera —');
  const gasto = await svc(page, (s) => {
    const cierre = Date.parse(s.calendarioDe(s.comicioActivo()).limites[3]);
    const antes = (seg) => cierre - seg * 1000;
    const real = Date.now;
    const yo = s.miNombre();
    let n = 0;
    const firmar = (seg) => {
      Date.now = () => antes(seg);
      return s.publicar(`Contribución de prueba número ${++n}, para medir la espera.`, yo) === 'ok';
    };
    const retirar = (seg) => {
      Date.now = () => antes(seg);
      return s.retirar() === 'ok';
    };
    // Una entrada, no una recarga: se sale antes y se parte sin reloj. La sala
    // lee el reloj, así que se le pone la hora antes de abrirla.
    const entrar = (seg, limpia = true) => {
      s.cerrarSalaDeFirma();
      if (limpia) s.enComicio(s.comicioActivo(), _c => ({ ..._c, salasDeFirma: {} }));
      Date.now = () => antes(seg);
      return s.abrirSalaDeFirma();
    };
    try {
      // Lejos del cierre, firmar rearma y la edición espera cinco minutos.
      entrar(1000);
      const lejos = { firma: firmar(699), edicion: firmar(699),
                      resta: s.esperaDeFirmaRestanteMs(antes(699)) };

      // Sala abierta diez minutos antes del cierre: la primera firma entra, la
      // edición inmediata no.
      entrar(600);
      const firma = { firma: firmar(299), sinReloj: s.salaDeFirmaAbiertaEn() === null,
                      edicion: firmar(299) };

      // Retirar en los últimos cinco minutos, con una espera cumplida de antes.
      entrar(1001);
      const retirada = { firma: firmar(700), retira: retirar(250), otra: firmar(250) };

      // Salir y volver a entrar en los últimos cinco minutos.
      entrar(600);
      Date.now = () => antes(299);
      const vuelta = { entra: entrar(299, false), resta: s.esperaDeFirmaRestanteMs(antes(299)), otra: firmar(299) };
      return { lejos, firma, retirada, vuelta };
    } finally { Date.now = real; }
  });
  ok(gasto.lejos.firma && !gasto.lejos.edicion && gasto.lejos.resta === 300_000,
    `lejos del cierre, firmar rearma el reloj: la edición inmediata se niega y faltan cinco minutos (${JSON.stringify(gasto.lejos)})`);
  ok(gasto.firma.firma, 'con la espera cumplida, la firma de los últimos cinco minutos entra');
  ok(!gasto.firma.edicion, 'pero la edición inmediata se niega: la espera cumplida se ha gastado');
  ok(gasto.firma.sinReloj, 'y la sala se queda sin reloj, que es lo que le hace decir que ya no admite firmas');
  ok(gasto.retirada.firma && gasto.retirada.retira, 'retirar no espera, tampoco en los últimos cinco minutos');
  ok(!gasto.retirada.otra, 'pero tras retirar no se firma otra al instante');
  ok(gasto.vuelta.entra === null && !gasto.vuelta.otra,
    `y volver a entrar en los últimos cinco minutos no arranca reloj ni deja firmar con el de antes (${JSON.stringify(gasto.vuelta)})`);
  // Sin reloj, la espera que la sala enseña es cero: ya no cabe, y una cuenta de
  // cinco minutos prometería una firma que el servicio rechazaría.
  ok(gasto.vuelta.resta === 0,
    `y la espera que queda es cero, no cinco minutos que ya no caben (${gasto.vuelta.resta} ms)`);

  // Mover el día de la DEMO con la sala a la vista es como volver a entrar: si
  // vuelve a caber una espera, el reloj se rearma; si deja de caber, la sala se
  // retira. Sin eso, la espera quedaría fija sin reloj, o contaría cinco minutos
  // que no caben.
  console.log('\n— Mover el día con la sala de publicación abierta la rearma o la retira —');
  const viaje = await svc(page, (s) => {
    const cierre = Date.parse(s.calendarioDe(s.comicioActivo()).limites[3]);
    const real = Date.now;
    const entrar = () => {
      s.cerrarSalaDeFirma(); s.enComicio(s.comicioActivo(), _c => ({ ..._c, salasDeFirma: {} }));
      return s.abrirSalaDeFirma();
    };
    const sala = () => ({ abierta: s.salaDeFirmaAbiertaEn(), resta: s.esperaDeFirmaRestanteMs(), cabe: s.cabeUnaFirma() });
    try {
      // A cuatro minutos y pico del cierre, entrar retira la sala.
      Date.now = () => cierre - 299_000;
      const retirada = { entra: entrar(), ...sala() };
      // Un día atrás vuelve a caber: el reloj arranca, con la espera entera.
      s.viajarDias(-1);
      const atras = sala();
      // Y con un reloj abierto la víspera, de vuelta al último día ya no cabe:
      // la sala se retira.
      const abreLaVispera = entrar() !== null;
      s.viajarDias(1);
      return { retirada, atras, alante: { abreLaVispera, ...sala() } };
    } finally { Date.now = real; }
  });
  ok(viaje.retirada.entra === null && viaje.retirada.abierta === null && viaje.retirada.resta === 0,
    `en los últimos cinco minutos la sala se retira (${JSON.stringify(viaje.retirada)})`);
  ok(viaje.atras.cabe && viaje.atras.abierta !== null && viaje.atras.resta === 300_000,
    `llevado el día atrás, vuelve a caber y el reloj arranca: faltan cinco minutos (${JSON.stringify(viaje.atras)})`);
  ok(viaje.alante.abreLaVispera && !viaje.alante.cabe && viaje.alante.abierta === null && viaje.alante.resta === 0,
    `y llevado de nuevo al último día, la sala se retira en vez de contar lo que no cabe (${JSON.stringify(viaje.alante)})`);
});

// Lo que el calendario cierra solo (congelar, cerrar) lo hace cada acto antes
// de decidir, por si el latido no ha pasado: si no, se decidiría con el censo
// de antes del hito. Se actúa un segundo después de abrirse la Votación,
// dentro de una sola llamada, sin latido de por medio; entre acto y acto, el
// latido, con la hora real, lo descongela. El cotejo va el último: es el único
// que deja acta, y con un acta de la Votación el comicio ya no vuelve atrás.
console.log('\n— Pasado un hito y antes del latido, cada acto se pone al día —');
{
  const page = await ir('Gestor', 'Verificación');
  const r = await svc(page, (s) => {
    const rep = Object.values(s._comicios()).find(x => x.nombre === 'Repertorio de temporada');
    const abre = Date.parse(s.calendarioDe(rep.id).limites[3]);
    const fijado = () => Object.values(s._comicios()).find(x => x.id === rep.id);
    const rosa = s.censoDeLaCasaDe(s.casaActiva()).find(u => u.nombre === 'Rosa Iglesias');
    const real = Date.now;
    const actos = {
      'el código': () => s.emitirCodigo('Nadie de la casa'),
      'la baja de un alta': () => s.rechazarAlta('Nadie de la casa', 'No consta en la casa.'),
      'su vuelta atrás': () => s.deshacerRechazo('Nadie de la casa') === 'ok',
      'la activación': () => s.activarConCodigo('000000') === 'ok',
      'el código del fundador': () => s.reemitirAlFundador(s.casaDelComicio(rep.id)),
      'el nombramiento': () => s.nombrar(s.casaDelComicio(rep.id), 'Nadie de la casa', 'Gestor') === 'ok',
      'el cotejo': () => s.cotejarVinculo('Rosa Iglesias', 'General')
    };
    const vistos = {}, fase = s.faseDe(rep.id);
    try {
      for (const [acto, hacer] of Object.entries(actos)) {
        s.latir();   // con la hora real, en Publicación, lo descongela
        const antes = !!fijado().congelacion;
        Date.now = () => abre + 1000;
        try { hacer(); } finally { Date.now = real; }
        vistos[acto] = { antes, despues: !!fijado().congelacion,
          rosa: fijado().congelacion?.censo.find(f => f.fila === rosa.id)?.vinculo };
      }
    } finally {
      Date.now = real;
      s.latir();
    }
    return { fase, tras: s.faseDe(rep.id), vinculo: rosa.vinculo, vistos };
  });
  ok(r.fase === 'Publicación', `el Repertorio está en Publicación con la hora real (${r.fase}): su censo no está fijado`);
  const tarde = Object.entries(r.vistos).filter(([, v]) => v.antes || !v.despues).map(([a]) => a);
  ok(Object.keys(r.vistos).length === 7 && tarde.length === 0,
     tarde.length ? `no congelan el comicio antes de decidir: ${tarde.join(', ')}`
                  : `${Object.keys(r.vistos).join(', ')}: un segundo después del hito, cada uno congela el comicio antes de decidir`);
  ok(r.vistos['el cotejo'].rosa === r.vinculo,
     `y el censo congelado lleva el vínculo de Rosa Iglesias de antes del cotejo, «${r.vistos['el cotejo'].rosa}», no el corregido`);
  ok(r.tras === 'Votación', `y con su acta en el registro, el Repertorio ya no vuelve a la Publicación (${r.tras})`);
  await page.close();

  // El olvido, como quien participa: se va con el comicio ya congelado.
  const otra = await ir('Participante', 'Publicación');
  const o = await svc(otra, (s) => {
    const id = s.comicioActivo();
    const abre = Date.parse(s.calendarioDe(id).limites[3]);
    const antes = !!s.comicio(id).congelacion;
    const real = Date.now;
    Date.now = () => abre + 1000;
    let olvido;
    try { olvido = s.ejercerElOlvido() === 'ok'; } finally { Date.now = real; }
    return { antes, olvido, despues: !!s.comicio(id).congelacion };
  });
  ok(!o.antes && o.olvido && o.despues, `y el olvido también: se va con el comicio congelado (${JSON.stringify(o)})`);
  await otra.close();
}

// Sobre quien no está en el censo no se actúa. Un acta sobre alguien sin fila
// en él entraría en el registro administrativo y movería su huella: un acto
// sobre nadie. Se comprueba que la huella no cambia.
console.log('\n— Sobre quien no está en el censo no se actúa —');
for (const [rol, fase] of [['Anfitrión', 'Votación'], ['Gestor', 'Verificación']]) {
  const page = await ir(rol, fase);
  const d = await svc(page, (s) => {
    const F = 'Persona Que No Existe';
    const esp = s.comicioActivo();
    const actas = s.registro().length;
    const huella = s.sellado('administracion').huella;
    const r = {
      enCenso: s.censoDeLaCasaDe(s.casaActiva()).some(u => u.nombre === F),
      // De Participante, que no pide la cuenta cotejada: de Gestor, lo negaría
      // eso, y no que no tenga fila.
      nombrado: s.nombrar(s.casaDelComicio(esp), F, 'Participante') === 'ok',
      coteja: s.cotejarVinculo(F, 'Inventado'),
      rechaza: s.rechazarAlta(F, 'un motivo cualquiera'),
      codigo: s.emitirCodigo(F),
      // La identidad olvidada tiene fila, pero tampoco se actúa sobre ella.
      olvidada: s.cotejarVinculo('Identidad olvidada', 'x')
    };
    r.actasNuevas = s.registro().length - actas;
    r.enCSV = s.sellado('administracion').csv.includes(F);
    r.huellaIgual = s.sellado('administracion').huella === huella;
    return r;
  });
  ok(d.enCenso === false, `${rol}: el nombre inventado no está en el censo, que es la premisa`);
  ok(d.nombrado === false, `${rol}: no se le asigna un rol`);
  ok(d.coteja === 'sin-censo', `${rol}: no se le coteja el vínculo (${d.coteja})`);
  ok(d.rechaza === 'sin-censo', `${rol}: no se le declina el alta (${d.rechaza})`);
  ok(d.codigo === '', `${rol}: no se le emite código`);
  ok(d.olvidada === 'sin-censo', `${rol}: ni sobre la identidad olvidada, que sí tiene fila`);
  ok(d.actasNuevas === 0, `${rol}: y ninguno de los cinco intentos deja acta`);
  ok(d.enCSV === false && d.huellaIgual,
    `${rol}: el documento sellado no lo menciona y su huella no se mueve`);
  await page.close();
}

// Permisos solo enseña la casa propia y no deja destituir al único Anfitrión,
// pero `nombrar` admite cualquier casa: el alcance lo mira el servicio. Y cada
// acta firma un cambio: nombrar a alguien con el rol que ya tiene devuelve que
// sí, pero no escribe ni firma nada.
await seccion('Un nombramiento no sale de su casa, ni la deja sin Anfitrión, ni se firma si no cambia nada',
  ir('Anfitrión', 'Votación'), async (page) => {
  // Lucía Méndez, la Anfitriona del Ateneo
  const d = await svc(page, (s) => {
    const actas = s.registro().length, suya = s.casaActiva();
    const nombra = (casa, quien) => s.nombrar(casa, quien, 'Gestor') === 'ok', rolDe = (casa, quien) => s.cuentasDe(casa)[quien]?.rol;
    return {
      ajena: nombra(s.casaDelComicio('2'), 'Nuria Cano'), nuria: rolDe('2', 'Nuria Cano'),
      inexistente: nombra('no-existe', 'Juan Pérez') || nombra(s.casaDelComicio('no-existe'), 'Juan Pérez'), juan: rolDe(suya, 'Juan Pérez'),
      yaLoEra: nombra(suya, 'María González'), maria: rolDe(suya, 'María González'),
      actas: s.registro().length - actas
    };
  });
  ok(d.ajena === false && d.nuria === 'Participante',
     'la Anfitriona del Ateneo no nombra Gestora a una socia de la Coral: es de otra casa');
  ok(d.inexistente === false && d.juan === 'Participante',
     'ni nombra a nadie en una casa que no existe, ni en la de un comicio que no existe, que no es ninguna');
  ok(d.yaLoEra === true && d.maria === 'Gestor', 'nombra Gestora a María González, que ya lo era: sí');
  ok(d.actas === 0, 'y ninguno de los tres deja acta, tampoco un «Asigna el rol» que no asigna nada');

  await volverAEntrar(page, 'Propietario');
  const r = await svcCon(page, (s, tope) => {
    const club = s.casaDelComicio('3'), nombra = (...quienYRol) => s.nombrar(club, ...quienYRol) === 'ok';
    const relevos = () => s.comiciosDe(club)
      .map(c => s.actasDe(c.id).filter(a => a.accion.startsWith('Releva de la anfitrionía')).map(a => a.accion));
    const deLaCoral = () => s.actasDe('2').length + s.actasDe('6').length, coral = deLaCoral();
    return {
      destituye: nombra('Marcos Belda', 'Participante'), anfitrion: s.anfitrionDe(club),
      // El relevo sí, en un solo acto, y con su motivo.
      sinMotivo: nombra('Irene Sanz', 'Anfitrión') || nombra('Irene Sanz', 'Anfitrión', ' \n '),
      porQue: [[], [''], ['m'.repeat(tope + 1)]].map(motivo => s.motivoSinNombrar(club, 'Irene Sanz', 'Anfitrión', ...motivo)),
      sinRelevo: [s.anfitrionDe(club), relevos().flat().length],
      releva: nombra('Irene Sanz', 'Anfitrión', '  Lo pide la junta\n del club '),
      tras: s.anfitrionDe(club), marcos: s.cuentasDe(club)['Marcos Belda'].rol,
      actas: relevos(),
      yaLoEra: s.nombrar(s.casaDelComicio('2'), 'Rosa Iglesias', 'Anfitrión') === 'ok', rosa: s.anfitrionDe(s.casaDelComicio('2')),
      enLaCoral: deLaCoral() - coral
    };
  }, LARGO_DE_UN_MOTIVO);
  ok(r.destituye === false && r.anfitrion === 'Marcos Belda',
     'la Dirección no destituye a secas al único Anfitrión del Club Alpino');
  ok(r.sinMotivo === false && r.sinRelevo[0] === 'Marcos Belda' && r.sinRelevo[1] === 0,
     'ni lo releva sin un motivo, ni con uno en blanco: Marcos Belda sigue, y no hay acta');
  ok(r.porQue.join() === ',relevo-sin-motivo,motivo-largo',
     `el servicio dice por qué, y sin motivo que mirar, que el relevo cabe: ${r.porQue.join(' · ')}`);
  ok(r.releva === true && r.tras === 'Irene Sanz' && r.marcos === 'Participante',
     'con motivo sí lo releva: nombra a Irene Sanz, y Marcos Belda vuelve a Participante en el mismo acto');
  ok(r.actas.length > 0 && r.actas.every(a => a.join() === 'Releva de la anfitrionía a Marcos Belda: Lo pide la junta del club'),
     `y el acta del relevo firma el motivo, en una línea, en cada comicio de la casa: ${r.actas.map(a => a.join()).join(' · ')}`);
  ok(r.yaLoEra === true && r.rosa === 'Rosa Iglesias' && r.enLaCoral === 0,
     'y nombrar Anfitriona de la Coral a Rosa Iglesias, que ya lo era, no deja acta en ninguno de sus dos comicios');
});

// El Técnico nombra Anfitriones durante una visita anunciada: sin un soporte en
// curso no está en ninguna casa, y de visita en una no nombra en otra. Permisos
// solo se le abre de visita; el servicio lo mira igual.
await seccion('El Técnico solo nombra en la casa que visita', ir('Técnico'), async (page) => {
  const d = await svc(page, (s) => {
    const actas = () => Object.keys(s._comicios()).reduce((n, id) => n + s.actasDe(id).length, 0);
    const antes = actas();
    const sinVisita = {
      motivo: s.motivoSinNombrar(s.casaDelComicio('4'), 'Amparo Gil', 'Anfitrión'),
      nombra: s.nombrar(s.casaDelComicio('4'), 'Amparo Gil', 'Anfitrión', 'Lo pide la casa') === 'ok',
      enLaSuya: s.motivoSinNombrar(s.casaDelComicio('1'), 'Carlos Ruiz', 'Anfitrión'),
      anfitriona: s.anfitrionDe(s.casaDelComicio('4')), actas: actas() - antes
    };
    s.visitarComicio('3', 'Revisión de soporte');   // de visita en el Club Alpino
    const trasEntrar = actas();
    const enOtra = {
      motivo: s.motivoSinNombrar(s.casaDelComicio('2'), 'Nuria Cano', 'Anfitrión'),
      nombra: s.nombrar(s.casaDelComicio('2'), 'Nuria Cano', 'Anfitrión', 'Lo pide la casa') === 'ok',
      anfitriona: s.anfitrionDe(s.casaDelComicio('2')), actas: actas() - trasEntrar
    };
    s.visitarComicio('4', 'Revisión de soporte');   // y en Puente Verde, donde nombra otro Anfitrión
    const enLaVisitada = { nombra: s.nombrar(s.casaDelComicio('4'), 'Amparo Gil', 'Anfitrión', 'Lo pide la casa') === 'ok', anfitriona: s.anfitrionDe(s.casaDelComicio('4')) };
    return { sinVisita, enOtra, enLaVisitada };
  });
  ok(d.sinVisita.motivo === 'sin-visita' && d.sinVisita.nombra === false && d.sinVisita.anfitriona === 'Elsa Carrión',
     'sin visita, el Técnico no nombra Anfitriona de Puente Verde a Amparo Gil: Elsa Carrión sigue');
  ok(d.sinVisita.enLaSuya === 'sin-visita', 'ni en el Ateneo, donde tiene su cuenta: sin visita no está en ninguna casa');
  ok(d.sinVisita.actas === 0, 'y los intentos no dejan acta en ninguna casa');
  ok(d.enOtra.motivo === 'sin-visita' && d.enOtra.nombra === false && d.enOtra.anfitriona === 'Rosa Iglesias' && d.enOtra.actas === 0,
     'visitando el Club Alpino no releva a Rosa Iglesias en la Coral, ni deja acta');
  ok(d.enLaVisitada.nombra === true && d.enLaVisitada.anfitriona === 'Amparo Gil',
     'de visita en Puente Verde sí nombra otro Anfitrión');
});

// La anfitrionía va en el rol de la cuenta: quien la recibe es el Anfitrión de
// todos los comicios de la casa, también del que no lo lleva en su censo.
await seccion('Quien recibe la anfitrionía es el Anfitrión de todos los comicios de su casa', ir('Propietario'), async (page) => {
  const r = await svc(page, (s) => ({
    nombra: s.nombrar(s.casaDelComicio('1'), 'Carlos Ruiz', 'Anfitrión', 'Lo pide la junta') === 'ok',
    anfitrion: s.anfitrionDe(s.casaDelComicio('1')),
    deLaComision: s.censoDelComicio('5').some(u => u.nombre === 'Carlos Ruiz')
  }));
  ok(r.nombra && r.anfitrion === 'Carlos Ruiz', 'la Dirección nombra a Carlos Ruiz Anfitrión del Ateneo');
  await volverAEntrar(page, 'Anfitrión', 'Votación');
  const e = await svc(page, (s) => ({ yo: s.miNombre(), esAnfitrion: s.comiciosDeLaCasa().map(c => c.esAnfitrion && c.anfitrion),
    entra: s.entrarEnComicio('5'), donde: s.comicioActivo() }));
  ok(e.esAnfitrion.join() === 'Carlos Ruiz,Carlos Ruiz', `y la lista de la casa dice que es el Anfitrión de sus dos comicios: ${e.esAnfitrion.join(', ')}`);
  ok(!r.deLaComision && e.yo === 'Carlos Ruiz' && e.entra && e.donde === '5',
     'y entra en la comisión para administrarla, aunque no sea de su censo');
});

// Avala la identidad de otros solo quien ya consta: hasta que activa su
// cuenta, no consta que sea de quien la usa. Lo exige el servicio a
// los cuatro actos de cotejo, y a la anfitrionía, que sin cuenta activada no
// administraría la casa.
await seccion('Sin la cuenta activada, nadie coteja ni recibe la anfitrionía', ir('Anfitrión', 'Verificación'), async (page) => {
  // Rosa Iglesias, en la Coral
  const d = await svc(page, (s) => {
    const nombra = s.nombrar(s.casaActiva(), 'Juan Bonito Bueno', 'Gestor') === 'ok';
    // La anfitrionía no la reparte la Anfitriona: se pregunta a la Dirección,
    // que sí la reparte, y ni ella se la daría.
    const sesion = [s.miNombre(), s.miRol()];
    s._sesion.update(z => ({ ...z, nombre: 'Dirección de Zovilop', puesto: 'Propietario' }));
    const anfitrion = s.motivoSinNombrar(s.casaActiva(), 'Juan Bonito Bueno', 'Anfitrión');
    s._sesion.update(z => ({ ...z, nombre: sesion[0], puesto: sesion[1] }));
    // Juan, ya Gestor, con la cuenta aún por activar.
    s._sesion.update(z => ({ ...z, nombre: 'Juan Bonito Bueno', puesto: 'Gestor' }));
    const actas = s.registro().length;
    const r = {
      nombra, anfitrion, estado: s.cuentasDe(s.casaActiva())['Juan Bonito Bueno'].estado,
      motivo: s.motivoSinCodigo('Berta Nogal'),
      codigo: s.emitirCodigo('Berta Nogal', 'Cuerda de contraltos'),
      vinculo: s.cotejarVinculo('Berta Nogal', 'Cuerda de contraltos'),
      declina: s.rechazarAlta('Aurelio Fresneda', 'No consta como socio')
    };
    r.actas = s.registro().length - actas;
    r.berta = s.cuentasDe(s.casaActiva())['Berta Nogal'].estado;
    r.activa = s.activarConCodigo('123456') === 'ok';
    r.despues = s.emitirCodigo('Berta Nogal', 'Cuerda de contraltos') !== '';
    return r;
  });
  ok(d.nombra && d.estado === 'CODIGO_EMITIDO', 'la Anfitriona nombra Gestor a Juan Bonito Bueno, con su código aún por activar');
  ok(d.anfitrion === 'anfitrion-sin-activar', `pero ni la Dirección podría nombrarlo Anfitrión: «${d.anfitrion}»`);
  ok(d.motivo === 'sin-activar' && d.codigo === '' && d.vinculo === 'sin-activar' && d.declina === 'sin-activar',
     'y como Gestor sin activar no emite códigos, ni coteja vínculos, ni declina altas');
  ok(d.actas === 0 && d.berta === 'PENDIENTE', 'sin dejar acta, y Berta Nogal sigue en la cola');
  ok(d.activa && d.despues, 'activada su cuenta, coteja');
});

// Nombrar no quita el código pendiente: la cuenta no se reescribe desde la
// vista sin secretos.
await seccion('Un nombramiento conserva el código pendiente', ir('Propietario'), async (page) => {
  const r = await svc(page, (s) => ({
    antes: s.cuentasDe(s.casaDelComicio('1'))['Juan Bonito Bueno'],
    nombra: s.nombrar(s.casaDelComicio('1'), 'Juan Bonito Bueno', 'Gestor') === 'ok',
    tras: s.cuentasDe(s.casaDelComicio('1'))['Juan Bonito Bueno']
  }));
  ok(r.antes.estado === 'CODIGO_EMITIDO' && r.nombra && r.tras.rol === 'Gestor',
     'la Dirección nombra Gestor a la cuenta DEMO del Ateneo, que tiene un código por activar');
  ok(r.tras.estado === 'CODIGO_EMITIDO' && r.tras.codigo === r.antes.codigo && !!r.tras.codigo,
     'y la cuenta conserva su código: nombrar no se lo quita');
  const sinGestora = await sinGestoraEnElClubAlpino(page);
  await volverAEntrar(page, 'Participante', 'Votación');
  ok(await svc(page, (s) => s.activarConCodigo('123456') === 'ok' && s.miCuentaActivada()),
     'con el que su titular la activa');

  // Una entrada rechazada no se mueve: se comprueba el rol antes de cambiar de
  // casa, o la sesión anterior quedaría en la casa ajena.
  console.log('\n— Una entrada rechazada deja la sesión donde estaba —');
  ok(sinGestora, 'la Dirección deja al Club Alpino sin Gestora');
  await volverAEntrar(page, 'Anfitrión', 'Votación');
  const d = await svc(page, (s) => {
    const antes = { yo: s.miNombre(), rol: s.miRol(), donde: s.comicioActivo(), casa: s.nombreDeLaCasa() };
    const entra = s.entrarConRol('Gestor', '3');
    return { antes, entra, yo: s.miNombre(), rol: s.miRol(), donde: s.comicioActivo(), casa: s.nombreDeLaCasa(),
             renombra: s.renombrarCasa('Club Tomado') === 'ok' };
  });
  ok(d.entra === false, 'entrar como Gestor en una casa sin Gestor se rechaza');
  ok(d.yo === d.antes.yo && d.rol === d.antes.rol && d.donde === d.antes.donde,
     `y la sesión sigue siendo la de ${d.yo}, ${d.rol}, en el comicio ${d.donde}`);
  ok(d.renombra === true && d.casa === d.antes.casa,
     `así que lo que renombra es su propia casa, «${d.antes.casa}», y no el Club Alpino`);
});

// Los actos que firman a nombre de la sesión la exigen en el servicio, no solo
// en la pantalla: sin ella, el olvido firmaría un acta sin que nadie se fuera,
// y el correo saldría firmado por nadie.
console.log('\n— Sin sesión, nadie olvida, escribe ni guarda preferencias ni lecturas —');
for (const como of ['en una pestaña nueva', 'tras cerrar sesión']) {
  const page = await nuevaSesion();
  if (como === 'tras cerrar sesión') {
    await entrar(page, 'Participante', 'Clasificación');
    await svc(page, (s) => s.cerrarSesion());
    await quieto(page);
  }
  const d = await svc(page, (s) => {
    const todo = () => JSON.stringify([s._comicios(), s._casas(), s._correoDelServicio(), s._avisosApagados(), s.aparte.leido(), s.aparte.enterados()]);
    const antes = todo();
    const r = {
      sesion: s.haySesion(), yo: s.miNombre(), donde: s.comicioActivo(),
      olvido: s.ejercerElOlvido() === 'ok',
      mensaje: s.enviar('Ana Martínez', 'Hola desde ninguna parte', 'gestores') === 'ok',
      alServicio: s.enviar('Dirección de Zovilop', 'Una queja sin firma', 'propietario') === 'ok',
      motivo: s.motivoSinEnviar('Ana Martínez', 'Hola')
    };
    s.alternarAvisosPorCorreo();
    s.marcarBuzonLeido();
    s.darPorLeidasLasActas();
    r.conciernen = s.actasQueMeConciernen().length;
    r.intacto = todo() === antes;
    return r;
  });
  ok(d.sesion === false && d.donde === '', `${como}: no hay sesión, ni comicio en que estar, que es la premisa`);
  // «Nadie» se escribe de una sola manera, al arrancar y al salir: quien
  // pregunte si hay alguien dentro no ha de saberse dos.
  ok(d.yo === '', `${como}: y quien mira es nadie, la cadena vacía${d.yo ? ` (y es «${d.yo}»)` : ''}`);
  ok(d.olvido === false, `${como}: el servicio no firma un derecho al olvido que nadie ejerce`);
  ok(d.mensaje === false && d.alServicio === false && d.motivo === 'sin-sesion',
     `${como}: ni entrega mensajes sin remitente, a una Gestora ni a la Dirección (${d.motivo})`);
  ok(d.intacto && d.conciernen === 0, `${como}: y nada cambia: ni actas, ni sellos, ni correo, ni avisos, ni marcas de lectura, y a nadie le concierne nada`);
  await page.close();
}

// Un comicio que no existe no es de ninguna casa: ni admite un alta ni se le da
// la clave o la puerta de otro. Si se tomara otro de respaldo, el alta abriría
// la sesión en un comicio sin calendario, y la pestaña perdería todo lo hecho
// al recargar.
await seccion('Un comicio que no existe no admite altas ni responde por otra casa', nuevaSesion(), async (page) => {
  const d = await svc(page, (s) => {
    const foto = () => JSON.stringify([s.haySesion(), s.miNombre(), s.comicioActivo(), Object.values(s._casas()).map(c => c.miembros.length)]);
    const antes = foto(), seNiega = (hecho) => !hecho && foto() === antes, casa = s.casaDelComicio('no-existe');
    return { alta: seNiega(s.crearCuenta('', 'no-existe') === 'ok'), casa, clave: s.claveDeCasa(casa), puerta: s.accesoParticipante(casa),
      sinDecirlo: seNiega(s.entrarConRol('Participante')), enPuenteVerde: seNiega(s.entrarConRol('Participante', '4')) };
  });
  ok(d.alta, 'el alta en un comicio que no existe se rechaza, sin abrir sesión ni dejar una cuenta en ninguna casa');
  ok(d.casa === '' && d.clave === '' && d.puerta === 'cerrado',
     `y no es de ninguna casa: sin clave y con la puerta cerrada (${d.puerta})`);

  // El Participante no inicia sesión con un rol: crea o retoma la cuenta fija de
  // la DEMO, con la clave de alta y por su puerta. `entrarConRol` tomaría la
  // primera cuenta del censo con ese rol, y se firmaría y olvidaría en su nombre.
  console.log('\n— Nadie entra como Participante por la puerta de los roles —');
  ok(d.sinDecirlo && d.enPuenteVerde,
     'entrar con el rol «Participante» se rechaza, sin decir el comicio y diciéndolo, y la sesión sigue sin abrir');
});

// El olvido mira el rol de la cuenta, no el de la sesión: si no, bastaría
// entrar como «Participante» para dejar la casa sin su responsable.
await seccion('Una cuenta con rol de confianza no ejerce el olvido, entre por donde entre', ir('Participante', 'Votación'), async (page) => {
  ok(await svc(page, (s) => s.activarConCodigo('123456') === 'ok'), 'la cuenta DEMO activa su cuenta en el Ateneo');
  await volverAEntrar(page, 'Propietario');
  ok(await svc(page, (s) => s.nombrar(s.casaDelComicio('1'), 'Juan Bonito Bueno', 'Anfitrión', 'Lo pide la junta') === 'ok'),
     'la Dirección la nombra Anfitriona del Ateneo, que releva a Lucía Méndez');
  await volverAEntrar(page, 'Participante', 'Votación');
  const d = await svc(page, (s) => ({ puesto: s.miRol(), cuenta: s.rolDeConfianza(),
    olvido: s.ejercerElOlvido() === 'ok', sigue: s.anfitrionDe(s.casaDelComicio('1')), sesion: s.haySesion() }));
  ok(d.puesto === 'Participante' && d.cuenta === 'Anfitrión',
     'la retoma desde «Participante», con la cuenta en Anfitrión');
  ok(d.olvido === false && d.sigue === 'Juan Bonito Bueno' && d.sesion,
     'y el olvido se rechaza: la casa conserva a su Anfitrión, y la sesión sigue abierta');
  await page.goto(URL + '/#/mi-perfil'); await quieto(page);
  const perfil = await page.locator('main').innerText();
  ok(/ejerce un rol de confianza, el de Anfitrión,/.test(perfil)
     && await page.getByRole('button', { name: /Eliminar mi rastro/ }).count() === 0,
     'el perfil lo dice con su rol, y no ofrece el botón');
  // El punto medio va pegado a lo que lo precede con un espacio duro.
  const ficha = (await page.locator('[data-ficha] h2 + p').innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
  ok(ficha === 'Anfitrión · Ateneo de Valdebruma',
     `y su ficha da el puesto de la cuenta, «${ficha}», no el de la puerta por la que entró`);
  const relevo = (await page.locator('[data-sin-olvido]').innerText().catch(() => '')).replace(/\s+/g, ' ');
  ok(/a un Anfitrión lo releva un Técnico o la Dirección/.test(relevo) && !/\ba un (Gestor|Técnico)\b/.test(relevo),
     `y quién puede relevarla: el relevo de su rol, no el de los tres («${relevo}»)`);
  // Y la sesión se lee igual al recargar: quien participa, con cuenta en la
  // casa, puede tenerla del rol que sea. Si se rechazara, la DEMO volvería a la
  // siembra y se perdería lo hecho.
  await page.reload(); await quieto(page);
  const tras = await svc(page, (s) => ({ descartada: s.sesionDescartada(), sesion: s.haySesion(),
    yo: s.miNombre(), puesto: s.miRol(), cuenta: s.rolDeConfianza() }));
  ok(!tras.descartada && tras.sesion && tras.yo === 'Juan Bonito Bueno' && tras.puesto === 'Participante' && tras.cuenta === 'Anfitrión',
     `y al recargar, la sesión sigue: ${tras.descartada ? 'descartada' : `${tras.yo ?? 'nadie'}, de ${tras.puesto ?? 'nada'} con la cuenta en ${tras.cuenta ?? 'nada'}`}`);
});

// El Anfitrión fundador nace con la cuenta por activar («para poder administrar
// la casa»). Configurar, renombrar, convocar, declarar el ámbito, renovar la
// clave y nombrar Gestores miran también la cuenta, no solo el puesto de la
// sesión.
await seccion('Sin la cuenta activada, el Anfitrión fundador no administra la casa', ir('Técnico'), async (page) => {
  ok(await svc(page, (s) => s.desplegar('Casa de Nieves', 'Nieves Arribas', s.iniciosConvocables('UTC', 0, 1)[0]) === 'ok'),
     'el Técnico despliega una casa con Nieves Arribas como fundadora');
  await volverAEntrar(page, 'Anfitrión', 'Programado');
  const antes = await svc(page, (s) => {
    const actas = s.registro().length;
    const id = s.comicioActivo();
    return {
      yo: s.miNombre(), estado: s.estadoDeLaCuenta(s.miNombre()).estado,
      config: s.configurarComicio({ maxCaracteres: s.config().maxCaracteres === 400 ? 450 : 400 }) === 'ok',
      casa: s.renombrarCasa('Casa de Nieves Arribas') === 'ok',
      comicio: s.renombrarComicio('Primer comicio de Nieves') === 'ok',
      ambito: s.declararAmbito(id, { vinculos: null, incluidos: [], excluidos: [] }),
      clave: s.renovarClave(),
      convoca: s.convocarComicio('Segundo comicio', s.iniciosConvocables('UTC', 0, 1)[0]) === 'ok',
      actas: s.registro().length - actas
    };
  });
  ok(antes.yo === 'Nieves Arribas' && antes.estado === 'CODIGO_EMITIDO', 'entra como Anfitriona, con su código aún por activar');
  ok(!antes.config && !antes.casa && !antes.comicio && antes.ambito === 'sin-activar' && antes.clave === '' && !antes.convoca,
     'y no guarda la configuración, ni renombra la casa o el comicio, ni declara el ámbito, ni renueva la clave, ni convoca');
  ok(antes.actas === 0, 'sin dejar ninguna acta a su nombre');
  // Su Inicio le pide activarla, y no le pone debajo otro «Ahora» que lleve a
  // configurar lo que no puede guardar.
  await page.goto(URL + '/#/panel-anfitrion'); await quieto(page);
  ok(await page.locator('app-inicio-anfitrion app-activar-cuenta [data-ahora]').count() === 1
     && await page.locator('app-inicio-anfitrion app-ahora').count() === 0,
     'su Inicio le pide activar la cuenta, sin otro «Ahora» debajo');
  // Con la Votación abierta ya no hay nada que configurar en su comicio: lo que
  // se le promete vale en cualquier fase.
  const pide = (await page.locator('app-inicio-anfitrion app-activar-cuenta').innerText()).match(/Introdúcelo[^.]*\./)?.[0];
  ok(pide === 'Introdúcelo para poder administrar la casa.', `  y dice para qué: «${pide ?? '—'}»`);
  await page.goto(URL + '/#/espacio'); await quieto(page);
  ok(await page.locator('[data-sin-activar]').count() === 1
     && await apagado(page.getByRole('button', { name: /^Guardar este comicio$/i })),
     'la configuración lo dice arriba, con el botón de guardar apagado');
  const porRevisar = page.locator('[data-barra="comicio"] [data-por-revisar]');
  const inicio = porRevisar.getByRole('link', { name: 'Inicio', exact: true });
  ok(await porRevisar.count() === 1 && (await porRevisar.innerText()).replace(/\s+/g, ' ').trim() === 'Para guardar, activa antes tu cuenta desde Inicio.'
     && await inicio.count() === 1 && await inicio.getAttribute('href') === '#/panel-anfitrion',
     'y la barra, junto al botón, con Inicio a un clic: ningún campo de aquí lo arregla');
  // La clave y el nombre de la casa, igual: «Renovar» no se ofrece para que el
  // servicio lo niegue, y los dos dicen por qué junto al botón, que el
  // tabulador alcanza.
  const renovar = page.locator('[data-renovar]');
  const porRenovar = page.locator('#por-renovar'), porRenombrar = page.locator('#por-renombrar');
  ok(await apagado(renovar) && !(await renovar.evaluate((e) => e.disabled)) && await renovar.getAttribute('aria-describedby') === 'por-renovar'
     && await renovar.evaluate((e) => getComputedStyle(e).opacity) === '0.6'
     && (await porRenovar.innerText()).replace(/\s+/g, ' ').trim() === 'Para renovarla, activa antes tu cuenta desde Inicio.',
     'y «Renovar» la clave de alta, apagado también a la vista y alcanzable, con el porqué a su lado');
  await renovar.press('Enter'); await quieto(page);
  ok(await page.locator('[data-renovar-si]').count() === 0, '  que pulsado no pregunta nada');
  ok(await page.getByRole('button', { name: 'Renombrar la organización', exact: true }).getAttribute('aria-describedby') === 'por-renombrar'
     && (await porRenombrar.innerText()).replace(/\s+/g, ' ').trim() === 'Para renombrar, activa antes tu cuenta desde Inicio.',
     'y «Renombrar» la casa dice lo mismo junto a su botón');
  await page.getByRole('button', { name: /^Preparar una convocatoria$/ }).click(); await quieto(page);
  await page.getByLabel('Nombre del nuevo comicio').fill('Segundo comicio');
  await confirmarCalendario(page);
  const porConvocar = page.locator('#convocar [data-por-revisar]');
  ok(await apagado(page.getByRole('button', { name: 'Convocar', exact: true })) && await porConvocar.count() === 1
     && (await porConvocar.innerText()).replace(/\s+/g, ' ').trim() === 'Para convocar, activa antes tu cuenta desde Inicio.',
     'y convocar otro, también: con todo escrito y confirmado, dice lo mismo junto a su botón');
  const despues = await svc(page, (s) => ({
    activa: s.activarConCodigo(s.estadoDeLaCuenta(s.miNombre()).codigo) === 'ok',
    config: s.configurarComicio({ maxCaracteres: s.config().maxCaracteres === 400 ? 450 : 400 }) === 'ok',
    casa: s.renombrarCasa('Casa de Nieves Arribas') === 'ok'
  }));
  ok(despues.activa && despues.config && despues.casa, 'activada la cuenta, los mismos actos se hacen');
  await asentado(page, 500);
  ok(await page.locator('[data-sin-activar]').count() === 0, 'y el aviso se retira');
  await page.goto(URL + '/#/panel-anfitrion'); await quieto(page);
  ok(await page.locator('app-inicio-anfitrion app-ahora').count() === 1, 'y en su Inicio, el «Ahora» de su comicio');
});

// «Guardar este comicio» valida el nombre del comicio, no el de la casa: con
// el del comicio vacío no guarda nada ni achaca el rechazo a un duplicado.
await seccion('El formulario del comicio valida su propio nombre antes de guardar nada', ir('Anfitrión', 'Votación', '/#/espacio'), async (page) => {
  // el Ateneo, con dos comicios
  const guardar = page.getByRole('button', { name: /^Guardar este comicio$/i });
  const delComicio = page.locator('#nombre-del-comicio');
  const deLaCasa = page.getByRole('textbox', { name: 'Nombre de la organización' });
  const propio = await delComicio.inputValue();
  const casa = await deLaCasa.inputValue();
  await delComicio.fill(''); await asentado(page, 300);
  ok(await apagado(guardar) && /falta el nombre/.test(await page.locator('#por-revisar-comicio').innerText())
     && await delComicio.getAttribute('aria-invalid') === null,
     'con el nombre del comicio vacío no deja guardar, y dice por qué, sin darlo por no válido');
  await delComicio.fill(propio);
  await deLaCasa.fill(''); await asentado(page, 300);
  ok(!(await apagado(guardar)), 'y el nombre de la casa vacío no le impide guardar el comicio');
  const otro = await svc(page, (s) => s.comiciosDe(s.casaActiva()).find(c => c.id !== s.comicioActivo()).nombre);
  await deLaCasa.fill(casa);
  await delComicio.fill(otro); await asentado(page, 300);
  ok(await apagado(guardar), `con el nombre de otro comicio de la casa, «${otro}», tampoco: se avisa antes de guardar nada`);
});

// Emitir el código coteja el vínculo en el mismo acto: si saliera sin cotejo,
// un alta declinada podría activarse sin volver a la cola. La pantalla no llega
// a esos casos; una llamada al servicio, sí.
await seccion('El código sale de un alta en la cola y con su vínculo cotejado', ir('Gestor', 'Verificación'), async (page) => {
  // Tomás Vela, en la Coral
  const d = await svcCon(page, (s, { motivo, vinculo }) => {
    const A = 'Aurelio Fresneda', R = 'Rosa Iglesias', suFila = (quien) => s.censoDeLaCasaDe(s.casaActiva()).find(u => u.nombre === quien);
    // Lo que da un acto que se niega, y si deja como estaban la cuenta de esa
    // persona, su fila y las actas.
    const foto = (quien) => JSON.stringify([s.estadoDeLaCuenta(quien), suFila(quien), s.registro().length]);
    const negado = (quien, hacer) => { const antes = foto(quien), da = hacer(); return { da, intacta: foto(quien) === antes }; };
    const r = { yo: s.miNombre(), declinaLargo: s.rechazarAlta(A, 'x'.repeat(motivo + 1)) };
    r.trasLargo = s.estadoDeLaCuenta(A).estado;
    r.declina = s.rechazarAlta(A, 'No consta en la Coral');
    r.motivo = s.motivoSinCodigo(A);
    r.sobreDeclinada = { ...negado(A, () => s.emitirCodigo(A)), estado: s.estadoDeLaCuenta(A).estado };
    // Devolver a la cola es de las altas declinadas: la de su Anfitriona, ya
    // activada, no vuelve a pendiente, ni deja acta.
    r.verificada = { estado: s.estadoDeLaCuenta(R).estado, ...negado(R, () => s.deshacerRechazo(R) === 'ok') };
    r.devuelve = s.deshacerRechazo(A) === 'ok';
    r.conVacio = negado(A, () => s.emitirCodigo(A, '   '));
    r.largo = negado(A, () => [s.emitirCodigo(A, 'x'.repeat(vinculo + 1)), s.cotejarVinculo(A, 'x'.repeat(vinculo + 1))]);
    const n = s.registro().length;
    r.codigo = s.emitirCodigo(A, '  Dirección   musical ');
    r.tras = s.estadoDeLaCuenta(A);
    r.fila = suFila(A);
    r.nuevas = s.registro().slice(n).map(e => e.accion);
    return r;
  }, { motivo: LARGO_DE_UN_MOTIVO, vinculo: LARGO_DE_UN_VINCULO });
  ok(d.declinaLargo === 'largo' && d.trasLargo === 'PENDIENTE',
     'con un motivo que su campo no deja escribir, el servicio no declina: el alta sigue en la cola');
  ok(d.yo === 'Tomás Vela' && d.declina === 'ok', 'el Gestor de la Coral declina el alta de Aurelio Fresneda');
  ok(d.motivo === 'declinada', `y el servicio ya no ofrece emitirle un código (${d.motivo})`);
  ok(d.sobreDeclinada.da === '' && d.sobreDeclinada.intacta && d.sobreDeclinada.estado === 'RECHAZADA',
     'llamado a mano, no emite: la cuenta, su fila y las actas quedan como estaban');
  ok(d.verificada.estado === 'VERIFICADA' && d.verificada.da === false && d.verificada.intacta,
     'devolver a la cola la cuenta de su Anfitriona, ya activada, se niega: ni vuelve a pendiente ni deja acta');
  ok(d.devuelve, 'devuelta el alta a la cola, que es el acto firmado para eso');
  ok(d.conVacio.da === '' && d.conVacio.intacta,
     'un vínculo en blanco no se coteja, y entonces tampoco se emite: nada cambia');
  ok(d.largo.da.join() === ',largo' && d.largo.intacta,
     'ni uno que no cabe en su campo: ni se coteja ni se emite, y nada cambia');
  ok(/^\d{6}$/.test(d.codigo) && d.tras.estado === 'CODIGO_EMITIDO' && d.tras.emitidoPor === 'Tomás Vela',
     'con un vínculo de verdad, emite el código en el mismo acto');
  ok(d.fila.vinculo === 'Dirección musical' && d.fila.vinculoDeclarado === undefined,
     `y deja el vínculo cotejado, en una línea: «${d.fila.vinculo}»`);
  ok(d.nuevas.length === 2 && d.nuevas[0] === 'Coteja el vínculo de Aurelio Fresneda: Dirección musical'
     && d.nuevas[1] === 'Emite código personal para Aurelio Fresneda',
     `con sus dos actas, cotejo y emisión: ${d.nuevas.join(' / ')}`);
});

// La etiqueta de las bajas no es un nombre: un fundador así no saldría en los
// directorios y nadie podría cambiarle el rol, porque los nombramientos la
// saltan. Ni quien despliega funda a su propio nombre: coteja al fundador y le
// emite su código, así que se cotejaría a sí mismo y tendría voto en una casa
// cliente, cuando el Técnico «no publica ni vota».
await seccion('«Identidad olvidada» no funda ninguna casa, ni la firma del servicio, ni quien la despliega', ir('Técnico'), async (page) => {
  const r = await svcCon(page, (s, tope) => {
    const todo = () => JSON.stringify([s._casas(), s._comicios()]);
    const antes = todo(), inicio = s.iniciosConvocables('UTC', 0, 1)[0], yo = s.miNombre();
    // Si se funda con ese nombre, también escrito de otra manera, y por qué no.
    const funda = (nombre, ...deOtraManera) => ({ motivo: s.motivosSinDesplegar('Casa sin nadie', nombre, inicio)[0],
      hecho: [nombre, ...deOtraManera].some(n => s.desplegar('Casa sin nadie', n, inicio) === 'ok') });
    const r = {
      yo, tal: funda('Identidad olvidada', '  IDENTIDAD   olvidáda '), servicio: funda('Dirección de Zovilop', ' direccion  de ZOVILOP'),
      propio: funda(yo, `  ${yo.toUpperCase()} `),
      // Ni uno que no cabe, el único nombre de persona que se escribe a mano.
      largo: funda('n'.repeat(tope + 1))
    };
    r.intacto = todo() === antes;
    r.valido = s.desplegar('Casa de Olvido', 'Olvido Ramos', inicio) === 'ok';
    r.anfitriona = s.anfitrionDe(s.casaDelComicio(s.comiciosDelServicio().find(e => e.anfitrion === 'Olvido Ramos')?.id ?? ''));
    return r;
  }, LARGO_DE_UN_NOMBRE_COMPLETO);
  ok(!r.tal.hecho, 'el servicio no despliega una casa cuyo fundador se llame «Identidad olvidada», ni escrito de otra manera');
  ok(!r.servicio.hecho, 'ni una cuyo fundador firme como «Dirección de Zovilop»: sus actas se leerían como de la Dirección');
  ok(!r.propio.hecho, `ni una con el propio Técnico (${r.yo}) de Anfitrión, ni escrito de otra manera`);
  const motivos = [r.tal, r.servicio, r.propio].map((x) => x.motivo).join(', ');
  ok(motivos === 'identidad-olvidada, firma-del-servicio, anfitrion-propio', `y dice por qué: ${motivos}`);
  ok(!r.largo.hecho && r.largo.motivo === 'anfitrion-largo',
     `ni una cuyo fundador pase de ${LARGO_DE_UN_NOMBRE_COMPLETO} caracteres: el servicio lo niega sin pasar por el campo (${r.largo.motivo})`);
  ok(r.intacto, 'y no deja casa, comicio, cuenta ni acta a medias');
  ok(r.valido && r.anfitriona === 'Olvido Ramos', 'un nombre de verdad sigue fundando su casa');
  await page.goto(URL + '/#/espacios'); await quieto(page);
  const campo = page.locator('#anfitrion-de-la-casa'), aviso = page.locator('#anfitrion-reservado');
  ok(await campo.getAttribute('data-largo') === String(LARGO_DE_UN_NOMBRE_COMPLETO), 'y el campo anuncia el mismo tope que exige el servicio');
  // Lo que dice el campo, marcado, al escribir en él ese nombre.
  const dice = async (nombre) => {
    await campo.fill(nombre); await asentado(page, 300);
    return await campo.getAttribute('aria-invalid') === 'true' ? aviso.innerText() : '';
  };
  ok(/etiqueta de quien ejerció el derecho al olvido/.test(await dice('identidad olvidada'))
     && await campo.getAttribute('aria-describedby') === 'anfitrion-reservado anfitrion-de-la-casa-ayuda',
     'la pantalla lo dice en el campo, al escribirlo, y es lo primero de su descripción');
  const deLaDireccion = await dice('dirección de zovilop');
  ok(/firma del servicio/.test(deLaDireccion) && deLaDireccion.includes('«Dirección de Zovilop»'), 'y la firma del servicio, con su propio porqué');
  // Las dos firmas del servicio están reservadas, y el aviso cita la que se
  // ha tecleado: quien escribe una no ha de leer la otra.
  const delServicio = await dice('servicio  zovilop');
  ok(delServicio.includes('«Servicio Zovilop»') && !delServicio.includes('Dirección de Zovilop'),
     `y con la otra firma, la cita a ella: «${delServicio}»`);
  ok(/Ese nombre es el tuyo/.test(await dice(r.yo.toLowerCase())), 'y al escribir el suyo, el Técnico lo lee también, con su porqué');
  await campo.fill('Olvido Ramos'); await asentado(page, 300);
  ok(await aviso.count() === 0 && await campo.getAttribute('aria-invalid') === null,
     'y lo retira con un nombre de verdad');
});

// El personal del servicio no tiene voto ni cargo en ninguna casa cliente
// (`tecnico.md`): nadie le funda una, no se da de alta en ninguna ni entra a
// firmar o votar, y ninguna lo cuenta con voto, aunque tenga cuenta en ella.
await seccion('El personal del servicio no funda casas, ni se da de alta, ni vota', ir('Propietario'), async (page) => {
  // Ismael Prat, de la Coral, pasa a Técnico.
  const r = await svc(page, (s) => {
    const nombrada = s.nombrar(s.casaDelComicio('2'), 'Ismael Prat', 'Técnico') === 'ok';
    const todo = () => JSON.stringify([s._casas(), s._comicios()]);
    const antes = todo();
    const inicio = s.iniciosConvocables('UTC', 0, 1)[0];
    const r = {
      nombrada,
      fundadora: s.desplegar('Casa de prueba', 'Ismael Prat', inicio) === 'ok',
      otraEscritura: s.desplegar('Casa de prueba', ' ismael  PRAT', inicio) === 'ok',
      motivo: s.motivosSinDesplegar('Casa de prueba', 'Ismael Prat', inicio)[0]
    };
    r.intacto = todo() === antes;
    return r;
  });
  ok(r.nombrada && !r.fundadora && !r.otraEscritura && r.motivo === 'anfitrion-del-servicio' && r.intacto,
     `nadie funda una casa a nombre de un Técnico, ni escrito de otra manera: la gobernaría (${r.motivo})`);

  // En el orden inverso, tampoco: fundada la casa a nombre de un vecino de
  // Puente Verde escrito sin tildes, la Dirección no lo nombra Técnico, porque
  // gobierna esa casa. Y aunque agote su código, conserva el cargo.
  const v = await svc(page, (s) => {
    const inicio = s.iniciosConvocables('UTC', 0, 1)[0];
    const funda = s.desplegar('Casa de prueba', 'Oscar Pena', inicio) === 'ok';
    const casa = Object.values(s._casas()).find(o => o.nombre === 'Casa de prueba').id;
    const v = { funda, conCodigo: s.motivoSinNombrar(s.casaDelComicio('4'), 'Óscar Peña', 'Técnico'), nombrado: s.nombrar(s.casaDelComicio('4'), 'Óscar Peña', 'Técnico') === 'ok' };
    s.enMiembro(casa, 'Oscar Pena', m => ({ ...m, rol: 'Anfitrión', alta: { estado: 'PENDIENTE' } }));
    v.sinCodigo = s.motivoSinNombrar(s.casaDelComicio('4'), 'Óscar Peña', 'Técnico');
    v.rol = s.censoDelServicio().find(u => u.nombre === 'Óscar Peña').cuenta.rol;
    return v;
  });
  ok(v.funda && v.conCodigo === 'miembro-de-otra-casa' && !v.nombrado && v.rol === 'Participante',
     `fundada a nombre de «Oscar Pena», la Dirección no nombra Técnico a Óscar Peña, que la gobierna (${v.conCodigo})`);
  ok(v.sinCodigo === 'miembro-de-otra-casa',
     `ni cuando agota su código sin activarlo: conserva el cargo de Anfitrión (${v.sinCodigo})`);

  // Juan Bonito Bueno, la cuenta de la puerta del Participante, pasa a Técnico
  // del Ateneo; en Puente Verde es socio con la cuenta activada.
  const d = await svc(page, (s) => {
    const juan = 'Juan Bonito Bueno';
    const suFila = s.censoDeLaCasaDe('4').find(u => u.nombre === juan).id;
    const conVoto = () => s.participacionEnVivo('4').conVoto.includes(suFila);
    const conVotoEnElServicio = () => s.reparteDelServicio().participantes;
    const d = { antes: conVoto(), puertaAntes: s.participanteDelServicio(), servicioAntes: conVotoEnElServicio() };
    s.enMiembro('1', juan, m => ({ ...m, rol: 'Técnico', alta: { estado: 'VERIFICADA' } }));
    d.puerta = s.participanteDelServicio();
    d.despues = conVoto();
    d.servicio = d.servicioAntes - conVotoEnElServicio();
    d.alta = s.crearCuenta('General', '3', Object.values(s._casas()).find(o => o.id === '3').claveDeAlta) === 'ok';
    d.retoma = s.crearCuenta('', '4') === 'ok';
    d.sigue = s.miNombre();
    // Y si llegara a entrar como socio en Puente Verde, ni firma ni vota.
    s._sesion.set({ nombre: juan, puesto: 'Participante', comicio: '4', modoParticipacion: false });
    d.participa = s.motivoSinParticipar();
    return d;
  });
  ok(!d.puertaAntes && d.puerta, 'nombrado Técnico, la puerta del Participante sabe que su cuenta es del servicio');
  ok(d.antes && !d.despues && d.servicio === 1,
     `Puente Verde lo contaba con voto, y deja de contarlo, como la cuenta del servicio: el personal no vota en ninguna casa (${d.servicio})`);
  ok(d.alta === false && d.retoma === false && d.sigue === 'Dirección de Zovilop',
     `no se da de alta en el Club Alpino, en pleno Registro, ni retoma su cuenta de Puente Verde (${JSON.stringify(d)})`);
  ok(d.participa === 'sin-alcance', `y si entrara como socio de Puente Verde, no firmaría ni votaría (${d.participa})`);
  await page.goto(URL + '/#/login'); await quieto(page);
  const boton = page.getByRole('button', { name: /^Participante/ });
  const texto = (await boton.innerText()).replace(/\s+/g, ' ');
  ok(await apagado(boton) && /es hoy del personal del servicio: no participa en ninguna organización/.test(texto),
     `y el acceso cierra el Participante con su candado y el motivo: «${texto}»`);

  // El formulario de despliegue, del Técnico, lo avisa al escribir.
  await entrar(page, 'Técnico');
  await page.goto(URL + '/#/espacios'); await quieto(page);
  const campo = page.locator('#anfitrion-de-la-casa');
  await campo.fill('ismael prat'); await asentado(page, 300);
  ok(/personal del servicio, que no gobierna ni vota/.test(await page.locator('#anfitrion-reservado').innerText())
     && await campo.getAttribute('aria-invalid') === 'true',
     'el formulario de despliegue lo avisa en el campo al escribirlo, con su porqué');

  // Ya Técnico, Ismael Prat no recibe el código de un alta suya en otra casa:
  // entraría en su censo, y el personal no tiene voto ni cargo en ninguna.
  await svc(page, (s) => s.enCasa('3', _c => ({ ..._c, miembros: [..._c.miembros,
    { id: 3, nombre: 'Ismael Prat', vinculo: '', vinculoDeclarado: 'Refugio y rutas', rol: 'Participante', alta: { estado: 'PENDIENTE' } }] })));
  await volverAEntrar(page, 'Gestor', 'Registro');
  const g = await svc(page, (s) => ({ yo: s.miNombre(), motivo: s.motivoSinCodigo('Ismael Prat'),
    codigo: s.emitirCodigo('Ismael Prat'), estado: s.cuentasDe(s.casaActiva())['Ismael Prat']?.estado }));
  ok(g.yo === 'Irene Sanz' && g.motivo === 'del-servicio' && g.codigo === '' && g.estado === 'PENDIENTE',
     `${g.yo}, Gestora del Club Alpino, no emite código al alta de Ismael Prat, que es Técnico (${g.motivo})`);
  await page.goto(URL + '/#/verificacion'); await quieto(page);
  const fila = page.locator('tbody tr').filter({ hasText: 'Ismael Prat' });
  ok(await fila.locator('[data-del-servicio]').count() === 1 && await fila.getByRole('button', { name: /^Emitir código/ }).count() === 0,
     'y su fila de Verificación lo dice, sin el botón de emitir');
});

if (!fallos.length) console.log('\nlos cerrojos están en el servicio, no en la pantalla');
await fin();
